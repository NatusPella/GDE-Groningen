// Kleding en basislaag volgen het lijf in alle animatieclips van de modulaire mens (#1151): voor elke clip (begin, midden, eind van de cyclus) op drie outfits en beide
// mensen: alle punten van basislaag en kleding blijven eindig, geen kant rekt meer dan 2,6 keer ten opzichte van de rust (geen scheuren bij elleboog, knie en heup), en de
// punten blijven bij hun bot (geen los vliegende punten). Zonder GPU; de skinning is die van three (applyBoneTransform). Geeft per clip ok of niet ok.
//   node scripts/kleding_animatie_test.mjs
import './node3d.mjs';
import fs from 'node:fs';
const THREE = await import('three');
const M = await import('../game/js/modularpeople.js');
const C = await import('../game/js/clothing.js');
const O = await import('../game/js/outfitdetail.js');
for (const r of ['man', 'vrouw']) M.registerModularRig(r, JSON.parse(fs.readFileSync(new URL(`../game/models/mensen/${r}.json`, import.meta.url))), fs.readFileSync(new URL(`../game/models/mensen/${r}.bin`, import.meta.url)));
M.PERSON_LOD.fit = false;   // de tests lezen de punten van de kledingdelen in het mesh terug: zonder de budgetvereenvoudiging van het niveau
const MAXREK = 2.6;   // extreme standen (vallen, springen, zitten, hurken); lopen en rennen hebben de strengere grens hieronder. Ter vergelijking: de eigen driehoeken van het pack rekken in dezelfde clips tot 2,6 (Walk), 2,8 (Run), 4,3 (Sprint), 5,1 (hurken)
const STRENG = { Idle: 1.7, Idle_Neutral: 1.7, Walk: 1.7, Run: 1.8 };
const cases = [['brandweer', 'male'], ['kantoor', 'female'], ['zomer', 'male'], ['supporter', 'female']];
const v = new THREE.Vector3(), table = {};
let fails = 0, n = 0;
for (const [id, variant] of cases) {
  const ol = C.outfitToLook(O.OUTFIT_BY_ID[id].worn, {});
  const m = M.buildModularFromAppearance({ ...ol, skin: 0xd9a47a, seed: 5, variant, look: ol.look });
  const rig = m.userData.qRig, look = m.userData.qLook, g = m.userData.body.geometry, nv = g.attributes.position.count, I = g.index.array;
  // alles wat kleding of lijf is: de kledingdelen achteraan
  const wearIds = look.wear, size = (wid) => { const prm = look.wearParams[wid]; const e = [...rig.wearCache.entries()].find(([k, w]) => w && w.id === wid && k.endsWith(JSON.stringify(prm || null))); return e ? e[1].pos.length / 3 : 0; };
  const start = nv - wearIds.reduce((a, w) => a + size(w), 0), nb = rig.man.bones.length;
  const rest = new Float32Array(nv * 3);
  for (let i = 0; i < nv; i++) { v.fromBufferAttribute(g.attributes.position, i); rest[i * 3] = v.x; rest[i * 3 + 1] = v.y; rest[i * 3 + 2] = v.z; }
  const edges = [];
  for (let k = 0; k < I.length; k += 3) { if (I[k] < start || I[k + 1] < start || I[k + 2] < start) continue; for (const [a, b] of [[0, 1], [1, 2], [2, 0]]) edges.push([I[k + a], I[k + b]]); }
  const l0 = edges.map(([a, b]) => Math.hypot(rest[a * 3] - rest[b * 3], rest[a * 3 + 1] - rest[b * 3 + 1], rest[a * 3 + 2] - rest[b * 3 + 2]));
  for (const clip of M.modularClipNames(m)) {
    let worst = 0, bad = false;
    for (const u of [0, 0.33, 0.66]) {
      if (!M.poseModularClip(m, clip, u)) { bad = true; continue; }
      m.updateMatrixWorld(true);
      const pos = new Float32Array(nv * 3);
      for (let i = start; i < nv; i++) { v.fromBufferAttribute(g.attributes.position, i); m.userData.body.applyBoneTransform(i, v); pos[i * 3] = v.x; pos[i * 3 + 1] = v.y; pos[i * 3 + 2] = v.z; if (!Number.isFinite(v.x + v.y + v.z)) bad = true; }
      edges.forEach(([a, b], k) => { if (l0[k] > 0.004) worst = Math.max(worst, Math.hypot(pos[a * 3] - pos[b * 3], pos[a * 3 + 1] - pos[b * 3 + 1], pos[a * 3 + 2] - pos[b * 3 + 2]) / l0[k]); });
    }
    n++;
    const ok = !bad && worst <= (STRENG[clip] ?? MAXREK);
    if (!ok) fails++;
    const t = (table[clip] = table[clip] || { worst: 0, ok: true });
    t.worst = Math.max(t.worst, worst); t.ok = t.ok && ok;
  }
}
for (const [clip, t] of Object.entries(table)) console.log(`${t.ok ? 'ok     ' : 'NIET OK'} ${clip.padEnd(28)} grootste rek ${t.worst.toFixed(2)}`);
console.log(fails ? `FAIL: ${fails} van ${n} (clip, outfit)` : `kleding_animatie_test: ${n} (clip, outfit) ok`);
process.exit(fails ? 1 : 0);
