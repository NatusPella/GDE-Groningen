// Paraplu en hondenlijn op de modulaire mens (#1756), en wat wie zit in de hand neemt. Zonder GPU, zonder Electron.
//   node scripts/animatie_paraplu_test.mjs
import './node3d.mjs';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const THREE = await import('three');
const M = await import('../game/js/modularpeople.js');
const P = await import('../game/js/models3d_people.js');
const { walkingUpper } = await import('../game/js/dailyrhythm.js');
for (const r of ['man', 'vrouw']) M.registerModularRig(r, JSON.parse(fs.readFileSync(new URL(`../game/models/mensen/${r}.json`, import.meta.url))), fs.readFileSync(new URL(`../game/models/mensen/${r}.bin`, import.meta.url)));
P.setModularPlayerLooks(true);

P.setPeopleWeather(0);
assert.ok(!P.buildPersonMesh(0x88aa44, 0xd9a47a, { seed: 1 }).userData.umbrella, 'droog weer: geen paraplu');
P.setPeopleWeather(1);
let n = 0, mesh = null;
for (let seed = 1; seed <= 60; seed++) { const m = P.buildPersonMesh(0x88aa44, 0xd9a47a, { seed }); if (m.userData.umbrella) { n++; mesh ||= m; } }
assert.ok(n >= 12 && n <= 36, `regen: ${n} van 60 met paraplu`);
P.setLeashHolder(mesh.userData.lookSeed, true);
const hand = new THREE.Vector3();
let dL = 0, dR = 0;
for (let i = 0; i < 60; i++) {
  P.animatePersonWalk(mesh, 1.2, 1 / 30);
  const s = mesh.scale.y;
  dL = Math.max(dL, M.modularHandPoint(mesh, 'L', hand).distanceTo(new THREE.Vector3(...P.LEASH_HAND).multiplyScalar(s)));
  dR = Math.max(dR, M.modularHandPoint(mesh, 'R', hand).distanceTo(new THREE.Vector3(...P.UMBRELLA_HAND).multiplyScalar(s)));
}
assert.ok(dL < 0.1, `hand aan de lijn: ${dL.toFixed(3)} m van het punt`);
assert.ok(dR < 0.1, `hand aan de paraplu: ${dR.toFixed(3)} m van het punt`);
assert.ok(mesh.userData.umbrella.visible);
P.setPeopleWeather(0);
P.animatePersonWalk(mesh, 1.2, 1 / 30);
assert.ok(!mesh.userData.umbrella.visible, 'droog: paraplu weg');

// voorbijgangers komen uit scene3d.js buildPedActor (niet uit buildPersonMesh): daar moet de paraplu ook aan de mens
assert.match(fs.readFileSync(new URL('../game/js/scene3d.js', import.meta.url), 'utf8'), /modularUmbrella\(q, 0, \{ look: p\.look \}\)/, 'voorbijgangers krijgen een paraplu');
// terrasgasten en andere zittende scènefiguren vallen niet buiten het eten en drinken (#1756)
assert.match(fs.readFileSync(new URL('../game/js/scene3d.js', import.meta.url), 'utf8'), /!p\.scene \|\| p\.pose === 'sit'/, 'zittende scènefiguren eten en drinken');
const acts = new Map();
for (let s = 0; s < 400; s++) { const a = walkingUpper(s * 1.7, 0, 13, 'zittend'); acts.set(a, (acts.get(a) || 0) + 1); }
assert.ok(acts.get('drink') > 60 && acts.get('eat') > 30 && acts.get(null) > 80, 'wie zit drinkt en eet geregeld, niet altijd');
console.log(`animatie_paraplu_test: ok (${n}/60 paraplu, hand ${dL.toFixed(3)} en ${dR.toFixed(3)} m)`);
