import { HC, G_PLAIN, G_METAL, G_GLASS, G_LIT, triangulate2 } from './herokit.js';
import { hash2 } from '../rng.js';

// Hero-landmarks stad 3 (docs/LANDMARKS-STAD-3.md): the kit for the large modern office buildings. Unlike the older hero models
// (a rectangle with wings), these follow the REAL outline of the building (BAG/OSM ring, in the model's local frame: x along the long
// axis of the footprint box, z across, metres, origin at the box centre): the body is the ring itself, extruded, cut into slices along
// x that each get their own height (stepped massing). Every body is a closed solid (HeroBuilder.ext); windows, frames, parapets and
// plant are closed boxes on top of the wall, so the shell stays closed and no side is open.
// Pure: no three.js; the builders are generators (they yield between facades) like the rest of landmarks/.

// --- the outline --------------------------------------------------------------------------------------------------------------

export const ringArea = (r) => { let s = 0; for (let i = 0; i < r.length; i++) { const a = r[i], b = r[(i + 1) % r.length]; s += a[0] * b[1] - b[0] * a[1]; } return s / 2; };
export const ccwRing = (r) => (ringArea(r) >= 0 ? r.slice() : r.slice().reverse());

// keep the part of the ring where nx*x + nz*z <= c (Sutherland-Hodgman against one half-plane); the ring stays counter-clockwise
export function clipRing(ring, nx, nz, c, clean = true) {
  const out = [];
  const d = (p) => nx * p[0] + nz * p[1] - c;
  for (let i = 0; i < ring.length; i++) {
    const p = ring[i], q = ring[(i + 1) % ring.length], dp = d(p), dq = d(q);
    if (dp <= 0) out.push(p);
    if ((dp < 0 && dq > 0) || (dp > 0 && dq < 0)) { const t = dp / (dp - dq); out.push([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]); }
  }
  // drop repeated points: they would give zero-length walls
  const res = [];
  for (const p of out) { const l = res[res.length - 1]; if (!l || Math.hypot(l[0] - p[0], l[1] - p[1]) > 1e-4) res.push(p); }
  if (res.length > 1 && Math.hypot(res[0][0] - res[res.length - 1][0], res[0][1] - res[res.length - 1][1]) < 1e-4) res.pop();
  // a cut along an edge of the ring leaves a spike (out and back along the cut line, no area): collinear points go
  for (let again = clean; again && res.length > 3;) {
    again = false;
    for (let i = 0; i < res.length && res.length > 3; i++) {
      const a = res[(i + res.length - 1) % res.length], b = res[i], c = res[(i + 1) % res.length];
      if (Math.abs((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])) < 1e-6) { res.splice(i, 1); i--; again = true; }
    }
  }
  return res;
}
// The slice x0 <= x <= x1 of the ring, as a LIST of simple rings (a concave outline can fall apart into several pieces inside a strip).
// Sutherland-Hodgman against the two half-planes leaves the pieces joined by bridges along the cut lines (edges out and back); those
// are cancelled here (opposite directed overlaps along a cut line), and the rest is relinked into loops.
export function sliceAxis(ring, axis, lo, hi) {
  const nx = axis === 0 ? 1 : 0, nz = axis === 0 ? 0 : 1, oa = 1 - axis; // oa: the other coordinate, along the cut line
  const clipped = clipRing(clipRing(ring, nx, nz, hi, false), -nx, -nz, -lo, false);
  if (clipped.length < 3) return [];
  const E = [];
  for (let i = 0; i < clipped.length; i++) E.push([clipped[i], clipped[(i + 1) % clipped.length]]);
  const lines = [lo, hi];
  const onLine = (e, c) => Math.abs(e[0][axis] - c) < 1e-6 && Math.abs(e[1][axis] - c) < 1e-6 && Math.abs(e[1][oa] - e[0][oa]) > 1e-9;
  const keep = E.filter((e) => !lines.some((c) => onLine(e, c)));
  const mk = (c, u, v) => { const p0 = [0, 0], p1 = [0, 0]; p0[axis] = c; p0[oa] = u; p1[axis] = c; p1[oa] = v; return [p0, p1]; };
  for (const c of lines) {
    const on = E.filter((e) => onLine(e, c));
    if (!on.length) continue;
    const zs = [...new Set(on.flatMap((e) => [e[0][oa], e[1][oa]]).map((v) => Math.round(v * 1e6) / 1e6))].sort((p, q) => p - q);
    for (let i = 0; i + 1 < zs.length; i++) {
      let net = 0;
      const a0 = zs[i], a1 = zs[i + 1], mid = (a0 + a1) / 2;
      for (const e of on) { const m0 = Math.min(e[0][oa], e[1][oa]), m1 = Math.max(e[0][oa], e[1][oa]); if (mid > m0 && mid < m1) net += e[1][oa] > e[0][oa] ? 1 : -1; }
      if (net > 0) keep.push(mk(c, a0, a1));
      else if (net < 0) keep.push(mk(c, a1, a0));
    }
  }
  // relink the directed edges into loops
  const key = (p) => `${Math.round(p[0] * 1e4)},${Math.round(p[1] * 1e4)}`;
  const from = new Map();
  for (const e of keep) { const k = key(e[0]); if (!from.has(k)) from.set(k, []); from.get(k).push(e); }
  const used = new Set(), out = [];
  for (const e0 of keep) {
    if (used.has(e0)) continue;
    const loop = [e0[0]];
    let e = e0;
    for (let guard = 0; guard < keep.length + 2; guard++) {
      used.add(e);
      const nx2 = (from.get(key(e[1])) || []).find((q) => !used.has(q));
      if (!nx2) break;
      loop.push(nx2[0]);
      e = nx2;
    }
    // drop collinear points and repeats
    let r = loop.filter((p, i) => i === 0 || Math.hypot(p[0] - loop[i - 1][0], p[1] - loop[i - 1][1]) > 1e-4);
    for (let again = true; again && r.length > 3;) {
      again = false;
      for (let i = 0; i < r.length && r.length > 3; i++) {
        const A = r[(i + r.length - 1) % r.length], Bp = r[i], Cc = r[(i + 1) % r.length];
        if (Math.abs((Bp[0] - A[0]) * (Cc[1] - A[1]) - (Bp[1] - A[1]) * (Cc[0] - A[0])) < 1e-6) { r.splice(i, 1); i--; again = true; }
      }
    }
    if (r.length >= 3 && ringArea(r) > 0.05) out.push(r);
  }
  return out;
}
export const sliceX = (ring, x0, x1) => sliceAxis(ring, 0, x0, x1).filter((r) => ringArea(r) > 3);
// the part of the ring inside the box x0..x1, z0..z1 (a list of rings)
export function sliceBox(ring, x0, x1, z0, z1) {
  const out = [];
  for (const r of sliceAxis(ring, 0, x0, x1)) for (const q of sliceAxis(r, 1, z0, z1)) out.push(q);
  return out;
}

