// Modelgaten-audit (melding van de eigenaar 19-12: "sommige gebouwen die jij gemaakt hebt hebben open zijkanten"). Meet van elk
// heromodel (niveau 0, 1 en het verre niveau 3), het oude silhouet dat als niveau 2 voor de hero staat (landmarks3d.js), elke
// provincie-kit (landmarkkit.js / provincekits.js, drie niveaus), de straat van gebouwdetail (buildingdetail.js) en een steekproef
// van echte voetafdrukken (models3d_buildings.js met gebouwdetail): zijkantdekking, ontbrekende gevelvlakken, open randen,
// achterwaartse normalen, dubbele vlakken en zwevende delen (scripts/lib/modelgaten_lib.mjs). Puur node, geen GPU.
//   node scripts/world/modelgaten_audit.mjs [--strict] [--json] [--write-doc] [--sample=2000] [--src=<data/cache/province>] [--only=hero|sil|kit|detail|sample]
// --strict: exit 1 als een hero- of kitmodel onder de dekking zakt (MIN_COVER) of een ontbrekend gevelvlak, een open massief of een
// zwevend deel heeft (de bewust open delen tellen niet: entry.open). De steekproef van gewone gebouwen telt mee als hij er is.
// --write-doc: de tabel van docs/MODELGATEN-19-12.md (tussen de markeringen) opnieuw schrijven.
import '../node3d.mjs';
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';

const L = await import('../lib/modelgaten_lib.mjs');
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const has = (k) => process.argv.includes('--' + k);
const arg = (k, d) => { const a = process.argv.find((v) => v.startsWith(`--${k}=`)); return a ? a.slice(k.length + 3) : d; };
const only = arg('only', null);
const want = (k) => !only || only.split(',').includes(k);
export const MIN_COVER = 0.99;

const rows = [];
const add = (r) => { rows.push(r); if (!has('json')) console.log(fmt(r)); };
const pct = (v) => (v * 100).toFixed(1).padStart(5) + '%';
function fmt(r) {
  return `${r.group.padEnd(7)} ${r.id.padEnd(34)} ${String(r.tris).padStart(6)} tri  dekking ${pct(r.coverage)} (${r.holes}/${r.rays} gat)  gevel-mist ${r.missingFaces}  open-randen ${r.openEdges}${r.openSolids ? ' (' + r.openSolids + ' massief)' : ''}  achter ${r.back}  dubbel ${r.duplicates}  zwevend ${r.floating}${r.openRays ? '  bewust-open ' + r.openRays : ''}`;
}

// --- 1. heroes ---------------------------------------------------------------------------------------------------------------
const { K, R, F, buildModel, modelKey } = await import('../lib/herotest_lib.mjs');
const BAG = JSON.parse(fs.readFileSync(path.join(ROOT, 'scripts/lib/hero_bag_footprints.json'), 'utf8')).footprints;
const bagOf = (fp) => BAG.find((b) => b.entry === fp.entry && b.key === fp.key && (b.n || 0) === (fp.n || 0));
const outlineOf = (entry, P) => (entry.outline ? entry.outline(P) : L.rectRing(P.len, P.wid));
if (want('hero')) {
  const seen = new Set();
  for (const fp of F.HERO_FOOTPRINTS) {
    const entry = R.heroEntry(fp.entry), mk = modelKey(fp);
    if (seen.has(mk)) continue;
    seen.add(mk);
    const P = { len: fp.len, wid: fp.wid, h: entry.realH };
    for (const lod of [0, 1, 3]) {
      let B;
      if (lod === 3) { B = new K.HeroBuilder(1); for (const _ of entry.far(B, P)) void _; } else B = buildModel(entry, fp, lod).B;
      const { P: T, solids } = L.fromBuilder(B);
      const m = L.measureModel(T, outlineOf(entry, P), { solids, open: entry.open ? entry.open(P, lod) : [] });
      const bag = bagOf(fp);
      const shape = bag && lod === 0 ? L.planJaccard(T, L.toLocal(bag.pts, fp)) : null;
      add({ group: 'hero', id: `${fp.entry}${fp.n ? '#' + fp.n : ''} L${lod}`, entry: fp.entry, lod, ...m, top: +L.topOf(T).toFixed(1), realH: entry.realH, jaccard: shape ? +shape.jaccard.toFixed(3) : null, bag: bag ? bag.ref_bag : null });
    }
  }
}

