import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';
import { geometryFromPlain } from './geoplain.js';
import { registerKernels } from './geojobs.js';
import { setCountryBounds } from './countryfield.js';
import { slimWorkerMap } from './mapdata.js';
import { loadMapAuto } from './tileworld.js';
import { setRoadNetwork, roadSurfaceGeometries, roadKey } from './roadsurface.js';
import { terrainArrays } from './terrain3d.js';
import { structureArrays, overpassDeckArrays, structureTransfer } from './roadstructures3d.js';
import { shoreParts } from './quaywalls.js';
import { adoptSideSpans } from './movablebridges.js';
import { gridItems } from './spatialgrid.js';
import { computeGrassCell, TYPES as GRASS_TYPES } from './grasscell.js';

// Geometry jobs that run in the geometry worker (geoworker.js) or, as a
// fallback, on the main thread (geojobs.js): data in, typed arrays out. Only
// three's math and buffer classes, never the scene or the DOM. Every kernel
// returns { result, transfer }.

// --- city street props (cityprops.js) ---------------------------------------

const attrOf = (a) => a && new THREE.BufferAttribute(a.array, a.itemSize, a.normalized);

// Colours bake into each proto; GeoBuilder.geo re-colours uniformly, so
// instances are merged by copying attributes instead. geos: plain attribute
// sets, items: [geo index, matrix elements].
function mergeInstances(geos, items) {
  let total = 0;
  for (const [gi] of items) total += geos[gi].position.array.length / 3;
  if (!total) return null;
  const pos = new Float32Array(total * 3), nor = new Int8Array(total * 3), col = new Uint8Array(total * 3), uvs = new Uint16Array(total * 2);
  const v = new THREE.Vector3(), n = new THREE.Vector3(), nm = new THREE.Matrix3(), m = new THREE.Matrix4();
  const attrs = geos.map((g) => g && { P: attrOf(g.position), N: attrOf(g.normal), C: attrOf(g.color), U: attrOf(g.uv) });
  let o = 0;
  for (const [gi, el] of items) {
    const { P, N, C, U } = attrs[gi];
    m.fromArray(el);
    nm.getNormalMatrix(m);
    for (let i = 0; i < P.count; i++) {
      v.fromBufferAttribute(P, i).applyMatrix4(m);
      pos[o * 3] = v.x; pos[o * 3 + 1] = v.y; pos[o * 3 + 2] = v.z;
      n.set(N.getX(i), N.getY(i), N.getZ(i)).applyMatrix3(nm).normalize();
      nor[o * 3] = Math.round(n.x * 127); nor[o * 3 + 1] = Math.round(n.y * 127); nor[o * 3 + 2] = Math.round(n.z * 127);
      col[o * 3] = C.array[i * 3]; col[o * 3 + 1] = C.array[i * 3 + 1]; col[o * 3 + 2] = C.array[i * 3 + 2];
      uvs[o * 2] = Math.round(U.array[i * 2] * 65535); uvs[o * 2 + 1] = Math.round(U.array[i * 2 + 1] * 65535);
      o++;
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.computeBoundingSphere();
  const s = g.boundingSphere;
  return { pos, nor, col, uvs, sphere: [s.center.x, s.center.y, s.center.z, s.radius] };
}

function cityMerge({ geos, lists }) {
  const out = lists.map((items) => mergeInstances(geos, items));
  const transfer = [];
  for (const r of out) if (r) transfer.push(r.pos.buffer, r.nor.buffer, r.col.buffer, r.uvs.buffer);
  return { result: out, transfer };
}

// --- city road surfaces (roadsurface.js) ----------------------------------

// A BufferGeometry as plain data and back (attributes, index, groups,
// bounding sphere); the arrays move as transferables.
function plainGeometry(g, transfer) {
  if (!g) return null;
  const attrs = {};
  for (const k in g.attributes) {
    const a = g.attributes[k];
    attrs[k] = { array: a.array, itemSize: a.itemSize, normalized: a.normalized };
    transfer.push(a.array.buffer);
  }
  if (g.index) transfer.push(g.index.array.buffer);
  const s = g.boundingSphere;
  return { attrs, index: g.index ? g.index.array : null, groups: g.groups.map((q) => ({ ...q })), sphere: s ? [s.center.x, s.center.y, s.center.z, s.radius] : null };
}
// worker side: its own copy of the map, from the same files, with the roads
// the main thread has dropped since (home.js) taken out the same way
const RD = { byKey: null, map: null };
// The worker's map loads as soon as the game boots (roadPreload, roadsurface.js preloadRoadWorker): roadInit used to start it only with the
// first road sync, 9 to 13 s (2.4 s on an idle thread) before any road could come from the worker (#247). roadInit then only has to prune it.
let roadLoad = null;
// (the test swaps the loader: scripts/roadpreload_test.mjs)
export const roadMapLoader = { load: loadMapAuto };
function roadMapLoad(url) {
  return roadLoad || (roadLoad = roadMapLoader.load(url, null, { pool: false }).then((map) => {
    adoptSideSpans(gridItems(map.roadGrid)); // the same movable side spans as the main thread, so the shores draw no static deck under them
    return map;
  }));
}
async function roadPreload({ url }) {
  await roadMapLoad(url);
  return { result: true, transfer: [] };
}
async function roadInit({ url, keys }) {
  const loading = roadMapLoad(url);
  roadLoad = null; // a second roadInit reads the files again: this map is pruned below
  const map = await loading;
  const want = new Set(keys);
  // De kaart van de worker is een gewone GameMap met rasters: snoei via het wegraster (#524),
  // niet via de hele array. De array blijft daarna voor de modules die hem nog lezen.
  for (const r of gridItems(map.roadGrid)) if (!want.has(roadKey(r))) map.roadGrid.remove(r, r.bounds);
  const kept = gridItems(map.roadGrid);
  map.roads = kept;
  slimWorkerMap(map);
  setRoadNetwork(map);
  RD.map = map;
  RD.byKey = new Map(kept.map((r) => [roadKey(r), r]));
  let missing = 0;
  for (const k of keys) if (!RD.byKey.has(k)) missing++;
  return { result: { roads: kept.length, missing }, transfer: [] };
}

// struct: also the civil works (roadstructures3d.js), once per road
function roadGeo({ key, detail, struct }) {
  const r = RD.byKey && RD.byKey.get(key);
  if (!r) return { result: null, transfer: [] };
  const g = roadSurfaceGeometries(r, detail);
  const transfer = [];
  const result = { sidewalk: plainGeometry(g.sidewalk, transfer), road: plainGeometry(g.road, transfer), mark: plainGeometry(g.mark, transfer) };
  if (struct) {
    const elev = RD.map.elev;
    result.struct = !elev || !elev.has ? null : structureTransfer(r.z ? structureArrays(r, RD.map) : overpassDeckArrays(r, RD.map), transfer);
  }
  return { result, transfer };
}

// --- city shores (quaywalls.js), on the worker's map -------------------------

function shoreInit({ bounds }) {
  setCountryBounds(bounds);
  return { result: true, transfer: [] };
}

// wi: the polygon's place in map.water (both maps come from the same file);
// its point count and first point make sure it is the same one
function shore({ wi, n, x, y, waterY, withApron }) {
  // (#314 C2) de waterrij via zijn bouw-id, niet via de arraylaag (die kan sparse zijn)
  const poly = RD.map && RD.map._waterByWi && RD.map._waterByWi[wi];
  if (!poly || poly.pts.length !== n || poly.pts[0][0] !== x || poly.pts[0][1] !== y) return { result: null, transfer: [] };
  const s = shoreParts(poly, RD.map, waterY, withApron);
  const transfer = [];
  return { result: { parts: s.parts.map((q) => ({ kind: q.kind, geo: plainGeometry(q.geo, transfer) })), seats: s.seats, hulls: s.hulls }, transfer };
}

// --- terrain (terrain3d.js), while the game loads ----------------------------

function terrain({ bounds, water }) {
  const T = terrainArrays(bounds, water);
  return { result: T, transfer: [T.positions.buffer, T.normals.buffer, ...T.tiles.map((t) => t.index.buffer)] };
}

// --- grass cells (grasscell.js, grass.js): the tuft instances of one 10 m cell ---

function grassCell(inp) {
  const res = computeGrassCell(inp, null);
  const transfer = [res.queries.buffer];
  for (const t of GRASS_TYPES) transfer.push(res[t].m.buffer, res[t].c.buffer);
  return { result: res, transfer };
}

export const KERNELS = { cityMerge, roadPreload, roadInit, roadGeo, shoreInit, shore, terrain, grassCell };
registerKernels(KERNELS);
export { geometryFromPlain };
