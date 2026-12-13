// The frame of an enterable interior (epic Interieurs, #1150): where the hall of a building lies
// behind its front door. Pure geometry, no scene, no map: (footprint ring, door) in, rectangle out.
//
// Local frame of a door: origin on the facade line at the door, u along the facade (the edge tangent),
// v INTO the building (against the outward normal). The hall is the largest axis-aligned (in that
// frame) rectangle that starts behind the facade wall and lies inside the footprint with a margin,
// so the interior is always inside the building the player sees from outside: the same footprint,
// the same door, no separate place (docs/INTERIEURS-21-11.md).

// Facade line to the inner wall face (the facade mesh has no thickness: the interior is a shell
// inside it) and side walls to the footprint edge.
export const WALL_T = 0.3;
export const INSET = 0.25;
export const HALL_STEP = 0.5;
export const MAX_HALL_W = 26;
export const MAX_HALL_D = 18;

// door: an edge of the ring ({ ax, ay, tx, ty, nx, ny, len }) and the distance c from its start
export function frameOf(edge, c) {
  return { ox: edge.ax + edge.tx * c, oy: edge.ay + edge.ty * c, tx: edge.tx, ty: edge.ty, nx: edge.nx, ny: edge.ny };
}

export const toWorld = (f, u, v) => [f.ox + f.tx * u - f.nx * v, f.oy + f.ty * u - f.ny * v];
export const toLocal = (f, x, y) => {
  const dx = x - f.ox, dy = y - f.oy;
  return [dx * f.tx + dy * f.ty, -(dx * f.nx + dy * f.ny)];
};
// a direction in local axes to the world: (du, dv)
export const dirToWorld = (f, du, dv) => [f.tx * du - f.nx * dv, f.ty * du - f.ny * dv];

// the closing duplicate of a ring (b.pts closes itself) is dropped
export function openRing(pts) {
  if (!pts || pts.length < 3) return [];
  const a = pts[0], z = pts[pts.length - 1];
  return a[0] === z[0] && a[1] === z[1] ? pts.slice(0, -1) : pts;
}

