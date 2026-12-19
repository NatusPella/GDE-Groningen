// Buiten beeld, buiten het werk: voertuigen, mensen, dieren en vaste groepen die buiten het
// zicht (plus het bereik van hun schaduw) vallen, slaan het beeld over. Afgesplitst uit
// scene3d.js (#497), zonder inhoudelijke wijziging: dezelfde namen, dezelfde volgorde,
// dezelfde commentaren.
//
// De naad naar scene3d.js loopt via bindCullHost() in plaats van een import terug (zoals
// routeribbon3d.js en prewarm3d.js): scene, camera, de actorkaarten en de zonrichting komen
// na init3D binnen, dus er is geen modulecyclus.
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';
import { perfOff } from '../devflags.js';
import { actorShadowReach } from '../shadowsnap.js';
import { endStaticHoldWalk } from './statichold3d.js';
import { prepareOcclusion, occludedSphereAt, occludedBoxAt, occlusionActive, occlusionStats } from './occlusion3d.js';
import { focalPx, projectedPx, makeCullTree, treeAdd, treeUpdate, treeRemove, treeQuery, WHY_SMALL, WHY_OCCLUDED } from '../cullbvh.js';
import { frustumPlanes } from '../drawpool.js';
import { interiorPortals, hallBox, eyeInHall } from '../interiorportals.js';
import { portalRects, boxThroughPortalsAt } from '../portalcull.js';
import { setLodScreen, lodScreenNow, lodBiasNow } from '../lodlevels.js';
import { beginGpuFrame, endGpuFrame, gpuFrameMs } from '../gputimer.js';
import { setPoolOcclusion } from '../multidraw3d.js';

const host = { scene: null, cam: null, vehicleMeshes: null, pedMeshes: null, wildlifeMeshes: null, sunDir: null, renderer: null, buildingMeshes: null, hiddenBuildings: null, drawDist: null };
export function bindCullHost(h) {
  Object.assign(host, h);
  // the cells of the multi-draw pools (buildings, roads) in the main pass: hidden behind the occluders (#1460)
  setPoolOcclusion({ active: () => (occlusionActive() && !perfOff('occlusiepool')) || _portal, test: poolHidden });
}

// #1460 (docs/RENDER-STREAMING.md): the layers on top of the frustum test. Small things: an actor or a loose group whose bounding
// sphere covers fewer than MIN_PX pixels (projectedPx: radius over the distance to its NEAREST point, never an underestimate) sits
// the frame out (?perfoff=kleinobject). Occlusion: what passed the frustum and lies wholly behind the near buildings
// (occlusion3d.js, ?perfoff=occlusie). A player's vehicle (own or another player's) is never cut by either (Samen spelen).
export const MIN_PX = 1.5;
const rs = { frames: 0, small: 0, occluded: 0, poolOccluded: 0, groupsSmall: 0, groupsOccluded: 0, playerVehicles: 0, bvhGroups: 0, bvhPlaneTests: 0, portalFrames: 0, portalHidden: 0 };

