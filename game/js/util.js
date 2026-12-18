import { waterClearance } from './waterindex.js';
import { waterPolyAt, BRIDGE_DRY } from './waterlevels.js';
import { pointInPolygon } from './polygon.js';
// Uploads only the first `count` instances of an instanced attribute: a
// pool sized for thousands would otherwise send its whole array each time.
export function markInstancesDirty(attr, count) {
  attr.clearUpdateRanges();
  if (count > 0) attr.addUpdateRange(0, count * attr.itemSize);
  attr.needsUpdate = count > 0;
}
export const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
export const lerp = (a, b, t) => a + (b - a) * t;
// A per-frame damping factor tuned at 60 fps (v *= k each frame) as a factor for dt seconds, so the decay is the
// same at 30, 60 or 144 fps (#1285). Without a usable dt it falls back to one 60 fps frame.
export const frameDecay = (k, dt) => Math.pow(k, Number.isFinite(dt) && dt > 0 ? dt * 60 : 1);
export const dist = (x1, y1, x2, y2) => Math.hypot(x2 - x1, y2 - y1);
export const dist2 = (x1, y1, x2, y2) => { const dx = x2 - x1, dy = y2 - y1; return dx * dx + dy * dy; };

export function angleLerp(a, b, t) {
  return a + normalizeAngle(b - a) * t;
}

export function normalizeAngle(a) {
  a = a % (Math.PI * 2);
  if (a > Math.PI) a -= Math.PI * 2;
  if (a < -Math.PI) a += Math.PI * 2;
  return a;
}

const ROAD_BOX = new WeakMap();
function roadBox(P) {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (let i = 0; i < P.length; i++) { const q = P[i]; if (q[0] < x0) x0 = q[0]; if (q[0] > x1) x1 = q[0]; if (q[1] < y0) y0 = q[1]; if (q[1] > y1) y1 = q[1]; }
  return { P, n: P.length, x0, y0, x1, y1 };
}

// Closest point on segment [a,b] to point p. Returns {x,y,t,dist2}.
// Nearest point on the centre line of any road of the list that passes ok(road): the one plain
// scan under tileplace.nearestOnRoads and the tile generator's nearestRoad (#102). -> { road, i (segment),
// t, x, y, d2, d, dx, dy (the segment's direction), ux, uy (unit) } or null.
export function nearestOnRoadList(roads, x, y, ok = null) {
  // #1184: inline, zonder object per segment (closestPointOnSegment gaf er een per segment, de plek waar de
  // tegelbouw het meeste afval maakte); dezelfde rekenvolgorde, dus bitgelijke uitkomsten en dezelfde gelijkspel-regel (strikt kleiner wint).
  let bd2 = Infinity, bRoad = null, bi = 0, bt = 0, bx = 0, by = 0, bdx = 0, bdy = 0;
  for (const road of roads) {
    if (ok && !ok(road)) continue;
    const P = road.pts;
    // perf-budget (29-11): a road whose box is not closer than the best so far cannot win (ties keep the first, as before); the box is cached per road
    if (bRoad !== null) {
      let bb = ROAD_BOX.get(road);
      if (!bb || bb.P !== P || bb.n !== P.length) { bb = roadBox(P); ROAD_BOX.set(road, bb); }
      const gx = x < bb.x0 ? bb.x0 - x : x > bb.x1 ? x - bb.x1 : 0, gy = y < bb.y0 ? bb.y0 - y : y > bb.y1 ? y - bb.y1 : 0;
      if (gx * gx + gy * gy >= bd2) continue;
    }
    let a = P[0];
    for (let i = 0; i < P.length - 1; i++) {
      const b = P[i + 1], ax = a[0], ay = a[1];
      const abx = b[0] - ax, aby = b[1] - ay, len2 = abx * abx + aby * aby;
      let t = len2 > 1e-9 ? ((x - ax) * abx + (y - ay) * aby) / len2 : 0;
      t = t <= 0 ? 0 : t >= 1 ? 1 : t; // (gelijk aan clamp, ook voor -0 en NaN)
      const cx = ax + abx * t, cy = ay + aby * t;
      const ex = x - cx, ey = y - cy, d2 = ex * ex + ey * ey;
      if (bRoad === null || d2 < bd2) { bd2 = d2; bRoad = road; bi = i; bt = t; bx = cx; by = cy; bdx = abx; bdy = aby; }
      a = b;
    }
  }
  if (bRoad === null) return null;
  const L = Math.hypot(bdx, bdy) || 1e-9;
  return { road: bRoad, i: bi, t: bt, x: bx, y: by, d2: bd2, dx: bdx, dy: bdy, d: Math.sqrt(bd2), ux: bdx / L, uy: bdy / L };
}

