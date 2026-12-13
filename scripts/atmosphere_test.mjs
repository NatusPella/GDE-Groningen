// Hoogtenevel en zonnegloed in de mist (atmosphere.js, atmosphere3d.js, 13-12): de parameters per zonnestand, weer en kwaliteitsniveau,
// de gesloten integraal van de nevel, en de bedrading (mistchunks, gedeelde uniform, scene3d, water).
//   node scripts/atmosphere_test.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { ATMO, ATMO_SLOTS, ATMO_LEVELS, atmosphereParams, hazeDepth, hazeFactor, combineFog, packAtmosphere } from '../game/js/atmosphere.js';
let n = 0;
const ok = (c, m) => { assert.ok(c, m); n++; };
const near = (a, b, e = 1e-6) => Math.abs(a - b) <= e * Math.max(1, Math.abs(a), Math.abs(b));
const P = (o) => atmosphereParams({ elevation: 45, night: 0, mist: 0, overcast: 0, storm: 0, heat: 0, level: 'hoog', ...o });

// parameters
const dag = P({});
ok(near(dag.density, ATMO.dayDensity) && near(dag.falloff, ATMO.dayFalloff), 'heldere middag: de dagwaarden');
ok(near(hazeFactor(dag, 0, 300, 0), (1 - Math.exp(-ATMO.dayDensity * 300)) * ATMO.maxOpacity), 'horizontaal op de grond: gewone exponentiele nevel');
ok(hazeFactor(dag, 2, 300, 0) > 0.1 && hazeFactor(dag, 2, 300, 0) < 0.2 && hazeFactor(dag, 2, 60, 0) < 0.04, 'heldere dag: een zesde nevel op 300 m, de straat zelf blijft helder');
const goud = P({ elevation: 4 });
ok(goud.density > dag.density * 1.7 && goud.falloff > dag.falloff && goud.scatter > dag.scatter * 3, 'lage zon: dichter, lager en meer gloed');
ok(near(goud.lowSun, 1) && near(dag.lowSun, 0), 'lowSun is 1 bij een lage zon en 0 hoog aan de hemel');
const nacht = P({ elevation: -20, night: 1 });
ok(nacht.density < dag.density && nacht.scatter === 0 && nacht.lowSun === 0, 'nacht: minder nevel, geen gloed');
const mist = P({ elevation: 8, mist: 0.7 });
ok(mist.density > goud.density * 2 && mist.falloff > 1 / 40 && mist.scatter < 0.2, 'mist: een dichte, lage laag, bijna zonder gloed');
ok(P({ mist: 0.05 }).falloff < 1 / 60, 'een beetje mist trekt de laag niet meteen naar de grond');
ok(P({ overcast: 1 }).scatter === 0 && P({ storm: 1 }).scatter === 0, 'dichte bewolking of regen: geen gloed');
ok(P({ heat: 1 }).density > dag.density * 1.5, 'hitte: heiiger');
ok(P({ level: 'laag' }).scatter === 0 && P({ level: 'laag' }).density === dag.density, 'laag: wel nevel, geen gloed');
ok(P({ level: 'middel' }).scatter === dag.scatter && P({ level: 'onbekend' }).density === dag.density, 'middel als hoog; een onbekend niveau valt terug');
ok(P({ off: true }).density === 0 && P({ off: true }).scatter === 0, 'uit (?perfoff=atmo): dichtheid 0 is de gewone mist');
ok(Number.isFinite(P({ elevation: NaN, mist: NaN, heat: undefined }).density), 'NaN in de invoer geeft geen NaN');
for (const k of Object.keys(ATMO_LEVELS)) ok(['laag', 'middel', 'hoog'].includes(k), 'niveau ' + k);