// #1460 (ADR 0081, laag 2): portal culling while the camera is inside a live interior (interiors.js insideInterior): the hall is closed
// but for the door and the windows of its front wall (interiorportals.js), so what lies wholly outside the hall and is not seen through
// one of their screen rectangles (portalcull.js) sits the frame out: actors, groups, the cells of the multi-draw pools. Off with
// ?perfoff=portaal, when the eye is not inside the hall itself (the door reveal, a camera behind a wall), and never for player vehicles.
let _portal = false;
let insideInterior = () => null; // interiors.js insideInterior, set by main.js (no import here: interiors.js imports scene3d.js)
export function setPortalSource(fn) { insideInterior = typeof fn === 'function' ? fn : () => null; }
const _rects = [], _hall = new Float64Array(6), _pbox = new Float64Array(6);
const PORTAL_NEAR = 0.05;
const portalCache = new WeakMap(); // plan -> { ground, quads, hall }
function preparePortals(world) {
  _portal = false;
  if (perfOff('portaal')) return;
  const ins = insideInterior();
  if (!ins || !ins.plan || !ins.plan.frame || !ins.plan.hall) return;
  let pc = portalCache.get(ins.plan);
  if (!pc) {
    const f = ins.plan.frame, m = world && world.map;
    let g = 0;
    try { g = (m && m.groundHeightAt ? m.groundHeightAt(f.ox, f.oy, 60) : 0) || 0; } catch (e) { g = 0; } // the same ground as interiors.js builds on
    pc = { ground: g, quads: interiorPortals(ins.plan, g), hall: hallBox(ins.plan, g) };
    portalCache.set(ins.plan, pc);
  }
  if (!eyeInHall(ins.plan, pc.ground, _ex, _ey, _ez)) return;
  portalRects(_cullProj.elements, pc.quads, PORTAL_NEAR, _rects);
  for (let i = 0; i < 6; i++) _hall[i] = pc.hall[i];
  _portal = true;
  rs.portalFrames++;
}
// the box A[o..o+5] wholly outside the hall and not seen through a portal?
function portalHidden(A, o) {
  if (!_portal) return false;
  if (A[o] <= _hall[3] && A[o + 3] >= _hall[0] && A[o + 1] <= _hall[4] && A[o + 4] >= _hall[1] && A[o + 2] <= _hall[5] && A[o + 5] >= _hall[2]) return false;
  if (boxThroughPortalsAt(_cullProj.elements, _rects, A, o, PORTAL_NEAR)) return false;
  rs.portalHidden++;
  return true;
}
// a sphere A[o..o+3] (grown by g) as a box for portalHidden
function sphereBox(A, o, g) {
  const r = A[o + 3] + g;
  _pbox[0] = A[o] - r; _pbox[1] = A[o + 1] - r; _pbox[2] = A[o + 2] - r; _pbox[3] = A[o] + r; _pbox[4] = A[o + 1] + r; _pbox[5] = A[o + 2] + r;
  return _pbox;
}
function poolHidden(A, o) {
  let hid = occludedSphereAt(A, o) || (_portal && portalHidden(sphereBox(A, o, 0), 0));
  if (hid) rs.poolOccluded++;
  return hid;
}
const playerVehicleIds = new Set();
function notePlayerVehicles(world) {
  playerVehicleIds.clear();
  const vs = world && world.vehicles;
  if (!vs) return;
  for (let i = 0; i < vs.length; i++) {
    const v = vs[i];
    // 'player' is this computer's player; a number is a player slot of Samen spelen (coopstate.js); coopBestuurder a guest at the wheel
    if (v.driver === 'player' || typeof v.driver === 'number' || v.passenger === 'player' || typeof v.passenger === 'number' || v.coopBestuurder != null) playerVehicleIds.add(v.id);
  }
  rs.playerVehicles = playerVehicleIds.size;
}
let _focal = 0, _ex = 0, _ey = 0, _ez = 0, _small = false;
// the counters of this layer for __scene3d.census().render and the perf json
export function renderStreamStats() {
  return { ...rs, minPx: MIN_PX, focal: Math.round(_focal), lodScreen: lodScreenNow(), lodBias: lodBiasNow(), gpuMs: +(gpuFrameMs() || 0).toFixed(2), occlusion: occlusionStats() };
}

