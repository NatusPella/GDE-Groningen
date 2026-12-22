import assert from 'node:assert/strict';
import { kanAanhanger, wisselAanhanger, stapAanhanger, TOP_FACTOR, KOPPEL_STIL } from '../game/js/aanhangerkoppel.js';
import { hitchPoint, HITCH_REACH, MAX_FOLD } from '../game/js/towkinematics.js';
let n = 0; const ok = (t, f) => { f(); n++; console.log('ok', t); };
const trekker = (o = {}) => ({ x: 100, y: 50, angle: 0, speed: 0, model: { name: 'tractor', len: 4.5, maxSpeed: 12 }, ...o });
ok('alleen trekker en quad buiten het boerenwerk', () => {
  assert.ok(kanAanhanger(trekker())); assert.ok(kanAanhanger(trekker({ model: { name: 'quad', len: 2 } })));
  assert.ok(!kanAanhanger(trekker({ farm: 'erf1' }))); assert.ok(!kanAanhanger(trekker({ model: { name: 'sedan', len: 4 } }))); assert.ok(!kanAanhanger(trekker({ wrecked: true }))); assert.ok(!kanAanhanger(null));
  assert.equal(wisselAanhanger(trekker({ model: { name: 'sedan' } })).ok, false);
});
ok('X koppelt en ontkoppelt, alleen stilstaand', () => {
  const v = trekker({ speed: 3 });
  assert.equal(wisselAanhanger(v).ok, false); assert.equal(v.aanhanger, undefined);
  v.speed = 0; const a = wisselAanhanger(v); assert.ok(a.ok && !a.los); assert.ok(v.aanhanger);
  v.speed = KOPPEL_STIL + 1; assert.equal(wisselAanhanger(v).ok, false); assert.ok(v.aanhanger);
  v.speed = 0; const b = wisselAanhanger(v); assert.ok(b.ok && b.los); assert.equal(v.aanhanger, null);
});
ok('de aanhanger staat achter het voertuig en volgt in een bocht', () => {
  const v = trekker(); wisselAanhanger(v);
  const h = hitchPoint(v); assert.ok(Math.abs(Math.hypot(v.aanhanger.x - h.x, v.aanhanger.y - h.y) - HITCH_REACH) < 1e-9); assert.ok(v.aanhanger.x < v.x);
  v.speed = 5; for (let i = 0; i < 120; i++) { v.angle += 0.01; v.x += Math.cos(v.angle) * 0.1; v.y += Math.sin(v.angle) * 0.1; stapAanhanger(v, 0.016); }
  assert.ok(Math.abs(Math.hypot(v.aanhanger.x - hitchPoint(v).x, v.aanhanger.y - hitchPoint(v).y) - HITCH_REACH) < 1e-6);
});
ok('topsnelheid zakt met aanhanger en komt terug zonder', () => {
  const v = trekker(); wisselAanhanger(v); v.speed = 12; stapAanhanger(v, 0.016); assert.ok(Math.abs(v.speed - 12 * TOP_FACTOR) < 1e-9);
  v.speed = -20; stapAanhanger(v, 0.016); assert.ok(Math.abs(v.speed + 12 * TOP_FACTOR) < 1e-9);
  v.speed = 0; wisselAanhanger(v); v.speed = 12; assert.equal(stapAanhanger(v, 0.016), null); assert.equal(v.speed, 12);
});
ok('achteruit met een gevouwen aanhanger geeft een tip, niet te vaak, en de hoek blijft begrensd', () => {
  const v = trekker(); wisselAanhanger(v);
  v.speed = -2; let tips = 0;
  for (let i = 0; i < 400; i++) { v.angle += 0.03; const r = stapAanhanger(v, 0.05); if (r && r.tip) tips++; assert.ok(Math.abs(r.vouw) <= MAX_FOLD + 1e-9); v.x -= Math.cos(v.angle) * 0.05; v.y -= Math.sin(v.angle) * 0.05; }
  assert.ok(tips >= 1 && tips <= 3, 'tips: ' + tips);
});
ok('een gesloopt voertuig verliest de aanhanger', () => { const v = trekker(); wisselAanhanger(v); v.wrecked = true; assert.equal(stapAanhanger(v, 0.016), null); assert.equal(v.aanhanger, null); });
console.log(n + ' tests ok');

// #1628: een gast ziet de kar: het stukje MISC_KARREN heen en terug.
{
  const { codeerKarren, leesKarren } = await import('../game/js/coopextra.js');
  const { readFileSync } = await import('node:fs');
  const w = { vehicles: [{ x: 10, y: 20, z: 1, aanhanger: { x: 7, y: 20, angle: 1 } }, { x: 9000, y: 0, aanhanger: { x: 1, y: 1, angle: 0 } }, { x: 1, y: 1 }] };
  const r = leesKarren(codeerKarren(w, [{ x: 0, y: 0 }]));
  if (r.length !== 1 || Math.abs(r[0].x - 7) > 0.01 || Math.abs(r[0].hoek - 1) > 0.05) { console.log('FOUT karren over de draad', r); process.exitCode = 1; }
  if (!/syncGastKarren\(world\)/.test(readFileSync(new URL('../game/js/coopextra3d.js', import.meta.url), 'utf8'))) { console.log('FOUT gast tekent geen kar'); process.exitCode = 1; }
}
