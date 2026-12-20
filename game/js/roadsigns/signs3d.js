// De verkeersborden in 3D (docs/VERKEERSBORDEN.md): de borden van roadsigns/placement.js als instanced meshes.
//   - een gedeelde bordenatlas (canvas, 2048 x 2048, cellen van 128 px): per bordsoort een voorkant (catalog.js + draw.js) en de
//     grijze achterkant in dezelfde vorm; de vorm komt uit de alfa (alphaTest), dus een rond bord is rond zonder extra geometrie;
//   - een InstancedMesh per bordsoort (een vierkant met de voor- en achterkant) met hetzelfde materiaal: een programma voor alle
//     borden, geen extra programmavarianten; een InstancedMesh voor alle palen (7,6 cm, RVV);
//   - afstands-LOD: binnen 60 m de scherpe atlas, verder weg de mipmaps (een gekleurd vlak), voorbij SIGN_REACH niets;
//   - de lijst wordt compact bewaard (placement.js signRecords, 12 bytes per bord) en na elke 12 m beweging opnieuw doorlopen.
// Samen spelen: elke speler rekent zijn borden uit dezelfde kaart; er gaat niets over het net.
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';
import { SIGNS, POLE, BACK } from './catalog.js';
import { drawSignCanvas } from './draw.js';
import { roadSignsForMapSteps, signRecords, readRecord, onCarriageway } from './placement.js';
import { loadMapillary, mergeSignsSteps } from '../mapillarysigns.js';
import { applyInteriorCut } from '../interiorcut3d.js';
import { devWarn } from '../devwarn.js';
import { hitchlog } from '../hitchlog.js';

export const SIGN_REACH = 260;      // m: verder weg geen borden
export const SIGN_CAP = 900;        // borden tegelijk in beeld (alle soorten samen), de budgettest (roadsigns_placement_test.mjs) houdt dit
const ATLAS = 2048, CELL = 128, COLS = ATLAS / CELL;
const MOVE = 12, RECOMPUTE_MS = 3000, JOB_MS = 2;

let scene = null, map = null, canvas = null, g = null, tex = null, plateMat = null, poleMat = null, poles = null;
const cellOf = new Map();           // type-index -> cel (voor; de achterkant is cel + 1)
const meshOf = new Map();           // type-index -> InstancedMesh
let job = null, jobPhase = 0, planned0 = null, merged = null, jobStep = 0, nextCell = 0, rec = null, view = null, lastX = Infinity, lastY = Infinity, lastVer = '', lastCalc = -Infinity, fontTried = false;
let realIndex = null; // echte bordposities uit straatbeeld (mapillarysigns.js, #1726); null zolang ze laden of ontbreken

function ensureCell(t) {
  let c = cellOf.get(t);
  if (c !== undefined) return c;
  if (nextCell + 2 > COLS * COLS) return -1;
  c = nextCell; nextCell += 2;
  cellOf.set(t, c);
  const s = SIGNS[t];
  const fx = (c % COLS) * CELL, fy = Math.floor(c / COLS) * CELL, bx = ((c + 1) % COLS) * CELL, by = Math.floor((c + 1) / COLS) * CELL;
  drawSignCanvas(g, s, fx + 2, fy + 2, CELL - 4, CELL - 4);
  // de achterkant: dezelfde vorm in het grijs van een bordachterkant (gegalvaniseerd aluminium)
  drawSignCanvas(g, s, bx + 2, by + 2, CELL - 4, CELL - 4);
  g.save(); g.globalCompositeOperation = 'source-atop'; g.fillStyle = BACK; g.fillRect(bx, by, CELL, CELL); g.restore();
  tex.needsUpdate = true;
  return c;
}

// een vierkant van 1 m, de voorkant naar lokaal +X (put: lokaal +X is de wereldhoek a), de achterkant naar -X
function plateGeometry(c, s) {
  const S = Math.max(s.w, s.h) / 1000 * (CELL / (CELL - 4));
  const uv = (cell) => { const u0 = (cell % COLS) * CELL / ATLAS, v1 = 1 - Math.floor(cell / COLS) * CELL / ATLAS; return [u0, v1 - CELL / ATLAS, u0 + CELL / ATLAS, v1]; };
  const [u0, v0, u1, v1] = uv(c), [b0, c0, b1, c1] = uv(c + 1);
  const h = S / 2, x = 0.02 + POLE.d / 2;
  // voorkant: kijker op +X ziet -Z rechts
  const pos = [x, -h, h, x, -h, -h, x, h, -h, x, h, h, x - 0.004, -h, -h, x - 0.004, -h, h, x - 0.004, h, h, x - 0.004, h, -h];
  const uvs = [u0, v0, u1, v0, u1, v1, u0, v1, b0, c0, b1, c0, b1, c1, b0, c1];
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute([1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, -1, 0, 0, -1, 0, 0, -1, 0, 0, -1, 0, 0], 3));
  geo.setIndex([0, 1, 2, 0, 2, 3, 4, 5, 6, 4, 6, 7]);
  return geo;
}

function meshFor(t) {
  let m = meshOf.get(t);
  if (m) return m;
  const c = ensureCell(t);
  if (c < 0) return null;
  m = new THREE.InstancedMesh(plateGeometry(c, SIGNS[t]), plateMat, 64);
  m.count = 0; m.frustumCulled = false; m.name = 'verkeersbord:' + SIGNS[t].id;
  meshOf.set(t, m);
  scene.add(m);
  return m;
}

