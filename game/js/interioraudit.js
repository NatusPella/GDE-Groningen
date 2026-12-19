// The walkability audit of an interior layout (#1150, owner 19-12: "geen blokkades voor deuren of ramen en wel doorloopbaar").
// Pure and deterministic, no three and no map: a layout (interiorlayout.js) in, a list of findings out. The planner keeps these rules
// itself (Plan reserves the zones, clearLayoutSteps clears what still stands in them and makes room at what you use); this module
// proves it, in the tests (interieur_loopbaar_test.mjs) and in the gallery (docs/interieur-galerij.html).
//
//   1 loopbaar   a capsule of CAPSULE_R reaches every spot of use and every standing person from the front door; every room is reached
//                through passages of at least 2 * PASSAGE_R; no spot of use lies in a pocket the player cannot walk out of
//   2 deuren     a clear zone per door (front door and every doorway of a partition): the width plus DOOR_SIDE each side, DOOR_ZONE_D
//                deep on both sides; no furniture, prop or standing person in it (a rug or a doormat lies flat, a painting hangs on the
//                wall: those may). The way through (the width of the door) has no wall within CORRIDOR_MIN: a corridor of a home is
//                about 1 m wide, its facing wall (and what lies beyond it) may stand in the 1.2 m
//   3 ramen      WINDOW_D inside every window of the facade: nothing that rises above the sill, no partition wall; in a shop window
//                no shelf that shows its back to the street within SHOPWIN_D
//   4 bediening  the counter, the bar, a bed, a sofa and a kitchen each have a free standing spot within REACH_D, on their front
//   5 trap, lift the landing in front of a stair or a lift (LANDING_D deep, LANDING_W wide) is free
//
// The clearance grid: every cell of CELL m knows its distance to the nearest wall or solid (capped at CAP), so a walk at any radius
// is one threshold of the same grid. Coordinates are the door frame (interiorframe.js): u along the facade, v into the building.
// Samen spelen: pure functions of the layout, the same on every client; nothing goes over the net.
import { rectOf, faceDir, STAFF, FACE, ESSENTIAL, facadeWindows, topOf } from './interiorlayout.js';

export const AUDIT = {
  CELL: 0.1, CAPSULE_R: 0.35, PASSAGE_R: 0.4, PLAYER_R: 0.3, CORRIDOR_MIN: 0.9,
  DOOR_SIDE: 0.6, DOOR_ZONE_D: 1.2, WINDOW_D: 0.5, SHOPWIN_D: 1.5, LANDING_D: 1.2, LANDING_W: 0.9, REACH_D: 0.8,
}; // (the zones are the numbers of interiorlayout.js, written out: the two modules import each other; the test keeps them equal)
const CAP = 1.0;
export const SERVE = new Set(['counter', 'bar', 'bed', 'sofa', 'kitchen']);
const FRONT_SERVE = new Set(['counter', 'bar', 'sofa', 'kitchen']); // used from their front; a bed from any side
const SHOWS_BACK = new Set(['shelf', 'gondola', 'rack', 'bookcase', 'cabinet', 'fridge', 'toolwall', 'wardrobe', 'locker', 'showcase']);

const meet = (a, b, g = 0) => a.u0 < b.u1 + g && a.u1 > b.u0 - g && a.v0 < b.v1 + g && a.v1 > b.v0 - g;
const clip = (r, H) => ({ u0: Math.max(r.u0, H.u0), u1: Math.min(r.u1, H.u1), v0: Math.max(r.v0, H.v0), v1: Math.min(r.v1, H.v1) });
const flat = (it) => !it.solid && it.y0 === undefined && (it.h || 0) <= 0.06; // a rug or a doormat
const hanging = (it) => !it.solid && it.y0 !== undefined && it.y0 >= 0.9; // a painting, a clock or a board on the wall
// What blocks the zone of a door or a landing: solid furniture and props on the floor (not a rug, not a hanging on the wall)
const CORE = new Set(['lift', 'trapdeur']); // the lift and the stairwell door of a building with floors (interiorlayout.js placeLiftCore)
const blocksZone = (it) => !flat(it) && !hanging(it) && it.tag !== 'voordeur'; // (the leaf of the door itself, inside an apartment)

