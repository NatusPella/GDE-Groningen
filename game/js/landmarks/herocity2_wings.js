// Copy of game/js/roofwings.js from branch v077-g-realisme (read with git show, not merged): the pure roof plan for L/T/U footprints, used by herocity2_kit.js.
// Once that branch is merged, import ../roofwings.js instead and delete this copy.
// Pitched roofs on footprints that are not one rectangle (#1504, docs/GEBOUWEN-REALISME.md): an L, a T, a U or a house with a wing.
// Until now such a footprint got a flat roof (rectangularFrame needs 85 % fill), while the 3D BAG measures a gable on 7-40 % of
// them. Here the footprint is cut into rectangles (a grid on the vertex coordinates along the main wall direction, the largest
// rectangles of inside cells first) and every wing large enough gets its own roof: the largest is the main wing (its ridge follows
// the measured ridge direction b.rd when the span allows), a wing on the main's long side turns its ridge into the main up to the
// main ridge (the valley follows from the two slopes), a wing on a gable end continues it. What no wing covers stays flat (the
// body's own cap). Pure: no THREE, no DOM; the renderer (models3d_buildings.js), the height chain (buildingheights.js pitchedFits),
// the audit and the test (scripts/roofwings_test.mjs) share it. Coordinates in the plan frame: u along the main wall direction,
// v across; world = (u*ux - v*uy, u*uy + v*ux).

const SNAP = 0.3;          // vertex coordinates closer than this share a grid line
const EDGE_TOL = 0.15;     // a cell corner this close to the outline counts as inside
const MAX_LINES = 12;      // more grid lines than this: too intricate, flat
const MAX_WINGS = 4;       // roof budget: main wing plus three
const MIN_SHORT = 3.5, MIN_AREA = 15; // a smaller wing stays flat (an aanbouw is flat in the Groninger street too)
const PLAN_OVERHANG = 0.2, PLAN_GABLE_OVERHANG = 0.12;

function pointInPoly(x, y, P) {
  let inside = false;
  for (let i = 0, j = P.length - 1; i < P.length; j = i++) {
    const [xi, yi] = P[i], [xj, yj] = P[j];
    if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}
function distToPoly(x, y, P) {
  let d = Infinity;
  for (let i = 0, j = P.length - 1; i < P.length; j = i++) {
    const ax = P[j][0], ay = P[j][1], bx = P[i][0], by = P[i][1];
    const dx = bx - ax, dy = by - ay, L2 = dx * dx + dy * dy;
    const t = L2 > 0 ? Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / L2)) : 0;
    d = Math.min(d, Math.hypot(ax + dx * t - x, ay + dy * t - y));
  }
  return d;
}
function segDist2(x, y, ax, ay, bx, by) {
  const dx = bx - ax, dy = by - ay, L2 = dx * dx + dy * dy;
  const t = L2 > 0 ? Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / L2)) : 0;
  const ex = ax + dx * t - x, ey = ay + dy * t - y;
  return ex * ex + ey * ey;
}
function nearOutline(x, y, P, tol) {
  const t2 = tol * tol;
  for (let i = 0, j = P.length - 1; i < P.length; j = i++) if (segDist2(x, y, P[j][0], P[j][1], P[i][0], P[i][1]) <= t2) return true;
  return false;
}
// signed: negative inside
export function outsideBy(x, y, P) { return pointInPoly(x, y, P) ? -distToPoly(x, y, P) : distToPoly(x, y, P); }
const outDist = (x, y, P) => (pointInPoly(x, y, P) ? 0 : distToPoly(x, y, P));
// where the vertical line u crosses the outline (sorted): a point (u, v) is inside when an odd number of them lie below v
function crossings(P, u) {
  const out = [];
  for (let i = 0, j = P.length - 1; i < P.length; j = i++) {
    const [xi, yi] = P[i], [xj, yj] = P[j];
    if ((xi > u) !== (xj > u)) out.push(yi + ((u - xi) * (yj - yi)) / (xj - xi));
  }
  return out.sort((a, b) => a - b);
}
const parity = (cr, v) => { let n = 0; while (n < cr.length && cr[n] < v) n++; return n % 2 === 1; };