// miter offset of a counter-clockwise ring by d metres (positive grows); the miter is capped so a sharp corner cannot spike
export function growRing(ring, d) {
  const n = ring.length, out = [];
  for (let i = 0; i < n; i++) {
    const a = ring[(i + n - 1) % n], b = ring[i], c = ring[(i + 1) % n];
    const e1 = [b[0] - a[0], b[1] - a[1]], e2 = [c[0] - b[0], c[1] - b[1]];
    const l1 = Math.hypot(...e1) || 1, l2 = Math.hypot(...e2) || 1;
    const n1 = [e1[1] / l1, -e1[0] / l1], n2 = [e2[1] / l2, -e2[0] / l2];
    let bx = n1[0] + n2[0], bz = n1[1] + n2[1];
    const k = 1 + n1[0] * n2[0] + n1[1] * n2[1];
    if (k < 0.3) { bx = n2[0] * 2; bz = n2[1] * 2; out.push([b[0] + bx * d * 0.5, b[1] + bz * d * 0.5]); continue; }
    out.push([b[0] + (bx / k) * d, b[1] + (bz / k) * d]);
  }
  return out;
}

// the ring set back by d, or null when that is no longer a simple ring (a thin slice: the inset folds over itself)
export function safeInset(ring, d) {
  const g = growRing(ring, -d), a0 = Math.abs(ringArea(ring)), a1 = ringArea(g);
  if (a1 < 0.35 * a0 || a1 <= 0.3) return null;
  const t = triangulate2(g.map((p) => [p[1], p[0]]));
  return t.tris.length === g.length - 2 ? g : null;
}

