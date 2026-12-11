// Water bij een kruising op maaiveld (G10, #1460): de tegelbouw snijdt het water terug tot buiten het kruisingsvlak
// (worldbuilder.js clearJunctionWater, dezelfde telling als scripts/world/kruising_water_audit.mjs).
//   node scripts/junction_water_test.mjs
import './node3d.mjs';
import assert from 'node:assert/strict';

const WB = await import('../game/js/worldbuilder.js');
const { pointInPolygon } = await import('../game/js/polygon.js');
let ok = 0;
const test = (naam, fn) => { fn(); ok++; console.log(`ok  ${naam}`); };

const area = (P) => Math.abs(P.reduce((a, p, i) => { const q = P[(i + 1) % P.length]; return a + p[0] * q[1] - q[0] * p[1]; }, 0)) / 2;
// een T-kruising op (0, 0): drie wegeinden, de breedste 8 m (schijf 4 + JUNCTION_BANK)
const tee = (extra = {}) => [
  { cat: 'normal', width: 8, pts: [[-60, 0], [0, 0]], ...extra },
  { cat: 'normal', width: 8, pts: [[0, 0], [60, 0]] },
  { cat: 'minor', width: 4, pts: [[0, 0], [0, -60]] },
];
const R = 8 / 2 + WB.JUNCTION_BANK;
// natte monsters zoals de audit ze neemt: 16 richtingen op de halve en de hele straal
const wet = (water, r = R) => {
  let n = 0;
  for (let a = 0; a < 16; a++) for (const f of [0.5, 1]) {
    const x = Math.cos((a * Math.PI) / 8) * r * f * 0.999, y = Math.sin((a * Math.PI) / 8) * r * f * 0.999;
    if (water.some((w) => pointInPolygon(x, y, w.pts))) n++;
  }
  return n;
};
const rect = (x0, y0, x1, y1) => [[x0, y0], [x1, y0], [x1, y1], [x0, y1], [x0, y0]];

test('een vaart langs de kruising: de oever wijkt tot buiten de schijf', () => {
  const w = { pts: rect(-40, 2, 40, 30) };
  assert.ok(wet([w]) > 0, 'het water ligt eerst in het kruisingsvlak');
  const was = area(w.pts.slice(0, -1));
  assert.equal(WB.clearJunctionWater(tee(), [w]), 1);
  assert.equal(wet([w]), 0);
  const nu = area(w.pts.slice(0, -1));
  assert.ok(nu < was && was - nu < Math.PI * R * R, `alleen de hap gaat eraf (${(was - nu).toFixed(1)} m2)`);
  assert.deepEqual(w.pts[0], w.pts[w.pts.length - 1], 'de ring blijft dicht');
  // de rest van de oever ligt waar hij lag
  assert.ok(w.pts.some((p) => p[0] === -40 && p[1] === 2) && w.pts.some((p) => p[0] === 40 && p[1] === 30));
});

test('een lange rechte oever krijgt alleen punten in de schijf erbij', () => {
  const w = { pts: rect(-2000, 3, 2000, 40) };
  WB.clearJunctionWater(tee(), [w]);
  assert.ok(w.pts.length < 5 + 40, `${w.pts.length} punten`);
  assert.equal(wet([w]), 0);
});

test('een sloot die vlak langs de kruising loopt (beide oevers in de schijf)', () => {
  const w = { pts: rect(-30, 1.5, 30, 3.5) };
  WB.clearJunctionWater(tee(), [w]);
  assert.equal(wet([w]), 0);
});

test('water dat het midden van de kruising bedekt blijft (een droog dek, markDryRoad)', () => {
  const w = { pts: rect(-10, -10, 10, 10) };
  const was = JSON.stringify(w.pts);
  assert.equal(WB.clearJunctionWater(tee(), [w]), 0);
  assert.equal(JSON.stringify(w.pts), was);
});

test('een kruising op een brug, in een tunnel of op de oprit van een viaduct telt niet', () => {
  for (const extra of [{ bridge: true }, { tunnel: true }, { layer: 1 }, { z: [5.8, 4.9] }]) {
    const w = { pts: rect(-40, 2, 40, 30) };
    assert.equal(WB.clearJunctionWater(tee(extra), [w]), 0, JSON.stringify(extra));
  }
  // een profiel dat op maaiveld eindigt (0,3 m) is wel een kruising
  const w = { pts: rect(-40, 2, 40, 30) };
  assert.equal(WB.clearJunctionWater(tee({ z: [3, 0.3] }), [w]), 1);
});

test('twee wegeinden zijn geen kruising; een fietspad telt niet mee', () => {
  const w = { pts: rect(-40, 2, 40, 30) };
  assert.equal(WB.clearJunctionWater(tee().slice(0, 2), [w]), 0);
  assert.equal(WB.clearJunctionWater([...tee().slice(0, 2), { cat: 'cycle', width: 2, pts: [[0, 0], [0, -30]] }], [w]), 0);
});

test('een ring die in de schijf begint, sluit langs de cirkel', () => {
  const w = { pts: [[0, 3], [40, 3], [40, 30], [-40, 30], [-40, 3], [0, 3]] };
  WB.clearJunctionWater(tee(), [w]);
  assert.equal(wet([w]), 0);
  assert.deepEqual(w.pts[0], w.pts[w.pts.length - 1]);
});

test('zelfde invoer, zelfde ring (de bouw blijft deterministisch)', () => {
  const a = { pts: rect(-40, 2, 40, 30) }, b = { pts: rect(-40, 2, 40, 30) };
  WB.clearJunctionWater(tee(), [a]); WB.clearJunctionWater(tee(), [b]);
  assert.equal(JSON.stringify(a.pts), JSON.stringify(b.pts));
});

console.log(`\n${ok} tests geslaagd`);
