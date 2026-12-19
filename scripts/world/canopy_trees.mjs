// Trees from the AHN canopy model (#1460, docs/BOMEN-REALISME.md): the crown height model (CHM = DSM minus DTM, AHN via
// PDOK, CC0) per 1 km tile, written by `python scripts/world/fetch_ahn.py --chm` to data/world/ahn_chm/<tile>.bin (uint8,
// 0.2 m per step, row 0 at the tile's y0, the same orientation as the terrain rasters of data/world/ahn) and index.json.
// Build-time only: the game never reads it, it reads the trees the greenery hook (game/js/builderhooks.js) puts in the
// tiles from it.
//
// A tree is a local maximum of the smoothed canopy height above 3 m, in a window that grows with the height (a tall tree
// has a wide crown: two peaks closer than the window are one tree), with its crown radius from eight rays (the distance
// to where the canopy falls under half the peak, or rises into the next crown). A peak whose rays mostly run out without
// falling, or whose surroundings are mostly as high as the peak itself, is a flat roof or a hall the map does not have,
// not a tree. Pure apart from the loader; deterministic.
//
//   node scripts/world/canopy_trees.mjs [--tile 234_581]   the crowns of the tiles that have a model (a count per tile)
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
export const CHM_DIR = path.join(ROOT, 'data', 'world', 'ahn_chm');
export const CHM_STEP = 0.2; // m per uint8 step (255: 51 m and more)
export const CROWN_RULES = Object.freeze({ minH: 3, maxRay: 10, flatRays: 5, flatShare: 0.45 });

// the window radius (m) a peak of height h must be the highest in
export const windowRadius = (h) => Math.max(1.5, Math.min(4, 1.2 + 0.06 * h));

// chm: heights in m (Float32Array or array), w x h cells of `cell` m, row 0 at y0. -> [{ x, y, h, r }] in the world frame
export function detectCrowns(chm, w, h, cell, x0 = 0, y0 = 0, { minH = CROWN_RULES.minH, maxRay = CROWN_RULES.maxRay, flatRays = CROWN_RULES.flatRays, flatShare = CROWN_RULES.flatShare } = {}) {
  // a 3 x 3 binomial smoothing: one tree's crown has one peak, not one per branch
  const S = new Float32Array(w * h);
  for (let r = 0; r < h; r++) for (let c = 0; c < w; c++) {
    let acc = 0, wt = 0;
    for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) {
      const rr = r + dr, cc = c + dc;
      if (rr < 0 || rr >= h || cc < 0 || cc >= w) continue;
      const k = (dr ? 1 : 2) * (dc ? 1 : 2);
      acc += k * (chm[rr * w + cc] || 0); wt += k;
    }
    S[r * w + c] = acc / wt;
  }
  const out = [];
  const DIRS = [[1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1], [0, -1], [1, -1]];
  for (let r = 0; r < h; r++) for (let c = 0; c < w; c++) {
    const v = S[r * w + c];
    if (!(v >= minH)) continue;
    const k = Math.max(1, Math.round(windowRadius(v) / cell));
    let peak = true;
    for (let dr = -k; dr <= k && peak; dr++) for (let dc = -k; dc <= k; dc++) {
      if (!dr && !dc) continue;
      if (dr * dr + dc * dc > k * k + 0.5) continue;
      const rr = r + dr, cc = c + dc;
      if (rr < 0 || rr >= h || cc < 0 || cc >= w) continue;
      const u = S[rr * w + cc];
      // (a tie goes to the first cell in row order: a flat top gives one peak)
      if (u > v || (u === v && rr * w + cc < r * w + c)) { peak = false; break; }
    }
    if (!peak) continue;
    // the crown radius: eight rays to where the canopy falls under half the peak or rises into the next crown
    let sum = 0, open = 0;
    for (const [dx, dy] of DIRS) {
      const stepM = cell * Math.hypot(dx, dy);
      let d = 0, cc = c, rr = r, prev = v, ended = false;
      while (d + stepM <= maxRay) {
        cc += dx; rr += dy; d += stepM;
        if (rr < 0 || rr >= h || cc < 0 || cc >= w) { ended = true; break; }
        const u = S[rr * w + cc];
        if (u < 0.5 * v || u < minH * 0.67 || u > prev + 0.3) { ended = true; d -= stepM / 2; break; }
        prev = u;
      }
      if (!ended) open++;
      sum += d;
    }
    if (open >= flatRays) continue;
    // a flat top: most of the canopy round the peak (5 x 5 cells) within 0.25 m of it is a roof, not a crown
    let inObj = 0, flat = 0;
    for (let dr = -2; dr <= 2; dr++) for (let dc = -2; dc <= 2; dc++) {
      const rr = r + dr, cc = c + dc;
      if (rr < 0 || rr >= h || cc < 0 || cc >= w) continue;
      const u = S[rr * w + cc];
      if (u < minH) continue;
      inObj++;
      if (Math.abs(u - v) < 0.25) flat++;
    }
    if (flat >= flatShare * inObj && inObj >= 6) continue;
    // the height: the highest raw cell round the peak
    let top = 0;
    for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) { const rr = r + dr, cc = c + dc; if (rr >= 0 && rr < h && cc >= 0 && cc < w) top = Math.max(top, chm[rr * w + cc] || 0); }
    out.push({ x: Math.round((x0 + (c + 0.5) * cell) * 10) / 10, y: Math.round((y0 + (r + 0.5) * cell) * 10) / 10, h: Math.round(top * 10) / 10, r: Math.round(Math.max(cell, sum / 8) * 10) / 10 });
  }
  return out;
}

