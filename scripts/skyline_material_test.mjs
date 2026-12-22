// #1613: een skylinemateriaal wordt nooit nog eens omhuld. Elke extra laag zette 'uniform float skyCapNear' er opnieuw bij: de
// fragmentshader compileerde niet (WebGL: useProgram: program not valid, de landmark onzichtbaar) en elke laag was een nieuw programma.
import fs from 'node:fs';
import assert from 'node:assert';

const src = fs.readFileSync(new URL('../game/js/scene3d.js', import.meta.url), 'utf8');
const body = /const skylineMats[\s\S]*?\nfunction useSkylineMaterials/.exec(src)[0].replace(/\nfunction useSkylineMaterials$/, '');
const skylineMaterial = new Function('SKYLINE_FOG', `${body}\nreturn skylineMaterial;`)({ capNear: { value: 0.55 }, capFar: { value: 1 } });
const mat = () => ({ userData: {}, onBeforeCompile() {}, clone: mat });

const base = mat();
const s = skylineMaterial(base);
assert.strictEqual(skylineMaterial(base), s, 'een keer per bronmateriaal');
assert.strictEqual(skylineMaterial(s), s, 'een skylinemateriaal blijft zichzelf');
const shader = { uniforms: {}, fragmentShader: '#include <fog_fragment>' };
skylineMaterial(skylineMaterial(s)).onBeforeCompile(shader);
assert.strictEqual(shader.fragmentShader.match(/uniform float skyCapNear;/g).length, 1, 'de uniform staat er een keer in');
console.log('skyline_material_test: ALLES OK');
