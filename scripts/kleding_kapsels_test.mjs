// Kapsels op het modulaire hoofd (#1611 B2): het pack heeft maar enkele hoofden, dus veel kapsels zagen er hetzelfde uit. Deze test telt per
// geslacht hoeveel verschillende lijven (vorm en kleur) de zeventien kapsels geven, en bewaakt dat kaal en kortgeknipt niet meer als gewoon kort haar
// verschijnen. Zonder GPU, zonder Electron; niet in beeld bekeken.
//   node scripts/kleding_kapsels_test.mjs
import './node3d.mjs';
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
for (const kind of ['cap', 'beanie', 'flatcap']) for (const st of Object.keys(HS.SHELL_STYLES)) {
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
