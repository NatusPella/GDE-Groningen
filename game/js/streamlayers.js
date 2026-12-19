// Streaming per layer (#1460, v077-p-render; docs/RENDER-STREAMING.md, laag 4). Pure: no three.js, no DOM, no clock (the caller passes
// `now`), so scripts/streamlayers_test.mjs checks every rule in node. The order of the work and the memory it may keep; the work
// itself stays where it is (tileworld.js, scene3d.js, farlod.js, streamplanner.js for the time per frame).
//
//  - Load and unload distances per layer type with hysteresis: a tile part comes in at `load` m and goes only past `drop` m, so a
//    player on the edge does not make it flip. The floors of ADR 0079 hold: buildings, street furniture, walkers and cars >= 140 m,
//    trees >= 130 m (LAYER_FLOORS; layerDistances never returns less).
//  - Must-have first: ground and roads under and near the player, then the nearest buildings, then the rest. A part's rank is its
//    (predicted) distance, minus the head start of its class (MUST_HAVE_BONUS), so the ground 100 m away comes before a bench at 20 m.
//  - Progressive detail: a part is first built at its cheap stage (HLOD / far layer / LOD2), its detail stage only when the frame
//    budget allows (wantDetailStage) and the part is within the detail ring.
//  - Stale work: a job whose part is now past its drop distance (or whose request generation is older than a teleport) is cancelled
//    before it runs (jobStale).
//  - Memory: an LRU over the resident parts with a soft budget and a hard cap (MB); evictable() names what may go, least recently
//    seen first, never what is within the must-keep radius.
//  - Warm-up: after a teleport, fast travel or loading, warmupPlan() lists what must be resident before the loading screen may lift
//    (ground, roads, buildings and props within WARM_RADIUS_M of the arrival and in its view), and warmupReady() says when it is.
//
// Samen spelen: every player streams his own surroundings (the world data is the same for all); nothing goes over the net.

export const LAYERS = ['terrain', 'roads', 'buildings', 'props', 'trees', 'interior'];
// load / drop (m) per layer at the default view distance (350 m); scaled by layerDistances with the view distance
export const LAYER_DIST = {
  terrain: { load: 700, drop: 820 },
  roads: { load: 450, drop: 540 },
  buildings: { load: 380, drop: 460 },
  props: { load: 170, drop: 210 },
  trees: { load: 260, drop: 320 },
  interior: { load: 24, drop: 34 }, // interiorrules.js: build from 24 m, drop at 34 m (docs/INTERIEUR-PERFORMANCE.md)
};
export const LAYER_FLOORS = { buildings: 140, props: 140, trees: 130 };
export const MUST_HAVE_BONUS = { terrain: 400, roads: 300, buildings: 120, props: 0, trees: 20, interior: 0 };
export const MUST_KEEP_M = 120; // never evicted within this distance

// load/drop for a layer at view distance `view`: the table scales with view / 350, never under the floor, drop > load always
export function layerDistances(layer, view = 350) {
  const d = LAYER_DIST[layer];
  if (!d) return null;
  if (layer === 'interior') return { load: d.load, drop: d.drop };
  const k = Math.max(0.5, view / 350);
  const floor = LAYER_FLOORS[layer] || 0;
  const load = Math.max(floor, d.load * k);
  const drop = Math.max(load * 1.15, d.drop * k);
  return { load, drop };
}

// hysteresis: should a part at distance `dist` be (or stay) resident, given whether it is now?
export function wantResident(layer, dist, resident, view = 350) {
  const d = layerDistances(layer, view);
  if (!d) return false;
  return resident ? dist <= d.drop : dist <= d.load;
}

// the rank of a part (lower first): its predicted distance (streambudget.js streamRank gives the head start for lying ahead) minus
// its class bonus; a part in view gets `viewBonus` m more
export function partRank(layer, rankDist, inView = false, viewBonus = 40) {
  return rankDist - (MUST_HAVE_BONUS[layer] || 0) - (inView ? viewBonus : 0);
}

