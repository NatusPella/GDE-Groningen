// The game side of occlusion culling (#1460, v077-p-render; docs/RENDER-STREAMING.md, laag 2). The rules are pure in
// occlusionraster.js; this file picks the occluders (buildings that are really drawn, near the eye) and keeps the buffer, within
// OCC_BUDGET_MS of the main thread per frame. cull3d.js asks `occludedBox` / `occludedSphere` for what passed the frustum.
//
// Occluders: a building whose detailed mesh exists (scene3d.js buildingMeshes) for at least OCC_SETTLE frames (its fade-in is done),
// is not hidden (cutaway, camera inside: hiddenBuildings), lies within the detail ring minus OCC_RING_MARGIN (the far layer and the
// dither band at the ring edge are not solid), has no own model (landmarks, market buildings: arches, glass), no rooms, is no house
// boat, and no road or path crosses it (a passage). Its box is inscribed in the footprint, stands on buildingBase and reaches 95% of
// the wall height, eroded by the speed's margin (occlusionraster.js erodeFor).
// The buffer is rebuilt when the eye has left the erosion margin, or after OCC_MAX_AGE frames; in between, the old one is valid for
// any view direction. Off (nothing hidden) when moving fast or high up (occlusionWanted), under ?perfoff=occlusie, without a map.
//
// Samen spelen: every player culls for his own view. A player's vehicle (own or another player's, cull3d.js playerVehicleIds) is never
// hidden by occlusion or for its size; other players' figures are not in the culled actor maps at all (coopfigures3d.js).
import { perfOff } from '../devflags.js';
import {
  makeOcclusionBuffer, sphereOccludedAt, setOcclusionView, clearOcclusion, occluderFromBuilding, segmentHitsOccluder, rankOccluders,
  buildOcclusion, boxOccluded, boxOccludedAt, sphereOccluded, occlusionValidFrom, occlusionWanted, erodeFor, OCC_FOV_PAD, OCC_MIN_HALF,
} from '../occlusionraster.js';
import { buildingBase, ownBuildingModel } from '../models3d_buildings.js';

export const OCC_BUDGET_MS = 1.2;   // building the buffer (the tests come on top: ~0.1 to 0.3 ms)
export const OCC_RADIUS_M = 150;
export const OCC_RING_MARGIN = 25;
export const OCC_SETTLE = 30;
export const OCC_MAX_AGE = 30;
export const OCC_MAX = 72;
const BASE_ERODE = 1;

const buf = makeOcclusionBuffer();
const base = new WeakMap();      // building row -> its occluder at BASE_ERODE (or null), worked out once
const seen = new WeakMap();      // building row -> first frame its mesh was there
const pool = [];                 // occluder objects for the current erosion, reused
const list = [], ranked = [];
const eye = new Float64Array(3);
let frame = 0, builtAt = -1e9, active = false;
const stats = { active: false, rebuilds: 0, occluders: 0, candidates: 0, buildMs: 0, maxBuildMs: 0, reason: '' };

function crossesRoad(map, o) {
  if (!map.roadsNear) return false;
  const r = Math.max(o.hx, o.hz) + 3;
  for (const road of map.roadsNear(o.cx, o.cz, r)) {
    const p = road.pts;
    if (!p) continue;
    for (let i = 1; i < p.length; i++) if (segmentHitsOccluder(o, p[i - 1][0], p[i - 1][1], p[i][0], p[i][1], (road.width || 3) / 2)) return true;
  }
  return false;
}
function baseOccluder(map, b) {
  let o = base.get(b);
  if (o !== undefined) return o;
  o = null;
  if (!ownBuildingModel(b)) {
    let y = 0;
    try { y = buildingBase(b); } catch (e) { y = NaN; }
    if (Number.isFinite(y)) o = occluderFromBuilding(b, BASE_ERODE, y, (oc) => crossesRoad(map, oc));
  }
  base.set(b, o);
  return o;
}

