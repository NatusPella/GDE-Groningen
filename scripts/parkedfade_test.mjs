// Zachte intrede van geparkeerde auto's (#1423): de regels (parkedfade.js) en de bedrading in parked3d.js.
//   node scripts/parkedfade_test.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { bornTime, fadeProgress, patchParkedFade, PARKED_ALWAYS, PARKED_FADE_S, PARKED_FADE_MIN_M, PARKED_FADE_WARM_S } from '../game/js/parkedfade.js';
let n = 0;
const ok = (c, m) => { assert.ok(c, m); n++; };
ok(bornTime(100, 50, 10) === 50, 'ver weg en na de eerste vulling: nu geboren (dooft in)');
ok(bornTime(PARKED_FADE_MIN_M - 1, 50, 10) === PARKED_ALWAYS, 'dichtbij: meteen (daar verschijnt alleen wat achter een scherm staat)');
ok(bornTime(100, 10 + PARKED_FADE_WARM_S - 0.1, 10) === PARKED_ALWAYS, 'eerste vulling: meteen');
ok(bornTime(NaN, 50, 10) === PARKED_ALWAYS, 'onbekende afstand: meteen');
ok(fadeProgress(5, PARKED_ALWAYS) === 1, 'wat er stond is volledig');
ok(fadeProgress(5, 5) === 0 && Math.abs(fadeProgress(5 + PARKED_FADE_S / 2, 5) - 0.5) < 1e-9 && fadeProgress(99, 5) === 1, 'loopt van 0 naar 1');
let prev = 0; for (let t = 0; t < 2; t += 0.05) { const p = fadeProgress(t, 0); ok(p >= prev, 'monotoon'); prev = p; }
// shaderpatch
const mat = { onBeforeCompile: null, userData: {} }; const u = { value: 0 };
patchParkedFade(mat, u);
const sh = { uniforms: {}, vertexShader: '#include <common>\nvoid main() {\n#include <begin_vertex>\n}', fragmentShader: '#include <common>\nvoid main() {\n}' };
mat.onBeforeCompile(sh, {});
ok(sh.uniforms.uParkedNow === u, 'uniform gekoppeld');
ok(/attribute float aBorn/.test(sh.vertexShader) && /vBorn = aBorn/.test(sh.vertexShader), 'vertexshader geeft aBorn door');
ok(/discard/.test(sh.fragmentShader) && /uParkedNow/.test(sh.fragmentShader), 'fragmentshader dithert');
ok(mat.customProgramCacheKey().includes('parkedfade'), 'eigen programmasleutel');
const src = fs.readFileSync(new URL('../game/js/parked3d.js', import.meta.url), 'utf8');
ok(/patchParkedFade\(c, fadeNow\)/.test(src), 'canonieke materialen zijn gepatchte kopieen');
ok(/setAttribute\('aBorn'/.test(src) && /a\.aBorn\.array\.fill\(run\[4\]\._born/.test(src), 'elk hoekpunt krijgt de geboortetijd van zijn auto');
ok(/bornTime\(Math\.hypot\(v\.x - player\.x, v\.y - player\.y\), nowS, fadeSince\)/.test(src), 'de geboortetijd komt bij het eerste zien');
console.log(`parkedfade_test: ${n} ok`);
