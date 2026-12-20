import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';
import { LANDMARK_MATERIALS } from '../landmarkmaterials.js';
import { outlineBox } from '../landmarkkit.js';
import { getSettings } from '../settings.js';
import { perfOff } from '../devflags.js';
import { HeroBuilder } from './herokit.js';
import { heroEntryFor, stationRowFor } from './heroregistry.js';
import { LEVELS, LOD1_DIST, LOD2_DIST, heroStep, heroRadius, pickLevel, allowHero0, evictHero0, evictByBytes, RESIDENT_BYTES, L0_BYTES, L1_BYTES, BYTES_PER_TRI, HYSTERESIS } from './herolod.js';
import { createHeroBuilder } from './herobuild.js';

// Hero-landmarks, the three.js side (docs/LANDMARKS-HERO.md, ADR 0077). One HeroLOD per landmark building: a THREE.LOD whose update()
// the renderer calls itself, so the spell loop needs nothing. It owns four levels:
//   0 hero  built on demand in slices (herobuild.js), dropped again when the camera leaves,
//   1 mass  built on demand the same way and kept (about 4 000 triangles),
//   2 silhouette  the form the landmark always had (landmarks3d.js level 2), built at once, always there,
//   3 far   a few dozen triangles (the entry's far() builder), built at once.
// The same six shared materials as every landmark (no new shader programs, no dynamic lights); the shared budgets live in herolod.js.
// ?perfoff=herolandmarks keeps the old levels (and the Martinitoren GLB when it is loaded).

const builder = createHeroBuilder();
const INSTANCES = new Set();
const _p = new THREE.Vector3(), _c = new THREE.Vector3();
let seq = 0;
let version = 0; // bumped when the set of heroes or a triangle count changes: the shared allowance is worked out again
const SHARED = { ver: -1, x: NaN, y: NaN, z: NaN, step: '', allowed: new Set() };

export const heroEnabled = () => !perfOff('herolandmarks');

// Geometry is shared between buildings of the same model and size (the four Euroborg stands are two sizes): one cache of
// local-frame geometries with a reference count; the building's own turn onto its footprint is the rotation of its object.
const GEO = new Map();
const geoKey = (entry, lod, P) => `${entry.id}:${lod}:${Math.round(P.len * 10)}x${Math.round(P.wid * 10)}${P.rk ? ':' + P.rk : ''}`;
function acquire(key) { const e = GEO.get(key); if (e) e.refs++; return e ? e.g : null; }
function store(key, g) { GEO.set(key, { g, refs: 1 }); return g; }
function release(key) {
  const e = GEO.get(key);
  if (!e || --e.refs > 0) return;
  e.refs = 0; e.t = typeof performance !== 'undefined' ? performance.now() : 0; // freed by the sweep when nobody takes it again
}
// geometry nobody holds any more (the camera left before it was taken, or the last building dropped it) goes after 3 s
function sweepGeo(now) {
  for (const [k, e] of GEO) if (e.refs === 0 && now - e.t > 3000) { e.g.dispose(); GEO.delete(k); }
}

// The build of one level as a generator for the scheduler: returns the geometry in the model's local frame.
function* levelJob(entry, lod, P) {
  const B = new HeroBuilder(lod);
  yield* entry.build(B, P);
  const g = B.build();
  g.computeBoundingSphere();
  g.userData.tris = B.triangleCount;
  g.userData.solids = B.solids.length;
  return g;
}

