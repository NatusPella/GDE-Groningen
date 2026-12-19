import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';
import { LANDMARK_MATERIALS } from '../landmarkmaterials.js';
import { outlineBox } from '../landmarkkit.js';
import { getSettings } from '../settings.js';
import { perfOff } from '../devflags.js';
import { HeroBuilder } from './herokit.js';
import { heroEntryFor } from './heroregistry.js';
import { LEVELS, LOD1_DIST, heroStep, heroRadius, pickLevel, allowHero0, evictHero0, BYTES_PER_TRI, HYSTERESIS } from './herolod.js';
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

export const heroEnabled = () => !perfOff('herolandmarks');

// The build of one level as a generator for the scheduler: returns the geometry, turned onto the footprint (local frame -> map).
function* levelJob(entry, lod, P, angle) {
  const B = new HeroBuilder(lod);
  yield* entry.build(B, P);
  const g = B.build();
  g.applyMatrix4(new THREE.Matrix4().makeRotationY(-angle));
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
    this.entry = entry; this.fp = fp; this.id = `${entry.id}#${seq++}`;
    this.P = { len: fp.len, wid: fp.wid, h: entry.realH };
    this.position.set(fp.x, 0, fp.y);
    this.autoUpdate = true;
    this.level = -1;
    this.shown = -1;
    this.geo = [null, null, silGeo, null];
    this.mesh = [null, null, null, null];
    this.tris = [entry.tri0 ? entry.tri0[0] : 20000, entry.tri1 ? entry.tri1[0] : 4000, silGeo ? silGeo.attributes.position.count / 3 : 0, 0];
    this.dist = Infinity;
    this._setGeo(2, silGeo);
    const far = new HeroBuilder(1);
    for (const _ of entry.far(far, this.P)) void _; // eslint-disable-line no-unused-vars
    const fg = far.build(); fg.applyMatrix4(new THREE.Matrix4().makeRotationY(-fp.angle)); fg.computeBoundingSphere();
    this.tris[3] = far.triangleCount;
    this._setGeo(3, fg);
    INSTANCES.add(this);
  }
  _setGeo(i, g) {
    if (this.mesh[i]) { this.remove(this.mesh[i]); this.mesh[i] = null; }
    this.geo[i] = g;
    if (!g) return;
    const m = new THREE.Mesh(g, LANDMARK_MATERIALS);
    m.visible = false; m.matrixAutoUpdate = false; m.updateMatrix();
    this.mesh[i] = m;
    this.add(m);
  }
  _queue(lv) {
    const key = this.id + ':' + lv;
    if (this.geo[lv] || builder.has(key)) return;
    builder.enqueue(key, levelJob(this.entry, lv, this.P, this.fp.angle), (g) => {
      this.tris[lv] = g.userData.tris;
      this._setGeo(lv, g);
      this.level = -2; // choose again
    });
  }
  _drop0() { if (this.geo[0]) { this.geo[0].dispose(); this._setGeo(0, null); this.level = -2; } builder.cancel(this.id + ':0'); }
  update(camera) {
    this.getWorldPosition(_p);
    _c.setFromMatrixPosition(camera.matrixWorld);
    const d = this.dist = _p.distanceTo(_c);
    const st = getSettings();
    const step = heroStep(st.quality, st.drawDistance);
    const r0 = heroRadius(step, this.entry.reach);
    // the global rules: at most three heroes at level 0, and the shared triangle budget
    const list = [];
    for (const h of INSTANCES) {
      const hr = heroRadius(step, h.entry.reach);
      list.push({ id: h.id, d: h === this ? d : (h.dist = h.position.distanceTo(_c)), tris0: h.tris[0], tris1: h.tris[1], wantsHero: hr > 0 && h.position.distanceTo(_c) < hr * (1 + HYSTERESIS) });
    }
    const allowed = allowHero0(list);
    let lv = pickLevel(d, this.level < 0 ? -1 : this.level, r0);
    if (lv === 0 && !allowed.has(this.id)) lv = 1;
    // what to build: the mass level inside 1.5x its range, the hero level inside 1.5x its radius (when allowed)
    if (d < LOD1_DIST * 1.5) this._queue(1);
    if (r0 > 0 && d < r0 * 1.5 && allowed.has(this.id)) this._queue(0);
    if (this.geo[0] && (r0 === 0 || d > r0 * 2.2)) this._drop0();
    // fall back to the nearest coarser level that exists
    let show = lv;
    while (show < LEVELS - 1 && !this.geo[show]) show++;
    this.level = lv;
    if (show !== this.shown) {
      for (let i = 0; i < LEVELS; i++) if (this.mesh[i]) this.mesh[i].visible = i === show;
      this.shown = show;
    }
    heroFrame();
  }
  dispose() {
    INSTANCES.delete(this);
    builder.cancel(this.id + ':0'); builder.cancel(this.id + ':1');
    for (const g of this.geo) if (g) g.dispose();
  }
}

// one scheduler slice per frame, whichever hero updates first (about 5 ms apart is a new frame)
let lastTick = 0;
function heroFrame() {
  const now = typeof performance !== 'undefined' ? performance.now() : 0;
  if (now - lastTick < 5) return;
  lastTick = now;
  builder.tick();
  // too many level-0 geometries resident: the farthest goes
  const res = [];
  const st = getSettings(), step = heroStep(st.quality, st.drawDistance);
  for (const h of INSTANCES) if (h.geo[0]) res.push({ id: h.id, d: h.dist, r0: heroRadius(step, h.entry.reach) });
  if (res.length > 4) { const drop = new Set(evictHero0(res)); for (const h of INSTANCES) if (drop.has(h.id)) h._drop0(); }
}

// The hero object of a landmark building, or null (no entry, switched off, no footprint). ring: the sanitized footprint [[x, y], ...];
// silGeo: the silhouette geometry in map coordinates (what landmarks3d.js builds at level 2), moved onto the footprint here.
export function heroLodObject(b, ring, silGeoWorld) {
  if (!heroEnabled()) return null;
  const entry = heroEntryFor(b);
  if (!entry || !ring || ring.length < 3) return null;
  const o = []; for (const p of ring) o.push(p[0], p[1]);
  const bx = outlineBox(o);
  if (!bx) return null;
  const fp = { x: bx.x, y: bx.y, len: bx.len, wid: bx.wid, angle: bx.angle };
  let sil = null;
  if (silGeoWorld) { sil = silGeoWorld; sil.translate(-fp.x, 0, -fp.y); sil.computeBoundingSphere(); }
  return new HeroLOD(entry, fp, sil);
}

// The census of the hero landmarks (__scene3d.census().hero): what is resident, what is shown and what it costs.
export function heroCensus() {
  const lv = [0, 0, 0, 0], tri = [0, 0, 0, 0];
  let resTris = 0, resBytes = 0, shownTris = 0;
  for (const h of INSTANCES) {
    for (let i = 0; i < LEVELS; i++) if (h.geo[i]) { const t = h.geo[i].userData.tris ?? h.tris[i]; resTris += t; resBytes += t * BYTES_PER_TRI; }
    if (h.shown !== undefined) { lv[h.shown]++; shownTris += h.tris[h.shown] || 0; tri[h.shown] += h.tris[h.shown] || 0; }
  }
  const s = builder.stats();
  return { enabled: heroEnabled(), instances: INSTANCES.size, levels: lv, trisPerLevel: tri, shownTris, residentTris: resTris, residentMB: +(resBytes / 1048576).toFixed(2), pending: s.pending, slices: s.slices, maxSliceMs: +s.maxSliceMs.toFixed(2), finished: s.finished };
}