// The clear zones of the doors: [{ kind: 'voordeur'|'binnendeur', zone (free of furniture), pass (the way through), o }]
export function doorZones(L) {
  const H = L.hall, A = AUDIT, out = [];
  if (L.door && L.door.w > 0) {
    const hw = L.door.w / 2;
    out.push({ kind: 'voordeur', zone: clip({ u0: -hw - A.DOOR_SIDE, u1: hw + A.DOOR_SIDE, v0: H.v0, v1: H.v0 + A.DOOR_ZONE_D }, H), pass: clip({ u0: -hw, u1: hw, v0: H.v0, v1: H.v0 + A.DOOR_ZONE_D }, H) });
  }
  for (const o of L.openings || []) {
    const hw = o.w / 2, s = A.DOOR_SIDE, d = A.DOOR_ZONE_D;
    const z = o.axis === 'u'
      ? { zone: { u0: o.u - hw - s, u1: o.u + hw + s, v0: o.v - d, v1: o.v + d }, pass: { u0: o.u - hw, u1: o.u + hw, v0: o.v - d, v1: o.v + d } }
      : { zone: { u0: o.u - d, u1: o.u + d, v0: o.v - hw - s, v1: o.v + hw + s }, pass: { u0: o.u - d, u1: o.u + d, v0: o.v - hw, v1: o.v + hw } };
    out.push({ kind: 'binnendeur', zone: clip(z.zone, H), pass: clip(z.pass, H), o });
  }
  return out;
}
// a wall in the way through a door; the facing wall of a corridor at CORRIDOR_MIN or more from the doorway does not count
function wallInPass(w, d) {
  if (!meet(w, d.pass, -1e-3)) return false;
  if (!d.o) return true;
  const o = d.o, alongU = w.u1 - w.u0 > w.v1 - w.v0;
  // a wall on the line of the doorway is its own jamb (it ends at the opening)
  const jamb = o.axis === 'u' ? alongU && Math.abs((w.v0 + w.v1) / 2 - o.v) < 0.1 : !alongU && Math.abs((w.u0 + w.u1) / 2 - o.u) < 0.1;
  if (jamb) return o.axis === 'u' ? w.u1 > o.u - o.w / 2 + 0.01 && w.u0 < o.u + o.w / 2 - 0.01 : w.v1 > o.v - o.w / 2 + 0.01 && w.v0 < o.v + o.w / 2 - 0.01;
  // the depth of the wall from the doorway: from CORRIDOR_MIN on it is the other side of a corridor (or beyond it)
  const depth = o.axis === 'u' ? Math.max(w.v0 - o.v, 0, o.v - w.v1) : Math.max(w.u0 - o.u, 0, o.u - w.u1);
  return depth < AUDIT.CORRIDOR_MIN;
}

// The zones of the windows (facadeWindows of interiorlayout.js): WINDOW_D deep, SHOPWIN_D for what shows its back to a shop window
export const windowZones = (L, wins) => wins.map((w) => ({ ...w, zone: { u0: w.u0, u1: w.u1, v0: L.hall.v0, v1: L.hall.v0 + AUDIT.WINDOW_D }, show: { u0: w.u0, u1: w.u1, v0: L.hall.v0, v1: L.hall.v0 + AUDIT.SHOPWIN_D } }));

// Landings in front of the ways up: a stair (its foot) and a lift (the side its door looks to). [{ kind, zone, it }]
export function landingZones(L) {
  const A = AUDIT, out = [];
  const st = L.stairs;
  if (st) out.push({ kind: 'trap', zone: { u0: st.u0, u1: st.u1, v0: st.vBot - A.LANDING_D, v1: st.vBot } });
  for (const it of L.items) {
    if (it.tag !== 'lift') continue;
    const r = rectOf(it), [du, dv] = faceDir(it.face), hw = A.LANDING_W / 2;
    const zone = du > 0 ? { u0: r.u1, u1: r.u1 + A.LANDING_D, v0: it.v - hw, v1: it.v + hw }
      : du < 0 ? { u0: r.u0 - A.LANDING_D, u1: r.u0, v0: it.v - hw, v1: it.v + hw }
        : dv > 0 ? { u0: it.u - hw, u1: it.u + hw, v0: r.v1, v1: r.v1 + A.LANDING_D } : { u0: it.u - hw, u1: it.u + hw, v0: r.v0 - A.LANDING_D, v1: r.v0 };
    out.push({ kind: 'lift', zone, it });
  }
  return out;
}