export function pointInRing(x, z, ring) {
  let c = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const a = ring[i], b = ring[j];
    if ((a[1] > z) !== (b[1] > z) && x < ((b[0] - a[0]) * (z - a[1])) / (b[1] - a[1]) + a[0]) c = !c;
  }
  return c;
}

// The wall frames of a counter-clockwise ring: u runs along the wall (from the end of the edge back to its start), v up, n outward.
export function edgeFrames(ring, y = 0, minLen = 0.8) {
  const out = [];
  for (let i = 0; i < ring.length; i++) {
    const a = ring[i], b = ring[(i + 1) % ring.length];
    const dx = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dx, dz);
    if (L < minLen) continue;
    out.push({ F: { o: [b[0], y, b[1]], u: [-dx / L, 0, -dz / L], v: [0, 1, 0], n: [dz / L, 0, -dx / L], len: L }, a, b, L, i });
  }
  return out;
}

// the ring as an extruded prism from y0 to y1 (closed solid)
export function prism(B, ring, y0, y1, color, g = G_PLAIN, vary = 0.04) {
  if (y1 - y0 < 1e-3 || ring.length < 3) return;
  const F = { o: [0, y0, 0], u: [0, 0, 1], v: [1, 0, 0], n: [0, 1, 0] };
  B.ext(ring.map((p) => [p[1], p[0]]), F, 0, y1 - y0, color, g, vary);
}

// --- the massing: slices along x with their own height ------------------------------------------------------------------------

// cuts: x positions where the height changes (ascending, inside the ring's x range); heights: one more than cuts. Returns the slices
// [{ ring, x0, x1, h, hl, hr }]: hl/hr the heights of the neighbours (0 at the end of the building).
export function slabs(ring0, cuts, heights) {
  const ring = ccwRing(ring0);
  const xs = ring.map((p) => p[0]), X0 = Math.min(...xs) - 1, X1 = Math.max(...xs) + 1;
  const edges = [X0, ...cuts, X1], out = [], byIdx = [];
  for (let i = 0; i < heights.length; i++) {
    byIdx[i] = sliceX(ring, edges[i], edges[i + 1]);
    for (const r of byIdx[i]) out.push({ ring: r, x0: edges[i], x1: edges[i + 1], h: heights[i], hl: i > 0 ? heights[i - 1] : 0, hr: i < heights.length - 1 ? heights[i + 1] : 0, nl: byIdx[i - 1] || null, nr: null, idx: i });
  }
  for (const s of out) { s.nr = byIdx[s.idx + 1] && byIdx[s.idx + 1].length ? byIdx[s.idx + 1] : null; if (s.nl && !s.nl.length) s.nl = null; }
  return out;
}

