// De laadbeslissing van de interieurs (game/js/interiorload.js, #1550): bouwen alleen met zicht op een raam of de deur (of vlakbij, of door een
// scène vastgehouden), met hysterese tegen flikkeren, en een wandeling langs een straat die minder bouwt dan de oude afstandsregel.
// Draai: node scripts/interior_load_test.mjs
import { sightOf, hasSight, wantBuild, mayDrop, NEAR_R, LOSE_AFTER } from '../game/js/interiorload.js';
import { chooseLive, BUILD_R, DROP_R, MAX_LIVE } from '../game/js/interiorplanner.js';

let bad = 0, n = 0;
const ok = (c, m, info = '') => { n++; if (!c) { bad++; console.error('FAIL', m + (info ? ' (' + info + ')' : '')); } };

// een deur op (0, 0) in een gevel die naar het zuiden (-y) kijkt
const door = { ox: 0, oy: 0, nx: 0, ny: -1 };
const at = (x, y, yaw = null) => sightOf(door, { x, y }, yaw);
const O = { buildR: BUILD_R };

ok(wantBuild(at(0, -15, Math.PI / 2), O), 'recht voor de deur, kijkend naar de deur: bouwen'); // camera kijkt +y (naar de deur)
ok(wantBuild(at(0, -15, -Math.PI / 2), O) === false, 'recht voor de deur maar met de rug ernaartoe: niet bouwen');
ok(wantBuild(at(0, -15, null), O), 'zonder camerarichting telt alleen de gevelhoek');
ok(wantBuild(at(0, 15, -Math.PI / 2), O) === false, 'achter het pand (14 m): geen zicht op raam of deur');
ok(wantBuild(at(0, 5, -Math.PI / 2), O), 'vlakbij (binnen NEAR_R) bouwt altijd, ook van achteren');
ok(wantBuild(at(20, -1, Math.PI), O) === false, 'bijna langs de gevel (grazende hoek) en 20 m weg: niet bouwen');
ok(wantBuild(at(0, -30, Math.PI / 2), O) === false, 'voorbij BUILD_R: nooit');
ok(wantBuild(at(0, 40, 0), { buildR: BUILD_R, inside: true }) && wantBuild(at(0, 40, 0), { buildR: BUILD_R, pinned: true }) && wantBuild(at(0, 40, 0), { held: true }), 'binnen, vastgepind of door een scène vastgehouden: altijd, ook ver weg');

// hysterese: pas weg na LOSE_AFTER s zonder zicht en alleen buiten NEAR_R + 2, of voorbij DROP_R
const far = at(0, 15, -Math.PI / 2); // achter het pand, niet te zien
ok(mayDrop(far, { now: 100, seenAt: 100 - LOSE_AFTER + 1 }) === false, 'net uit het zicht: blijft staan');
ok(mayDrop(far, { now: 100, seenAt: 100 - LOSE_AFTER - 1 }), 'te lang uit het zicht: weg');
ok(mayDrop(at(0, 5, 0), { now: 100, seenAt: 0 }) === false, 'vlakbij: nooit door gebrek aan zicht');
ok(mayDrop(at(0, -40, Math.PI / 2), { now: 100, seenAt: 100, dropR: DROP_R }), 'voorbij DROP_R: weg, ook mét zicht');
ok(mayDrop(at(0, -40, 0), { inside: true, now: 100, seenAt: 0 }) === false && mayDrop(at(0, -40, 0), { held: true, now: 100, seenAt: 0 }) === false, 'binnen of vastgehouden: nooit weg');
ok(hasSight(at(0, -NEAR_R, 0)) && !hasSight(at(0, -NEAR_R - 5, -Math.PI / 2)), 'NEAR_R is de grens van altijd-zicht');

// een wandeling langs een straat: huizen aan beide kanten, om de 10 m, deuren naar de straat. De speler loopt 300 m in +x met de camera mee.
function walk(rule) {
  const houses = [];
  for (let i = 0; i < 30; i++) { houses.push({ id: 'n' + i, ox: i * 10 + 5, oy: 4, nx: 0, ny: -1 }); houses.push({ id: 's' + i, ox: i * 10 + 5, oy: -4, nx: 0, ny: 1 }); }
  const live = new Map(); // id -> { seenAt }
  let builds = 0, maxLive = 0, lastBuild = -9, flicker = 0;
  const lastState = new Map();
  for (let t = 0, x = 0; t < 300 / 1.8; t += 0.3, x += 1.8 * 0.3) {
    const p = { x, y: 0 };
    const want = [];
    for (const h of houses) {
      const s = sightOf(h, p, 0), d = s.d;
      if (d <= BUILD_R && (rule === 'oud' || wantBuild(s, O))) want.push({ id: h.id, d });
      if (live.has(h.id) && hasSight(s)) live.get(h.id).seenAt = t;
    }
    want.sort((a, b) => a.d - b.d);
    const lv = [];
    const early = [];
    for (const [id, st] of live) {
      const h = houses.find((q) => q.id === id), s = sightOf(h, p, 0);
      if (rule !== 'oud' && mayDrop(s, { dropR: DROP_R, now: t, seenAt: st.seenAt })) { early.push(id); continue; }
      lv.push({ id, d: s.d, inside: false });
    }
    const { drops, build } = chooseLive(want, lv, { buildR: BUILD_R, dropR: DROP_R, max: MAX_LIVE });
    for (const id of [...early, ...drops]) live.delete(id);
    if (build) { live.set(build, { seenAt: t }); builds++; }
    maxLive = Math.max(maxLive, live.size);
    for (const h of houses) { const was = lastState.get(h.id), now = live.has(h.id); if (was !== undefined && was !== now) flicker++; lastState.set(h.id, now); }
  }
  void lastBuild;
  return { builds, maxLive, flicker };
}
const oud = walk('oud'), nieuw = walk('nieuw');
ok(nieuw.maxLive <= MAX_LIVE, 'nooit meer dan MAX_LIVE tegelijk', String(nieuw.maxLive));
ok(nieuw.builds <= oud.builds, 'met zicht wordt er niet vaker gebouwd dan met alleen afstand', `${nieuw.builds} <= ${oud.builds}`);
ok(nieuw.flicker <= oud.flicker + 2, 'geen extra flikkering (bouwen en weggooien) door de zichtregel', `${nieuw.flicker} vs ${oud.flicker}`);

console.log(`oud: ${oud.builds} bouwacties; nieuw: ${nieuw.builds} (flikker ${oud.flicker} -> ${nieuw.flicker})`);
console.log(bad ? `${bad} van ${n} controles faalden` : `OK: ${n} controles`);
process.exit(bad ? 1 : 0);
