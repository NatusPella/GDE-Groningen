// Beeldblad van het basismodel (alleen onderkleding): voor, zij en achter van man, vrouw en kind in drie bouwen, met de software-renderer van de kledingaudit.
// Geen Electron. Wordt door scripts/kleding_proporties_test.mjs en met de hand gebruikt:  node scripts/lib/kleding_basis_blad.mjs <uitmap>
import '../node3d.mjs';
import fs from 'node:fs';
const THREE = await import('three');
const M = await import('../../game/js/modularpeople.js');
const C = await import('../../game/js/clothing.js');
const V = await import('../../game/js/kledingvolume.js');
const { renderGeometry } = await import('./kleding_clip_png.mjs');
for (const r of ['man', 'vrouw']) if (!M.hasModularRig || !M.hasModularRig(r)) { try { M.registerModularRig(r, JSON.parse(fs.readFileSync(new URL(`../../game/models/mensen/${r}.json`, import.meta.url))), fs.readFileSync(new URL(`../../game/models/mensen/${r}.bin`, import.meta.url))); } catch (e) { /* al geregistreerd */ } }

export const SKIN = 0xd9a47a;
// Eén basismodel: de pack-delen (hoofd, handen, hals) en de basislaag, in rustpositie. Geeft { pos, col, idx (rgb 0..1), ctx, look, m } met alles in dezelfde assen als de rig.
export function basisFiguur({ variant = 'male', body = 'gemiddeld', age = 'adult', seed = 5, level = 1, worn = null } = {}) {
  const ol = C.outfitToLook(worn || {}, {});
  const look0 = { ...ol.look, ...(age === 'child' ? { age: 'child' } : age === 'old' ? { age: 'old', old: true } : {}) };
  const m = M.buildModularFromAppearance({ ...ol, skin: SKIN, seed, variant, look: look0, body });
  const rig = m.userData.qRig, look = m.userData.qLook, g = m.userData.body.geometry;
  const face = rig.man.parts.find((q) => q.id === look.parts.hoofd).face, ctx = M.wearContext(rig, look, face);
  const nv = g.attributes.position.count, wv = g.userData.wearVerts || 0, packN = worn ? nv : nv - wv;
  const pos = [], col = [], idx = [];
  const P = g.attributes.position.array, Cc = g.attributes.color.array, I = g.index.array;
  for (let i = 0; i < packN; i++) { pos.push(P[i * 3], P[i * 3 + 1], P[i * 3 + 2]); col.push(Cc[i * 3], Cc[i * 3 + 1], Cc[i * 3 + 2]); }
  for (let t = 0; t < I.length; t += 3) if (I[t] < packN && I[t + 1] < packN && I[t + 2] < packN) idx.push(I[t], I[t + 1], I[t + 2]);
  const bp = { ...look.wearParams.basislaag, hide: null };
  const w = V.buildVolume('basis', ctx, bp, level), base = pos.length / 3, c = new THREE.Color();
  if (!worn) {
    for (let i = 0; i < w.pos.length; i++) pos.push(w.pos[i]);
    for (let i = 0; i < w.col.length; i++) { c.setHex(w.col[i]); col.push(c.r, c.g, c.b); }
    for (const k of w.idx) idx.push(base + k);
  }
  return { pos: Float32Array.from(pos), col: Float32Array.from(col), idx: Uint32Array.from(idx), ctx, look, m, rig, basisTris: w.tris, packTris: idx.length / 3 - w.tris };
}
const toGeo = (parts) => {   // [{ fig, dx }] -> niet-geindexeerde geometrie
  const pos = [], col = [];
  for (const { fig, dx, dz } of parts) for (const k of fig.idx) { pos.push(fig.pos[k * 3] + dx, fig.pos[k * 3 + 1], fig.pos[k * 3 + 2] + dz); col.push(fig.col[k * 3], fig.col[k * 3 + 1], fig.col[k * 3 + 2]); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(Float32Array.from(pos), 3));
  g.setAttribute('color', new THREE.BufferAttribute(Float32Array.from(col), 3));
  return g;
};
// een blad: figuren naast elkaar; view 'voor' | 'zij' | 'achter'
export function blad(figs, view = 'voor', ppm = 500) {
  const gap = 0.9, v = view === 'achter' ? 'voor' : view;
  const parts = figs.map((fig, i) => {
    let f = fig;
    if (view === 'achter') f = { ...fig, pos: fig.pos.map((x, k) => (k % 3 === 1 ? x : -x)) };   // draai 180 graden om y
    return v === 'voor' ? { fig: f, dx: 0, dz: -i * gap } : { fig: f, dx: i * gap, dz: 0 };
  });
  const geo = toGeo(parts), n = figs.length;
  const box = v === 'voor' ? [-0.5, -0.02, (n - 1) * gap + 0.5, 1.95] : [-0.5, -0.02, (n - 1) * gap + 0.5, 1.95];
  return renderGeometry(geo, { view: v, box, ppm });
}
if (process.argv[1] && process.argv[1].endsWith('kleding_basis_blad.mjs')) {
  const out = process.argv[2] || 'basis_blad'; fs.mkdirSync(out, { recursive: true });
  const sets = { man: [['male', 'smal'], ['male', 'gemiddeld'], ['male', 'breed']], vrouw: [['female', 'smal'], ['female', 'gemiddeld'], ['female', 'breed']] };
  for (const [naam, list] of Object.entries(sets)) {
    const figs = list.map(([variant, body]) => basisFiguur({ variant, body }));
    for (const view of ['voor', 'zij', 'achter']) fs.writeFileSync(`${out}/${naam}_${view}.png`, blad(figs, view));
    console.log(naam, figs.map((f) => f.basisTris + '+' + f.packTris).join(' '));
  }
  const kids = [basisFiguur({ variant: 'male', age: 'child' }), basisFiguur({ variant: 'female', age: 'child' })];
  for (const view of ['voor', 'zij']) fs.writeFileSync(`${out}/kind_${view}.png`, blad(kids, view));
}
