// De echte fauna in beeld (#1460): weidevogels (kievit, grutto, tureluur, scholekster), ooievaars, lepelaars, vlinders, libellen
// en vleermuizen als lichte, ge-instancede low-poly vormen, geplaatst door faunagrid.js (waarnemingsdichtheid uit open GBIF-
// records). Een mesh per vorm, een klein budget en niets per beeld behalve de vliegers; de rest staat stil op de grond.
// De bestaande dieren (gans, meeuw, eend, reiger, zeehond, ree, haas, vos) tekent wildlife.js: daar stuurt de data alleen de kans.
//
// Samen spelen: geen netwerkbericht. De plekken, de dieren en de dag komen uit de gedeelde speeltijd (de kalenderdag van de
// gastheer, bij een gast world.coopDag) en een vast raster, dus elke speler ziet hetzelfde op dezelfde plek. Elke speler
// bouwt alleen wat in de buurt van zijn eigen hoofdspeler ligt.
// Uitzetter voor de A/B-meting: ?perfoff=fauna.
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';
import { getScene } from './scene3d.js';
import { hoofdspeler } from './spelersregister.js';
import { pointInPolygon } from './util.js';
import { waterPolyAt, BRIDGE_DRY } from './waterlevels.js';
import { buildingAt } from './tileplace.js';
import { onRoadway } from './wegvlak.js';
import { urbanWeight } from './provinceworld.js';
import { inBebouwdeKom } from './worldplaces.js';
import { streekAt } from './regioleven.js';
import { today as calendarToday } from './calendarday.js';
import { getSettings } from './settings.js';
import { perfOff } from './devflags.js';
import { devWarn } from './devwarn.js';
import { dsWereld } from './worldpalette.js';
import { mulberry32 } from './rng.js';
import {
  FAUNA_VORMEN, faunaPlan, faunaPlekken, faunaDataGeladen, laadFaunaGrid, zetFaunaKlok, zeeLaagwaterNu,
} from './faunagrid.js';

const BUDGET = { laag: 16, middel: 32, hoog: 48 };   // dieren in beeld in totaal; de helft hoogstens vliegers
const RADIUS = { laag: 160, middel: 220, hoog: 280 };
const SCAN_S = 1.5;
const MOVE_RESCAN_M = 35;
const KUST_STREKEN = new Set(['wadden', 'lauwerskust', 'eemsdelta']);

let group = null;
const meshes = new Map();       // vorm -> InstancedMesh
let loading = false, loadFailed = false;
let scanT = 0, scanX = 1e9, scanY = 1e9, scanSig = '';
let dieren = [];                 // { soort, vorm, x, y, z, vliegt, fase, sc }
const dummy = new THREE.Object3D();
const kleur = new THREE.Color();
let tijd = 0;

// --- vormen: een paar samengevoegde primitieven per soort, in een eenheidsmaat (1 = ca. een meter) ----------------------
function merge(delen) {
  const pos = [], nor = [];
  for (const [geo, x, y, z, sx, sy, sz, rx = 0] of delen) {
    const g = geo.index ? geo.toNonIndexed() : geo.clone();
    dummy.position.set(x, y, z); dummy.scale.set(sx, sy, sz); dummy.rotation.set(rx, 0, 0); dummy.updateMatrix();
    g.applyMatrix4(dummy.matrix);
    g.computeVertexNormals();
    pos.push(...g.attributes.position.array); nor.push(...g.attributes.normal.array);
    g.dispose(); geo.dispose();
  }
  dummy.position.set(0, 0, 0); dummy.scale.set(1, 1, 1); dummy.rotation.set(0, 0, 0);
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  return out;
}
const bol = () => new THREE.IcosahedronGeometry(0.5, 0);
const doos = () => new THREE.BoxGeometry(1, 1, 1);
const kegel = () => new THREE.ConeGeometry(0.5, 1, 4);