export class HeroLOD extends THREE.LOD {
  // entry: the registry entry; fp: { x, y, len, wid, angle } (map metres); farGeo / silGeo: geometries relative to (fp.x, 0, fp.y)
  constructor(entry, fp, silGeo) {
    super();
    this.type = 'HeroLOD';
    this.entry = entry; this.fp = fp; this.hid = `${entry.id}#${seq++}`;
    this.P = { len: fp.len, wid: fp.wid, h: entry.realH, rects: fp.rects, rk: fp.rk }; // rects: the real outline as rectangles (stations)
    this.position.set(fp.x, fp.y0 || 0, fp.y); // y0: the height of the floor it stands on (a platform strip's top)
    this.rotation.y = -fp.angle; // local frame (x along the long axis) onto the map
    this.autoUpdate = true;
    this.keys = [null, null, null, null];
    this.level = -1;
    this.shown = -1;
    this.geo = [null, null, silGeo, null];
    this.mesh = [null, null, null, null];
    this.tris = [entry.tri0 ? entry.tri0[0] : 20000, entry.tri1 ? entry.tri1[0] : 4000, silGeo ? silGeo.attributes.position.count / 3 : 0, 0];
    this.dist = Infinity;
    this._setGeo(2, silGeo);
    const fk = geoKey(entry, 3, this.P);
    let fg = acquire(fk);
    if (!fg) {
      const far = new HeroBuilder(1);
      for (const _ of entry.far(far, this.P)) void _; // eslint-disable-line no-unused-vars
      fg = store(fk, far.build()); fg.computeBoundingSphere(); fg.userData.tris = far.triangleCount;
    }
    this.keys[3] = fk;
    this.tris[3] = fg.userData.tris;
    this._setGeo(3, fg);
    INSTANCES.add(this);
    version++;
  }
  _setGeo(i, g) {
    version++;
    if (this.mesh[i]) { this.remove(this.mesh[i]); this.mesh[i] = null; }
    this.geo[i] = g;
    if (!g) return;
    const m = new THREE.Mesh(g, LANDMARK_MATERIALS);
    m.visible = false; m.matrixAutoUpdate = false; m.updateMatrix();
    this.mesh[i] = m;
    this.add(m);
  }
  // level lv wanted: take the shared geometry when it is built, else make sure one build job runs (the next update takes it)
  _queue(lv) {
    if (this.geo[lv]) return;
    const gk = geoKey(this.entry, lv, this.P);
    const g = acquire(gk);
    if (g) { this.keys[lv] = gk; this.tris[lv] = g.userData.tris; this._setGeo(lv, g); this.level = -2; return; }
    const jk = 'geo:' + gk;
    if (!builder.has(jk)) builder.enqueue(jk, levelJob(this.entry, lv, this.P), (built) => { GEO.set(gk, { g: built, refs: 0, t: performance.now() }); });
  }
  _drop(lv) {
    if (!this.geo[lv]) return;
    this._setGeo(lv, null);
    if (this.keys[lv]) { release(this.keys[lv]); this.keys[lv] = null; }
    this.level = -2;
  }
  _drop0() { this._drop(0); }
  _drop1() { this._drop(1); }
  update(camera) {
    this.getWorldPosition(_p);
    _c.setFromMatrixPosition(camera.matrixWorld);
    const d = this.dist = _p.distanceTo(_c);
    const st = getSettings();
    const step = heroStep(st.quality, st.drawDistance);
    const r0 = heroRadius(step, this.entry.reach);
    // the global rules: at most three heroes at level 0, and the shared triangle budget; worked out once per camera position
    // (every hero asks with the same camera, and a standing camera asks again every frame): no allocation in the steady state
    const sh = SHARED;
    if (sh.ver !== version || sh.x !== _c.x || sh.y !== _c.y || sh.z !== _c.z || sh.step !== step) {
      const list = [];
      for (const h of INSTANCES) {
        const hr = heroRadius(step, h.entry.reach), hd = h.dist = h.position.distanceTo(_c);
        list.push({ id: h.hid, d: hd, tris0: h.tris[0], tris1: h.tris[1], wantsHero: hr > 0 && hd < hr * (1 + HYSTERESIS) });
      }
      sh.allowed = allowHero0(list);
      sh.ver = version; sh.x = _c.x; sh.y = _c.y; sh.z = _c.z; sh.step = step;
    }
    const allowed = sh.allowed;
    let lv = pickLevel(d, this.level < 0 ? -1 : this.level, r0);
    if (lv === 0 && !allowed.has(this.hid)) lv = 1;
    // what to build: the mass level inside 1.5x its range, the hero level inside 1.5x its radius (when allowed)
    if (d < LOD1_DIST * 1.5) this._queue(1);
    if (r0 > 0 && d < r0 * 1.5 && allowed.has(this.hid)) this._queue(0);
    if (this.geo[0] && (r0 === 0 || d > r0 * 2.2)) this._drop0();
    if (this.geo[1] && d > LOD2_DIST * 1.1) this._drop1(); // the mass level goes too, so the resident cache stays bounded over a long walk
    // fall back to the nearest coarser level that exists
    let show = lv;
    while (show < LEVELS - 1 && !this.geo[show]) show++;
    if (show === 3 && lv === 2 && this.geo[1]) show = 1; // no silhouette of the old kind: the mass level stands in for it
    this.level = lv;
    if (show !== this.shown) {
      for (let i = 0; i < LEVELS; i++) if (this.mesh[i]) this.mesh[i].visible = i === show;
      this.shown = show;
    }
    heroFrame();
  }
  dispose() {
    INSTANCES.delete(this);
    version++;
    for (let i = 0; i < LEVELS; i++) if (this.geo[i] && this.keys[i]) release(this.keys[i]);
    if (this.geo[2]) this.geo[2].dispose(); // the silhouette is this building's own
  }
}

