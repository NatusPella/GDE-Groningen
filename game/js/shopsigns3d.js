import { hoofdspeler } from './players.js';
// De naam van de winkel op de gevel (issue #156, 3D-kant): voor panden binnen bereik met een
// echte winkel erin (b.shopFront.name, gezet door models3d_buildings.js) hangt een bord in de
// bovenband van de pui. Het vlak en de tekst komen uit shopsign.js (met test); dit bestand is
// de lijm met de scene. Meldt zich in main.js als kind. Alleen verzonnen namen komen in beeld.
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';
import { getScene } from './scene3d.js';
import { signFor, signColors, SIGN_PX } from './shopsign.js';
import { signSpecFor } from './bezitinterior.js'; // een sponsorpand van het voetbal draagt de naam van zijn sponsor, ook zonder winkelpui

const REACH = 42;         // m: borden van panden verder weg zijn niet nodig
const DROP = 56;          // m: daarna gaat het bord weer weg
const MAX_SIGNS = 28;
const PER_TICK = 3;
const textures = new Map();
const signs = new Map();  // pand -> { mesh, key }
let acc = 0;
let geo = null;

// cw: canvasbreedte in px, in de verhouding van het bord (signCanvasW), zodat de letters niet uitrekken of samenpersen
function texFor(text, hex, cw = 512) {
  const key = text + '|' + hex + '|' + cw;
  let t = textures.get(key);
  if (t) { textures.delete(key); textures.set(key, t); return t; }
  const col = signColors(hex);
  const c = document.createElement('canvas');
  const ch = SIGN_PX;
  c.width = cw; c.height = ch;
  const g = c.getContext('2d');
  g.fillStyle = col.bg;
  g.fillRect(0, 0, cw, ch);
  g.strokeStyle = col.accent;
  g.lineWidth = 3;
  g.strokeRect(4, 4, cw - 8, ch - 8);
  g.fillStyle = col.fg;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.font = "bold 50px 'Bebas Neue','Arial Narrow',Arial,sans-serif";
  if (text.toLowerCase() === 'wiebelwerk') {
    // the own emblem of the invented firm (storyfacades.js): a round badge with a wobbling W, left of the name (the house style of office3d.js)
    const r = 26, cx = 16 + r + 6, cy = 40;
    g.fillStyle = '#f0ede4'; g.beginPath(); g.arc(cx, cy, r, 0, Math.PI * 2); g.fill();
    g.strokeStyle = '#0f5c30'; g.lineWidth = 6; g.lineJoin = 'round'; g.lineCap = 'round';
    g.beginPath(); g.moveTo(cx - 17, cy - 10); g.lineTo(cx - 8, cy + 11); g.lineTo(cx, cy - 6); g.lineTo(cx + 8, cy + 11); g.lineTo(cx + 17, cy - 10); g.stroke();
    g.fillStyle = col.fg; g.textAlign = 'center';
    g.fillText(text.toUpperCase(), cw / 2 + r, 43, cw - 32 - 2 * r - 20);
  } else
  g.fillText(text.toUpperCase(), cw / 2, 43, cw - 32);
  t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  textures.set(key, t);
  if (textures.size > 80) { const k = textures.keys().next().value; textures.get(k).dispose(); textures.delete(k); }
  return t;
}

function build(spec) {
  const f = spec.front;
  const { layout: L, cw, text } = signFor(f, spec.name);
  if (!geo) geo = new THREE.PlaneGeometry(1, 1);
  const name = spec.name;
  const mesh = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: texFor(text, spec.hex, cw), polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -8 }));
  mesh.scale.set(L.w, L.h, 1);
  mesh.position.set(L.x, L.y, L.z);
  mesh.rotation.y = L.rotY;
  mesh.userData.noBatch = true;
  mesh.userData.name = name;
  return mesh;
}

function drop(b, s) {
  const scene = getScene();
  if (scene && s.mesh.parent) scene.remove(s.mesh);
  s.mesh.material.dispose();
  signs.delete(b);
}

function tick(dt, w) {
  acc += dt;
  if (acc < 0.5) return;
  acc = 0;
  const scene = getScene();
  const p = hoofdspeler(w);
  if (!scene || !p || !w.map || !w.map.buildingsNear) return;
  let sp = null;
  for (const [b, s] of signs) {
    const cx = (b.bounds[0] + b.bounds[2]) / 2, cy = (b.bounds[1] + b.bounds[3]) / 2;
    if (Math.hypot(cx - p.x, cy - p.y) > DROP || (sp = signSpecFor(b)) == null || sp.name !== s.mesh.userData.name) drop(b, s);
  }
  let made = 0;
  for (const b of w.map.buildingsNear(p.x, p.y, REACH)) {
    if (made >= PER_TICK || signs.size >= MAX_SIGNS) break;
    if (signs.has(b)) continue;
    const spec = signSpecFor(b);
    if (!spec) continue;
    const mesh = build(spec);
    scene.add(mesh);
    signs.set(b, { mesh });
    made++;
  }
}

export const shopSignKind = { id: 'shopsigns', tickPhase: 'world', tick };
export const shopSignCount = () => signs.size;

