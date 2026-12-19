// GeoBuilder.box (pixelart3d.js) gebruikt een gedeelde eenheidsdoos in plaats van een BoxGeometry per doos: dezelfde hoekpunten, uv's en kleuren
// als de oude weg (geo(new BoxGeometry) met composeMatrix), en veel sneller.
//   node scripts/geobuilder_box_test.mjs
import './node3d.mjs';
const THREE = await import('three');
const { GeoBuilder, composeMatrix } = await import('../game/js/pixelart3d.js');
let n = 0, bad = 0;
const ok = (c, name) => { n++; if (!c) { bad++; console.log('FAIL ' + name); } };
const cases = [[0, 0, 0, 1, 1, 1, 0, 0, 0], [1.5, 2, -3, 4, 0.2, 7, 0.3, 0, 0], [0, 5, 0, 0.1, 8, 0.1, 0, 1.2, 0.4], [-2, 1, 2, 3, 3, 3, 0.5, -0.7, 1.1]];
for (const [x, y, z, sx, sy, sz, rx, ry, rz] of cases) {
  const A = new GeoBuilder(2), B = new GeoBuilder(2);
  A.box(x, y, z, sx, sy, sz, 0xa5523a, 1, rx, ry, rz);
  B.geo(new THREE.BoxGeometry(sx, sy, sz), composeMatrix(x, y, z, rx, ry, rz), 0xa5523a, 1);
  const a = A.build(), b = B.build();
  ok(a.attributes.position.count === b.attributes.position.count, 'zelfde aantal hoekpunten');
  let d = 0; for (let i = 0; i < a.attributes.position.array.length; i++) d = Math.max(d, Math.abs(a.attributes.position.array[i] - b.attributes.position.array[i]));
  ok(d < 1e-5, `posities gelijk (${d})`);
  let du = 0; for (let i = 0; i < a.attributes.uv.array.length; i++) du = Math.max(du, Math.abs(a.attributes.uv.array[i] - b.attributes.uv.array[i]));
  ok(du < 1e-5, 'uv gelijk');
  ok(a.attributes.color.array.every((v, i) => v === b.attributes.color.array[i]) && a.attributes.normal.array.every((v, i) => v === b.attributes.normal.array[i]), 'kleur en normaal gelijk');
}
console.log(`geobuilder_box_test: ${n - bad}/${n} ok`);
process.exit(bad ? 1 : 0);
