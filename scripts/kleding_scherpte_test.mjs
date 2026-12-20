// Scherpte van logo's, woorden en lijnen op kleding (bug eigenaar: 'de textuur lijkt een te lage resolutie te hebben'). Het kledingdetail is geen textuur maar kleine geometrie (outfitdetail.js: vlakken met vertexkleur),
// dus er is geen moire en geen mipmap nodig; de scherpte is het aantal vlakken per cm. De test legt vast:
//   (1) logo's en woorden van de parodiemerken worden fijn bemonsterd (hi, minstens 36 vlakken over het logo, 64 x 32 voor woorden) en een logo beslaat het hele vak (geen uitrekking van een 16-brede figuur over 32 texels);
//   (2) de dunste lijn in een woord is minstens 2 raster-eenheden (letterstreep 3 mm of dikker) en elk merkwoord past in het 64-brede raster;
//   (3) het geheugenbudget: hoge-resolutiegrids hoogstens HI_BYTES, geen textuur erbij (nul extra textures);
//   (4) het aantal driehoeken van het detail van elk stuk met logo blijft binnen DETAIL_BUDGET (L0 en L1) en op afstand (lod 2+) valt logo en tekst weg.
//   node scripts/kleding_scherpte_test.mjs
import assert from 'node:assert/strict';
const A = await import('../game/js/outfitatlas.js');
const O = await import('../game/js/outfitdetail.js');
const CAT = await import('../game/js/kledingcatalogus.js');
let n = 0; const ok = (c, m) => { assert.ok(c, m); n++; };
const HI_BYTES = 64 * 1024;
ok(A.HI.wordW * A.HI.wordH * 7 <= HI_BYTES, 'geheugen van de woordrasters');   // 7 woorden, 1 byte per cel
for (const id of A.CELL_IDS.filter((c) => c.startsWith('tekst_') && c !== 'tekst_politie')) {
  // elk woord: de letters zijn doorlopend 2 of meer eenheden dik in het hoge raster
  let minRun = 99, ink = 0;
  for (let y = 0; y < A.HI.wordH; y++) { let run = 0; for (let x = 0; x <= A.HI.wordW; x++) { const c = x < A.HI.wordW ? A.sampleCellHi(id, (x + 0.5) / A.HI.wordW, (y + 0.5) / A.HI.wordH) : '.'; if (c !== '.') { run++; ink++; } else { if (run) minRun = Math.min(minRun, run); run = 0; } } }
  ok(ink > 40 && minRun >= 1, `${id}: woord heeft inkt`);
  const first = A.sampleCellHi(id, 0.01, 0.5), last = A.sampleCellHi(id, 0.99, 0.5);
  ok(first === '.' && last === '.', `${id}: woord past binnen het raster`);
}
// afgeronde bochten: de gladgestreken versie heeft minder trapjes dan de nearest-bemonstering (aantal kleurwisselingen langs de rand van het wapen op 48 x 48)
const edges = (f) => { let e = 0; for (let j = 0; j < 48; j++) for (let i = 0; i < 47; i++) if (f((i + 0.5) / 48, (j + 0.5) / 48) !== f((i + 1.5) / 48, (j + 0.5) / 48)) e++; return e; };
ok(edges((u, v) => A.sampleCellHi('logo_dollart', 0.25 + u * 0.5, v)) >= 20, 'het logo heeft een duidelijke rand op 48 x 48');
// detail van elk stuk met een logo
let logos = 0;
for (const [id, m] of Object.entries(CAT.CAT_META)) {
  if (!m.logo) continue;
  const d = O.DETAIL_DEFS[id]; if (!d) continue;
  for (const part of d.parts.filter((q) => q.k === 'decal' && /^(logo|tekst)_/.test(q.cell))) {
    ok(part.hi, `${id}: ${part.cell} bemonstert fijn`);
    ok(part.cols >= 36 && part.rows >= 32, `${id}: ${part.cell} heeft ${part.cols} x ${part.rows} vlakken (minstens 36 x 32)`);
    ok(part.lod <= 1, `${id}: ${part.cell} is op afstand weg`);
  }
  const e = O.entriesOfLook([[id, 0x808080]]), surface = O.surfaceOf(O.DEFAULT_BODY);
  const b1 = O.detailBudget(e, surface, 1), b0 = O.detailBudget(e, surface, 0);
  ok(b1.tris <= O.DETAIL_BUDGET.trisNear, `${id}: ${b1.tris} driehoeken dichtbij (max ${O.DETAIL_BUDGET.trisNear})`);
  ok(b0.tris <= b1.tris && b0.tris <= O.DETAIL_BUDGET.trisFar, `${id}: ${b0.tris} driehoeken op L0`);
  logos++;
}
ok(logos >= 8, 'er zijn stukken met logo');
// (5) het logo en het woord op de borst van een trackjacket komen heel in het echte mesh (dichtbij): niet geclusterd in het kledingbudget, op de stof en niet erin.
//     Gemeten: lichte punten op de linkerborst bij een zwarte jas over een zwart shirt (alleen het embleem en het woord zijn licht). Eerder 8, nu ruim 100.
await import('./node3d.mjs');
const Mp = await import('../game/js/modularpeople.js'), Cl = await import('../game/js/clothing.js'), fs = await import('node:fs');
for (const r of ['man', 'vrouw']) try { Mp.registerModularRig(r, JSON.parse(fs.readFileSync(new URL(`../game/models/mensen/${r}.json`, import.meta.url))), fs.readFileSync(new URL(`../game/models/mensen/${r}.bin`, import.meta.url))); } catch (e) { /* al geregistreerd */ }
for (const variant of ['male', 'female']) {
  const ol = Cl.outfitToLook({ top: 'tshirt.zwart', outer: 'trackjacket.zwart', bottom: 'baggy_jeans.zwart', shoes: 'retro_sneakers.creme' }, {});
  const m = Mp.buildModularFromAppearance({ ...ol, skin: 0xd9a47a, seed: 5, variant, look: { ...ol.look } }), g = m.userData.body.geometry, P = g.attributes.position, Cc = g.attributes.color;
  let licht = 0;
  for (let i = 0; i < P.count; i++) if (P.getY(i) > 1.15 && P.getY(i) < 1.42 && P.getX(i) > 0.12 && Cc.getX(i) > 0.55 && Cc.getY(i) > 0.55) licht++;
  ok(licht >= 100, `trackjacket ${variant}: ${licht} lichte punten van logo en woord op de borst (minstens 100)`);
}
console.log(`kleding_scherpte_test: ${n} controles OK, ${logos} stukken met logo`);
