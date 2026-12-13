// Eigen voertuigen laten inslapen (#1043, punt 47 van #985): regels, wekken, acties en een meting van wat het scheelt. Pure test, geen spel.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as E from '../game/js/eigenslaap.js';
let n = 0;
const t = (naam, f) => { f(); n++; console.log('ok  ' + naam); };
const auto = (x, y, extra = {}) => ({ x, y, angle: 0, speed: 0, driver: null, ...extra });
const wereld = (vs = []) => ({ time: 0, vehicles: [...vs] });
const items = (vs, kind = 'car') => vs.map((v, i) => ({ key: 'k' + i, v, lost: false, spec: { kind } }));
const speler = (x, y) => ({ x, y });
const loop = (w, es, foci, sec, stap = 0.25) => { let sl = 0, wa = 0; for (let s = 0; s < sec; s += stap) { w.time += stap; const r = E.tikEigenSlaap(w, es, foci); sl += r.slaapt; wa += r.wakker; } return { sl, wa }; };

t('een verre, stille eigen auto slaapt in na SLAAP_NA_S en blijft het voertuig van zijn item', () => {
  const v = auto(1000, 0), w = wereld([v]), es = items([v]);
  loop(w, es, [speler(0, 0)], E.SLAAP_NA_S - 2);
  assert.ok(w.vehicles.includes(v), 'nog niet lang genoeg stil');
  loop(w, es, [speler(0, 0)], 6);
  assert.ok(!w.vehicles.includes(v) && E.isEigenSlaap(w, v)); assert.equal(es[0].v, v);
  assert.equal(es[0].x, 1000); assert.ok(E.inWereld(w, v), 'kaart en garage tellen hem als in de wereld');
});
t('dichtbij, bezet, rijdend of een boot/heli: nooit', () => {
  for (const [v, kind, naam] of [[auto(100, 0), 'car', 'dichtbij'], [auto(1000, 0, { driver: 'player' }), 'car', 'bezet'], [auto(1000, 0, { passenger: 'x' }), 'car', 'passagier'], [auto(1000, 0, { speed: 4 }), 'car', 'rijdt'], [auto(1000, 0), 'boat', 'boot'], [auto(1000, 0), 'heli', 'heli'], [auto(1000, 0, { isHeroCar: true }), 'car', 'Escapade'], [auto(1000, 0, { missionCar: true }), 'car', 'missie'], [auto(1000, 0, { homeStored: true }), 'car', 'thuis gestald'], [auto(1000, 0, { sideJob: true }), 'car', 'baan'], [auto(1000, 0, { wrecked: true }), 'car', 'wrak']]) {
    const w = wereld([v]); loop(w, items([v], kind), [speler(0, 0)], 60);
    assert.ok(w.vehicles.includes(v), naam);
  }
});
t('wekken: een speler binnen WEK_R, ook een gast of het camerapunt, zet hem terug; tussen WEK_R en SLAAP_R flikkert niets', () => {
  const v = auto(1000, 0), w = wereld([v]), es = items([v]);
  loop(w, es, [speler(0, 0)], 30); assert.ok(E.isEigenSlaap(w, v));
  loop(w, es, [speler(0, 0), speler(1000 - (E.WEK_R + 20), 0)], 5); assert.ok(E.isEigenSlaap(w, v), 'net buiten WEK_R blijft hij slapen');
  const r = loop(w, es, [speler(0, 0), speler(1000 - (E.WEK_R - 20), 0)], 1); // een gast
  assert.equal(r.wa, 1); assert.ok(w.vehicles.includes(v) && !E.isEigenSlaap(w, v));
  loop(w, es, [speler(1000 - (E.SLAAP_R - 10), 0)], 60); assert.ok(w.vehicles.includes(v), 'tussen WEK_R en SLAAP_R slaapt hij niet opnieuw');
});
t('na het wekken begint de stilstandtijd opnieuw', () => {
  const v = auto(1000, 0), w = wereld([v]), es = items([v]);
  loop(w, es, [speler(0, 0)], 30); loop(w, es, [speler(900, 0)], 1);
  const r = loop(w, es, [speler(0, 0)], 5); assert.equal(r.sl, 0);
});
t('acties: neerzetten wekt, vervangen of afleveren vergeet de slaap', () => {
  const v = auto(1000, 0), w = wereld([v]), es = items([v]);
  loop(w, es, [speler(0, 0)], 30);
  assert.ok(E.wekEigen(w, v)); assert.ok(w.vehicles.includes(v) && !E.isEigenSlaap(w, v));
  loop(w, es, [speler(0, 0)], 30); E.vergeetSlaap(w, v); assert.ok(!E.isEigenSlaap(w, v) && !w.vehicles.includes(v));
});
t('zonder spelers (laden) en met een afgeschreven item verandert er niets', () => {
  const v = auto(1000, 0), w = wereld([v]), es = items([v]); es[0].lost = true;
  loop(w, es, [speler(0, 0)], 60); assert.ok(w.vehicles.includes(v));
  es[0].lost = false; loop(w, es, [], 60); assert.ok(w.vehicles.includes(v));
});
t('meting: negentien eigen voertuigen op verschillende afstanden en de kosten van de regel', () => {
  const vs = Array.from({ length: 19 }, (_, i) => auto(150 + i * 120, (i % 3) * 60));
  const verkeer = Array.from({ length: 30 }, (_, i) => auto(i * 20, 10, { speed: 8 }));
  const w = wereld([...vs, ...verkeer]), es = items(vs);
  const voor = w.vehicles.length;
  loop(w, es, [speler(0, 0)], 30);
  const na = w.vehicles.length, slaap = E.slapendAantal(w);
  const t0 = process.hrtime.bigint(); for (let i = 0; i < 4000; i++) E.tikEigenSlaap(w, es, [speler(0, 0)]); const us = Number(process.hrtime.bigint() - t0) / 1000 / 4000;
  const nu = (x) => x * (x - 1) / 2;
  console.log(`    meting: in de wereld ${voor} -> ${na} voertuigen (${slaap} van 19 eigen slapen); botsparen ${nu(voor)} -> ${nu(na)}; de regel kost ${us.toFixed(1)} microseconde per ronde (elke 0,25 s)`);
  assert.ok(slaap >= 10 && na < voor); assert.ok(us < 200, 'de regel is goedkoop');
});
t('bedrading: shops.js tikt de regel en zet een slapend voertuig niet terug; kaart en garage tellen slapende voertuigen mee', () => {
  const lees = (p) => readFileSync(new URL('../game/js/' + p, import.meta.url), 'utf8');
  const shops = lees('shops.js'), own = lees('ownedvehicles.js');
  assert.match(shops, /tikEigenSlaap\(world, state\.vehicles, foci\)/); assert.match(shops, /!isEigenSlaap\(world, v\)\) world\.vehicles\.push\(v\)/);
  assert.match(shops, /function removeFromWorld[^}]*vergeetSlaap/);
  assert.match(own, /!inWereld\(world, v\) \|\| v\.homeStored/); assert.match(own, /wekEigen\(world, v\)/);
  assert.ok(!/v === pv \|\| !world\.vehicles\.includes\(v\)/.test(own), 'de kaartmarker telt slapende voertuigen mee');
});
console.log(n + '/' + n);