export function closestPointOnSegment(px, py, ax, ay, bx, by, out = null) {
  const abx = bx - ax, aby = by - ay;
  const len2 = abx * abx + aby * aby;
  let t = len2 > 1e-9 ? ((px - ax) * abx + (py - ay) * aby) / len2 : 0;
  t = t <= 0 ? 0 : t >= 1 ? 1 : t; // clamp(t, 0, 1) zonder twee Math-aanroepen (hete lus, #1184)
  const cx = ax + abx * t, cy = ay + aby * t;
  // out: hergebruik een bestaand object (de verkeers-AI, #652); anders zoals voorheen
  if (out) { out.x = cx; out.y = cy; out.t = t; out.dist2 = dist2(px, py, cx, cy); return out; }
  return { x: cx, y: cy, t, dist2: dist2(px, py, cx, cy) };
}

// Distance from (px, py) to the segment (ax, ay)-(bx, by).
export function segDist(px, py, ax, ay, bx, by) {
  const dx = bx - ax, dy = by - ay, L2 = dx * dx + dy * dy;
  const t = L2 ? Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / L2)) : 0;
  return Math.hypot(px - ax - dx * t, py - ay - dy * t);
}

// Ray-casting point-in-polygon. poly: [[x,y],...] (closed or open, ok either way).
export { pointInPolygon };

// On-foot water test shared by player/companion/peds: the water rule (waterlevels.js waterPolyAt)
// with its height and bridge vetoes. The polygon test runs first because map.isOnBridge scans
// nearby roads and is only needed to veto a hit.
// z (absolute height, optional): below the canal in an aqueduct is dry.

export function isInWater(map, x, y, z = 0) {
  return !!waterPolyAt(map, x, y, z, BRIDGE_DRY);
}

// Canal surface: real Groningen canals lie 2-2.5 m below the quays, which
// leaves a seated boater's head clear of the ~0.5 m bridge decks.
export const WATER_Y = -2.3;

// Raw water-polygon test without the bridge veto: a swimmer under a bridge
// is still in the water. Inside one of the map's own water polygons.
export function inMapWater(map, x, y) {
  return !!waterPolyAt(map, x, y);
}

// Hull probes (bow, stern, both beams, the quarters, the centre) in boat-local
// metres; a probe counts as dry when it has less than BOAT_EDGE_CLEAR of free
// water around it (quay walls, banks, moored houseboats).
export const BOAT_EDGE_CLEAR = 1.0;
function hullProbes(v) {
  const h = (v.model.len || 4) * 0.5, bw = (v.model.wid || 1.6) * 0.5;
  return [[0, 0], [h, 0], [-h, 0], [0, bw], [0, -bw], [h * 0.6, bw], [h * 0.6, -bw], [-h * 0.6, bw], [-h * 0.6, -bw]];
}

// how many hull probes are too close to the shore at (x, y, angle)
export function boatDryPoints(map, v, x, y, angle) {
  const c = Math.cos(angle), s = Math.sin(angle);
  let dry = 0;
  for (const [lx, ly] of hullProbes(v)) {
    if (waterClearance(map, x + lx * c - ly * s, y + lx * s + ly * c, BOAT_EDGE_CLEAR + 0.5) < BOAT_EDGE_CLEAR) dry++;
  }
  return dry;
}