// Once per frame, before the culling (cull3d.js cullOffscreenActors). host: scene3d's binding (cam, buildingMeshes,
// hiddenBuildings, drawDist). Returns whether occlusion is active this frame.
export function prepareOcclusion(host, world, speed) {
  frame++;
  active = false;
  if (perfOff('occlusie')) { stats.reason = 'perfoff'; return false; }
  const map = world && world.map, cam = host.cam;
  if (!map || !map.buildingsNear || !host.buildingMeshes || !cam) { stats.reason = 'geen kaart'; return false; }
  const p = cam.position;
  // the height above the ground: the camera's own y over the terrain there
  const ground = map.terrainOn ? map.terrainAt(p.x, p.z) : 0;
  if (!occlusionWanted(speed || 0, p.y - ground)) { stats.reason = 'snel of hoog'; buf.built = false; return false; }
  eye[0] = p.x; eye[1] = p.y; eye[2] = p.z;
  if (!occlusionValidFrom(buf, eye) || frame - builtAt > OCC_MAX_AGE) rebuild(host, map, speed || 0);
  active = buf.built;
  stats.active = active;
  stats.reason = active ? '' : 'niet gebouwd';
  return active;
}

function rebuild(host, map, speed) {
  const t0 = performance.now();
  const cam = host.cam;
  const erode = erodeFor(speed), extra = erode - BASE_ERODE;
  const e = cam.matrixWorld.elements; // the camera looks down its -z (cull3d.js updated the matrix this frame)
  _fwd[0] = -e[8]; _fwd[1] = -e[9]; _fwd[2] = -e[10];
  setOcclusionView(buf, eye, _fwd, (cam.fov || 60) * OCC_FOV_PAD, cam.aspect || 16 / 9, 0.5, 2000);
  clearOcclusion(buf, erode);
  const r = Math.min(OCC_RADIUS_M, Math.max(0, (host.drawDist ? host.drawDist() : 140) - OCC_RING_MARGIN));
  list.length = 0;
  let k = 0, cand = 0;
  for (const b of map.buildingsNear(eye[0], eye[2], r)) {
    if (!host.buildingMeshes.has(b) || (host.hiddenBuildings && host.hiddenBuildings.has(b))) { seen.delete(b); continue; }
    let s = seen.get(b);
    if (s === undefined) { seen.set(b, frame); continue; }
    if (frame - s < OCC_SETTLE) continue;
    cand++;
    const o = baseOccluder(map, b);
    if (!o) continue;
    const hx = o.hx - extra, hz = o.hz - extra;
    if (hx < OCC_MIN_HALF || hz < OCC_MIN_HALF) continue;
    const q = pool[k] || (pool[k] = {});
    k++;
    q.cx = o.cx; q.cz = o.cz; q.ux = o.ux; q.uz = o.uz; q.hx = hx; q.hz = hz; q.y0 = o.y0; q.y1 = o.y1 - extra; q.area = hx * hz * 4;
    list.push(q);
    if (performance.now() - t0 > OCC_BUDGET_MS * 0.4) break; // gathering may not eat the raster's time
  }
  rankOccluders(list, eye[0], eye[2], OCC_MAX, ranked);
  buildOcclusion(buf, ranked, () => performance.now(), t0 + OCC_BUDGET_MS);
  builtAt = frame;
  const ms = performance.now() - t0;
  stats.rebuilds++; stats.occluders = buf.stats.occluders; stats.candidates = cand; stats.buildMs = +ms.toFixed(3);
  if (ms > stats.maxBuildMs) stats.maxBuildMs = +ms.toFixed(3);
}
const _fwd = [0, 0, 1];

export const occlusionActive = () => active;
// a world box / sphere (three's y-up coordinates) hidden behind the occluders? `grow`: extra margin (a shadow's reach)
export const occludedBox = (x0, y0, z0, x1, y1, z1, grow = 0) => active && boxOccluded(buf, x0, y0, z0, x1, y1, z1, grow);
export const occludedSphere = (x, y, z, r, grow = 0) => active && sphereOccluded(buf, x, y, z, r, grow);
// a sphere [x, y, z, r] at offset o of a typed array (the multi-draw pools)
export const occludedSphereAt = (A, o) => active && sphereOccludedAt(buf, A, o);
// a box [min x, y, z, max x, y, z] at offset o (cullbvh.js trees in cull3d.js)
export const occludedBoxAt = (A, o) => active && boxOccludedAt(buf, A, o);
export function occlusionStats() {
  const s = buf.stats;
  return { ...stats, tests: s.tests, hidden: s.hidden, pixels: s.pixels, skipped: s.skipped, w: buf.W, h: buf.H, erode: buf.erode };
}
