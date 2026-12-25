// Kapsels op het modulaire hoofd (#1611 B2): het pack heeft maar enkele hoofden, dus veel kapsels zagen er hetzelfde uit. Deze test telt per
// geslacht hoeveel verschillende lijven (vorm en kleur) de zeventien kapsels geven, en bewaakt dat kaal en kortgeknipt niet meer als gewoon kort haar
// verschijnen. Zonder GPU, zonder Electron; niet in beeld bekeken.
//   node scripts/kleding_kapsels_test.mjs
import './node3d.mjs';
const THREE = await import('https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js');
import assert from 'node:assert/strict';
import fs from 'node:fs';
const M = await import('../game/js/modularpeople.js');
const CH = await import('../game/js/clothinghair.js');
for (const r of ['man', 'vrouw']) M.registerModularRig(r, JSON.parse(fs.readFileSync(new URL(`../game/models/mensen/${r}.json`, import.meta.url))), fs.readFileSync(new URL(`../game/models/mensen/${r}.bin`, import.meta.url)));
const hashOf = (m) => {
  const a = m.userData.body.geometry.attributes;
  let h = a.position.count;
  for (const arr of [a.position.array, a.color.array]) for (let i = 0; i < arr.length; i++) h = (h * 31 + Math.round(arr[i] * 1000)) | 0;
  return h;
};
const groepen = (female) => {
  const g = new Map();
  for (const st of CH.HAIR_STYLE_IDS) {
    const m = M.buildModularFromAppearance({ variant: female ? 'female' : 'male', hairStyle: st, shirt: 0x336699, pants: 0x222222, skin: 0xd9a47a, character: female ? 'anita' : 'tammo' });
    const h = hashOf(m);
    (g.get(h) || g.set(h, []).get(h)).push(st);
  }
  return g;
};
const man = groepen(false), vrouw = groepen(true);
const van = (g, st) => [...g.values()].find((l) => l.includes(st));
let n = 0;
const ok = (c, m) => { assert.ok(c, m); n++; };
ok(man.size >= 12, `man: ${man.size} verschillende kapsels van ${CH.HAIR_STYLE_IDS.length}`);
ok(vrouw.size >= 14, `vrouw: ${vrouw.size} verschillende kapsels van ${CH.HAIR_STYLE_IDS.length}`);
ok(!van(man, 'bald').includes('short') && !van(man, 'buzz').includes('short') && van(man, 'bald') !== van(man, 'buzz'), 'man: kaal, kortgeknipt en kort zijn drie dingen');
console.log(`kleding_kapsels_test: ${n} checks ok (man ${man.size}, vrouw ${vrouw.size} van ${CH.HAIR_STYLE_IDS.length})`);

// #1611 B10 (modulaire mens): onder een pet of muts steekt geen kapselschaal door de stof (boven de rand binnen de koepel).
const HS = await import('../game/js/hairshells.js');
const face = JSON.parse(fs.readFileSync(new URL('../game/models/mensen/vrouw.json', import.meta.url))).parts.find((p) => p.id === 'Formad_Head').face;
let door = 0, punten = 0;
for (const kind of ['cap', 'beanie', 'flatcap']) for (const st of Object.keys(HS.HAIR_SHAPES)) {
  const f = M.capFrame(face, kind), c = HS.shellCounts(st, true);
  const P = new Float32Array(c.v * 3), C = new Float32Array(c.v * 3), SI = new Uint8Array(c.v * 4), SW = new Uint8Array(c.v * 4), I = new Uint16Array(c.i);
  const end = HS.shellGeometry(st, true, f, P, C, SI, SW, I, 0, 0, [1, 1, 1], 0);
  assert.equal(end.v, c.v); assert.equal(end.i, c.i);
  for (let v = 0; v < c.v; v++) {
    const dx = P[v * 3] - f.cx, dy = P[v * 3 + 1] - f.cy, dz = P[v * 3 + 2] - f.zc;
    punten++;
    if (dy >= M.capRimDy(f, dx, dz) && M.capDomeR(f, dx, dy, dz) > 1.02) door++;
  }
}
assert.equal(door, 0, `${door} van ${punten} punten steken door de pet`);
console.log(`kleding_kapsels_test: ${punten} punten onder pet of muts, niets steekt erdoor`);

// #1611: kaal en kortgeknipt mogen geen opgestoken kapsel laten staan: op de vrouw steekt geen haarpunt buiten de schedel.
{
  const style = 'buzz';
  const m = M.buildModularFromAppearance({ variant: 'female', hairStyle: style, hair: 0x123456, skin: 0xd9a47a, character: 'anita' });
  const hoofd = m.userData.qLook.parts.hoofd;
  const rigMan = JSON.parse(fs.readFileSync(new URL('../game/models/mensen/vrouw.json', import.meta.url)));
  const hf = rigMan.parts.find((p) => p.id === hoofd).face, f = M.capFrame(hf, 'none');
  const a = m.userData.body.geometry.attributes, kleur = a.color.array, P = a.position.array;
  const ref = new THREE.Color(0x123456).lerp(new THREE.Color(0xd9a47a), 0.45);
  let haar = 0, buiten = 0;
  for (let v = 0; v < a.position.count; v++) {
    if (Math.abs(kleur[v * 3] - ref.r) > 0.002 || Math.abs(kleur[v * 3 + 1] - ref.g) > 0.002 || Math.abs(kleur[v * 3 + 2] - ref.b) > 0.002) continue;
    haar++;
    if (M.capDomeR(f, P[v * 3] - f.cx, P[v * 3 + 1] - f.cy, P[v * 3 + 2] - f.zc) > M.SKULL_FIT.buzz + 0.02) buiten++;
  }
  assert.ok(haar > 20 && buiten === 0, `kortgeknipt: ${buiten} van ${haar} haarpunten buiten de schedel`);
  console.log(`kleding_kapsels_test: ${haar} stoppelpunten liggen op de schedel`);
}

// #1611: de man heeft onder zijn haar een hele schedel: kortgeknipt is daar een stoppeltint boven de haarlijn, niet op het gezicht of in de nek.
{
  const m = M.buildModularFromAppearance({ variant: 'male', hairStyle: 'buzz', hair: 0x123456, skin: 0xd9a47a });
  const a = m.userData.body.geometry.attributes, kleur = a.color.array, P = a.position.array;
  const ref = new THREE.Color(0x123456).lerp(new THREE.Color(0xd9a47a), 0.45);
  const ys = [];
  for (let v = 0; v < a.position.count; v++) if (Math.abs(kleur[v * 3] - ref.r) < 0.002 && Math.abs(kleur[v * 3 + 2] - ref.b) < 0.002) ys.push(P[v * 3 + 1]);
  assert.ok(ys.length > 15, `kortgeknipt man: ${ys.length} stoppelpunten`);
  assert.ok(Math.min(...ys) > 1.5, 'stoppels alleen op het hoofd');
  console.log(`kleding_kapsels_test: man ${ys.length} stoppelpunten op de schedel`);
}
