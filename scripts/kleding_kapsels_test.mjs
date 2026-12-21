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
ok(man.size >= 11, `man: ${man.size} verschillende kapsels van ${CH.HAIR_STYLE_IDS.length}`);
ok(vrouw.size >= 8, `vrouw: ${vrouw.size} verschillende kapsels van ${CH.HAIR_STYLE_IDS.length}`);
ok(!van(man, 'bald').includes('short') && !van(man, 'buzz').includes('short') && van(man, 'bald') !== van(man, 'buzz'), 'man: kaal, kortgeknipt en kort zijn drie dingen');
console.log(`kleding_kapsels_test: ${n} checks ok (man ${man.size}, vrouw ${vrouw.size} van ${CH.HAIR_STYLE_IDS.length})`);
