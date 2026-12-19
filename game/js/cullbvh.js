// Hierarchical culling (#1460, v077-p-render; docs/RENDER-STREAMING.md, laag 1). Pure: no three.js, no DOM, no timers, so
// scripts/cullbvh_test.mjs compares every query with a brute-force pass over the same items.
//
// A bounding-volume hierarchy of three levels: TILE (tileM, default 512 m) -> BLOCK (blockM, default 64 m) -> ITEM. An item is a
// static thing with a cached world box (computed once when it is added, again only when it moves: treeUpdate), so a frame does
// no matrix work for it. A query walks the levels with three tests, each conservative:
//  - frustum: the box against the six planes (p-vertex test); a node wholly inside skips the plane tests of everything under it;
//  - distance: the nearest point of the box farther than maxDist (+ the item's own `far` if it has one) is out; a node wholly
//    within maxDist skips the distance tests below it;
//  - small objects: an item whose bounding sphere covers fewer than minPx pixels (radius x focal length / distance to the NEAREST
//    point of its box, so the size is never underestimated) is not drawn. Blocks are never dropped for size (their items may be big).
//  - occlusion (optional callback, occlusionraster.js boxOccluded): a block that is hidden hides all its items; an item is tested
//    on its own after its block passed.
// The result is a flag per item (out[i] = 1 visible, 0 culled) plus counters, so the caller can hide what it owns without
// allocating. Incremental: add/remove/update touch one item and mark its block and tile for a refit on the next query.

export const TILE_M = 512, BLOCK_M = 64;

export function makeCullTree(blockM = BLOCK_M, tileM = TILE_M, cap = 256) {
  return {
    blockM, tileM, n: 0, cap,
    box: new Float32Array(cap * 6), rad: new Float32Array(cap), far: new Float32Array(cap), alive: new Uint8Array(cap), block: new Int32Array(cap),
    blocks: [], blockOf: new Map(), tiles: [], tileOf: new Map(), free: [],
    stats: { tiles: 0, blocks: 0, items: 0, planeTests: 0, visible: 0, frustum: 0, distance: 0, small: 0, occluded: 0, blockOccluded: 0 },
  };
}

function grow(t) {
  const cap = t.cap * 2;
  const g = (a, n) => { const b = new a.constructor(cap * n); b.set(a); return b; };
  t.box = g(t.box, 6); t.rad = g(t.rad, 1); t.far = g(t.far, 1); t.alive = g(t.alive, 1); t.block = g(t.block, 1);
  t.cap = cap;
}
const emptyBox = () => new Float64Array([Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity]);
const emptyInto = (b) => { b[0] = b[1] = b[2] = Infinity; b[3] = b[4] = b[5] = -Infinity; }; // no array literal per refit

function blockFor(t, x, z) {
  const bi = Math.floor(x / t.blockM), bj = Math.floor(z / t.blockM), key = bi * 100003 + bj;
  let b = t.blockOf.get(key);
  if (b !== undefined) return b;
  const ti = Math.floor(x / t.tileM), tj = Math.floor(z / t.tileM), tkey = ti * 100003 + tj;
  let tile = t.tileOf.get(tkey);
  if (tile === undefined) { tile = t.tiles.length; t.tiles.push({ box: emptyBox(), blocks: [], dirty: true }); t.tileOf.set(tkey, tile); }
  b = t.blocks.length;
  t.blocks.push({ box: emptyBox(), items: [], dirty: true, tile });
  t.tiles[tile].blocks.push(b);
  t.blockOf.set(key, b);
  return b;
}

// Add an item with its world box; `far` (m, optional) is an own draw distance (0 = the query's maxDist). -> the item index.
export function treeAdd(t, x0, y0, z0, x1, y1, z1, far = 0) {
  let i = t.free.pop();
  if (i === undefined) { if (t.n >= t.cap) grow(t); i = t.n++; }
  const o = i * 6, B = t.box;
  B[o] = x0; B[o + 1] = y0; B[o + 2] = z0; B[o + 3] = x1; B[o + 4] = y1; B[o + 5] = z1;
  t.rad[i] = 0.5 * Math.hypot(x1 - x0, y1 - y0, z1 - z0);
  t.far[i] = far;
  t.alive[i] = 1;
  const b = blockFor(t, (x0 + x1) / 2, (z0 + z1) / 2);
  t.block[i] = b;
  t.blocks[b].items.push(i);
  t.blocks[b].dirty = true; t.tiles[t.blocks[b].tile].dirty = true;
  return i;
}
export function treeRemove(t, i) {
  if (!t.alive[i]) return;
  t.alive[i] = 0;
  const b = t.blocks[t.block[i]];
  const k = b.items.indexOf(i);
  if (k >= 0) { b.items[k] = b.items[b.items.length - 1]; b.items.pop(); }
  b.dirty = true; t.tiles[b.tile].dirty = true;
  t.free.push(i);
}
// The item moved (or changed shape): its new box. It stays in its block when its centre still lies there, else it moves.
export function treeUpdate(t, i, x0, y0, z0, x1, y1, z1) {
  const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
  const nb = t.blockOf.get(Math.floor(cx / t.blockM) * 100003 + Math.floor(cz / t.blockM));
  if (nb !== t.block[i]) { const far = t.far[i]; treeRemove(t, i); return treeAdd(t, x0, y0, z0, x1, y1, z1, far); }
  const o = i * 6, B = t.box;
  B[o] = x0; B[o + 1] = y0; B[o + 2] = z0; B[o + 3] = x1; B[o + 4] = y1; B[o + 5] = z1;
  t.rad[i] = 0.5 * Math.hypot(x1 - x0, y1 - y0, z1 - z0);
  const b = t.blocks[t.block[i]]; b.dirty = true; t.tiles[b.tile].dirty = true;
  return i;
}

