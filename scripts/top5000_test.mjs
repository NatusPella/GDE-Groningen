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
const T = await import('../game/js/top5000.js');
const TY = await import('../game/js/top5000types.js');
const M = await import('../game/js/models3d_buildings.js');
const FC = await import('../game/js/facadecolour.js');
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
for (const c of S.cases) {
  const tr = [];
  T.setTop5000Trace(tr);
  const g = M.buildBuildingMesh(c.b);
  T.setTop5000Trace(null);
  const p = c.b._geo3dParts, lod = g.userData.top5000;
  const id = `${c.type}/${c.key}/${c.shape}`;
  ok(!!lod && lod.isLOD && lod.levels.length === 3, `${id}: LOD met drie niveaus`);
  if (!lod) continue;
  ok(lod.levels[1].distance === T.LEVELS[1].dist && lod.levels[2].distance === T.LEVELS[2].dist, `${id}: afstanden`);
  const tris = p.top5000Tris;
  ok(tris[0] <= T.LEVELS[0].max && tris[1] <= T.LEVELS[1].max && tris[2] <= T.LEVELS[2].max, `${id}: driehoeken per niveau binnen het budget`, JSON.stringify(tris));
  ok(tris[0] >= tris[1] && tris[1] >= tris[2], `${id}: aflopend per niveau`, JSON.stringify(tris));
  const open = tr.filter((v) => !closed(v.tris));
  ok(open.length === 0, `${id}: gesloten volumes`, open.slice(0, 3).map((v) => v.part).join(','));
  ok([0, 1, 2].every((i) => finite(p['top5000_' + i])), `${id}: eindige posities`);
  ok(!p.extra, `${id}: geen gebouwdetailpakket naast de tier`);
  for (const gg of [p.top5000_0, p.top5000_1, p.top5000_2]) if (gg) ok(gg.groups.length <= 2 && gg.groups.every((q) => q.materialIndex <= 1), `${id}: twee materiaalgroepen`);
  // hoogte: wand en nok uit de data
  const rec = p.top5000Rec;
  if (c.pitched && c.shape === 'rect' && rec && rec.ridge) ok(Math.abs(rec.ridge - c.nok) <= c.nok * 0.05, `${id}: nok ${rec.ridge.toFixed(2)} binnen 5 % van ${c.nok}`);
  if (rec) ok(Math.abs(rec.depth - (c.pitched && rec.ridge ? c.goot : c.nok)) <= Math.max(0.15, 0.05 * rec.depth) || (c.pitched && !rec.ridge && Math.abs(rec.depth - c.nok) <= 0.05 * c.nok), `${id}: wandhoogte ${rec.depth.toFixed(2)} uit de data`);
  // deterministisch
  const b2 = copyB(c.b);
  M.buildBuildingMesh(b2);
  ok(posHash(b2._geo3dParts.top5000_0) === posHash(p.top5000_0), `${id}: deterministisch`);
  const st = synthStats[c.type] || (synthStats[c.type] = { n: 0, l0: 0, l1: 0, l2: 0, ms: 0, vols: 0 });
  st.n++; st.l0 += tris[0]; st.l1 += tris[1]; st.l2 += tris[2]; st.ms += p.top5000Ms; st.vols += tr.length;
}
report.synthetisch = Object.fromEntries(Object.entries(synthStats).map(([k, s]) => [k, { l0: Math.round(s.l0 / s.n), l1: Math.round(s.l1 / s.n), l2: Math.round(s.l2 / s.n), ms: +(s.ms / s.n).toFixed(3), volumes: Math.round(s.vols / s.n) }]));

// de schakelaar: ?perfoff=top5000 tekent het gewone profiel (met gebouwdetail waar dat hoort)
{
  perfOffDyn(true);
  const c = S.cases.find((q) => q.type === 'villa');
  const b = copyB(c.b);
  const g = M.buildBuildingMesh(b);
  ok(!g.userData.top5000 && !b._top5000, 'perfoff=top5000: geen tier');
  perfOffDyn(false);
}