// the exposed part of a slice's wall, per edge: [{ F, L, lo, hi }]; an edge on a cut is exposed only above the neighbour's roof where the
// neighbour stands against it (and not at all where it is as tall), and from the ground where no neighbour touches that stretch
export function exposedWalls(s, y0 = 0) {
  const out = [];
  const push = (F, L, lo, a, b) => { if (L >= 0.8 && lo < s.h - 0.5) out.push({ F, L, lo, hi: s.h, a, b }); };
  for (const e of edgeFrames(s.ring, 0, 0.8)) {
    const onL = Math.abs(e.a[0] - s.x0) < 1e-3 && Math.abs(e.b[0] - s.x0) < 1e-3;
    const onR = Math.abs(e.a[0] - s.x1) < 1e-3 && Math.abs(e.b[0] - s.x1) < 1e-3;
    const nb = onL ? s.nl : onR ? s.nr : null, hn = onL ? s.hl : s.hr;
    if (!nb) { push(e.F, e.L, y0, e.a, e.b); continue; }
    // runs along the edge (a to b) where the neighbour is there; u of the frame runs from b back to a, so t = L - u
    const N = Math.max(2, Math.ceil(e.L / 0.5)), dir = [(e.b[0] - e.a[0]) / e.L, (e.b[1] - e.a[1]) / e.L], side = onL ? -0.05 : 0.05;
    let start = 0, cur = null;
    const near = (k) => { const t = ((k + 0.5) / N) * e.L; return nb.some((q) => pointInRing(e.a[0] + dir[0] * t + side, e.a[1] + dir[1] * t, q)); };
    const flush = (k0, k1, shared) => {
      const t0 = (k0 / N) * e.L, t1 = (k1 / N) * e.L, u0 = e.L - t1;
      const F = { ...e.F, o: [e.F.o[0] + e.F.u[0] * u0, e.F.o[1], e.F.o[2] + e.F.u[2] * u0], len: t1 - t0 };
      push(F, t1 - t0, shared ? Math.max(y0, hn) : y0, e.a, e.b);
    };
    for (let k = 0; k < N; k++) { const sh = near(k); if (cur === null) { cur = sh; start = k; } else if (sh !== cur) { flush(start, k, cur); cur = sh; start = k; } }
    if (cur !== null) flush(start, N, cur);
  }
  return out;
}

// --- volumes from measured heights (stad3volumes.js) --------------------------------------------------------------------------

// a slice must have some width: area / (half the perimeter) >= 0.25 m (thinner is a sliver of the cutting, no volume)
const sliverOk = (q) => { let per = 0; for (let i = 0; i < q.length; i++) { const a = q[i], b = q[(i + 1) % q.length]; per += Math.hypot(b[0] - a[0], b[1] - a[1]); } return Math.abs(ringArea(q)) >= 0.08 && (2 * Math.abs(ringArea(q))) / per >= 0.08; };
// The volumes of a building: per roof level its rectangles (local frame) cut to the real outline. Returns slices { ring, h, bb } with
// bb = [x0, z0, x1, z1]; no slice overlaps another inside the outline.
export function volumeSlices(ring0, levels) {
  const ring = ccwRing(ring0), out = [];
  for (const lv of levels) for (const [x0, x1, z0, z1] of (lv.open ? [] : lv.rects)) {
    for (const q of sliceBox(ring, x0, x1, z0, z1)) {
      if (!sliverOk(q)) continue;
      const xs = q.map((p) => p[0]), zs = q.map((p) => p[1]);
      out.push({ ring: q, h: lv.h, x0: x0, x1: x1, bb: [Math.min(...xs), Math.min(...zs), Math.max(...xs), Math.max(...zs)] });
    }
  }
  return out;
}
// The exposed walls of volume `s` among `all`: along each edge, runs where the neighbour on the outside is lower than s (or absent),
// from the neighbour's roof (or the ground) up to s.h: [{ F, L, lo, hi, s }]
export function exposedWallsAny(s, all) {
  const out = [];
  for (const e of edgeFrames(s.ring, 0, 0.8)) {
    const N = Math.max(1, Math.ceil(e.L / 0.5)), dir = [(e.b[0] - e.a[0]) / e.L, (e.b[1] - e.a[1]) / e.L], nrm = [e.F.n[0], e.F.n[2]];
    const loAt = (k) => {
      const t = ((k + 0.5) / N) * e.L, px = e.a[0] + dir[0] * t + nrm[0] * 0.25, pz = e.a[1] + dir[1] * t + nrm[1] * 0.25;
      let hn = 0;
      for (const o of all) {
        if (o === s || o.bb[0] > px || o.bb[2] < px || o.bb[1] > pz || o.bb[3] < pz) continue;
        if (o.h > hn && pointInRing(px, pz, o.ring)) hn = o.h;
      }
      return hn >= s.h - 0.2 ? -1 : Math.round(hn * 4) / 4;
    };
    let start = 0, cur = loAt(0);
    for (let k = 1; k <= N; k++) {
      const v = k < N ? loAt(k) : NaN;
      if (v === cur && k < N) continue;
      if (cur >= 0) {
        const t0 = (start / N) * e.L, t1 = (k / N) * e.L, u0 = e.L - t1;
        if (t1 - t0 >= 0.8) out.push({ F: { ...e.F, o: [e.F.o[0] + e.F.u[0] * u0, e.F.o[1], e.F.o[2] + e.F.u[2] * u0], len: t1 - t0 }, L: t1 - t0, lo: cur, hi: s.h, a: e.a, b: e.b, s });
      }
      start = k; cur = v;
    }
  }
  return out;
}
// far silhouette of a volume set: per roof level the box round its rectangles (mast on top of the highest)
export function* farLevels(B, levels, top, color = HC.stone) {
  for (const lv of levels) {
    const x0 = Math.min(...lv.rects.map((r) => r[0])), x1 = Math.max(...lv.rects.map((r) => r[1])), z0 = Math.min(...lv.rects.map((r) => r[2])), z1 = Math.max(...lv.rects.map((r) => r[3]));
    B.blk((x0 + x1) / 2, 0, (z0 + z1) / 2, x1 - x0, lv.h === levels[levels.length - 1].h ? top : lv.h, z1 - z0, 0, color, G_PLAIN);
  }
  yield;
}