export function initRoadSigns3D(sceneRef, mapRef) {
  scene = sceneRef; map = mapRef;
  if (typeof document === 'undefined') return;
  // de echte plekken lopen mee in de volgende berekening zodra ze geladen zijn (voor elke speler dezelfde data)
  loadMapillary(null, 'borden').then((idx) => { if (idx) { realIndex = idx; lastVer = ''; } }, () => {});
  canvas = document.createElement('canvas');
  canvas.width = canvas.height = ATLAS;
  g = canvas.getContext('2d');
  tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  plateMat = applyInteriorCut(new THREE.MeshStandardMaterial({ map: tex, alphaTest: 0.5, roughness: 0.45, metalness: 0.1, side: THREE.FrontSide }));
  poleMat = applyInteriorCut(new THREE.MeshStandardMaterial({ color: 0x9aa0a4, roughness: 0.55, metalness: 0.6 }));
  poles = new THREE.InstancedMesh(new THREE.CylinderGeometry(POLE.d / 2, POLE.d / 2, 1, 6).translate(0, 0.5, 0), poleMat, SIGN_CAP);
  poles.count = 0; poles.frustumCulled = false; poles.name = 'verkeersbord:palen';
  scene.add(poles);
  // het bordenletter laden voor de eerste tekst in de atlas (game/fonts/fonts.css); anders tekent het canvas een terugvalletter
  if (document.fonts && document.fonts.load) {
    fontTried = true;
    document.fonts.load('600 24px "Barlow Condensed"').then(() => { redrawAtlas(); lastX = Infinity; }).catch((e) => devWarn('verkeersborden.font', e));
  }
}

function redrawAtlas() {
  if (!g) return;
  g.clearRect(0, 0, ATLAS, ATLAS);
  const types = [...cellOf.keys()];
  cellOf.clear(); nextCell = 0;
  for (const t of types) ensureCell(t);
}

const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _p = new THREE.Vector3(), _s = new THREE.Vector3(), _up = new THREE.Vector3(0, 1, 0);
export function updateRoadSigns3D(px, py) {
  if (!scene || !map || !poles) return;
  const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
  const ver = (map.junctionVer || 0) + ':' + (map.signalVer || 0) + ':' + (map.geoVer || 0);
  if (!job && ver !== lastVer && now - lastCalc > RECOMPUTE_MS) {
    lastVer = ver; lastCalc = now;
    job = roadSignsForMapSteps(map); jobStep = 0; jobPhase = 0;
  }
  if (job) { // perf 20-12: the whole-map run in slices of JOB_MS per frame (it cost 400 to 800 ms in one frame)
    let r = null;
    do {
      const sT = performance.now();
      r = job.next();
      jobStep++;
      if (performance.now() - sT >= 25) hitchlog.note(`borden: plaatsing stap ${jobStep} van ${(performance.now() - sT).toFixed(0)} ms`, performance.now() - sT);
    } while (!r.done && performance.now() - now < JOB_MS);
    if (r.done) {
      if (jobPhase === 0) { // plaatsing klaar: samenvoegen met de echte borden, ook in plakken
        planned0 = r.value; jobPhase = realIndex ? 1 : 2; jobStep = 0;
        if (realIndex) job = mergeSignsSteps(planned0, realIndex, { blocked: (x, y) => onCarriageway(map, x, y) });
      } else if (jobPhase === 1) { merged = r.value.signs; jobPhase = 2; }
      if (jobPhase === 2) {
        const planned = merged || planned0;
        job = null; jobPhase = 0; merged = null; planned0 = null;
        const tFin = performance.now();
        const rr = signRecords(planned);
        rec = rr; view = new DataView(rr.buf); lastX = Infinity;
        hitchlog.note(`borden: samenvoegen ${planned.length} (${realIndex ? realIndex.n : 0} echt)`, performance.now() - tFin);
      }
    }
  }
  if (!rec || Math.hypot(px - lastX, py - lastY) < MOVE) return;
  lastX = px; lastY = py;
  for (const m of meshOf.values()) m.count = 0;
  let n = 0;
  for (let i = 0; i < rec.count && n < SIGN_CAP; i++) {
    const s = readRecord(view, i);
    if (Math.abs(s.x - px) > SIGN_REACH || Math.abs(s.y - py) > SIGN_REACH) continue;
    let m = meshFor(s.t);
    if (!m) continue;
    if (m.count >= m.instanceMatrix.count) m = grow(m, s.t);
    const sign = SIGNS[s.t];
    const z = map.groundHeightAt ? map.groundHeightAt(s.x, s.y, 0) : 0;
    const top = s.clear + sign.h / 1000;
    _q.setFromAxisAngle(_up, -s.a);
    _p.set(s.x, z + s.clear + sign.h / 2000, s.y); _s.set(1, 1, 1);
    _m.compose(_p, _q, _s);
    m.setMatrixAt(m.count++, _m);
    _p.set(s.x, z, s.y); _s.set(1, top, 1);
    _m.compose(_p, _q, _s);
    poles.setMatrixAt(n++, _m);
  }
  poles.count = n;
  poles.instanceMatrix.needsUpdate = true;
  for (const m of meshOf.values()) { m.instanceMatrix.needsUpdate = true; m.visible = m.count > 0; }
}

// meer borden van een soort dan de buffer: een nieuwe, dubbel zo grote mesh (zelfde geometrie en materiaal)
function grow(m, t) {
  const big = new THREE.InstancedMesh(m.geometry, plateMat, m.instanceMatrix.count * 2);
  for (let i = 0; i < m.count; i++) { m.getMatrixAt(i, _m); big.setMatrixAt(i, _m); }
  big.count = m.count; big.frustumCulled = false; big.name = m.name;
  scene.remove(m); m.dispose();
  scene.add(big);
  meshOf.set(t, big);
  return big;
}
export const roadSignStats = () => ({ types: meshOf.size, cells: nextCell, records: rec ? rec.count : 0, font: fontTried });
