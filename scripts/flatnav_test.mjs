// Verticale beweging, bezoeken en de eigen woning in de woontoren (#1556).
// node scripts/flatnav_test.mjs
import * as B from '../game/js/flatbuilding.js';
import * as N from '../game/js/flatnav.js';

let n = 0, fails = 0;
const ok = (c, name, info = '') => { n++; if (!c) { fails++; console.log(`FAIL ${name}${info !== '' ? ` (${info})` : ''}`); } };
const T = B.makeTower();
const mem = () => { const m = new Map(); return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), keys: () => [...m.keys()] }; };

ok(N.stairsReach(T), 'elke verdieping heeft een trap');
ok(N.stairHeight(3, 4, 0) === 0 && N.stairHeight(3, 4, 1) === B.FLOOR_H && N.stairHeight(4, 3, 1) === -B.FLOOR_H && N.stairHeight(3, 4, 5) === B.FLOOR_H, 'de trap is een glooiing zonder sprong');
const btn = N.liftButtons();
ok(btn.length === B.FLOORS && btn.map((b) => b.floor).join() === [...Array(B.FLOORS).keys()].join(), 'de lift heeft een knop per verdieping');
for (let a = 0; a < B.FLOORS; a++) for (let b = 0; b < B.FLOORS; b++) {
  const r = N.liftRide(a, b);
  ok(a === b ? r.duration === 0 : r.duration >= 1.5 && r.duration <= 30, `rit ${a}-${b} is kort`, r.duration);
}
ok(N.liftEase(0) === 0 && N.liftEase(1) === 1 && N.liftEase(0.1) < 0.1 && N.liftEase(0.5) === 0.5, 'de lift trekt zacht op en remt zacht af');
ok(N.liftY(0, 10, 0.5) === 5 && N.liftY(0, 10, 2) === 10, 'liftY loopt van begin naar eind');

// deuren
const apts = B.allApartments(T);
const home = N.HOME_DEFAULT;
ok(N.doorResponse(B.findApartment(T, home), { home }).open, 'de eigen deur gaat open');
const other = B.findApartment(T, 305);
const r0 = N.doorResponse(other, { home });
ok(!r0.open && r0.line && /[a-z]/.test(r0.line), 'een vreemde deur blijft dicht met een melding');
ok(N.doorResponse(other, { home, opened: new Set(['305']) }).open, 'een verhaaldeur gaat open');
ok(JSON.stringify(N.doorResponse(other, {})) === JSON.stringify(N.doorResponse(other, {})), 'de bewonersreactie is vast per deur');
ok(new Set(apts.map((a) => N.doorResponse(a, {}).line)).size > 1, 'bewoners reageren verschillend');
ok(!N.doorResponse(null).open, 'geen appartement geen deur');
ok(N.guestRing(other, true, true).open && !N.guestRing(other, true, false).open && !N.guestRing(other, false, true).open && !N.guestRing(null, true, true).open, 'aanbellen door een gast: alleen als de eigenaar thuis is en opent');
ok(N.RESIDENT_LINES.every((l) => !/\b(winter|sneeuw)\b/i.test(l) && l.length < 90), 'bewonersregels kort en zomers');

// eigen woning
const offers = N.offerHomes(T, 7);
ok(offers.length === 3 && offers[0].id === home && new Set(offers.map((o) => o.id)).size === 3, 'drie verschillende aanbiedingen, de verhaalflat eerst');
ok(offers.every((o) => o.floor < B.PENTHOUSE_FLOOR && o.rent > 0), 'geen penthouse, wel een huur');
ok(JSON.stringify(N.offerHomes(T, 7)) === JSON.stringify(offers), 'aanbod deterministisch');
const pick = N.assignHome(offers[1].id, offers);
ok(pick.chosen && pick.id === offers[1].id, 'een keuze wordt gehonoreerd');
const asg = N.assignHome('9999', offers);
ok(!asg.chosen && asg.id === offers[0].id && /toegewezen/.test(asg.reason), 'geen of een ongeldige keuze wordt toegewezen met uitleg');
// opslag: oude saves en rommel breken niet, schrijven gaat alleen naar de eigen sleutel
const st = mem();
ok(N.loadHome(st, T).id === home && !N.loadHome(st, T).chosen, 'zonder bewaarde keuze: de verhaalflat (bestaande saves blijven werken)');
N.saveHome(st, pick);
ok(st.keys().length === 1 && st.keys()[0] === 'gde-flat-v1', 'één gde-sleutel, geen andere opslag geraakt');
ok(N.loadHome(st, T).id === pick.id && N.loadHome(st, T).chosen, 'de keuze komt terug');
for (const bad of ['{kapot', 'null', '{"id":"99999"}', '{"id":"1201"}', '[]']) { st.setItem(N.HOME_KEY, bad); ok(N.loadHome(st, T).id === home, `kapotte data valt terug: ${bad}`); }
// per speler: twee opslagen zijn onafhankelijk
const sa = mem(), sb = mem();
N.saveHome(sa, pick);
ok(N.loadHome(sb, T).id === home && N.loadHome(sa, T).id === pick.id, 'elke speler heeft een eigen woning');