// The clearance grid of a layout: per cell the distance to the nearest wall, rail, block or solid item and to the walls of the hall.
export function clearanceGrid(L, cell = AUDIT.CELL) {
  const H = L.hall, nu = Math.max(1, Math.ceil((H.u1 - H.u0) / cell)), nv = Math.max(1, Math.ceil((H.v1 - H.v0) / cell));
  const clr = new Float32Array(nu * nv);
  for (let k = 0; k < nv; k++) {
    const v = H.v0 + (k + 0.5) * cell, dv = Math.min(v - H.v0, H.v1 - v);
    for (let i = 0; i < nu; i++) { const u = H.u0 + (i + 0.5) * cell; clr[k * nu + i] = Math.max(0, Math.min(CAP, dv, u - H.u0, H.u1 - u)); }
  }
  const blocks = [...L.walls, ...(L.rails || []), ...(L.blocks || []), ...L.items.filter((i) => i.solid).map(rectOf)];
  for (const b of blocks) {
    const i0 = Math.max(0, Math.floor((b.u0 - CAP - H.u0) / cell)), i1 = Math.min(nu - 1, Math.floor((b.u1 + CAP - H.u0) / cell));
    const k0 = Math.max(0, Math.floor((b.v0 - CAP - H.v0) / cell)), k1 = Math.min(nv - 1, Math.floor((b.v1 + CAP - H.v0) / cell));
    for (let k = k0; k <= k1; k++) {
      const v = H.v0 + (k + 0.5) * cell, dv = Math.max(b.v0 - v, 0, v - b.v1);
      for (let i = i0; i <= i1; i++) {
        const u = H.u0 + (i + 0.5) * cell, du = Math.max(b.u0 - u, 0, u - b.u1), d = Math.sqrt(du * du + dv * dv);
        if (d < clr[k * nu + i]) clr[k * nu + i] = d;
      }
    }
  }
  return { clr, nu, nv, H, cell };
}

