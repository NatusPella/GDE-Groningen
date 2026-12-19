// Render- en streamingprofiel in node (#1460, docs/RENDER-STREAMING.md "Meten en bewijzen"). Puur en deterministisch: de echte
// tegels (game/world, GAME_WORLD of GDE_PREBUILT_WORLD), de bestaande camerapaden (ring, spoor, a7, stadscamerapunten) en per
// cameraplek de zichtbare telling per laag voor en na: alleen frustum (wat het spel al deed), plus de hiërarchie, plus de
// kleine-objecten-culling, plus de occlusie. Daarnaast de controle: wat de occlusie weglaat, wordt nagerekend met zichtlijnen tegen
// de echte gebouwprisma's (voetafdruk x wandhoogte), zonder erosie en zonder ingeschreven rechthoek.
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import * as G from '../../game/js/gdt.js';
import * as T from '../../game/js/cullbvh.js';
import * as O from '../../game/js/occlusionraster.js';
import { frustumPlanes } from '../../game/js/drawpool.js';
import { RING_ROUTE } from '../../game/js/ringroute.js';

export const FOV = 60, ASPECT = 16 / 9, H_PX = 1080, VIEW = 350, DETAIL = 140, MIN_PX = 1.5, CELL = 48;
const LEVEL = 3.1;
// the occlusion buffer's size (OCC_RES=WxH to compare; default the game's OCC_W x OCC_H)
const OCC_RES = (process.env.OCC_RES || '').split('x').map(Number).filter((v) => v > 0).length === 2 ? process.env.OCC_RES.split('x').map(Number) : [O.OCC_W, O.OCC_H];

// --- tiles ---------------------------------------------------------------------------------------------------------------
export function openWorld(dir) {
  const read = (f) => (fs.existsSync(path.join(dir, f)) ? JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8')) : null);
  const city = read('index.json'), prov = read('index-provincie.json');
  if (!prov) return null;
  return { dir, city, prov, places: (prov.global && prov.global.places) || [], cache: new Map() };
}
function rowsOf(blob, ty) {
  const s = blob.sections.find((q) => q.type === ty);
  return s ? s.rows : [];
}
function loadTile(W, key) {
  if (W.cache.has(key)) return W.cache.get(key);
  let out = null;
  for (const idx of [W.city, W.prov]) {
    const t = idx && idx.tiles[key];
    if (!t) continue;
    const f = idx.packs[t.pack].file;
    const fd = fs.openSync(path.join(W.dir, f), 'r');
    const buf = Buffer.alloc(t.len);
    fs.readSync(fd, buf, 0, t.len, t.off);
    fs.closeSync(fd);
    const blob = G.decodeBlob(new Uint8Array(zlib.inflateRawSync(buf)));
    out = { buildings: rowsOf(blob, G.SECTION.BUILDINGS).filter((r) => r.pts && r.pts.length > 2), roads: rowsOf(blob, G.SECTION.ROADS).filter((r) => r.pts && r.pts.length > 1), trees: rowsOf(blob, G.SECTION.TREES), furniture: rowsOf(blob, G.SECTION.FURNITURE).filter((r) => r.pts && r.pts.length) };
    break;
  }
  W.cache.set(key, out);
  return out;
}
// everything within r of (x, y), deduplicated by gid
export function gather(W, x, y, r) {
  const i0 = G.tileIndexX(x - r), i1 = G.tileIndexX(x + r), j0 = G.tileIndexY(y - r), j1 = G.tileIndexY(y + r);
  const seen = new Set(), out = { buildings: [], roads: [], trees: [], furniture: [] };
  for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) {
    const t = loadTile(W, G.tileKey(i, j));
    if (!t) continue;
    for (const k of ['buildings', 'roads', 'furniture', 'trees']) for (const row of t[k]) {
      const id = row.gid !== undefined ? k + row.gid : null;
      if (id !== null) { if (seen.has(id)) continue; seen.add(id); }
      out[k].push(row);
    }
  }
  return out;
}

