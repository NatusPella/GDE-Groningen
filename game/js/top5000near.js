import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';
import { buildTop5000, selectNear, top5000Quality, NEAR_REGISTRY, top5000On } from './top5000.js';
import { detailMaterial } from './models3d_buildings.js';
import { glassMaterial } from './interiorglass.js';
import { cpuLevel, dynamicScale } from './gfxprofile.js';

// Het nabije detail van de top 5000 (top5000.js, docs/TOP5000-GEBOUWEN.md): de dichtstbijzijnde lijstpanden binnen de nabije straal
// krijgen hun volle typologielaag, samen in EEN mesh met twee groepen (detailMaterial en glassMaterial, dezelfde materialen als de
// gebouwen): twee tekenaanroepen, hoeveel panden het ook zijn. Welke panden en hoeveel: selectNear (de stand en de belasting).
// Het detail van een pand wordt pas gebouwd als het gekozen wordt (hooguit twee per beeld) en blijft daarna in zijn onderdelen
// bewaard (hooguit CACHE_MAX panden). De mesh kiest zelf in onBeforeRender (hij staat altijd in de lijst: frustumCulled uit en een
// lege groep), dus scene3d.js hoeft hem alleen toe te voegen.
// Samen spelen: alleen beeld, lokaal per speler (zijn eigen camera en stand); er gaat niets over het net.

const RESELECT_M = 4, RESELECT_FRAMES = 30, BUILDS_PER_FRAME = 2, CACHE_MAX = 48, PRUNE_FRAMES = 600;
const EMPTY = () => {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(9), 3));
  g.addGroup(0, 0, 0); // een lege groep: de mesh blijft in de tekenlijst, zodat onBeforeRender elk beeld loopt (een lege groep tekent niets)
  return g;
};

export const top5000NearMesh = new THREE.Mesh(EMPTY(), [detailMaterial, glassMaterial]);
top5000NearMesh.name = 'top5000-dichtbij';
top5000NearMesh.frustumCulled = false;
top5000NearMesh.matrixAutoUpdate = false;
top5000NearMesh.userData.noBatch = true;

const state = { rtime: -1e9, old: null, frame: 0, lastFrame: -1e9, lastX: 1e9, lastZ: 1e9, chosen: [], shown: '', built: [], lastPrune: 0, stats: { panden: 0, tris: 0 } };
export const top5000NearStats = () => ({ ...state.stats });

const inScene = (o) => { for (; o; o = o.parent) { if (!o.visible) return false; if (o.isScene) return true; } return false; };

function ensureExtra(e, pick = []) {
  const p = e.parts;
  if (p.top5000Extra !== undefined) return true;
  const t5 = buildTop5000(p.top5000Rec, e.top, p.top5000In, { layer: 'extra', trace: null });
  p.top5000Extra = { geo: t5.geo, tris: t5.tris, parts: t5.parts, ms: t5.ms };
  e.tris = t5.tris;
  state.built.push(e);
  // de oudste gebouwde die nu niet gekozen zijn, gaan weer weg
  if (state.built.length > CACHE_MAX) {
    // ook wat dit beeld al gekozen heeft blijft: anders verdwijnt een pand tussen kiezen en samenvoegen
    // per parts, niet per pand: een opnieuw geladen pand deelt zijn parts (b._geo3dParts) met de oude aanmelding
    const keep = new Set([...state.chosen, ...pick, e].map((x) => x.parts));
    for (let i = 0; i < state.built.length && state.built.length > CACHE_MAX; i++) {
      const o = state.built[i];
      if (keep.has(o.parts)) continue;
      if (o.parts.top5000Extra && o.parts.top5000Extra.geo) o.parts.top5000Extra.geo.dispose();
      delete o.parts.top5000Extra;
      state.built.splice(i--, 1);
    }
  }
  return true;
}

