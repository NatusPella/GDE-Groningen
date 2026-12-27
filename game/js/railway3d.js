import { hoofdspeler } from './players.js';
// 3D railway: track bed (ballast, sleepers, rails) streamed per chunk, level
// crossings with half barriers and flashing lights, and the trains from
// railway.js.
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';
import { makeLodObject } from './lodkit3d.js';
import { syncTreinInterieur, syncTreinLodInterieur, TREIN_LOD_BUILD_BUDGET } from './treininterieur.js';
import { gastTreinVan } from './cooptrein.js';
import { raamband } from './treinlayout.js';
import { buildCarGeometry } from './vehicle_train.js';
import { pierSpots } from './railvalley.js';
import { gridItems } from './spatialgrid.js'; // de trein van de gastheer waarin een gast conducteur is (#492)
import { TRAIN_TYPES, getTrains, getLevelCrossings, crossingLeftUnit, crossingFullBarrier, crossingHasBoom, crossingHasLight, nearLevelCrossing, railZ, railGroundAt, railGroundOn, isOffMap, TRAIN_HALF_WIDTH, FLAT_DECK_Z } from './railway.js';
import { liftGeometry } from './terrainlift.js';
import { WATER_Y } from './util.js';
import { waterPolyAt } from './waterlevels.js';
import { addStaticCollider } from './breakables.js';
import { railViewDistance, railChunkWanted, RAIL_VIEW } from './viewdist.js';

const CHUNK = 250;
let VIEW = RAIL_VIEW.min; // the view distance for rails and trains (railViewDistance)
import { railChunkAllowed, railChunkCooled, RAIL_CHUNK_BUDGET_MS, RAIL_SYNC_MOVE_M } from './railbudget.js';
import { dsWereld } from './worldpalette.js';
import { updateSeinpalen3d } from './seinpalen3d.js';
import { dsWereldCss } from './worldpalette.js';
const kleur = (hex) => dsWereldCss('#' + hex.toString(16).padStart(6, '0')); // canvaskleuren door het wereldpalet (artdirection_los_test)

// #651: een tijdsbudget in plaats van een vast aantal chunks per frame
export const railChunkStats = { disposed: 0, skipped: 0, frames: 0, chunks: 0, maxChunks: 0, lastMs: 0, budget: RAIL_CHUNK_BUDGET_MS };
const STEP = 2;
const SLEEPER_STEP = 0.75;
const GAUGE_HALF = 0.7175;
const BED_Y = 0.02;
const SLEEPER_TOP = 0.16;
const RAIL_TOP = 0.26;

let scene = null;
let map = null;
const chunks = new Map();
const crossingViews = new Map();
const trainViews = new Map();

// Ballast sits between grass (layer 1) and sidewalks (layer 2) of roadsurface.js.
const BALLAST_MAT = new THREE.MeshStandardMaterial({
  color: dsWereld(0x6f675d), roughness: 1, polygonOffset: true, polygonOffsetFactor: -1.5, polygonOffsetUnits: -6,
});
const SLEEPER_MAT = new THREE.MeshStandardMaterial({ color: dsWereld(0x8b877f), roughness: 0.95 });
const RAIL_MAT = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.45, metalness: 0.55, side: THREE.DoubleSide });
const PANEL_MAT = new THREE.MeshStandardMaterial({
  color: dsWereld(0x6d6a64), roughness: 0.9, polygonOffset: true, polygonOffsetFactor: -9, polygonOffsetUnits: -36,
});
const SLEEPER_GEO = new THREE.BoxGeometry(0.26, 0.1, 2.5);
const DECK_MAT = new THREE.MeshStandardMaterial({ color: dsWereld(0x8e8a83), roughness: 0.9, side: THREE.DoubleSide });
const EMBANK_MAT = new THREE.MeshStandardMaterial({
  color: dsWereld(0x66714b), roughness: 1, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -1.5, polygonOffsetUnits: -6,
});
const PIER_GEO = new THREE.BoxGeometry(0.9, 1, 3.4).translate(0, 0.5, 0);
const DECK_Z = 2.6;
const DECK_DEPTH = 0.9;
// Low decks over a canal stay as thin as the road bridges so boats fit under.
const WATER_DECK_DEPTH = 0.5;
const DECK_HALF = 2.5;
const RAIL_TOP_COLOR = new THREE.Color(0xc9ccd0);
const RAIL_SIDE_COLOR = new THREE.Color(0x5e4a3c);

// ---------------------------------------------------------------- track bed
function classify(x, y, tx, ty, z) {
  if (z > 2) return null;
  let covered = false;
  for (const road of map.roadsNear(x, y, 12)) {
    const P = road.pts;
    for (let i = 0; i < P.length - 1; i++) {
      const ax = P[i][0], ay = P[i][1], dx = P[i + 1][0] - ax, dy = P[i + 1][1] - ay;
      const L2 = dx * dx + dy * dy;
      if (L2 < 1e-6) continue;
      const t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / L2));
      const d = Math.hypot(ax + dx * t - x, ay + dy * t - y);
      if (d > road.width / 2 + 1.2) continue;
      if (Math.abs((dx * ty - dy * tx) / Math.sqrt(L2)) < 0.42) continue;
      covered = true;
      if (road.cat === 'foot' || road.cat === 'cycle') continue;
      return nearLevelCrossing(x, y) ? 'level' : 'hidden';
    }
  }
  return covered ? 'level' : null;
}

function chunkOf(x, y) {
  const cx = Math.floor(x / CHUNK), cy = Math.floor(y / CHUNK);
  const key = cx + ',' + cy;
  let c = chunks.get(key);
  if (!c) {
    c = { key, x: (cx + 0.5) * CHUNK, y: (cy + 0.5) * CHUNK, bed: [], rails: [], embank: [], deck: [], sleepers: [], group: null };
    chunks.set(key, c);
  }
  return c;
}

function overWater(x, y) {
  return !!waterPolyAt(map, x, y);
}

function samplePolyline(pts) {
  const out = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const [ax, ay] = pts[i], [bx, by] = pts[i + 1];
    const L = Math.hypot(bx - ax, by - ay);
    if (L < 1e-3) continue;
    const n = Math.max(1, Math.ceil(L / STEP));
    const tx = (bx - ax) / L, ty = (by - ay) / L;
    for (let k = 0; k < n; k++) out.push({ x: ax + (bx - ax) * k / n, y: ay + (by - ay) * k / n, tx, ty });
  }
  const [lx, ly] = pts[pts.length - 1];
  if (out.length) out.push({ x: lx, y: ly, tx: out[out.length - 1].tx, ty: out[out.length - 1].ty });
  // smooth the tangents so ribbons don't pinch at polyline vertices
  for (let i = 1; i < out.length - 1; i++) {
    const a = out[i - 1], b = out[i + 1];
    const dx = b.x - a.x, dy = b.y - a.y, l = Math.hypot(dx, dy) || 1;
    out[i].sx = dx / l; out[i].sy = dy / l;
  }
  for (const s of out) {
    if (s.sx === undefined) { s.sx = s.tx; s.sy = s.ty; }
    // (#269: the track bed, embankment and deck are built over the ground they lie on, s.t, and lifted onto it in buildChunk)
    s.t = railGroundAt(s.x, s.y);
    s.z = railZ(s.x, s.y) - s.t;
    s.water = overWater(s.x, s.y);
  }
  return out;
}