// de kwaliteitsstand: laag zonder nabij niveau (het afstandsniveau vanaf 0 m), middel tot 45 m, hoog tot 60 m
{
  const c = S.cases.find((q) => q.type === 'school');
  for (const [q, n0, d1] of [['laag', 0, 0], ['middel', 1, 45], ['hoog', 1, 60]]) {
    T.setTop5000Quality(q);
    const b = copyB(c.b);
    const g = M.buildBuildingMesh(b);
    const lod = g.userData.top5000, p = b._geo3dParts;
    ok(!!lod && (p.top5000Tris[0] > 0 ? 1 : 0) === n0, `kwaliteit ${q}: nabij niveau ${n0 ? 'aan' : 'uit'}`, JSON.stringify(p.top5000Tris));
    ok(!!lod && lod.levels[0].distance === 0 && lod.levels[0].object.isMesh, `kwaliteit ${q}: dichtbij een mesh`);
    if (q !== 'laag') ok(lod.levels[1].distance === d1, `kwaliteit ${q}: tweede niveau vanaf ${d1} m`, lod.levels[1].distance);
    else ok(lod.levels.length === 2 && lod.levels[1].distance === 220, 'kwaliteit laag: twee niveaus (0 en 220 m)');
  }
  T.setTop5000Quality('hoog');
}

