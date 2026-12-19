// Audit: grond en kaartdetail uit echte data (#1168), deterministisch op een gebouwde wereld, zonder beeld:
//   node scripts/world/grond_realisme_audit.mjs [--world=<map>] [--base=<wereld zonder de bak>] [--sample=20]
//        [--ahn=<data/world/ahn van een checkout>] [--osm=<data/cache/province>] [--require-bgt=0.95] [--json=<bestand>]
// 1. Grondkleur (BLOB gk1): elke BLOB is geldig en binnen GC_MAX_BYTES; de kleur per klasse is plausibel (grasland groen, bos
//    donkerder dan grasland, nergens sneeuwwit buiten verharding en zand); en, op een steekproef met foto in de cache, wijkt de
//    gemiddelde kleur per klasse na het palet hooguit COLOR_TOL af van het gemiddelde van de bron (de foto zonder palet).
// 2. Tegelgrootte: grootste tegel onder TILE_MAX_LEN; met --base de groei van de hele wereld (hooguit GROWTH_MAX) en per tegel;
//    de tijd om een tegel te openen in node (inflate + decodeBlob + groundColorRgb), gemiddeld en max.
// 3. Dijken tegen de AHN (met --ahn en --osm): per OSM-dijk van 100 m of meer het hoogteverschil kruin-polder in de AHN (m NAP)
//    tegen dat in het spel (het reliëf van de tegel); een dijk die in de AHN 1 m of meer boven zijn lage kant staat, moet in het
//    spel minstens DYKE_RATIO daarvan halen, bij minstens DYKE_SHARE van de dijken.
// 4. Paden en verharding tegen de BGT (met een BGT-cache): fietspadkilometers in de tegels (OSM) tegen het fietspadoppervlak van de
//    BGT gedeeld door 2,5 m, en welk deel van de wegen een verharding uit de BGT kreeg.
// 5. Dekking van de BGT (bgt_bulk.mjs): welk deel van de landtegels alle lagen heeft, en hoeveel wegrijen en hekken er in de
//    wereld uit komen; met --require-bgt=0.95 een harde grens.
// Harde fouten: exit 1. Zonder wereld: SKIP.
import '../node3d.mjs';
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import * as G from '../../game/js/gdt.js';
import { GC_NAME, GC_CLASS, GC_MAX_BYTES, decodeGroundColor, groundColorRgb } from '../../game/js/groundcolor.js';
import { worldDir } from '../lib/worldlocator.mjs';
import { hsv, deriveGroundColor, bgtLandFiles, bgtLandOf } from './groundcolor_bake.mjs';
import { aerialTile, aerialPath } from './aerialphoto.mjs';
import { readBgt } from './bgt_fetch.mjs';

const GC_CLASS_LABEL = Object.freeze({
  0: 'onbekend', 1: 'akker', 2: 'grasland', 3: 'zand', 4: 'veen', 5: 'klei', 6: 'kwelder', 7: 'wad', 8: 'bos', 9: 'bebouwd', 10: 'water', 11: 'verhard',
});
export const COLOR_TOL = 14;           // RGB-afstand per klasse tussen palet en bron
export const TILE_MAX_LEN = 420_000;   // B gecomprimeerd: de grootste stadstegel was 336 kB vóór de bak
export const GROWTH_MAX = 0.5;         // de hele wereld groeit hooguit 50% (eigenaar: 'de game mag best iets groter worden')
export const DYKE_RATIO = 0.5, DYKE_SHARE = 0.6;

const args = process.argv.slice(2);
const opt = (n, d) => { const a = args.find((q) => q.startsWith('--' + n + '=')); return a ? a.slice(n.length + 3) : d; };
let hard = 0;
const fail = (m) => { hard++; console.log('FAIL ' + m); };
const report = {};

const W = path.resolve(opt('world', worldDir()));
if (!fs.existsSync(path.join(W, 'index-provincie.json')) && !fs.existsSync(path.join(W, 'index.json'))) { console.log('SKIP geen wereld (' + W + ')'); process.exit(0); }

