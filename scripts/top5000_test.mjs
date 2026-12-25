// De top 5000 herkenbare gebouwen (game/js/top5000.js, top5000types.js, docs/TOP5000-GEBOUWEN.md): typologiebibliotheek als data,
// elk type en elke variant op een rechthoek en een L, de lijst game/data/top5000.json.gz, en met een gebouwde wereld (GAME_WORLD of
// --world=<map>, alleen lezen) een steekproef van echte panden uit de lijst. Per pand: gesloten schil per volume, omtrekdekking van de
// voetafdruk >= 99 %, Jaccard van de voetafdruk >= 0,9, wand- en nokhoogte binnen 5 % van de 3D BAG, deterministisch, driehoeken per
// niveau binnen het budget, geen NaN, de gevelkleur uit de data (gevelkleur-top-1000), de bouwtijd per pand, en een dichte straat
// (driehoeken met en zonder de tier). ?perfoff=top5000 brengt het gewone profiel terug.
//   node scripts/top5000_test.mjs [--world=<map>] [--n=40] [--json=<uitvoer>]
import './node3d.mjs';
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const arg = (k, d) => { const a = process.argv.find((x) => x.startsWith(`--${k}=`)); return a ? a.slice(k.length + 3) : d; };
const THREE = await import('three');
const T = await import('../game/js/top5000.js');
const TY = await import('../game/js/top5000types.js');
const M = await import('../game/js/models3d_buildings.js');
const FC = await import('../game/js/facadecolour.js');
const BD = await import('../game/js/buildingdetail.js');
let n = 0, bad = 0;
const ok = (c, name, info = '') => { n++; if (!c) { bad++; if (bad < 60) console.log(`FAIL ${name}${info ? ' (' + info + ')' : ''}`); } };
const report = {};
const perfOffDyn = (on) => { globalThis.window = globalThis.window || {}; globalThis.window.__perfOffDyn = on ? new Set(['top5000']) : new Set(); };
perfOffDyn(false);

// --- gesloten schil: elke gerichte rand van een volume komt precies een keer in de andere richting terug ---------------------------
const key3 = (x, y, z) => `${Math.round(x * 1000)},${Math.round(y * 1000)},${Math.round(z * 1000)}`;
function closed(tris) {
  const E = new Map();
  for (const t of tris) {
    const v = [key3(t[0], t[1], t[2]), key3(t[3], t[4], t[5]), key3(t[6], t[7], t[8])];
    if (v[0] === v[1] || v[1] === v[2] || v[0] === v[2]) continue; // een ontaarde driehoek (nul oppervlak) telt niet
    for (let i = 0; i < 3; i++) { const k = v[i] + '>' + v[(i + 1) % 3]; E.set(k, (E.get(k) || 0) + 1); }
  }
  for (const [k, c] of E) { const [a, b] = k.split('>'); if (c !== 1 || E.get(b + '>' + a) !== 1) return false; }
  return true;
}
const finite = (g) => { if (!g) return true; const a = g.attributes.position.array; for (let i = 0; i < a.length; i++) if (!Number.isFinite(a[i])) return false; return true; };
const posHash = (g) => { if (!g) return 0; const a = g.attributes.position.array; let h = 0; for (let i = 0; i < a.length; i += 7) h = (h * 31 + Math.round(a[i] * 100)) | 0; return h + ':' + a.length; };
const trisOf = (g) => (g ? g.attributes.position.count / 3 : 0);
const boundsOf = (pts) => { let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity; for (const p of pts) { x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); y0 = Math.min(y0, p[1]); y1 = Math.max(y1, p[1]); } return [x0, y0, x1, y1]; };
const copyB = (b) => { const o = {}; for (const k of Object.keys(b)) if (!k.startsWith('_')) o[k] = b[k]; return o; };

// --- 1. de bibliotheek is data --------------------------------------------------------------------------------------------------
const ENTREE = new Set(['portaal', 'trap', 'stoep', 'luifel', 'kap', 'luik']), KRONING = new Set(['toren', 'dakruiter', 'lantaarn', 'koepel', 'schoorsteen', 'opbouw', 'kap']);
const VLAK = new Set(['galerij', 'balkon', 'loggia', 'erker', 'silo', 'lamellen']), CROWN = new Set(['fronton', 'topgevel', 'trap', 'attiek', 'plat']);
for (const type of TY.TYPES) {
  const vs = TY.VARIANTS[type];
  ok(vs && vs.length >= 2 && vs.length <= 5, `${type}: 2 tot 5 varianten`, vs && vs.length);
  ok(!!TY.TYPE_NAMES[type], `${type}: Nederlandse naam`);
  for (const v of vs) {
    ok(v.rhythm && v.rhythm.bay > 1 && v.rhythm.w > 0.4 && v.rhythm.w < v.rhythm.bay && v.rhythm.hRatio > 0.2 && v.rhythm.hRatio < 0.9, `${type}/${v.key}: gevelritme`);
    ok(!v.entree || ENTREE.has(v.entree.kind), `${type}/${v.key}: entree ${v.entree && v.entree.kind}`);
    ok(!v.kroning || KRONING.has(v.kroning.kind), `${type}/${v.key}: kroning`);
    ok(!v.gevelvlak || VLAK.has(v.gevelvlak), `${type}/${v.key}: gevelvlak`);
    ok(!v.risaliet || CROWN.has(v.risaliet.crown), `${type}/${v.key}: risaliet`);
    ok(!v.wand || v.wand in (await import('../game/js/buildingprofile.js')).WALL_TONES, `${type}/${v.key}: gevelklasse bestaat (geen nieuwe kleur)`);
  }
  ok(TY.variantOf(type, 123456789, 1910) === TY.variantOf(type, 123456789, 1910), `${type}: variant deterministisch`);
}

