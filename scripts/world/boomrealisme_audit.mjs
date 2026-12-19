// Bomen op hun echte plek, deterministisch bewezen in plaats van met beeld (#1460, docs/BOMEN-REALISME.md).
//
// Deel 1, de bron (de OSM-pakketten van scripts/world/extract_province.py, data/cache/province of GDE_PROVINCE_SRC): een
// steekproef van pakketten gaat door dezelfde tegelbouw als de provincie (build_corridor.mjs features + tileBlob, met
// tegel_schoon.mjs voor de gemapte bomen), één keer met de oude groenhaak en één keer met de nieuwe
// (builderhooks.js setGreeneryContext). Gekeurd:
//   - geen nieuwe boom (vul- of AHN-boom) in een gebouw, in water of op een rijbaan op maaiveld (0 is de grens)
//   - de dichtheid per landgebruiksklasse (bos, kerkhof, struweel, boomgaard, park, tuin, achtertuin) binnen de band van
//     treeplacement.js DENSITY_BANDS (tegels die op het tegelbudget stoppen tellen niet mee)
//   - de bosomtrek volgt OSM: elke bosvulboom ligt in een bospolygoon, en de bospolygonen zijn gevuld (een steekproefpunt
//     in het bos, vrij van weg, water en huis, heeft een boom binnen 10 m)
//   - met een kroonhoogtemodel (data/world/ahn_chm, fetch_ahn.py --chm): het aantal geplaatste bomen tegen het aantal
//     AHN-kronen per tegel (band 0,6-1,05); zonder model staat dat er als overgeslagen
//   - de maat: bytes per tegel (deflate, zoals de pakketten) en decodeertijd in node, oud tegen nieuw
// Deel 2, een gebouwde wereld (GAME_WORLD of --world=<map>, alleen-lezen): het aantal bomen per vlag en soort, dezelfde
// harde regels, de wereldgrootte op schijf, bytes per tegel (gemiddeld en max) en de decodeertijd.
//
//   node scripts/world/boomrealisme_audit.mjs [--packs=6] [--alle-packs] [--stad] [--world=<map>] [--json] [--zonder-bron] [--verbose]
// Zonder bron en zonder wereld: SKIP.
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';
import '../node3d.mjs';
import * as G from '../../game/js/gdt.js';
import * as TP from '../../game/js/treeplacement.js';
import { TREE_FLAG, SPECIES } from '../../game/js/greenery.js';
import { setGreeneryContext } from '../../game/js/builderhooks.js';
import { features, tileBlob, clipPoly } from './build_corridor.mjs';
import { clearPackTrees } from './tegel_schoon.mjs';
import { edgeTiles } from './build_province.mjs';
import { loadCanopyModel } from './canopy_trees.mjs';
import { wegRaster } from '../lib/tegelrijen.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const args = process.argv.slice(2);
const arg = (k, d) => { const a = args.find((v) => v.startsWith(`--${k}=`)); return a ? a.slice(k.length + 3) : d; };
const JSON_OUT = args.includes('--json');
const VERBOSE = args.includes('--verbose');
const STAD = args.includes('--stad');
const log = (...a) => { if (!JSON_OUT) console.log(...a); };
const SRC = path.resolve(process.env.GDE_PROVINCE_SRC || path.join(ROOT, 'data', 'cache', 'province'));
const WORLD = arg('world', process.env.GAME_WORLD || '');
const NEW = TREE_FLAG.fill | TREE_FLAG.ahn;
const report = { bron: null, wereld: null, fouten: [] };
const fail = (m) => report.fouten.push(m);
const median = (a) => { const s = [...a].sort((x, y) => x - y); return s.length ? s[s.length >> 1] : 0; };
const timeDecode = (bytes, reps = 3) => { let best = Infinity; for (let k = 0; k < reps; k++) { const t0 = performance.now(); G.decodeBlob(new Uint8Array(zlib.inflateRawSync(bytes))); best = Math.min(best, performance.now() - t0); } return best; };

