// HLOD for the far building layer (#1460, ADR 0081; docs/RENDER-STREAMING.md laag 3). Pure: no three, no DOM, so
// scripts/hlodblocks_test.mjs measures it on the real tiles round the city camera points.
//
// The far layer (farlod.js, workers/farmesh.js) already draws one multi-draw cell per 320 m tile, so it costs few draw calls; what
// grows with the distance is the vertex work: every building is its full footprint (n walls, n - 2 roof triangles). A block (HLOD_CELL
// m of the grid) gets a merged proxy in two steps:
//   1. exact, at every distance: a wall that coincides with the wall of a neighbour at least as high on the same base (a row of
//      houses, a closed street front) lies inside the merged block and is never seen: it is left out (0 error, no gap: the
//      neighbour's solid covers it; with equal heights both sides go, the roofs and the outer walls close the merged solid);
//   2. from a distance: a building becomes the minimal-area box round its footprint (4 walls, 2 roof triangles). No gap: the box
//      contains the footprint (the test checks every corner) at the same wall height. Its overfill in metres (err: the farthest point
//      of the box from the footprint) decides from where: err * focal / dist <= maxPx, with dist the block's nearest point.
//
// Samen spelen: local per player (his own camera); the same tiles give the same proxies for every player.

export const HLOD_CELL = 64;
export const HLOD_MAX_ERR_PX = 1;

function hull(pts) {
  const p = pts.map((q) => [q[0], q[1]]).sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  if (p.length < 3) return p;
  const cross = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const lo = [], up = [];
  for (const q of p) { while (lo.length >= 2 && cross(lo[lo.length - 2], lo[lo.length - 1], q) <= 0) lo.pop(); lo.push(q); }
  for (let i = p.length - 1; i >= 0; i--) { const q = p[i]; while (up.length >= 2 && cross(up[up.length - 2], up[up.length - 1], q) <= 0) up.pop(); up.push(q); }
  return lo.slice(0, -1).concat(up.slice(0, -1));
}

// The minimal-area oriented box round a ring (rotating calipers over its hull's edges): { cx, cy, ux, uy, hu, hv, corners }
export function footprintBox(pts) {
  const h = hull(pts);
  if (h.length < 3) return null;
  let best = null;
  for (let i = 0; i < h.length; i++) {
    const a = h[i], b = h[(i + 1) % h.length];
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (!(l > 1e-9)) continue;
    const ux = (b[0] - a[0]) / l, uy = (b[1] - a[1]) / l;
    let u0 = Infinity, u1 = -Infinity, v0 = Infinity, v1 = -Infinity;
    for (const q of h) {
      const u = q[0] * ux + q[1] * uy, v = -q[0] * uy + q[1] * ux;
      if (u < u0) u0 = u; if (u > u1) u1 = u; if (v < v0) v0 = v; if (v > v1) v1 = v;
    }
    const area = (u1 - u0) * (v1 - v0);
    if (!best || area < best.area) best = { area, ux, uy, u0, u1, v0, v1 };
  }
  if (!best) return null;
  const { ux, uy, u0, u1, v0, v1 } = best;
  const at = (u, v) => [u * ux - v * uy, u * uy + v * ux];
  const corners = [at(u0, v0), at(u1, v0), at(u1, v1), at(u0, v1)];
  const [cx, cy] = at((u0 + u1) / 2, (v0 + v1) / 2);
  return { cx, cy, ux, uy, hu: (u1 - u0) / 2, hv: (v1 - v0) / 2, corners };
}

function inRing(pts, x, y) {
  let c = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const a = pts[i], b = pts[j];
    if ((a[1] > y) !== (b[1] > y) && x < ((b[0] - a[0]) * (y - a[1])) / (b[1] - a[1]) + a[0]) c = !c;
  }
  return c;
}
function distRing(pts, x, y) {
  let d = Infinity;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const a = pts[j], b = pts[i], ex = b[0] - a[0], ey = b[1] - a[1], l2 = ex * ex + ey * ey;
    const t = l2 > 0 ? Math.max(0, Math.min(1, ((x - a[0]) * ex + (y - a[1]) * ey) / l2)) : 0;
    d = Math.min(d, Math.hypot(a[0] + ex * t - x, a[1] + ey * t - y));
  }
  return d;
}
// The overfill of the box: the farthest point of the box from the footprint (0 inside it), sampled on a grid of at most 1 m (and at
// least 8 x 8) plus the corners. The sampling misses at most half a step, so that is added: an upper bound.
export function boxError(pts, box) {
  const nu = Math.max(8, Math.min(64, Math.ceil(box.hu * 2))), nv = Math.max(8, Math.min(64, Math.ceil(box.hv * 2)));
  const su = (box.hu * 2) / nu, sv = (box.hv * 2) / nv;
  let e = 0;
  for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) {
    const u = -box.hu + i * su, v = -box.hv + j * sv;
    const x = box.cx + u * box.ux - v * box.uy, y = box.cy + u * box.uy + v * box.ux;
    if (inRing(pts, x, y)) continue;
    const d = distRing(pts, x, y);
    if (d > e) e = d;
  }
  return e > 0 ? e + Math.hypot(su, sv) / 2 : 0;
}