const cellOf = (g, u, v) => {
  const i = Math.floor((u - g.H.u0) / g.cell), k = Math.floor((v - g.H.v0) / g.cell);
  return i < 0 || k < 0 || i >= g.nu || k >= g.nv ? -1 : k * g.nu + i;
};
// the free cell at radius r nearest to (u, v) within maxD, or -1
function nearestFree(g, u, v, r, maxD = 0.6) {
  let best = -1, bd = Infinity;
  const n = Math.ceil(maxD / g.cell), c0 = cellOf(g, Math.min(Math.max(u, g.H.u0), g.H.u1 - 1e-6), Math.min(Math.max(v, g.H.v0), g.H.v1 - 1e-6));
  if (c0 < 0) return -1;
  const i0 = c0 % g.nu, k0 = (c0 - i0) / g.nu;
  for (let k = Math.max(0, k0 - n); k <= Math.min(g.nv - 1, k0 + n); k++) for (let i = Math.max(0, i0 - n); i <= Math.min(g.nu - 1, i0 + n); i++) {
    if (g.clr[k * g.nu + i] < r - 1e-6) continue;
    const d = Math.hypot(g.H.u0 + (i + 0.5) * g.cell - u, g.H.v0 + (k + 0.5) * g.cell - v);
    if (d <= maxD && d < bd) { bd = d; best = k * g.nu + i; }
  }
  return best;
}
// flood fill of the cells free at radius r from a start cell; Uint8Array mask
export function flood(g, start, r) {
  const seen = new Uint8Array(g.nu * g.nv), ok = (c) => !seen[c] && g.clr[c] >= r - 1e-6;
  if (start < 0 || g.clr[start] < r - 1e-6) return seen;
  const q = [start]; seen[start] = 1;
  while (q.length) {
    const c = q.pop(), i = c % g.nu, k = (c - i) / g.nu;
    if (i > 0 && ok(c - 1)) { seen[c - 1] = 1; q.push(c - 1); }
    if (i < g.nu - 1 && ok(c + 1)) { seen[c + 1] = 1; q.push(c + 1); }
    if (k > 0 && ok(c - g.nu)) { seen[c - g.nu] = 1; q.push(c - g.nu); }
    if (k < g.nv - 1 && ok(c + g.nu)) { seen[c + g.nu] = 1; q.push(c + g.nu); }
  }
  return seen;
}
// is there a cell of the mask within d of a point or a rect, optionally only on the side `dir` looks to?
function maskNear(g, mask, u, v, d, rect = null, dir = null) {
  const r = rect || { u0: u, u1: u, v0: v, v1: v };
  const i0 = Math.max(0, Math.floor((r.u0 - d - g.H.u0) / g.cell)), i1 = Math.min(g.nu - 1, Math.floor((r.u1 + d - g.H.u0) / g.cell));
  const k0 = Math.max(0, Math.floor((r.v0 - d - g.H.v0) / g.cell)), k1 = Math.min(g.nv - 1, Math.floor((r.v1 + d - g.H.v0) / g.cell));
  for (let k = k0; k <= k1; k++) for (let i = i0; i <= i1; i++) {
    if (!mask[k * g.nu + i]) continue;
    const cu = g.H.u0 + (i + 0.5) * g.cell, cv = g.H.v0 + (k + 0.5) * g.cell;
    const du = Math.max(r.u0 - cu, 0, cu - r.u1), dv = Math.max(r.v0 - cv, 0, cv - r.v1);
    if (du * du + dv * dv > d * d) continue;
    if (dir && ((cu - (r.u0 + r.u1) / 2) * dir[0] + (cv - (r.v0 + r.v1) / 2) * dir[1]) <= 0) continue;
    return true;
  }
  return false;
}
// is there a cell of the mask inside a rect?
function maskIn(g, mask, r) {
  const i0 = Math.max(0, Math.floor((r.u0 - g.H.u0) / g.cell)), i1 = Math.min(g.nu - 1, Math.floor((r.u1 - g.H.u0) / g.cell) - 1);
  const k0 = Math.max(0, Math.floor((r.v0 - g.H.v0) / g.cell)), k1 = Math.min(g.nv - 1, Math.floor((r.v1 - g.H.v0) / g.cell) - 1);
  for (let k = k0; k <= k1; k++) for (let i = i0; i <= i1; i++) if (mask[k * g.nu + i]) return true;
  return false;
}
// Where a walk at the capsule radius into a room gets narrower than 2 * r: the way from the start that crosses the fewest narrow cells
// (0-1 breadth first over the walk mask), and its first narrow cell, so the repair knows what to take away. -> { u, v } or null
function pinchOf(g, walk, room, r, start) {
  if (start < 0 || !walk[start]) return null;
  const N = walk.length, cost = new Int32Array(N).fill(1e9), prev = new Int32Array(N).fill(-1), dq = new Int32Array(2 * N + 2);
  let head = N + 1, tail = N + 1, goal = -1;
  cost[start] = 0; prev[start] = start; dq[tail++] = start;
  const narrow = (c) => (g.clr[c] < r - 1e-6 ? 1 : 0);
  while (head < tail) {
    const c = dq[head++], i = c % g.nu, k = (c - i) / g.nu;
    const u = g.H.u0 + (i + 0.5) * g.cell, v = g.H.v0 + (k + 0.5) * g.cell;
    if (u > room.u0 && u < room.u1 && v > room.v0 && v < room.v1) { goal = c; break; }
    for (const n of [i > 0 ? c - 1 : -1, i < g.nu - 1 ? c + 1 : -1, k > 0 ? c - g.nu : -1, k < g.nv - 1 ? c + g.nu : -1]) {
      if (n < 0 || !walk[n]) continue;
      const w = cost[c] + narrow(n);
      if (w >= cost[n]) continue;
      cost[n] = w; prev[n] = c;
      if (narrow(n)) dq[tail++] = n; else dq[--head] = n;
    }
  }
  if (goal < 0) return null;
  let first = -1;
  for (let c = goal; c !== start; c = prev[c]) if (narrow(c)) first = c;
  if (first < 0) return null;
  const i = first % g.nu, k = (first - i) / g.nu;
  return { u: g.H.u0 + (i + 0.5) * g.cell, v: g.H.v0 + (k + 0.5) * g.cell };
}
const roomPoint = (r) => (r.at ? { u: r.at.u, v: r.at.v } : { u: (r.u0 + r.u1) / 2, v: (r.v0 + r.v1) / 2 });