// ------------------------------------------------------------------ deel 1: de bron
export function auditTiles(tiles, { canopy = null, city = false } = {}) {
  // tiles: [{ i, j, list }] -> de keuring en de maat, oud tegen nieuw
  const out = { tegels: 0, oud: { bytes: 0, max: 0, bomen: 0, ms: [] }, nieuw: { bytes: 0, max: 0, bomen: 0, ms: [] }, klasse: {}, overtredingen: { gebouw: 0, water: 0, rijbaan: 0 }, gemapt: { gebouw: 0, water: 0, rijbaan: 0 }, bos: { buiten: 0, punten: 0, gedekt: 0 }, ahn: { tegels: 0, kronen: 0, geplaatst: 0, buitenBand: 0 }, soorten: {}, budgetTegels: 0 };
  const gid0 = () => Object.fromEntries(['buildings', 'roads', 'water', 'green', 'trees', 'rails', 'canopies', 'parcels', 'furniture'].map((k) => [k, 1]));
  const gOld = gid0(), gNew = gid0();
  for (const { i, j, list } of tiles) {
    setGreeneryContext({ legacy: true });
    const a = tileBlob(i, j, list, gOld, 1, 1);
    setGreeneryContext({ crownsFor: canopy ? canopy.crownsFor : null, city });
    const b = tileBlob(i, j, list, gNew, 1, 1);
    if (!a || !b) continue;
    out.tegels++;
    const za = zlib.deflateRawSync(a.bytes), zb = zlib.deflateRawSync(b.bytes);
    out.oud.bytes += za.length; out.nieuw.bytes += zb.length;
    out.oud.max = Math.max(out.oud.max, za.length); out.nieuw.max = Math.max(out.nieuw.max, zb.length);
    out.oud.ms.push(timeDecode(za)); out.nieuw.ms.push(timeDecode(zb));
    const sec = (blob, type) => (blob.sections.find((s) => s.type === type) || { rows: [] }).rows;
    const blobA = G.decodeBlob(a.bytes), blobB = G.decodeBlob(b.bytes);
    out.oud.bomen += sec(blobA, G.SECTION.TREES).length;
    const trees = sec(blobB, G.SECTION.TREES).map((r) => ({ x: r.p[0][0], y: r.p[0][1], s: r.s, h: r.h, f: r.f || 0 }));
    out.nieuw.bomen += trees.length;
    const own = trees.filter((t) => t.f & NEW);
    const capped = own.length >= TP.TILE_TREE_CAP;
    if (capped) out.budgetTegels++;
    const roads = sec(blobB, G.SECTION.ROADS), water = sec(blobB, G.SECTION.WATER).filter((w) => w.pts && w.pts.length > 2), buildings = sec(blobB, G.SECTION.BUILDINGS), green = sec(blobB, G.SECTION.GREEN);
    const W = TP.segmentIndex(water, { closed: true }), B = TP.segmentIndex(buildings, { closed: true }), R = TP.segmentIndex(roads);
    const onRoad = wegRaster(roads);
    for (const t of trees) {
      const bad = { gebouw: B.inside(t.x, t.y), water: W.inside(t.x, t.y), rijbaan: (onRoad(t.x, t.y) || { m: 9 }).m < 0.05 };
      const tgt = t.f & NEW ? out.overtredingen : out.gemapt;
      for (const k of Object.keys(bad)) if (bad[k]) tgt[k]++;
      const id = (SPECIES[t.s] || {}).id || '?';
      out.soorten[id] = (out.soorten[id] || 0) + 1;
    }
    // de klassen: de groenrijen van de tegel en de boomgebieden van de bron (de haak kreeg dezelfde, geknipt)
    const box = [...G.tileOrigin(i, j), G.tileOrigin(i, j)[0] + G.TILE_M, G.tileOrigin(i, j)[1] + G.TILE_M];
    const groves = list.filter((f) => f.kind === 'groves').map((f) => ({ ...f.row, pts: clipPoly(f.row.pts, box) })).filter((g) => g.pts && g.pts.length >= 4);
    const classes = {
      forest: green.filter((g) => g.kind === 'forest'), cemetery: green.filter((g) => g.kind === 'cemetery'),
      park: green.filter((g) => g.kind === 'park'), garden: green.filter((g) => g.kind === 'garden'),
      orchard: groves.filter((g) => g.cls === 'orchard'), scrub: groves.filter((g) => g.cls === 'scrub'), yard: groves.filter((g) => g.cls === 'residential'),
    };
    if (!capped) {
      // een boom telt bij de eerste klasse die hem bevat (een bos in een park is bos), in de volgorde van de regels
      const order = ['forest', 'cemetery', 'orchard', 'scrub', 'garden', 'park', 'yard'].filter((c) => classes[c].length);
      const idx = Object.fromEntries(order.map((c) => [c, TP.segmentIndex(classes[c], { closed: true })]));
      for (const c of order) { const k = out.klasse[c] || (out.klasse[c] = { ha: 0, bomen: 0 }); k.ha += classes[c].reduce((s, p) => s + TP.polygonArea(p.pts), 0) / 1e4; }
      // (de bomen die de regels zetten: een park met veel gemapte bomen krijgt er weinig bij, de band gaat over de regel;
      // de oppervlakte van een klasse telt het deel onder een eerdere klasse mee, dus de dichtheid is een ondergrens)
      for (const t of own) { const c = order.find((q) => idx[q].inside(t.x, t.y)); if (c) out.klasse[c].bomen++; }
    }
    // de bosomtrek: vulbomen met een bossoort buiten elk gebied van de tegel zijn er niet; de bossen zijn gevuld
    const anyArea = TP.segmentIndex(Object.values(classes).flat().concat(groves), { closed: true });
    // (een punt op de rand, centimeters van de knip op de tegelrand, telt als erin)
    for (const t of own) if (t.f & TREE_FLAG.fill && !anyArea.inside(t.x, t.y) && !(anyArea.dist(t.x, t.y, 0.1) < 0.05) && !(t.f & TREE_FLAG.ahn)) {
      // (een erfsingel en een boomgaard liggen in hun eigen gebied; de rest hoort in een gebied te staan)
      out.bos.buiten++;
      if (VERBOSE) console.log('  buiten een gebied:', i, j, JSON.stringify(t));
    }
    if (!capped && classes.forest.length) {
      const F = TP.segmentIndex(classes.forest, { closed: true });
      const tg = new Map();
      for (const t of trees) { const k = Math.floor(t.x / 10) * 100003 + Math.floor(t.y / 10); (tg.get(k) || tg.set(k, []).get(k)).push(t); }
      const hasTree = (x, y) => { for (let a = -1; a <= 1; a++) for (let c = -1; c <= 1; c++) for (const t of tg.get((Math.floor(x / 10) + a) * 100003 + Math.floor(y / 10) + c) || []) if (Math.hypot(t.x - x, t.y - y) < 10) return true; return false; };
      for (let x = box[0] + 7.5; x < box[2]; x += 15) for (let y = box[1] + 7.5; y < box[3]; y += 15) {
        if (!F.inside(x, y) || W.inside(x, y) || W.dist(x, y, 6) < 5 || B.inside(x, y) || B.dist(x, y, 6) < 5 || R.dist(x, y, 12, (n) => (roads[n].width || 4) / 2) < 6) continue;
        out.bos.punten++;
        if (hasTree(x, y)) out.bos.gedekt++;
      }
    }
    // het kroonhoogtemodel: geplaatste bomen tegen de kronen
    const crowns = canopy ? canopy.crownsFor(i, j) : null;
    if (crowns && crowns.length >= 20) {
      out.ahn.tegels++; out.ahn.kronen += crowns.length;
      const placed = trees.filter((t) => t.f & TREE_FLAG.ahn || !(t.f & TREE_FLAG.fill)).length;
      out.ahn.geplaatst += placed;
      const ratio = placed / crowns.length;
      if (ratio < 0.6 || ratio > 1.05) out.ahn.buitenBand++;
    }
  }
  return out;
}

