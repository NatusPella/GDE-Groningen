// Geparkeerde auto's bakken alleen het volle model (#1548):
//   node scripts/parkedlod_test.mjs
// Een gebakken blok (parked3d.js) heeft geen LOD-wissel. De meshes 'lod1' en 'lod2' van een voertuig (vehiclelod3d.js) zijn
// vereenvoudigde kopieen van niveau 0; ze meebakken zette er 1700 tot 2600 driehoeken per auto bij (30 % van het totaal, perf-meting
// 12-12) en gaf bij het wekken van de auto (live model) een andere vorm. Dit test de keuze en de bedrading.
import './node3d.mjs';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const { lodDuplicate } = await import('../game/js/parked3d.js');
let n = 0;
const t = (name, f) => { n++; try { f(); } catch (e) { console.log('FAIL', name, '\n  ', String(e.message).split('\n')[0]); process.exitCode = 1; } };

t('lod1 en lod2 zijn kopieen, de rest niet', () => {
  assert.ok(lodDuplicate({ name: 'lod1' }) && lodDuplicate({ name: 'lod2' }));
  for (const name of ['', 'naden', 'body', 'wheel', 'lookGlow', 'lod0', 'lod3', 'lod:vehicle']) assert.ok(!lodDuplicate({ name }), name);
});
t('bedrading: protoFor slaat ze over en telt wat het scheelt', () => {
  const src = fs.readFileSync(new URL('../game/js/parked3d.js', import.meta.url), 'utf8');
  assert.ok(/if \(lodDuplicate\(o\)\) \{ skippedTris/.test(src), 'de traverse slaat lodDuplicate over');
  assert.ok(src.indexOf('lodDuplicate(o)') < src.indexOf('const lamp = Array.isArray(o.material)'), 'vóór het verwerken van de materialen');
});
t('de naam komt uit vehiclelod3d.js', () => {
  const src = fs.readFileSync(new URL('../game/js/vehiclelod3d.js', import.meta.url), 'utf8');
  assert.ok(/m\.name = m === m1 \? 'lod1' : 'lod2'/.test(src), 'attachVehicleLods noemt de meshes lod1 en lod2');
});
const { bakeBudget, URGENT_R } = await import('../game/js/parked3d.js');
t('een blok dichtbij krijgt een ruimer budget, ver weg het oude', () => {
  assert.ok(bakeBudget(1, URGENT_R - 1) > bakeBudget(40, Infinity));
  assert.equal(bakeBudget(1, URGENT_R + 1), bakeBudget(1));
  assert.equal(bakeBudget(0, Infinity), bakeBudget(0));
});
t('een nieuwe auto breekt een lopende bak niet af', () => {
  const src = fs.readFileSync(new URL('../game/js/parked3d.js', import.meta.url), 'utf8');
  assert.ok(!/c\.dirty = true; c\.job = null/.test(src), 'geen herstart per nieuwe auto');
  assert.ok(/c\.dirty = c\.baking !== c\.added/.test(src), 'wat tijdens de bak bijkwam komt in de volgende');
});
console.log(process.exitCode ? 'FAIL' : `parkedlod_test ok (${n} controles)`);
