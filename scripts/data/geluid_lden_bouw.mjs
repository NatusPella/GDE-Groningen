// Builds game/data/geluid_lden.bin from the RIVM noise maps (Lden, 10 m, RD New) of Atlas Leefomgeving.
// DEVELOPMENT ONLY: the game never fetches anything itself. Method and licence: docs/GELUID-LDEN.md.
//   node scripts/data/geluid_lden_bouw.mjs [--cache=<dir>] [--out=<file>]
// Per source the WCS (data.rivm.nl/geo/alo/wcs, GeoTIFF int16 = dB) is read in tiles of 10 x 10 km, then aggregated
// to cells of 250 m by ENERGY mean (10*log10(mean(10^(L/10))), pixels without data count as zero energy) and
// stored as class = round((Lden - 35) / 2.5), 0 = below 35 dB or no data. 1 request per second, User-Agent GDE-Groningen-dev/1.0.
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';

const arg = (k, d) => (process.argv.find((a) => a.startsWith(`--${k}=`)) || '').slice(k.length + 3) || d;
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const CACHE = arg('cache', path.join(ROOT, '.scr', 'geluid'));
const OUT = arg('out', path.join(ROOT, 'game', 'data', 'geluid_lden.bin'));

export const GRID = { x0: 195000, y1: 619000, cols: 332, rows: 300, cell: 250 };   // west edge, north edge (RD m)
export const DB_BASE = 35, DB_STEP = 2.5;
export const SOURCES = [
  { id: 'weg', coverage: 'alo__rivm_20250101_Geluid_lden_wegverkeer_2022' },
  { id: 'spoor', coverage: 'alo__rivm_20250101_Geluid_lden_treinverkeer_2023' },
  { id: 'industrie', coverage: 'alo__rivm_20250801_Geluid_lden_industrie_2024' },
  { id: 'lucht', coverage: 'alo__rivm_20241201_Geluid_lden_vliegverkeer_2022' },
];
const TILE = 10000, PX = 10;
const COV = { x1: 278000 };   // east edge of the RIVM coverages

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let lastReq = 0;
async function get(url) {
  const wait = 1100 - (Date.now() - lastReq);
  if (wait > 0) await sleep(wait);
  lastReq = Date.now();
  const r = await fetch(url, { headers: { 'User-Agent': 'GDE-Groningen-dev/1.0' } });
  if (!r.ok) throw new Error(`${r.status} ${url}`);
  return Buffer.from(await r.arrayBuffer());
}

// Minimal TIFF reader: one int16 band, strips or tiles, uncompressed or deflate.
export function readTiff(b) {
  const le = b[0] === 0x49;
  const u16 = (o) => (le ? b.readUInt16LE(o) : b.readUInt16BE(o)), u32 = (o) => (le ? b.readUInt32LE(o) : b.readUInt32BE(o));
  const tags = {};
  const ifd = u32(4), n = u16(ifd);
  for (let i = 0; i < n; i++) {
    const e = ifd + 2 + i * 12, type = u16(e + 2), cnt = u32(e + 4);
    const size = (type === 3 ? 2 : 4) * cnt;
    const at = size <= 4 ? e + 8 : u32(e + 8);
    const vals = [];
    for (let k = 0; k < cnt; k++) vals.push(type === 3 ? u16(at + k * 2) : u32(at + k * 4));
    tags[u16(e)] = vals;
  }
  const W = tags[256][0], H = tags[257][0], comp = tags[259][0], bits = tags[258][0];
  const fmt = tags[339] ? tags[339][0] : 1;   // 1 uint, 2 int, 3 float
  if (bits !== 8 && bits !== 16 && bits !== 32) throw new Error(`unexpected bits ${bits}`);
  const out = new Float32Array(W * H);
  const sample = (raw, p) => (bits === 8 ? raw[p] : bits === 16
    ? (fmt === 1 ? (le ? raw.readUInt16LE(p) : raw.readUInt16BE(p)) : (le ? raw.readInt16LE(p) : raw.readInt16BE(p)))
    : fmt === 3 ? (le ? raw.readFloatLE(p) : raw.readFloatBE(p))
      : fmt === 1 ? (le ? raw.readUInt32LE(p) : raw.readUInt32BE(p)) : (le ? raw.readInt32LE(p) : raw.readInt32BE(p)));
  const read = (off, len) => {
    let raw = b.subarray(off, off + len);
    if (comp === 8 || comp === 32946) raw = zlib.inflateSync(raw);
    else if (comp !== 1) throw new Error(`compression ${comp}`);
    return raw;
  };
  const tw = tags[322] ? tags[322][0] : W;
  const th = tags[323] ? tags[323][0] : (tags[278] ? tags[278][0] : H);
  const offs = tags[324] || tags[273], lens = tags[325] || tags[279];
  const perRow = Math.ceil(W / tw);
  offs.forEach((off, i) => {
    const raw = read(off, lens[i]);
    const tx = (i % perRow) * tw, ty = Math.floor(i / perRow) * th;
    for (let y = 0; y < th && ty + y < H; y++) for (let x = 0; x < tw && tx + x < W; x++) {
      out[(ty + y) * W + tx + x] = sample(raw, (y * tw + x) * (bits / 8));
    }
  });
  return { W, H, data: out };
}

