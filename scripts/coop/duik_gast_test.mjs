// Samen spelen (#1579, ADR 0069): een gast zwemt en duikt, de gastheer ziet hem diep en er is geen z-fout.
// De host simuleert de figuur van de gast (coopnet.js): moveFigure laat een zwemmer het water in (f.zwemt), stapGastZwem zet z en
// adem; het snapshot (net/codec.js) draagt z; de ontvanger tekent hem als zwemmer of duiker (stepRemoteSwim).
//   node scripts/coop/duik_gast_test.mjs
import '../node3d.mjs';
import assert from 'node:assert/strict';
const { moveFigure } = await import('../../game/js/companion.js');
const { stapGastZwem } = await import('../../game/js/coopzwem.js');
const { stepRemoteSwim, swimDepth } = await import('../../game/js/swimcam.js');
const K = await import('../../game/js/net/codec.js');
const { KNOP_BUK, KNOP_SPRING } = await import('../../game/js/coopspeler.js');
let n = 0;
const t = (naam, f) => { f(); n++; console.log('ok  ' + naam); };
const meer = { bounds: [30, -1000, 40, 1000], pts: [[30, -1000], [40, -1000], [40, 1000], [30, 1000], [30, -1000]], kind: 'meer', dp: 6, lv: -2.3 };
const map = { buildingsNear: () => [], roads: [], roadsNear: () => [], waterNear: () => [meer], coveredAt: () => false, isOnBridge: () => false, elev: { has: false }, groundHeightAt: () => 0 };
const w = { map, pedestrians: [], time: 0 };
const stap = (f, knop, secs, vx = 0) => { for (let i = 0; i < secs * 30; i++) { w.time += 1 / 30; f.vx = vx; f.vy = 0; moveFigure(f, 1 / 30, w); stapGastZwem(f, map, w.time, knop, Math.abs(vx), 1 / 30); } };
const gast = { slot: 1, x: 25, y: 0, vx: 0, vy: 0, angle: 0, radius: 0.4, zwemt: true, z: 0 };

t('een gast loopt het water in en zwemt aan de waterlijn', () => {
  stap(gast, 0, 4, 2);
  assert.ok(gast.x > 31, 'in het water: ' + gast.x);
  assert.equal(gast.swimming, true);
  assert.ok(Math.abs(gast.z - swimDepth(0, w.time, 1.3, 0)) < 0.2, 'op de waterlijn: ' + gast.z);
});
t('de gast duikt met Ctrl en stijgt met Spatie, z blijft een getal', () => {
  stap(gast, KNOP_BUK, 2.5);
  assert.ok(gast.diveDepth > 2 && gast.z < swimDepth(0, w.time, 0, 0) - 2 && Number.isFinite(gast.z), 'diep: ' + gast.diveDepth);
  assert.ok(gast.diveDepth <= 5.61, 'niet door de bodem (6 m water)');
  stap(gast, KNOP_SPRING, 4);
  assert.ok(gast.diveDepth < 0.3, 'weer boven: ' + gast.diveDepth);
});
t('de gastheer ziet de gast diep: z in het snapshot en de zwemstand bij de ontvanger', () => {
  stap(gast, KNOP_BUK, 2.5);
  const snap = { players: [{ slot: 1, x: gast.x, y: gast.y, z: gast.z, angle: 0, alive: true, inVeh: false, driver: false, run: false, health: 100, vehicle: null }], shared: { money: 0, wanted: 0, clock: 12 }, mission: { stage: 0, state: 'run', present: 3 }, entities: [] };
  const d = K.decodeSnapshot(K.encodeSnapshot(1, 1, 0, snap)).players[0];
  assert.ok(Math.abs(d.z - gast.z) < 1e-3 && Number.isFinite(d.z), `z komt aan: ${d.z} tegenover ${gast.z}`);
  const b = {}; stepRemoteSwim(b, { z: d.z, inWater: true, speed: 0, dt: 0.1, surface: -2.3 });
  assert.equal(b.swimming, true); assert.ok(b.diveDepth > 2, 'de ontvanger ziet de diepte: ' + b.diveDepth); assert.equal(b.water, 'swim');
});
t('uit het water stappen zet de zwemstand terug', () => {
  stap(gast, KNOP_SPRING, 4);
  stap(gast, 0, 6, -2);
  assert.ok(gast.x < 30, 'op de kant: ' + gast.x);
  assert.equal(gast.swimming, false); assert.equal(gast.z, 0); assert.equal(gast.diveDepth, 0);
  const b = { swimming: true, water: 'swim', diveDepth: 3 }; stepRemoteSwim(b, { z: 0, inWater: false, dt: 0.1 });
  assert.equal(b.swimming, false); assert.equal(b.water, null); assert.equal(b.diveDepth, 0);
});
t('ondiep water: een gast waadt maar duikt niet', () => {
  meer.dp = 0.6; const g = { slot: 2, x: 34, y: 0, vx: 0, vy: 0, radius: 0.4, zwemt: true, z: 0 };
  stap(g, KNOP_BUK, 3); assert.ok(g.diveDepth < 0.3, 'geen duik: ' + g.diveDepth); meer.dp = 6;
});
console.log(n + ' tests groen');
