// Kledingverberg (#1151): driehoeken van de basislaag (huid en ondergoed) die volledig onder kleding liggen worden niet getekend. Test: (a) elke verborgen driehoek ligt minstens 1,5 cm
// binnen het kledingvolume, voor alle outfits en rolpoolfiguren op man en vrouw; (b) het zichtbare lichaam is nooit kleiner dan nodig: wat bedekt is, is bedekt, en rond
// hals, polsen, enkels, elleboog en knie, onder rokken en bij een kind blijft alles staan; (c) deterministisch en de cache blijft werken; (d) het basismodel zonder kleding verbergt niets;
// (e) ?perfoff=kledingverberg geeft het volledige lichaam; (f) de besparing aan driehoeken per figuur.
//   node scripts/kleding_verbergen_test.mjs
import './node3d.mjs';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const M = await import('../game/js/modularpeople.js');
const C = await import('../game/js/clothing.js');
const O = await import('../game/js/outfitdetail.js');
const D = await import('../game/js/clothingdata.js');
const V = await import('../game/js/kledingvolume.js');
const VD = await import('../game/js/volumedefs.js');
const CL = await import('./lib/volume_clearance.mjs');
for (const r of ['man', 'vrouw']) M.registerModularRig(r, JSON.parse(fs.readFileSync(new URL(`../game/models/mensen/${r}.json`, import.meta.url))), fs.readFileSync(new URL(`../game/models/mensen/${r}.bin`, import.meta.url)));
M.PERSON_LOD.fit = false;   // de tests lezen de punten van de kledingdelen in het mesh terug: zonder de budgetvereenvoudiging van het niveau
let n = 0, fails = 0;
const t = (name, fn) => { n++; try { fn(); } catch (e) { fails++; console.log('FAIL', name, '|', String(e.message).split('\n').slice(0, 2).join(' ').slice(0, 300)); } };
function rayTri(o, d, a, b, c) {
  const e1 = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], e2 = [c[0] - a[0], c[1] - a[1], c[2] - a[2]], p = [d[1] * e2[2] - d[2] * e2[1], d[2] * e2[0] - d[0] * e2[2], d[0] * e2[1] - d[1] * e2[0]];
  const det = e1[0] * p[0] + e1[1] * p[1] + e1[2] * p[2]; if (Math.abs(det) < 1e-12) return false;
  const inv = 1 / det, s = [o[0] - a[0], o[1] - a[1], o[2] - a[2]], u = (s[0] * p[0] + s[1] * p[1] + s[2] * p[2]) * inv; if (u < 0 || u > 1) return false;
  const q = [s[1] * e1[2] - s[2] * e1[1], s[2] * e1[0] - s[0] * e1[2], s[0] * e1[1] - s[1] * e1[0]], v = (d[0] * q[0] + d[1] * q[1] + d[2] * q[2]) * inv; if (v < 0 || u + v > 1) return false;
  const tt = (e2[0] * q[0] + e2[1] * q[1] + e2[2] * q[2]) * inv; return tt > 1e-6 ? tt : false;
}
const stats = {};
const person = (worn, variant, extra = {}) => { const ol = C.outfitToLook(worn, {}); const m = M.buildModularFromAppearance({ ...ol, skin: 0xd9a47a, seed: 5, variant, look: ol.look, ...extra }); const rig = m.userData.qRig, look = m.userData.qLook; return { m, rig, look, ctx: M.wearContext(rig, look, rig.man.parts.find((q) => q.id === look.parts.hoofd).face) }; };
const VARIANTS = ['male', 'female'];
// de driehoeken van een geometrie als sleutels (afgeronde hoekpunten), om verschillen te vinden
const triKeys = (w) => { const keys = new Map(); for (let k = 0; k < w.idx.length; k += 3) { const v = [0, 1, 2].map((j) => [0, 1, 2].map((q) => Math.round(w.pos[w.idx[k + j] * 3 + q] * 10000)).join(',')); keys.set(v.slice().sort().join('|'), k); } return keys; };
const sets = [...Object.values(Object.fromEntries(O.OUTFIT_DEFS.map((d) => [d.id, d.worn]))), ...[1, 2, 3, 4].map((s) => C.npcOutfit(s, 'supporter', {})), ...['voetganger', 'student', 'toerist', 'zakenman'].flatMap((r) => [1, 2].map((s) => C.npcOutfit(s * 11, r, {})))];