const VORM_GEO = {
  // z is de kijkrichting van het dier (vooruit), y omhoog
  kleinvogel: () => merge([[bol(), 0, 0.28, 0, 0.26, 0.24, 0.42], [bol(), 0, 0.42, 0.22, 0.14, 0.14, 0.16], [kegel(), 0, 0.4, 0.34, 0.04, 0.16, 0.04, Math.PI / 2], [doos(), -0.04, 0.1, 0.02, 0.02, 0.2, 0.02], [doos(), 0.04, 0.1, 0.02, 0.02, 0.2, 0.02]]),
  langpoot: () => merge([[bol(), 0, 1.0, 0, 0.5, 0.45, 0.85], [doos(), 0, 1.45, 0.38, 0.1, 0.55, 0.1], [bol(), 0, 1.75, 0.46, 0.2, 0.2, 0.26], [kegel(), 0, 1.72, 0.7, 0.07, 0.4, 0.07, Math.PI / 2], [doos(), -0.1, 0.5, 0, 0.04, 1.0, 0.04], [doos(), 0.1, 0.5, 0, 0.04, 1.0, 0.04]]),
  vlinder: () => merge([[doos(), 0, 0, 0, 0.02, 0.02, 0.14], [doos(), -0.07, 0, 0, 0.12, 0.01, 0.1], [doos(), 0.07, 0, 0, 0.12, 0.01, 0.1]]),
  libel: () => merge([[doos(), 0, 0, 0, 0.025, 0.025, 0.28], [doos(), -0.1, 0, 0.04, 0.2, 0.008, 0.05], [doos(), 0.1, 0, 0.04, 0.2, 0.008, 0.05]]),
  vleermuis: () => merge([[bol(), 0, 0, 0, 0.1, 0.08, 0.16], [doos(), -0.16, 0, 0, 0.3, 0.01, 0.1], [doos(), 0.16, 0, 0, 0.3, 0.01, 0.1]]),
};

function ensureGroup() {
  if (group) return group;
  const scene = getScene();
  if (!scene) return null;
  group = new THREE.Group();
  group.name = 'faunainstances';
  scene.add(group);
  const mat = new THREE.MeshLambertMaterial({ color: 0xffffff, flatShading: true });
  for (const vorm of Object.keys(VORM_GEO)) {
    const m = new THREE.InstancedMesh(VORM_GEO[vorm](), mat, BUDGET.hoog);
    m.count = 0; m.frustumCulled = false; m.castShadow = false; m.receiveShadow = false;
    m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    m.userData.vorm = vorm;
    meshes.set(vorm, m); group.add(m);
  }
  return group;
}

// --- de wereldlaag: habitat en geblokkeerde plekken -------------------------------------------------------------------
function habitatAt(map, streekId, x, y) {
  if (waterPolyAt(map, x, y, undefined, BRIDGE_DRY)) return KUST_STREKEN.has(streekId) ? ['water', 'sloot', 'kust'] : ['water', 'sloot'];
  if (inBebouwdeKom(x, y) || urbanWeight(x, y) > 0.25) return ['dorp'];
  let green = false;
  try { green = map.greenNear(x, y, 1).some((w) => pointInPolygon(x, y, w.pts)); } catch (e) { devWarn('faunainstances.green', e); }
  if (!green) return [];
  // een bloeiende rand: weide met water binnen een paar meter (de slootkant)
  const nat = waterPolyAt(map, x + 6, y, undefined, BRIDGE_DRY) || waterPolyAt(map, x - 6, y, undefined, BRIDGE_DRY) || waterPolyAt(map, x, y + 6, undefined, BRIDGE_DRY) || waterPolyAt(map, x, y - 6, undefined, BRIDGE_DRY);
  return nat ? ['weide', 'bloeirand'] : ['weide'];
}
const blocked = (map, x, y) => buildingAt(map, x, y) || onRoadway(map, x, y, 0.4);

function groundAt(map, x, y) {
  try { return map.groundHeightAt ? map.groundHeightAt(x, y, 50) : 0; } catch (e) { return 0; }
}

function speeldagVan(w) {
  if (w.coopRole === 'client' && Number.isInteger(w.coopDag)) return w.coopDag;
  try { return Number(calendarToday(w)) || 0; } catch (e) { return 0; }
}