// --- 2. het oude silhouet (niveau 2 van de hero, landmarks3d.js) ---------------------------------------------------------------
if (want('sil')) {
  const LM = await import('../../game/js/landmarks3d.js');
  const stad = JSON.parse(fs.readFileSync(path.join(ROOT, 'game/stad.json'), 'utf8')).buildings;
  const TYPE = { Stadhuis: 'civic', 'Sint-Jozefkathedraal': 'cathedral', 'Der Aa-kerk': 'church', Martinikerk: 'church' };
  const done = new Set();
  for (const fp of F.HERO_FOOTPRINTS) {
    const bag = bagOf(fp);
    if (!bag || done.has(fp.key + (fp.n || ''))) continue;
    done.add(fp.key + (fp.n || ''));
    const hand = stad.find((b) => b.landmark === fp.key && b.pts && Math.hypot(...L.toLocal([b.pts[0]], fp)[0]) < 200 && JSON.stringify(b.pts.map((p) => p.map((v) => Math.round(v * 100) / 100))) === JSON.stringify(bag.pts));
    const b = hand ? { ...hand } : { pts: bag.pts, name: fp.key, type: TYPE[fp.key] || 'public', h: 4 };
    if (!LM.hasLandmarkModel(b)) continue;
    let g = null;
    try { g = LM.buildLandmarkGeometry(b, b.pts, LM.modelKit.edgesOf(b.pts), 2); } catch (e) { console.log(`silhouet ${fp.key}: ${e.message}`); }
    if (!g) continue;
    const T = L.fromGeometry(g);
    const ring = b.pts;
    add({ group: 'sil', id: `${fp.entry}${fp.n ? '#' + fp.n : ''} L2-oud`, entry: fp.entry, lod: 2, ...L.measureModel(T, ring) });
  }
}

// --- 3. provincie-kits -------------------------------------------------------------------------------------------------------
if (want('kit')) {
  const { CASES, K: KK } = await import('../lib/provincekits_cases.mjs');
  for (const c of CASES) {
    const p = KK.landmarkParams(c.item);
    if (!p) continue;
    for (const lod of [0, 1, 2]) {
      const res = KK.landmarkGeometry(p, lod);
      const T = L.fromGeometry(res.geometry);
      const ring = L.planHull(T);
      add({ group: 'kit', id: `${c.id} L${lod}`, entry: c.id, lod, ...L.measureModel(T, ring) });
      res.geometry.dispose();
    }
  }
}