// The start of a walk: just behind the front door, or startAt (the top of the stair, the lift of a flat floor).
function startCell(g, L, startAt, r) {
  if (startAt) return nearestFree(g, startAt.u, startAt.v, r, 1.2);
  return nearestFree(g, 0, L.hall.v0 + 0.45, r, 0.9);
}

// The audit of one layout. opts: { wins (facadeWindows), startAt }.
// -> { bad: [{ rule, what, item?, npc?, u?, v? }], stats, grid, walk, doors, wins, landings }
export function auditLayout(L, opts = {}) {
  const A = AUDIT, bad = [], H = L.hall;
  const say = (rule, what, at = {}) => bad.push({ rule, what, ...at });
  const g = clearanceGrid(L);
  const start = startCell(g, L, opts.startAt, A.CAPSULE_R), walk = flood(g, start, A.CAPSULE_R);
  const wide = flood(g, startCell(g, L, opts.startAt, A.PASSAGE_R), A.PASSAGE_R);
  const loose = flood(g, startCell(g, L, opts.startAt, A.PLAYER_R), A.PLAYER_R);
  let walkCells = 0, pocketCells = 0;
  for (let c = 0; c < walk.length; c++) { walkCells += walk[c]; if (!loose[c] && g.clr[c] >= A.PLAYER_R) pocketCells++; }
  if (!walkCells) say('loopbaar', 'geen vrije plek achter de deur');
  // 1 spots of use, standing people, rooms; a spot the game puts the player on must not lie in a pocket
  for (const s of L.use) {
    if (!maskNear(g, walk, s.u, s.v, Math.max(0.35, s.r || 0.8))) say('loopbaar', `plek ${s.id} niet bereikbaar met de capsule (${s.u.toFixed(1)}, ${s.v.toFixed(1)})`, { u: s.u, v: s.v });
    const c = nearestFree(g, s.u, s.v, A.PLAYER_R, Math.max(0.35, s.r || 0.8));
    if (c >= 0 && !loose[c] && !maskNear(g, loose, s.u, s.v, Math.max(0.35, s.r || 0.8))) say('loopbaar', `plek ${s.id} ligt in een ingesloten hoek`, { u: s.u, v: s.v });
  }
  L.npc.forEach((n, i) => {
    if (n.pose === 'sit' || STAFF.has(n.role)) return;
    if (!maskNear(g, walk, n.u, n.v, 0.5)) say('loopbaar', `${n.role} staat op een plek waar de speler niet komt (${n.u.toFixed(1)}, ${n.v.toFixed(1)})`, { npc: i });
  });
  for (const r of L.rooms) {
    if (maskIn(g, wide, r)) continue;
    const c = roomPoint(r), pinch = pinchOf(g, walk, r, A.PASSAGE_R, start);
    say('loopbaar', `kamer ${r.id} niet bereikbaar door een doorgang van 0,8 m`, pinch || { u: c.u, v: c.v });
  }
  // 2 doors
  const doors = doorZones(L);
  for (const d of doors) {
    L.items.forEach((it, i) => { if (blocksZone(it) && meet(rectOf(it), d.zone, -1e-3)) say('deuren', `${it.type} ${i} in de vrije zone van de ${d.kind}`, { item: i }); });
    for (const w of L.walls) if (wallInPass(w, d)) say('deuren', `tussenmuur in de doorgang van de ${d.kind}`);
    L.npc.forEach((n, i) => { if (meet({ u0: n.u - 0.25, u1: n.u + 0.25, v0: n.v - 0.25, v1: n.v + 0.25 }, d.zone, -1e-3)) say('deuren', `${n.role} staat in de vrije zone van de ${d.kind}`, { npc: i }); });
  }
  // 3 windows
  const wins = windowZones(L, opts.wins || []);
  for (const w of wins) {
    L.items.forEach((it, i) => {
      if (flat(it) || CORE.has(it.tag)) return; // (the core of a building with floors is the building, not furniture)
      const r = rectOf(it), lo = it.y0 !== undefined && !it.solid ? it.y0 : 0, high = topOf(it) > w.sill + 0.02 && lo < w.top;
      if (high && meet(r, w.zone, -1e-3)) say('ramen', `${it.type} ${i} voor het raam (${topOf(it).toFixed(2)} m, vensterbank ${w.sill.toFixed(2)} m)`, { item: i });
      else if (high && w.shop && SHOWS_BACK.has(it.type) && it.face === FACE.BACK && meet(r, w.show, -1e-3)) say('ramen', `${it.type} ${i} keert zijn rug naar de etalage`, { item: i });
    });
    for (const wl of L.walls) if (meet(wl, w.zone, -1e-3)) say('ramen', 'tussenmuur achter een raam');
  }
  // 4 standing spots of the things you use
  let serveN = 0;
  L.items.forEach((it, i) => {
    if (!SERVE.has(it.type) || !it.solid) return;
    serveN++;
    const dir = FRONT_SERVE.has(it.type) ? faceDir(it.face) : null;
    if (!maskNear(g, walk, it.u, it.v, A.REACH_D, rectOf(it), dir)) say('bediening', `${it.type} ${i} heeft geen vrije staanplek`, { serve: i, u: it.u + (dir ? dir[0] : 0) * 0.8, v: it.v + (dir ? dir[1] : 0) * 0.8 });
  });
  // 5 landings
  const landings = landingZones(L);
  for (const l of landings) {
    const z = clip(l.zone, H);
    L.items.forEach((it, i) => { if (it !== l.it && blocksZone(it) && meet(rectOf(it), z, -1e-3)) say('trap', `${it.type} ${i} op het bordes van de ${l.kind}`, { item: i }); });
    for (const w of L.walls) if (meet(w, z, -1e-3)) say('trap', `tussenmuur op het bordes van de ${l.kind}`);
  }
  const stats = { walkM2: walkCells * g.cell * g.cell, pocketM2: pocketCells * g.cell * g.cell, doors: doors.length, windows: wins.length, serve: serveN };
  return { bad, stats, grid: g, walk, doors, wins, landings };
}