function cluster(vals) {
  const s = [...vals].sort((a, b) => a - b), out = [];
  let g = [s[0]];
  for (let i = 1; i < s.length; i++) {
    if (s[i] - g[g.length - 1] <= SNAP) g.push(s[i]);
    else { out.push(g.reduce((a, b) => a + b, 0) / g.length); g = [s[i]]; }
  }
  out.push(g.reduce((a, b) => a + b, 0) / g.length);
  return out;
}

// The plan: null when no pitched roof fits (too intricate, no wing that carries a roof, the main span over maxSpan).
// ridgeDeg: the measured ridge direction (world degrees, b.rd). Result: { ux, uy, poly (uv), area, wings, cover, mainShort }.
// A wing: { a0, a1, c0, c1, alongU, ends: [visible at a0, visible at a1], main }, a along its ridge, c across.
export function roofPlan(pts, ridgeDeg = null, maxSpan = 16, { maxLines = MAX_LINES, maxWings = MAX_WINGS } = {}) { // (maxLines, maxWings: the hero buildings are bigger and more intricate than a house)
  if (!pts || pts.length < 4) return null;
  let P = pts;
  if (P.length > 3 && P[0][0] === P[P.length - 1][0] && P[0][1] === P[P.length - 1][1]) P = P.slice(0, -1);
  let area2 = 0, sx = 0, sy = 0;
  for (let i = 0, j = P.length - 1; i < P.length; j = i++) {
    area2 += P[j][0] * P[i][1] - P[i][0] * P[j][1];
    const dx = P[i][0] - P[j][0], dy = P[i][1] - P[j][1], L = Math.hypot(dx, dy), a4 = 4 * Math.atan2(dy, dx);
    sx += L * Math.cos(a4); sy += L * Math.sin(a4);
  }
  const area = Math.abs(area2) / 2;
  if (area < MIN_AREA) return null;
  const th = Math.atan2(sy, sx) / 4, ux = Math.cos(th), uy = Math.sin(th);
  // the outline without the vertices that lie on a straight wall (OSM draws many): fewer grid lines, the same shape within 10 cm
  let poly = P.map(([x, y]) => [x * ux + y * uy, -x * uy + y * ux]);
  for (let changed = true; changed && poly.length > 4;) {
    changed = false;
    for (let i = 0; i < poly.length && poly.length > 4; i++) {
      const a = poly[(i + poly.length - 1) % poly.length], b = poly[(i + 1) % poly.length];
      if (segDist2(poly[i][0], poly[i][1], a[0], a[1], b[0], b[1]) < 0.01) { poly.splice(i, 1); changed = true; i--; }
    }
  }
  const U = cluster(poly.map((p) => p[0])), V = cluster(poly.map((p) => p[1]));
  if (U.length > maxLines || V.length > maxLines || U.length < 2 || V.length < 2) return null;
  const nu = U.length, nv = V.length;
  // corner 2: inside, 1: within EDGE_TOL of the outline, 0: outside (one scan line per grid column)
  const corner = new Uint8Array(nu * nv);
  for (let i = 0; i < nu; i++) {
    const cr = crossings(poly, U[i]);
    for (let j = 0; j < nv; j++) corner[i * nv + j] = parity(cr, V[j]) ? 2 : nearOutline(U[i], V[j], poly, EDGE_TOL) ? 1 : 0;
  }
  const cu = nu - 1, cv = nv - 1, free = new Uint8Array(cu * cv);
  for (let i = 0; i < cu; i++) {
    const cr = crossings(poly, (U[i] + U[i + 1]) / 2);
    for (let j = 0; j < cv; j++) {
      free[i * cv + j] = corner[i * nv + j] && corner[(i + 1) * nv + j] && corner[i * nv + j + 1] && corner[(i + 1) * nv + j + 1]
        && parity(cr, (V[j] + V[j + 1]) / 2) ? 1 : 0;
    }
  }
  const rects = [];
  for (let k = 0; k < maxWings; k++) {
    let best = null;
    for (let i0 = 0; i0 < cu; i0++) for (let j0 = 0; j0 < cv; j0++) {
      if (!free[i0 * cv + j0]) continue;
      let jMax = cv;
      for (let i1 = i0; i1 < cu && free[i1 * cv + j0]; i1++) {
        let j1 = j0;
        while (j1 + 1 < jMax && free[i1 * cv + j1 + 1]) j1++;
        jMax = j1 + 1;
        const w = U[i1 + 1] - U[i0], h = V[jMax] - V[j0], a = w * h;
        if (Math.min(w, h) >= (k ? MIN_SHORT : 3) && a >= MIN_AREA && (!best || a > best.a)) best = { a, i0, i1, j0, j1: jMax - 1 };
      }
    }
    if (!best) break;
    for (let i = best.i0; i <= best.i1; i++) for (let j = best.j0; j <= best.j1; j++) free[i * cv + j] = 0;
    const c2 = (i, j) => corner[i * nv + j] === 2;
    const snug = c2(best.i0, best.j0) && c2(best.i1 + 1, best.j0) && c2(best.i0, best.j1 + 1) && c2(best.i1 + 1, best.j1 + 1);
    rects.push({ u0: U[best.i0], u1: U[best.i1 + 1], v0: V[best.j0], v1: V[best.j1 + 1], area: best.a, snug });
  }
  if (!rects.length) return null;
  // the grid lines are snapped (SNAP) and a corner may lie EDGE_TOL outside: pull every side that sticks out back onto the outline
  for (const r of rects) {
    for (let it = 0; it < 2 && !r.snug; it++) {
      const um = (r.u0 + r.u1) / 2, vm = (r.v0 + r.v1) / 2;
      const out = (pts) => { let d = 0; for (const [u, v] of pts) d = Math.max(d, outDist(u, v, poly)); return d; };
      r.u0 += out([[r.u0, r.v0], [r.u0, vm], [r.u0, r.v1]]);
      r.u1 -= out([[r.u1, r.v0], [r.u1, vm], [r.u1, r.v1]]);
      r.v0 += out([[r.u0, r.v0], [um, r.v0], [r.u1, r.v0]]);
      r.v1 -= out([[r.u0, r.v1], [um, r.v1], [r.u1, r.v1]]);
    }
    r.area = (r.u1 - r.u0) * (r.v1 - r.v0);
  }
  const m = rects[0], mw = m.u1 - m.u0, mh = m.v1 - m.v0;
  let mainU = mw >= mh;
  if (Number.isFinite(ridgeDeg)) {
    const d = (th * 180 / Math.PI - ridgeDeg) * Math.PI / 180;
    const wantU = Math.abs(Math.cos(d)) >= Math.abs(Math.sin(d));
    if ((wantU ? mh : mw) <= maxSpan) mainU = wantU;
  }
  if ((mainU ? mh : mw) > maxSpan) return null;
  // abut: this end meets a wing that continues the ridge (no overhang there, the gable 3 cm in: never in one plane with the other)
  const toWing = (r, alongU, ends, main) => (alongU
    ? { a0: r.u0, a1: r.u1, c0: r.v0, c1: r.v1, alongU, ends, main, abut: [false, false] }
    : { a0: r.v0, a1: r.v1, c0: r.u0, c1: r.u1, alongU, ends, main, abut: [false, false] });
  const wings = [toWing(m, mainU, [true, true], true)];
  const near = (a, b) => Math.abs(a - b) < 0.15;
  const overlap = (a0, a1, b0, b1) => Math.min(a1, b1) - Math.max(a0, b0) > 0.5;
  const within = (a0, a1, b0, b1) => a0 >= b0 - 0.05 && a1 <= b1 + 0.05;
  let covered = m.area;
  for (const r of rects.slice(1)) {
    const rw = r.u1 - r.u0, rh = r.v1 - r.v0;
    // where it touches the main wing: across v (a side along u) or across u (a side along v)
    const touchV = (near(r.v0, m.v1) || near(r.v1, m.v0)) && overlap(r.u0, r.u1, m.u0, m.u1);
    const touchU = (near(r.u0, m.u1) || near(r.u1, m.u0)) && overlap(r.v0, r.v1, m.v0, m.v1);
    let w;
    if (touchV && mainU && within(r.u0, r.u1, m.u0, m.u1)) {
      // on the main's long side: the ridge runs into the main, to its ridge (the inner end hides under the main roof)
      if (rw > maxSpan || rw > rh * 2.2) continue;
      const into = near(r.v0, m.v1) ? 0 : 1;
      const vMid = (m.v0 + m.v1) / 2;
      w = toWing({ ...r, v0: into === 0 ? vMid : r.v0, v1: into === 1 ? vMid : r.v1 }, false, into === 0 ? [false, true] : [true, false], false);
    } else if (touchU && !mainU && within(r.v0, r.v1, m.v0, m.v1)) {
      if (rh > maxSpan || rh > rw * 2.2) continue;
      const into = near(r.u0, m.u1) ? 0 : 1;
      const uMid = (m.u0 + m.u1) / 2;
      w = toWing({ ...r, u0: into === 0 ? uMid : r.u0, u1: into === 1 ? uMid : r.u1 }, true, into === 0 ? [false, true] : [true, false], false);
    } else if ((touchU && mainU) || (touchV && !mainU)) {
      // on a gable end: the same ridge direction, continued; the inner end only shows when the wing is wider than the main
      const span = mainU ? rh : rw;
      if (span > maxSpan) continue;
      const wider = span > (mainU ? mh : mw) + 0.05 || !(mainU ? within(r.v0, r.v1, m.v0, m.v1) : within(r.u0, r.u1, m.u0, m.u1));
      const atStart = mainU ? near(r.u1, m.u0) : near(r.v1, m.v0);
      w = toWing(r, mainU, atStart ? [true, wider] : [wider, true], false);
      // a hidden end reaches the main's gable exactly (no slit between the two)
      if (!wider) { if (atStart) w.a1 = wings[0].a0; else w.a0 = wings[0].a1; }
      w.abut[atStart ? 1 : 0] = true;
      wings[0].abut[atStart ? 0 : 1] = true;
    } else {
      const alongU = rw >= rh;
      if ((alongU ? rh : rw) > maxSpan) continue;
      w = toWing(r, alongU, [true, true], false);
    }
    wings.push(w);
    covered += r.area;
  }
  // two wings with the same ridge direction end to end (also two side wings): no overhang over each other, the gables apart
  for (let i = 0; i < wings.length; i++) for (let j = 0; j < wings.length; j++) {
    const p = wings[i], q = wings[j];
    if (i === j || p.alongU !== q.alongU || Math.abs(p.a1 - q.a0) > 0.35 || Math.min(p.c1, q.c1) - Math.max(p.c0, q.c0) <= 0) continue;
    p.abut[1] = true; q.abut[0] = true;
  }
  return { ux, uy, poly, area, wings, cover: Math.min(1, covered / area), mainShort: mainU ? mh : mw };
}