// --- 2. elk type en elke variant op een rechthoek en een L ---------------------------------------------------------------------------
function synth() {
  const rows = [], cases = [];
  let k = 0;
  for (const type of TY.TYPES) TY.VARIANTS[type].forEach((v, vi) => {
    for (const shape of ['rect', 'L']) {
      const x = 6000 + (k % 12) * 90, y = 4000 + Math.floor(k / 12) * 90; k++;
      const w = 16 + (k % 3) * 7, d = 11 + (k % 4) * 3;
      const pts = shape === 'rect' ? [[x, y], [x + w, y], [x + w, y + d], [x, y + d]] : [[x, y], [x + w, y], [x + w, y + d * 0.5], [x + w * 0.45, y + d * 0.5], [x + w * 0.45, y + d * 1.6], [x, y + d * 1.6]];
      const pitched = v.dak !== 'flat';
      const goot = pitched ? 70 + (k % 5) * 10 : 90 + (k % 6) * 20, nok = pitched ? goot + 50 : goot;
      const bb = boundsOf(pts);
      rows.push([900000 + k, (bb[0] + bb[2]) / 2, (bb[1] + bb[3]) / 2, TY.TYPES.indexOf(type), vi, 20, 0, 0, v.jaar[0] > 0 ? v.jaar[0] + 5 : 1900, goot, nok, 0, type === 'kerk' || type === 'fabriek' ? nok / 10 + 18 : nok / 10]);
      cases.push({ type, key: v.key, shape, nok: nok / 10, goot: goot / 10, pitched, b: { type: 'yes', pts, h: Math.max(1, Math.round(goot / 31)), hm: nok / 10, rk: pitched ? 'gable' : 'flat', bounds: bb, year: 1900 } });
    }
  });
  return { rows, cases };
}
const COLS = ['id', 'x', 'y', 't', 'v', 's', 'f', 'lv', 'jaar', 'goot', 'nok', 'kleur', 'hmax'];
const S = synth();
T.setTop5000({ v: 1, types: TY.TYPES, cols: COLS, rows: S.rows });
ok(T.top5000Count() === S.rows.length, 'synthetische lijst geladen');
const synthStats = {};
// het nabije detail van een gebouwd pand (wat top5000near.js bouwt), met spoor per volume
const extraOf = (b, trace = null) => { const p = b._geo3dParts; return T.buildTop5000(p.top5000Rec, b._top5000, p.top5000In, { layer: 'extra', trace }); };
const basisMeshOf = (g) => g.children.find((o) => o.userData && o.userData.top5000Basis) || null;
for (const c of S.cases) {
  const tr = [];
  T.setTop5000Trace(tr);
  const g = M.buildBuildingMesh(c.b);
  T.setTop5000Trace(null);
  const p = c.b._geo3dParts, entry = g.userData.top5000;
  const id = `${c.type}/${c.key}/${c.shape}`;
  ok(!!entry && T.NEAR_REGISTRY.has(entry), `${id}: aangemeld voor het nabije detail`);
  if (!entry) continue;
  ok(!g.children.some((o) => o.isLOD), `${id}: geen LOD-object per pand (geen eigen tekenaanroepen)`);
  const bm = basisMeshOf(g), cap = Math.round(T.top5000Quality().basisCap * T.sizeFactor(p.top5000In.w, p.top5000In.d));
  ok(!bm || (bm.isMesh && !bm.userData.noBatch && bm.material[0] === g.userData.facadeDetail.material[0] && bm.material[1] === g.userData.facadeDetail.material[1]), `${id}: basis als gewone kindmesh met de gebouwmaterialen (in de gebouwbatch)`);
  ok(p.top5000Tris[1] <= cap && cap <= T.LEVELS[1].max * 1.3, `${id}: basis binnen het plafond`, `${p.top5000Tris[1]} > ${cap}`);
  const trE = [];
  const ex = extraOf(c.b, trE);
  // in wereldcoördinaten, net als de gevel (parts.detail): de mesh heeft geen eigen positie en de nabije mesh voegt ze zo samen
  for (const gg of [p.top5000Basis, ex.geo]) {
    if (!gg) continue;
    gg.computeBoundingBox();
    const bx = gg.boundingBox, mx = (bx.min.x + bx.max.x) / 2, mz = (bx.min.z + bx.max.z) / 2, B = c.b.bounds || boundsOf(c.b.pts);
    ok(mx > B[0] - 3 && mx < B[2] + 3 && mz > B[1] - 3 && mz < B[3] + 3, `${id}: detail op het pand (wereldcoördinaten)`, `${mx.toFixed(1)},${mz.toFixed(1)}`);
  }
  ok(ex.tris <= T.LEVELS[0].max, `${id}: nabij detail binnen 6.000`, ex.tris);
  const open = [...tr, ...trE].filter((v) => !closed(v.tris));
  ok(open.length === 0, `${id}: gesloten volumes`, open.slice(0, 3).map((v) => v.part).join(','));
  ok(finite(p.top5000Basis) && finite(ex.geo), `${id}: eindige posities`);
  ok(!ex.parts.some((n) => p.top5000Parts.includes(n)), `${id}: geen onderdeel in basis en detail tegelijk`);
  ok(!p.extra, `${id}: geen gebouwdetailpakket naast de tier`);
  for (const gg of [p.top5000Basis, ex.geo]) if (gg) ok(gg.groups.length <= 2 && gg.groups.every((q) => q.materialIndex <= 1), `${id}: twee materiaalgroepen`);
  // hoogte: wand en nok uit de data
  const rec = p.top5000Rec;
  if (c.pitched && c.shape === 'rect' && rec && rec.ridge) ok(Math.abs(rec.ridge - c.nok) <= c.nok * 0.05, `${id}: nok ${rec.ridge.toFixed(2)} binnen 5 % van ${c.nok}`);
  if (rec) ok(Math.abs(rec.depth - (c.pitched && rec.ridge ? c.goot : c.nok)) <= Math.max(0.15, 0.05 * rec.depth) || (c.pitched && !rec.ridge && Math.abs(rec.depth - c.nok) <= 0.05 * c.nok), `${id}: wandhoogte ${rec.depth.toFixed(2)} uit de data`);
  // deterministisch
  const b2 = copyB(c.b);
  M.buildBuildingMesh(b2);
  ok(posHash(b2._geo3dParts.top5000Basis) === posHash(p.top5000Basis) && posHash(extraOf(b2).geo) === posHash(ex.geo), `${id}: deterministisch`);
  const st = synthStats[c.type] || (synthStats[c.type] = { n: 0, ex: 0, basis: 0, ms: 0, vols: 0 });
  st.n++; st.ex += ex.tris; st.basis += p.top5000Tris[1]; st.ms += ex.ms + p.top5000Ms; st.vols += tr.length + trE.length;
}
report.synthetisch = Object.fromEntries(Object.entries(synthStats).map(([k, s]) => [k, { extra: Math.round(s.ex / s.n), basis: Math.round(s.basis / s.n), ms: +(s.ms / s.n).toFixed(3), volumes: Math.round(s.vols / s.n) }]));

