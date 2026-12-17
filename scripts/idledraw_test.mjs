// H2 (#1460): lege draws en stille effectpools. node scripts/idledraw_test.mjs
// - emptyDraw: een instanced mesh zonder instanties en een geometrie met drawRange.count 0 tekenen niets en hoeven geen programmawissel
// - showWhen/wake: een pool is alleen zichtbaar zolang er iets in leeft; ?perfoff=h2draws zet dat uit
// - de modules roepen het aan (bron-check) en scene3d.js slaat lege draws over in de renderBufferDirect-haak
import fs from 'node:fs';
import assert from 'node:assert/strict';
import { emptyDraw, showWhen, wake } from '../game/js/idledraw3d.js';

const geo = (count = Infinity) => ({ drawRange: { start: 0, count } });
// instanced mesh
assert.equal(emptyDraw({ isInstancedMesh: true, count: 0 }, geo()), true, 'instanced zonder instanties');
assert.equal(emptyDraw({ isInstancedMesh: true, count: 1 }, geo()), false, 'instanced met een instantie');
assert.equal(emptyDraw({ isInstancedMesh: true, count: 400 }, geo()), false);
// plain mesh and lines
assert.equal(emptyDraw({ isMesh: true }, geo()), false, 'gewone mesh');
assert.equal(emptyDraw({ isLine: true }, geo(0)), true, 'lijnen met drawRange 0 (kogelstrepen zonder kogels)');
assert.equal(emptyDraw({ isLine: true }, geo(6)), false);
assert.equal(emptyDraw({ isPoints: true }, geo(0)), true, 'punten met drawRange 0');
// a batched mesh (pool) is not an instanced mesh and keeps drawing
assert.equal(emptyDraw({ isBatchedMesh: true }, geo()), false, 'multidraw-pool blijft tekenen');

// showWhen / wake
const m = { visible: true };
showWhen(m, false); assert.equal(m.visible, false, 'stil: verborgen');
showWhen(m, true); assert.equal(m.visible, true, 'levend: zichtbaar');
m.visible = false; wake(m); assert.equal(m.visible, true, 'spawn wekt de pool');
wake(m); assert.equal(m.visible, true);
showWhen(null, false); wake(undefined); // geen mesh: niets
let writes = 0;
const watched = { get visible() { return true; }, set visible(v) { writes++; } };
showWhen(watched, true); assert.equal(writes, 0, 'alleen schrijven bij verandering');
// ?perfoff=h2draws (de A/B-wissel): alles blijft zichtbaar
globalThis.window = { __perfOffDyn: new Set(['h2draws']) };
const k = { visible: false };
showWhen(k, false); assert.equal(k.visible, true, 'perfoff h2draws: oude gedrag, altijd getekend');
delete globalThis.window;

// de modules en de haak
const src = (f) => fs.readFileSync(new URL(`../game/js/${f}.js`, import.meta.url), 'utf8');
for (const [f, re] of [
  ['fx3d', /showWhen\(smoke\.mesh/], ['fx3d', /showWhen\(spark\.lines/], ['fx3d', /showWhen\(skid\.mesh/], ['fx3d', /showWhen\(pool\.mesh, any\)/],
  ['fx3d', /wake\(smoke\.mesh\)/], ['fx3d', /wake\(spark\.lines\)/], ['fx3d', /wake\(pool\.mesh\)/], ['fx3d', /wake\(skid\.mesh\)/],
  ['gunfx3d', /wake\(L\.mesh\)/], ['gunfx3d', /mesh\.visible = false/],
  ['gore3d', /showWhen\(C\.mesh, any\)/], ['gore3d', /showWhen\(D\.mesh, any\)/], ['gore3d', /showWhen\(L\.mesh, any\)/], ['gore3d', /wake\(L\.mesh\)/],
  ['knockfx3d', /showWhen\(starMesh, n > 0\)/], ['knockfx3d', /wake\(L\.mesh\)/], ['knockfx3d', /wake\(F\.mesh\)/],
  ['scene3d', /emptyDraw\(object, geometry\)/],
]) assert.match(src(f), re, `${f}: ${re}`);
// de spawn van gore-chunks loopt via updateChunks (active-vlag), dus die moet de vlag lezen
assert.match(src('gore3d'), /showWhen\(C\.mesh, C\.active\)/);
assert.match(src('gore3d'), /showWhen\(D\.mesh, D\.active\)/);
// scene3d.js blijft onder zijn grens (ADR: strikt < 4500 regels)
assert.ok(src('scene3d').split('\n').length < 4500, 'scene3d.js < 4500 regels');
console.log('idledraw_test OK');
