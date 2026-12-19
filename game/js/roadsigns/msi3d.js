// De matrixportalen in 3D (docs/SNELWEGBEBORDING.md): de portalen van roadsigns/msi.js op de echte plekken boven de rijbaan, met per
// strook een LED-beeld uit de catalogus en de vier gele flitsers.
//   - een LED-atlas (canvas, cellen van 128 px): het beeld uit catalog.js met een puntpatroon erover (losse leds), en een amber cel
//     voor de flitsers; een MeshBasicMaterial (onverlicht, dus 's nachts helder) gedeeld door alle beelden en flitsers;
//   - een InstancedMesh per beeld, een voor de behuizingen, een voor de liggers en poten, twee voor de flitsers (boven en onder), die
//     elk beeld aan of uit gaan volgens flasherPhase (0,5 Hz per lamp; Flitsen beperken: constant aan);
//   - de toestand per portaal: elke seconde uit het weer (regen: 80) en het verkeer stroomafwaarts (file, een wrak).
// De limiet van een portaal geldt voor AI en boete via speedlimit.js setDynamicLimit (msi.js msiLimitAt).
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';
import { signById } from './catalog.js';
import { drawSignCanvas } from './draw.js';
import { setMsiPortals, loadMsi, msiPortalsNear, msiTick, msiLimitAt, setMsiConditions, flasherPhase } from './msi.js';
import { setDynamicLimit } from '../speedlimit.js';
import { applyInteriorCut } from '../interiorcut3d.js';
import { flitsenUit } from '../a11ylogic.js';
import { getSettings } from '../settings.js';

const REACH = 1200, CELL = 128, COLS = 8, ATLAS = CELL * COLS;
const IMAGES = ['MSI-leeg', 'MSI-50', 'MSI-60', 'MSI-70', 'MSI-80', 'MSI-90', 'MSI-100', 'MSI-120', 'MSI-kruis', 'MSI-pijl-links', 'MSI-pijl-rechts', 'MSI-open', 'MSI-einde'];
const AMBER = IMAGES.length; // de cel van de flitsers
const PANEL = 1.3, BEAM_Y = 7.3, PANEL_Y = 6.4;
let scene = null, map = null, ledMat = null, meshes = null, housing = null, steel = null, flashTop = null, flashBottom = null;
let drips = [], calm = false;
let lastBuild = -Infinity, lastTick = -Infinity, lastX = Infinity, lastY = Infinity, worldRef = null;