// de gekozen panden samen in een geometrie: eerst alle detailgroepen, dan alle glasgroepen
export function mergeExtras(list) {
  let n = 0;
  for (const e of list) { const g = e.parts.top5000Extra && e.parts.top5000Extra.geo; if (g) n += g.attributes.position.count; }
  if (!n) return EMPTY();
  const out = new THREE.BufferGeometry();
  const names = ['position', 'normal', 'color', 'uv'];
  const src0 = list.find((e) => e.parts.top5000Extra && e.parts.top5000Extra.geo).parts.top5000Extra.geo;
  const arrs = names.map((k) => new src0.attributes[k].array.constructor(n * src0.attributes[k].itemSize));
  let at = 0;
  for (const mi of [0, 1]) {
    const start = at;
    for (const e of list) {
      const g = e.parts.top5000Extra && e.parts.top5000Extra.geo;
      if (!g) continue;
      for (const gr of g.groups) {
        if (gr.materialIndex !== mi) continue;
        names.forEach((k, i) => { const a = g.attributes[k], s = a.itemSize; arrs[i].set(a.array.subarray(gr.start * s, (gr.start + gr.count) * s), at * s); });
        at += gr.count;
      }
    }
    if (at > start) out.addGroup(start, at - start, mi);
  }
  names.forEach((k, i) => { const a = src0.attributes[k]; out.setAttribute(k, new THREE.BufferAttribute(arrs[i], a.itemSize, a.normalized)); });
  out.computeBoundingSphere();
  return out;
}

function update(camera) {
  state.frame++;
  const x = camera.position.x, z = camera.position.z;
  const moved = (x - state.lastX) ** 2 + (z - state.lastZ) ** 2 > RESELECT_M * RESELECT_M;
  if (!moved && state.frame - state.lastFrame < RESELECT_FRAMES && state.pending === 0) return;
  state.lastFrame = state.frame; state.lastX = x; state.lastZ = z;
  // het register opruimen: een pand dat niet meer in de scène hangt (na een poos, een tegel kan terugkomen)
  if (state.frame - state.lastPrune > PRUNE_FRAMES) {
    state.lastPrune = state.frame;
    for (const e of NEAR_REGISTRY) {
      if (e.group.parent) { e.gone = 0; continue; }
      if (++e.gone >= 2) NEAR_REGISTRY.delete(e);
    }
  }
  const live = [];
  if (top5000On()) for (const e of NEAR_REGISTRY) if (e.parts.top5000Rec !== undefined && inScene(e.group)) live.push(e);
  const pick = selectNear(live, x, z, top5000Quality(), { cpu: cpuLevel(), scale: dynamicScale() }).map((i) => live[i]);
  let builds = 0;
  state.pending = 0;
  const chosen = [];
  for (const e of pick) {
    if (e.parts.top5000Extra === undefined) { if (builds >= BUILDS_PER_FRAME) { state.pending++; continue; } ensureExtra(e, pick); builds++; }
    if (e.parts.top5000Extra.geo) chosen.push(e);
  }
  state.chosen = chosen;
  const key = chosen.map((e) => e.parts.top5000Extra.geo.id).join(',');
  if (key === state.shown) return;
  state.shown = key;
  // de vorige geometrie gaat pas bij de volgende wissel weg: dit beeld tekent hem misschien nog (de tekenlijst staat al vast)
  if (state.old) state.old.dispose();
  state.old = top5000NearMesh.geometry;
  top5000NearMesh.geometry = mergeExtras(chosen);
  state.stats = { panden: chosen.length, tris: chosen.reduce((s, e) => s + e.parts.top5000Extra.tris, 0) };
}
state.pending = 0;
// hooguit eens per beeld (onBeforeRender loopt per groep en per camerapas): de eerste perspectiefcamera binnen 8 ms telt
top5000NearMesh.onBeforeRender = function (renderer, scene, camera) {
  if (!camera.isPerspectiveCamera) return;
  const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
  if (now - state.rtime < 8) return;
  state.rtime = now;
  update(camera);
};
// voor de test: dezelfde keuze zonder renderer
export const top5000NearUpdate = update;