// --- items: boxes in three's y-up frame (x, height, map y) ----------------------------------------------------------------
function bounds2(pts) {
  let a = Infinity, b = Infinity, c = -Infinity, d = -Infinity;
  for (const p of pts) { if (p[0] < a) a = p[0]; if (p[0] > c) c = p[0]; if (p[1] < b) b = p[1]; if (p[1] > d) d = p[1]; }
  return [a, b, c, d];
}
export const wallOf = (b) => Math.max(2.4, (b.h || 0) * LEVEL);
// what the camera may see of a pose: buildings (box with roof), street furniture pieces, trees; plus the building prisms
export function itemsNear(W, x, y, r = VIEW + 60) {
  const g = gather(W, x, y, r);
  const items = [];
  for (const b of g.buildings) {
    const [a, c, e, f] = bounds2(b.pts);
    const n = b.pts.length - 1;
    items.push({ kind: 'gebouw', b, box: [a, 0, c, e, wallOf(b) + 3, f], trisDetail: Math.max(12, n * 14), trisFar: n * 2 + Math.max(0, n - 2) });
  }
  for (const f of g.furniture) {
    for (let i = 0; i < f.pts.length; i += Math.max(1, Math.floor(f.pts.length / 8))) {
      const p = f.pts[i];
      items.push({ kind: 'prop', box: [p[0] - 0.4, 0, p[1] - 0.4, p[0] + 0.4, 1.3, p[1] + 0.4], trisDetail: 60, trisFar: 0 });
    }
  }
  for (const t of g.trees) {
    const pts = t.p || t.pts || [];
    const hh = (t.h || 80) / 10;
    for (const p of pts) items.push({ kind: 'boom', box: [p[0] - hh * 0.3, 0, p[1] - hh * 0.3, p[0] + hh * 0.3, hh, p[1] + hh * 0.3], trisDetail: 300, trisFar: 2 });
  }
  return { items, buildings: g.buildings, roads: g.roads };
}

// --- camera paths ------------------------------------------------------------------------------------------------------------
function along(pts, step) {
  const out = [];
  let carry = 0;
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1], b = pts[i], l = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (!(l > 0)) continue;
    const ang = Math.atan2(b[1] - a[1], b[0] - a[0]);
    for (let s = carry; s < l; s += step) out.push({ x: a[0] + (b[0] - a[0]) * (s / l), y: a[1] + (b[1] - a[1]) * (s / l), ang });
    carry = (carry - l) % step; if (carry < 0) carry += step;
  }
  return out;
}
const placeAt = (W, n) => { const q = W.places.find((p) => p.name === n); return q ? [q.x, q.y] : null; };
// -> { name: { poses: [{ x, y, ang, eyeH, back, speed }] } }; max: poses per path (even spread, deterministic)
export function cameraPaths(W, max = 120) {
  const thin = (a) => (a.length <= max ? a : a.filter((_, i) => i % Math.ceil(a.length / max) === 0));
  const paths = {};
  paths.ring = thin(along(RING_ROUTE.map((q) => [q[0], q[1]]), 25)).map((p) => ({ ...p, eyeH: 3.4, back: 6.5, speed: 22 }));
  const a7 = ['Groningen', 'Hoogezand', 'Zuidbroek', 'Scheemda', 'Winschoten', 'Bad Nieuweschans'].map((n) => placeAt(W, n)).filter(Boolean);
  if (a7.length > 1) paths.a7 = thin(along(a7, 60)).map((p) => ({ ...p, eyeH: 3.4, back: 6.5, speed: 33 }));
  const rail = ['Groningen', 'Winsum', 'Warffum', 'Uithuizen', 'Roodeschool', 'Eemshaven'].map((n) => placeAt(W, n)).filter(Boolean);
  if (rail.length > 1) paths.spoor = thin(along(rail, 60)).map((p) => ({ ...p, eyeH: 18, back: 12, speed: 39 }));
  // the city camera points: on the streets round the centre (Groningen), on foot, looking along the street
  const c = placeAt(W, 'Groningen');
  if (c) {
    const g = gather(W, c[0], c[1], 700);
    const streets = g.roads.filter((r) => r.cat !== 'rail' && r.pts.length > 1).sort((a, b) => (a.gid || 0) - (b.gid || 0));
    const pts = [];
    for (const r of streets) for (const p of along(r.pts, 40)) if (Math.hypot(p.x - c[0], p.y - c[1]) < 700) pts.push(p);
    paths.stad = thin(pts).map((p) => ({ ...p, eyeH: 1.7, back: 0, speed: 1.4 }));
  }
  return paths;
}
// the eye and view of a pose (behind and above the focus for a vehicle)
export function poseView(p) {
  const dx = Math.cos(p.ang), dz = Math.sin(p.ang);
  const eye = [p.x - dx * p.back, p.eyeH, p.y - dz * p.back];
  const pitch = p.eyeH > 10 ? -0.25 : -0.05;
  const fwd = [dx * Math.cos(pitch), Math.sin(pitch), dz * Math.cos(pitch)];
  return { eye, fwd };
}