function cellUV(c) { const u0 = (c % COLS) / COLS, v1 = 1 - Math.floor(c / COLS) / COLS; return [u0, v1 - 1 / COLS, u0 + 1 / COLS, v1]; }
function quad(size, c) {
  const [u0, v0, u1, v1] = cellUV(c), h = size / 2;
  const geo = new THREE.BufferGeometry();
  // naar lokaal +X (de kijker op +X ziet -Z rechts)
  geo.setAttribute('position', new THREE.Float32BufferAttribute([0, -h, h, 0, -h, -h, 0, h, -h, 0, h, h], 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute([u0, v0, u1, v0, u1, v1, u0, v1], 2));
  geo.setIndex([0, 1, 2, 0, 2, 3]);
  return geo;
}
function inst(geo, mat, cap, name) { const m = new THREE.InstancedMesh(geo, mat, cap); m.count = 0; m.frustumCulled = false; m.name = name; scene.add(m); return m; }

export function initMsi3D(sceneRef, mapRef) {
  scene = sceneRef; map = mapRef;
  if (typeof document === 'undefined') return;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = ATLAS;
  const g = canvas.getContext('2d');
  IMAGES.forEach((id, c) => {
    const x = (c % COLS) * CELL, y = Math.floor(c / COLS) * CELL;
    drawSignCanvas(g, signById(id), x, y, CELL, CELL);
    // het puntpatroon: een zwart raster tussen de leds (elke 4 px een led van 3 px), de rand blijft
    g.fillStyle = 'rgba(8,9,10,0.85)';
    for (let k = 6; k < CELL - 6; k += 4) { g.fillRect(x + k + 3, y + 6, 1, CELL - 12); g.fillRect(x + 6, y + k + 3, CELL - 12, 1); }
  });
  { const x = (AMBER % COLS) * CELL, y = Math.floor(AMBER / COLS) * CELL; const gr = g.createRadialGradient(x + 64, y + 64, 6, x + 64, y + 64, 62); gr.addColorStop(0, '#fff2c0'); gr.addColorStop(0.45, '#ffb21a'); gr.addColorStop(1, '#b86a00'); g.fillStyle = gr; g.fillRect(x, y, CELL, CELL); }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  ledMat = applyInteriorCut(new THREE.MeshBasicMaterial({ map: tex, side: THREE.FrontSide, toneMapped: false }));
  const steelMat = applyInteriorCut(new THREE.MeshStandardMaterial({ color: 0x9aa0a4, roughness: 0.55, metalness: 0.6 }));
  const darkMat = applyInteriorCut(new THREE.MeshStandardMaterial({ color: 0x2b2e31, roughness: 0.7, metalness: 0.3 }));
  meshes = new Map(IMAGES.map((id, c) => [id, inst(quad(PANEL, c), ledMat, 128, 'matrixbord:' + id)]));
  housing = inst(new THREE.BoxGeometry(0.45, PANEL + 0.16, PANEL + 0.16), darkMat, 256, 'matrixbord:behuizing');
  steel = inst(new THREE.BoxGeometry(1, 1, 1), steelMat, 512, 'matrixbord:portaal');
  flashTop = inst(quad(0.2, AMBER), ledMat, 512, 'matrixbord:flitsers-boven');
  flashBottom = inst(quad(0.2, AMBER), ledMat, 512, 'matrixbord:flitsers-onder');
  loadMsi().then((list) => {
    if (!list) return;
    drips = (list.drips || []).map((d) => ({ ...d, ux: Math.sin(d.hdg * Math.PI / 180), uy: -Math.cos(d.hdg * Math.PI / 180) }));
    list = list.portalen; // geen portaaldata: het systeem staat uit, de borden langs de weg gelden
    setMsiPortals(list);
    setMsiConditions(conditionsFor);
    msiTick();
    setDynamicLimit(msiLimitAt); // een bron: de AI (cruiseCapMs), de boete en het bordje bij de meter lezen nu ook het portaal
    lastBuild = -Infinity;
  });
}

// de toestand van een portaal uit het weer en het verkeer stroomafwaarts (wat deze speler in zijn wereld ziet)
function conditionsFor(p) {
  const w = worldRef;
  if (!w) return {};
  const cond = { wet: (w.weather && w.weather.wet) || 0 };
  if (!w.vehicles || Math.hypot(p.x - (w._msiPx || 0), p.y - (w._msiPy || 0)) > 3000) return cond;
  let slow = 0, jamD = Infinity, inc = null;
  for (const v of w.vehicles) {
    if (!v || !v.road || !/motorway|trunk/.test(v.road.type || '')) continue;
    const dx = v.x - p.x, dy = v.y - p.y, s = dx * p.ux + dy * p.uy, lat = Math.abs(dx * -p.uy + dy * p.ux);
    if (s < 30 || s > 2000 || lat > 25) continue;
    if (v.wrecked || v.crashed) {
      if (!inc || s < inc.d) {
        // de strook van het wrak: dwars op de rijrichting, strook 1 links
        const right = dx * -p.uy + dy * p.ux, n = p.stroken.length, lane = p.stroken[Math.max(0, Math.min(n - 1, Math.round(right / 3.5 + (n - 1) / 2)))];
        inc = { d: s, lane };
      }
    } else if (Math.abs(v.speed || 0) < 8.3) { slow++; jamD = Math.min(jamD, s); }
  }
  if (inc) cond.incident = inc;
  if (slow >= 3) cond.jam = jamD;
  return cond;
}

// het portaal op de weg: de rijbaan in zijn richting die het dichtst bij het NDW-punt ligt (midden en breedte)
function snap(p) {
  if (p._snap !== undefined && p._snapVer === map.geoVer) return p._snap;
  let best = null, bd = 45;
  for (const r of map.roadsNear(p.x, p.y, 45)) {
    if (!/motorway|trunk|primary/.test(r.type || '')) continue;
    for (let i = 0; i < r.pts.length - 1; i++) {
      const ax = r.pts[i][0], ay = r.pts[i][1], dx = r.pts[i + 1][0] - ax, dy = r.pts[i + 1][1] - ay, L = Math.hypot(dx, dy) || 1;
      const al = (dx * p.ux + dy * p.uy) / L;
      if (r.oneway ? al < 0.75 : Math.abs(al) < 0.75) continue;
      const t = Math.max(0, Math.min(1, ((p.x - ax) * dx + (p.y - ay) * dy) / (L * L))), cx = ax + dx * t, cy = ay + dy * t, d = Math.hypot(cx - p.x, cy - p.y);
      // een tweerichtingsweg: het portaal boven de helft van de rijrichting (rechts)
      if (d < bd) { bd = d; best = { x: cx, y: cy, w: r.oneway ? r.width || 7 : (r.width || 12) / 2, two: !r.oneway, z: map.groundHeightAt ? map.groundHeightAt(cx, cy, 0) : 0 }; }
    }
  }
  if (best && best.two) { best.x += -p.uy * best.w / 2; best.y += p.ux * best.w / 2; }
  p._snap = best; p._snapVer = map.geoVer;
  return best;
}

const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _p = new THREE.Vector3(), _s = new THREE.Vector3(), _up = new THREE.Vector3(0, 1, 0);
function put(mesh, x, y, z, a, sx = 1, sy = 1, sz = 1) {
  if (mesh.count >= mesh.instanceMatrix.count) return;
  _q.setFromAxisAngle(_up, -a); _p.set(x, y, z); _s.set(sx, sy, sz); _m.compose(_p, _q, _s);
  mesh.setMatrixAt(mesh.count++, _m);
}

export function updateMsi3D(px, py, world) {
  if (!scene || !map || !meshes) return;
  worldRef = world || worldRef;
  if (worldRef) { worldRef._msiPx = px; worldRef._msiPy = py; }
  const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
  if (now - lastTick > 1000) {
    lastTick = now; msiTick(); lastBuild = -Infinity;
    calm = flitsenUit(getSettings(), typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches);
  }
  // de flitsers: elk beeld de fase (goedkoop: alleen zichtbaarheid)
  const ph = flasherPhase(now / 1000, calm);
  flashTop.visible = ph.top && flashTop.count > 0;
  flashBottom.visible = ph.bottom && flashBottom.count > 0;
  if (now - lastBuild < 1000 && Math.hypot(px - lastX, py - lastY) < 20) return;
  lastBuild = now; lastX = px; lastY = py;
  for (const m of meshes.values()) m.count = 0;
  housing.count = steel.count = flashTop.count = flashBottom.count = 0;
  for (const p of msiPortalsNear(px, py, REACH)) {
    const s = snap(p);
    if (!s || !p.show) continue;
    const n = p.stroken.length, lw = Math.min(3.6, s.w / n), a = Math.atan2(-p.uy, -p.ux);
    const rx = -p.uy, ry = p.ux; // rechts van de rijrichting
    const half = Math.max(s.w / 2, n * lw / 2) + 1.6;
    // de ligger dwars over de rijbaan en twee poten
    put(steel, s.x, s.z + BEAM_Y, s.y, a + Math.PI / 2, half * 2 + 0.4, 0.5, 0.5);
    for (const sd of [-1, 1]) put(steel, s.x + rx * half * sd, s.z + BEAM_Y / 2, s.y + ry * half * sd, a, 0.35, BEAM_Y + 0.25, 0.35);
    p.stroken.forEach((lane, i) => {
      // strook 1 links: dwars van links (-) naar rechts (+)
      const off = (i - (n - 1) / 2) * lw, x = s.x + rx * off, y = s.y + ry * off;
      put(housing, x - p.ux * 0.25, s.z + PANEL_Y, y - p.uy * 0.25, a);
      const img = p.show.lanes[i] || 'MSI-leeg';
      put(meshes.get(img) || meshes.get('MSI-leeg'), x - p.ux * 0.5, s.z + PANEL_Y, y - p.uy * 0.5, a);
      if (p.show.flash && /MSI-\d/.test(img)) {
        // de vier lampen in de hoeken van het bord: boven samen, onder samen
        const c = PANEL / 2 + 0.05;
        for (const sd of [-1, 1]) {
          put(flashTop, x - p.ux * 0.52 + rx * c * sd, s.z + PANEL_Y + c, y - p.uy * 0.52 + ry * c * sd, a);
          put(flashBottom, x - p.ux * 0.52 + rx * c * sd, s.z + PANEL_Y - c, y - p.uy * 0.52 + ry * c * sd, a);
        }
      }
    });
  }
  // de DRIP's (tekstpanelen, NDW): een donker ledpaneel van 4 x 1,6 m op twee poten in de berm, of aan een portaal op 6 m; zonder
  // tekst (de echte teksten zijn live en worden niet opgehaald)
  for (const d of drips) {
    if (Math.abs(d.x - px) > REACH || Math.abs(d.y - py) > REACH) continue;
    const z = map.groundHeightAt ? map.groundHeightAt(d.x, d.y, 0) : 0, a = Math.atan2(-d.uy, -d.ux), rx = -d.uy, ry = d.ux;
    const y0 = d.steun === 'portaal' ? PANEL_Y : 3.2;
    put(housing, d.x, z + y0, d.y, a, 1, 1.7 / (PANEL + 0.16), 4.1 / (PANEL + 0.16));
    put(meshes.get('MSI-leeg'), d.x - d.ux * 0.26, z + y0, d.y - d.uy * 0.26, a, 1, 1.6 / PANEL, 4 / PANEL);
    if (d.steun !== 'portaal') for (const sd of [-1, 1]) put(steel, d.x + rx * 1.6 * sd, z + (y0 - 0.85) / 2, d.y + ry * 1.6 * sd, a, 0.18, y0 - 0.85, 0.18);
  }
  for (const m of [...meshes.values(), housing, steel, flashTop, flashBottom]) { m.instanceMatrix.needsUpdate = true; if (m !== flashTop && m !== flashBottom) m.visible = m.count > 0; }
}
