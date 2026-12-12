// De deur op scharnieren (game/js/interiordoor.js, #1554): geen teleport maar een gedempte veer, een zwaaiboog die stopt voor wie in de weg
// staat (en nooit een softlock), en een geluid per deurtype. Draai: node scripts/interior_door_test.mjs
import * as D from '../game/js/interiordoor.js';

let bad = 0, n = 0;
const ok = (c, m, info = '') => { n++; if (!c) { bad++; console.error('FAIL', m + (info ? ' (' + info + ')' : '')); } };

const params = D.doorParams('hout');
// een deur in de zuidgevel: scharnier op (0, 0), het blad gesloten langs +x, zwaait naar het noorden (+y, het pand in) voor side = -1 of +1
const rest = [1, 0], W = 0.96, hinge = [0, 0];
const mk = (side) => ({ params, hinge, rest, side, W, obstacles: [] });
// welke kant zwaait het blad op bij side +1 en -1? De ene de gevel in (+y), de andere naar buiten (-y)
const yAt = (side, a) => D.leafDir(rest, -side * a)[1];
ok(yAt(1, 1.0) !== 0 && Math.sign(yAt(1, 1.0)) === -Math.sign(yAt(-1, 1.0)), 'de twee kanten zwaaien tegengesteld');
const inward = Math.sign(yAt(1, 1.0)) > 0 ? 1 : -1; // de side waarbij het blad de +y in zwaait

