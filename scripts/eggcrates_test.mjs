// M09: de eierkratten achterop (#955):  node scripts/eggcrates_test.mjs
import './node3d.mjs';
import assert from 'node:assert/strict';
const THREE = await import('three');
const E = await import('../game/js/eggcrates3d.js');

const geo = E.eggCrateGeometry();
const tris = (geo.index ? geo.index.count : geo.attributes.position.count) / 3;
assert.ok(tris < 1200 && geo.groups.length <= 1, `een mesh, bescheiden aantal driehoeken (${tris}, ${geo.groups.length} groepen)`);
geo.computeBoundingBox();
assert.ok(geo.boundingBox.min.y > 0.4 && geo.boundingBox.max.y < 1.5, 'boven de grond en lager dan de cabine');

const scene = new THREE.Scene();
const v = { x: 10, y: 20, angle: Math.PI / 2, model: { len: 4 } };
const m = E.showEggCrates(null, v, 1.5, scene);
assert.equal(scene.children.length, 1);
assert.ok(Math.abs(m.position.x - 10) < 1e-9 && Math.abs(m.position.z - 17.6) < 1e-9 && m.position.y === 1.5, 'achter het voertuig, op zijn hoogte');
assert.equal(E.showEggCrates(m, { ...v, x: 11 }, 1.5, scene), m, 'dezelfde mesh rijdt mee');
assert.equal(scene.children.length, 1);
assert.equal(E.removeEggCrates(m), null);
assert.equal(scene.children.length, 0);
console.log(`eggcrates_test: ok (${tris} driehoeken)`);
