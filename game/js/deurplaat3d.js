// Door plates and the bell panel, drawn (#1306, #1402): the plates of the neighbours' doors in the hall of the home flat and the bell
// panel of the portiek (every apartment of the tower, own door marked). The data is flatnav.js (deurplaatje, belpaneel, gangDeuren);
// names are fictional families, deterministic per door. Local drawing only; nothing goes over the net (Samen spelen: no state).
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';
import { canvasTex } from './canvastex.js';
import { belpaneel, gangDeuren, HOME_DEFAULT } from './flatnav.js';
import { makeTower } from './flatbuilding.js';
import { BACK_Z, STAIRWELL } from './flathal.js';
import { FLAT_W } from './flatplan.js';
import { dsWereldCss } from './worldpalette.js';
const kleur = (hex) => dsWereldCss('#' + hex.toString(16).padStart(6, '0')); // canvaskleuren door het wereldpalet (artdirection_los_test)

export const HOME_FLOOR = 11;
// rows (floors, top first) of the bell panel: floor n -> its plates, left to right
export function bellRows(floors, ctx = {}) {
  const all = belpaneel(floors, ctx);
  const byFloor = new Map();
  for (const p of all) { const f = Math.floor(p.nummer / 100); if (!byFloor.has(f)) byFloor.set(f, []); byFloor.get(f).push(p); }
  return [...byFloor.keys()].sort((a, b) => b - a).map((f) => ({ floor: f, plates: byFloor.get(f).sort((a, b) => a.nummer - b.nummer) }));
}
export function bellPanelTexture(floors, ctx = {}) {
  const rows = bellRows(floors, ctx), cols = Math.max(...rows.map((r) => r.plates.length));
  const cw = 170, rh = 46, W = cols * cw + 20, H = rows.length * rh + 20;
  return canvasTex(W, H, (g) => {
    g.fillStyle = kleur(0x8a9096); g.fillRect(0, 0, W, H);
    g.textBaseline = 'middle';
    rows.forEach((r, i) => r.plates.forEach((p, j) => {
      const x = 10 + j * cw, y = 10 + i * rh;
      g.fillStyle = p.eigen ? kleur(0xf1d27a) : kleur(0xe9e6dc); g.fillRect(x + 2, y + 2, cw - 4, rh - 4);
      g.fillStyle = kleur(0x1b1c1f); g.textAlign = 'left'; g.font = 'bold 22px sans-serif'; g.fillText(p.label, x + 8, y + rh / 2);
      g.font = '15px sans-serif'; g.fillText(p.naam, x + 58, y + rh / 2);
    }));
  });
}
// the neighbours' doors in the hall of the home floor: plates on the face of the east block, never on the own door
export function neighbourPlates(floors, ctx = {}) {
  const doors = gangDeuren(floors, HOME_FLOOR, ctx).filter((d) => d.id !== (ctx.home || HOME_DEFAULT));
  const x0 = STAIRWELL.x1 + 0.9, span = FLAT_W + 0.3 - 0.5 - x0;
  return doors.slice(0, 5).map((d, i, a) => ({ x: x0 + (a.length === 1 ? span / 2 : (span * i) / (a.length - 1)), y: 0.72, z: BACK_Z - 0.03, plaatje: d.plaatje }));
}
function plateTexture(p) {
  return canvasTex(256, 80, (g) => {
    g.fillStyle = kleur(0xe9e6dc); g.fillRect(0, 0, 256, 80);
    g.fillStyle = kleur(0x1b1c1f); g.textBaseline = 'middle'; g.textAlign = 'left';
    g.font = 'bold 40px sans-serif'; g.fillText(p.label, 12, 40);
    g.font = '22px sans-serif'; g.fillText(p.naam, 100, 40);
  });
}
// the plates of the neighbours as a group in the flat's frame (faces to the corridor, like the lift displays)
export function buildNeighbourPlates(floors = makeTower(), ctx = {}) {
  const g = new THREE.Group();
  g.name = 'deurplaatjes';
  for (const p of neighbourPlates(floors, ctx)) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(0.32, 0.1), new THREE.MeshBasicMaterial({ map: plateTexture(p.plaatje) }));
    m.position.set(p.x, p.y, p.z);
    m.rotation.y = Math.PI;
    g.add(m);
  }
  return g;
}
export function buildBellPanel(floors = makeTower(), ctx = {}) {
  const tex = bellPanelTexture(floors, ctx), im = tex.image;
  const h = 1.5, w = h * (im.width / im.height);
  return new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: tex }));
}