// The hall behind a door: { u0, u1, v0, v1 } in the door frame (v0 = WALL_T), or null when the
// footprint offers less than min.w x min.d behind it or the door would sit in a corner.
// A point counts as free when it lies inside the footprint with INSET to every edge, and outside opts.blocked(x, y) (the passages
// through the building, passages.js: a hall over a gate or an underpass put its walls and furniture in the way, F3t #1485).
export function findHall(ring, f, opts = {}) {
  const minW = opts.minW ?? 3, minD = opts.minD ?? 3, maxW = opts.maxW ?? MAX_HALL_W, maxD = opts.maxD ?? MAX_HALL_D;
  const doorClear = opts.doorClear ?? 0.9;
  const R = openRing(ring);
  if (R.length < 3) return null;
  const blocked = opts.blocked || null;
  // #1534: de afstandstoets hoeft alleen te weten of een punt verder dan INSET van elke rand ligt: een rand die de doos van het punt niet
  // raakt valt direct af en de toets stopt bij de eerste rand die te dichtbij is (distToRing mat alle randen met hypot; een groot pand met
  // honderden randen kostte 0,2 tot 0,6 s). Dezelfde uitkomst: alleen binnen een marge rond de grens rekent hij nog met hypot.
  const need = INSET - 1e-6, need2 = need * need;
  const clearOfRing = (x, y) => {
    for (let i = 0, j = nR - 1; i < nR; j = i++) {
      const ax = RX[j], ay = RY[j], bx = RX[i], by = RY[i];
      if ((x < ax - need && x < bx - need) || (x > ax + need && x > bx + need) || (y < ay - need && y < by - need) || (y > ay + need && y > by + need)) continue;
      const dx = bx - ax, dy = by - ay, l2 = dx * dx + dy * dy;
      const t = l2 ? Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / l2)) : 0;
      const ex = x - (ax + t * dx), ey = y - (ay + t * dy), d2 = ex * ex + ey * ey;
      if (d2 < need2 * 0.999999) return false;
      if (d2 <= need2 * 1.000001 && Math.hypot(ex, ey) < need) return false;
    }
    return true;
  };
  // dezelfde punt-in-polygoontoets als pointInPolygon, op platte getallen (de [xi, yi]-destructuring per rand was de grootste post)
  const nR = R.length, RX = new Float64Array(nR), RY = new Float64Array(nR);
  for (let i = 0; i < nR; i++) { RX[i] = R[i][0]; RY[i] = R[i][1]; }
  const inside = (x, y) => {
    let ins = false;
    for (let i = 0, j = nR - 1; i < nR; j = i++) {
      const yi = RY[i], yj = RY[j];
      if ((yi > y) !== (yj > y) && x < ((RX[j] - RX[i]) * (y - yi)) / (yj - yi) + RX[i]) ins = !ins;
    }
    return ins;
  };
  const free = (u, v) => {
    const x = f.ox + f.tx * u - f.nx * v, y = f.oy + f.ty * u - f.ny * v; // toWorld
    return inside(x, y) && clearOfRing(x, y) && !(blocked && blocked(x, y));
  };
  const colFree = (u, d) => {
    for (let v = WALL_T; v < d - 1e-6; v += HALL_STEP) if (!free(u, v + 0.01)) return false;
    return free(u, d);
  };
  let best = null;
  for (let d = WALL_T + minD; d <= WALL_T + maxD + 1e-6; d += HALL_STEP) {
    if (!colFree(0, d)) break;
    let u0 = 0, u1 = 0;
    while (u0 - HALL_STEP >= -maxW / 2 && colFree(u0 - HALL_STEP, d)) u0 -= HALL_STEP;
    while (u1 + HALL_STEP <= maxW / 2 && colFree(u1 + HALL_STEP, d)) u1 += HALL_STEP;
    // r6: the coarse 0.5 m step can lose up to 0.5 m of free width per side; a hall that is only just too narrow gets its edges grown by 10 cm first
    // r7: the same for a door close to a corner: the coarse step stops at -0.5 where -0.95 is still free, which then fails doorClear
    if ((u1 - u0 < minW && u1 - u0 > minW - 2 * HALL_STEP) || u0 > -doorClear || u1 < doorClear) {
      for (let k = 0; k < 5 && u0 - 0.1 >= -maxW / 2 && colFree(u0 - 0.1, d); k++) u0 -= 0.1;
      for (let k = 0; k < 5 && u1 + 0.1 <= maxW / 2 && colFree(u1 + 0.1, d); k++) u1 += 0.1;
    }
    if (u1 - u0 < minW - 1e-6 || u0 > -doorClear || u1 < doorClear) continue;
    const area = (u1 - u0) * (d - WALL_T);
    if (!best || area > best.area) best = { u0, u1, v0: WALL_T, v1: d, area };
  }
  if (!best) return null;
  // refine: grow every side in steps of 10 cm while the new edge stays free
  let { u0, u1, v1 } = best;
  const rowFree = (v, a, b) => { for (let u = a; u < b - 1e-6; u += HALL_STEP) if (!free(u, v)) return false; return free(b, v); };
  const FINE = 0.1;
  for (let k = 0; k < 5 && u0 - FINE >= -maxW / 2 && colFree(u0 - FINE, v1); k++) u0 -= FINE;
  for (let k = 0; k < 5 && u1 + FINE <= maxW / 2 && colFree(u1 + FINE, v1); k++) u1 += FINE;
  for (let k = 0; k < 5 && v1 + FINE <= WALL_T + maxD && rowFree(v1 + FINE, u0, u1); k++) v1 += FINE;
  const r2 = (x) => Math.round(x * 100) / 100;
  return { u0: r2(u0), u1: r2(u1), v0: best.v0, v1: r2(v1) };
}

// A door for a building whose facade builder drew none (churches, schools, halls whose facade comes from a model or a
// roller door): the middle of the best edge of the ring, in the same shape as b.entrance. The interior cuts the opening
// and hangs its own leaf there. `gable`: the shortest long-enough edge (a church), else the longest edge.
export function synthEntrance(b, gable = false, minLen = null) {
  const R0 = openRing(b.pts);
  if (R0.length < 3) return null;
  // a round or curved building (an apse, a mill) has a ring of 1 m edges: the second try is the ring with its curves straightened to chords
  for (const R of [R0, simplifyRing(R0, SIMPLIFY_TOL)]) {
    if (R.length < 3) continue;
    const sign = ringSign(R);
    let best = null;
    for (let i = 0; i < R.length; i++) {
      const e = edgeOf(R, i, sign);
      if (e.len < (minLen || (gable ? 4 : 3.5))) continue;
      if (!best || (gable ? e.len < best.len : e.len > best.len)) best = e;
    }
    if (best) return doorOnEdge(b, best, gable, minLen);
  }
  return null;
}