// de schakelaar: ?perfoff=top5000 tekent het gewone profiel (met gebouwdetail waar dat hoort)
{
  perfOffDyn(true);
  const c = S.cases.find((q) => q.type === 'villa');
  const b = copyB(c.b);
  const g = M.buildBuildingMesh(b);
  ok(!g.userData.top5000 && !b._top5000 && !basisMeshOf(g), 'perfoff=top5000: geen tier');
  perfOffDyn(false);
}

// de kwaliteitsstand: het basisplafond, en hoeveel panden het nabije detail krijgen (ook minder bij belasting)
{
  const c = S.cases.find((q) => q.type === 'kerk');
  const got = {};
  for (const q of ['laag', 'middel', 'hoog']) {
    T.setTop5000Quality(q);
    const b = copyB(c.b);
    M.buildBuildingMesh(b);
    got[q] = b._geo3dParts.top5000Tris[1];
  }
  ok(got.laag <= got.middel && got.middel <= got.hoog && got.hoog > 0, `basis per stand oplopend ${JSON.stringify(got)}`);
  const cands = Array.from({ length: 40 }, (_, k) => ({ x: (k % 8) * 12, z: Math.floor(k / 8) * 12, tris: 3000 }));
  const n = (q, load) => T.selectNear(cands, 0, 0, T.QUALITY[q], load).length;
  ok(n('laag') === 0, 'laag: geen nabij detail');
  ok(n('middel') > 0 && n('middel') <= T.QUALITY.middel.near && n('hoog') > n('middel') && n('hoog') <= T.QUALITY.hoog.near, `nabij: middel ${n('middel')}, hoog ${n('hoog')}`);
  ok(n('hoog', { cpu: 2, scale: 1 }) < n('hoog') && n('hoog', { cpu: 0, scale: 0.7 }) < n('hoog'), 'nabij: minder bij belasting');
  const pick = T.selectNear(cands, 0, 0, T.QUALITY.hoog);
  ok(pick.reduce((s, i) => s + cands[i].tris, 0) <= T.QUALITY.hoog.nearTris && pick.every((i) => Math.hypot(cands[i].x, cands[i].z) <= T.QUALITY.hoog.nearDist), 'nabij: binnen straal en driehoekenbudget');
  T.setTop5000Quality('hoog');
}

// het nabije detail (top5000near.js): een mesh met hooguit twee groepen voor alle gekozen panden, de dichtstbijzijnde eerst
{
  const N = await import('../game/js/top5000near.js');
  T.NEAR_REGISTRY.clear();
  const scene = new THREE.Scene();
  const built = [];
  for (const c of S.cases.slice(0, 40)) { const b = copyB(c.b); const g = M.buildBuildingMesh(b); if (g && g.userData.top5000) { scene.add(g); built.push(g.userData.top5000); } }
  const cam = new THREE.PerspectiveCamera();
  const e0 = built[0];
  cam.position.set(e0.x, 2, e0.z);
  for (let i = 0; i < 12; i++) { N.top5000NearUpdate(cam); cam.position.x += 0.001; } // bouwt er twee per beurt
  const mesh = N.top5000NearMesh, st = N.top5000NearStats();
  ok(st.panden > 0 && st.panden <= T.QUALITY.hoog.near && st.tris <= T.QUALITY.hoog.nearTris, `nabij: ${st.panden} panden, ${st.tris} driehoeken`);
  ok(mesh.geometry.groups.length <= 2 && mesh.geometry.groups.every((g) => g.materialIndex <= 1) && mesh.material.length === 2, 'nabij: een mesh, hooguit twee groepen (twee tekenaanroepen)');
  ok(mesh.geometry.attributes.position.count / 3 === st.tris, 'nabij: de mesh bevat precies de gekozen panden');
  ok(!!e0.parts.top5000Extra, 'nabij: het dichtstbijzijnde pand is erbij');
  // weg uit de scène: dan valt het detail weg
  for (const g of [...scene.children]) scene.remove(g);
  cam.position.x += 10;
  N.top5000NearUpdate(cam);
  ok(N.top5000NearStats().panden === 0, 'nabij: niets meer als de panden uit de scène zijn');
  T.NEAR_REGISTRY.clear();
}

// een volle cache gooit niet weg wat hetzelfde beeld al gekozen heeft (crash "reading 'geo'" na lang rondlopen)
{
  const N = await import('../game/js/top5000near.js');
  T.NEAR_REGISTRY.clear();
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera();
  const src = S.cases.find((c) => c.type !== 'kerk');
  const add = (x) => { const g = M.buildBuildingMesh(copyB(src.b)); scene.add(g); const e = g.userData.top5000; e.x = x; e.z = 0; return e; };
  const see = (x) => { cam.position.set(x, 2, 0); for (let i = 0; i < 40; i++) { N.top5000NearUpdate(cam); cam.position.x += 0.001; } };
  const a = add(10000);
  see(10000);
  for (let i = 1; i < 48; i++) { add(10000 + i * 1000); see(10000 + i * 1000); } // a is nu de oudste in een volle cache
  const b = add(10001);
  let fout = '';
  try { see(10000); } catch (e) { fout = e.message; }
  ok(!fout && !!a.parts.top5000Extra && !!b.parts.top5000Extra, 'nabij: volle cache houdt de panden van dit beeld', fout);
  T.NEAR_REGISTRY.clear();
}

// een opnieuw geladen pand deelt zijn parts met de oude aanmelding: opschonen van de oude mag de nieuwe niet leegmaken
{
  const N = await import('../game/js/top5000near.js');
  T.NEAR_REGISTRY.clear();
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera();
  const src = S.cases.find((c) => c.type !== 'kerk');
  const add = (x, b = copyB(src.b)) => { const g = M.buildBuildingMesh(b); scene.add(g); const e = g.userData.top5000; e.x = x; e.z = 0; return e; };
  const see = (x) => { cam.position.set(x, 2, 0); for (let i = 0; i < 40; i++) { N.top5000NearUpdate(cam); cam.position.x += 0.001; } };
  const pand = copyB(src.b);
  const oud = add(20000, pand);
  see(20000);
  for (let i = 1; i < 48; i++) { add(20000 + i * 1000); see(20000 + i * 1000); } // oud is nu de oudste in een volle cache
  scene.remove(oud.group);
  const nieuw = add(20000, pand);
  ok(nieuw !== oud && nieuw.parts === oud.parts, 'nabij: herladen pand deelt parts');
  add(20001);
  let fout = '';
  try { see(20000); } catch (e) { fout = e.message; }
  ok(!fout && !!nieuw.parts.top5000Extra, 'nabij: herladen pand houdt zijn detail bij een volle cache', fout);
  T.NEAR_REGISTRY.clear();
}