// Make a layout pass the audit as far as taking things away can: what stands in the zone of a door, a window or a landing goes (not the
// heart of the place: a counter, a bar, an altar, a car lift), a person in a door zone or out of reach goes, and for a spot, a room or a
// counter without a standing spot the nearest piece of loose furniture goes. One audit per unit (the frame slicer can stop between them).
export function* clearLayoutSteps(L, opts = {}) {
  for (let k = 0; k < 40; k++) {
    if (k) yield 'vrij';
    const { bad } = auditLayout(L, opts);
    let done = false;
    for (const b of bad) {
      if (b.item !== undefined && !ESSENTIAL.has(L.items[b.item].type) && !CORE.has(L.items[b.item].tag)) { L.items.splice(b.item, 1); done = true; break; }
      if (b.npc !== undefined) { L.npc.splice(b.npc, 1); done = true; break; }
      if (b.u !== undefined) {
        const keep = b.serve !== undefined ? L.items[b.serve] : null;
        let best = -1, bd = 2.5;
        L.items.forEach((it, i) => {
          if (!it.solid || it === keep || ESSENTIAL.has(it.type) || CORE.has(it.tag) || SERVE.has(it.type) && b.serve === undefined && it.type !== 'sofa') return;
          const r = rectOf(it), d = Math.hypot(Math.max(r.u0 - b.u, 0, b.u - r.u1), Math.max(r.v0 - b.v, 0, b.v - r.v1));
          if (d < bd) { bd = d; best = i; }
        });
        if (best >= 0) { L.items.splice(best, 1); done = true; break; }
      }
    }
    if (!done) return bad.length === 0;
    L.cleared = (L.cleared || 0) + 1; // (not L.removed: that counts the thinning of the reachability repair)
  }
  return false;
}

// The audit of a whole plan (interiorrules.js): the ground layout with the facade windows, the upper floor from the top of its stair.
export function auditPlan(plan) {
  const L = plan.layout, wins = facadeWindows(L.hall, L.door, plan.windows, plan.doorC);
  const out = auditLayout(L, { wins });
  const bad = out.bad.map((b) => ({ ...b, floor: 0 }));
  if (L.upper && plan.stairs) {
    const st = plan.stairs, up = auditLayout({ ...L.upper, door: null }, { startAt: { u: (st.u0 + st.u1) / 2, v: st.vRamp + 0.4 } });
    for (const b of up.bad) if (b.rule !== 'trap') bad.push({ ...b, floor: 1 });
  }
  return { bad, stats: out.stats, wins };
}