// --- 4. gebouwdetail: de proefstraat en een steekproef van echte voetafdrukken -----------------------------------------------------
async function buildingRows(list, group, label) {
  const M = await import('../../game/js/models3d_buildings.js');
  const G = await import('../../game/js/buildingdetail.js');
  G.setBuildingDetailLevel('hoog');
  const out = [];
  for (const b of list) {
    let grp = null;
    try { grp = M.buildBuildingMesh(b); } catch (e) { out.push({ id: b.id, err: e.message }); continue; }
    if (!grp) continue;
    grp.updateMatrixWorld(true);
    const parts = [];
    const walk = (o) => {
      if (o.isLOD) { if (o.levels[0]) walk(o.levels[0].object); return; }
      if (o.isMesh && o.geometry && o.geometry.attributes.position) parts.push(L.fromGeometry(o.geometry, o.matrixWorld.elements));
      for (const c of o.children) walk(c);
    };
    walk(grp);
    if (!parts.length) continue;
    const T = L.concat(parts);
    const ring = b.pts.map(([x, y]) => [x, y]);
    const m = L.measureModel(T, ring);
    // onder de norm: meet nog eens met 8 m diepte. Een zadeldak ligt over de rechthoek om de voetafdruk (RIDGE_MIN_FILL in
    // models3d_buildings.js); in een inham van 2 tot 4 m (een L-woning) of onder de overstek van een schuurtje van 2 tot 4 m vindt
    // een straal van 1,5 tot 2,5 m de muur dan niet, terwijl die er wel staat. Wat met 8 m wel dicht is, is een meetgrens (depthOnly).
    if (m.coverage < MIN_COVER || m.missingFaces > 0) {
      const deep = L.measureModel(T, ring, { D: 8 });
      m.depthOnly = deep.coverage >= MIN_COVER && deep.missingFaces === 0;
    }
    out.push({ group, id: b.id, ...m });
  }
  const ok = out.filter((r) => !r.err);
  const agg = { group, id: label, n: ok.length, tris: ok.reduce((s, r) => s + r.tris, 0), rays: ok.reduce((s, r) => s + r.rays, 0), holes: ok.reduce((s, r) => s + r.holes, 0),
    missingFaces: ok.reduce((s, r) => s + r.missingFaces, 0), openEdges: ok.reduce((s, r) => s + r.openEdges, 0), openSolids: 0, back: ok.reduce((s, r) => s + r.back, 0),
    duplicates: ok.reduce((s, r) => s + r.duplicates, 0), floating: ok.reduce((s, r) => s + r.floating, 0), openRays: 0,
    under: ok.filter((r) => (r.coverage < MIN_COVER || r.missingFaces > 0) && !r.depthOnly).length, depthOnly: ok.filter((r) => r.depthOnly).length,
    missingFacesReal: ok.filter((r) => !r.depthOnly).reduce((s, r) => s + r.missingFaces, 0), errors: out.length - ok.length,
    worst: ok.slice().sort((a, b) => a.coverage - b.coverage).slice(0, 8).map((r) => ({ id: r.id, coverage: +r.coverage.toFixed(3), holes: r.holes, sample: r.holeSample.slice(0, 2) })) };
  agg.coverage = agg.rays ? 1 - agg.holes / agg.rays : 1;
  return agg;
}
if (want('detail')) {
  // de proefstraat van scripts/buildingdetail_test.mjs: 40 panden, vijf tijdperken
  const list = [];
  for (let i = 0; i < 40; i++) {
    const x = (i % 20) * 6 + 3000, y = Math.floor(i / 20) * 30 + 3000;
    const year = [1880, 1925, 1955, 1978, 2005][Math.floor(i / 8)];
    list.push({ id: `straat-${i}`, type: i % 10 === 9 ? 'apartments' : 'house', pts: [[x, y], [x + 6, y], [x + 6, y + 9], [x, y + 9]], h: i % 10 === 9 ? 3 : 2, hm: i % 10 === 9 ? 11 : 8, year, bounds: [x, y, x + 6, y + 9], sd: [x + 3, y + 4.5] });
  }
  const agg = await buildingRows(list, 'detail', 'gebouwdetail-straat (40 panden)');
  add(agg);
  if (!has('json')) for (const w of agg.worst.slice(0, 3)) console.log('        ', JSON.stringify(w));
}
if (want('sample')) {
  const src = path.resolve(arg('src', process.env.GDE_PROVINCE_SRC || path.join(ROOT, 'data/cache/province')));
  const N = +arg('sample', 2000);
  if (!fs.existsSync(src)) console.log(`steekproef overgeslagen: geen ${src} (--src=<map> of GDE_PROVINCE_SRC)`);
  else {
    const { wgsToWorld } = await import('../../game/js/rdnew.js');
    const all = [];
    for (const f of ['c0_0.json.gz', 'c-1_0.json.gz', 'c0_-1.json.gz', 'c-1_-1.json.gz', 'c1_0.json.gz', 'c0_1.json.gz']) {
      const file = path.join(src, f);
      if (!fs.existsSync(file)) continue;
      for (const e of JSON.parse(zlib.gunzipSync(fs.readFileSync(file))).elements || []) {
        if (e.type !== 'way' || !e.tags || !e.tags.building || !e.g || e.g.length < 5 || e.tags.name) continue;
        if (e.tags.layer && +e.tags.layer < 0) continue;
        all.push(e);
      }
    }
    all.sort((a, b) => a.id - b.id);
    const step = Math.max(1, Math.floor(all.length / N));
    const list = [];
    for (let i = 0; i < all.length && list.length < N; i += step) {
      const e = all[i];
      const pts = e.g.map(([la, lo]) => wgsToWorld(la, lo).map((v) => Math.round(v * 100) / 100));
      pts.pop();
      const lv = Math.max(1, Math.min(12, Math.round(+e.tags['building:levels'] || 2)));
      const year = +(/(\d{4})/.exec(e.tags.start_date || '') || [])[1] || 1960;
      const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]);
      const type = e.tags.building === 'yes' ? (lv >= 4 ? 'apartments' : 'house') : e.tags.building;
      list.push({ id: `osm${e.id}`, type, pts, h: lv, hm: +e.tags.height || lv * 3 + 2, year, bounds: [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)], sd: [xs.reduce((s, v) => s + v, 0) / xs.length, ys.reduce((s, v) => s + v, 0) / ys.length] });
    }
    const agg = await buildingRows(list, 'sample', `steekproef ${list.length} echte voetafdrukken`);
    add(agg);
    if (!has('json')) for (const w of agg.worst) console.log('        ', JSON.stringify(w));
  }
}