const openRing = (pts) => (pts.length > 3 && pts[0][0] === pts[pts.length - 1][0] && pts[0][1] === pts[pts.length - 1][1] ? pts.slice(0, -1) : pts);
// the triangles of the far layer for a footprint of n corners (farmesh.js: n wall quads, a roof of n - 2)
export const farTris = (n) => n * 2 + Math.max(0, n - 2);

// a wall edge as a key that does not depend on its direction (10 cm grid: two corners that differ less may land in different cells:
// then the wall stays, which is only less saving, never a gap)
const Q = (v) => Math.round(v * 10);
// also used by workers/farmesh.js for the shared walls of level N3 (docs/LOD-GEBOUWEN.md)
export const edgeKey = (a, c) => { const ka = Q(a[0]) * 4194304 + Q(a[1]), kc = Q(c[0]) * 4194304 + Q(c[1]); return ka < kc ? ka + ':' + kc : kc + ':' + ka; };

// The blocks: buildings [{ pts, wall, base = 0 }] by the cell of their centre. Per block: members (indices), per member its proxy box,
// box error (m), corners n and the walls it may leave out (hidden); box (min x, min y, max x, max y of all footprints), wall.
export function hlodBlocks(buildings, cell = HLOD_CELL) {
  const rings = buildings.map((b) => openRing(b.pts || []));
  // step 1: the shared walls, over all buildings (a neighbour across the cell border counts too)
  const edges = new Map();
  for (let i = 0; i < rings.length; i++) {
    const r = rings[i];
    if (r.length < 3) continue;
    for (let k = 0; k < r.length; k++) {
      const key = edgeKey(r[k], r[(k + 1) % r.length]);
      const l = edges.get(key);
      if (l) l.push(i); else edges.set(key, [i]);
    }
  }
  const hidden = new Int32Array(rings.length);
  for (const l of edges.values()) {
    if (l.length < 2) continue;
    for (const i of l) {
      const bi = buildings[i], hi = bi.wall || 0, yi = bi.base || 0;
      if (l.some((j) => j !== i && (buildings[j].wall || 0) >= hi && Math.abs((buildings[j].base || 0) - yi) < 0.05)) hidden[i]++;
    }
  }
  const blocks = new Map();
  for (let i = 0; i < rings.length; i++) {
    const pts = rings[i];
    if (pts.length < 3) continue;
    const fb = footprintBox(pts);
    if (!fb) continue;
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (const q of pts) { if (q[0] < x0) x0 = q[0]; if (q[0] > x1) x1 = q[0]; if (q[1] < y0) y0 = q[1]; if (q[1] > y1) y1 = q[1]; }
    const key = Math.floor((x0 + x1) / 2 / cell) * 100003 + Math.floor((y0 + y1) / 2 / cell);
    let k = blocks.get(key);
    if (!k) blocks.set(key, (k = { key, members: [], proxies: [], err: [], n: [], hidden: [], box: [Infinity, Infinity, -Infinity, -Infinity], wall: 0 }));
    k.members.push(i);
    k.proxies.push(fb);
    k.err.push(pts.length === 4 && Math.abs(fb.hu * fb.hv * 4 - polyArea(pts)) < 1e-6 * (1 + polyArea(pts)) ? 0 : boxError(pts, fb));
    k.n.push(pts.length);
    k.hidden.push(hidden[i]);
    k.box[0] = Math.min(k.box[0], x0); k.box[1] = Math.min(k.box[1], y0); k.box[2] = Math.max(k.box[2], x1); k.box[3] = Math.max(k.box[3], y1);
    k.wall = Math.max(k.wall, buildings[i].wall || 0);
  }
  return [...blocks.values()];
}
export function polyArea(pts) {
  let a = 0;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) a += (pts[j][0] + pts[i][0]) * (pts[j][1] - pts[i][1]);
  return Math.abs(a) / 2;
}
// the distance from (ex, ey) to the nearest point of the block
export function blockDist(block, ex, ey) {
  const b = block.box;
  const dx = ex < b[0] ? b[0] - ex : ex > b[2] ? ex - b[2] : 0, dy = ey < b[1] ? b[1] - ey : ey > b[3] ? ey - b[3] : 0;
  return Math.hypot(dx, dy);
}
// The triangles of the block in the far layer: full (as farmesh.js builds it today) and as proxy at distance d. boxed: how many
// members are a box at that distance; worstPx: the largest screen error of those boxes.
export function blockTris(block, d, focal, maxPx = HLOD_MAX_ERR_PX) {
  let full = 0, proxy = 0, boxed = 0, worstPx = 0;
  for (let m = 0; m < block.members.length; m++) {
    const n = block.n[m];
    full += farTris(n);
    const px = (block.err[m] * focal) / Math.max(1e-6, d);
    if (px <= maxPx && n > 4) { proxy += farTris(4); boxed++; if (px > worstPx) worstPx = px; } else proxy += farTris(n) - 2 * block.hidden[m];
  }
  return { full, proxy, boxed, worstPx };
}