// the uint8 raster of fetch_ahn.py --chm as metres
export function decodeChm(bytes) {
  const out = new Float32Array(bytes.length);
  for (let k = 0; k < bytes.length; k++) out[k] = bytes[k] * CHM_STEP;
  return out;
}

// The model on disk: crownsFor(i, j) -> the crowns of the tile, or null where there is no model (then the area rules
// fill it). keyOf(i, j): the tile's key (gdt.js tileKey). null when the directory has no index.
export function loadCanopyModel(keyOf, dir = CHM_DIR) {
  const idxFile = path.join(dir, 'index.json');
  if (!fs.existsSync(idxFile)) return null;
  const index = JSON.parse(fs.readFileSync(idxFile, 'utf8'));
  const tiles = index.tiles || {};
  const stats = { tiles: 0, crowns: 0 };
  const crownsFor = (i, j) => {
    const key = keyOf(i, j), t = tiles[key];
    const f = path.join(dir, key + '.bin');
    if (!t || !fs.existsSync(f)) return null;
    const crowns = detectCrowns(decodeChm(fs.readFileSync(f)), t.w, t.h, t.cell, t.x0, t.y0);
    stats.tiles++; stats.crowns += crowns.length;
    return crowns;
  };
  return { crownsFor, stats, tiles: Object.keys(tiles).length };
}

async function main() {
  const G = await import('../../game/js/gdt.js');
  const model = loadCanopyModel(G.tileKey);
  if (!model) { console.log(`geen kroonhoogtemodel in ${path.relative(ROOT, CHM_DIR)} (python scripts/world/fetch_ahn.py --chm --province --fetch)`); return; }
  const want = process.argv.includes('--tile') ? process.argv[process.argv.indexOf('--tile') + 1] : null;
  const index = JSON.parse(fs.readFileSync(path.join(CHM_DIR, 'index.json'), 'utf8'));
  for (const key of Object.keys(index.tiles).sort()) {
    if (want && key !== want) continue;
    const [a, b] = key.split('_').map(Number);
    const i = a - G.RD_TILE_X0, j = G.RD_TILE_Y0 - b;
    const c = model.crownsFor(i, j) || [];
    console.log(`${key}: ${c.length} kronen, gemiddeld ${(c.reduce((s, q) => s + q.h, 0) / Math.max(1, c.length)).toFixed(1)} m hoog`);
  }
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) await main();