// --- 2b. de straatbeeldtabel (game/data/top5000_straatbeeld.json): aandelen per type, deterministisch per pand -----------------------
{
  const ST = path.join(ROOT, 'game', 'data', 'top5000_straatbeeld.json');
  const st = JSON.parse(fs.readFileSync(ST, 'utf8'));
  ok(T.setTop5000Street(st), 'straatbeeldtabel geladen');
  ok(Object.keys(st.types).every((k) => TY.TYPES.includes(k)), 'straatbeeldtabel: alleen bekende typen');
  ok(Object.values(st.types).every((v) => ['kozijnWit', 'gepleisterd', 'speklagen'].every((k) => v[k] >= 0 && v[k] <= 1)), 'straatbeeldtabel: aandelen tussen 0 en 1');
  ok(Object.values(st.types).every((v) => ['kozijnWitNieuw', 'dakkapel'].every((k) => v[k] === undefined || (v[k] >= 0 && v[k] <= 1))), 'straatbeeldtabel: nieuwbouwkozijn en dakkapel tussen 0 en 1');
  // tweede ronde: elk hoofdtype minstens 25 panden met beeld
  for (const k of ['villa', 'flat', 'winkel', 'horeca', 'boerderij', 'zorg', 'kantoor', 'fabriek', 'school', 'sport', 'cultuur']) ok((st.types[k].panden || 0) >= 25, `straatbeeldtabel: ${k} minstens 25 panden`);
  ok(!/januari|februari|maart|april|mei|juni|juli|augustus|september|oktober|november|december|winter|sneeuw/i.test(JSON.stringify(st)), 'straatbeeldtabel: geen maandnaam of winterwoord');
  ok(!/\b\d{9,}\b/.test(JSON.stringify(st)), 'straatbeeldtabel: geen beeldnummers');
  // een rij oude bakstenen winkelpanden: witte kozijnen, pleister en speklagen ongeveer in het aandeel van de tabel
  const rows = [];
  for (let k = 0; k < 400; k++) rows.push([700000 + k, 9000 + (k % 20) * 40, 9000 + Math.floor(k / 20) * 40, TY.TYPES.indexOf('winkel'), 0, 20, 0, 0, 1890, 90, 140, 0, 14]);
  T.setTop5000({ v: 1, types: TY.TYPES, cols: COLS, rows });
  let wit = 0, spek = 0, n2 = 0;
  for (const r of rows) {
    const b = { pts: [[r[1] - 5, r[2] - 4], [r[1] + 5, r[2] - 4], [r[1] + 5, r[2] + 4], [r[1] - 5, r[2] + 4]] };
    const t = T.top5000For(b, r[1], r[2]);
    if (!t) continue;
    n2++; if (t.frameHex !== null) wit++; if (t.speklagen) spek++;
    const t2 = T.top5000For({ pts: b.pts }, r[1], r[2]);
    if (t2.frameHex !== t.frameHex || t2.speklagen !== t.speklagen || t2.wallHex !== t.wallHex) { ok(false, 'straatbeeld deterministisch'); break; }
  }
  ok(n2 === 400 && Math.abs(wit / n2 - st.types.winkel.kozijnWit) < 0.08, `witte kozijnen ${(wit / n2).toFixed(2)} ~ ${st.types.winkel.kozijnWit}`);
  ok(spek > 0 && spek / n2 < st.types.winkel.speklagen + 0.06, `speklagen ${(spek / n2).toFixed(2)} <= ${st.types.winkel.speklagen}`);
  // nieuwbouw (1985): het lichte kozijn volgt kozijnWitNieuw, en een variant met dakkapellen heeft ze in het aandeel dakkapel
  const rowsN = [], villaT = TY.TYPES.indexOf('villa');
  for (let k = 0; k < 400; k++) rowsN.push([710000 + k, 9000 + (k % 20) * 40, 9000 + Math.floor(k / 20) * 40, TY.TYPES.indexOf('winkel'), 0, 20, 0, 0, 1985, 90, 140, 0, 14]);
  T.setTop5000({ v: 1, types: TY.TYPES, cols: COLS, rows: rowsN });
  let witN = 0, nN = 0;
  for (const r of rowsN) { const t = T.top5000For({ pts: [[r[1] - 5, r[2] - 4], [r[1] + 5, r[2] - 4], [r[1] + 5, r[2] + 4], [r[1] - 5, r[2] + 4]] }, r[1], r[2]); if (!t) continue; nN++; if (t.frameHex === T.FRAME_WHITE) witN++; }
  const vk = TY.VARIANTS.villa.findIndex((v) => v.dakkapel);
  const rowsD = [];
  for (let k = 0; k < 400; k++) rowsD.push([720000 + k, 9000 + (k % 20) * 40, 9000 + Math.floor(k / 20) * 40, villaT, vk, 20, 0, 0, 0, 90, 140, 0, 14]);
  T.setTop5000({ v: 1, types: TY.TYPES, cols: COLS, rows: rowsD });
  let dk = 0, nD = 0;
  for (const r of rowsD) { const t = T.top5000For({ pts: [[r[1] - 5, r[2] - 4], [r[1] + 5, r[2] - 4], [r[1] + 5, r[2] + 4], [r[1] - 5, r[2] + 4]] }, r[1], r[2]); if (!t) continue; nD++; if (t.dakkapel) dk++; }
  ok(nN === 400 && Math.abs(witN / nN - st.types.winkel.kozijnWitNieuw) < 0.08, `licht kozijn nieuwbouw ${(witN / nN).toFixed(2)} ~ ${st.types.winkel.kozijnWitNieuw}`);
  ok(vk >= 0 && nD === 400 && Math.abs(dk / nD - st.types.villa.dakkapel) < 0.08, `dakkapellen villa ${(dk / nD).toFixed(2)} ~ ${st.types.villa.dakkapel}`);
  report.straatbeeld = { witteKozijnen: +(wit / n2).toFixed(2), speklagen: +(spek / n2).toFixed(2), nieuwbouwLichtKozijn: nN ? +(witN / nN).toFixed(2) : null, dakkapelVilla: +(dk / nD).toFixed(2) };
}

