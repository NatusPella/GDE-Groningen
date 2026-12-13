// Wolkenschaduwen over het land (cloudshadow.js, atmosphere3d.js, 13-12): de parameters (dekking, drift, zonnestand, niveau),
// het periodieke ruispatroon en de bedrading in de lichtchunks.
//   node scripts/cloudshadow_test.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { CLOUD_SHADOW, cloudThreshold, cloudShadowParams, cloudDensity, cloudShade } from '../game/js/cloudshadow.js';
let n = 0;
const ok = (c, m) => { assert.ok(c, m); n++; };
const near = (a, b, e = 1e-9) => Math.abs(a - b) <= e;
const P = (o) => cloudShadowParams({ cover: 0.3, driftX: 0, driftY: 0, alpha: 0.9, daylight: 1, mist: 0, sunX: 0, sunY: 1, sunZ: 0, level: 'hoog', ...o });
const period = CLOUD_SHADOW.height / CLOUD_SHADOW.skyScale;

// de drempel is die van de hemel (cloudsky.js)
ok(near(cloudThreshold(0), 0.8) && near(cloudThreshold(1), -0.02), 'drempel: 0,80 zonder wolken, -0,02 bij een dicht dek');
ok(fs.readFileSync(new URL('../game/js/cloudsky.js', import.meta.url), 'utf8').includes('mix(0.80, -0.02, uCloudA.z * uCloudA.z * (3.0 - 2.0 * uCloudA.z) * 0.35 + uCloudA.z * 0.65)'), 'de hemel gebruikt nog dezelfde drempelformule');
ok(fs.readFileSync(new URL('../game/js/cloudsky.js', import.meta.url), 'utf8').includes('p * 0.9 + uCloudA.xy'), 'de hemel verschuift zijn ruis nog met uCloudA.xy (de schaduwen volgen die drift)');

// parameters
const helder = P({});
ok(near(helder.strength, CLOUD_SHADOW.strength * 0.9) && near(helder.invPeriod, 1 / period), 'helder weer met wat wolken: volle sterkte maal de wolkendekking');
ok(P({ cover: 1 }).strength === 0 && P({ cover: 0.95 }).strength === 0, 'een dicht dek: geen patroon (het weer dimt de zon al)');
ok(P({ cover: 0.7 }).strength < helder.strength && P({ cover: 0.7 }).strength > 0, 'half bewolkt: het patroon dooft uit');
ok(P({ daylight: 0 }).strength === 0 && P({ mist: 1 }).strength === 0 && P({ alpha: 0 }).strength === 0, 'nacht, dichte mist of onzichtbare wolken: uit');
ok(P({ level: 'laag' }).strength === 0 && P({ level: 'middel' }).strength === helder.strength, 'laag: uit; middel en hoog: aan');
ok(P({ off: true }).strength === 0, 'uitzetter (?perfoff=wolkschaduw)');
const schuin = P({ sunX: 0.6, sunY: 0.5, sunZ: -0.62 });
ok(near(schuin.offX, (0.6 / 0.5) * CLOUD_SHADOW.skyScale) && schuin.offZ < 0, 'een schuine zon verschuift het patroon naar de zon toe');
ok(near(P({ sunX: 0.99, sunY: 0.01 }).offX, (0.99 / CLOUD_SHADOW.minSunY) * CLOUD_SHADOW.skyScale), 'een lage zon werpt de schaduw niet eindeloos ver');
ok(near(P({ driftX: 0.25 }).offX - helder.offX, 0.25), 'de drift van de hemel schuift een op een mee');

// het patroon
let onder = 0, min = 1, max = 0; const N = 80;
for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) {
  const s = cloudShade(helder, (i / N) * period, (j / N) * period);
  if (s < 1 - helder.strength * 0.5) onder++;
  min = Math.min(min, s); max = Math.max(max, s);
}
const deel = onder / (N * N);
ok(max === 1 && min >= 1 - helder.strength - 1e-9 && min < 1 - helder.strength * 0.8, 'tussen 1 (open) en 1 - sterkte (onder een wolk)');
ok(deel > 0.03 && deel < 0.4, 'helder weer: een minderheid van het land ligt in de schaduw (' + deel.toFixed(2) + ')');
const half = P({ cover: 0.6 });
let onderHalf = 0;
for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) if (cloudDensity(half, (i / N) * period, (j / N) * period) > 0.5) onderHalf++;
ok(onderHalf / (N * N) > deel, 'meer dekking: meer schaduw');
for (const [x, z] of [[123, -456], [-9000, 20000], [0.5, 0.25]]) {
  ok(near(cloudShade(helder, x, z), cloudShade(helder, x + period, z), 1e-6) && near(cloudShade(helder, x, z), cloudShade(helder, x, z - 3 * period), 1e-6), 'periodiek: de omloop van de drift (uCloudA % 1) geeft geen sprong');
  ok(near(cloudShade(P({ driftX: 1, driftY: 1 }), x, z), cloudShade(helder, x, z), 1e-6), 'een hele omloop drift is hetzelfde patroon');
  ok(Math.abs(cloudShade(helder, x, z) - cloudShade(helder, x + 2, z)) < 0.03, 'zacht: 2 m verder is bijna dezelfde schaduw');
}
ok(CLOUD_SHADOW.cells.every((c) => Number.isInteger(c)), 'hele aantallen cellen per omloop');
ok(cloudShade(P({ off: true }), 5, 5) === 1, 'uit: overal vol zonlicht');

// bedrading
const a3 = fs.readFileSync(new URL('../game/js/atmosphere3d.js', import.meta.url), 'utf8');
ok(a3.includes('c.lights_pars_begin += CLOUD_PARS') && a3.includes('directLight.color *= gdeCloudK;'), 'de zon wordt gedimd waar three het directe licht verzamelt');
ok(a3.includes('c.lights_fragment_begin.includes(DIR_LIGHT_INFO)'), 'alleen als three de regels nog heeft waar dit aan hangt (anders geen kapotte shader)');
ok(a3.includes('if ( gdeCloud[ 0 ].w <= 0.0 ) return 1.0;'), 'sterkte 0 slaat de ruis over');
ok(a3.includes('mod( i, n )') && a3.includes('127.1, 311.7'), 'dezelfde periodieke ruis als de referentie');
ok(/scene\.onBeforeRender = function[^}]*CLOUD_ARRAY\[3\] = live\.cloud/.test(a3) && /scene\.onAfterRender = function[^}]*CLOUD_ARRAY\[3\] = 0/.test(a3), 'alleen de wereldscene krijgt nevel en wolkenschaduw (niet de showroom of een portret)');
const s3 = fs.readFileSync(new URL('../game/js/scene3d.js', import.meta.url), 'utf8');
ok(s3.includes('bindAtmosphere(scene);') && s3.includes('updateCloudShadow(L, world.weather, skyUniforms'), 'scene3d: gebonden aan de wereldscene en elke frame bijgewerkt');

console.log(`cloudshadow_test: ${n} controles geslaagd`);