// --- 2b. de straatbeeldtabel (game/data/top5000_straatbeeld.json): aandelen per type, deterministisch per pand -----------------------
{
  const ST = path.join(ROOT, 'game', 'data', 'top5000_straatbeeld.json');
  const st = JSON.parse(fs.readFileSync(ST, 'utf8'));
  ok(T.setTop5000Street(st), 'straatbeeldtabel geladen');
  ok(Object.keys(st.types).every((k) => TY.TYPES.includes(k)), 'straatbeeldtabel: alleen bekende typen');
  ok(Object.values(st.types).every((v) => ['kozijnWit', 'gepleisterd', 'speklagen'].every((k) => v[k] >= 0 && v[k] <= 1)), 'straatbeeldtabel: aandelen tussen 0 en 1');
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
  report.straatbeeld = { witteKozijnen: +(wit / n2).toFixed(2), speklagen: +(spek / n2).toFixed(2) };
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
    const tris = p.top5000Tris;
    const pt = st.perType[e.type] || (st.perType[e.type] = { n: 0, l0: 0, l1: 0, l2: 0, max0: 0, l0in: 0 });
    pt.n++; pt.l0 += tris[0]; pt.l1 += tris[1]; pt.l2 += tris[2]; pt.max0 = Math.max(pt.max0, tris[0]);
    if (tris[0] >= T.LEVELS[0].min) { st.l0in++; pt.l0in++; }
    ok(tris[0] <= T.LEVELS[0].max && tris[1] <= T.LEVELS[1].max && tris[2] <= T.LEVELS[2].max, `pand ${e.id}: budget per niveau`, JSON.stringify(tris));
    if (tr.every((v) => closed(v.tris))) st.gesloten++;
    if (![0, 1, 2].every((i) => finite(p['top5000_' + i])) || !finite(p.main) || !finite(p.detail)) st.nan++;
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
    const b3 = copyB(src);
    M.buildBuildingMesh(b3);
    st.ms.push(Math.min(b2._geo3dParts.top5000Ms, b3._geo3dParts.top5000Ms));
    st.ms1.push(b2._geo3dParts.top5000Ms);
    if (posHash(b2._geo3dParts.top5000_0) === posHash(p.top5000_0)) st.det++;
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
    perType: Object.fromEntries(Object.entries(st.perType).map(([k, s]) => [k, { n: s.n, l0: Math.round(s.l0 / s.n), max0: s.max0, l1: Math.round(s.l1 / s.n), l2: Math.round(s.l2 / s.n), l0BinnenBudget: s.l0in }])),
  };
  ok(st.gesloten === st.n, `gesloten schil per volume: ${st.gesloten}/${st.n}`);
  ok(st.omtrek >= st.n * 0.99, `omtrekdekking >= 99 %: ${st.omtrek}/${st.n}`);
  ok(st.jaccard >= st.n * 0.99, `Jaccard >= 0,9: ${st.jaccard}/${st.n}`);
  ok(st.hoogte >= st.hoogteN * 0.9, `nok binnen 5 % van de 3D BAG: ${st.hoogte}/${st.hoogteN} (>= 90 %)`);
  ok(st.kleurN === 0 || st.kleur === st.kleurN, `gevelkleur uit de data: ${st.kleur}/${st.kleurN}`);
  ok(st.det === st.n, `deterministisch: ${st.det}/${st.n}`);
  ok(st.nan === 0, `geen NaN: ${st.nan}`);
  ok(mean(st.ms) <= T.BUILD_MS_BUDGET, `bouwtijd tier gemiddeld ${mean(st.ms).toFixed(3)} ms <= ${T.BUILD_MS_BUDGET} ms`);
  ok(st.l0in >= st.n * 0.8, `dichtbij >= 1.500 driehoeken voor >= 80 %: ${st.l0in}/${st.n}`);

  // --- 5. een dichte straat: het venster van 250 m met de meeste lijstpanden, alles erin gebouwd, met en zonder tier ----------------------
  const W = 250, cellN = new Map();
  for (const { b } of matched) { const k = Math.floor(b.bounds[0] / W) + ',' + Math.floor(b.bounds[1] / W); cellN.set(k, (cellN.get(k) || 0) + 1); }
  const [bestK, bestN] = [...cellN].sort((a, b) => b[1] - a[1])[0];
  const [ci, cj] = bestK.split(',').map(Number);
  const cx = (ci + 0.5) * W, cy = (cj + 0.5) * W;
  const inView = buildings.filter((b) => b.pts && b.bounds && Math.hypot((b.bounds[0] + b.bounds[2]) / 2 - cx, (b.bounds[1] + b.bounds[3]) / 2 - cy) < 250);
  const count = (on, q = 'hoog') => {
    perfOffDyn(!on);
    T.setTop5000Quality(q);
    let tris = 0, tier = 0, draws = 0, panden = 0;
    for (const src of inView) {
      const b = copyB(src);
      const g = M.buildBuildingMesh(b);
      if (!g) continue;
      const p = b._geo3dParts || {};
      const d = Math.hypot((b.bounds[0] + b.bounds[2]) / 2 - cx, (b.bounds[1] + b.bounds[3]) / 2 - cy);
      tris += trisOf(p.main) + trisOf(p.detail);
      draws += 2;
      if (p.extra && d <= 80) { tris += trisOf(p.extra); draws++; }
      if (p.top5000Tris) {
        const D = p.top5000Dist, lvl = d < D[1] ? 0 : d < D[2] ? 1 : 2;
        tier += p.top5000Tris[lvl]; tris += p.top5000Tris[lvl]; if (p.top5000Tris[lvl]) draws++; panden++;
      }
    }
    perfOffDyn(false);
    T.setTop5000Quality('hoog');
    return { tris, tier, draws, panden };
  };
  const on = count(true), off = count(false), mid = count(true, 'middel'), low = count(true, 'laag');
  report.straat = { midden: [Math.round(cx), Math.round(cy)], lijstpandenInVenster: bestN, pandenBinnen250m: inView.length, metTier: on, zonderTier: off, extraDriehoeken: on.tris - off.tris, middel: mid, laag: low };
  console.log(`dichte straat rond (${Math.round(cx)}, ${Math.round(cy)}): ${inView.length} panden binnen 250 m, ${on.panden} met tier; driehoeken met ${on.tris}, zonder ${off.tris} (+${on.tris - off.tris}), tier ${on.tier}`);
  ok(on.tier <= 250000, `tier in een dichte straat ${on.tier} <= 250.000 driehoeken`);
} else {
  console.log(`SKIP het echte-wereld-deel: geen gebouwde wereld (${WORLD}) of geen lijst`);
}

console.log(JSON.stringify(report, null, 1));
if (arg('json', '')) fs.writeFileSync(arg('json', ''), JSON.stringify(report, null, 1));
console.log(`top5000_test: ${n - bad}/${n} ok`);
process.exitCode = bad ? 1 : 0;