// --- 3. de lijst ------------------------------------------------------------------------------------------------------------------------
const LIST = path.join(ROOT, 'game', 'data', 'top5000.json.gz');
const list = fs.existsSync(LIST) ? JSON.parse(zlib.gunzipSync(fs.readFileSync(LIST))) : null;
ok(!!list, 'game/data/top5000.json.gz bestaat');
if (list) {
  const bytes = fs.statSync(LIST).size;
  ok(list.v === 1 && list.rows.length === 5000, `5000 panden (${list.rows.length})`);
  ok(bytes <= 500 * 1024, `lijst ${(bytes / 1024).toFixed(1)} kB <= 500 kB`);
  ok(JSON.stringify(list.types) === JSON.stringify(TY.TYPES), 'typen gelijk aan de bibliotheek');
  const c = Object.fromEntries(list.cols.map((k, i) => [k, i]));
  const ids = new Set(list.rows.map((r) => r[c.id]));
  ok(ids.size === list.rows.length, 'elk pand een keer');
  ok(list.rows.every((r) => r[c.v] === TY.variantOf(list.types[r[c.t]], r[c.id], r[c.jaar])), 'variant = variantOf(type, id, jaar)');
  ok(Object.keys(list).every((k) => ['v', 'bron', 'types', 'flags', 'cols', 'rows'].includes(k)) && list.rows.every((r) => r.every((v) => typeof v === 'number' || /^[wr]\d+$/.test(v))), 'geen namen in de lijst: alleen getallen en OSM-ids');
  report.lijst = { kB: +(bytes / 1024).toFixed(1), panden: list.rows.length };
}

// --- 3b. dubbele dekking: geen lijstpand dat een hero-tak al tekent (scripts/world/top5000_heroes.json, uit de documenten van de
// takken hero-stad2, hero-steden, landmarks3, hero-provincie, hero-erfgoed en stations), en de bron voor het gebouwregister --------
const HJ = path.join(ROOT, 'scripts', 'world', 'top5000_heroes.json');
const heroes = fs.existsSync(HJ) ? JSON.parse(fs.readFileSync(HJ, 'utf8')) : null;
ok(!!heroes && heroes.bronnen.length === 6, `hero-lijsten van alle zes takken (${heroes ? heroes.bronnen.map((q) => q.tak).join(', ') : 'geen'}${heroes && heroes.ontbreekt.length ? '; ontbreekt ' + heroes.ontbreekt.join(', ') : ''})`);
const HK = await import('./world/top5000_heroes.mjs');
{
  const md = '| Gebouw | OSM-way | m2 |\n|---|---|---|\n| Pand | 268957113 | 1993 |\n\nzie way/47468749 en OSM 269709175, BAG 0014100010921060\n| Station | x, y (kaart) | Status |\n|---|---|---|\n| Stad | -43, 1007 | gebouwd |\n| Dorp | 5, 6 | geen pand |\n';
  const k = HK.sleutelsUit(md, 'station');
  ok(k.osm.join() === '47468749,268957113,269709175' && k.bag.join() === '0014100010921060' && k.plek.length === 1 && k.plek[0].x === -43, 'hero-sleutels uit een document (OSM-kolom, way/, OSM n, BAG, gebouwde stations)', JSON.stringify(k));
}
const heroKeySet = new Set(), heroPlek = [];
if (heroes) for (const q of heroes.bronnen) { for (const x of q.bag) heroKeySet.add('bag:' + x); for (const x of q.osm) heroKeySet.add('osm:' + Number(x)); heroPlek.push(...q.plek); }
const heroSterker = (keys) => keys.some((k) => heroKeySet.has(k));
if (list && heroes) {
  const c = Object.fromEntries(list.cols.map((k, i) => [k, i]));
  const dubbel = list.rows.filter((r) => heroKeySet.has(T.top5000Sleutel(r[c.id])));
  ok(dubbel.length === 0, `geen lijstpand met de sleutel van een hero (${heroKeySet.size} sleutels): ${dubbel.length}`, dubbel.slice(0, 5).map((r) => r[c.id]).join(','));
  const R = heroes.stationStraal;
  const bijStation = list.rows.filter((r) => heroPlek.some((p) => { const d = Math.hypot(p.x - r[c.x], p.y - r[c.y]); return d < R.alles || (list.types[r[c.t]] === 'ov' && d < R.ov); }));
  ok(bijStation.length === 0, `geen lijstpand op een hero-station (${heroPlek.length} stations): ${bijStation.length}`);
  // de bron zoals gebouwregister.js (ADR 0090) hem leest: soort, id, een leesbare sleutel, plek, LOD-soort
  T.setTop5000(list);
  const bronnen = list.rows.map((r) => T.top5000Bron({ id: r[c.id], x: r[c.x], y: r[c.y], type: list.types[r[c.t]], v: r[c.v] }));
  ok(bronnen.every((b) => b.soort === 'top5000' && /^(bag:\d{16}|osm:\d+)$/.test(b.sleutel) && b.lod === 'building5000' && Number.isFinite(b.plek.x)), 'elke lijstregel geeft een registerbron (soort top5000, BAG- of OSM-sleutel)');
  ok(new Set(bronnen.map((b) => b.id)).size === bronnen.length && new Set(bronnen.map((b) => b.sleutel)).size === bronnen.length, 'registerbronnen: unieke ids en sleutels');
  // de pure keuze: dezelfde invoer, hetzelfde antwoord; een sterkere bron op dezelfde sleutel wint
  const r0 = list.rows[0], e0 = T.kiesTop5000({}, r0[c.x], r0[c.y]);
  ok(!!e0 && e0.id === r0[c.id] && T.kiesTop5000({}, r0[c.x], r0[c.y]) === e0, 'kiesTop5000: het lijstpand op zijn plek, deterministisch');
  ok(T.kiesTop5000({}, r0[c.x], r0[c.y], (keys) => keys.includes(T.top5000Sleutel(r0[c.id]))) === null, 'kiesTop5000: een sterkere bron met dezelfde sleutel wint');
  report.dubbeleDekking = { heroSleutels: heroKeySet.size, stations: heroPlek.length, perTak: heroes.bronnen.map((q) => ({ tak: q.tak, bag: q.bag.length, osm: q.osm.length, plekken: q.plek.length })), dubbel: dubbel.length, bijStation: bijStation.length };
}