function packTiles(file) {
  const els = JSON.parse(zlib.gunzipSync(fs.readFileSync(file)).toString('utf8')).elements;
  let feats = features(els, { signs: false });
  feats = clearPackTrees(feats, { moved: 0, removed: 0 });
  const pk = path.basename(file).replace(/^c|\.json\.gz$/g, '');
  const [pi, pj] = pk.split('_').map(Number);
  const idx = new Map();
  for (const f of feats) {
    let bb;
    if (f.kind === 'trees') bb = [f.row[0], f.row[1], f.row[0], f.row[1]];
    else if (f.kind === 'buildings') { let x = 0, y = 0; const P = f.row.pts, m = P.length - 1; for (let q = 0; q < m; q++) { x += P[q][0]; y += P[q][1]; } bb = [x / m, y / m, x / m, y / m]; }
    else if (f.row && f.row.pts) { let a = Infinity, b = Infinity, c = -Infinity, d = -Infinity; for (const p of f.row.pts) { a = Math.min(a, p[0]); b = Math.min(b, p[1]); c = Math.max(c, p[0]); d = Math.max(d, p[1]); } bb = [a, b, c, d]; } else continue;
    const [i0, j0] = G.tileIndexOf(bb[0], bb[1]), [i1, j1] = G.tileIndexOf(bb[2], bb[3]);
    for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) {
      if (Math.floor(i / 8) !== pi || Math.floor(j / 8) !== pj) continue;
      const k = G.tileKey(i, j);
      (idx.get(k) || idx.set(k, []).get(k)).push(f);
    }
    // (zoals build_province.mjs: een gebouw over de tegelrand is in de buurtegel een randgebouw)
    if (f.kind === 'buildings') for (const k of edgeTiles(f.row.pts, bb)) { const [i, j] = G.tileFromKey(k); if (Math.floor(i / 8) === pi && Math.floor(j / 8) === pj) (idx.get(k) || idx.set(k, []).get(k)).push({ kind: 'edgeBuildings', row: f.row }); }
  }
  return [...idx.entries()].sort().map(([k, list]) => { const [i, j] = G.tileFromKey(k); return { i, j, list }; });
}

