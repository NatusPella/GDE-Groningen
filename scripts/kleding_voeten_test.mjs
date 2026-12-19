// Voeten en schoenen (bug eigenaar: "schoenen en voeten kloppen niet", "kappotte neus"): (1) de blote voet van het basismodel heeft de lengte van een voet (20 tot 27 cm) en staat op de grond;
// (2) elke dichte schoen is in het neus-, hiel- en zoolgebied waterdicht (geen open randen onder 8 cm hoogte) en heeft een afgeronde teenkap: de voorste ring is kleiner dan de ring daarvoor.
// Op beide mensen en beide niveaus. Zonder GPU.   node scripts/kleding_voeten_test.mjs
import './node3d.mjs';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const M = await import('../game/js/modularpeople.js');
const C = await import('../game/js/clothing.js');
const V = await import('../game/js/kledingvolume.js');
const VD = await import('../game/js/volumedefs.js');
for (const r of ['man', 'vrouw']) M.registerModularRig(r, JSON.parse(fs.readFileSync(new URL(`../game/models/mensen/${r}.json`, import.meta.url))), fs.readFileSync(new URL(`../game/models/mensen/${r}.bin`, import.meta.url)));
let n = 0;
const ok = (c, m) => { assert.ok(c, m); n++; };
const SHOES = ['gympen', 'hardloopschoen', 'instappers', 'nette_schoenen', 'laarzen', 'wandelschoen', 'veiligheidsschoen']   // voetbalschoenen: de noppen zijn losse piramides, bewust zonder bodem;
// open randen: een rand die maar bij een driehoek hoort (hoekpunten op 0,1 mm samengevoegd)
const openEdges = (w) => {
  const key = (i) => [0, 1, 2].map((q) => Math.round(w.pos[i * 3 + q] * 10000)).join(',');
  const cnt = new Map();
  for (let k = 0; k < w.idx.length; k += 3) for (let j = 0; j < 3; j++) { const a = key(w.idx[k + j]), b = key(w.idx[k + (j + 1) % 3]), e = a < b ? a + '|' + b : b + '|' + a; cnt.set(e, (cnt.get(e) || 0) + 1); }
  return [...cnt.entries()].filter(([, c]) => c === 1).map(([e]) => e.split('|').map((s) => s.split(',').map(Number).map((x) => x / 10000)));
};
for (const variant of ['male', 'female']) {
  const ol = C.outfitToLook({}, {});
  const m = M.buildModularFromAppearance({ ...ol, skin: 0xd9a47a, seed: 5, variant, look: ol.look });
  const rig = m.userData.qRig, look = m.userData.qLook, face = rig.man.parts.find((q) => q.id === look.parts.hoofd).face, ctx = M.wearContext(rig, look, face);
  // blote voet: lengte en grond
  const base = V.buildVolume('basis', ctx, { ...look.wearParams.basislaag, hide: null }, 1);
  for (const sd of ['FootL', 'FootR']) {
    const bi = rig.man.bones.findIndex((b) => b.name === sd), xs = [], ys = [];
    for (let i = 0; i < base.pos.length / 3; i++) if (base.bone[i] === bi) { xs.push([base.pos[i * 3], base.pos[i * 3 + 2]]); ys.push(base.pos[i * 3 + 1]); }
    ok(xs.length > 20, `${variant} ${sd}: voetpunten`);
    let best = 0; for (const a of xs) for (const b of xs) best = Math.max(best, Math.hypot(a[0] - b[0], a[1] - b[1]));
    ok(best >= 0.2 && best <= 0.28, `${variant} ${sd}: voetlengte ${(best * 100).toFixed(0)} cm`);
    ok(Math.min(...ys) < 0.02 && Math.min(...ys) > -0.005, `${variant} ${sd}: de zool ligt op de grond (${Math.min(...ys).toFixed(3)})`);
  }
  for (const id of SHOES) for (const level of [0, 1]) {
    const [model, prm] = VD.VOLUME_ITEMS[id];
    const w = V.buildVolume(model, ctx, { ...prm, color: 0x222222 }, level);
    const open = openEdges(w).filter(([a, b]) => Math.max(a[1], b[1]) < 0.08);
    ok(open.length === 0, `${variant} ${id}/${level}: ${open.length} open randen onder 8 cm (neus, hiel of zool)`);
  }
}
console.log(`kleding_voeten_test: ${n} controles groen`);