function refit(t) {
  const B = t.box;
  for (const tile of t.tiles) {
    if (!tile.dirty) continue;
    const tb = tile.box; emptyInto(tb);
    for (const bi of tile.blocks) {
      const b = t.blocks[bi];
      if (b.dirty) {
        const bb = b.box; emptyInto(bb);
        b.maxFar = 0;
        for (const i of b.items) {
          const o = i * 6;
          for (let k = 0; k < 3; k++) { if (B[o + k] < bb[k]) bb[k] = B[o + k]; if (B[o + 3 + k] > bb[3 + k]) bb[3 + k] = B[o + 3 + k]; }
          if (t.far[i] > b.maxFar) b.maxFar = t.far[i];
        }
        b.dirty = false;
      }
      for (let k = 0; k < 3; k++) { if (b.box[k] < tb[k]) tb[k] = b.box[k]; if (b.box[3 + k] > tb[3 + k]) tb[3 + k] = b.box[3 + k]; }
    }
    tile.dirty = false;
  }
}

// plane test of a box: 0 = outside, 1 = intersecting, 2 = wholly inside
// (the box is read from A at offset o: passing six doubles to a call would box them, ~80 bytes per item per frame)
function boxPlanes(planes, A, o, st) {
  const x0 = A[o], y0 = A[o + 1], z0 = A[o + 2], x1 = A[o + 3], y1 = A[o + 4], z1 = A[o + 5];
  let inside = 2;
  for (let p = 0; p < 24; p += 4) {
    const a = planes[p], b = planes[p + 1], c = planes[p + 2], d = planes[p + 3];
    st.planeTests++;
    // p-vertex (farthest along the normal) and n-vertex (nearest)
    const pv = a * (a >= 0 ? x1 : x0) + b * (b >= 0 ? y1 : y0) + c * (c >= 0 ? z1 : z0) + d;
    if (pv < 0) return 0;
    const nv = a * (a >= 0 ? x0 : x1) + b * (b >= 0 ? y0 : y1) + c * (c >= 0 ? z0 : z1) + d;
    if (nv < 0) inside = 1;
  }
  return inside;
}
// squared distance from (ex, ey, ez) to the nearest and farthest point of a box, into _d[0] (a returned double is boxed when the
// call is not inlined: ~4 kB per frame once the query grew an occlusion or portal callback)
const _d = new Float64Array(1);
function near2(e, A, o) {
  const ex = e[0], ey = e[1], ez = e[2], x0 = A[o], y0 = A[o + 1], z0 = A[o + 2], x1 = A[o + 3], y1 = A[o + 4], z1 = A[o + 5];
  const dx = ex < x0 ? x0 - ex : ex > x1 ? ex - x1 : 0, dy = ey < y0 ? y0 - ey : ey > y1 ? ey - y1 : 0, dz = ez < z0 ? z0 - ez : ez > z1 ? ez - z1 : 0;
  _d[0] = dx * dx + dy * dy + dz * dz;
}
function far2(e, A, o) {
  const ex = e[0], ey = e[1], ez = e[2], x0 = A[o], y0 = A[o + 1], z0 = A[o + 2], x1 = A[o + 3], y1 = A[o + 4], z1 = A[o + 5];
  const dx = Math.max(ex - x0, x1 - ex), dy = Math.max(ey - y0, y1 - ey), dz = Math.max(ez - z0, z1 - ez);
  _d[0] = dx * dx + dy * dy + dz * dz;
}

// The pixels per metre at distance 1: the focal length of the camera in pixels (vertical field of view, viewport height).
export const focalPx = (fovYDeg, heightPx) => heightPx / (2 * Math.tan((fovYDeg * Math.PI) / 360));
// The projected diameter (px) of a sphere of radius r whose nearest point is `dist` away: an upper bound, never too small.
export const projectedPx = (r, dist, focal) => (dist <= r ? Infinity : (2 * r * focal) / Math.max(1e-6, dist));

