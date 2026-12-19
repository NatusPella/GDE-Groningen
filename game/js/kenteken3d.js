// Kentekenplaten met tekens op auto's (#1694, kenteken.js): een gedeelde atlas van 16 verzonnen platen en twee vlakken per auto
// (voor en achter) die de gele plaat van de bumper afdekken. Een materiaal en een geometrie per plaat-uv: geen extra draaiknoppen.
// Samen spelen: puur uiterlijk, het kenteken volgt uit het voertuig-id en is bij host en gast gelijk zonder iets te sturen.
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';
import { ATLAS, PLAAT, atlasTekst, atlasIndex, atlasUv } from './kenteken.js';

let mat = null;
const geos = new Map();
const CW = 256, CH = 56; // een cel van de atlas
function atlasMaterial() {
  if (mat) return mat;
  const c = document.createElement('canvas');
  c.width = CW * ATLAS.cols; c.height = CH * ATLAS.rows;
  const g = c.getContext('2d');
  for (let i = 0; i < ATLAS.cols * ATLAS.rows; i++) {
    const x = (i % ATLAS.cols) * CW, y = Math.floor(i / ATLAS.cols) * CH;
    g.fillStyle = '#e3bb1c'; g.fillRect(x, y, CW, CH);
    g.fillStyle = '#1f3f8f'; g.fillRect(x, y, 36, CH);
    g.fillStyle = '#f4f2ec'; g.font = 'bold 18px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText('NL', x + 18, y + CH / 2);
    g.fillStyle = '#1b1b1c'; g.font = 'bold 40px monospace';
    g.fillText(atlasTekst(i), x + 36 + (CW - 36) / 2, y + CH / 2 + 2);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  mat = new THREE.MeshBasicMaterial({ map: tex });
  mat.userData.shared = true;
  return mat;
}
function plateGeometry(i) {
  if (geos.has(i)) return geos.get(i);
  const [u0, v0, u1, v1] = atlasUv(i);
  const g = new THREE.PlaneGeometry(PLAAT.w, PLAAT.h);
  const uv = g.attributes.uv;
  for (let k = 0; k < uv.count; k++) uv.setXY(k, uv.getX(k) ? u1 : u0, uv.getY(k) ? v1 : v0);
  g.userData.shared = true;
  geos.set(i, g);
  return g;
}
// Zet twee kentekenvlakken op de auto-groep: voor (+x) en achter (-x), net voor de gele platen van de bumper (models3d_vehicles.js).
export function attachPlates(group, { id, len }) {
  const i = atlasIndex(id), hl = len / 2;
  const front = new THREE.Mesh(plateGeometry(i), atlasMaterial());
  front.position.set(hl + 0.095, 0.38, 0);
  front.rotation.y = Math.PI / 2;
  const rear = new THREE.Mesh(plateGeometry((i + 5) % (ATLAS.cols * ATLAS.rows)), atlasMaterial());
  rear.position.set(-hl - 0.021, 0.6, 0);
  rear.rotation.y = -Math.PI / 2;
  front.name = rear.name = 'kenteken';
  group.add(front, rear);
  return [front, rear];
}