// The plan covers enough of the footprint for the height chain to call the roof pitched (buildingheights.js pitchedFits).
const PLAN_MIN_COVER = 0.6;
export const planCarries = (plan) => !!plan && plan.cover >= PLAN_MIN_COVER;

// The faces of one wing in the plan frame ([u, v, y]); kind 'roof' (the slopes and a hip end), 'wall' (a gable), 'fascia', 'under'.
// opts: { ov, ovG, hip, under (the soffit, the main wing), shell (closed: hidden ends and the base too, ov 0, for the test) }.
export function wingFaces(w, baseY, H, opts = {}) {
  const ov = opts.shell ? 0 : opts.ov ?? PLAN_OVERHANG, ovG = opts.shell ? 0 : opts.ovG ?? PLAN_GABLE_OVERHANG;
  const P = (a, c, y) => (w.alongU ? [a, c, y] : [c, a, y]);
  const half = (w.c1 - w.c0) / 2, cMid = (w.c0 + w.c1) / 2, slope = H / half, topY = baseY + H, yE = baseY - ov * slope;
  const abut = w.abut || [false, false];
  const free = [w.ends[0] && !abut[0], w.ends[1] && !abut[1]];
  const hipAt = [opts.hip && free[0], opts.hip && free[1]];
  const A0 = w.a0 - (free[0] ? (hipAt[0] ? ov : ovG) : 0), A1 = w.a1 + (free[1] ? (hipAt[1] ? ov : ovG) : 0);
  const halfO = half + ov;
  let r0 = hipAt[0] ? A0 + halfO : A0, r1 = hipAt[1] ? A1 - halfO : A1;
  if (r1 < r0) r0 = r1 = (hipAt[0] && hipAt[1]) ? (A0 + A1) / 2 : hipAt[0] ? A1 : A0;
  const faces = [];
  const th = 0.1;
  // directions in the plan frame: along the ridge (A) and across (C); out is the side a face shows (quadOut picks the winding)
  const dir = (a, c, y) => P(a, c, y);
  const slopeLen = Math.hypot(halfO, halfO * slope);
  for (const side of [-1, 1]) {
    const cE = side < 0 ? w.c0 - ov : w.c1 + ov;
    const E0 = P(A0, cE, yE), E1 = P(A1, cE, yE), T1 = P(r1, cMid, topY), T0 = P(r0, cMid, topY);
    faces.push({ kind: 'roof', side, p: [E0, E1, T1, T0], out: dir(0, side, 1 / Math.max(0.2, slope)), uv: [A0, slopeLen, A1, slopeLen, r1, 0, r0, 0] });
    if (opts.shell) continue;
    const d = (q) => [q[0], q[1], q[2] - th];
    faces.push({ kind: 'fascia', side, p: [d(E0), d(E1), E1, E0], out: dir(0, side, 0) });
    if (opts.under) faces.push({ kind: 'under', side, p: [d(E0), d(E1), d(T1), d(T0)], out: dir(0, -side, -1) });
  }
  for (const [k, a, A, r] of [[0, w.a0, A0, r0], [1, w.a1, A1, r1]]) {
    if (!w.ends[k] && !opts.shell) continue;
    if (hipAt[k]) {
      const L = P(A, w.c0 - ov, yE), R = P(A, w.c1 + ov, yE), T = P(r, cMid, topY);
      const sgn = k ? 1 : -1, endLen = Math.hypot(Math.abs(r - A), H + ov * slope);
      faces.push({ kind: 'roof', end: k, p: [L, R, T], out: dir(sgn, 0, 1), uv: [w.c0, endLen, w.c1, endLen, cMid, 0] });
    } else {
      const ae = opts.shell ? A : abut[k] ? a + (k ? -0.03 : 0.03) : a;
      const L = P(ae, w.c0, baseY), R = P(ae, w.c1, baseY), T = P(ae, cMid, topY);
      faces.push({ kind: w.ends[k] ? 'wall' : 'hidden', end: k, p: [L, R, T], out: dir(k ? 1 : -1, 0, 0) });
    }
  }
  if (opts.shell) faces.push({ kind: 'base', p: [P(A0, w.c0, baseY), P(A0, w.c1, baseY), P(A1, w.c1, baseY), P(A1, w.c0, baseY)] });
  return faces;
}

// Roof heights per wing: the main wing gets H (the measured ridge over the eaves), the others the same pitch, never higher.
export function wingHeights(plan, H) {
  const m = plan.wings[0], slope = H / ((m.c1 - m.c0) / 2);
  return plan.wings.map((w, i) => (i === 0 ? H : Math.min(H, ((w.c1 - w.c0) / 2) * slope)));
}

export const planToWorld = (plan, [u, v, y]) => [u * plan.ux - v * plan.uy, y, u * plan.uy + v * plan.ux];