function scan(w, p, kwaliteit, dag, uur) {
  const map = w.map;
  const streek = streekAt(p.x, p.y);
  const streekId = streek ? streek.id : 'stad';
  const budget = BUDGET[kwaliteit] || BUDGET.hoog;
  const lijst = [];
  const opties = {
    uur, zeeLaagwater: zeeLaagwaterNu(dag, uur), kijker: { x: p.x, y: p.y }, plekM: 70, spreiding: 26,
    isBlocked: (x, y) => blocked(map, x, y), habitatAt: (x, y) => habitatAt(map, streekId, x, y),
    lodVol: 130, lodVer: RADIUS[kwaliteit] || 280, slaapAfstand: (RADIUS[kwaliteit] || 280) + 40,
  };
  const stap = opties.plekM;
  for (const s of faunaPlekken(p.x, p.y, RADIUS[kwaliteit] || 280, stap)) {
    if (lijst.length >= budget) break;
    const hab = habitatAt(map, streekId, s.x, s.y);
    if (!hab.length) continue;
    for (const d of faunaPlan(s.x, s.y, hab, dag, { ...opties, maxDieren: budget, bezet: lijst.length })) {
      const v = FAUNA_VORMEN[d.soort];
      if (!v) continue;                                              // wildlife.js tekent de rest
      lijst.push({ soort: d.soort, vorm: v.vorm, sc: v.schaal, vliegt: v.vliegt, x: d.x, y: d.y, fase: 0, kleur: v.kleur });
    }
  }
  // de helft van het budget hoogstens vliegers
  let vl = 0;
  dieren = lijst.filter((d) => (d.vliegt ? (++vl <= budget / 2) : true));
  const rng = mulberry32((dag * 7919 + Math.floor(p.x / stap) * 31 + Math.floor(p.y / stap)) >>> 0);
  for (const d of dieren) {
    d.fase = rng() * Math.PI * 2;
    d.z = groundAt(map, d.x, d.y) + (d.vliegt ? 0.8 + rng() * 2.4 : 0);
    d.hoek = rng() * Math.PI * 2;
  }
  // de tellers per vorm en de kleuren staan vast tot de volgende scan
  const teller = new Map();
  for (const d of dieren) { const i = teller.get(d.vorm) || 0; d.i = i; teller.set(d.vorm, i + 1); }
  for (const [vorm, m] of meshes) {
    m.count = teller.get(vorm) || 0;
    if (m.instanceColor) m.instanceColor.needsUpdate = true;
  }
  for (const d of dieren) { kleur.setHex(dsWereld(d.kleur)); meshes.get(d.vorm).setColorAt(d.i, kleur); }
  for (const m of meshes.values()) if (m.instanceColor) m.instanceColor.needsUpdate = true;
  zetMatrices(0);
}

function zetMatrices(t) {
  for (const d of dieren) {
    const m = meshes.get(d.vorm);
    if (d.vliegt) {
      const r = d.vorm === 'vleermuis' ? 9 : 3.5, sp = d.vorm === 'libel' ? 1.4 : d.vorm === 'vleermuis' ? 0.5 : 0.8;
      const a = d.fase + t * sp;
      dummy.position.set(d.x + Math.cos(a) * r, d.z + Math.sin(t * 2 + d.fase) * 0.3, d.y + Math.sin(a) * r);
      dummy.rotation.set(0, -a, 0);
      const flap = d.vorm === 'libel' ? 1 : 0.5 + 0.5 * Math.abs(Math.sin(t * (d.vorm === 'vleermuis' ? 9 : 14) + d.fase));
      dummy.scale.set(flap, 1, 1).multiplyScalar(d.sc);
    } else {
      dummy.position.set(d.x, d.z, d.y);
      dummy.rotation.set(0, d.hoek, 0);
      dummy.scale.set(1, 1, 1).multiplyScalar(d.sc);
    }
    dummy.updateMatrix();
    m.setMatrixAt(d.i, dummy.matrix);
  }
  for (const m of meshes.values()) m.instanceMatrix.needsUpdate = true;
}

// Eens per frame uit ommelandfun.js updateOmmelandFun. Draait voor elke speler met een eigen wereld, ook bij een gast.
export function updateFaunaInstances(dt, w) {
  if (perfOff('fauna') || !w || !w.map || !w.map.store) { if (group) group.visible = false; return; }
  const p = hoofdspeler(w);
  if (!p) return;
  if (!faunaDataGeladen()) {
    if (!loading && !loadFailed) { loading = true; laadFaunaGrid().catch((e) => { loadFailed = true; devWarn('faunainstances.laad', e); }).finally(() => { loading = false; }); }
    return;
  }
  if (!ensureGroup()) return;
  group.visible = true;
  tijd += w.paused ? 0 : dt;
  const dag = speeldagVan(w), uur = ((w.clock % 24) + 24) % 24;
  zetFaunaKlok(dag, uur);
  scanT -= dt;
  const kwaliteit = getSettings().quality || 'hoog';
  const sig = `${kwaliteit}|${dag}|${Math.floor(uur)}`;
  if (scanT <= 0 && (sig !== scanSig || Math.hypot(p.x - scanX, p.y - scanY) > MOVE_RESCAN_M)) {
    scanT = SCAN_S; scanSig = sig; scanX = p.x; scanY = p.y;
    try { scan(w, p, kwaliteit, dag, uur); } catch (e) { devWarn('faunainstances.scan', e); }
  } else if (scanT <= 0) scanT = SCAN_S;
  if (dieren.some((d) => d.vliegt) && !w.paused) zetMatrices(tijd);
}

export function faunaInstancesDebug() {
  return { dieren: dieren.length, perVorm: Object.fromEntries([...meshes].map(([k, m]) => [k, m.count])), geladen: faunaDataGeladen() };
}