export const SIMPLIFY_TOL = 0.4;
// Douglas-Peucker on a closed ring (open form in, open form out): the ring is cut at vertex 0 and the vertex farthest from it, each half is simplified.
export function simplifyRing(R, tol) {
  const n = R.length;
  if (n < 5) return R;
  let far = 0, fd = -1;
  for (let i = 1; i < n; i++) { const d = Math.hypot(R[i][0] - R[0][0], R[i][1] - R[0][1]); if (d > fd) { fd = d; far = i; } }
  const half = (a, b) => {
    const pts = [];
    for (let i = a; i !== b; i = (i + 1) % n) pts.push(R[i]);
    pts.push(R[b]);
    const keep = new Array(pts.length).fill(false);
    keep[0] = keep[pts.length - 1] = true;
    const stack = [[0, pts.length - 1]];
    while (stack.length) {
      const [i0, i1] = stack.pop();
      const A = pts[i0], B = pts[i1], dx = B[0] - A[0], dy = B[1] - A[1], L = Math.hypot(dx, dy) || 1e-9;
      let m = -1, md = tol;
      for (let i = i0 + 1; i < i1; i++) { const d = Math.abs((pts[i][0] - A[0]) * dy - (pts[i][1] - A[1]) * dx) / L; if (d > md) { md = d; m = i; } }
      if (m >= 0) { keep[m] = true; stack.push([i0, m], [m, i1]); }
    }
    return pts.filter((_, i) => keep[i]);
  };
  const h1 = half(0, far), h2 = half(far, 0);
  return h1.concat(h2.slice(1, -1));
}

const ringSign = (R) => {
  let a2 = 0;
  for (let i = 0; i < R.length; i++) { const p = R[i], q = R[(i + 1) % R.length]; a2 += p[0] * q[1] - q[0] * p[1]; }
  return a2 >= 0 ? 1 : -1;
};
const edgeOf = (R, i, sign) => {
  const p = R[i], q = R[(i + 1) % R.length];
  const dx = q[0] - p[0], dy = q[1] - p[1], len = Math.hypot(dx, dy);
  return { ax: p[0], ay: p[1], tx: dx / len, ty: dy / len, nx: sign * dy / len, ny: -sign * dx / len, len };
};
function doorOnEdge(b, best, gable, minLen) {
  const depth = Math.max(2.4, (b.h || 1) * 3);
  const floors = gable || minLen ? 1 : Math.min(14, Math.max(1, Math.round(depth / 3)));
  return { ...best, c: best.len / 2, w: gable ? 1.6 : minLen ? 1.0 : 1.4, h: gable ? Math.min(3.0, depth - 0.5) : Math.min(minLen ? 2.1 : 2.3, depth / floors - 0.65), shop: false, floorH: depth / floors, floors, depth, look: null, archetype: gable ? 'church' : 'public', doorColor: 0x4a3322, frameColor: 0x3a2a1c, windows: [], synth: true };
}

// 28-11 (wish "alle kerken"): the door of a church on its gable: the SHORTEST edge that gives a hall of min.w x min.d (a church has its entrance in the west gable,
// with the nave running away from it). A church ring has jogs of 4 m (a porch, a transept end) where the hall behind the door was too small and 102 of 247
// churches stayed shut: those edges are skipped. Every edge of 3.5 m and more is tried with the door in the middle; an edge whose hall is much smaller than the
// best one (under half) is skipped too, so a church never gets a door in a niche. null when no edge gives a hall. Pure and deterministic from the ring alone.
export function synthEntranceBest(b, min, gable = true) {
  const R0 = openRing(b.pts);
  if (R0.length < 3) return null;
  const found = [];
  // the real edges first, then the chords of the straightened ring (a round apse has no long edge of its own)
  for (const R of [R0, simplifyRing(R0, SIMPLIFY_TOL)]) {
    if (R.length < 3) continue;
    const sign = ringSign(R);
    for (let i = 0; i < R.length; i++) {
      const e = edgeOf(R, i, sign);
      if (e.len < 3.5) continue;
      const en = doorOnEdge(b, e, gable, null);
      const h = findHall(b.pts, frameOf(en, en.c), { minW: min.w, minD: min.d, doorClear: 0.7 });
      if (h) found.push({ e, area: (h.u1 - h.u0) * (h.v1 - h.v0) });
    }
  }
  if (!found.length) return null;
  const top = Math.max(...found.map((f) => f.area));
  const pool = found.filter((f) => f.area >= top * 0.5);
  pool.sort((a, c) => a.e.len - c.e.len || c.area - a.area);
  return doorOnEdge(b, pool[0].e, gable, null);
}
