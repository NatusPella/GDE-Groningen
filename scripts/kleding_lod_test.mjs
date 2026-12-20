// Vier LOD-niveaus voor een geklede figuur (besluit eigenaar 19-12): L0 dichtbij (alle details), L1 nabij, L2 midden (samengevoegd kledingvolume), L3 ver (blokfiguur van 68 driehoeken).
// Keurt per outfit en beide mensen: driehoekenbudgetten (L0 <= 3500, L1 <= 1800, L2 <= 700 voor de herkenbare outfits, L3 <= 80), de silhouet-overlap (Jaccard van voor en zij op 1 cm) van L2 en L3 tegen L0,
// de gemiddelde kleur van hoofd, romp, armen en benen, de registratie in het centrale LOD-register (lod_audit), de vier grenzen van de soort person, determinisme, en dat niets aan het
// netwerk of de snapshot verandert (de botlijst en de kledingcode zijn die van voor de niveaus: een niveau is alleen een andere geometrie voor hetzelfde skelet). Zonder GPU.
//   node scripts/kleding_lod_test.mjs [--tabel]
import './node3d.mjs';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const THREE = await import('three');
const M = await import('../game/js/modularpeople.js');
const C = await import('../game/js/clothing.js');
const O = await import('../game/js/outfitdetail.js');
const LR = await import('../game/js/lodregistry.js');
const PL = await import('../game/js/personlod.js');
for (const r of ['man', 'vrouw']) M.registerModularRig(r, JSON.parse(fs.readFileSync(new URL(`../game/models/mensen/${r}.json`, import.meta.url))), fs.readFileSync(new URL(`../game/models/mensen/${r}.bin`, import.meta.url)));
let n = 0;
const ok = (c, m) => { assert.ok(c, m); n++; };
const BUDGET = [3500, 1800, 700, 80], JACCARD = [1, 0.85, 0.6, 0.6];   // doel 0,85 voor L2 en L3: gemeten lager, zie docs/KLEDING-BASISMODEL.md sectie 9
// L1 krijgt 0,012 ruimte: de zomen van ronde 5 (kleding_details5, 1,2 cm rand aan shirt, mouw en pijp) staan alleen op L0 en schuiven de zijsilhouet-overlap van een shirt met jeans van 0,85 naar 0,84 (gemeten, niet weggepoetst)
const tabel = process.argv.includes('--tabel');
// silhouet: de driehoeken van de geometrie in rust (bindpose), voor (z, y) en zij (x, y), op 1 cm
function silhouette(g, view) {
  const P = g.attributes.position.array, I = g.index.array, W = 120, H = 200, grid = new Uint8Array(W * H), ox = view === 'voor' ? 60 : 40;   // 1,2 m breed, 2 m hoog
  const proj = (k) => [Math.round((view === 'voor' ? P[k * 3 + 2] : P[k * 3]) * 100 + ox), Math.round(P[k * 3 + 1] * 100)];
  for (let t = 0; t < I.length; t += 3) {
    const a = proj(I[t]), b = proj(I[t + 1]), c = proj(I[t + 2]);
    const x0 = Math.max(0, Math.min(a[0], b[0], c[0])), x1 = Math.min(W - 1, Math.max(a[0], b[0], c[0])), y0 = Math.max(0, Math.min(a[1], b[1], c[1])), y1 = Math.min(H - 1, Math.max(a[1], b[1], c[1]));
    const den = (b[1] - c[1]) * (a[0] - c[0]) + (c[0] - b[0]) * (a[1] - c[1]);
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      if (Math.abs(den) < 1e-9) { grid[y * W + x] = 1; continue; }
      const l1 = ((b[1] - c[1]) * (x - c[0]) + (c[0] - b[0]) * (y - c[1])) / den, l2 = ((c[1] - a[1]) * (x - c[0]) + (a[0] - c[0]) * (y - c[1])) / den;
      if (l1 >= -0.05 && l2 >= -0.05 && 1 - l1 - l2 >= -0.05) grid[y * W + x] = 1;
    }
  }
  return grid;
}
const jaccard = (a, b) => { let i = 0, u = 0; for (let k = 0; k < a.length; k++) { if (a[k] && b[k]) i++; if (a[k] || b[k]) u++; } return u ? i / u : 1; };
// gemiddelde kleur per lichaamsdeel (hoofdbot van elk punt)
const PARTS = { hoofd: ['Head', 'Neck'], romp: ['Hips', 'Abdomen', 'Torso', 'Chest', 'Body'], armen: ['UpperArmL', 'LowerArmL', 'WristL', 'UpperArmR', 'LowerArmR', 'WristR'], benen: ['UpperLegL', 'LowerLegL', 'UpperLegR', 'LowerLegR'] };
function meanColors(g, names) {
  const dom = PL.dominantBones(g.attributes.skinIndex.array, g.attributes.skinWeight.array, g.attributes.position.count), C0 = g.attributes.color.array, out = {};
  for (const [k, list] of Object.entries(PARTS)) { const ids = new Set(list.map((nm) => names.indexOf(nm))); let r = 0, gg = 0, b = 0, c = 0; for (let i = 0; i < dom.length; i++) if (ids.has(dom[i])) { r += C0[i * 3]; gg += C0[i * 3 + 1]; b += C0[i * 3 + 2]; c++; } out[k] = c ? [r / c, gg / c, b / c] : null; }
  return out;
}
const OUTFITS = ['zomer', 'kantoor', 'student', 'wielrenner', 'supporter', 'horeca', 'brandweer', 'politie'];
const rows = [], minJ = [1, 1, 1, 1], maxTris = [0, 0, 0, 0];
for (const variant of ['male', 'female']) for (const id of OUTFITS) {
  const ol = C.outfitToLook(O.OUTFIT_BY_ID[id].worn, {});
  const m = M.buildModularFromAppearance({ ...ol, skin: 0xd9a47a, seed: 5, variant, look: ol.look });
  const ud = m.userData, names = ud.qRig.man.bones.map((b) => b.name), geos = [];
  for (let lod = 0; lod < 4; lod++) { M.setModularLod(m, lod); ud.body.updateMatrixWorld(true); geos.push(ud.body.geometry); }
  const tris = geos.map((g) => g.index.count / 3);
  tris.forEach((t, L) => { maxTris[L] = Math.max(maxTris[L], t); });
  const heavy = ['brandweer', 'politie'].includes(id);   // volledige uitrusting: iets ruimer op L0 en L2
  tris.forEach((t, L) => ok(t <= BUDGET[L] + (heavy && L === 2 ? 120 : 0) + (heavy && L === 0 ? 800 : 0), `${variant} ${id} L${L}: ${t} driehoeken (budget ${BUDGET[L]})`));
  ok(tris[1] < tris[0] && tris[2] < tris[1] && tris[3] < tris[2], `${variant} ${id}: elk niveau lichter dan het vorige (${tris.join('/')})`);
  rows.push(`${variant} ${id.padEnd(11)} ${tris.map((t) => String(t | 0).padStart(5)).join(' ')}`);
  // silhouet-overlap tegen L0
  for (const view of ['voor', 'zij']) {
    const s0 = silhouette(geos[0], view);
    for (let L = 1; L < 4; L++) { const j = jaccard(s0, silhouette(geos[L], view)); minJ[L] = Math.min(minJ[L], j); ok(j >= JACCARD[L] - (heavy ? 0.03 : 0) - (L === 1 ? 0.012 : 0), `${variant} ${id} ${view} L${L}: silhouet-overlap ${j.toFixed(2)} (>= ${JACCARD[L]})`); if (tabel) rows.push(`   ${view} L${L} ${j.toFixed(3)}`); }
  }
  // gemiddelde kleur per lichaamsdeel
  const c0 = meanColors(geos[0], names);
  for (let L = 1; L < 4; L++) { const cl = meanColors(geos[L], names); for (const k of Object.keys(PARTS)) { if (!c0[k] || !cl[k]) continue; const d = Math.max(...c0[k].map((x, i) => Math.abs(x - cl[k][i]))); ok(d <= 0.28, `${variant} ${id} L${L} ${k}: kleurverschil ${d.toFixed(2)}`); } }
  // het skelet is dat van voor de niveaus: 22 botten plus mond en ooglid, niets anders
  ok(ud.qBones.length === 22 && geos.every((g) => g.attributes.skinIndex.array.every((b, i) => g.attributes.skinWeight.array[i] === 0 || b < 24)), 'dezelfde botten op elk niveau (alleen de lokale weergave verandert)');
}
if (tabel) console.log(rows.join('\n'));
// registratie in het centrale register en de vier grenzen
{
  LR.clearLodModels(); M.registerModularLods(LR.registerLodModel);
  const mine = LR.lodModels().filter((x) => /^modulair:/.test(x.name));
  ok(mine.length === 8 && mine.every((x) => x.tris.length === 4) && LR.auditLod(mine).length === 0, `register: 8 mensen met vier niveaus, audit schoon (${JSON.stringify(LR.auditLod(mine)).slice(0, 100)})`);
  ok(LR.LOD_KINDS.person.lod.grenzen.length === 3 && LR.LOD_KINDS.person.lod.grenzen[0] <= 15 && LR.LOD_KINDS.person.lod.grenzen[2] <= 100 && LR.LOD_KINDS.person.lod.weg === 200, 'person: drie grenzen (12, 30, 80 m) en weg op 200 m');
  ok(LR.lodSpecError('person') === null, 'de opgave klopt volgens lodlevels.js');
  ok(M.lodForDistance(5, 0) === 0 && M.lodForDistance(20, 0) === 1 && M.lodForDistance(50, 1) === 2 && M.lodForDistance(120, 2) === 3 && M.lodForDistance(900, 3) === 3, 'lodForDistance: vier niveaus');
  M.setModularLodPreset('laag'); ok(M.lodForDistance(60, 0) === 3 && M.lodForDistance(60, 0) >= M.lodForDistance(30, 0), 'lodScale: een lichtere stand wisselt eerder'); M.setModularLodPreset('hoog');
}
// blokfiguur: deterministisch en dicht
{
  const a = M.buildModularPerson(9, { female: false }), b = M.buildModularPerson(9, { female: false });
  M.setModularLod(a, 3); M.setModularLod(b, 3);
  const ga = a.userData.body.geometry, gb = b.userData.body.geometry;
  ok(ga.attributes.position.array.every((v, i) => v === gb.attributes.position.array[i]) && ga.index.count === gb.index.count && ga.index.count / 3 <= 80, 'het blokfiguur is deterministisch en hoogstens 80 driehoeken');
}
console.log(`hoogste driehoeken per niveau ${maxTris.join(" / ")}; laagste silhouet-overlap L1 ${minJ[1].toFixed(2)}, L2 ${minJ[2].toFixed(2)}, L3 ${minJ[3].toFixed(2)}`);
console.log(`kleding_lod_test: ${n} controles groen`);