async function tile(src, x, y, w, h) {   // x, y: west and south edge of the tile (RD m), w, h in m
  const f = path.join(CACHE, `${src.id}_${x}_${y}_${w}_${h}.tif`);
  if (!fs.existsSync(f)) {
    const url = `https://data.rivm.nl/geo/alo/wcs?service=WCS&version=2.0.1&request=GetCoverage&coverageId=${src.coverage}&format=image/tiff&subset=X(${x},${x + w})&subset=Y(${y},${y + h})`;
    const b = await get(url);
    if (b[0] === 0x3c) throw new Error(`WCS error for ${src.id} ${x},${y}: ${b.toString('utf8', 0, 400)}`);
    fs.writeFileSync(f, b);
  }
  return readTiff(fs.readFileSync(f));
}

const cellsPerTile = TILE / GRID.cell, pxPerCell = GRID.cell / PX;
const POW = new Float64Array(200);
for (let v = 0; v < 200; v++) POW[Math.round(v)] = Math.pow(10, v / 10);

export function toClass(db) {
  if (!(db >= DB_BASE)) return 0;
  return Math.max(0, Math.min(255, Math.round((db - DB_BASE) / DB_STEP)));
}

export function rle(bytes) {
  const out = [];
  for (let i = 0; i < bytes.length;) {
    let j = i; while (j < bytes.length && bytes[j] === bytes[i] && j - i < 255) j++;
    out.push(bytes[i], j - i); i = j;
  }
  return Buffer.from(out);
}

async function buildSource(src) {
  const energy = new Float64Array(GRID.cols * GRID.rows);
  const y0 = GRID.y1 - GRID.rows * GRID.cell, x1 = Math.min(GRID.x0 + GRID.cols * GRID.cell, COV.x1);
  for (let top = GRID.y1; top > y0; top -= TILE) for (let tx = GRID.x0; tx < x1; tx += TILE) {
    const h = Math.min(TILE, top - y0), w = Math.min(TILE, x1 - tx), ty = top - h;
    const t = await tile(src, tx, ty, w, h);
    if (t.W !== w / PX || t.H !== h / PX) throw new Error(`unexpected size ${t.W}x${t.H} for ${src.id} ${tx},${ty}`);
    for (let r = 0; r < t.H; r++) {   // TIFF row 0 = north
      const gy = Math.floor((GRID.y1 - (ty + h - (r + 0.5) * PX)) / GRID.cell);
      if (gy < 0 || gy >= GRID.rows) continue;
      for (let c = 0; c < t.W; c++) {
        const v = t.data[r * t.W + c];
        if (!(v >= 20 && v < 200)) continue;   // no data (nil, NaN) or nonsense
        const gx = Math.floor((tx + (c + 0.5) * PX - GRID.x0) / GRID.cell);
        if (gx < 0 || gx >= GRID.cols) continue;
        energy[gy * GRID.cols + gx] += POW[Math.round(v)];
      }
    }
    process.stdout.write('.');
  }
  const cls = new Uint8Array(GRID.cols * GRID.rows);
  for (let i = 0; i < cls.length; i++) cls[i] = energy[i] > 0 ? toClass(10 * Math.log10(energy[i] / (pxPerCell * pxPerCell))) : 0;
  console.log(` ${src.id}: ${cls.filter((v) => v > 0).length} cells with sound`);
  return cls;
}

// header (little endian): 'GLDN', u8 version=1, u8 sources, u16 cols, u16 rows, u16 cell (m), u32 x0 (RD west edge),
// u32 y1 (RD north edge), u8 dbBase, u8 dbStep*10, then per source: 10-char id (padded with 0) + u32 rleLength; then the RLE streams (value, run).
if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  fs.mkdirSync(CACHE, { recursive: true });
  const streams = [];
  for (const s of SOURCES) streams.push({ id: s.id, rle: rle(await buildSource(s)) });
  const head = Buffer.alloc(22);
  head.write('GLDN', 0, 'latin1'); head[4] = 1; head[5] = streams.length;
  head.writeUInt16LE(GRID.cols, 6); head.writeUInt16LE(GRID.rows, 8); head.writeUInt16LE(GRID.cell, 10);
  head.writeUInt32LE(GRID.x0, 12); head.writeUInt32LE(GRID.y1, 16); head[20] = DB_BASE; head[21] = DB_STEP * 10;
  const dir = Buffer.concat(streams.map((s) => { const d = Buffer.alloc(14); d.write(s.id, 0, 'latin1'); d.writeUInt32LE(s.rle.length, 10); return d; }));
  const all = Buffer.concat([head, dir, ...streams.map((s) => s.rle)]);
  fs.writeFileSync(OUT, all);
  console.log(`${OUT}: ${all.length} bytes`);
}