function* tilesOf(dir) {
  for (const file of ['index.json', 'index-provincie.json']) {
    const f = path.join(dir, file);
    if (!fs.existsSync(f)) continue;
    const idx = JSON.parse(fs.readFileSync(f, 'utf8'));
    const fds = new Map();
    try {
      for (const [key, t] of Object.entries(idx.tiles).sort((a, b) => (a[0] < b[0] ? -1 : 1))) {
        if (t.ov || t.in || key.startsWith('o')) continue;
        const pf = path.join(dir, idx.packs[t.pack].file);
        if (!fds.has(pf)) fds.set(pf, fs.openSync(pf, 'r'));
        const b = new Uint8Array(t.len);
        fs.readSync(fds.get(pf), b, 0, t.len, t.off);
        yield { key, t, z: b, layer: file };
      }
    } finally { for (const fd of fds.values()) fs.closeSync(fd); }
  }
}
const worldBytes = (dir) => ['index.json', 'index-provincie.json'].map((f) => path.join(dir, f)).filter((f) => fs.existsSync(f))
  .reduce((a, f) => a + Object.values(JSON.parse(fs.readFileSync(f, 'utf8')).packs).reduce((q, p) => q + p.size, 0), 0);

// ---------------------------------------------------------------- 1 + 2: grondkleur en tegelgrootte
const sampleN = Number(opt('sample', 20));
const classCells = {}, classSum = {};
const lens = [], decodeMs = [], withGc = [];
let gcTiles = 0, srfRows = 0, roadRows = 0;
const fidelity = {};
let sampled = 0;
for (const { key, t, z } of tilesOf(W)) {
  lens.push(t.len);
  const t0 = performance.now();
  const blob = G.decodeBlob(new Uint8Array(zlib.inflateRawSync(z)));
  const gk = blob.sections.find((s) => s.type === G.SECTION.BLOB && s.name === GC_NAME);
  const rgb = gk ? groundColorRgb(gk.bytes) : null;
  decodeMs.push(performance.now() - t0);
  const roads = blob.sections.find((s) => s.type === G.SECTION.ROADS);
  for (const r of (roads && roads.rows) || []) { if (r.cat === 'major') continue; roadRows++; if (r.srf) srfRows++; }
  if (!gk) continue;
  gcTiles++; withGc.push(t.len);
  if (gk.bytes.length > GC_MAX_BYTES) fail(`${key}: grondkleur ${gk.bytes.length} B boven ${GC_MAX_BYTES}`);
  const d = decodeGroundColor(gk.bytes);
  if (!d || !rgb) { fail(`${key}: grondkleur niet te lezen`); continue; }
  for (const c of d.cells) {
    if (c === 255) continue;
    const p = d.palette[c], k = p[3];
    classCells[k] = (classCells[k] || 0) + 1;
    const s = classSum[k] || (classSum[k] = [0, 0, 0]);
    s[0] += p[0]; s[1] += p[1]; s[2] += p[2];
  }
  for (const p of d.palette) {
    const { s, v } = hsv(p[0], p[1], p[2]);
    if (v > 0.93 && s < 0.08 && p[3] !== GC_CLASS.paved && p[3] !== GC_CLASS.sand) fail(`${key}: sneeuwwitte grond (${p.slice(0, 3)}) in klasse ${GC_CLASS_LABEL[p[3]]}`);
  }
  // getrouwheid: opnieuw afleiden zonder egalisatie en palet, vergelijken per klasse (alleen een steekproef: 0,5 s per tegel)
  if (sampled < sampleN && fs.existsSync(aerialPath(key))) {
    sampled++;
    const { files, raws } = bgtLandFiles(key); // dezelfde BGT-vlakken als de bak, anders verschillen de klassen
    const src = deriveGroundColor(blob, aerialTile(key), { smooth: false, bgt: bgtLandOf(files, raws) });
    for (const [k, s] of Object.entries(src.stats.byClass)) {
      if (s.n < 200) continue;
      let n = 0; const m = [0, 0, 0];
      for (const c of d.cells) if (c !== 255 && d.palette[c][3] === Number(k)) { n++; m[0] += d.palette[c][0]; m[1] += d.palette[c][1]; m[2] += d.palette[c][2]; }
      if (!n) continue;
      const dist = Math.hypot(m[0] / n - s.r / s.n, m[1] / n - s.g / s.n, m[2] / n - s.b / s.n);
      const f = fidelity[k] || (fidelity[k] = { tiles: 0, worst: 0, sum: 0 });
      f.tiles++; f.sum += dist; f.worst = Math.max(f.worst, dist);
      if (dist > COLOR_TOL) fail(`${key}: ${GC_CLASS_LABEL[k]} wijkt ${dist.toFixed(1)} af van de foto (grens ${COLOR_TOL})`);
    }
  }
}
const mean = (a) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0);
const classes = Object.fromEntries(Object.entries(classCells).map(([k, n]) => [GC_CLASS_LABEL[k], { cellen: n, km2: +(n * 64 / 1e6).toFixed(2), kleur: classSum[k].map((v) => Math.round(v / n)) }]));
report.grondkleur = { tegels: gcTiles, klassen: classes, getrouwheid: Object.fromEntries(Object.entries(fidelity).map(([k, f]) => [GC_CLASS_LABEL[k], { tegels: f.tiles, gemiddeld: +(f.sum / f.tiles).toFixed(1), slechtst: +f.worst.toFixed(1) }])) };
console.log(`grondkleur: ${gcTiles} tegels; steekproef ${sampled} tegels tegen de foto`);
for (const [n, c] of Object.entries(classes)) console.log(`  ${n.padEnd(9)} ${String(c.km2).padStart(7)} km2  kleur ${c.kleur.join(',')}${report.grondkleur.getrouwheid[n] ? `  afwijking gem. ${report.grondkleur.getrouwheid[n].gemiddeld}, slechtst ${report.grondkleur.getrouwheid[n].slechtst}` : ''}`);
const gras = classes.grasland, bos = classes.bos;
if (gras && !(gras.kleur[1] >= gras.kleur[0] && gras.kleur[1] >= gras.kleur[2])) fail(`grasland is niet groen: ${gras.kleur}`);
if (gras && bos) {
  const L = (c) => 0.299 * c[0] + 0.587 * c[1] + 0.114 * c[2];
  if (!(L(bos.kleur) < L(gras.kleur))) fail(`bos (${bos.kleur}) is niet donkerder dan grasland (${gras.kleur})`);
}