// progressive detail: build the detail stage of a part only within the detail ring and while the frame has room
export function wantDetailStage(dist, detailRing, budgetLeftMs, costMs = 2) {
  return dist <= detailRing && budgetLeftMs >= costMs;
}

// a queued job: { layer, gen, dist } (dist = the part's distance now). Stale when past its drop distance or from before a teleport.
export function jobStale(job, gen, view = 350) {
  if (job.gen !== undefined && job.gen < gen) return true;
  const d = layerDistances(job.layer, view);
  return !!d && job.dist > d.drop;
}

// --- memory: LRU with a soft budget and a hard cap -------------------------------------------------------------------------
export function makePartCache(softMB = 900, hardMB = 1200) {
  return { softMB, hardMB, parts: new Map(), mb: 0, evictions: 0 };
}
// a part is resident (or seen again): key, layer, mb, dist, now
export function touchPart(c, key, layer, mb, dist, now) {
  let p = c.parts.get(key);
  if (!p) { p = { key, layer, mb: 0, dist, seen: now }; c.parts.set(key, p); }
  c.mb += mb - p.mb;
  p.mb = mb; p.dist = dist; p.seen = now;
  return p;
}
export function dropPart(c, key) {
  const p = c.parts.get(key);
  if (!p) return;
  c.mb -= p.mb;
  c.parts.delete(key);
}
// what to evict to get under the soft budget (or, past the hard cap, as much as it takes): least recently seen, then farthest;
// never a part within MUST_KEEP_M. Returns the keys (the caller frees them and calls dropPart).
export function evictable(c) {
  if (c.mb <= c.softMB) return [];
  const list = [...c.parts.values()].filter((p) => p.dist > MUST_KEEP_M).sort((a, b) => a.seen - b.seen || b.dist - a.dist);
  const out = [];
  let mb = c.mb;
  for (const p of list) {
    if (mb <= c.softMB) break;
    out.push(p.key);
    mb -= p.mb;
  }
  return out;
}
export const overHardCap = (c) => c.mb > c.hardMB;

// --- warm-up after a teleport, fast travel or loading ------------------------------------------------------------------------
export const WARM_RADIUS_M = 160;
export const WARM_LAYERS = ['terrain', 'roads', 'buildings', 'props'];
// parts: [{ key, layer, x, y }]; arrival (x, y) and view direction (vx, vy). The plan: the parts of WARM_LAYERS within
// WARM_RADIUS_M (props within 60 m, or within the radius when in the view cone of 70 degrees), nearest and must-have first.
export function warmupPlan(parts, x, y, vx = 0, vy = 0) {
  const vl = Math.hypot(vx, vy) || 1, cos = Math.cos((35 * Math.PI) / 180);
  const out = [];
  for (const p of parts) {
    if (!WARM_LAYERS.includes(p.layer)) continue;
    const dx = p.x - x, dy = p.y - y, d = Math.hypot(dx, dy);
    if (d > WARM_RADIUS_M) continue;
    const inView = d < 1 || (dx * vx + dy * vy) / (d * vl) >= cos;
    if (p.layer === 'props' && d > 60 && !inView) continue;
    out.push({ key: p.key, layer: p.layer, rank: partRank(p.layer, d, inView) });
  }
  out.sort((a, b) => a.rank - b.rank);
  return out;
}
// ready when every planned part is resident, or (after maxMs) when at least the must-haves are: ground, roads, buildings
export function warmupReady(plan, isResident, waitedMs = 0, maxMs = 8000) {
  let must = 0, mustIn = 0, all = 0, allIn = 0;
  for (const p of plan) {
    const r = isResident(p.key);
    all++; if (r) allIn++;
    if (p.layer !== 'props') { must++; if (r) mustIn++; }
  }
  if (allIn === all) return { ready: true, share: 1 };
  return { ready: waitedMs >= maxMs && mustIn === must, share: all ? allIn / all : 1 };
}