function bron() {
  if (args.includes('--zonder-bron') || !fs.existsSync(SRC)) return null;
  const files = fs.readdirSync(SRC).filter((f) => /^c-?\d+_-?\d+\.json\.gz$/.test(f)).sort();
  if (!files.length) return null;
  // --stad: de pakketten van de stadstegels, gebouwd zoals de stadslaag (stad_laag.mjs: city), voor de groei van wat een eerste
  // bezoek van de webversie laadt
  const CITY = ['c-1_-1.json.gz', 'c-1_0.json.gz', 'c0_-1.json.gz', 'c0_0.json.gz'];
  const want = args.includes('--alle-packs') ? files.length : Number(arg('packs', 6));
  const step = Math.max(1, Math.floor(files.length / want));
  const pick = STAD ? files.filter((f) => CITY.includes(f)) : files.filter((_, k) => k % step === 0).slice(0, want);
  const canopy = loadCanopyModel(G.tileKey);
  const t0 = performance.now();
  const tiles = pick.flatMap((f) => packTiles(path.join(SRC, f)));
  const r = auditTiles(tiles, { canopy, city: STAD });
  r.stad = STAD;
  setGreeneryContext({});
  r.pakketten = pick.length; r.pakkettenTotaal = files.length; r.seconden = Math.round((performance.now() - t0) / 1000);
  r.kroonhoogtemodel = canopy ? canopy.tiles : 0;
  return r;
}