// Runs of consecutive samples that pass `keep`, each handed to the chunk of
// its midpoint. grow: a run also takes the sample on either side, so an
// embankment and the deck it runs into overlap instead of leaving a gap.
function runs(samples, keep, into, grow = false) {
  let cur = [];
  const flush = () => {
    if (cur.length >= 2) {
      const mid = cur[cur.length >> 1];
      chunkOf(mid.x, mid.y)[into].push(cur);
    }
    cur = [];
  };
  for (let i = 0; i < samples.length; i++) {
    const s = samples[i];
    if (keep(s)) {
      if (grow && !cur.length && i > 0) cur.push(samples[i - 1]);
      cur.push(s);
      if (cur.length > 60) { flush(); cur.push(s); }
    } else {
      if (grow && cur.length) cur.push(s);
      flush();
    }
  }
  flush();
}

function buildTrackData() {
  const all = gridItems(map.railGrid).map((r) => r.pts).concat(map.countryRails || []);
  for (const pts of all) {
    if (pts.length < 2) continue;
    const samples = samplePolyline(pts);
    for (const s of samples) s.cls = classify(s.x, s.y, s.sx, s.sy, s.z);
    runs(samples, (s) => !s.cls, 'bed');
    runs(samples, (s) => s.cls !== 'hidden', 'rails');
    runs(samples, (s) => !s.water && s.z > 0.05 && s.z < DECK_Z, 'embank', true);
    runs(samples, (s) => s.water || s.z >= DECK_Z - 0.05, 'deck', true);
    let acc = 0;
    for (let i = 0; i < samples.length - 1; i++) {
      const a = samples[i], b = samples[i + 1];
      const L = Math.hypot(b.x - a.x, b.y - a.y);
      while (acc < L) {
        const t = acc / L;
        if (!a.cls && !b.cls) {
          const x = a.x + (b.x - a.x) * t, y = a.y + (b.y - a.y) * t;
          chunkOf(x, y).sleepers.push(x, y, Math.atan2(a.ty, a.tx), a.z + (b.z - a.z) * t + a.t + (b.t - a.t) * t);
        }
        acc += SLEEPER_STEP;
      }
      acc -= L;
    }
  }
}

const BED_PROFILE = [[-2.1, 0], [-1.4, 0.1], [1.4, 0.1], [2.1, 0]];

