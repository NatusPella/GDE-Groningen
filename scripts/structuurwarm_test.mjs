// #1713: onderdoor rijden gaf een stilstand doordat de materialen van een dek, viaduct of tunnel pas bij het eerste beeld
// linkten. buildStructureWarmup legt elk constructiemateriaal één keer in de opwarm. Deze test bewijst dat de opwarm precies
// de materialen gebruikt die structureGroup voor een echte constructie op de mesh zet (zelfde object, dus hetzelfde programma),
// met dezelfde schaduwinstelling.
//   node scripts/structuurwarm_test.mjs
import './node3d.mjs';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const { buildStructureWarmup, structureGroup, STRUCTURE_MATERIALS } = await import('../game/js/roadstructures3d.js');
const warm = buildStructureWarmup();
assert.equal(warm.children.length, STRUCTURE_MATERIALS.length);
assert.equal(new Set(warm.children.map((m) => m.material)).size, STRUCTURE_MATERIALS.length, 'elk materiaal precies één keer');

// een echte constructie met een deel per materiaal
const parts = STRUCTURE_MATERIALS.map((m) => ({ m, pos: new Float32Array(9), nor: new Float32Array(9), sphere: [0, 0, 0, 1] }));
const echt = structureGroup({ elev: { walls: [] } }, { parts, hide: [] });
assert.equal(echt.children.length, STRUCTURE_MATERIALS.length);
for (const mesh of echt.children) {
  const w = warm.children.find((c) => c.material === mesh.material);
  assert.ok(w, 'de opwarm deelt het materiaal van een echte constructiemesh');
  assert.equal(w.castShadow, mesh.castShadow, 'zelfde schaduwwerper');
  assert.equal(w.receiveShadow, mesh.receiveShadow, 'zelfde schaduwontvanger');
}
// elke materiaalnaam die de bouwcode gebruikt staat in de opwarmlijst
const bron = fs.readFileSync(new URL('../game/js/roadstructures3d.js', import.meta.url), 'utf8');
const gebruikt = new Set([...bron.matchAll(/\bB\.(?:tri|quad|wallBox|box)\w*\('([a-z]+)'/g)].map((m) => m[1]));
assert.ok(gebruikt.size >= 6, 'de bouwcode gebruikt meerdere materialen');
for (const n of gebruikt) assert.ok(STRUCTURE_MATERIALS.includes(n), `materiaal ${n} staat in de opwarmlijst`);
console.log(`structuurwarm_test: ${STRUCTURE_MATERIALS.length} materialen, ${gebruikt.size} gebruikt, ok`);