// --- facade parts -------------------------------------------------------------------------------------------------------------

const litOr = (a, y, F) => (hash2(a * 0.71 + y * 1.37, F.o[0] * 0.53 + F.o[2] * 0.29 - y * 0.29) < 0.36 ? G_LIT : G_GLASS);

// Punched windows (square holes in a solid wall): per floor a row of windows, each a glass pane proud of the wall in a frame
// (hero: sill, head and mullion; mass: one pane per window). o: { fh floor height, pitch, w, h, sill, frame, glass, margin, first }.
// maxWins limits the count (the pitch grows when the wall is large: the triangle budget). Returns the number of windows.
export function punched(B, F, L, lo, hi, o) {
  const { fh = 3.6, w = 1.5, h = 1.9, sill = 0.9, frame = HC.steel, glass = HC.glass, margin = 1.5, first = lo + 1.2, topMargin = 1.2 } = o;
  const pitch = o.pitch || 3.0;
  const cols = Math.floor((L - 2 * margin) / pitch);
  if (cols < 1) return 0;
  const span = (L - 2 * margin) / cols;
  let n = 0;
  for (let y = first; y + h <= hi - topMargin; y += fh) {
    for (let c = 0; c < cols; c++) {
      const a = margin + span * (c + 0.5) - w / 2, b = y + sill - 0.9;
      B.fbox(F, a, a + w, b, b + h, 0, 0.1, glass, litOr(a, b, F));
      if (B.hero) {
        B.fbox(F, a - 0.1, a + w + 0.1, b - 0.12, b, 0, 0.22, frame, G_METAL);
        B.fbox(F, a - 0.1, a + w + 0.1, b + h, b + h + 0.1, 0, 0.18, frame, G_METAL);
        B.fbox(F, a + w / 2 - 0.035, a + w / 2 + 0.035, b, b + h, 0.1, 0.16, frame, G_METAL);
      }
      n++;
    }
  }
  return n;
}
// punched() in steps of six floors, yielding between them (a wall of a hundred metres is the heaviest step of a model)
export function* punchedSteps(B, F, L, lo, hi, o) {
  const fh = o.fh || 3.6, h = o.h || 1.9, tm = o.topMargin ?? 1.2;
  let y = o.first ?? lo + 1.2;
  while (y + h <= hi - tm + 1e-6) {
    punched(B, F, L, lo, Math.min(hi, y + 5 * fh + h + tm + 0.001), { ...o, first: y });
    y += 6 * fh;
    yield;
  }
}
// how many punched windows a wall list gets with a given pitch (to fit the pitch to a budget before building)
export function countPunched(walls, o) {
  const { fh = 3.6, h = 1.9, margin = 1.5, first = null, topMargin = 1.2 } = o;
  const pitch = o.pitch || 3.0;
  let n = 0;
  for (const w of walls) {
    const cols = Math.floor((w.L - 2 * margin) / pitch);
    if (cols < 1) continue;
    for (let y = first ?? w.lo + 1.2; y + h <= w.hi - topMargin; y += fh) n += cols;
  }
  return n;
}
// the smallest pitch >= o.pitch for which the walls hold at most maxWins windows
export function fitPitch(walls, o, maxWins) {
  let pitch = o.pitch || 3.0;
  for (let i = 0; i < 40 && countPunched(walls, { ...o, pitch }) > maxWins; i++) pitch *= 1.06;
  return pitch;
}