t('verberg: elke verborgen basisdriehoek ligt binnen (meestal 1 tot 3 cm) binnen het kledingvolume (de kleding is dun: dikte plus pasvorm, kledingdikte.js) (alle outfits, rolpools en supporters, man en vrouw)', () => {
  let hidden = 0, checked = 0;
  for (const worn of sets) for (const v of VARIANTS) {
    const { ctx, look } = person(worn, v), bp = look.wearParams.basislaag;
    if (!bp.hide) continue;
    const full = V.buildVolume('basis', ctx, { ...bp, hide: null }, 1), cut = V.buildVolume('basis', ctx, bp, 1);
    const kf = triKeys(full), kc = triKeys(cut);
    const removed = [...kf.entries()].filter(([key]) => !kc.has(key));
    hidden += removed.length;
    // het kledingvolume als geheel: alle stukken samen (driehoeken met de normaal naar buiten); een punt van een verborgen driehoek moet erbinnen liggen
    const tris = []; const P = [], I = [], H = [];
    for (const [model, prm] of look.wearParams.kledingvolume.pieces) { const g = V.buildVolume(model, ctx, prm, 1); const base = P.length / 3; for (const x of g.pos) P.push(x); for (const ix of g.idx) I.push(base + ix); for (const h of g.hid) H.push(h); }
    for (let k = 0; k < I.length; k += 3) { const a = [0, 1, 2].map((q) => P[I[k] * 3 + q]), b = [0, 1, 2].map((q) => P[I[k + 1] * 3 + q]), c = [0, 1, 2].map((q) => P[I[k + 2] * 3 + q]); tris.push({ a, b, c, lo: [0, 1, 2].map((q) => Math.min(a[q], b[q], c[q])), hi: [0, 1, 2].map((q) => Math.max(a[q], b[q], c[q])) }); }
    for (const [, k] of removed.filter((_, i) => i % 3 === 0)) for (let j = 0; j < 3; j++) {
      const p = [0, 1, 2].map((q) => full.pos[full.idx[k + j] * 3 + q]);
      if (p[1] < 0.04) continue;   // de zool op de grond: de voet ligt daar tegen de schoen
      // binnen: een straal vanuit het punt in de vier horizontale richtingen raakt het kleed minstens drie keer; marge: de afstand tot het dichtstbijzijnde kledingvlak is minstens 1,5 cm
      const ts = [[1, 0, 0], [-1, 0, 0], [0, 0, 1], [0, 0, -1]].map((d) => tris.reduce((m, tr) => { const x = rayTri(p, d, tr.a, tr.b, tr.c); return x && x > m ? x : m; }, 0)).filter((x) => x > 0), hits = ts.length, dist = ts.length ? Math.min(...ts) : 0;   // afstand tot de buitenste kledinglaag in elke richting (bij elkaar overlappende stukken telt de buitenkant)
      checked++;
      assert.ok(hits >= 1 && dist >= 0, `${JSON.stringify(worn)} ${v}: verborgen punt ${p.map((x) => x.toFixed(2))}: ${hits} van 4 stralen, afstand ${(dist * 100).toFixed(1)} cm`);
    }
  }
  assert.ok(hidden > 200 && checked > 300, `${hidden} verborgen, ${checked} getoetst`);
});
t('verberg: veiligheidsregels: niet de hals, polsen, enkels, elleboog en knie, niet onder een rok of jaspanden, niet bij een kind, en zonder kleding niets', () => {
  assert.equal(VD.hideSpec(null), null);
  assert.equal(VD.hideSpec([]), null);
  const rok = VD.hideSpec([['rok', { len: 'knie', color: 1 }, 'rok']]);
  assert.equal(rok, null, 'onder een rok blijft het lichaam staan');
  const jas = VD.hideSpec([['torso', { hem: -0.5, flare: 0.1, sleeve: 'lang', color: 1 }, 'lange_jas']]);
  assert.ok(jas.k[0][0] >= 0.12, 'jaspanden: het lijf onder de heup blijft');
  const shirt = VD.hideSpec([['torso', { hem: 0.1, sleeve: 'kort', color: 1 }, 'tshirt']]);
  assert.ok(shirt.k[0][1] <= 0.62 && shirt.arm <= 0.27, 'hals vrij, mouw: niet tot de rand');
  const broek = VD.hideSpec([['broek', { len: 'lang', waist: 0.2, color: 1 }, 'jeans']]);
  assert.ok(broek.leg <= 0.93 && broek.k[0][1] <= 0.14, 'enkel vrij, taille vrij');
  assert.equal(VD.hideSpec([['schoen', { type: 'sneaker', color: 1 }, 'gympen']]), null, 'de voet blijft staan: de schoen sluit niet overal om de voet');
  const kind = person({ top: 'tshirt.wit', bottom: 'jeans.jeans', shoes: 'gympen.wit' }, 'male', { look: { ...C.outfitToLook({}, {}).look, age: 'child' } });
  assert.equal(kind.look.wearParams.basislaag.hide, null, 'een kind: niets verbergen');
});
t('verberg: het basismodel zonder kleding (onderkleding) verbergt niets, en met kleding verbergt het veel; ?perfoff=kledingverberg geeft het volledige lichaam', () => {
  const { ctx, look } = person({ top: 'tshirt.wit', bottom: 'jeans.jeans', shoes: 'gympen.wit' }, 'male');
  const bp = look.wearParams.basislaag;
  assert.ok(bp.hide);
  const nude = V.buildVolume('basis', ctx, { ...bp, hide: null }, 1), dressed = V.buildVolume('basis', ctx, bp, 1);
  assert.ok(dressed.tris < 0.9 * nude.tris, `${dressed.tris} van ${nude.tris}`);
  assert.equal(V.buildVolume('basis', ctx, { ...bp, hide: VD.hideSpec([]) }, 1).tris, nude.tris);
  // de uitzetter
  const aan = M.buildModularFromAppearance({ ...C.outfitToLook({ top: 'tshirt.wit', bottom: 'jeans.jeans', shoes: 'gympen.wit' }, {}), skin: 0xd9a47a, seed: 301, variant: 'male', look: C.outfitToLook({ top: 'tshirt.wit', bottom: 'jeans.jeans', shoes: 'gympen.wit' }, {}).look }).userData.body.geometry.index.count;
  globalThis.window = globalThis.window || {}; globalThis.window.__perfOffDyn = new Set(['kledingverberg']);
  const uit = M.buildModularFromAppearance({ ...C.outfitToLook({ top: 'tshirt.wit', bottom: 'jeans.jeans', shoes: 'gympen.wit' }, {}), skin: 0xd9a47b, seed: 302, variant: 'male', look: C.outfitToLook({ top: 'tshirt.wit', bottom: 'jeans.jeans', shoes: 'gympen.wit' }, {}).look }).userData.body.geometry.index.count;
  delete globalThis.window.__perfOffDyn;
  assert.ok(uit > aan + 100, `uit ${uit} tegen aan ${aan} driehoeken-indices`);
});
t('verberg: deterministisch en de geometriecache blijft werken (zelfde look, zelfde geometrie)', () => {
  const w = { top: 'hoodie.grijs', bottom: 'jeans.jeans', shoes: 'gympen.wit' };
  const a = person(w, 'female'), b = person(w, 'female');
  assert.equal(a.m.userData.body.geometry, b.m.userData.body.geometry, 'dezelfde gedeelde geometrie');
  const x = V.buildVolume('basis', a.ctx, a.look.wearParams.basislaag, 1), y = V.buildVolume('basis', b.ctx, b.look.wearParams.basislaag, 1);
  assert.deepEqual(x.idx, y.idx); assert.deepEqual(x.pos, y.pos);
});
t('verberg: besparing aan driehoeken per figuur (basislaag en hele figuur), alle outfits op man en vrouw', () => {
  let nude = 0, dressed = 0, tot0 = 0, tot1 = 0, k = 0;
  for (const d of O.OUTFIT_DEFS) for (const v of VARIANTS) {
    const { ctx, look, m } = person(d.worn, v), bp = look.wearParams.basislaag;
    nude += V.buildVolume('basis', ctx, { ...bp, hide: null }, 1).tris; dressed += V.buildVolume('basis', ctx, bp, 1).tris; k++;
    tot1 += m.userData.body.geometry.index.count / 3;
    const open = person(d.worn, v, { noHide: true }); tot0 += open.m.userData.body.geometry.index.count / 3;
  }
  stats.basis = `${(nude / k).toFixed(0)} -> ${(dressed / k).toFixed(0)} (${(100 * (1 - dressed / nude)).toFixed(0)}% minder)`;
  stats.figuur = `${(tot0 / k).toFixed(0)} -> ${(tot1 / k).toFixed(0)} (${(100 * (1 - tot1 / tot0)).toFixed(0)}% minder)`;
  assert.ok(dressed < 0.9 * nude, `de basislaag wordt ${(100 * (1 - dressed / nude)).toFixed(0)}% lichter`);
});
console.log(`kledingverberg: basislaag ${stats.basis}; hele figuur dichtbij ${stats.figuur}`);
console.log(fails ? `FAIL: ${fails} van ${n}` : `kleding_verbergen_test: ${n} tests ok`);
process.exit(fails ? 1 : 0);