// --- oordeel -----------------------------------------------------------------------------------------------------------------------
const gated = rows.filter((r) => r.group === 'hero' || r.group === 'kit');
// kits zijn driehoekensoep zonder massieven: hun open randen zijn T-naden en tellen niet; een bewust open kit (KIT_OPEN) mag tot zijn
// eigen ondergrens, met de opgegeven ontbrekende vlakken
const isBad = (r) => {
  const o = r.group === 'kit' ? L.KIT_OPEN[r.id] : null;
  return r.coverage < (o ? o.min : MIN_COVER) || r.missingFaces > (o ? o.faces || 0 : 0) || (r.group === 'hero' && r.openSolids > 0) || r.floating > 0;
};
const bad = gated.filter(isBad);
const sample = rows.find((r) => r.group === 'sample');
const summary = { models: gated.length, withHoles: gated.filter((r) => r.holes > 0).length, under: bad.length, sampleUnder: sample ? sample.under : null };
if (has('json')) console.log(JSON.stringify({ rows, summary }, null, 1));
else console.log(`\n${summary.models} hero- en kitmodellen, ${summary.withHoles} met minstens een gatstraal, ${summary.under} onder de norm (dekking ${MIN_COVER * 100}%, geen ontbrekende gevel, geen open massief, niets zwevend)${sample ? `; steekproef: ${sample.under} van ${sample.n} panden onder ${MIN_COVER * 100}% (${sample.depthOnly} alleen door de meetdiepte, met 8 m wel dicht)` : ''}`);

if (has('write-doc')) {
  const doc = path.join(ROOT, 'docs/MODELGATEN-19-12.md');
  const worst = rows.filter((r) => r.group !== 'sample' && r.group !== 'detail').sort((a, b) => a.coverage - b.coverage || b.holes - a.holes).slice(0, 25);
  const tbl = ['| Model | Groep | Driehoeken | Dekking | Gatstralen | Gevel mist | Open randen | Achter | Dubbel | Zwevend |', '|---|---|---|---|---|---|---|---|---|---|',
    ...worst.map((r) => `| ${r.id} | ${r.group} | ${r.tris} | ${(r.coverage * 100).toFixed(1)}% | ${r.holes}/${r.rays} | ${r.missingFaces} | ${r.openEdges} | ${r.back} | ${r.duplicates} | ${r.floating} |`),
    ...rows.filter((r) => r.group === 'sample' || r.group === 'detail').map((r) => `| ${r.id} | ${r.group} | ${r.tris} | ${(r.coverage * 100).toFixed(2)}% | ${r.holes}/${r.rays} | ${r.missingFaces} | ${r.openEdges} | ${r.back} | ${r.duplicates} | ${r.floating} |`)].join('\n');
  let s = fs.readFileSync(doc, 'utf8');
  s = s.replace(/<!-- tabel:begin -->[\s\S]*<!-- tabel:eind -->/, `<!-- tabel:begin -->\n${tbl}\n<!-- tabel:eind -->`);
  fs.writeFileSync(doc, s);
  console.log('tabel geschreven in docs/MODELGATEN-19-12.md');
}
if (has('strict') && (bad.length || (sample && sample.under > Math.ceil(sample.n * 0.01)))) {
  for (const r of bad) (has('json') ? console.error : console.log)('STRIKT: ' + fmt(r));
  process.exitCode = 1; // geen process.exit: op POSIX kapt dat een grote JSON op een pipe af
}