// --- the real occluders: building prisms (footprint x wall height), for the check -----------------------------------------
function segHitsPrism(eye, q, b, wall) {
  // clip the segment to the prism's height range [0, wall]
  let t0 = 0, t1 = 1;
  const dy = q[1] - eye[1];
  if (Math.abs(dy) < 1e-9) { if (eye[1] < 0 || eye[1] > wall) return false; } else {
    let ta = (0 - eye[1]) / dy, tb = (wall - eye[1]) / dy;
    if (ta > tb) [ta, tb] = [tb, ta];
    t0 = Math.max(t0, ta); t1 = Math.min(t1, tb);
    if (t0 >= t1) return false;
  }
  const ax = eye[0] + (q[0] - eye[0]) * t0, az = eye[2] + (q[2] - eye[2]) * t0, bx = eye[0] + (q[0] - eye[0]) * t1, bz = eye[2] + (q[2] - eye[2]) * t1;
  const P = b.pts;
  // an end inside the footprint, or the segment crossing an edge
  const inside = (x, z) => { let c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const xi = P[i][0], yi = P[i][1], xj = P[j][0], yj = P[j][1]; if ((yi > z) !== (yj > z) && x < ((xj - xi) * (z - yi)) / (yj - yi) + xi) c = !c; } return c; };
  if (inside(ax, az) || inside(bx, bz)) return true;
  for (let i = 1; i < P.length; i++) {
    const cx = P[i - 1][0], cz = P[i - 1][1], ex = P[i][0], ez = P[i][1];
    const d1 = (ex - cx) * (az - cz) - (ez - cz) * (ax - cx), d2 = (ex - cx) * (bz - cz) - (ez - cz) * (bx - cx);
    const d3 = (bx - ax) * (cz - az) - (bz - az) * (cx - ax), d4 = (bx - ax) * (ez - az) - (bz - az) * (ex - ax);
    if ((d1 > 0) !== (d2 > 0) && (d3 > 0) !== (d4 > 0)) return true;
  }
  return false;
}
// is any sample of the box seen from eye past the real prisms (a lower wall, the roof left out: the check is strict)?
export function seenPastPrisms(eye, box, prisms, self = null) {
  const [x0, y0, z0, x1, y1, z1] = box, N = 3;
  for (let i = 0; i <= N; i++) for (let j = 0; j <= N; j++) for (let k = 0; k <= N; k++) {
    const q = [x0 + ((x1 - x0) * i) / N, y0 + ((y1 - y0) * j) / N, z0 + ((z1 - z0) * k) / N];
    const sx = Math.min(eye[0], q[0]), ex = Math.max(eye[0], q[0]), sz = Math.min(eye[2], q[2]), ez = Math.max(eye[2], q[2]);
    let blocked = false;
    for (const pr of prisms) {
      if (pr.b === self) continue; // a building does not hide itself
      const bb = pr.bb;
      if (bb[2] < sx || bb[0] > ex || bb[3] < sz || bb[1] > ez) continue;
      if (segHitsPrism(eye, q, pr.b, pr.wall)) { blocked = true; break; }
    }
    if (!blocked) return true;
  }
  return false;
}