// how far the hull reaches into the clearance band, summed over the probes:
// compare before/after a move to let a boat that already touches back off
// while refusing any move that pushes it further in
export function boatShoreDepth(map, v, x, y, angle) {
  const c = Math.cos(angle), s = Math.sin(angle);
  let depth = 0;
  for (const [lx, ly] of hullProbes(v)) {
    const d = waterClearance(map, x + lx * c - ly * s, y + lx * s + ly * c, BOAT_EDGE_CLEAR + 0.5);
    if (d < BOAT_EDGE_CLEAR) depth += BOAT_EDGE_CLEAR - Math.max(d, -2);
  }
  return depth;
}

// After a boat moved from (px, py, pa) to its current pose: keep the move when
// it doesn't push the hull further into the shore band, otherwise slide
// (keep only the part of the move along the wall), else undo it. Returns
// false when the boat was stopped.
//
// (#948) Een boot vaart niet het land op: stond hij op het water, dan is een stap
// waarvan het middelpunt droog valt geen vaarbeweging. Zonder deze regel bleef een
// boot die eenmaal op een oever stond (een missie-start op het land, een duw) op
// volle snelheid doorrijden: op het land is de afstand tot de wal overal gelijk,
// dus `boatShoreDepth` veranderde niet en elke stap leek toegestaan. De speler
// verdween dan onder de grond.
//
// (#1699) `glideOk` staat standaard aan (speler en racetegenstanders). De zelfvarende boten (updateBoatAI) zetten hem uit: een wandel-AI
// die langs een wal schampt moest vroeger stoppen en een nieuw doel kiezen; met glijden bleef hij onder de wal doorkruipen
// (snelheid x cosinus per stap, geen botsing, dus geen nieuw doel) en kwamen binnenvaartschepen in de Reitdiephaven niet meer weg (barge_test).
export function keepBoatOffShore(map, v, px, py, pa, glideOk = true) {
  const before = boatShoreDepth(map, v, px, py, pa);
  const wasWet = waterClearance(map, px, py, 1) >= 0;
  const ok = (x, y, a) => {
    if (wasWet && waterClearance(map, x, y, 1) < 0) return false;
    const d = boatShoreDepth(map, v, x, y, a);
    return d < 1e-3 || d <= before + 1e-4;
  };
  const nx = v.x, ny = v.y, na = v.angle;
  if (ok(nx, ny, na)) return true;
  // #1699: schuin tegen een wal of woonboot (die dichte plekken in een smal stuk) stond de boot stil of kroop hij, want elke stap schuin
  // vooruit diept de romp verder de oeverband in. Glijd dan langs de wal: haal van de stap het deel weg dat de wal in gaat (de helling
  // van de oeverdiepte op de plek waar de boot heen wil) en neem de rest; de neus draait zacht mee, zodat een schampende boot zijn vaart houdt.
  const mx = nx - px, my = ny - py;
  if (glideOk && (mx || my)) {
    const h = 0.3, fd = (x, y) => boatShoreDepth(map, v, x, y, na);
    const gx = fd(nx + h, ny) - fd(nx - h, ny), gy = fd(nx, ny + h) - fd(nx, ny - h), gl = Math.hypot(gx, gy);
    if (gl > 1e-6) {
      const ux = gx / gl, uy = gy / gl, inward = mx * ux + my * uy;
      if (inward > 0 && inward < 0.9 * Math.hypot(mx, my)) { // (recht tegen de wal blijft een botsing: geen glijden)
        const sx = px + mx - ux * inward, sy = py + my - uy * inward;
        const cap = Math.max(before, SLIDE_DEPTH_CAP);
        for (const a of [na, pa]) {
          if (wasWet && waterClearance(map, sx, sy, 1) < 0) continue;
          const d = boatShoreDepth(map, v, sx, sy, a);
          if (d < 1e-3 || (d <= before + SLIDE_CREEP && d <= cap)) return glide(map, v, px, py, sx, sy, a, d);
        }
      }
    }
  }
  for (const [x, y, a] of [[nx, py, na], [px, ny, na], [nx, py, pa], [px, ny, pa], [px, py, na]]) {
    // #1460: een draai op de plek (alleen de hoek verandert) is geen botsing; anders keerde drivePlayerBoat de snelheid om en stuiterde een boot langs de kade
    if (ok(x, y, a)) {
      if (x === px && y === py) { v.x = x; v.y = y; v.angle = a; v.speed *= 0.92; return a !== pa; }
      if (!glideOk) { v.x = x; v.y = y; v.angle = a; v.speed *= 0.92; return true; }
      return glide(map, v, px, py, x, y, a, boatShoreDepth(map, v, x, y, a));
    }
  }
  v.x = px; v.y = py; v.angle = pa;
  return false;
}
// De boot schuift van (px, py) naar (x, y) langs de wal: de neus draait zacht naar de schuifrichting (hooguit 3,5 graden per stap, en alleen als
// dat de romp niet dieper de oeverband in zet) en de snelheid blijft: de boot schampt langs de wal en wordt niet afgeremd (de normaalcomponent is al uit de stap gehaald; een bijkomend verlies per stap remde grote schepen in een haven tot 100-230 m in 6,5 minuut).
function glide(map, v, px, py, x, y, a, depth) {
  v.x = x; v.y = y; v.angle = a;
  const sx = x - px, sy = y - py;
  if (Math.hypot(sx, sy) < 1e-6) return true;
  const along = Math.atan2(sy, sx) + (v.speed < 0 ? Math.PI : 0);
  const diff = normalizeAngle(along - a);
  const step = Math.max(-GLIDE_TURN, Math.min(GLIDE_TURN, diff));
  if (boatShoreDepth(map, v, x, y, a + step) <= depth + 1e-3) v.angle = a + step;
  return true;
}
const SLIDE_CREEP = 0.02, SLIDE_DEPTH_CAP = 0.25, GLIDE_TURN = 0.06; // m romp in de oeverband die glijden hooguit mag toevoegen; rad per stap