lens.sort((a, b) => a - b);
const total = worldBytes(W);
report.grootte = { wereldMB: +(total / 1e6).toFixed(1), tegels: lens.length, gemiddeldB: Math.round(mean(lens)), maxB: lens[lens.length - 1] || 0, openenMsGemiddeld: +mean(decodeMs).toFixed(2), openenMsMax: +Math.max(0, ...decodeMs).toFixed(1) };
console.log(`tegels: ${lens.length}, wereld ${report.grootte.wereldMB} MB, per tegel gemiddeld ${report.grootte.gemiddeldB} B, max ${report.grootte.maxB} B; openen in node gemiddeld ${report.grootte.openenMsGemiddeld} ms, max ${report.grootte.openenMsMax} ms`);
if (report.grootte.maxB > TILE_MAX_LEN) fail(`grootste tegel ${report.grootte.maxB} B boven ${TILE_MAX_LEN}`);
const base = opt('base', null);
if (base) {
  const before = worldBytes(path.resolve(base));
  const growth = before ? total / before - 1 : 0;
  report.grootte.voorMB = +(before / 1e6).toFixed(1);
  report.grootte.groei = +growth.toFixed(3);
  console.log(`groei: ${report.grootte.voorMB} MB -> ${report.grootte.wereldMB} MB (${(growth * 100).toFixed(1)}%)`);
  if (growth > GROWTH_MAX) fail(`de wereld groeit ${(growth * 100).toFixed(0)}%, meer dan ${GROWTH_MAX * 100}%`);
}