// --- one pose through the layers ----------------------------------------------------------------------------------------------
const crossRoad = (roads) => (o) => {
  const r = Math.max(o.hx, o.hz) + 3;
  for (const road of roads) {
    const bb = road.bounds || (road.bounds = bounds2(road.pts));
    if (bb[2] < o.cx - r || bb[0] > o.cx + r || bb[3] < o.cz - r || bb[1] > o.cz + r) continue;
    const p = road.pts;
    for (let i = 1; i < p.length; i++) if (O.segmentHitsOccluder(o, p[i - 1][0], p[i - 1][1], p[i][0], p[i][1], (road.width || 3) / 2)) return true;
  }
  return false;
};
const occCache = new WeakMap();
// -> counts per layer and kind; opts.check: verify the occlusion culls against the prisms (slow)
export function profilePose(W, pose, opts = {}) {
  const { eye, fwd } = poseView(pose);
  const near = itemsNear(W, pose.x, pose.y);
  const buf = O.makeOcclusionBuffer(4, 4);
  O.setOcclusionView(buf, eye, fwd, FOV, ASPECT, 0.3, VIEW * 1.5);
  const planes = frustumPlanes(buf.vp, new Float64Array(24));
  const tree = T.makeCullTree();
  for (const it of near.items) it.i = T.treeAdd(tree, ...it.box);
  const flagsA = new Uint8Array(tree.cap), flagsB = new Uint8Array(tree.cap), flagsC = new Uint8Array(tree.cap), flagsD = new Uint8Array(tree.cap);
  const focal = T.focalPx(FOV, H_PX);
  // A: frustum and the view distance (what the game had); B: the same through the hierarchy (plane tests); C: + small; D: + occlusion
  const a = T.bruteQuery(tree, planes, eye, { maxDist: VIEW }, flagsA);
  const aPlane = a.planeTests;
  const b = T.treeQuery(tree, planes, eye, { maxDist: VIEW }, flagsB);
  const bPlane = b.planeTests;
  T.treeQuery(tree, planes, eye, { maxDist: VIEW, focal, minPx: MIN_PX }, flagsC);
  // the occlusion buffer: buildings within 150 m as inscribed, eroded occluders (the game's occlusion3d.js rules), fov padded
  const t0 = performance.now();
  const occ = O.makeOcclusionBuffer(...OCC_RES);
  O.setOcclusionView(occ, eye, fwd, FOV * O.OCC_FOV_PAD, ASPECT, 0.5, 2000);
  const erode = O.erodeFor(pose.speed);
  O.clearOcclusion(occ, erode);
  const list = [];
  const cross = crossRoad(near.roads);
  for (const bl of near.buildings) {
    const [x0, y0, x1, y1] = bounds2(bl.pts);
    const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
    if (Math.hypot(cx - eye[0], cy - eye[2]) > 150) continue;
    let o = occCache.get(bl);
    if (o === undefined) { o = O.occluderFromBuilding(bl, 1, 0, cross); occCache.set(bl, o); }
    if (!o) continue;
    const ex = erode - 1;
    if (o.hx - ex < O.OCC_MIN_HALF || o.hz - ex < O.OCC_MIN_HALF) continue;
    list.push({ ...o, hx: o.hx - ex, hz: o.hz - ex, y1: o.y1 - ex, area: (o.hx - ex) * (o.hz - ex) * 4 });
  }
  const useOcc = O.occlusionWanted(pose.speed, pose.eyeH);
  void t0;
  const tb = performance.now(); // the raster only (the game keeps its occluders cached; gathering here is node bookkeeping)
  if (useOcc) O.buildOcclusion(occ, O.rankOccluders(list, eye[0], eye[2], 72));
  const buildMs = performance.now() - tb;
  const t1 = performance.now();
  const d = T.treeQuery(tree, planes, eye, { maxDist: VIEW, focal, minPx: MIN_PX, occluded: useOcc ? (x0, y0, z0, x1, y1, z1) => O.boxOccluded(occ, x0, y0, z0, x1, y1, z1) : null }, flagsD);
  const testMs = performance.now() - t1;
  // counts per kind and the triangle and draw estimates (detail within DETAIL m, far beyond; draws: 48 m cells x 4 materials)
  const kinds = {};
  const tally = (flags, tag) => {
    const cells = new Set();
    for (const it of near.items) {
      if (!flags[it.i]) continue;
      const k = kinds[it.kind] || (kinds[it.kind] = { A: 0, C: 0, D: 0, trisA: 0, trisD: 0 });
      k[tag]++;
      const [x0, , z0, x1, , z1] = it.box, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
      const dd = Math.hypot(cx - eye[0], cz - eye[2]);
      const tris = dd <= DETAIL ? it.trisDetail : it.trisFar;
      if (tag === 'A') k.trisA += tris; else if (tag === 'D') k.trisD += tris;
      if (dd <= DETAIL && it.kind === 'gebouw') cells.add(Math.floor(cx / CELL) * 7919 + Math.floor(cz / CELL));
    }
    return cells.size * 4;
  };
  const drawsA = tally(flagsA, 'A');
  tally(flagsC, 'C');
  const drawsD = tally(flagsD, 'D');
  // the check: every occlusion cull against the real prisms
  let checked = 0, wrong = 0;
  if (opts.check && useOcc) {
    const prisms = near.buildings.map((bl) => ({ b: bl, wall: wallOf(bl), bb: bounds2(bl.pts) }));
    for (const it of near.items) {
      if (!flagsC[it.i] || flagsD[it.i]) continue; // only what occlusion took away
      checked++;
      if (seenPastPrisms(eye, it.box, prisms, it.b || null)) { wrong++; if (opts.bad && opts.bad.length < 10) opts.bad.push([it.kind, it.box.map((v) => +v.toFixed(1))]); }
      if (checked >= (opts.maxCheck || 80)) break;
    }
  }
  return { kinds, planeBrute: aPlane, planeTree: bPlane, drawsA, drawsD, occluders: occ.stats.occluders, occPixels: occ.stats.pixels, buildMs, testMs, checked, wrong, useOcc, total: near.items.length, visibleA: a.visible, visibleD: d.visible };
}