// de liftrit als toestandsmachine: deuren dicht, rijden, ding, deuren open; geen sprong, geen dubbele rij
{
  const L = N.liftNew(0);
  ok(L.fase === 'open' && N.liftDeur(L) === 1 && N.liftHoogte(L) === 0, 'de lift begint beneden met open deuren');
  ok(N.liftRoep(L, 7) && N.liftRoep(L, 7) && L.rij.length === 1, 'dezelfde verdieping twee keer roepen staat één keer in de rij');
  ok(!N.liftRoep(L, -1) && !N.liftRoep(L, B.FLOORS), 'een verdieping die niet bestaat wordt geweigerd');
  const ev = []; let maxSprong = 0, last = N.liftHoogte(L), t = 0, ticks = 0;
  while (L.floor !== 7 || L.fase !== 'open') { ev.push(...N.liftTik(L, 0.05)); const y = N.liftHoogte(L); maxSprong = Math.max(maxSprong, Math.abs(y - last)); last = y; t += 0.05; if (++ticks > 4000) break; }
  ok(L.floor === 7 && L.fase === 'open', 'de lift komt aan en staat open', L.fase);
  ok(ev.join() === 'deur_dicht,motor_start,motor_stop,ding,deur_open', 'geluiden in de juiste volgorde', ev.join());
  ok(Math.abs(N.liftHoogte(L) - B.floorY(7)) < 1e-9 && maxSprong < 0.2, 'de hoogte klopt bij aankomst en de cabine springt niet', maxSprong);
  ok(t >= N.liftRide(0, 7).duration, 'de rit duurt minstens de rijtijd');
  const M = N.liftNew(3); N.liftRoep(M, 3);
  ok(N.liftTik(M, 5).length === 0 && M.fase === 'open', 'roepen op de eigen verdieping zonder rij laat de deuren open');
  const D = N.liftNew(0); N.liftRoep(D, 2); N.liftRoep(D, 5);
  let seen = []; for (let i = 0; i < 6000; i++) { N.liftTik(D, 0.05); if (D.fase === 'open' && seen[seen.length - 1] !== D.floor) seen.push(D.floor); if (D.floor === 5 && D.fase === 'open') break; }
  ok(seen.join() === '0,2,5', 'meerdere knoppen worden in volgorde bediend', seen.join());
  const R = N.liftNew(0); N.liftRoep(R, 4); N.liftTik(R, 2); N.liftTik(R, 1);
  ok(R.fase === 'sluit' || R.fase === 'rijdt', 'na de wachttijd sluiten de deuren'); ok(N.liftDeur(R) < 1, 'dichte deuren zijn niet open');
}
// deurplaatjes en belpaneel: elke deur een nummer, een verzonnen naam, geen dubbelen
{
  const all = B.allApartments(T), panel = N.belpaneel(T, { home: B.HOME_DEFAULT || N.HOME_DEFAULT });
  ok(panel.length === all.length && new Set(panel.map((p) => p.nummer)).size === all.length, 'het belpaneel heeft elk appartement één keer');
  ok(panel.filter((p) => p.eigen).length === 1 && panel.find((p) => p.eigen).nummer === Number(N.HOME_DEFAULT), 'precies één eigen deur');
  ok(panel.every((p) => p.label === String(p.nummer) && p.naam.length > 1), 'elke deur heeft een nummer en een naam');
  ok(JSON.stringify(N.belpaneel(T)) === JSON.stringify(N.belpaneel(T)), 'de namen zijn vast per deur');
  ok(N.FAMILIENAMEN.every((x) => !/(\d|winter|sneeuw)/i.test(x)), 'verzonnen, zomerse namen zonder cijfers');
  for (const fl of T.slice(1)) { const d = N.gangDeuren(T, fl.n); ok(d.length === fl.apartments.length && d.every((x) => x.plaatje && x.plaatje.nummer >= fl.n * 100), 'gang van verdieping ' + fl.n + ': elke deur met plaatje'); }
  ok(N.gangDeuren(T, 0).length === 0 && N.gangDeuren(T, 99).length === 0, 'de hal en een onbekende verdieping hebben geen woningdeuren');
  ok(N.deurplaatje(null) === null, 'geen appartement, geen plaatje');
}

console.log(fails ? `${fails} van ${n} controles faalden` : `OK: ${n} controles`);
process.exit(fails ? 1 : 0);