// one scheduler slice per frame, whichever hero updates first (about 5 ms apart is a new frame)
let lastTick = 0;
function heroFrame() {
  const now = typeof performance !== 'undefined' ? performance.now() : 0;
  if (now - lastTick < 5) return;
  lastTick = now;
  builder.tick();
  sweepGeo(now);
  // too many level-0 geometries resident: the farthest goes
  const res = [];
  const st = getSettings(), step = heroStep(st.quality, st.drawDistance);
  for (const h of INSTANCES) if (h.geo[0]) res.push({ id: h.hid, d: h.dist, r0: heroRadius(step, h.entry.reach) });
  if (res.length > 4) { const drop = new Set(evictHero0(res)); for (const h of INSTANCES) if (drop.has(h.hid)) h._drop0(); }
  // the byte budgets of the resident cache (herolod.js: level 0 within 16 MB, the mass level within 12 MB, the farthest goes first)
  const l0 = [], l1 = [];
  for (const h of INSTANCES) {
    if (h.geo[0]) l0.push({ id: h.hid, d: h.dist, bytes: h.tris[0] * BYTES_PER_TRI, keep: heroRadius(step, h.entry.reach) });
    if (h.geo[1]) l1.push({ id: h.hid, d: h.dist, bytes: h.tris[1] * BYTES_PER_TRI, keep: LOD1_DIST });
  }
  if (l0.length > 1) { const d0 = new Set(evictByBytes(l0, L0_BYTES)); if (d0.size) for (const h of INSTANCES) if (d0.has(h.hid)) h._drop0(); }
  if (l1.length > 1) { const d1 = new Set(evictByBytes(l1, L1_BYTES)); if (d1.size) for (const h of INSTANCES) if (d1.has(h.hid)) h._drop1(); }
  // one hard limit over everything resident (RESIDENT_BYTES, 40 MB): what the level budgets leave over goes too, the farthest first
  const all = [];
  for (const h of INSTANCES) {
    if (h.geo[0]) all.push({ id: h.hid + ':0', hid: h.hid, lv: 0, d: h.dist, bytes: h.tris[0] * BYTES_PER_TRI, keep: heroRadius(step, h.entry.reach) });
    if (h.geo[1]) all.push({ id: h.hid + ':1', hid: h.hid, lv: 1, d: h.dist, bytes: h.tris[1] * BYTES_PER_TRI, keep: LOD1_DIST });
  }
  if (all.length > 1) {
    const dropAll = new Set(evictByBytes(all, RESIDENT_BYTES));
    if (dropAll.size) for (const h of INSTANCES) { if (dropAll.has(h.hid + ':0')) h._drop0(); if (dropAll.has(h.hid + ':1')) h._drop1(); }
  }
}