// Query: planes (Float64Array(24), drawpool.js frustumPlanes), eye [x, y, z], opts { maxDist, focal, minPx, occluded }.
// occluded(A, o): is the box A[o..o+5] (min x, y, z, max x, y, z) hidden? (occlusionraster.js boxOccludedAt)
// out: Uint8Array(>= t.n), written for every live item. Returns t.stats.
// why (optional Uint8Array): for every culled item the reason, WHY_FRUSTUM, WHY_DISTANCE, WHY_SMALL or WHY_OCCLUDED.
export const WHY_FRUSTUM = 0, WHY_DISTANCE = 1, WHY_SMALL = 2, WHY_OCCLUDED = 3;
const WHY_OF = { frustum: WHY_FRUSTUM, distance: WHY_DISTANCE, occluded: WHY_OCCLUDED };
export function treeQuery(t, planes, eye, opts, out, why = null) {
  refit(t);
  const st = t.stats;
  st.tiles = st.blocks = st.items = st.planeTests = st.visible = st.frustum = st.distance = st.small = st.occluded = st.blockOccluded = 0;
  const maxDist = opts.maxDist || Infinity, md2 = maxDist * maxDist;
  const focal = opts.focal || 0, minPx = opts.minPx || 0, occ = opts.occluded || null;
  const B = t.box;
  const cullAll = (items, kind) => { const w = WHY_OF[kind]; for (const i of items) { out[i] = 0; st[kind]++; if (why !== null) why[i] = w; } };
  for (const tile of t.tiles) {
    st.tiles++;
    const tb = tile.box;
    if (!tile.blocks.length || tb[0] > tb[3]) continue;
    const tIn = boxPlanes(planes, tb, 0, st);
    for (const bi of tile.blocks) {
      const b = t.blocks[bi], bb = b.box;
      if (!b.items.length) continue;
      st.blocks++;
      let bIn = tIn;
      if (bIn === 0) { cullAll(b.items, 'frustum'); continue; }
      if (bIn === 1) { bIn = boxPlanes(planes, bb, 0, st); if (bIn === 0) { cullAll(b.items, 'frustum'); continue; } }
      const lim = Math.max(maxDist, b.maxFar || 0);
      near2(eye, bb, 0);
      const bn2 = _d[0];
      if (bn2 > lim * lim) { cullAll(b.items, 'distance'); continue; }
      let allNear = false;
      if (!(b.maxFar > 0)) { far2(eye, bb, 0); allNear = _d[0] <= md2; }
      if (occ && occ(bb, 0)) { st.blockOccluded++; cullAll(b.items, 'occluded'); continue; }
      for (const i of b.items) {
        st.items++;
        const o = i * 6;
        if (bIn === 1 && boxPlanes(planes, B, o, st) === 0) { out[i] = 0; st.frustum++; if (why !== null) why[i] = WHY_FRUSTUM; continue; }
        near2(eye, B, o);
        const n2 = _d[0];
        if (!allNear) { const f = t.far[i] > 0 ? t.far[i] : maxDist; if (n2 > f * f) { out[i] = 0; st.distance++; if (why !== null) why[i] = WHY_DISTANCE; continue; } }
        if (minPx > 0 && focal > 0) { const r = t.rad[i], d = Math.sqrt(n2); if (d > r && 2 * r * focal < minPx * Math.max(1e-6, d)) { out[i] = 0; st.small++; if (why !== null) why[i] = WHY_SMALL; continue; } } // projectedPx inline (no boxed return)
        if (occ && occ(B, o)) { out[i] = 0; st.occluded++; if (why !== null) why[i] = WHY_OCCLUDED; continue; }
        out[i] = 1; st.visible++;
      }
    }
  }
  return st;
}

// The same answer without the hierarchy (the reference of the test and of scripts/perf/renderstream_profile.mjs).
export function bruteQuery(t, planes, eye, opts, out) {
  const maxDist = opts.maxDist || Infinity;
  const st = { visible: 0, frustum: 0, distance: 0, small: 0, occluded: 0, planeTests: 0 };
  for (let i = 0; i < t.n; i++) {
    if (!t.alive[i]) continue;
    const o = i * 6, B = t.box;
    out[i] = 0;
    if (boxPlanes(planes, B, o, st) === 0) { st.frustum++; continue; }
    near2(eye, B, o);
    const n2 = _d[0];
    const f = t.far[i] > 0 ? t.far[i] : maxDist;
    if (n2 > f * f) { st.distance++; continue; }
    if (opts.minPx > 0 && opts.focal > 0 && projectedPx(t.rad[i], Math.sqrt(n2), opts.focal) < opts.minPx) { st.small++; continue; }
    if (opts.occluded && opts.occluded(B, o)) { st.occluded++; continue; }
    out[i] = 1; st.visible++;
  }
  return st;
}
