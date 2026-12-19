// Driving ranges en midgetgolf (#1673, #1666): plekken uit de banen, rondes, de baanfysica en de kaart.
//   node scripts/golfplekken_test.mjs
import assert from 'node:assert/strict';
import { rangesVoorVenues, vlagVoorBal, rangeUitslag, RANGE_VLAGGEN, MIDGET_PLEKKEN, midgetSlag, richtingNaarKop, midgetKaart, midgetMedaille, MIDGET_MAX_SLAGEN } from '../game/js/golfplekken.js';

let n = 0;
const t = (naam, f) => { f(); n++; console.log(`ok ${naam}`); };

t('vier ranges naast de grootste banen, stabiel', () => {
  const v = [1, 2, 3, 4, 5, 6].map((i) => ({ id: 'v' + i, name: 'Baan ' + i, x: i * 100, y: 0, holes: new Array(i % 4 + 3) }));
  const r = rangesVoorVenues(v);
  assert.equal(r.length, 4);
  assert.deepEqual(rangesVoorVenues(v.slice().reverse()).map((x) => x.id), r.map((x) => x.id));
  assert.equal(rangesVoorVenues([]).length, 0);
  assert.equal(rangesVoorVenues([{ id: 'x', name: 'x', x: NaN, y: 1 }]).length, 0);
});
t('de ronde loopt de vlaggen langs en de uitslag telt', () => {
  const r = { id: 'range-a' };
  assert.deepEqual([0, 1, 2, 3].map((i) => vlagVoorBal(r, i)).sort((a, b) => a - b), [...RANGE_VLAGGEN]);
  assert.equal(vlagVoorBal(r, 0), vlagVoorBal(r, 0));
  const goed = rangeUitslag([2, 4, 6]), slecht = rangeUitslag([null, null, null]);
  assert.ok(goed.punten > slecht.punten && goed.medaille >= 2 && slecht.medaille === 0 && /water/.test(slecht.tekst));
});
t('drie plekken met zes banen en een speelbare kop', () => {
  assert.equal(MIDGET_PLEKKEN.length, 3);
  for (const p of MIDGET_PLEKKEN) { assert.equal(p.banen.length, 6); for (const b of p.banen) assert.ok(b.par >= 2 && b.par <= 4 && Math.abs(b.kopX) < b.breedte / 2); }
});
t('een zachte bal recht op de kop valt erin, een harde rolt erover', () => {
  const b = MIDGET_PLEKKEN[0].banen[0];
  // zonder hindernis: zoek de kracht waarmee de bal bij de kop stilvalt
  let gevonden = null;
  for (let k = 0.2; k <= 1; k += 0.002) { const u = midgetSlag(b, { x: 0, y: 0 }, 0, k); if (u.binnen) { gevonden = k; break; } }
  assert.ok(gevonden, 'er is een kracht die erin valt');
  assert.equal(midgetSlag(b, { x: 0, y: 0 }, 0, 1).binnen, false, 'volle kracht gaat erover');
  assert.equal(midgetSlag(b, { x: 0, y: 0 }, 0, 0).x, 0);
  const a = midgetSlag(b, { x: 0, y: 0 }, 0.1, 0.6), c = midgetSlag(b, { x: 0, y: 0 }, 0.1, 0.6);
  assert.deepEqual(a, c, 'zelfde slag, zelfde uitkomst');
});
t('de rand en een blok houden de bal op de baan', () => {
  const b = MIDGET_PLEKKEN[0].banen[2];
  for (const r of [-1, -0.5, 0.5, 1]) { const u = midgetSlag(b, { x: 0, y: 0 }, r, 0.9); assert.ok(Math.abs(u.x) <= b.breedte / 2 && u.y >= 0 && u.y <= b.lengte + 0.7, `rand bij ${r}`); }
  const u = midgetSlag(b, { x: 0, y: 3 }, 0, 0.55);
  assert.ok(u.y < 6 + 0.4 + 0.1 || Math.abs(u.x) > 0.3, 'het eiland ligt in de weg');
});
t('richting naar de kop en de kaart', () => {
  const b = MIDGET_PLEKKEN[0].banen[1];
  assert.ok(Math.abs(richtingNaarKop(b, { x: 0, y: 0 })) < 0.1 && richtingNaarKop(b, { x: 0, y: 0 }) > 0);
  const p = MIDGET_PLEKKEN[0];
  const k = midgetKaart(p, [2, 3, 3, 3, 4, 4]);
  assert.equal(k.par, 19); assert.equal(k.verschil, 0); assert.equal(k.klaar, true);
  assert.equal(midgetKaart(p, [99, 0]).slagen[0], MIDGET_MAX_SLAGEN);
  assert.deepEqual([-3, 0, 3, 5].map(midgetMedaille), [3, 2, 1, 0]);
});
console.log(`${n} groepen ok`);