// The hero object of a landmark building, or null (no entry, switched off, no footprint). ring: the sanitized footprint [[x, y], ...];
// silGeo: the silhouette geometry in map coordinates (what landmarks3d.js builds at level 2), moved onto the footprint here.
export function heroLodObject(b, ring, silGeoWorld) {
  if (!heroEnabled()) return null;
  if (b._heroLod) return b._heroLod; // the building mesh is rebuilt when the building comes back into view: the same object
  const entry = heroEntryFor(b);
  if (!entry || !ring || ring.length < 3) return null;
  const o = []; for (const p of ring) o.push(p[0], p[1]);
  const bx = outlineBox(o);
  if (!bx) return null;
  let ang = bx.angle;
  if (entry.angleRef != null && Math.abs(Math.atan2(Math.sin(ang - entry.angleRef), Math.cos(ang - entry.angleRef))) > Math.PI / 2) ang += Math.PI; // a model that is not symmetric (the stad-3 offices follow the real outline) is turned to the side of the table's angle
  const fp = entry.fp ? { ...entry.fp } : { x: bx.x, y: bx.y, len: bx.len, wid: bx.wid, angle: ang }; // stad 2: the model's own box (its outline is in that frame)
  // a station model has its track side on +z: the table row says which way round (the live outline's long axis points either way)
  const row = stationRowFor(b);
  if (row && row.y0) fp.y0 = row.y0; // a canopy over a platform stands on the platform floor (Groningen Noord: 6.6 m), not on the street
  if (row && row.rects) { fp.rects = row.rects; fp.rk = row.osm; } else if (row && row.mlen) { fp.len = row.mlen; fp.wid = row.mwid; } // an L-shaped outline: the model is the rectangle of equal area
  if (row) { const d = Math.atan2(Math.sin(row.angle - fp.angle), Math.cos(row.angle - fp.angle)); if (Math.abs(d) > Math.PI / 2) fp.angle += Math.PI; }
  let sil = null;
  if (silGeoWorld) { sil = silGeoWorld; sil.translate(-fp.x, 0, -fp.y); sil.applyMatrix4(new THREE.Matrix4().makeRotationY(fp.angle)); sil.computeBoundingSphere(); }
  b._heroLod = new HeroLOD(entry, fp, sil);
  return b._heroLod;
}

// The census of the hero landmarks (__scene3d.census().hero): what is resident, what is shown and what it costs.
export function heroCensus() {
  const lv = [0, 0, 0, 0], tri = [0, 0, 0, 0];
  let resTris = 0, resBytes = 0, shownTris = 0;
  for (const e of GEO.values()) { const t = e.g.userData.tris || 0; resTris += t; resBytes += t * BYTES_PER_TRI; }
  for (const h of INSTANCES) {
    if (h.geo[2]) { const t = h.tris[2]; resTris += t; resBytes += t * BYTES_PER_TRI; }
    if (h.shown !== undefined) { lv[h.shown]++; shownTris += h.tris[h.shown] || 0; tri[h.shown] += h.tris[h.shown] || 0; }
  }
  const s = builder.stats();
  return { enabled: heroEnabled(), instances: INSTANCES.size, levels: lv, trisPerLevel: tri, shownTris, residentTris: resTris, sharedGeometries: GEO.size, residentMB: +(resBytes / 1048576).toFixed(2), pending: s.pending, slices: s.slices, maxSliceMs: +s.maxSliceMs.toFixed(2), finished: s.finished };
}
