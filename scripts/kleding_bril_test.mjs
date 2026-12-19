// Brillen (bug eigenaar: "de leesbril heeft geen transparante glazen"): een heldere bril (leesbril) heeft een open montuur: een straal van voren naar het midden van elk oog raakt geen enkele
// driehoek van de bril; een zonnebril heeft wel een glasvlak. Op beide mensen. Zonder GPU.   node scripts/kleding_bril_test.mjs
import './node3d.mjs';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const M = await import('../game/js/modularpeople.js');
const C = await import('../game/js/clothing.js');
const V = await import('../game/js/kledingvolume.js');
for (const r of ['man', 'vrouw']) M.registerModularRig(r, JSON.parse(fs.readFileSync(new URL(`../game/models/mensen/${r}.json`, import.meta.url))), fs.readFileSync(new URL(`../game/models/mensen/${r}.bin`, import.meta.url)));
let n = 0;
const ok = (c, m) => { assert.ok(c, m); n++; };
function hit(o, d, a, b, c) {   // Moller-Trumbore, dubbelzijdig
  const e1 = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], e2 = [c[0] - a[0], c[1] - a[1], c[2] - a[2]], p = [d[1] * e2[2] - d[2] * e2[1], d[2] * e2[0] - d[0] * e2[2], d[0] * e2[1] - d[1] * e2[0]];
  const det = e1[0] * p[0] + e1[1] * p[1] + e1[2] * p[2]; if (Math.abs(det) < 1e-12) return false;
  const inv = 1 / det, s = [o[0] - a[0], o[1] - a[1], o[2] - a[2]], u = (s[0] * p[0] + s[1] * p[1] + s[2] * p[2]) * inv; if (u < 0 || u > 1) return false;
  const q = [s[1] * e1[2] - s[2] * e1[1], s[2] * e1[0] - s[0] * e1[2], s[0] * e1[1] - s[1] * e1[0]], v = (d[0] * q[0] + d[1] * q[1] + d[2] * q[2]) * inv; if (v < 0 || u + v > 1) return false;
  return (e2[0] * q[0] + e2[1] * q[1] + e2[2] * q[2]) * inv > 0;
}
const raysHit = (w, eyes) => eyes.filter((e) => { for (let k = 0; k < w.idx.length; k += 3) { const t = [0, 1, 2].map((j) => [0, 1, 2].map((q) => w.pos[w.idx[k + j] * 3 + q])); if (hit([e.x + 1, e.c[1], e.c[2]], [-1, 0, 0], t[0], t[1], t[2])) return true; } return false; }).length;
for (const variant of ['male', 'female']) for (const level of [0, 1]) {
  const ol = C.outfitToLook({ glasses: 'leesbril.zwart' }, {});
  const m = M.buildModularFromAppearance({ ...ol, skin: 0xd9a47a, seed: 5, variant, look: ol.look });
  const rig = m.userData.qRig, face = rig.man.parts.find((q) => q.id === m.userData.qLook.parts.hoofd).face, ctx = M.wearContext(rig, m.userData.qLook, face);
  const clear = V.buildVolume('bril', ctx, { shades: false }, level), dark = V.buildVolume('bril', ctx, { shades: true }, level);
  ok(clear.tris > 10, `${variant}/${level}: montuur aanwezig`);
  ok(raysHit(clear, face.eyes) === 0, `${variant}/${level}: heldere bril: het oog is vrij (geen glasvlak)`);
  ok(raysHit(dark, face.eyes) === 2, `${variant}/${level}: zonnebril: beide ogen achter glas`);
  ok(dark.tris > clear.tris, 'een zonnebril heeft meer driehoeken (glasvlakken)');
}
console.log(`kleding_bril_test: ${n} controles groen`);