// de integraal: vergelijk met een numerieke som langs de straal
const numeriek = (p, camH, dist, dy, N = 4000) => {
  let s = 0;
  for (let i = 0; i < N; i++) { const t = (i + 0.5) / N; s += p.density * Math.exp(-p.falloff * (camH + dy * t)) * (dist / N); }
  return s;
};
for (const [camH, dist, dy] of [[2, 300, 0], [2, 500, 60], [150, 1200, -150], [300, 3000, -300], [60, 9000, -10], [2, 80, 0.01], [40, 200, 97]]) {
  ok(near(hazeDepth(dag, camH, dist, dy), numeriek(dag, camH, dist, dy), 1e-4), `gesloten vorm = numerieke integraal (${camH}, ${dist}, ${dy})`);
}
ok(hazeFactor(dag, 300, 1000, 0) < hazeFactor(dag, 2, 1000, 0) * 0.15, 'hoog in de lucht, horizontaal: bijna geen nevel');
ok(hazeFactor(dag, 300, 3000, -300) > hazeFactor(dag, 300, 3000, 0) * 3, 'vanuit de lucht naar de grond: de grond ligt in de nevel');
ok(hazeFactor(mist, 45, 400, 0) < hazeFactor(mist, 2, 400, 0) * 0.6, 'mist: van 45 m hoogte kijk je er horizontaal overheen');
ok(hazeFactor(dag, 2, 1e7, 0) <= ATMO.maxOpacity + 1e-9, 'nooit boven de grootste dekking');
ok(hazeFactor(dag, -20, 100, 0) === hazeFactor(dag, 0, 100, 0), 'onder de basis (kelder, garage): dezelfde dichtheid als op de grond');
let prev = 0;
for (let d = 0; d <= 5000; d += 50) { const h = hazeFactor(goud, 2, d, 0); ok(h >= prev, 'monotoon met de afstand'); prev = h; }
ok(Number.isFinite(hazeDepth(dag, 2000, 5000, -2000)) && Number.isFinite(hazeDepth(dag, 0, 5000, 5000)), 'steil omlaag of omhoog: eindig');

// samenvoegen met de lineaire mist
ok(near(combineFog(0, 0.3), 0.3) && near(combineFog(0.4, 0), 0.4) && combineFog(1, 0.2) === 1, 'combineFog: geen van beide verbergt minder dan alleen');
ok(near(combineFog(0.5, 0.5), 0.75), 'combineFog: transmissies vermenigvuldigen');

// de gedeelde uniform
const arr = packAtmosphere(new Float32Array(ATMO_SLOTS), goud, { x: 0.6, y: 0.07, z: -0.8 }, { r: 1, g: 0.5, b: 0.25 });
ok(near(arr[3], goud.density, 1e-5) && near(arr[7], goud.scatter, 1e-5) && near(arr[8], goud.falloff, 1e-5) && near(arr[10], goud.maxOpacity, 1e-5) && near(arr[4], 1) && near(arr[2], -0.8, 1e-5), 'packAtmosphere: de twaalf getallen op hun plek');

// bedrading
const src = (f) => fs.readFileSync(new URL('../game/js/' + f, import.meta.url), 'utf8');
const a3 = src('atmosphere3d.js');
for (const c of ['fog_pars_vertex', 'fog_vertex', 'fog_pars_fragment', 'fog_fragment']) ok(a3.includes('c.' + c + ' = '), 'chunk ' + c + ' wordt vervangen');
ok(a3.includes('gdeAtmo[ 0 ].w > 0.0') && a3.includes('- 9.0, 30.0') && a3.includes('1.0 - ( 1.0 - fogFactor ) * ( 1.0 - gdeHaze )'), 'de shader volgt de referentie (zelfde klem, zelfde samenvoeging, 0 = uit)');
ok(a3.includes('smoothstep( fogNear, fogFar, vFogDepth )') && a3.includes('FOG_EXP2'), 'de gewone mist van three blijft de basis');
ok(a3.includes('three.UniformsLib.fog.gdeAtmo = ATMO_UNIFORM') && a3.includes('lib.uniforms.gdeAtmo = ATMO_UNIFORM'), 'een gedeelde uniform op elke ingebouwde shader');
ok(/new Float32Array\(ATMO_SLOTS\)/.test(a3), 'een Float32Array: UniformsUtils.clone deelt hem (geen kopie per materiaal)');
ok(a3.includes("perfOff('atmo')"), 'uitzetter voor de gepaarde meting');
const s3 = src('scene3d.js');
ok(s3.includes("from './atmosphere3d.js'") && /world\.lightMood\(L\);\s*updateAtmosphere\(L, world\.weather/.test(s3), 'scene3d: na de grading en de cutscene-stemming');
ok(src('water3d.js').includes('gdeAtmo: ATMO_UNIFORM'), 'het water doet mee');
ok(s3.split('\n').length <= 4500, 'scene3d.js blijft onder de 4500 regels');

console.log(`atmosphere_test: ${n} controles geslaagd`);