export function polygonBounds(poly) {
  let minx = Infinity, miny = Infinity, maxx = -Infinity, maxy = -Infinity;
  for (const [x, y] of poly) {
    if (x < minx) minx = x;
    if (x > maxx) maxx = x;
    if (y < miny) miny = y;
    if (y > maxy) maxy = y;
  }
  return [minx, miny, maxx, maxy];
}

export function segIntersect(p0, p1, p2, p3) {
  const d1x = p1[0] - p0[0], d1y = p1[1] - p0[1];
  const d2x = p3[0] - p2[0], d2y = p3[1] - p2[1];
  const denom = d1x * d2y - d1y * d2x;
  if (Math.abs(denom) < 1e-9) return null;
  const dx = p2[0] - p0[0], dy = p2[1] - p0[1];
  const t = (dx * d2y - dy * d2x) / denom;
  const u = (dx * d1y - dy * d1x) / denom;
  if (t < 0 || t > 1 || u < 0 || u > 1) return null;
  return { x: p0[0] + d1x * t, y: p0[1] + d1y * t, t, u };
}

export class SeededRng {
  constructor(seed) { this.s = seed >>> 0 || 1; }
  next() {
    let x = this.s;
    x ^= x << 13; x ^= x >>> 17; x ^= x << 5;
    this.s = x >>> 0;
    return this.s / 4294967296;
  }
  range(lo, hi) { return lo + this.next() * (hi - lo); }
  pick(arr) { return arr[Math.floor(this.next() * arr.length)]; }
}