// Vehicles, people and animals are ~55% of the scene's nodes (each ~30 to 60),
// and three walks all of them every frame: the matrices, then the frustum test
// of every mesh, in the main pass and again in the shadow pass. Most of them
// are behind or beside the camera. Those out of the view (plus the reach of
// their shadow) sit the frame out as hidden groups, so skipHiddenMatrixWalk
// leaves their matrices alone too; they are shown again right after the render.
const _cullFrustum = new THREE.Frustum();
const _cullProj = new THREE.Matrix4();
const _cullSphere = new THREE.Sphere();
const _cullBox = new THREE.Box3();
const _cullPos = new THREE.Vector3();
// what sits this frame out: written by index with a count (never shrunk: a cleared array gave its backing store back and grew again
// every frame, ~10 to 30 kB per frame); entries from culledActorCount() / culledGroupCount() on are stale (null)
export const culledActors = [];
let nActors = 0;
export const culledActorCount = () => nActors;
function actorRadius(mesh) {
  // the farthest corner of the box at build time from the group's origin; cached
  _cullBox.setFromObject(mesh);
  _cullPos.copy(mesh.position);
  const b = _cullBox, p = _cullPos;
  const dx = Math.max(Math.abs(b.min.x - p.x), Math.abs(b.max.x - p.x));
  const dy = Math.max(Math.abs(b.min.y - p.y), Math.abs(b.max.y - p.y));
  const dz = Math.max(Math.abs(b.min.z - p.z), Math.abs(b.max.z - p.z));
  return Math.hypot(dx, dy, dz) + 1.5;
}
let _reach = 0, _kind = '', _occ = false;
const _sph = new Float64Array(4);
const actorR = new WeakMap(); // mesh -> its cull radius (see cullActor)
const _planes = new Float64Array(24); // the camera's frustum planes this frame (drawpool.js frustumPlanes: normalised, the same as _cullFrustum)
function cullActor(mesh, id) {
  if (!mesh.visible || mesh.parent !== host.scene) return;
  const ud = mesh.userData;
  // the radius from a WeakMap, not from userData: the userData of cars, walkers and animals have many shapes, and a double read from
  // such a property was boxed on every read (~30 bytes per actor per frame); userData.cullR stays for verifyCull and the probes
  let cr = actorR.get(mesh);
  if (cr === undefined) { cr = ud.cullR === undefined ? actorRadius(mesh) : ud.cullR; ud.cullR = cr; actorR.set(mesh, cr); }
  if (ud.cullKind !== _kind) ud.cullKind = _kind;
  // the sphere against the six planes of _planes (the same planes as _cullFrustum) without writing a Sphere: no double is stored or
  // passed per actor (scripts/cull3d_bvh_test.mjs counts the bytes per frame)
  const pp = mesh.position, rr = cr + _reach, P = _planes;
  let inView = true;
  for (let q = 0; q < 24; q += 4) if (P[q] * pp.x + P[q + 1] * pp.y + P[q + 2] * pp.z + P[q + 3] < -rr) { inView = false; break; }
  if (inView) {
    // what a seen actor keeps hidden (a driver's figure, lamps that are off, a holstered weapon) is not walked either (below)
    // #1460: in view, but too small to show (a sub-pixel cyclist 400 m away) or wholly behind the near buildings
    if ((_small || _occ || _portal) && !(_kind === 'voertuig' && playerVehicleIds.has(id))) {
      const p = mesh.position;
      let cut = false;
      // (no doubles passed to a call: projectedPx inline, the sphere through _sph; scripts/cull3d_bvh_test.mjs counts the bytes)
      if (_small) {
        const dx = p.x - _ex, dy = p.y - _ey, dz = p.z - _ez, r = cr, d = Math.sqrt(dx * dx + dy * dy + dz * dz) - r;
        if (d > r && 2 * r * _focal < MIN_PX * d) { rs.small++; cut = 'klein'; }
      }
      if (!cut && _occ) {
        _sph[0] = p.x; _sph[1] = p.y; _sph[2] = p.z; _sph[3] = cr + _reach; // the shadow's reach as a bigger sphere: the same box as grow
        if (occludedSphereAt(_sph, 0)) { rs.occluded++; cut = 'occlusie'; }
      }
      if (!cut && _portal) {
        _sph[0] = p.x; _sph[1] = p.y; _sph[2] = p.z; _sph[3] = cr + _reach;
        if (portalHidden(sphereBox(_sph, 0, 0), 0)) cut = 'portaal';
      }
      if (cut) { ud.offscreen = true; ud.cullWhy = cut; mesh.visible = false; culledActors[nActors++] = mesh; return; }
    }
    ud.offscreen = false;
    const kids = mesh.children;
    for (let i = 0; i < kids.length; i++) kids[i].matrixWorldAutoUpdate = kids[i].visible;
    return;
  }
  ud.offscreen = true;
  ud.cullWhy = '';
  mesh.visible = false;
  culledActors[nActors++] = mesh;
}
function cullActorCache(cache, reach, kind) {
  _reach = reach; _kind = kind;
  cache.forEach(cullActor); // forEach: no iterator entries per frame
}
// world (optional; without it no occlusion and no player-vehicle list) and the focus speed (occlusion is off when fast)
export function cullOffscreenActors(world = null, speed = 0) {
  beginGpuFrame(host.renderer); // gputimer.js: the GPU time of the frame for the quality governor (ended in restoreCulledActors)
  if (perfOff('actoren')) return;
  host.cam.updateMatrixWorld();
  _cullProj.multiplyMatrices(host.cam.projectionMatrix, host.cam.matrixWorldInverse);
  _cullFrustum.setFromProjectionMatrix(_cullProj);
  frustumPlanes(_cullProj.elements, _planes);
  // #1460: the focal length in CSS pixels (the size the player sees, not the render scale) for the small-object test and the
  // screen-size LOD selector (lodlevels.js setLodScreen)
  const cam = host.cam, el = host.renderer && host.renderer.domElement;
  const hPx = el && el.clientHeight ? el.clientHeight : 1080;
  _focal = focalPx((cam.fov || 60) / (cam.zoom || 1), hPx);
  setLodScreen(_focal, perfOff('lodscherm'));
  _ex = cam.position.x; _ey = cam.position.y; _ez = cam.position.z;
  _small = !perfOff('kleinobject');
  _occ = !!world && !perfOff('occlusie') && prepareOcclusion(host, world, speed);
  notePlayerVehicles(world);
  preparePortals(world);
  rs.frames++;
  const reach = actorShadowReach(host.sunDir);
  cullActorCache(host.vehicleMeshes, reach, 'voertuig');
  cullActorCache(host.pedMeshes, reach, 'persoon');
  cullActorCache(host.wildlifeMeshes, reach, 'dier');
  if (!perfOff('groepen')) { if (perfOff('cullbvh')) cullOffscreenGroups(); else cullGroupsTree(); }
  if (window.__perfVerify) verifyCull();
}
// the counters of route verify (scripts/perf/routes.js, kept on window): what was cut is looked at again with an exact box
// the box of what shows: nodes that are hidden (and what hangs on them) do not count, the root's own flag is the cull's
const _vbox = new THREE.Box3();
function expandVisible(o, box, root) {
  if (!root && !o.visible) return;
  o.updateWorldMatrix(false, false);
  const g = o.geometry;
  if (g && o.isMesh && o.layers.test(host.cam.layers)) {
    if (!g.boundingBox) g.computeBoundingBox();
    _vbox.copy(g.boundingBox).applyMatrix4(o.matrixWorld);
    box.union(_vbox);
  }
  for (let i = 0; i < o.children.length; i++) expandVisible(o.children[i], box, false);
}
// a group kept out of the shadow pass for lying outside the sun's shadow box: the exact box of its casters must lie outside it too
function expandCasters(o, box) {
  o.updateWorldMatrix(false, false);
  const g = o.geometry;
  if (g && o.isMesh && o.castShadow) {
    if (!g.boundingBox) g.computeBoundingBox();
    _vbox.copy(g.boundingBox).applyMatrix4(o.matrixWorld);
    box.union(_vbox);
  }
  for (let i = 0; i < o.children.length; i++) expandCasters(o.children[i], box);
}
export function verifyShadowBox(c, frustum) {
  const V = window.__perfVerify;
  V.boxChecked = (V.boxChecked || 0) + 1;
  _cullBox.makeEmpty();
  expandCasters(c, _cullBox);
  if (!_cullBox.isEmpty() && frustum.intersectsBox(_cullBox)) { V.boxBad = (V.boxBad || 0) + 1; if (V.bad.length < 12) V.bad.push(['schaduwbereik', c.name || c.type, Math.round(c.position.x), Math.round(c.position.z)]); }
}
function verifyCull() {
  const V = window.__perfVerify;
  if (!V) return;
  const sphere = new THREE.Sphere();
  for (let ia = 0; ia < nActors; ia++) {
    const m = culledActors[ia];
    if (m.userData.cullWhy) { V.bewust = (V.bewust || 0) + 1; continue; } // #1460: klein of verborgen achter gebouwen, geen frustumfout
    V.checked++;
    _cullBox.makeEmpty();
    expandVisible(m, _cullBox, true);
    if (_cullBox.isEmpty()) continue;
    // an exact box against the camera's frustum, with no margin: nothing that shows may be cut
    if (_cullFrustum.intersectsBox(_cullBox)) {
      V.actors++;
      const k = m.userData.cullKind || '?';
      V.kinds[k] = (V.kinds[k] || 0) + 1;
      if (V.bad.length < 24) {
        const b = _cullBox, p = m.position;
        const r = Math.hypot(Math.max(Math.abs(b.min.x - p.x), Math.abs(b.max.x - p.x)), Math.max(Math.abs(b.min.y - p.y), Math.abs(b.max.y - p.y)), Math.max(Math.abs(b.min.z - p.z), Math.abs(b.max.z - p.z)));
        let n = 0, hid = 0; m.traverse((o) => { n++; if (!o.visible) hid++; });
        V.bad.push(['actor', k, Math.round(p.x), Math.round(p.z), 'r', +r.toFixed(1), 'cullR', +m.userData.cullR.toFixed(1), 'schaal', +m.scale.x.toFixed(2), 'knopen', n, 'verborgen', hid, 'doos', [b.max.x - b.min.x, b.max.y - b.min.y, b.max.z - b.min.z].map((q) => +q.toFixed(1)).join('x'), Object.keys(m.userData).slice(0, 5).join('/')]);
      }
    }
  }
  for (let ig = 0; ig < nGroups; ig++) {
    const g = culledGroups[ig];
    if (g.userData.cullWhy) { V.bewust = (V.bewust || 0) + 1; continue; }
    V.checked++;
    _cullBox.makeEmpty();
    expandVisible(g, _cullBox, true);
    if (!_cullBox.isEmpty() && _cullFrustum.intersectsBox(_cullBox)) { V.groups++; if (V.bad.length < 12) V.bad.push(['group', g.name || g.type, Math.round(g.position.x), Math.round(g.position.z)]); }
  }
  void sphere;
}
export function restoreCulledActors() {
  endGpuFrame();
  endStaticHoldWalk(); // na de render: de stille wortels van statichold3d.js zijn weer gewone groepen (#1460)
  for (let i = 0; i < nActors; i++) { culledActors[i].visible = true; culledActors[i] = null; }
  nActors = 0;
  for (let i = 0; i < nGroups; i++) { culledGroups[i].visible = true; culledGroups[i] = null; }
  nGroups = 0;
}

