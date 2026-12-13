// findHall (interiorframe.js) met de snelle afstandstoets (#1534) geeft dezelfde hal als de oude toets met distToRing, en is sneller op een groot pand.
import assert from 'node:assert/strict';
import { findHall, frameOf, toWorld, openRing, WALL_T, INSET, HALL_STEP, MAX_HALL_W, MAX_HALL_D } from '../game/js/interiorframe.js';
import { pointInPolygon, distToRing } from '../game/js/shopbind.js';

// de oude findHall, met distToRing over alle randen
function findHallRef(ring, f, opts = {}) {
  const minW = opts.minW ?? 3, minD = opts.minD ?? 3, maxW = opts.maxW ?? MAX_HALL_W, maxD = opts.maxD ?? MAX_HALL_D;
  const doorClear = opts.doorClear ?? 0.9;
  const R = openRing(ring);
  if (R.length < 3) return null;
  const blocked = opts.blocked || null;
  const free = (u, v) => { const [x, y] = toWorld(f, u, v); return pointInPolygon(x, y, R) && distToRing(x, y, R) >= INSET - 1e-6 && !(blocked && blocked(x, y)); };
  const colFree = (u, d) => { for (let v = WALL_T; v < d - 1e-6; v += HALL_STEP) if (!free(u, v + 0.01)) return false; return free(u, d); };
  let best = null;
  for (let d = WALL_T + minD; d <= WALL_T + maxD + 1e-6; d += HALL_STEP) {
    if (!colFree(0, d)) break;
    let u0 = 0, u1 = 0;
    while (u0 - HALL_STEP >= -maxW / 2 && colFree(u0 - HALL_STEP, d)) u0 -= HALL_STEP;
    while (u1 + HALL_STEP <= maxW / 2 && colFree(u1 + HALL_STEP, d)) u1 += HALL_STEP;
    if ((u1 - u0 < minW && u1 - u0 > minW - 2 * HALL_STEP) || u0 > -doorClear || u1 < doorClear) {
      for (let k = 0; k < 5 && u0 - 0.1 >= -maxW / 2 && colFree(u0 - 0.1, d); k++) u0 -= 0.1;
      for (let k = 0; k < 5 && u1 + 0.1 <= maxW / 2 && colFree(u1 + 0.1, d); k++) u1 += 0.1;
    }
    if (u1 - u0 < minW - 1e-6 || u0 > -doorClear || u1 < doorClear) continue;
    const area = (u1 - u0) * (d - WALL_T);
    if (!best || area > best.area) best = { u0, u1, v0: WALL_T, v1: d, area };
  }
  if (!best) return null;
  let { u0, u1, v1 } = best;
  const rowFree = (v, a, b) => { for (let u = a; u < b - 1e-6; u += HALL_STEP) if (!free(u, v)) return false; return free(b, v); };
  const FINE = 0.1;
  for (let k = 0; k < 5 && u0 - FINE >= -maxW / 2 && colFree(u0 - FINE, v1); k++) u0 -= FINE;
  for (let k = 0; k < 5 && u1 + FINE <= maxW / 2 && colFree(u1 + FINE, v1); k++) u1 += FINE;
  for (let k = 0; k < 5 && v1 + FINE <= WALL_T + maxD && rowFree(v1 + FINE, u0, u1); k++) v1 += FINE;
  const r2 = (x) => Math.round(x * 100) / 100;
  return { u0: r2(u0), u1: r2(u1), v0: best.v0, v1: r2(v1) };
}

// een deterministische reeks
let seed = 12345;
const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };

// een ring met veel randen: een rechthoek met een gekartelde gevel (hoekpunten om de 1 m), met een uitsparing
function ringOf(w, d, jag, n) {
  const pts = [];
  for (let i = 0; i <= n; i++) pts.push([(i / n) * w, jag ? (i % 2) * 0.15 : 0]);
  pts.push([w, d]);
  for (let i = n; i >= 0; i--) pts.push([(i / n) * w, d - (jag ? (i % 3) * 0.1 : 0)]);
  if (rnd() < 0.5) { const k = Math.floor(pts.length / 2); pts.splice(k, 0, [w * 0.5, d * 0.5], [w * 0.6, d * 0.5]); }
  return pts;
}

let cases = 0, same = 0;
for (let t = 0; t < 60; t++) {
  const w = 5 + rnd() * 40, d = 5 + rnd() * 25, n = 4 + Math.floor(rnd() * 30);
  const ring = ringOf(w, d, rnd() < 0.5, n);
  const f = { ox: w * (0.2 + rnd() * 0.6), oy: 0, tx: 1, ty: 0, nx: 0, ny: -1 };
  for (const opts of [{}, { minW: 3.4, minD: 4.5, doorClear: 0.7 }, { minW: 2.6, minD: 3.2, doorClear: 0.7, blocked: (x, y) => Math.hypot(x - w / 2, y - d / 2) < 2 }]) {
    const a = findHall(ring, f, opts), b = findHallRef(ring, f, opts);
    cases++;
    assert.deepEqual(a, b, `hal wijkt af voor ring ${t}`);
    if (a) same++;
  }
}
assert.ok(same > 20, 'genoeg gevallen met een hal');

// groot pand: de snelle toets is merkbaar sneller
const big = ringOf(60, 40, true, 220);
const fb = { ox: 30, oy: 0, tx: 1, ty: 0, nx: 0, ny: -1 };
let t0 = performance.now(); for (let i = 0; i < 3; i++) findHallRef(big, fb, { minW: 3, minD: 3 }); const tRef = performance.now() - t0;
t0 = performance.now(); for (let i = 0; i < 3; i++) findHall(big, fb, { minW: 3, minD: 3 }); const tNew = performance.now() - t0;
assert.deepEqual(findHall(big, fb, { minW: 3, minD: 3 }), findHallRef(big, fb, { minW: 3, minD: 3 }));
console.log(`findhall_test ok: ${cases} gevallen (${same} met hal); groot pand ${tRef.toFixed(0)} ms -> ${tNew.toFixed(0)} ms`);
assert.ok(tNew < tRef, 'de snelle toets is niet trager');
