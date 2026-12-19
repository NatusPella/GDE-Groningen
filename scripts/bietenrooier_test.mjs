// De Bietenbeer B6 (#1373): de bietenrooier als voertuigmodel. Geometriebewijs zonder beeld: afmetingen, geen NaN, driehoekenbudget,
// deterministische hash en vier wielen.
//   node scripts/bietenrooier_test.mjs
import './node3d.mjs';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
const { buildVehicleMesh } = await import('../game/js/models3d_vehicles.js');
const { BIETENROOIER_MODEL } = await import('../game/js/vehicle.js');
let n = 0, fails = 0;
const t = (name, fn) => { n++; try { fn(); } catch (e) { fails++; console.log('FAIL', name, '\n  ', String(e.stack || e.message).split('\n').slice(0, 3).join('\n  ')); } };
const bouw = () => buildVehicleMesh({ id: 'rooier-test', health: 100, model: { ...BIETENROOIER_MODEL } });
const body = (m) => m.userData.body;

t('de afmetingen passen bij het model (10,2 x 3,0 m) en niets steekt ver buiten de wielbasis', () => {
  const g = body(bouw()).geometry; g.computeBoundingBox();
  const b = g.boundingBox, L = BIETENROOIER_MODEL.len, W = BIETENROOIER_MODEL.wid;
  assert.ok(b.max.x - b.min.x <= L + 1.2 && b.max.x - b.min.x >= L - 1.5, 'lengte ' + (b.max.x - b.min.x));
  assert.ok(b.max.z - b.min.z <= W + 0.6 && b.max.z - b.min.z >= W - 1.2, 'breedte ' + (b.max.z - b.min.z));
  assert.ok(b.min.y >= -0.05 && b.max.y > 3 && b.max.y < 4.2, 'hoogte ' + b.max.y);
});
t('geen niet-eindige hoekpunten en een eerlijk driehoekenbudget', () => {
  const g = body(bouw()).geometry, p = g.attributes.position.array;
  for (let i = 0; i < p.length; i++) assert.ok(Number.isFinite(p[i]), 'NaN op ' + i);
  const tri = (g.index ? g.index.count : g.attributes.position.count) / 3;
  assert.ok(tri > 300 && tri <= 3500, 'driehoeken ' + tri);
});
t('vier wielen, de grote voorwielen voorop (de rooier rijdt met het rooiaggregaat naar +x)', () => {
  const m = bouw(); const w = m.userData.wheels;
  assert.equal(w.length, 4);
  assert.ok(w.filter((x) => x.position.x > 0).length === 2);
});
t('de geometrie is deterministisch (twee bouwsels, dezelfde hash)', () => {
  const h = () => createHash('sha1').update(Buffer.from(body(buildVehicleMesh({ id: 'x' + Math.random(), health: 100, model: { ...BIETENROOIER_MODEL, color: '#2f8a4a' } })).geometry.attributes.position.array.buffer)).digest('hex');
  assert.equal(h(), h());
});
console.log(`${n - fails}/${n} ok`);
process.exit(fails ? 1 : 0);