// The same for the static groups at the top of the scene (a building, a landmark, a stretch of road, a
// water polygon: ~600 groups, a quarter of the nodes): a group whose nodes are all frozen (freezeStatic) and plain
// meshes has a fixed bounding sphere, worked out once (again when its number of children changes, and
// now and then), and sits the main pass out while it is outside the view. The shadow pass still walks
// it: a building behind the camera shadows the street in front of it (hookShadowPass).
const groupCull = new WeakMap();
export const culledGroups = [];
let nGroups = 0;
export const culledGroupCount = () => nGroups;
const GROUP_CULL_AGE = 300;
const GROUP_CULL_BUDGET_MS = 1;
// only the kinds that are final once built: a pooled effect that is frozen and moved by hand (fx3d.js) must never be cut by a stale sphere
const GROUP_CULL_NAMES = new Set(['building', 'landmark', 'road', 'water']);
function cullableGroup(o) {
  if (o.isLight || o.isCamera || o.isSprite || o.isPoints || o.isLine || o.isInstancedMesh || o.isSkinnedMesh || o.matrixAutoUpdate) return false;
  if (o.isMesh && (o.frustumCulled === false || !o.geometry)) return false;
  for (let i = 0; i < o.children.length; i++) if (!cullableGroup(o.children[i])) return false;
  return true;
}
// The loose groups at the top of the scene without a name (the ticket machines of ~190 stations, street furniture, small props: ~900 of the
// ~3800 nodes projected a frame, 80% of them outside the view) keep matrixAutoUpdate on, so they are not final the way the named kinds are.
// One is cut only after two measurements, GROUP_CULL_AGE frames apart, saw the same local transforms (a sprite's bob is left out), and only
// while the group itself stands where it did; its sphere has a margin of LOOSE_MARGIN for what moves a little inside (?perfoff=losgroepen).
const LOOSE_MARGIN = 3;
function looseGroupOk(o, top) {
  if (o.isLight || o.isCamera || o.isPoints || o.isLine || o.isInstancedMesh || o.isSkinnedMesh || o.isBone) return false;
  if (o.isMesh && (o.frustumCulled === false || !o.geometry)) return false;
  if (!o.isSprite && Object.prototype.hasOwnProperty.call(o, 'onBeforeRender')) return false;
  if (top && o.userData.shadowCasters !== undefined) return false;
  for (let i = 0; i < o.children.length; i++) if (!looseGroupOk(o.children[i], false)) return false;
  return true;
}
function looseStamp(o) {
  let s = o.children.length * 1.37 + (o.visible ? 1 : 0.5);
  if (!o.isSprite) {
    const p = o.position, q = o.quaternion, c = o.scale;
    s += p.x * 1.1 + p.y * 1.3 + p.z * 1.7 + q.x * 2.1 + q.y * 2.3 + q.z * 2.9 + q.w * 3.1 + c.x * 0.7 + c.y * 0.9 + c.z * 1.1;
  }
  for (let i = 0; i < o.children.length; i++) s += looseStamp(o.children[i]) * 0.5;
  return s;
}
function groupCullInfo(c) {
  let k = groupCull.get(c);
  if (k && k.n === c.children.length && ++k.age <= GROUP_CULL_AGE) return k;
  if (!k) groupCull.set(c, k = { n: -1, age: 0, sphere: null, loose: c.name === '', stamp: NaN, stable: 0, at: null });
  k.n = c.children.length; k.age = 0; k.sphere = null;
  if (k.loose) {
    if (c.children.length && looseGroupOk(c, true)) {
      const st = looseStamp(c);
      k.stable = st === k.stamp ? k.stable + 1 : 0;
      k.stamp = st;
      if (k.stable >= 1) {
        c.updateWorldMatrix(true, true);
        _cullBox.makeEmpty();
        _cullBox.setFromObject(c);
        if (!_cullBox.isEmpty()) {
          k.sphere = _cullBox.getBoundingSphere(new THREE.Sphere());
          k.sphere.radius += LOOSE_MARGIN;
          k.at = [c.position.x, c.position.y, c.position.z, c.quaternion.y, c.scale.x];
        }
      }
    } else { k.stamp = NaN; k.stable = 0; }
    return k;
  }
  if (c.children.length && !c.userData.shadowCasters && cullableGroup(c)) {
    _cullBox.makeEmpty();
    _cullBox.setFromObject(c);
    if (!_cullBox.isEmpty()) { k.sphere = _cullBox.getBoundingSphere(new THREE.Sphere()); k.sphere.radius += 1; }
  }
  return k;
}
// the bounding sphere of a top-level group that is known and still right (the shape cullOffscreenGroups keeps), or null
export function knownGroupSphere(c) {
  const k = groupCull.get(c);
  if (!k || !k.sphere || k.n !== c.children.length) return null;
  if (k.loose && !(c.position.x === k.at[0] && c.position.y === k.at[1] && c.position.z === k.at[2] && c.quaternion.y === k.at[3] && c.scale.x === k.at[4])) return null;
  return k.sphere;
}
function cullOffscreenGroups() {
  const kids = host.scene.children;
  const deadline = performance.now() + GROUP_CULL_BUDGET_MS;
  let working = true;
  for (let i = 0; i < kids.length; i++) {
    const c = kids[i];
    if (!c.visible || !(GROUP_CULL_NAMES.has(c.name) || (c.name === '' && c.isGroup && !perfOff('losgroepen')))) continue;
    let k = groupCull.get(c);
    if (!k || k.n !== c.children.length || k.age > GROUP_CULL_AGE) {
      // the groups are looked through a few at a time: one that is not known yet is drawn as before
      if (working && performance.now() < deadline) k = groupCullInfo(c); else { if (performance.now() >= deadline) working = false; continue; }
    } else k.age++;
    if (!k.sphere || (k.loose && !(c.position.x === k.at[0] && c.position.y === k.at[1] && c.position.z === k.at[2] && c.quaternion.y === k.at[3] && c.scale.x === k.at[4]))) continue;
    const sp = k.sphere;
    if (!_cullFrustum.intersectsSphere(sp)) { c.userData.cullWhy = ''; c.visible = false; culledGroups[nGroups++] = c; continue; }
    // #1460: a loose group (street furniture, a ticket machine) under MIN_PX, or any known group wholly behind the near buildings;
    // the shadow pass shows them again (scene3d.js hookShadowPass), so their shadows stay
    if (_small && k.loose) {
      const dx = sp.center.x - _ex, dy = sp.center.y - _ey, dz = sp.center.z - _ez;
      if (projectedPx(sp.radius, Math.max(0, Math.sqrt(dx * dx + dy * dy + dz * dz) - sp.radius), _focal) < MIN_PX) { rs.groupsSmall++; c.userData.cullWhy = 'klein'; c.visible = false; culledGroups[nGroups++] = c; continue; }
    }
    if (_occ || _portal) {
      _sph[0] = sp.center.x; _sph[1] = sp.center.y; _sph[2] = sp.center.z; _sph[3] = sp.radius;
      if ((_occ && occludedSphereAt(_sph, 0)) || (_portal && portalHidden(sphereBox(_sph, 0, 0), 0))) { rs.groupsOccluded++; c.userData.cullWhy = 'occlusie'; c.visible = false; culledGroups[nGroups++] = c; }
    }
  }
}

