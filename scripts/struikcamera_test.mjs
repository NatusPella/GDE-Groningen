// S9b (kwaliteitsronde 0.70, beeld 08 wereld-prestaties: de volgcamera in een struik): een gras-struik waar de lens in of vlak boven
// staat, krimpt weg in de vertexshader (grass.js tuftMaterial, uGNear); gras en bloemen nooit. shrubNearFade is dezelfde regel in JS.
//   node scripts/struikcamera_test.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
import './node3d.mjs';
const { shrubNearFade, SHRUB_NEAR, SHRUB_NEAR_SIZE } = await import('../game/js/grass.js');

let n = 0;
const ok = (c, m) => { assert.ok(c, m); n++; };

// een struik van schaal 1,2 (ca. 1 m breed): de lens erin of er vlak boven is weg, op 3 m heel
ok(shrubNearFade(0.4, 1.2) === 0, 'de lens in de struik: weg');
ok(shrubNearFade(1.0, 1.2) === 0, 'de lens net boven de struik: weg');
ok(shrubNearFade(3.0, 1.2) === 1, 'op 3 m staat de struik er gewoon');
ok(shrubNearFade(2.0, 0.6) === 1, 'een kleine struik op 2 m staat er');
const mid = shrubNearFade(1.2 * SHRUB_NEAR_SIZE + (SHRUB_NEAR[0] + SHRUB_NEAR[1]) / 2, 1.2);
ok(mid > 0.4 && mid < 0.6, 'ertussen krimpt hij zacht (geen plop)');
let prev = -1, mono = true;
for (let d = 0; d < 4; d += 0.05) { const f = shrubNearFade(d, 1.4); if (f < prev) mono = false; prev = f; }
ok(mono, 'hoe verder de lens, hoe voller de struik');
// het gras: een bereik onder nul, dus nooit weg
ok(shrubNearFade(0, 0.3, [-2, -1]) === 1, 'gras en bloemen krimpen nooit voor de lens');

// de shader gebruikt dezelfde maat, en alleen het struikmateriaal krijgt het bereik
const src = fs.readFileSync(new URL('../game/js/grass.js', import.meta.url), 'utf8');
const m = src.match(/gf \*= smoothstep\(uGNear\.x, uGNear\.y, distance\(gip, cameraPosition\) - length\(instanceMatrix\[0\]\.xyz\) \* ([0-9.]+)\)/);
ok(m && Number(m[1]) === SHRUB_NEAR_SIZE, 'de vertexshader rekent met SHRUB_NEAR_SIZE');
ok(/const shrubMat = tuftMaterial\(0\.9, shrubFade, shrubNear\)/.test(src), 'het struikmateriaal krijgt het nabij-bereik');
ok(/const mat = tuftMaterial\(0\.82, grassFade\);/.test(src), 'het grasmateriaal niet');

console.log('struikcamera_test: ' + n + ' controles groen');