// ------------------------------------------------------------------ deel 2: een gebouwde wereld
function wereld(dir) {
  if (!dir || !fs.existsSync(path.join(dir, 'index.json'))) return null;
  const out = { map: dir, mbOpSchijf: 0, tegels: 0, bytes: 0, maxTegel: 0, bomen: 0, vlag: { gemapt: 0, rij: 0, vul: 0, ahn: 0 }, soorten: {}, ms: [], overtredingen: { gebouw: 0, water: 0, rijbaan: 0 } };
  for (const f of fs.readdirSync(dir)) { const p = path.join(dir, f); const st = fs.statSync(p); if (st.isFile()) out.mbOpSchijf += st.size / 1e6; }
  const seen = new Set();
  let k = 0;
  for (const name of ['index.json', 'index-provincie.json']) {
    const file = path.join(dir, name);
    if (!fs.existsSync(file)) continue;
    const index = JSON.parse(fs.readFileSync(file, 'utf8'));
    if (!index.tiles || !index.packs) continue;
    const fds = new Map();
    for (const [key, t] of Object.entries(index.tiles)) {
      if (seen.has(key)) continue;
      seen.add(key);
      const f = index.packs[t.pack].file;
      if (!fds.has(f)) fds.set(f, fs.openSync(path.join(dir, f), 'r'));
      const buf = Buffer.alloc(t.len);
      fs.readSync(fds.get(f), buf, 0, t.len, t.off);
      out.tegels++; out.bytes += t.len; out.maxTegel = Math.max(out.maxTegel, t.len);
      if (k++ % 25 === 0) out.ms.push(timeDecode(buf, 2));
      const blob = G.decodeBlob(new Uint8Array(zlib.inflateRawSync(buf)));
      const sec = (type) => (blob.sections.find((s) => s.type === type) || { rows: [] }).rows;
      const trees = sec(G.SECTION.TREES);
      if (!trees.length) continue;
      const W = TP.segmentIndex(sec(G.SECTION.WATER).filter((w) => w.pts && w.pts.length > 2), { closed: true }), B = TP.segmentIndex(sec(G.SECTION.BUILDINGS).filter((b) => b.pts), { closed: true });
      const onRoad = wegRaster(sec(G.SECTION.ROADS).filter((r) => r.pts && r.pts.length > 1));
      for (const r of trees) {
        const f = r.f || 0, [x, y] = r.p[0];
        out.bomen++;
        if (f & TREE_FLAG.ahn) out.vlag.ahn++; else if (f & TREE_FLAG.fill) out.vlag.vul++; else if (f & TREE_FLAG.row) out.vlag.rij++; else out.vlag.gemapt++;
        const id = (SPECIES[r.s] || {}).id || '?';
        out.soorten[id] = (out.soorten[id] || 0) + 1;
        if (!(f & NEW)) continue;
        if (B.inside(x, y)) { out.overtredingen.gebouw++; if (VERBOSE) console.log('  in een gebouw:', key, JSON.stringify(r)); }
        if (W.inside(x, y)) out.overtredingen.water++;
        if ((onRoad(x, y) || { m: 9 }).m < 0.05) out.overtredingen.rijbaan++;
      }
    }
    for (const fd of fds.values()) fs.closeSync(fd);
  }
  out.mbOpSchijf = Math.round(out.mbOpSchijf * 10) / 10;
  return out;
}

