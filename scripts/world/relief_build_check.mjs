// Relief mask in the world build, on a small cutout of the province (#269): build some tiles (over a pack edge) with the real sources
// and the AHN rasters, read the RASTER sections back from the written packs and compare them with reliefmask.mjs applied in memory to
// the same relief with the features of those tiles. Read-only on the sources; writes only to <out>.
// Usage: node scripts/world/relief_build_check.mjs <province cache> <out dir> <tile keys, comma separated>
//   e.g. node scripts/world/relief_build_check.mjs data/cache/province .scr/reliefproef 247_604,248_604,249_604,250_604,247_603,248_603,249_603,250_603
// The build also masks with what lies just outside a tile (a bridge in the next tile, the packs within 100 m): the tiles around the
// cutout are built too and give their features to the in-memory side, only the cutout itself is compared. The build masks with the
// whole ways of the packs, the in-memory side with the rows as the tiles hold them (cut at the tile edge), so the outer ring of cells
// of a tile is compared on its own (a water polygon cut on the tile edge can differ there); what the game needs there is checked
// directly: the two tiles either side of an edge hold the same height on it (no step).
import '../node3d.mjs';
import fs from 'node:fs'; import path from 'node:path'; import zlib from 'node:zlib';
import * as G from '../../game/js/gdt.js';
import { buildProvince, writeProvince } from './build_province.mjs';
import { loadReliefRasters } from './terrain.mjs';
import * as RM from './reliefmask.mjs';
import { decodeTerrainRaster } from '../../game/js/terrainraster.js';
const src = process.argv[2], out = process.argv[3] ? path.resolve(process.argv[3]) : null;
if (!src || !out || !process.argv[4]) { console.log('usage: node scripts/world/relief_build_check.mjs <province cache> <out dir> <tile keys>'); process.exit(2); }
const want0 = new Set(process.argv[4].split(','));
const only = new Set();
for (const k of want0) { const [a, b] = k.split('_').map(Number); for (let da = -1; da <= 1; da++) for (let db = -1; db <= 1; db++) only.add(`${a + da}_${b + db}`); }
let t = performance.now();
const relief = loadReliefRasters();
console.log(`relief: ${relief.size} rasters in ${((performance.now() - t) / 1000).toFixed(1)} s`);
t = performance.now();
const built = buildProvince({ src, only, terrain: relief, viaducts: true, map: false, fillOld: false });
console.log(`build: ${built.stats.tiles} tiles in ${((performance.now() - t) / 1000).toFixed(1)} s; mask ${JSON.stringify(built.stats.reliefMask)}`);
fs.mkdirSync(out, { recursive: true });
writeProvince(out, built);
const index = JSON.parse(fs.readFileSync(path.join(out, 'index-provincie.json'), 'utf8'));
const got = new Map(), roads = [], rails = [], water = [];
for (const [k, ti] of Object.entries(index.tiles)) {
  const fd = fs.openSync(path.join(out, index.packs[ti.pack].file), 'r'); const buf = Buffer.alloc(ti.len); fs.readSync(fd, buf, 0, ti.len, ti.off); fs.closeSync(fd);
  const blob = G.decodeBlob(new Uint8Array(zlib.inflateRawSync(buf)));
  const rows = (ty) => (blob.sections.find((s) => s.type === ty) || { rows: [] }).rows;
  const ras = blob.sections.find((s) => s.type === G.SECTION.RASTER); if (ras) got.set(k, ras.raster);
  const H = new Map(rows(G.SECTION.HEIGHTS).map((h) => [h.gid, h]));
  for (const r of rows(G.SECTION.ROADS)) { const h = H.get(r.gid); roads.push({ ...r, z: h ? h.z || null : null }); }
  for (const r of rows(G.SECTION.RAILS)) rails.push(r);
  for (const w of rows(G.SECTION.WATER)) water.push(w);
}
// the seams: every edge between two built tiles, the edge cells of both sides (each is evaluated at the shared edge); a step the
// relief itself already has there (a gap in the AHN data, a corner) is not the mask's: only what the mask adds counts
let seams = 0, seamWorst = 0, seamAt = null, seamRaw = 0;
{
  const dec = new Map([...got].map(([k, r]) => [k, decodeTerrainRaster(r)]));
  const raw = new Map([...got.keys()].map((k) => [k, decodeTerrainRaster(relief.get(k))]));
  const step = (ka, ia, kb, ib, where) => {
    seams++;
    const d = Math.abs(dec.get(ka).z[ia] - dec.get(kb).z[ib]), d0 = Math.abs(raw.get(ka).z[ia] - raw.get(kb).z[ib]);
    if (d0 > 0.011) seamRaw++;
    if (d - d0 > seamWorst) { seamWorst = d - d0; seamAt = [ka, kb, where]; }
  };
  const byOrigin = new Map([...dec].map(([k, R]) => [`${R.x0},${R.y0}`, k]));
  for (const [k, A] of dec) {
    const east = byOrigin.get(`${A.x0 + A.w * A.cell},${A.y0}`), north = byOrigin.get(`${A.x0},${A.y0 + A.h * A.cell}`);
    // (only between rasters of the same cell size: a 10 m raster beside a 25 m one has no cell-for-cell edge)
    if (east && dec.get(east).cell === A.cell) { const B = dec.get(east); for (let r = 0; r < A.h; r++) step(k, r * A.w + A.w - 1, east, r * B.w, r); }
    if (north && dec.get(north).cell === A.cell) { const B = dec.get(north); for (let c = 0; c < A.w; c++) step(k, (A.h - 1) * A.w + c, north, c, c); }
  }
}
for (const k of [...got.keys()]) if (!want0.has(k)) got.delete(k);
const want = new Map([...got.keys()].map((k) => [k, relief.get(k)]));
const expect = RM.maskReliefRasters(want, RM.maskSegments({ roads, rails, water }), null, new Set(relief.keys()));
let cells = 0, same = 0, worst = 0, at = null, lowered = 0, rim = 0, rimSame = 0, rimWorst = 0;
for (const [k, r] of got) {
  const A = decodeTerrainRaster(r), B = decodeTerrainRaster(expect.get(k)), R0 = decodeTerrainRaster(relief.get(k));
  for (let q = 0; q < A.z.length; q++) {
    if (A.z[q] < R0.z[q] - 1e-3) lowered++;
    const d = Math.abs(A.z[q] - B.z[q]);
    const c = q % A.w, r = Math.floor(q / A.w);
    if (c === 0 || r === 0 || c === A.w - 1 || r === A.h - 1) { rim++; if (d < 0.011) rimSame++; rimWorst = Math.max(rimWorst, d); continue; }
    cells++;
    if (d < 0.011) same++; // (the raster is stored to the cm)
    if (d > worst) { worst = d; at = [k, +A.z[q].toFixed(2), +B.z[q].toFixed(2), +R0.z[q].toFixed(2), A.x0 + (q % A.w + 0.5) * A.cell, A.y0 + (Math.floor(q / A.w) + 0.5) * A.cell]; }
  }
}
const packs = new Set(Object.values(index.tiles).map((t) => t.pack));
console.log(`packs ${packs.size}; roads ${roads.length} (bridges ${roads.filter((r) => r.bridge).length}, tunnels ${roads.filter((r) => r.tunnel).length}, with a profile ${roads.filter((r) => r.z).length}), rails ${rails.length}, water ${water.length}`);
console.log(`tiles with a raster: ${got.size}; lowered by the mask ${lowered} cells; inner cells ${cells}, equal to the in-memory mask (1 cm): ${same} (${(100 * same / Math.max(1, cells)).toFixed(2)} %), worst ${worst.toFixed(2)} m at ${JSON.stringify(at)}`);
console.log(`  outer ring: ${rimSame} of ${rim} equal, worst ${rimWorst.toFixed(2)} m; seams between built tiles: ${seams} cells (${seamRaw} with a step in the relief itself), worst step added by the mask ${seamWorst.toFixed(2)} m ${seamAt ? JSON.stringify(seamAt) : ''}`);
if (same / Math.max(1, cells) < 0.999 || worst > 0.25) { console.log('FAIL the tiles differ from the in-memory mask'); process.exit(1); }
if (seamWorst > 0.011) { console.log('FAIL the mask makes a step on a tile edge'); process.exit(1); }
console.log('relief build check ok');