// ---------------------------------------------------------------- 3: dijken tegen de AHN
const ahnDir = opt('ahn', null), osmDir = opt('osm', null);
if (ahnDir && osmDir && fs.existsSync(path.join(ahnDir, 'index.json')) && fs.existsSync(osmDir)) {
  const { TerrainField, shiftRaster } = await import('../../game/js/terrainraster.js');
  const { wgsToWorld } = await import('../../game/js/rdnew.js');
  // de AHN zoals opgehaald (m NAP), en het reliëf zoals het spel het heeft (de RASTER-sectie van de tegels)
  const ahn = new TerrainField();
  const ai = JSON.parse(fs.readFileSync(path.join(ahnDir, 'index.json'), 'utf8'));
  for (const [key, t] of Object.entries(ai.tiles || {})) {
    const bin = path.join(ahnDir, key + '.bin');
    if (fs.existsSync(bin)) ahn.add(key, shiftRaster({ w: t.w, h: t.h, cell: t.cell, x0: t.x0, y0: t.y0, codec: 1, data: new Uint8Array(fs.readFileSync(bin)) }, t.abs === false ? t.street_nap : 0));
  }
  const game = new TerrainField();
  for (const { key, z } of tilesOf(W)) {
    const blob = G.decodeBlob(new Uint8Array(zlib.inflateRawSync(z)));
    const r = blob.sections.find((s) => s.type === G.SECTION.RASTER);
    if (r) game.add(key, r.raster);
  }
  let dykes = 0, tall = 0, good = 0;
  const ratios = [];
  for (const f of fs.readdirSync(osmDir).filter((q) => /^[a-z]-?\d+_-?\d+\.json\.gz$/.test(q)).sort()) {
    const els = JSON.parse(zlib.gunzipSync(fs.readFileSync(path.join(osmDir, f)))).elements || [];
    for (const e of els) {
      const tg = e.tags || {};
      if (e.type !== 'way' || !e.g || e.g.length < 3 || !(tg.man_made === 'dyke' || tg.embankment === 'dyke')) continue;
      const P = e.g.map(([la, lo]) => wgsToWorld(la, lo));
      let len = 0;
      for (let i = 1; i < P.length; i++) len += Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]);
      if (len < 100) continue;
      dykes++;
      const dA = [], dG = [];
      for (let i = 0; i + 1 < P.length; i++) {
        const dx = P[i + 1][0] - P[i][0], dy = P[i + 1][1] - P[i][1], l = Math.hypot(dx, dy) || 1, nx = -dy / l, ny = dx / l;
        const px = (P[i][0] + P[i + 1][0]) / 2, py = (P[i][1] + P[i + 1][1]) / 2;
        const lowA = Math.min(ahn.at(px + nx * 40, py + ny * 40), ahn.at(px - nx * 40, py - ny * 40));
        const lowG = Math.min(game.at(px + nx * 40, py + ny * 40), game.at(px - nx * 40, py - ny * 40));
        dA.push(ahn.at(px, py) - lowA); dG.push(game.at(px, py) - lowG);
      }
      const med = (a) => a.slice().sort((x, y) => x - y)[a.length >> 1];
      const a = med(dA), g = med(dG);
      if (!(a >= 1)) continue;
      tall++;
      ratios.push(g / a);
      if (g >= DYKE_RATIO * a) good++;
    }
  }
  const share = tall ? good / tall : 1;
  report.dijken = { dijken: dykes, hoogInAhn: tall, goedInSpel: good, aandeel: +share.toFixed(3), medianeVerhouding: ratios.length ? +ratios.sort((x, y) => x - y)[ratios.length >> 1].toFixed(2) : null };
  console.log(`dijken: ${dykes} van 100 m+, ${tall} staan in de AHN 1 m+ boven hun lage kant; ${good} (${(share * 100).toFixed(0)}%) halen in het spel minstens ${DYKE_RATIO * 100}% daarvan; mediane verhouding spel/AHN ${report.dijken.medianeVerhouding}`);
  if (tall && share < DYKE_SHARE) fail(`maar ${(share * 100).toFixed(0)}% van de dijken staat in het spel hoog genoeg (grens ${DYKE_SHARE * 100}%)`);
} else console.log('dijken: niet gemeten (geef --ahn=<data/world/ahn> en --osm=<data/cache/province>)');

