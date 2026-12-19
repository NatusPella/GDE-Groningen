// Herstart op een knop (#1629) en de driftzones buiten de stad.
//   node scripts/herstart_driftrotondes_test.mjs
import assert from 'node:assert/strict';
import { herstartNieuw, herstartStap, HERSTART_VAST_S, HERSTART_WACHT_S } from '../game/js/herkansing.js';
import { driftRotondes, ringMiddelpunt } from '../game/js/driftrotondes.js';

let n = 0;
const t = (naam, f) => { f(); n++; console.log(`ok ${naam}`); };
const houd = (s, secs, o) => { let r = { s, voortgang: 0, actie: null }; for (let i = 0; i < Math.round(secs * 60); i++) { r = herstartStap(r.s, { ingedrukt: true, dt: 1 / 60, lopend: true, ...o }); if (r.actie) break; } return r; };

t('een korte druk herstart niet, vasthouden wel', () => {
  assert.equal(houd(herstartNieuw(), 0.3).actie, null);
  const r = houd(herstartNieuw(), HERSTART_VAST_S + 0.1);
  assert.equal(r.actie, 'herstart');
  assert.ok(houd(herstartNieuw(), 0.4).voortgang > 0.3);
});
t('loslaten zet de voortgang terug', () => {
  const a = houd(herstartNieuw(), 0.5);
  const b = herstartStap(a.s, { ingedrukt: false, dt: 1 / 60, lopend: true });
  assert.equal(b.voortgang, 0); assert.equal(b.s.vast, 0);
});
t('niet zonder lopende race, niet voor een gast of in een wedstrijd', () => {
  assert.equal(houd(herstartNieuw(), 2, { lopend: false }).actie, null);
  assert.equal(houd(herstartNieuw(), 2, { gast: true }).actie, null);
  assert.equal(houd(herstartNieuw(), 2, { wedstrijd: true }).actie, null);
});
t('na een herstart is er even rust', () => {
  const r = houd(herstartNieuw(), 1);
  assert.equal(r.actie, 'herstart');
  assert.equal(houd(r.s, 1).actie, null, 'nog in de rust');
  assert.equal(r.s.wacht, HERSTART_WACHT_S);
  assert.equal(herstartStap(null, { ingedrukt: true, dt: NaN, lopend: true }).actie, null);
});

const ring = (cx, cy, r, k = 16) => Array.from({ length: k }, (_, i) => ({ x: cx + Math.cos((i / k) * 2 * Math.PI) * r, y: cy + Math.sin((i / k) * 2 * Math.PI) * r }));
t('een ring geeft middelpunt en straal, een rommelige niet', () => {
  const c = ringMiddelpunt(ring(100, 200, 40));
  assert.ok(Math.abs(c.x - 100) < 0.01 && Math.abs(c.r - 40) < 0.01);
  assert.equal(ringMiddelpunt([{ x: 0, y: 0 }, { x: 1, y: 1 }]), null);
  assert.equal(ringMiddelpunt([{ x: 0, y: 0 }, { x: 50, y: 0 }, { x: 100, y: 0 }, { x: 150, y: 0 }, { x: 200, y: 0 }, { x: 0, y: 5 }]), null);
});
t('alleen ruime rotondes buiten de stad, ver uit elkaar, de grootste eerst', () => {
  const wegen = [
    { roundabout: true, pts: ring(5000, 100, 30), name: 'Oost' },
    { roundabout: true, pts: ring(5100, 100, 50) },               // te dicht bij de eerste, kleiner? groter: wint
    { roundabout: true, pts: ring(100, 100, 40) },                // in de stad
    { roundabout: true, pts: ring(-6000, 3000, 10) },             // te klein
    { roundabout: true, pts: ring(-6000, 3000, 35), bridge: true },
    { roundabout: false, pts: ring(8000, 0, 40) },
    { roundabout: true, pts: ring(-4000, -4000, 28) },
  ];
  const z = driftRotondes(wegen);
  assert.equal(z.length, 2);
  assert.equal(z[0].r, 58); assert.match(z[1].id, /^rot-?\d+_-?\d+$/);
  assert.ok(z.every((q) => Math.hypot(q.x, q.y) > 2500));
  assert.deepEqual(driftRotondes(wegen), z, 'stabiel');
  assert.equal(driftRotondes(null).length, 0);
  assert.equal(driftRotondes(wegen, [{ x: 5050, y: 100 }]).length, 1, 'bestaande zones tellen mee');
});
console.log(`${n} groepen ok`);