// A glazed ribbon wall: the wall behind is glass-coloured already (the body), this adds the mullions (hero: every pitch) and, per
// floor, lit/unlit panes proud of the glass, so the night view has windows that burn.
export function ribbon(B, F, L, lo, hi, o) {
  const { fh = 3.6, pitch = 1.8, mullion = HC.steel, glass = HC.glassLight, margin = 0.4, panes = true } = o;
  let n = 0;
  const cols = Math.max(1, Math.floor((L - 2 * margin) / pitch)), span = (L - 2 * margin) / cols;
  if (B.hero) for (let c = 0; c <= cols; c++) { const a = margin + span * c; B.fbox(F, Math.max(0.05, a - 0.04), Math.min(L - 0.05, a + 0.04), lo, hi, 0, 0.14, mullion, G_METAL); }
  for (let y = lo + 0.1; y + fh <= hi + 0.01; y += fh) {
    if (B.hero) B.fbox(F, 0.05, L - 0.05, y + fh * 0.62, y + fh * 0.62 + 0.07, 0, 0.12, mullion, G_METAL);
    if (panes) for (let c = 0; c < cols; c++) {
      const a = margin + span * c + 0.08;
      if (!B.hero && c % 2) continue;
      B.fbox(F, a, a + span - 0.16, y + 0.55, y + fh * 0.58, 0.02, 0.07, glass, litOr(a, y, F));
      n++;
    }
  }
  return n;
}

// parapet round the roof edge of the exposed walls at height y (a thin wall, inside the wall plane, plus a coping slab)
export function parapet(B, walls, y, { h = 0.7, color = HC.stone, coping = HC.whiteStone, over = 0.05 } = {}) {
  for (const w of walls) {
    if (w.hi !== y) continue;
    const e = w.L > 1.4 ? 0.3 : 0; // the corners stay open: two walls meeting would overlap there
    B.fbox(w.F, e, w.L - e, y, y + h, -0.3, 0, color, G_PLAIN, 0.04);
    if (B.hero) B.fbox(w.F, e - over, w.L - e + over, y + h, y + h + 0.09, -0.36, 0.08, coping, G_PLAIN);
  }
}

// plant on a roof: closed boxes at deterministic spots of the slice (inside the ring, away from the edge), tops at most `maxTop`
export function plant(B, ring, y, { count = 4, seed = 1, maxH = 3.2, color = HC.charcoal, inset = 4 } = {}) {
  const xs = ring.map((p) => p[0]), zs = ring.map((p) => p[1]);
  const x0 = Math.min(...xs), x1 = Math.max(...xs), z0 = Math.min(...zs), z1 = Math.max(...zs);
  let placed = 0;
  const ins = growRing(ring, -inset), boxes = [];
  for (let k = 0; k < 40 && placed < count; k++) {
    const x = x0 + hash2(k * 3.1 + seed, seed * 1.7) * (x1 - x0), z = z0 + hash2(k * 5.3 + 2, seed * 9.1) * (z1 - z0);
    const w = 2.2 + hash2(k + seed, 3) * 4, d = 2 + hash2(k, seed + 7) * 3, hh = 1.4 + hash2(k + 5, seed) * (maxH - 1.4);
    let ok = true;
    for (const [dx, dz] of [[-w / 2, -d / 2], [w / 2, -d / 2], [w / 2, d / 2], [-w / 2, d / 2]]) if (!pointInRing(x + dx, z + dz, ins)) { ok = false; break; }
    if (!ok) continue;
    if (boxes.some((q) => Math.abs(q[0] - x) < (q[2] + w) / 2 + 0.4 && Math.abs(q[1] - z) < (q[3] + d) / 2 + 0.4)) continue; // no two boxes overlap
    boxes.push([x, z, w, d]);
    B.blk(x, y, z, w, hh, d, 0, k % 2 ? color : HC.steel, G_METAL, 0.05);
    if (B.hero && hh > 2) B.frus(x + w * 0.25, y + hh, z, 0.35, 0.35, 0.9, B.sides(8), HC.steel, G_METAL);
    placed++;
  }
  return placed;
}