// 1. opent met hoekversnelling en demping: de eerste frames zijn langzaam, geen lineaire teleport, en hij komt tot rust op OPEN_ANGLE
{
  const st = D.makeDoorState(), o = mk(inward), seq = [];
  for (let i = 0; i < 90; i++) { const r = D.tickDoor(st, true, 1 / 60, o); seq.push(r.open); }
  ok(seq[0] < 0.02, 'het eerste frame beweegt bijna niet (versnelling, geen sprong)', seq[0].toFixed(4));
  ok(seq[10] > seq[5] && seq[20] > seq[10], 'de hoek loopt op');
  const d1 = seq[10] - seq[9], d2 = seq[30] - seq[29];
  ok(d2 > d1 * 0.5 || seq[30] > 0.9, 'de snelheid neemt eerst toe');
  ok(Math.abs(seq[89] - 1) < 0.01, 'na 1,5 s staat hij open', seq[89].toFixed(3));
  ok(Math.max(...seq) <= 1 + 1e-9, 'nooit voorbij de aanslag');
  const first = seq.findIndex((v) => v > 0.5);
  ok(first > 6 && first < 40, 'het openen duurt een natuurlijke tijd', `halverwege bij frame ${first}`);
  // dichtgaan: eindigt op 0 en klapt hooguit zacht na
  let hit = 0; const cl = [];
  for (let i = 0; i < 120; i++) { const r = D.tickDoor(st, false, 1 / 60, o); cl.push(r.open); hit = Math.max(hit, r.hit); }
  ok(cl[119] === 0, 'na 2 s is hij dicht');
  ok(Math.min(...cl) >= 0, 'nooit onder nul');
  ok(hit > 0, 'het dichtgaan geeft een aanslag (voor de klap)');
}
// 2. een lichte glasdeur is sneller dan een zware houten
{
  const t = (type) => { const st = D.makeDoorState(), o = { ...mk(inward), params: D.doorParams(type) }; for (let i = 0; i < 300; i++) if (D.tickDoor(st, true, 1 / 60, o).open > 0.9) return i; return 999; };
  ok(t('glas') < t('hout'), 'glas zwaait sneller open dan hout', `${t('glas')} < ${t('hout')}`);
}
// 3. grote of kleine dt geeft hetzelfde einde (substappen)
{
  const run = (dt) => { const st = D.makeDoorState(), o = mk(inward); for (let t = 0; t < 2; t += dt) D.tickDoor(st, true, dt, o); return st.a; };
  ok(Math.abs(run(1 / 30) - run(1 / 144)) < 0.01 && Math.abs(run(0.1) - run(1 / 60)) < 0.02, 'framerate verandert het einde niet');
}
// 4. een obstakel in de zwaaiboog stopt de deur ervoor; zonder obstakel gaat hij open
{
  const st = D.makeDoorState(), o = mk(inward);
  o.obstacles = [{ x: 0.6, y: 0.5 * inward * (yAt(inward, 1.0) > 0 ? 1 : -1) * 1, r: 0.3 }];
  // zet het obstakel op de boog bij ~ 0,8 rad: het blad staat daar op de plek (W * cos, W * sin) van de leafDir
  const d = D.leafDir(rest, -inward * 0.8);
  o.obstacles = [{ x: d[0] * 0.7, y: d[1] * 0.7, r: 0.25 }];
  let r;
  for (let i = 0; i < 40; i++) r = D.tickDoor(st, true, 1 / 60, o);
  ok(r.blocked, 'de deur meldt dat hij geblokkeerd is');
  ok(st.a < 0.8 - 0.25 / 0.7 * 0.5 && st.a > 0.2, 'de deur stopt voor het obstakel', st.a.toFixed(2));
  // geen doorsnijden: op geen enkel moment staat het blad in het obstakel
  const dd = D.leafDir(rest, -inward * st.a);
  let minD = 9;
  for (let t = 0; t <= W; t += 0.02) minD = Math.min(minD, Math.hypot(dd[0] * t - o.obstacles[0].x, dd[1] * t - o.obstacles[0].y));
  ok(minD >= o.obstacles[0].r - 1e-6, 'het blad snijdt het obstakel niet', minD.toFixed(3));
  // het obstakel gaat weg: de deur gaat verder open
  o.obstacles = [];
  for (let i = 0; i < 90; i++) r = D.tickDoor(st, true, 1 / 60, o);
  ok(!r.blocked && r.open > 0.99, 'zonder obstakel gaat hij open');
}
// 5. geen softlock: wie in de weg blijft staan, wordt na PUSH_THROUGH_S door de deur heen geduwd (de deur gaat verder)
{
  const st = D.makeDoorState(), o = mk(inward), d = D.leafDir(rest, -inward * 0.8);
  o.obstacles = [{ x: d[0] * 0.7, y: d[1] * 0.7, r: 0.25 }];
  let r, t = 0;
  for (; t < 5; t += 1 / 60) { r = D.tickDoor(st, true, 1 / 60, o); if (r.open > 0.95) break; }
  ok(r.open > 0.95 && t > D.PUSH_THROUGH_S - 0.1, 'na de wachttijd gaat de deur toch open', `t=${t.toFixed(2)} open=${r.open.toFixed(2)}`);
}
// 6. dicht gaan stopt voor iemand in de deuropening (de deur blijft op een open hoek hangen)
{
  const st = D.makeDoorState(), o = mk(inward);
  for (let i = 0; i < 90; i++) D.tickDoor(st, true, 1 / 60, o);
  const d = D.leafDir(rest, -inward * 0.5);
  o.obstacles = [{ x: d[0] * 0.6, y: d[1] * 0.6, r: 0.25 }];
  let r;
  for (let i = 0; i < 30; i++) r = D.tickDoor(st, false, 1 / 60, o);
  ok(r.blocked && st.a > 0.5, 'de deur sluit niet door iemand heen', st.a.toFixed(2));
}
// 7. een obstakel dat al in het blad staat duwt hem niet weg: de deur blijft staan
{
  const st = D.makeDoorState(), o = mk(inward);
  o.obstacles = [{ x: 0.5, y: 0.0, r: 0.3 }]; // op het gesloten blad
  let r;
  for (let i = 0; i < 30; i++) r = D.tickDoor(st, true, 1 / 60, o);
  ok(st.a < 0.01 && r.blocked, 'iemand tegen de deur: hij blijft dicht en meldt de blokkade');
}
// 8. geluid per deurtype: alle namen bestaan in de fxbank, de glasdeur heeft de bel
{
  const fs = await import('node:fs');
  const bank = fs.readFileSync(new URL('../game/js/sfx/fxbank.js', import.meta.url), 'utf8');
  for (const [type, s] of Object.entries(D.DOOR_SOUNDS)) for (const nm of [s.open, s.close]) ok(new RegExp('\\b' + nm + '\\b').test(bank), `geluid ${nm} van ${type} bestaat`);
  ok(D.doorSounds(D.doorType({ shop: true })).open === 'shop_bell', 'de winkeldeur belt');
  ok(D.doorType({ kind: 'woning' }) === 'hout' && D.doorType({ kind: 'kantoor' }) === 'bedrijf', 'het deurtype volgt het pand');
}

console.log(bad ? `${bad} van ${n} controles faalden` : `OK: ${n} controles`);
process.exit(bad ? 1 : 0);