// ------------------------------------------------------------------ uitvoer
async function main() {
  report.bron = bron();
  report.wereld = wereld(WORLD ? path.resolve(WORLD) : path.join(ROOT, 'game', 'world'));
  if (!report.bron && !report.wereld) { console.log('SKIP boomrealisme_audit: geen OSM-pakketten (data/cache/province) en geen wereld (GAME_WORLD)'); return 0; }
  const b = report.bron;
  if (b) {
    for (const [k, v] of Object.entries(b.overtredingen)) if (v) fail(`bron: ${v} nieuwe bomen ${k === 'rijbaan' ? 'op een rijbaan' : 'in ' + (k === 'gebouw' ? 'een gebouw' : 'water')}`);
    for (const [cls, k] of Object.entries(b.klasse)) {
      const band = TP.DENSITY_BANDS[cls];
      k.perHa = k.ha ? Math.round((k.bomen / k.ha) * 10) / 10 : 0;
      // (de stadslaag vult alleen bos en kerkhof, de rest houdt zijn gemapte bomen)
      if (STAD && cls !== 'forest' && cls !== 'cemetery') continue;
      if (band && k.ha >= 2 && (k.perHa < band[0] || k.perHa > band[1])) fail(`bron: ${cls} ${k.perHa}/ha buiten de band ${band.join('-')} (${k.ha.toFixed(1)} ha)`);
    }
    if (b.bos.buiten) fail(`bron: ${b.bos.buiten} vulbomen buiten elk gebied`);
    b.bos.dekking = b.bos.punten ? Math.round((b.bos.gedekt / b.bos.punten) * 1000) / 1000 : null;
    if (b.bos.punten >= 50 && b.bos.dekking < 0.85) fail(`bron: bossen voor ${(b.bos.dekking * 100).toFixed(0)}% gevuld (minstens 85%)`);
    if (b.ahn.tegels && b.ahn.buitenBand > 0.1 * b.ahn.tegels) fail(`bron: ${b.ahn.buitenBand} van ${b.ahn.tegels} tegels met een kroonhoogtemodel buiten de band 0,6-1,05 kronen`);
    const kb = (v) => (v / 1024).toFixed(1);
    log(`boomrealisme_audit bron: ${b.pakketten} van ${b.pakkettenTotaal} pakketten${STAD ? ' (de stadspakketten, gebouwd als stadslaag)' : ''}, ${b.tegels} tegels (${b.seconden} s)`);
    log(`  bomen ${b.oud.bomen} -> ${b.nieuw.bomen} (+${((b.nieuw.bomen / Math.max(1, b.oud.bomen) - 1) * 100).toFixed(0)}%); ${b.budgetTegels} tegels op het tegelbudget (${TP.TILE_TREE_CAP})`);
    log(`  bytes per tegel (deflate) gemiddeld ${kb(b.oud.bytes / b.tegels)} -> ${kb(b.nieuw.bytes / b.tegels)} kB, max ${kb(b.oud.max)} -> ${kb(b.nieuw.max)} kB, totaal +${((b.nieuw.bytes / b.oud.bytes - 1) * 100).toFixed(1)}%`);
    log(`  decodeertijd per tegel (mediaan) ${median(b.oud.ms).toFixed(2)} -> ${median(b.nieuw.ms).toFixed(2)} ms, max ${Math.max(...b.oud.ms).toFixed(1)} -> ${Math.max(...b.nieuw.ms).toFixed(1)} ms`);
    log(`  dichtheid per klasse: ${Object.entries(b.klasse).map(([c, k]) => `${c} ${k.perHa}/ha over ${k.ha.toFixed(1)} ha`).join(', ')}`);
    log(`  bossen gevuld: ${b.bos.dekking === null ? 'geen bos in de steekproef' : (b.bos.dekking * 100).toFixed(1) + '%'}; vulbomen buiten een gebied: ${b.bos.buiten}`);
    log(`  nieuwe bomen in gebouw/water/op rijbaan: ${Object.values(b.overtredingen).join('/')}; gemapte (de laadopruiming doet die): ${Object.values(b.gemapt).join('/')}`);
    log(b.kroonhoogtemodel ? `  AHN: ${b.ahn.tegels} tegels, ${b.ahn.kronen} kronen, ${b.ahn.geplaatst} geplaatste bomen, ${b.ahn.buitenBand} tegels buiten de band` : '  AHN: geen kroonhoogtemodel (data/world/ahn_chm): vergelijking met de AHN-kronen overgeslagen; halen met python scripts/world/fetch_ahn.py --chm --province --fetch');
    log(`  soorten: ${Object.entries(b.soorten).sort((x, y) => y[1] - x[1]).map(([s, v]) => `${s} ${v}`).join(', ')}`);
  }
  const w = report.wereld;
  if (w) {
    for (const [k, v] of Object.entries(w.overtredingen)) if (v) fail(`wereld: ${v} vul- of AHN-bomen ${k === 'rijbaan' ? 'op een rijbaan' : 'in ' + (k === 'gebouw' ? 'een gebouw' : 'water')}`);
    log(`boomrealisme_audit wereld ${path.relative(ROOT, w.map) || w.map}: ${w.mbOpSchijf} MB op schijf, ${w.tegels} tegels, gemiddeld ${(w.bytes / w.tegels / 1024).toFixed(1)} kB, max ${(w.maxTegel / 1024).toFixed(1)} kB per tegel; decodeertijd mediaan ${median(w.ms).toFixed(2)} ms`);
    log(`  ${w.bomen} bomen: ${w.vlag.gemapt} gemapt, ${w.vlag.rij} in een rij, ${w.vlag.vul} gevuld, ${w.vlag.ahn} uit AHN; vul/AHN in gebouw/water/op rijbaan: ${Object.values(w.overtredingen).join('/')}`);
  }
  if (JSON_OUT) console.log(JSON.stringify({ ...report, bron: b && { ...b, oud: { ...b.oud, ms: median(b.oud.ms) }, nieuw: { ...b.nieuw, ms: median(b.nieuw.ms) } }, wereld: w && { ...w, ms: median(w.ms) } }, null, 1));
  for (const f of report.fouten) console.log('FOUT', f);
  return report.fouten.length ? 1 : 0;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) process.exit(await main());