// ---------------------------------------------------------------- 4: paden en verharding tegen de BGT
{
  const seen = new Set();
  let osmCycleKm = 0, bgtCycleM2 = 0, bgtFootM2 = 0, osmFootKm = 0, tilesBgt = 0;
  const area = (ring) => { let a = 0; for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) a += ring[j][0] * ring[i][1] - ring[i][0] * ring[j][1]; return Math.abs(a / 2); };
  const inTile = (x, y, i, j) => G.tileIndexX(x) === i && G.tileIndexY(y) === j;
  for (const { key, z } of tilesOf(W)) {
    const bgt = readBgt('wegdeel', key);
    if (!bgt) continue;
    tilesBgt++;
    const [i, j] = G.tileFromKey(key);
    for (const f of bgt.features) {
      // alleen het deel van een vlak met zijn zwaartepunt in deze tegel, anders telt een vlak over de rand twee keer
      const r = f.p[0]; let cx = 0, cy = 0; for (const [x, y] of r) { cx += x; cy += y; } cx /= r.length; cy /= r.length;
      if (!inTile(cx, cy, i, j)) continue;
      if (f.f === 'fietspad') bgtCycleM2 += f.p.reduce((a, q) => a + area(q), 0);
      if (f.f === 'voetpad' || f.f === 'voetgangersgebied') bgtFootM2 += f.p.reduce((a, q) => a + area(q), 0);
    }
    const blob = G.decodeBlob(new Uint8Array(zlib.inflateRawSync(z)));
    const roads = blob.sections.find((s) => s.type === G.SECTION.ROADS);
    for (const r of (roads && roads.rows) || []) {
      if (seen.has(r.gid) || !r.pts) continue;
      const m = r.pts[r.pts.length >> 1];
      if (!inTile(m[0], m[1], i, j)) continue;
      seen.add(r.gid);
      let L = 0; for (let k = 1; k < r.pts.length; k++) L += Math.hypot(r.pts[k][0] - r.pts[k - 1][0], r.pts[k][1] - r.pts[k - 1][1]);
      if (r.cat === 'cycle') osmCycleKm += L / 1000;
      if (r.cat === 'foot') osmFootKm += L / 1000;
    }
  }
  if (tilesBgt) {
    const bgtCycleKm = bgtCycleM2 / 2.5 / 1000, ratio = bgtCycleKm ? osmCycleKm / bgtCycleKm : 0;
    report.paden = { tegelsMetBgt: tilesBgt, fietspadKmOsm: +osmCycleKm.toFixed(1), fietspadKmBgt: +bgtCycleKm.toFixed(1), verhouding: +ratio.toFixed(2), voetpadKmOsm: +osmFootKm.toFixed(1), voetpadM2Bgt: Math.round(bgtFootM2), wegenMetVerharding: srfRows, wegen: roadRows };
    console.log(`paden (${tilesBgt} tegels met BGT): fietspad ${osmCycleKm.toFixed(1)} km in de tegels tegen ${bgtCycleKm.toFixed(1)} km in de BGT (oppervlak / 2,5 m), verhouding ${ratio.toFixed(2)}; voetpad ${osmFootKm.toFixed(1)} km tegen ${(bgtFootM2 / 1e4).toFixed(1)} ha; ${srfRows} van ${roadRows} wegen (geen hoofdweg) met een verharding uit de BGT`);
    if (bgtCycleKm > 5 && (ratio < 0.5 || ratio > 2)) fail(`fietspadkilometers wijken te veel af van de BGT (verhouding ${ratio.toFixed(2)}, grens 0,5 - 2)`);
  } else console.log('paden: niet gemeten (geen BGT-cache; scripts/world/bgt_fetch.mjs --fetch --city)');
}

// ---------------------------------------------------------------- 5: dekking van de BGT over de provincie (bgt_bulk.mjs)
{
  const { BULK_COLLECTIONS } = await import('./bgt_bulk.mjs');
  const { bgtPath } = await import('./bgt_fetch.mjs');
  let land = 0, full = 0, roads = 0, fences = 0, srf = 0;
  const missing = [];
  for (const { key, t, z, layer } of tilesOf(W)) {
    if (!(t.flags & 1)) continue;
    land++;
    if (BULK_COLLECTIONS.every((c) => fs.existsSync(bgtPath(c, key)))) full++;
    else if (missing.length < 8) missing.push(key);
    if (fs.existsSync(bgtPath('wegdeel', key))) roads++;
    const blob = G.decodeBlob(new Uint8Array(zlib.inflateRawSync(z)));
    const furn = blob.sections.find((q) => q.type === G.SECTION.FURNITURE);
    for (const r of (furn && furn.rows) || []) if (r.bgt) fences++;
    const rd = blob.sections.find((q) => q.type === G.SECTION.ROADS);
    for (const r of (rd && rd.rows) || []) if (r.srf) srf++;
    void layer;
  }
  const share = land ? full / land : 0;
  report.dekking = { landtegels: land, metAlleLagen: full, aandeel: +share.toFixed(3), metWegdelen: roads, hekkenUitBgt: fences, wegrijenMetVerharding: srf };
  console.log(`BGT-dekking: ${full} van ${land} landtegels hebben alle ${BULK_COLLECTIONS.length} lagen (${(share * 100).toFixed(0)}%), ${roads} hebben wegdelen; in de wereld ${srf} wegrijen met een verharding en ${fences} hekken uit de BGT${missing.length ? '; zonder bv. ' + missing.join(', ') : ''}`);
  const need = opt('require-bgt', null);
  if (need !== null && share < Number(need)) fail(`BGT-dekking ${(share * 100).toFixed(0)}% onder de geeiste ${Number(need) * 100}%`);
}

if (opt('json', null)) fs.writeFileSync(opt('json'), JSON.stringify(report, null, 1));
console.log(hard ? `grond_realisme_audit: ${hard} harde fout(en)` : 'grond_realisme_audit: ALLES OK');
process.exit(hard ? 1 : 0);