// #1460 (ADR 0081, laag 1): the same groups through the hierarchy of cullbvh.js (tile -> block -> group): the pass over the scene's
// children keeps the bookkeeping of cullOffscreenGroups (known spheres, the loose groups' stillness, the budget for new ones) and
// registers each known sphere as a box in a tree (named kinds and loose groups apart: only the loose ones have the small-object
// test); the tree then tests frustum, size and occlusion per 64 m block first, so a block wholly out of view or behind the near
// buildings costs one test for all its groups. Same answer as cullOffscreenGroups for the frustum (scripts/cull3d_bvh_test.mjs);
// the size test uses the box round the sphere (a little more kept). ?perfoff=cullbvh is the flat loop above.
const trees = { named: null, loose: null };
const treeGroups = { named: [], loose: [] };
let treeFrame = 0;
let _flags = new Uint8Array(256), _why = new Uint8Array(256), _seenAt = new Int32Array(256);
const _eye = [0, 0, 0];
const _treeOpts = { maxDist: Infinity, focal: 0, minPx: 0, occluded: null };
const _occBox = (A, o) => (_occ && occludedBoxAt(A, o)) || portalHidden(A, o);
function registerGroup(c, k, which) {
  const sp = k.sphere;
  if (k.ti !== undefined && k.ti >= 0 && k.tw !== which) { treeRemove(trees[k.tw], k.ti); treeGroups[k.tw][k.ti] = null; k.ti = -1; }
  const t = trees[which] || (trees[which] = makeCullTree());
  const x0 = sp.center.x - sp.radius, y0 = sp.center.y - sp.radius, z0 = sp.center.z - sp.radius;
  const x1 = sp.center.x + sp.radius, y1 = sp.center.y + sp.radius, z1 = sp.center.z + sp.radius;
  const tb = k.tb || (k.tb = new Float64Array(4));
  if (k.ti === undefined || k.ti < 0) k.ti = treeAdd(t, x0, y0, z0, x1, y1, z1);
  // a sphere measured again (every GROUP_CULL_AGE frames) is mostly the same: only a real change moves the box in the tree
  else if (tb[0] !== sp.center.x || tb[1] !== sp.center.y || tb[2] !== sp.center.z || tb[3] !== sp.radius) { treeGroups[which][k.ti] = null; k.ti = treeUpdate(t, k.ti, x0, y0, z0, x1, y1, z1); }
  tb[0] = sp.center.x; tb[1] = sp.center.y; tb[2] = sp.center.z; tb[3] = sp.radius;
  k.tw = which;
  treeGroups[which][k.ti] = c;
}
function unregisterGroup(k) {
  if (k.ti === undefined || k.ti < 0) return;
  treeRemove(trees[k.tw], k.ti);
  treeGroups[k.tw][k.ti] = null;
  k.ti = -1;
}
function cullGroupsTree() {
  treeFrame++;
  const kids = host.scene.children;
  const deadline = performance.now() + GROUP_CULL_BUDGET_MS;
  let working = true;
  for (let i = 0; i < kids.length; i++) {
    const c = kids[i];
    if (!c.visible || !(GROUP_CULL_NAMES.has(c.name) || (c.name === '' && c.isGroup && !perfOff('losgroepen')))) continue;
    let k = groupCull.get(c);
    if (!k || k.n !== c.children.length || k.age > GROUP_CULL_AGE) {
      if (working && performance.now() < deadline) k = groupCullInfo(c); else { if (performance.now() >= deadline) working = false; if (k) unregisterGroup(k); continue; }
    } else k.age++;
    if (!k.sphere || (k.loose && !(c.position.x === k.at[0] && c.position.y === k.at[1] && c.position.z === k.at[2] && c.quaternion.y === k.at[3] && c.scale.x === k.at[4]))) { unregisterGroup(k); continue; }
    registerGroup(c, k, k.loose ? 'loose' : 'named');
    const w = k.tw === 'loose' ? 1 : 0;
    if (_seenAt.length < (k.ti + 1) * 2) { const g = new Int32Array(Math.max(_seenAt.length * 2, (k.ti + 1) * 2)); g.set(_seenAt); _seenAt = g; }
    _seenAt[k.ti * 2 + w] = treeFrame; // registered and in the scene this frame
  }
  _eye[0] = _ex; _eye[1] = _ey; _eye[2] = _ez;
  for (const which of ['named', 'loose']) {
    const t = trees[which];
    if (!t || !t.n) continue;
    if (_flags.length < t.cap) { _flags = new Uint8Array(t.cap); _why = new Uint8Array(t.cap); }
    _treeOpts.focal = _focal; _treeOpts.minPx = which === 'loose' && _small ? MIN_PX : 0; _treeOpts.occluded = _occ || _portal ? _occBox : null;
    const st = treeQuery(t, _planes, _eye, _treeOpts, _flags, _why);
    rs.bvhPlaneTests += st.planeTests;
    const list = treeGroups[which], w = which === 'loose' ? 1 : 0;
    for (let i = 0; i < t.n; i++) {
      const c = list[i];
      if (!c || !t.alive[i]) continue;
      // a group that left the scene (or was not looked at this frame) is taken out of the tree, not hidden
      if (_seenAt[i * 2 + w] !== treeFrame) { const k = groupCull.get(c); if (k && k.ti === i && k.tw === which) unregisterGroup(k); else { treeRemove(t, i); list[i] = null; } continue; }
      rs.bvhGroups++;
      if (_flags[i]) continue;
      const y = _why[i];
      if (y === WHY_SMALL) { rs.groupsSmall++; c.userData.cullWhy = 'klein'; } else if (y === WHY_OCCLUDED) { rs.groupsOccluded++; c.userData.cullWhy = 'occlusie'; } else c.userData.cullWhy = '';
      c.visible = false;
      culledGroups[nGroups++] = c;
    }
  }
}