function bedGeometry(list) {
  const pos = [], idx = [];
  // a long run is cut in two at a shared sample (runs): the halves share its
  // vertices too, or the bed has a seam across it
  const at = new Map();
  for (const run of list) {
    const row = run.map((s) => {
      let v = at.get(s);
      if (v === undefined) {
        v = pos.length / 3;
        const nx = -s.sy, ny = s.sx;
        for (const [o, h] of BED_PROFILE) pos.push(s.x + nx * o, BED_Y + h + s.z, s.y + ny * o);
      }
      return v;
    });
    at.set(run[run.length - 1], row[row.length - 1]);
    for (let i = 0; i < run.length - 1; i++) {
      for (let k = 0; k < 3; k++) {
        const a = row[i] + k, b = a + 1, c = row[i + 1] + k, d = c + 1;
        idx.push(a, b, c, b, d, c);
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

function railGeometry(list) {
  const pos = [], col = [], idx = [];
  const w = 0.04;
  for (const run of list) {
    for (const side of [-1, 1]) {
      const base = pos.length / 3;
      for (const s of run) {
        const nx = -s.sy, ny = s.sx;
        const cx = s.x + nx * GAUGE_HALF * side, cy = s.y + ny * GAUGE_HALF * side;
        const lo = SLEEPER_TOP + s.z, hi = RAIL_TOP + s.z;
        const pts = [
          [cx - nx * w, lo, cy - ny * w, RAIL_SIDE_COLOR],
          [cx - nx * w, hi, cy - ny * w, RAIL_SIDE_COLOR],
          [cx - nx * w, hi, cy - ny * w, RAIL_TOP_COLOR],
          [cx + nx * w, hi, cy + ny * w, RAIL_TOP_COLOR],
          [cx + nx * w, hi, cy + ny * w, RAIL_SIDE_COLOR],
          [cx + nx * w, lo, cy + ny * w, RAIL_SIDE_COLOR],
        ];
        for (const [x, y, z, c] of pts) { pos.push(x, y, z); col.push(c.r, c.g, c.b); }
      }
      for (let i = 0; i < run.length - 1; i++) {
        for (const k of [0, 2, 4]) {
          const a = base + i * 6 + k, b = a + 1, c = a + 6, d = a + 7;
          idx.push(a, b, c, b, d, c);
        }
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

// Cross-section polylines (lateral offset, height) per sample; consecutive
// samples are stitched into strips. Profiles may be open (walls, slopes).
function embankProfile(s) {
  const top = BED_Y + s.z, foot = 2.1 + s.z * 1.3;
  return [[[-foot, 0.02], [-2.1, top]], [[2.1, top], [foot, 0.02]]];
}
// the cross-section closing an embankment's end (it is hollow under the bed)
function embankCap(s) {
  const top = BED_Y + s.z, foot = 2.1 + s.z * 1.3;
  return [[-foot, 0.02], [-2.1, top], [2.1, top], [foot, 0.02]];
}

// A trough: sides with a ledge out to the ballast bed's edge (or you look
// down past the bed into the deck), the bottom, and the parapets.
const LEDGE = 2.05;
function deckProfile(s) {
  const z = s.z, b = deckBottom(s), h = DECK_HALF, t = z + 0.025;
  return [
    [[-LEDGE, t], [-h, t], [-h, b], [h, b], [h, t], [LEDGE, t]],
    [[-h + 0.1, z + 1.15], [-h + 0.1, t]],
    [[h - 0.1, t], [h - 0.1, z + 1.15]],
  ];
}
function deckCap(s) {
  const t = s.z + 0.025, b = deckBottom(s), h = DECK_HALF;
  return [[-h, t], [-h, b], [h, b], [h, t]];
}
const deckBottom = (s) => s.z - (s.water && s.z < DECK_Z ? WATER_DECK_DEPTH : DECK_DEPTH);

// capOf: the convex cross-section closing both ends of every run
function stripGeometry(list, profileOf, capOf = null) {
  const pos = [], idx = [];
  for (const run of list) {
    if (capOf) {
      for (const [s, dir] of [[run[0], -1], [run[run.length - 1], 1]]) {
        const nx = -s.sy, ny = s.sx, base = pos.length / 3, cap = capOf(s);
        for (const [o, h] of cap) pos.push(s.x + nx * o, h, s.y + ny * o);
        for (let k = 1; k < cap.length - 1; k++) {
          if (dir > 0) idx.push(base, base + k, base + k + 1);
          else idx.push(base, base + k + 1, base + k);
        }
      }
    }
    const profiles = run.map(profileOf);
    for (let part = 0; part < profiles[0].length; part++) {
      const n = profiles[0][part].length;
      const base = pos.length / 3;
      run.forEach((s, k) => {
        const nx = -s.sy, ny = s.sx;
        for (const [o, h] of profiles[k][part]) pos.push(s.x + nx * o, h, s.y + ny * o);
      });
      for (let i = 0; i < run.length - 1; i++) {
        for (let j = 0; j < n - 1; j++) {
          const a = base + i * n + j, b = a + 1, c = a + n, d = c + 1;
          idx.push(a, b, c, b, d, c);
        }
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

function onCarRoad(x, y) {
  for (const road of map.roadsNear(x, y, 14)) {
    if (road.cat === 'foot') continue;
    const P = road.pts;
    for (let i = 0; i < P.length - 1; i++) {
      const ax = P[i][0], ay = P[i][1], dx = P[i + 1][0] - ax, dy = P[i + 1][1] - ay;
      const L2 = dx * dx + dy * dy || 1;
      const t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / L2));
      if (Math.hypot(ax + dx * t - x, ay + dy * t - y) < road.width / 2 + 2.2) return true;
    }
  }
  return false;
}

// Piers every ~15 m under the deck, never standing in a road; where the deck crosses a road an abutment pier stands on both sides (railvalley pierSpots).
function deckPiers(list) {
  const out = [];
  for (const run of list) {
    const y0Of = (b) => (b.water ? WATER_Y - 0.1 : 0);
    const spots = pierSpots(run, { low: (i) => deckBottom(run[i]) - y0Of(run[i]) < 0.4, blocked: (i) => onCarRoad(run[i].x, run[i].y) });
    for (const i of spots) {
      const b = run[i], y0 = y0Of(b);
      out.push({ x: b.x, y: b.y, angle: Math.atan2(b.sy, b.sx), y0, h: deckBottom(b) - y0, t: b.t || 0 });
    }
  }
  return out;
}

function buildChunk(c) {
  const group = new THREE.Group();
  if (c.bed.length) {
    const m = new THREE.Mesh(bedGeometry(c.bed), BALLAST_MAT);
    m.receiveShadow = true;
    group.add(m);
  }
  if (c.rails.length) {
    const m = new THREE.Mesh(railGeometry(c.rails), RAIL_MAT);
    m.receiveShadow = true;
    group.add(m);
  }
  if (c.embank.length) {
    const m = new THREE.Mesh(stripGeometry(c.embank, embankProfile, embankCap), EMBANK_MAT);
    m.receiveShadow = true;
    group.add(m);
  }
  if (c.deck.length) {
    const m = new THREE.Mesh(stripGeometry(c.deck, deckProfile, deckCap), DECK_MAT);
    m.receiveShadow = true;
    m.castShadow = true;
    group.add(m);
    const piers = deckPiers(c.deck);
    if (piers.length) {
      const inst = new THREE.InstancedMesh(PIER_GEO, DECK_MAT, piers.length);
      const o = new THREE.Object3D();
      piers.forEach((p, i) => {
        o.position.set(p.x, p.y0 + p.t, p.y);
        o.rotation.set(0, -p.angle, 0);
        o.scale.set(1, p.h, 1);
        o.updateMatrix();
        inst.setMatrixAt(i, o.matrix);
        // solid for whatever passes underneath: 3.4 m across the track, 0.9 m along it
        if (!c.colliders) addStaticCollider('pier', p.x, p.y, 0.45, 1.25, p.angle + Math.PI / 2, p.y0 < 0, p.y0 + p.t + p.h);
      });
      inst.castShadow = true;
      inst.computeBoundingSphere();
      group.add(inst);
    }
  }
  c.colliders = true;
  // #269: the strips were built over the ground under them; lifted onto the relief vertex by vertex (nothing to do in the flat world)
  if (railGroundOn()) for (const m of group.children) if (m.isMesh && !m.isInstancedMesh) liftGeometry(m.geometry, (x, z) => railGroundAt(x, z));
  const n = c.sleepers.length / 4;
  if (n) {
    const inst = new THREE.InstancedMesh(SLEEPER_GEO, SLEEPER_MAT, n);
    const o = new THREE.Object3D();
    for (let i = 0; i < n; i++) {
      o.position.set(c.sleepers[i * 4], SLEEPER_TOP - 0.05 + c.sleepers[i * 4 + 3], c.sleepers[i * 4 + 1]);
      o.rotation.set(0, -c.sleepers[i * 4 + 2], 0);
      o.updateMatrix();
      inst.setMatrixAt(i, o.matrix);
    }
    inst.receiveShadow = true;
    inst.computeBoundingSphere();
    group.add(inst);
  }
  return group;
}

// golf3-p27: de lus over alle chunks van het spoornet draait niet elk beeld: pas als de focus RAIL_SYNC_MOVE_M bewoog, de kijkafstand
// veranderde, er nog chunks wachten of een gloeiende chunk zijn afkoeltijd nadert. Chunks die RAIL_COOL_S buiten bereik waren komen
// vrij (geometrie weg uit het geheugen); de botsers van de pijlers blijven en komen niet dubbel terug.
let syncAt = null, syncPending = false, syncView = 0, syncT = 0;
function disposeChunk(c) {
  scene.remove(c.group);
  c.group.traverse((o) => { if (o.isInstancedMesh) o.dispose(); else if (o.isMesh && o.geometry) o.geometry.dispose(); });
  c.group = null; c.coldSince = 0;
  railChunkStats.disposed++;
}
function syncChunks(px, py) {
  const now = performance.now();
  if (syncAt && !syncPending && VIEW === syncView && Math.abs(px - syncAt.x) < RAIL_SYNC_MOVE_M && Math.abs(py - syncAt.y) < RAIL_SYNC_MOVE_M && now - syncT < 1000) { railChunkStats.skipped++; return; }
  syncAt = { x: px, y: py }; syncView = VIEW; syncT = now;
  const todo = [];
  for (const c of chunks.values()) {
    const want = railChunkWanted(c.x, c.y, px, py, VIEW);
    if (want && !c.group) todo.push(c);
    if (c.group) {
      c.group.visible = want;
      if (want) c.coldSince = 0;
      else if (!c.coldSince) c.coldSince = now;
      else if (railChunkCooled(c.coldSince, now)) disposeChunk(c);
    }
  }
  // #651: nearest first en een tijdsbudget (minstens één per frame), zodat één
  // dure chunk het frame niet meer dan het budget laat overschrijden.
  if (todo.length > 1) todo.sort((a, b) => Math.hypot(a.x - px, a.y - py) - Math.hypot(b.x - px, b.y - py));
  const t0 = performance.now();
  let made = 0;
  for (const c of todo) {
    if (!railChunkAllowed(t0, performance.now(), made)) break;
    c.group = buildChunk(c); scene.add(c.group); made++;
  }
  syncPending = todo.length > made;
  railChunkStats.frames++;
  railChunkStats.chunks += made;
  railChunkStats.maxChunks = Math.max(railChunkStats.maxChunks, made);
  railChunkStats.lastMs = performance.now() - t0;
}

// A cutscene is about to show (x, y): build the track chunks round it now
// (hidden until the camera focus is there), so the first frame has rails.
export function prewarmRailAt(x, y) {
  if (!scene) return;
  syncAt = null;
  crossingSyncAt = null;
  if (trackBuilt) {
    for (const c of chunks.values()) {
      if (c.group || Math.abs(c.x - x) > CHUNK || Math.abs(c.y - y) > CHUNK) continue;
      c.group = buildChunk(c);
      c.group.visible = false;
      scene.add(c.group);
    }
  }
  for (const c of getLevelCrossings()) {
    if (crossingViews.has(c) || Math.abs(c.x - x) > VIEW || Math.abs(c.y - y) > VIEW) continue;
    const view = buildCrossingView(c);
    view.group.visible = false;
    view.zT = 0;
    scene.add(view.group);
    crossingViews.set(c, view);
  }
}

// ---------------------------------------------------------------- crossings
function stripeTexture() {
  const cv = document.createElement('canvas');
  cv.width = 64; cv.height = 8;
  const g = cv.getContext('2d');
  for (let i = 0; i < 8; i++) { g.fillStyle = i % 2 ? kleur(0xffffff) : kleur(0xd4202a); g.fillRect(i * 8, 0, 8, 8); }
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = THREE.RepeatWrapping;
  return t;
}
function crossTexture() {
  const cv = document.createElement('canvas');
  cv.width = 64; cv.height = 12;
  const g = cv.getContext('2d');
  g.fillStyle = kleur(0xd4202a); g.fillRect(0, 0, 64, 12);
  g.fillStyle = kleur(0xffffff); g.fillRect(3, 3, 58, 6);
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

const POST_MAT = new THREE.MeshLambertMaterial({ color: dsWereld(0xe8e8e2) });
const DARK_MAT = new THREE.MeshLambertMaterial({ color: dsWereld(0x1a1b1d) });
let BOOM_MAT = null;
let CROSS_MAT = null;
const LAMP_ON = new THREE.MeshBasicMaterial({ color: dsWereld(0xff2a1a) });
const LAMP_OFF = new THREE.MeshBasicMaterial({ color: dsWereld(0x3a0d0a) });
export const CROSSING_LAMPS = { on: LAMP_ON, off: LAMP_OFF };
const POST_GEO = new THREE.CylinderGeometry(0.07, 0.07, 3.3, 8);
const LAMP_GEO = new THREE.CircleGeometry(0.13, 14);
const BACK_GEO = new THREE.BoxGeometry(0.06, 0.4, 0.95);
const CROSS_GEO = new THREE.BoxGeometry(0.03, 0.2, 1.25);
const MOTOR_GEO = new THREE.BoxGeometry(0.45, 0.9, 0.4);
// De kap boven elk rood licht van de overwegpaal (zoals bij een verkeerslicht: tegen het zonlicht, het licht blijft zichtbaar),
// en de belkast met de toeter eronder: eenvoudige dozen, geen aparte draw per lamp.
const HOOD_GEO = new THREE.BoxGeometry(0.16, 0.02, 0.3).translate(0.15, 2.3 + 0.17, 0);
const BELL_GEO = new THREE.BoxGeometry(0.2, 0.26, 0.2).translate(0.11, 1.8, 0);
const HORN_GEO = new THREE.ConeGeometry(0.09, 0.16, 8).rotateZ(-Math.PI / 2).translate(0.25, 1.8, 0);
const BAND_GEO = new THREE.CylinderGeometry(0.078, 0.078, 0.32, 8).translate(0, 1.2, 0);
const BAND_MAT = new THREE.MeshLambertMaterial({ color: dsWereld(0xd4202a) });

// De bakens voor een overweg buiten de bebouwde kom (#1712, RVV J11-onderbord): een wit bord met 3, 2 of 1 rode schuine
// strepen op 240, 160 en 80 m (stad_spoor.mjs buildLevelCrossings legt ze langs de weg). Eén geometrie, drie materialen.
const BEACON_GEO = new THREE.BoxGeometry(0.04, 1.3, 0.36).translate(0, 0.95, 0);
const PANEL_GEO = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
for (const g of [POST_GEO, LAMP_GEO, BACK_GEO, CROSS_GEO, MOTOR_GEO, HOOD_GEO, BELL_GEO, HORN_GEO, BAND_GEO, BEACON_GEO, PANEL_GEO]) {
  g.userData.shared = true;
}
const boomGeos = new Map();
function cachedBoomGeo(boomLen) {
  const q = Math.max(0.5, Math.round(boomLen * 100) / 100); // per centimeter: de boom is precies zo lang als voorheen
  let g = boomGeos.get(q);
  if (g) return g;
  g = new THREE.BoxGeometry(q, 0.09, 0.07);
  g.translate(q / 2 + 0.1, 0, 0);
  const uv = g.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setX(i, uv.getX(i) * q / 2.4);
  g.userData.shared = true;
  boomGeos.set(q, g);
  return g;
}
const beaconMats = new Map();
function beaconMat(n) {
  let m = beaconMats.get(n);
  if (m) return m;
  const cv = document.createElement('canvas');
  cv.width = 32; cv.height = 128;
  const g = cv.getContext('2d');
  g.fillStyle = '#f4f4f0'; g.fillRect(0, 0, 32, 128);
  g.fillStyle = '#d4202a';
  for (let k = 0; k < n; k++) { const y0 = 16 + k * 36; g.beginPath(); g.moveTo(0, y0 + 14); g.lineTo(32, y0); g.lineTo(32, y0 + 14); g.lineTo(0, y0 + 28); g.closePath(); g.fill(); }
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  m = new THREE.MeshLambertMaterial({ map: t });
  beaconMats.set(n, m);
  return m;
}

function ensureCrossingMats() {
  if (!BOOM_MAT) BOOM_MAT = new THREE.MeshLambertMaterial({ map: stripeTexture() });
  if (!CROSS_MAT) CROSS_MAT = new THREE.MeshLambertMaterial({ map: crossTexture() });
}

// One approach of a level crossing: Andreas cross, two red lights side by side with hoods, bell and half barrier,
// right of the traffic it faces. Exported for the overview page (.scr/wegmeubilair) and the geometry test.
export function buildApproach(r, sign, side = 1, full = true) {
  ensureCrossingMats();
  // sign +1: traffic travels along the road's own direction and meets the
  // track at t0; sign -1: travels against it and meets it at t1.
  const ux = r.ux * sign, uy = r.uy * sign;
  const rx = -uy * side, ry = ux * side; // side -1: het tweede paar lichten aan de overkant (voor de tegenliggers) en de tweede boom
  const tEdge = sign > 0 ? r.t0 - 3.4 : r.t1 + 3.4;
  const half = r.width / 2;
  const small = r.cat === 'cycle' || r.cat === 'foot';
  const px = r.x + r.ux * tEdge + rx * (half + 0.55);
  const py = r.y + r.uy * tEdge + ry * (half + 0.55);
  const boomLen = (r.oneway || small ? r.width : half) + 0.3;

  const root = new THREE.Group();
  root.position.set(px, 0, py);
  const facing = new THREE.Group();
  facing.rotation.y = -Math.atan2(-uy, -ux); // local +X faces oncoming traffic
  root.add(facing);
  const post = new THREE.Mesh(POST_GEO, POST_MAT);
  post.position.y = 1.65;
  facing.add(post);
  const back = new THREE.Mesh(BACK_GEO, DARK_MAT);
  back.position.set(0.05, 2.3, 0);
  facing.add(back);
  for (const z of [-0.26, 0.26]) {
    const hood = new THREE.Mesh(HOOD_GEO, DARK_MAT);
    hood.position.z = z;
    facing.add(hood);
  }
  facing.add(new THREE.Mesh(BELL_GEO, DARK_MAT));
  facing.add(new THREE.Mesh(HORN_GEO, POST_MAT));
  facing.add(new THREE.Mesh(BAND_GEO, BAND_MAT));
  const lamps = [];
  for (const z of [-0.26, 0.26]) {
    const lamp = new THREE.Mesh(LAMP_GEO, LAMP_OFF);
    lamp.position.set(0.085, 2.3, z);
    lamp.rotation.y = Math.PI / 2;
    facing.add(lamp);
    lamps.push(lamp);
  }
  for (const a of [Math.PI / 4, -Math.PI / 4]) {
    const board = new THREE.Mesh(CROSS_GEO, CROSS_MAT);
    board.position.set(0.06, 2.95, 0);
    board.rotation.x = a;
    facing.add(board);
  }

  if (!full) return { root, lamps, pivot: new THREE.Group() };
  const boomFrame = new THREE.Group();
  boomFrame.rotation.y = -Math.atan2(-ry, -rx); // local +X points across the road
  root.add(boomFrame);
  const motor = new THREE.Mesh(MOTOR_GEO, POST_MAT);
  motor.position.set(0, 0.45, 0.3);
  boomFrame.add(motor);
  const pivot = new THREE.Group();
  pivot.position.set(0, 0.95, 0.3);
  boomFrame.add(pivot);
  const boomGeo = new THREE.BoxGeometry(boomLen, 0.09, 0.07);
  boomGeo.translate(boomLen / 2 + 0.1, 0, 0);
  const uv = boomGeo.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setX(i, uv.getX(i) * boomLen / 2.4);
  const boom = new THREE.Mesh(boomGeo, BOOM_MAT);
  pivot.add(boom);
  pivot.rotation.z = 1.45;
  return { root, lamps, pivot };
}

const Y_AXIS = new THREE.Vector3(0, 1, 0);
const X_AXIS = new THREE.Vector3(1, 0, 0);
const ONE_SCALE = new THREE.Vector3(1, 1, 1);
const _mergeVec = new THREE.Vector3();
const _mergeNormalMat = new THREE.Matrix3();
const _mergePos = new THREE.Vector3();
const _mergeQuat = new THREE.Quaternion();
const _mergeScale = new THREE.Vector3();
const _mergeMat = new THREE.Matrix4();
const _baseMat = new THREE.Matrix4();
const _localMat = new THREE.Matrix4();
const _partMat = new THREE.Matrix4();

function appendGeometry(bucket, geo, matrix) {
  const posAttr = geo.attributes.position;
  const norAttr = geo.attributes.normal;
  const uvAttr = geo.attributes.uv;
  const idx = geo.index;
  const count = idx ? idx.count : posAttr.count;
  const start = bucket.pos.length / 3;
  _mergeNormalMat.getNormalMatrix(matrix);
  for (let i = 0; i < count; i++) {
    const vi = idx ? idx.getX(i) : i;
    _mergeVec.fromBufferAttribute(posAttr, vi).applyMatrix4(matrix);
    bucket.pos.push(_mergeVec.x, _mergeVec.y, _mergeVec.z);
    if (norAttr) {
      _mergeVec.fromBufferAttribute(norAttr, vi).applyMatrix3(_mergeNormalMat).normalize();
      bucket.nor.push(_mergeVec.x, _mergeVec.y, _mergeVec.z);
    }
    if (uvAttr) bucket.uv.push(uvAttr.getX(vi), uvAttr.getY(vi));
  }
  return { start, end: bucket.pos.length / 3 };
}

function finishMergedBucket(group, bucket, material, receiveShadow = false) {
  if (!bucket.pos.length) return null;
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(bucket.pos, 3));
  if (bucket.nor.length) geo.setAttribute('normal', new THREE.Float32BufferAttribute(bucket.nor, 3));
  if (bucket.uv.length) geo.setAttribute('uv', new THREE.Float32BufferAttribute(bucket.uv, 2));
  const mesh = new THREE.Mesh(geo, material);
  mesh.receiveShadow = receiveShadow;
  group.add(mesh);
  bucket.geo = geo;
  return mesh;
}

function applyCrossingHeight(view) {
  const { c } = view;
  if (!((c.prov || (map && map.terrainOn)) && map && map.groundHeightAt)) return;
  const z0 = map.groundHeightAt(c.x, c.y, map.terrainOn ? map.terrainAt(c.x, c.y) : 0) || 0;
  view.group.position.y = z0;
  if (view.beacons) {
    for (const b of view.beacons) {
      const y = (map.groundHeightAt(b.x, b.z, z0) || z0) - z0;
      if (y === b.y) continue;
      const dy = y - b.y;
      const pos = b.geo.attributes.position;
      for (let i = b.start; i < b.end; i++) pos.setY(i, pos.getY(i) + dy);
      pos.needsUpdate = true;
      b.geo.computeBoundingSphere();
      b.y = y;
    }
  }
}

export function buildCrossingView(c) {
  ensureCrossingMats();
  const group = new THREE.Group();
  const parts = [];
  const buckets = new Map();
  let beaconEntries = null;
  const bucketOf = (material) => {
    let b = buckets.get(material);
    if (!b) { b = { pos: [], nor: [], uv: [], geo: null }; buckets.set(material, b); }
    return b;
  };
  const addApproachParts = (r, sign, side = 1, full = true, noBoom = false, noLight = false) => {
    const ux = r.ux * sign, uy = r.uy * sign;
    const rx = -uy * side, ry = ux * side;
    const tEdge = sign > 0 ? r.t0 - 3.4 : r.t1 + 3.4;
    const half = r.width / 2;
    const small = r.cat === 'cycle' || r.cat === 'foot';
    const px = r.x + r.ux * tEdge + rx * (half + 0.55);
    const py = r.y + r.uy * tEdge + ry * (half + 0.55);
    const boomLen = (r.oneway || small ? r.width : half) + 0.3;

    const facingYaw = -Math.atan2(-uy, -ux);
    _mergePos.set(px, 0, py);
    _mergeQuat.setFromAxisAngle(Y_AXIS, facingYaw);
    _baseMat.compose(_mergePos, _mergeQuat, ONE_SCALE);

    appendGeometry(bucketOf(POST_MAT), POST_GEO, _partMat.copy(_baseMat).multiply(_localMat.makeTranslation(0, 1.65, 0)));
    appendGeometry(bucketOf(DARK_MAT), BACK_GEO, _partMat.copy(_baseMat).multiply(_localMat.makeTranslation(0.05, 2.3, 0)));
    for (const z of [-0.26, 0.26]) {
      appendGeometry(bucketOf(DARK_MAT), HOOD_GEO, _partMat.copy(_baseMat).multiply(_localMat.makeTranslation(0, 0, z)));
    }
    appendGeometry(bucketOf(DARK_MAT), BELL_GEO, _baseMat);
    appendGeometry(bucketOf(POST_MAT), HORN_GEO, _baseMat);
    appendGeometry(bucketOf(BAND_MAT), BAND_GEO, _baseMat);
    for (const a of [Math.PI / 4, -Math.PI / 4]) {
      _mergePos.set(0.06, 2.95, 0);
      _mergeQuat.setFromAxisAngle(X_AXIS, a);
      _localMat.compose(_mergePos, _mergeQuat, ONE_SCALE);
      appendGeometry(bucketOf(CROSS_MAT), CROSS_GEO, _partMat.copy(_baseMat).multiply(_localMat));
    }

    const lamps = [];
    for (const z of [-0.26, 0.26]) {
      const lamp = new THREE.Mesh(LAMP_GEO, LAMP_OFF);
      _mergeVec.set(0.085, 2.3, z).applyMatrix4(_baseMat);
      lamp.position.copy(_mergeVec);
      lamp.rotation.y = facingYaw + Math.PI / 2;
      group.add(lamp);
      lamps.push(lamp);
    }

    let pivot = null;
    if (full) {
      const boomYaw = -Math.atan2(-ry, -rx);
      _mergePos.set(px, 0, py);
      _mergeQuat.setFromAxisAngle(Y_AXIS, boomYaw);
      _baseMat.compose(_mergePos, _mergeQuat, ONE_SCALE);
      appendGeometry(bucketOf(POST_MAT), MOTOR_GEO, _partMat.copy(_baseMat).multiply(_localMat.makeTranslation(0, 0.45, 0.3)));
      if (!noBoom) {
        pivot = new THREE.Group();
        _mergeVec.set(0, 0.95, 0.3).applyMatrix4(_baseMat);
        pivot.position.copy(_mergeVec);
        pivot.rotation.set(0, boomYaw, 1.45);
        pivot.add(new THREE.Mesh(cachedBoomGeo(boomLen), BOOM_MAT));
        group.add(pivot);
      }
    }
    parts.push({ lamps, pivot, noBoom, noLight });
  };

  for (const r of c.roads) {
    const len = r.t1 - r.t0 + 3.2;
    _mergePos.set(r.cx, 0.045, r.cy);
    _mergeQuat.setFromAxisAngle(Y_AXIS, -r.angle);
    _mergeScale.set(len, 1, r.width);
    _mergeMat.compose(_mergePos, _mergeQuat, _mergeScale);
    appendGeometry(bucketOf(PANEL_MAT), PANEL_GEO, _mergeMat);
    for (const [bx, by, bh, n] of r.beacons || []) {
      const bucket = bucketOf(beaconMat(n));
      _mergePos.set(bx, 0, by);
      _mergeQuat.setFromAxisAngle(Y_AXIS, -bh);
      _mergeMat.compose(_mergePos, _mergeQuat, ONE_SCALE);
      const range = appendGeometry(bucket, BEACON_GEO, _mergeMat);
      (beaconEntries || (beaconEntries = [])).push({ bucket, start: range.start, end: range.end, x: bx, z: by, y: 0 });
    }
    const noBoom = !crossingHasBoom(r);
    const noLight = !crossingHasLight(r);
    for (const sign of r.oneway ? [1] : [1, -1]) addApproachParts(r, sign, 1, true, noBoom, noLight);
  }
  // Opposite-side repeaters and full barriers follow boomsOf order in railway.js (right booms, then left booms).
  for (const full of [true, false]) {
    for (const r of c.roads) {
      if (!crossingLeftUnit(r) || crossingFullBarrier(r) !== full) continue;
      for (const sign of [1, -1]) addApproachParts(r, sign, -1, full, false, false);
    }
  }
  for (const [material, bucket] of buckets) {
    finishMergedBucket(group, bucket, material, material === PANEL_MAT);
  }
  const beacons = beaconEntries ? beaconEntries.map((b) => ({ geo: b.bucket.geo, start: b.start, end: b.end, x: b.x, z: b.z, y: 0 })) : null;
  const view = { c, group, parts, beacons, zT: 60, coldSince: 0 };
  applyCrossingHeight(view);
  return view;
}

let crossingSyncAt = null, crossingSyncView = 0, crossingSyncT = 0;
function disposeCrossing(view) {
  if (!view.group) return;
  view.group.removeFromParent();
  view.group.traverse((o) => {
    if (o.isMesh && o.geometry && !o.geometry.userData.shared) o.geometry.dispose();
  });
  view.group = null;
  view.parts = null;
  view.beacons = null;
  view.coldSince = 0;
}

function updateCrossings(px, py, night) {
  const all = getLevelCrossings();
  if (!all.length && !crossingViews.size) return;
  const now = performance.now();
  const shouldSync = !crossingSyncAt || VIEW !== crossingSyncView || Math.abs(px - crossingSyncAt.x) >= RAIL_SYNC_MOVE_M || Math.abs(py - crossingSyncAt.y) >= RAIL_SYNC_MOVE_M || now - crossingSyncT >= 1000;
  if (shouldSync) {
    crossingSyncAt = { x: px, y: py };
    crossingSyncView = VIEW;
    crossingSyncT = now;
    for (const c of all) {
      const near = Math.abs(c.x - px) < VIEW && Math.abs(c.y - py) < VIEW;
      let view = crossingViews.get(c);
      if (near) {
        if (!view) {
          view = buildCrossingView(c);
          scene.add(view.group);
          crossingViews.set(c, view);
        }
        view.group.visible = true;
        view.coldSince = 0;
      } else if (view) {
        view.group.visible = false;
        if (!view.coldSince) view.coldSince = now;
        else if (railChunkCooled(view.coldSince, now)) {
          disposeCrossing(view);
          crossingViews.delete(c);
        }
      }
    }
  }
  LAMP_ON.color.setHex(0xff2a1a).multiplyScalar(1 + 2.5 * night);
  for (const view of crossingViews.values()) {
    if (!view.group.visible) continue;
    const { c } = view;
    if ((c.prov || (map && map.terrainOn)) && map && map.groundHeightAt && (view.zT -= 1) <= 0) {
      view.zT = 60;
      applyCrossingHeight(view);
    }
    const phase = c.warn ? Math.floor(c.flash * 1.9) % 2 : -1;
    const ease = c.boom * c.boom * (3 - 2 * c.boom);
    view.parts.forEach((p, i) => {
      if (p.pivot) {
        p.pivot.visible = !p.noBoom && !(c.snapped && c.snapped[i]);
        p.pivot.rotation.z = 1.45 * (1 - ease);
      }
      p.lamps[0].material = phase === 0 && !p.noLight ? LAMP_ON : LAMP_OFF;
      p.lamps[1].material = phase === 1 && !p.noLight ? LAMP_ON : LAMP_OFF;
    });
  }
}

// ---------------------------------------------------------------- trains
const matCache = new Map();
function mat(color, opts = {}) {
  const key = color + JSON.stringify(opts);
  let m = matCache.get(key);
  if (!m) { m = new THREE.MeshStandardMaterial({ color, roughness: 0.55, metalness: 0.15, ...opts }); matCache.set(key, m); }
  return m;
}
const GLASS_MAT = new THREE.MeshStandardMaterial({ color: dsWereld(0x1c2631), roughness: 0.2, metalness: 0.4, emissive: 0xffe2a8, emissiveIntensity: 0 });
// De glasbanden van de salon (#847): doorzichtig, zodat het interieur van een nabije trein door de ramen te zien is.
// De voorruit van de cabine en het glas van de tussenmodule houden GLASS_MAT (die hoeven niet doorzichtig te zijn).
const SALOON_GLASS = new THREE.MeshStandardMaterial({
  color: dsWereld(0x20303c), roughness: 0.25, metalness: 0.3, transparent: true, opacity: 0.5, depthWrite: false,
  emissive: 0xffe2a8, emissiveIntensity: 0,
});
const HEAD_MAT = new THREE.MeshBasicMaterial({ color: dsWereld(0xfff6dc) });
const TAIL_MAT = new THREE.MeshBasicMaterial({ color: dsWereld(0xff1a10) });
const LAMP_DARK = new THREE.MeshBasicMaterial({ color: dsWereld(0x33302c) });

function box(group, w, h, d, material, x, y, z = 0) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
  m.position.set(x, y, z);
  group.add(m);
  return m;
}

// Een handvol dozen als één mesh (#847): de rompzijkanten en de glasbanden van een wagen kosten zo één draw call per
// stuk in plaats van tien. Wordt alleen bij het bouwen van een wagen gebruikt, niet per frame.
function mergedMesh(group, parts, material) {
  const pos = [], nor = [], uv = [];
  const m = new THREE.Matrix4();
  for (const [w, h, d, x, y, z] of parts) {
    const b = new THREE.BoxGeometry(w, h, d);
    b.applyMatrix4(m.makeTranslation(x, y, z));
    const g = b.index ? b.toNonIndexed() : b;
    const p = g.attributes.position.array, n = g.attributes.normal.array, u = g.attributes.uv.array;
    for (let i = 0; i < p.length; i++) pos.push(p[i]);
    for (let i = 0; i < n.length; i++) nor.push(n[i]);
    for (let i = 0; i < u.length; i++) uv.push(u[i]);
    if (g !== b) g.dispose();
    b.dispose();
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  const mesh = new THREE.Mesh(geo, material);
  group.add(mesh);
  return mesh;
}

// Local +X runs along the track (towards increasing route arc length).
const DARK = () => mat(0x26282c, { roughness: 0.85 });
const ROOF = () => mat(0x9a9da1, { roughness: 0.7 });

function addCab(g, cfg, end, x0, H, W, lamps) {
  // x0: where the body ends; the cab fills x0 .. x0 + end * NOSE. Lower
  // half in the nose colour, windscreen block above it set back by a
  // per-type amount so the front reads raked (GTW) or blunt (VIRM, WINK).
  const NOSE = cfg.front === 'virm' ? 1.9 : 1.6;
  const tip = x0 + end * NOSE;
  const floor = cfg.front === 'virm' ? 0.55 : 0.7;
  const sill = cfg.front === 'virm' ? 2.35 : 1.75;
  const setback = cfg.front === 'gtw' ? 0.65 : cfg.front === 'virm' ? 0.2 : 0.12;
  const lower = box(g, NOSE, sill - floor, W - 0.08, mat(cfg.nose), x0 + end * NOSE / 2, (floor + sill) / 2);
  lower.castShadow = true;
  const glassLen = NOSE - setback;
  const top = H - 0.3;
  box(g, glassLen, top - sill, W - 0.16, GLASS_MAT, x0 + end * glassLen / 2, (sill + top) / 2);
  box(g, glassLen, 0.3, W - 0.2, mat(cfg.front === 'virm' ? cfg.nose : cfg.body), x0 + end * glassLen / 2, top + 0.15);
  if (cfg.front === 'gtw') {
    // sloping bonnet between the sill and the set-back windscreen
    const bonnet = box(g, setback * 1.25, 0.08, W - 0.2, mat(cfg.nose), tip - end * setback / 2, sill + 0.2);
    bonnet.rotation.z = -end * 0.55;
  }
  box(g, 0.06, 0.3, W - 0.12, mat(cfg.accent), tip + end * 0.02, cfg.front === 'virm' ? 1.05 : 1.25);
  if (cfg.front === 'virm') box(g, 0.06, 0.12, W - 0.12, mat(cfg.stripe), tip + end * 0.02, 1.45);
  box(g, 0.45, 0.45, W - 0.5, DARK(), tip - end * 0.15, 0.5);
  lamps[end] = [];
  for (const z of [-0.92, 0.92]) lamps[end].push(box(g, 0.06, 0.16, 0.36, LAMP_DARK, tip + end * 0.04, cfg.front === 'virm' ? 1.75 : 1.55, z));
}

// Goods train (story): a diesel loco with a cab at both ends, and flats
// with a low deck (railway.js FLAT_DECK_Z) that a car can ride on.
function buildLoco(cfg, seg) {
  const g = new THREE.Group();
  const L = seg.len, H = cfg.height, W = TRAIN_HALF_WIDTH * 2;
  const NOSE = 1.6, x1 = L / 2 - NOSE, x0 = -L / 2 + NOSE, floor = 0.9;
  box(g, L - 0.4, 0.45, W - 0.3, DARK(), 0, floor - 0.12);
  for (const e of [-1, 1]) box(g, 3.2, 0.7, 2.2, DARK(), e * (L / 2 - 3), 0.45);
  const shell = box(g, x1 - x0, H - floor - 0.25, W - 0.2, mat(cfg.body), 0, floor + (H - floor - 0.25) / 2);
  shell.castShadow = true;
  box(g, x1 - x0, 0.3, W - 0.17, mat(cfg.stripe), 0, floor + 0.55);
  for (const side of [-1, 1]) {
    for (let k = 0; k < 4; k++) box(g, 1.5, 0.9, 0.04, DARK(), x0 + 1.4 + k * (x1 - x0 - 2.8) / 3, H - 1.5, side * ((W - 0.2) / 2 + 0.01));
  }
  box(g, x1 - x0 - 0.6, 0.25, W - 0.6, ROOF(), 0, H - 0.1);
  const lamps = {};
  addCab(g, cfg, 1, x1, H, W, lamps);
  addCab(g, cfg, -1, x0, H, W, lamps);
  g.userData.lamps = lamps;
  return g;
}

function buildFlat(cfg, seg) {
  const g = new THREE.Group();
  const L = seg.len, W = TRAIN_HALF_WIDTH * 2 - 0.1, deck = FLAT_DECK_Z;
  const rust = mat(0x5e4331, { roughness: 0.9 });
  for (const e of [-1, 1]) box(g, 2.6, 0.7, 2.1, DARK(), e * (L / 2 - 2.2), 0.45);
  box(g, L, 0.36, W, rust, 0, deck - 0.18).castShadow = true;
  box(g, L - 0.2, 0.05, W - 0.5, mat(0x3b3f44, { roughness: 0.95 }), 0, deck + 0.02);
  for (const side of [-1, 1]) {
    box(g, L, 0.12, 0.1, mat(cfg.stripe), 0, deck + 0.2, side * (W / 2 - 0.05));
    for (let k = 0; k < 6; k++) box(g, 0.1, 0.45, 0.1, rust, -L / 2 + 0.6 + k * (L - 1.2) / 5, deck + 0.22, side * (W / 2 - 0.05));
  }
  g.userData.lamps = {};
  return g;
}

// Voor scripts/trein_lod_test.mjs: de romp van één wagen, precies zoals buildTrainView die bouwt.
export function buildCar(cfg, seg) {
  if (seg.kind === 'loco') return buildLoco(cfg, seg);
  if (seg.kind === 'flat') return buildFlat(cfg, seg);
  return buildPassengerCar(cfg, seg);
}

// Het rijtuig en de tussenmodule komen uit vehicle_train.js (24-11): één romp met vertexkleuren, het doorzichtige salonglas en het
// cabineglas; hier komen de lampen (die per frame van materiaal wisselen), de donkere vuller achter de ruiten en de schaduw bij.
const BODY_VC = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, metalness: 0.15 });
BODY_VC.userData.shared = true;
const carGeos = new Map();
// Eén geometrie met materiaalgroepen als losse geometrieën per groep (null als een groep leeg is).
function splitGroups(geo) {
  const out = [null, null, null];
  const attrs = Object.keys(geo.attributes);
  for (const gr of geo.groups) {
    const g = new THREE.BufferGeometry();
    for (const a of attrs) {
      const src = geo.attributes[a], n = src.itemSize;
      const arr = new src.array.constructor(src.array.buffer.slice(gr.start * n * src.array.BYTES_PER_ELEMENT, (gr.start + gr.count) * n * src.array.BYTES_PER_ELEMENT));
      g.setAttribute(a, new THREE.BufferAttribute(arr, n, src.normalized));
    }
    out[gr.materialIndex] = g;
  }
  return out;
}
function buildPassengerCar(cfg, seg) {
  const key = `${cfg.front}|${cfg.body}|${cfg.stripe}|${seg.kind}|${seg.len}|${seg.cab || 0}`;
  let e = carGeos.get(key);
  if (!e) { e = buildCarGeometry(cfg, seg, TRAIN_HALF_WIDTH); e.parts = splitGroups(e.geo); e.lod1 = splitGroups(buildCarGeometry(cfg, seg, TRAIN_HALF_WIDTH, true).geo)[0]; if (e.lod1) e.lod1.userData.shared = true; for (const p of e.parts) if (p) p.userData.shared = true; carGeos.set(key, e); }
  const g = new THREE.Group();
  // drie meshes (romp met vertexkleuren, doorzichtig salonglas, cabineglas): het glas heeft een eigen materiaal en volgorde
  [BODY_VC, SALOON_GLASS, GLASS_MAT].forEach((material, i) => {
    if (!e.parts[i]) return;
    const mesh = new THREE.Mesh(e.parts[i], material);
    mesh.castShadow = i === 0;
    // niveau 1 van het centrale systeem: een eigen, eenvoudig gebouwde romp (vehicle_train.js, simple) van ca. 1000 tot 1500 driehoeken
    if (i === 0 && e.lod1) mesh.userData.lodRomp = e.lod1;
    g.add(mesh);
  });
  const L = seg.len, H = cfg.height, W = TRAIN_HALF_WIDTH * 2, NOSE = cfg.front === 'virm' ? 1.9 : 1.6;
  const x1 = L / 2 - (seg.cab === 1 ? NOSE : 0), x0 = -L / 2 + (seg.cab === -1 ? NOSE : 0), bl = x1 - x0, bx = (x0 + x1) / 2;
  const floor = cfg.doubleDeck ? 0.5 : 0.7, top = H - 0.2;
  // de donkere vuller: zonder LOD-interieur kijk je door de ramen een donkere, dichte salon in (uit zodra dat interieur er staat)
  const filler = box(g, bl - 0.16, top - floor - 0.16, W - 0.16, DARK(), bx, floor + (top - floor) / 2);
  filler.castShadow = false;
  g.userData.interiorFiller = filler;
  const lamps = {};
  for (const l of e.lampen) (lamps[l.end] || (lamps[l.end] = [])).push(box(g, 0.06, 0.16, 0.36, LAMP_DARK, l.x, l.y, l.z));
  g.userData.lamps = lamps;
  return g;
}

// F4n (#1460): het centrale LOD-systeem schakelt elke frame elke mesh van een wagen die het kent (lodkit3d.js updateLodObjects zet
// niveau 0 weer zichtbaar). De donkere vuller hoort daar niet bij: die zette het zo elke frame terug over het LOD-interieur, en
// van buiten bleven de ramen zwart (al vóór 0.70). Zonder vuller aanmelden; zijn zichtbaarheid is van treininterieur.js.
export function lodWagen(name, m) {
  const vuller = m.userData.interiorFiller;
  if (vuller && vuller.parent === m) m.remove(vuller);
  makeLodObject('train', name, m);
  if (vuller) m.add(vuller);
  return m;
}

// F4g (#1460): een tweeling voor de opwarm bij de start (scene3d.js warmupQueue), één per treinsoort: dezelfde wagens met hun LOD-niveaus
// (lodkit3d.js). Niveau 1 staat onzichtbaar naast de wagen en renderer.compile slaat het onzichtbare over: het linkte pas als je een trein voor
// het eerst op afstand zag (de rondrit, bij het station). Gedeelde geometrie en materialen blijven bij het opruimen (userData.shared).
export function buildTrainWarmup(type) {
  const cfg = TRAIN_TYPES[type];
  if (!cfg) return null;
  const group = new THREE.Group();
  for (const seg of cfg.segments) {
    const m = buildCar(cfg, seg);
    group.add(m);
    lodWagen(`wagen-${cfg.front}-${seg.kind}-${seg.cab || 0}`, m);
  }
  return group;
}

function buildTrainView(t) {
  const group = new THREE.Group();
  const cars = t.cars.map((car) => {
    const m = buildCar(t.cfg, car.seg);
    group.add(m);
    // centraal LOD-systeem (lodkit3d.js): per wagen lichtere niveaus naast elke mesh, gewisseld op afstand tot de camera
    lodWagen(`wagen-${t.cfg.front}-${car.seg.kind}-${car.seg.cab || 0}`, m); // de naam houdt een gespiegelde kopwagen uit dezelfde keten (anders kreeg wagen -1 de neus van wagen 1 op niveau 1)
    return m;
  });
  scene.add(group);
  return { group, cars };
}

// Welk interieur hoort een trein deze frame te hebben? (#847) 'vol' = de bereden trein of de trein van de gastheer,
// en ook een trein die ooit vol was: daar blijft het volle interieur staan (verborgen als de speler niet binnen is).
// Zo'n trein krijgt het LOD-interieur alleen in de wagens waar het volle interieur niet in beeld is (F4n), zodat er
// nooit twee interieurs in één wagen staan. 'lod' = een andere trein in de buurt (eenvoudig interieur achter de ramen).
// Puur, zodat scripts/trein_lod_test.mjs de conditie kan afdekken.
export function treinInterieurModus(t, world, view) {
  if (!world) return 'geen';
  if (t === world.trainDriving || t === gastTreinVan(world)) return 'vol';
  if (view && view.tc) return 'vol';     // ooit bereden (of conducteurstrein geweest): geen tweede interieur erbij
  return 'lod';
}

function updateTrains(px, py, night, world, dt) {
  GLASS_MAT.emissiveIntensity = 0.55 * night;
  SALOON_GLASS.emissiveIntensity = 0.5 * night;   // de doorzichtige raambanden lichten 's nachts mee (#847)
  HEAD_MAT.color.setHex(0xfff6dc).multiplyScalar(1 + 2 * night);
  const all = getTrains();
  const lodBudget = { left: TREIN_LOD_BUILD_BUDGET };   // bouwbudget voor de LOD-interieurs van deze frame (#847)
  if (trainViews.size > all.length) {
    // a story train that is gone again
    for (const [t, view] of trainViews) {
      if (all.includes(t)) continue;
      view.group.removeFromParent();
      // gedeelde LOD-geometrie (markShared) niet weggooien: die gebruikt een andere trein ook
      view.group.traverse((o) => { if (o.geometry && !o.geometry.userData.shared) o.geometry.dispose(); });
      trainViews.delete(t);
    }
  }
  for (const t of all) {
    let view = trainViews.get(t);
    const mid = t.cars[t.cars.length >> 1];
    const near = !t.gastWeg && Math.abs(mid.x - px) < VIEW + t.halfLen && Math.abs(mid.y - py) < VIEW + t.halfLen; // gastWeg: een gast tekent alleen de treinen van de host (#428)
    if (!view) {
      if (!near) continue;
      view = buildTrainView(t);
      trainViews.set(t, view);
    }
    view.group.visible = near;
    if (!near) continue;
    t.cars.forEach((car, i) => {
      const m = view.cars[i];
      m.visible = !isOffMap(car.x, car.y);
      m.position.set(car.x, car.z || 0, car.y);
      m.rotation.order = 'YZX';
      m.rotation.set(0, -car.angle, car.pitch || 0);
      const lamps = m.userData.lamps;
      // the leading cab shows white headlights, the trailing one red tail lights
      if (lamps[1]) for (const l of lamps[1]) l.material = t.dir > 0 ? HEAD_MAT : TAIL_MAT;
      if (lamps[-1]) for (const l of lamps[-1]) l.material = t.dir < 0 ? HEAD_MAT : TAIL_MAT;
    });
    // het binnenste van de trein die de speler bestuurt of waarin een gast als conducteur loopt (treininterieur.js, #442, #492)
    const modus = treinInterieurModus(t, world, view);
    if (modus === 'vol') { syncTreinInterieur(view, t, world, dt); view.tc = true; }
    // het LOD-interieur achter de ramen (#847), sinds F4n (#1460) ook bij de bereden trein: alleen in de wagens waar het
    // volle interieur niet in beeld is (van buiten, of de wagens verder weg), dus nooit twee interieurs in één wagen
    if (modus === 'vol' || modus === 'lod') syncTreinLodInterieur(view, t, px, py, lodBudget);
  }
}

// ---------------------------------------------------------------- hooks
let trackBuilt = false;

// Alleen lezen, voor de spelbot en de tests: de gebouwde treinen.
export const getTrainViews = () => trainViews;

export function initRailway3D(sceneRef, mapRef) {
  for (const view of crossingViews.values()) disposeCrossing(view);
  crossingViews.clear();
  crossingSyncAt = null;
  crossingSyncView = 0;
  crossingSyncT = 0;
  scene = sceneRef;
  map = mapRef;
}

// Every chunk's track bed as built meshes, for scripts/mesh_audit.mjs
// (railway.js initRailway must have loaded the lifts).
export function buildTrackMeshes(mapRef) {
  map = mapRef;
  if (!trackBuilt) { buildTrackData(); trackBuilt = true; }
  return [...chunks.values()].map(buildChunk);
}

// focus: where the camera looks (scene3d streamFocus: the player, or the shot's
// point in a cutscene); viewDist: the draw distance setting in metres.
export function updateRailway3D(dt, world, focus, viewDist) {
  if (!scene) return;
  const p = hoofdspeler(world);
  const f = focus || (p.inVehicle || p);
  const px = f.x, py = f.y;
  if (viewDist) VIEW = railViewDistance(viewDist);
  // railway.js (initRailway) must have loaded the lifts before the bed is built
  if (!trackBuilt) { buildTrackData(); trackBuilt = true; }
  const night = world.dayNight ? world.dayNight.night || 0 : 0;
  syncChunks(px, py);
  updateCrossings(px, py, night);
  updateTrains(px, py, night, world, dt);
  updateSeinpalen3d(scene, px, py, dt);
}