// --- 4. echte panden uit een gebouwde wereld ---------------------------------------------------------------------------------------------
const WORLD = arg('world', process.env.GAME_WORLD || path.resolve(ROOT, '..', '..', '..', 'game', 'world'));
const { heeftTegels, leesTegelRijen } = await import('./lib/tegelrijen.mjs');
if (list && heeftTegels(WORLD)) {
  T.setTop5000(list);
  const gk = path.join(ROOT, 'game', 'data', 'gevelkleuren_landmarks.json');
  if (fs.existsSync(gk)) FC.setFacadeColours(JSON.parse(fs.readFileSync(gk, 'utf8')));
  const { buildings } = await leesTegelRijen(WORLD);
  const matched = [];
  const seen = new Set();
  for (const b of buildings) {
    if (!b.pts || b.pts.length < 3) continue;
    if (!b.bounds) b.bounds = boundsOf(b.pts);
    const e = T.top5000At((b.bounds[0] + b.bounds[2]) / 2, (b.bounds[1] + b.bounds[3]) / 2);
    if (e && !seen.has(e.id)) { seen.add(e.id); matched.push({ b, e }); }
  }
  report.wereld = { tegelpanden: buildings.length, gevonden: matched.length };
  // dubbele dekking via de tegels: een hero op OSM-id kan in de lijst op BAG-id staan (en andersom); geen tegelpand met een hero-sleutel
  // mag de tier krijgen
  if (heroes) {
    let heroPanden = 0;
    const fout = [];
    for (const b of buildings) {
      const keys = [];
      if (b.bag) keys.push('bag:' + String(b.bag).replace(/\D/g, '').padStart(16, '0'));
      if (b.osm) keys.push('osm:' + Number(b.osm));
      if (!heroSterker(keys)) continue;
      heroPanden++;
      if (!b.pts || b.pts.length < 3) continue;
      const bb = b.bounds || boundsOf(b.pts);
      const t = T.top5000For({ pts: b.pts, bag: b.bag, osm: b.osm }, (bb[0] + bb[2]) / 2, (bb[1] + bb[3]) / 2);
      if (t) fout.push(b.bag || b.osm);
    }
    ok(fout.length === 0, `geen hero-pand uit de tegels met de tier (${heroPanden} hero-panden gevonden): ${fout.length}`, fout.slice(0, 5).join(','));
    if (report.dubbeleDekking) Object.assign(report.dubbeleDekking, { heroPandenInTegels: heroPanden, metTier: fout.length });
  }
  console.log(`wereld ${WORLD}: ${buildings.length} panden, ${matched.length} van de 5000 gevonden op hun plek`);
  ok(matched.length >= 4000, `>= 4000 van de lijst gevonden in de tegels (${matched.length})`);
  // steekproef: per type de eerste N (op lijstvolgorde: hoogste score eerst)
  const N = Number(arg('n', '40'));
  const byType = {};
  for (const m of matched) (byType[m.e.type] || (byType[m.e.type] = [])).push(m);
  const sample = Object.values(byType).flatMap((a) => a.slice(0, N));
  const st = { n: 0, tier: 0, gesloten: 0, omtrek: 0, jaccard: 0, hoogte: 0, hoogteN: 0, kleur: 0, kleurN: 0, det: 0, nan: 0, l0in: 0, ms: [], ms1: [], msAll: [], msOff: [], perType: {} };
  const rasterJ = (A, B) => { // Jaccard van twee ringen op een rooster van 0,25 m
    const bb = boundsOf([...A, ...B]); let i = 0, u = 0;
    const inR = (x, y, P) => { let cc = false; for (let a = 0, b = P.length - 1; a < P.length; b = a++) { const [xi, yi] = P[a], [xj, yj] = P[b]; if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) cc = !cc; } return cc; };
    const step = Math.max(0.25, Math.sqrt(((bb[2] - bb[0]) * (bb[3] - bb[1])) / 40000));
    for (let x = bb[0] + step / 2; x < bb[2]; x += step) for (let y = bb[1] + step / 2; y < bb[3]; y += step) { const a = inR(x, y, A), b = inR(x, y, B); if (a && b) i++; if (a || b) u++; }
    return u ? i / u : 1;
  };
  for (const { b: src, e } of sample) {
    // opwarmen gebeurt bij de eerste; elk pand twee keer (aan en uit) op een eigen kopie
    perfOffDyn(true);
    const off = copyB(src);
    let t0 = performance.now(); M.buildBuildingMesh(off); st.msOff.push(performance.now() - t0);
    perfOffDyn(false);
    const b = copyB(src);
    const tr = [];
    T.setTop5000Trace(tr);
    t0 = performance.now();
    const g = M.buildBuildingMesh(b);
    st.msAll.push(performance.now() - t0);
    T.setTop5000Trace(null);
    const p = b._geo3dParts;
    if (!p || !p.top5000Tris) continue; // een landmark of markt (die gaat voor)
    st.n++; st.tier++;
    const ex = extraOf(b, tr);
    const tris = [ex.tris, p.top5000Tris[1]];
    const cap = Math.round(T.top5000Quality().basisCap * T.sizeFactor(p.top5000In.w, p.top5000In.d));
    const pt = st.perType[e.type] || (st.perType[e.type] = { n: 0, ex: 0, basis: 0, maxEx: 0, l0in: 0 });
    pt.n++; pt.ex += tris[0]; pt.basis += tris[1]; pt.maxEx = Math.max(pt.maxEx, tris[0]);
    if (tris[0] + tris[1] >= T.LEVELS[0].min) { st.l0in++; pt.l0in++; }
    ok(tris[0] <= T.LEVELS[0].max && tris[1] <= cap, `pand ${e.id}: budget (detail <= 6.000, basis <= ${cap})`, JSON.stringify(tris));
    if (tr.every((v) => closed(v.tris))) st.gesloten++;
    if (!finite(p.top5000Basis) || !finite(ex.geo) || !finite(p.main) || !finite(p.detail)) st.nan++;
    // omtrek: de muren van de schil (parts.main) liggen op de omtrek van de voetafdruk (binnen 0,3 m: sanitizeFootprint haalt bijna-rechte punten weg)
    {
      const pos = p.main.attributes.position.array, segs = [];
      for (let i = 0; i < pos.length; i += 9) {
        const ys = [pos[i + 1], pos[i + 4], pos[i + 7]];
        if (Math.max(...ys) - Math.min(...ys) < 0.5) continue; // een dakvlak
        const xs = [[pos[i], pos[i + 2]], [pos[i + 3], pos[i + 5]], [pos[i + 6], pos[i + 8]]];
        segs.push(xs);
      }
      let tot = 0, hit = 0;
      const P = src.pts;
      for (let a = 0; a < P.length; a++) {
        const A = P[a], B = P[(a + 1) % P.length], L = Math.hypot(B[0] - A[0], B[1] - A[1]);
        for (let s = 0.125; s < L; s += 0.25) {
          const x = A[0] + ((B[0] - A[0]) * s) / L, y = A[1] + ((B[1] - A[1]) * s) / L;
          tot++;
          if (segs.some((tri) => tri.some((q, k) => { const r = tri[(k + 1) % 3]; const dx = r[0] - q[0], dy = r[1] - q[1], l2 = dx * dx + dy * dy || 1e-9; const t = Math.max(0, Math.min(1, ((x - q[0]) * dx + (y - q[1]) * dy) / l2)); return Math.hypot(q[0] + dx * t - x, q[1] + dy * t - y) < 0.3; }))) hit++;
        }
      }
      const cov = tot ? hit / tot : 1;
      if (cov >= 0.99) st.omtrek++;
      else if (st.n - st.omtrek <= 4) console.log(`  omtrek ${e.type} ${e.id}: ${(cov * 100).toFixed(1)} % (${P.length} hoekpunten)`);
    }
    if (rasterJ(M.sanitizeFootprint(src.pts).pts, src.pts) >= 0.9) st.jaccard++;
    // hoogte: de wand (goot of nok) en de nok binnen 5 % van de 3D BAG-dakvlakken
    const rec = p.top5000Rec;
    if (rec && e.nok > 2) {
      st.hoogteN++;
      const wall = rec.depth, ridge = rec.ridge || rec.depth;
      if (Math.abs(ridge - e.nok) <= 0.05 * e.nok + 0.05) st.hoogte++;
      else if (st.hoogteN - st.hoogte <= 5) console.log(`  hoogte ${e.type} ${e.id}: wand ${wall.toFixed(1)} nok ${ridge.toFixed(1)}, data goot ${e.goot} nok ${e.nok}, rk ${src.rk}`);
    }
    // gevelkleur uit de data
    if (e.kleur) {
      st.kleurN++;
      const lm = FC.landmarkColour((src.bounds[0] + src.bounds[2]) / 2, (src.bounds[1] + src.bounds[3]) / 2);
      const wallHex = Number(String(M.buildingLookKey(b) || '').split('|')[0]);
      if (lm && wallHex === lm.hex) st.kleur++;
    }
    // deterministisch
    const b2 = copyB(src);
    M.buildBuildingMesh(b2);
    // de bouwtijd: de beste van twee bouwbeurten zonder het spoor van de test (een derde is opwarmen), zodat een GC-pauze of een
    // drukke machine het getal niet bepaalt; de enkele meting (met pauzes) staat ernaast als msEnkel
    // de bouwtijd van de tier (basis bij het bouwen plus het nabije detail): de beste van twee beurten zonder het spoor van de test,
    // zodat een GC-pauze of een drukke machine het getal niet bepaalt; de enkele meting (met pauzes) staat ernaast als msEnkel
    const b3 = copyB(src);
    M.buildBuildingMesh(b3);
    const e2 = extraOf(b2), e3 = extraOf(b3);
    st.ms.push(Math.min(b2._geo3dParts.top5000Ms + e2.ms, b3._geo3dParts.top5000Ms + e3.ms));
    st.ms1.push(b2._geo3dParts.top5000Ms + e2.ms);
    if (posHash(b2._geo3dParts.top5000Basis) === posHash(p.top5000Basis) && posHash(e2.geo) === posHash(ex.geo)) st.det++;
  }
  const q = (a, f) => { const s = a.slice().sort((x, y) => x - y); return s.length ? s[Math.min(s.length - 1, Math.floor(f * s.length))] : 0; };
  const mean = (a) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0);
  st.ms.shift(); st.ms1.shift(); st.msAll.shift(); st.msOff.shift(); // de eerste is opwarmen
  report.echt = {
    steekproef: st.n, gesloten: st.gesloten, omtrek99: st.omtrek, jaccard09: st.jaccard, hoogte5: `${st.hoogte}/${st.hoogteN}`, kleur: `${st.kleur}/${st.kleurN}`, deterministisch: st.det, nan: st.nan,
    l0BinnenBudget: `${st.l0in}/${st.n}`,
    tierMs: { gem: +mean(st.ms).toFixed(3), mediaan: +q(st.ms, 0.5).toFixed(3), p99: +q(st.ms, 0.99).toFixed(3), max: +Math.max(...st.ms).toFixed(3) },
    tierMsEnkel: { gem: +mean(st.ms1).toFixed(3), p99: +q(st.ms1, 0.99).toFixed(3) },
    pandMsMetTier: { gem: +mean(st.msAll).toFixed(2), p99: +q(st.msAll, 0.99).toFixed(2) }, pandMsZonder: { gem: +mean(st.msOff).toFixed(2), p99: +q(st.msOff, 0.99).toFixed(2) },
    perType: Object.fromEntries(Object.entries(st.perType).map(([k, s]) => [k, { n: s.n, detail: Math.round(s.ex / s.n), maxDetail: s.maxEx, basis: Math.round(s.basis / s.n), dichtbijMin1500: s.l0in }])),
  };
  ok(st.gesloten === st.n, `gesloten schil per volume: ${st.gesloten}/${st.n}`);
  ok(st.omtrek >= st.n * 0.99, `omtrekdekking >= 99 %: ${st.omtrek}/${st.n}`);
  ok(st.jaccard >= st.n * 0.99, `Jaccard >= 0,9: ${st.jaccard}/${st.n}`);
  ok(st.hoogte >= st.hoogteN * 0.9, `nok binnen 5 % van de 3D BAG: ${st.hoogte}/${st.hoogteN} (>= 90 %)`);
  ok(st.kleurN === 0 || st.kleur === st.kleurN, `gevelkleur uit de data: ${st.kleur}/${st.kleurN}`);
  ok(st.det === st.n, `deterministisch: ${st.det}/${st.n}`);
  ok(st.nan === 0, `geen NaN: ${st.nan}`);
  ok(mean(st.ms) <= T.BUILD_MS_BUDGET, `bouwtijd tier gemiddeld ${mean(st.ms).toFixed(3)} ms <= ${T.BUILD_MS_BUDGET} ms`);
  ok(st.l0in >= st.n * 0.8, `dichtbij (basis + detail) >= 1.500 driehoeken voor >= 80 %: ${st.l0in}/${st.n}`);

  // --- 5. een dichte straat: het venster van 250 m met de meeste lijstpanden, alles erin gebouwd, met en zonder tier ----------------------
  const W = 250, cellN = new Map();
  for (const { b } of matched) { const k = Math.floor(b.bounds[0] / W) + ',' + Math.floor(b.bounds[1] / W); cellN.set(k, (cellN.get(k) || 0) + 1); }
  const [bestK, bestN] = [...cellN].sort((a, b) => b[1] - a[1])[0];
  const [ci, cj] = bestK.split(',').map(Number);
  const cx = (ci + 0.5) * W, cy = (cj + 0.5) * W;
  const inView = buildings.filter((b) => b.pts && b.bounds && Math.hypot((b.bounds[0] + b.bounds[2]) / 2 - cx, (b.bounds[1] + b.bounds[3]) / 2 - cy) < 250);
  // Tekenaanroepen zoals het spel ze doet: de gebouwbatcher (staticbatch3d.js) voegt de kindmeshes van elk pand per cel van 48 m samen
  // tot een mesh per materiaal (zonder multidraw-pool: een aanroep per cel en materiaal; met de pool een per materiaal); het
  // gebouwdetailpakket (een LOD per pand, binnen 80 m) en het nabije detail van de top 5000 (een mesh, top5000near.js) tellen los.
  const count = (on, q = 'hoog', load = { cpu: 0, scale: 1 }) => {
    perfOffDyn(!on);
    T.setTop5000Quality(q);
    BD.setBuildingDetailLevel(q); // het gebouwdetailpakket van dezelfde stand (zijn eigen straal en plafond)
    const bdDist = BD.buildingDetailLevel().dist;
    T.NEAR_REGISTRY.clear();
    let tris = 0, tier = 0, basis = 0, loose = 0, panden = 0;
    const cellMats = new Set(), mats = new Set();
    const ents = [];
    for (const src of inView) {
      const b = copyB(src);
      const g = M.buildBuildingMesh(b);
      if (!g) continue;
      const p = b._geo3dParts || {};
      const d = Math.hypot((b.bounds[0] + b.bounds[2]) / 2 - cx, (b.bounds[1] + b.bounds[3]) / 2 - cy);
      const cell = Math.floor(b.bounds[0] / 48) + ',' + Math.floor(b.bounds[1] / 48);
      for (const m of g.children) {
        if (!m.isMesh) continue;
        tris += trisOf(m.geometry);
        const ms = Array.isArray(m.material) ? m.geometry.groups.map((gr) => m.material[gr.materialIndex]) : [m.material];
        for (const mt of ms) { cellMats.add(cell + '|' + mt.uuid); mats.add(mt.uuid); }
      }
      if (p.extra && d <= bdDist) { tris += trisOf(p.extra); loose += p.extra.groups.length || 1; }
      if (p.top5000Tris) { basis += p.top5000Tris[1]; panden++; }
      if (g.userData.top5000) ents.push(g.userData.top5000);
    }
    // het nabije detail: de keuze van top5000near.js met de camera in het midden
    for (const e of ents) { const ex = extraOf(e.b); e.tris = ex.tris; e.ex = ex; }
    const pick = T.selectNear(ents, cx, cy, T.QUALITY[q], load);
    const near = pick.reduce((s2, i) => s2 + ents[i].tris, 0);
    tris += near; tier = basis + near;
    perfOffDyn(false);
    T.setTop5000Quality('hoog');
    BD.setBuildingDetailLevel('hoog');
    T.NEAR_REGISTRY.clear();
    return { tris, tier, basis, near, nabijePanden: pick.length, panden, celAanroepen: cellMats.size + loose + (pick.length ? 2 : 0), poolAanroepen: mats.size + loose + (pick.length ? 2 : 0) };
  };
  const on = count(true), mid = count(true, 'middel'), low = count(true, 'laag'), busy = count(true, 'hoog', { cpu: 2, scale: 0.8 });
  const offQ = { hoog: count(false), middel: count(false, 'middel'), laag: count(false, 'laag') };
  const off = offQ.hoog;
  const delta = (a, q = 'hoog') => ({ driehoeken: a.tris - offQ[q].tris, tier: a.tier, aanroepenCel: a.celAanroepen - offQ[q].celAanroepen, aanroepenPool: a.poolAanroepen - offQ[q].poolAanroepen });
  report.straat = { midden: [Math.round(cx), Math.round(cy)], lijstpandenInVenster: bestN, pandenBinnen250m: inView.length, zonderTier: offQ, hoog: on, middel: mid, laag: low, hoogBelast: busy,
    extra: { hoog: delta(on), middel: delta(mid, 'middel'), laag: delta(low, 'laag'), hoogBelast: delta(busy) } };
  console.log(`dichte straat rond (${Math.round(cx)}, ${Math.round(cy)}): ${inView.length} panden binnen 250 m, ${on.panden} met tier; extra ${JSON.stringify(report.straat.extra)}`);
  ok(on.tier <= 100000 && delta(on).driehoeken <= 100000, `hoog: tier ${on.tier} en extra ${delta(on).driehoeken} <= 100.000 driehoeken`);
  ok(mid.tier <= 60000 && delta(mid, 'middel').driehoeken <= 60000, `middel: tier ${mid.tier} en extra ${delta(mid, 'middel').driehoeken} <= 60.000 driehoeken`);
  ok(low.tier <= 20000 && delta(low, 'laag').driehoeken <= 20000, `laag: tier ${low.tier} en extra ${delta(low, 'laag').driehoeken} <= 20.000 driehoeken`);
  ok([[on, 'hoog'], [mid, 'middel'], [low, 'laag']].every(([a, q]) => delta(a, q).aanroepenCel <= 30 && delta(a, q).aanroepenPool <= 30), `hooguit +30 tekenaanroepen: ${[[on, 'hoog'], [mid, 'middel'], [low, 'laag']].map(([a, q]) => delta(a, q).aanroepenCel).join(', ')}`);
} else {
  console.log(`SKIP het echte-wereld-deel: geen gebouwde wereld (${WORLD}) of geen lijst`);
}

console.log(JSON.stringify(report, null, 1));
if (arg('json', '')) fs.writeFileSync(arg('json', ''), JSON.stringify(report, null, 1));
console.log(`top5000_test: ${n - bad}/${n} ok`);
process.exitCode = bad ? 1 : 0;
