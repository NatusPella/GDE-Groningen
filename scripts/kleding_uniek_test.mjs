// Uniekheid van de kleding (bug eigenaar: 'sommige kledingstukken zien er precies hetzelfde uit'). Per catalogusstuk met volume een vingerafdruk: de vorm (voxels van 1,2 cm (5 mm voor schoenen, hoeden, brillen, handschoenen, sjaals en tassen) van het volume op
// niveau 1 in een vaste kleur, man en vrouw), het detail (patroonvakken, logo en tekst, dozen uit DETAIL_DEFS) en het verhaal van de maten (gewichtige parameters). Twee verschillende stukken
// in hetzelfde slot met een vormgelijkenis van VORM_MAX of meer en hetzelfde detail zijn hetzelfde stuk met een andere naam: de test faalt en toont de lijst.
//   node scripts/kleding_uniek_test.mjs        (UNIEK_LIJST=1 toont ook de dichtstbijzijnde paren)
import assert from 'node:assert/strict';
import './node3d.mjs';
const M = await import('../game/js/modularpeople.js');
const C = await import('../game/js/clothing.js');
const V = await import('../game/js/kledingvolume.js');
const VD = await import('../game/js/volumedefs.js');
const OD = await import('../game/js/outfitdetail.js');
const D = await import('../game/js/clothingdata.js');
const CAT = await import('../game/js/kledingcatalogus.js');
const fs = await import('node:fs');
for (const r of ['man', 'vrouw']) if (!(M.hasModularRig && M.hasModularRig(r))) M.registerModularRig(r, JSON.parse(fs.readFileSync(new URL(`../game/models/mensen/${r}.json`, import.meta.url))), fs.readFileSync(new URL(`../game/models/mensen/${r}.bin`, import.meta.url)));
M.PERSON_LOD.fit = false;

export const VORM_MAX = 0.93;   // Jaccard-gelijkenis van de voxelverzamelingen: hoger is dezelfde vorm
const VOX_KLEIN = 0.005, VOX = 0.012, SKIN = 0xd9a47a;
const ctxOf = (variant) => { const ol = C.outfitToLook({ top: 'tshirt.wit', bottom: 'jeans.jeans', shoes: 'gympen.wit' }, {}); const m = M.buildModularFromAppearance({ ...ol, skin: SKIN, seed: 5, variant, look: ol.look }); const rig = m.userData.qRig, look = m.userData.qLook; return M.wearContext(rig, look, rig.man.parts.find((q) => q.id === look.parts.hoofd).face); };
const ctxs = [ctxOf('male'), ctxOf('female')];
const stripColor = (o) => JSON.parse(JSON.stringify(o, (k, v) => (k === 'color' || k === 'color2' || k === 'band' || k === 'stripe' || k === 'hakColor' || k === 'sole' || k === 'skin' ? undefined : v)));

function vormVan(id) {
  const vox = ['shoes', 'hat', 'glasses', 'hands', 'neck', 'back'].includes(D.ITEM_BY_ID[id].slot) ? VOX_KLEIN : VOX;
  const [model, prm, second] = VD.VOLUME_ITEMS[id], parts = [[model, prm]]; if (second) parts.push(second);
  const set = new Set();
  ctxs.forEach((ctx, ci) => {
    for (const [mo, pr] of parts) {
      let w; try { w = V.buildVolume(mo, ctx, { ...pr, color: 0x808080 }, 1); } catch { continue; }
      if (!w) continue;
      for (let t = 0; t < w.idx.length; t += 3) {   // driehoekmiddens: de vorm van het oppervlak
        const a = w.idx[t] * 3, b = w.idx[t + 1] * 3, c = w.idx[t + 2] * 3, p = [0, 1, 2].map((q) => (w.pos[a + q] + w.pos[b + q] + w.pos[c + q]) / 3);
        set.add(ci + mo + ':' + p.map((x) => Math.round(x / vox)).join(','));
      }
    }
  });
  return set;
}
const jaccard = (a, b) => { let i = 0; const [s, l] = a.size < b.size ? [a, b] : [b, a]; for (const x of s) if (l.has(x)) i++; return i / (a.size + b.size - i || 1); };
const detailVan = (id) => JSON.stringify({ d: OD.DETAIL_DEFS[id] ? stripColor(OD.DETAIL_DEFS[id]) : null, m: (() => { const m = CAT.CAT_META[id] || {}; return [m.stof, m.logo, m.plek, m.slogan, m.prop]; })() });
const paramVan = (id) => JSON.stringify(stripColor(VD.VOLUME_ITEMS[id]));

const ids = Object.keys(VD.VOLUME_ITEMS).filter((id) => D.ITEM_BY_ID[id]);
const fp = ids.map((id) => ({ id, slot: D.ITEM_BY_ID[id].slot, vorm: vormVan(id), detail: detailVan(id), param: paramVan(id), naam: D.ITEM_BY_ID[id].label }));
const dup = [], close = [];
for (let i = 0; i < fp.length; i++) for (let j = i + 1; j < fp.length; j++) {
  const a = fp[i], b = fp[j]; if (a.slot !== b.slot) continue;
  if (a.detail !== b.detail) continue;
  const s = a.param === b.param ? 1 : jaccard(a.vorm, b.vorm);
  (s >= VORM_MAX ? dup : close).push([s, a, b]);
}
close.sort((x, y) => y[0] - x[0]);
if (process.env.UNIEK_LIJST) for (const [s, a, b] of close.slice(0, 25)) console.log('  dichtbij', s.toFixed(2), a.id, '~', b.id);
for (const [s, a, b] of dup) console.log('  GELIJK', s.toFixed(2), a.slot, a.id, `(${a.naam})`, '=', b.id, `(${b.naam})`);
console.log(`kleding_uniek_test: ${fp.length} stukken, ${dup.length} gelijke paren (drempel ${VORM_MAX})`);
assert.equal(dup.length, 0, `${dup.length} paren kledingstukken zijn gelijk`);
console.log('kleding_uniek_test: groen');