// a mast: a slim cylinder with a cross bar at the top (G_METAL)
export function mast(B, x, y, z, h, r = 0.18) {
  B.frus(x, y, z, r, r * 0.7, h, B.sides(8), HC.steel, G_METAL);
  if (B.hero) B.blk(x, y + h * 0.78, z, 2.4, 0.12, 0.12, 0, HC.steel, G_METAL);
}

// An entrance canopy on a wall frame at position a (centre): a flat slab on two slim columns, a glass door zone behind and a plain
// sign board (the invented name; a board, no lettering, no logo)
export function entrance(B, F, a, { w = 9, h = 4.2, d = 2.2, sign = null, signW = 7 } = {}) {
  B.fbox(F, a - w / 2, a + w / 2, 0.15, h - 0.8, 0, 0.16, HC.glass, G_GLASS); // door zone
  if (B.hero) for (let i = 0; i <= 4; i++) { const x = a - w / 2 + (i * w) / 4; B.fbox(F, x - 0.05, x + 0.05, 0.15, h - 0.8, 0.1, 0.22, HC.steel, G_METAL); }
  B.fbox(F, a - w / 2 - 0.6, a + w / 2 + 0.6, h, h + 0.22, 0, d, HC.charcoal, G_METAL, 0.02);
  for (const s of [-1, 1]) B.fbox(F, a + s * (w / 2 - 0.2) - 0.1, a + s * (w / 2 - 0.2) + 0.1, 0, h, d - 0.4, d - 0.2, HC.steel, G_METAL);
  if (sign) B.fbox(F, a - signW / 2, a + signW / 2, h + 0.4, h + 1.5, 0, 0.18, sign, G_PLAIN);
  B.fbox(F, a - w / 2 - 1, a + w / 2 + 1, 0, 0.15, 0, d + 0.4, HC.stone, G_PLAIN, 0.03); // the step
}

// ground-floor glazing: a band of glass with mullions along an exposed wall from 0.5 m to hh
export function groundGlass(B, F, L, hh, { margin = 1.0, pitch = 2.4, color = HC.glass } = {}) {
  if (L < 2 * margin + 1) return;
  B.fbox(F, margin, L - margin, 0.45, hh, 0, 0.12, color, G_GLASS);
  if (B.hero) {
    const cols = Math.max(1, Math.round((L - 2 * margin) / pitch));
    for (let c = 0; c <= cols; c++) { const a = margin + ((L - 2 * margin) * c) / cols; B.fbox(F, a - 0.05, a + 0.05, 0.45, hh, 0.1, 0.2, HC.steel, G_METAL); }
    B.fbox(F, margin, L - margin, hh - 0.1, hh + 0.05, 0.1, 0.2, HC.steel, G_METAL);
  }
}

// the far silhouette: the slices as plain blocks on their boxes (a few dozen triangles)
export function* farSlabs(B, ring, cuts, heights, color = HC.stone) {
  const z0 = Math.min(...ring.map((p) => p[1])), z1 = Math.max(...ring.map((p) => p[1]));
  for (const s of slabs(ring, cuts, heights)) {
    const xs = s.ring.map((p) => p[0]), zs = s.ring.map((p) => p[1]);
    const a = Math.min(...xs), b = Math.max(...xs), c = Math.min(...zs), d = Math.max(...zs);
    void z0; void z1;
    B.blk((a + b) / 2, 0, (c + d) / 2, b - a, s.h, d - c, 0, color, G_PLAIN);
  }
  yield;
}

// triangle-free helpers for tests: the real footprint polygon union of a model's slices
export const modelRing = (spec) => spec.ring;
