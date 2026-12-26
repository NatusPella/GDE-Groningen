// Kentekenplaten met tekens op auto's (#1694, kenteken.js): een gedeelde atlas van 16 verzonnen platen en twee vlakken per auto
// (voor en achter, in een mesh) die de gele plaat van de bumper afdekken. Een materiaal en een geometrie per plaat-uv: geen extra draaiknoppen.
// Samen spelen: puur uiterlijk, het kenteken volgt uit het voertuig-id en is bij host en gast gelijk zonder iets te sturen.
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';
import { ATLAS, PLAAT, atlasTekst, atlasIndex, atlasUv } from './kenteken.js';
import { dsWereldCss } from './worldpalette.js';
import { mergeGeometries } from './geomerge.js';
import { trianglesOf, endRange } from './vehicle_surface.js';
const kleur = (hex) => dsWereldCss('#' + hex.toString(16).padStart(6, '0')); // canvaskleuren door het wereldpalet (artdirection_los_test)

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
    g.fillStyle = kleur(0xe3bb1c); g.fillRect(x, y, CW, CH);
    g.fillStyle = kleur(0x1f3f8f); g.fillRect(x, y, 36, CH);
    g.fillStyle = kleur(0xf4f2ec); g.font = 'bold 18px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText('NL', x + 18, y + CH / 2);
    g.fillStyle = kleur(0x1b1b1c); g.font = 'bold 40px monospace';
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
// Zet de twee kentekenvlakken op de auto: voor (+x) en achter (-x), tegen de romp (vehicle_surface.js) en niet op een vaste ±len/2: ronde
// neuzen liggen 10 tot 20 cm naar binnen. Beide vlakken zitten in een mesh (een samengevoegde geometrie per plaat en plek): een knoop per
// auto, binnen het scènebudget (scenebudget_test). De mesh wordt een kind van de romp (models3d_vehicles.js), zodat hij meeveert.
const paren = new Map();
function plaatVlak(i, plek, dir) {
  const g = plateGeometry(i).clone();
  // een randje van 2,5 cm achter de plaat, zodat hij op een gewelfde bumper niet los lijkt; het pakt de blauwe strook van de atlas
  const [u0, , , v1] = atlasUv(i), randen = [];
  for (const [w, h, x, y, ry, rx] of [[0.025, PLAAT.h, PLAAT.w / 2, 0, Math.PI / 2, 0], [0.025, PLAAT.h, -PLAAT.w / 2, 0, -Math.PI / 2, 0], [PLAAT.w, 0.025, 0, PLAAT.h / 2, 0, -Math.PI / 2], [PLAAT.w, 0.025, 0, -PLAAT.h / 2, 0, Math.PI / 2]]) {
    const r = new THREE.PlaneGeometry(w, h).rotateY(ry).rotateX(rx).translate(x, y, -0.0125);
    const uv = r.attributes.uv;
    for (let k = 0; k < uv.count; k++) uv.setXY(k, u0 + 0.004, v1 - 0.01);
    randen.push(r);
  }
  const heel = mergeGeometries([g, ...randen]);
  g.dispose(); for (const r of randen) r.dispose();
  return heel.applyMatrix4(new THREE.Matrix4().makeRotationY(dir * Math.PI / 2).setPosition(plek.x, plek.y, 0));
}
function plateGeometryPair(i, voor, achter) {
  const ir = (i + 5) % (ATLAS.cols * ATLAS.rows), key = [i, voor.x, voor.y, achter.x, achter.y].map((n) => n.toFixed(3)).join('|');
  if (paren.has(key)) return paren.get(key);
  const front = plaatVlak(i, voor, 1), rear = plaatVlak(ir, achter, -1);
  const g = mergeGeometries([front, rear]);
  front.dispose(); rear.dispose();
  g.userData.shared = true;
  paren.set(key, g);
  return g;
}
// De plek van de platen op deze romp: op de eigen gele plaat van het model als die er is, anders op de vaste hoogte, tegen het plaatwerk.
const plekCache = new WeakMap();
function platePlaces(body, len) {
  const geo = body && body.geometry, hl = len / 2;
  const uit = [{ x: hl + 0.095, y: 0.38 }, { x: -hl - 0.021, y: 0.6 }];
  if (!geo || !geo.attributes) return uit;
  const damaged = geo.userData.damaged; // een gedeukte romp verandert: niet onthouden
  if (!damaged && plekCache.has(geo)) return plekCache.get(geo);
  const dicht = body.children.find((c) => c.name === 'deurenDicht');
  const tris = [...trianglesOf(geo), ...(dicht ? trianglesOf(dicht.geometry) : [])];
  const eigen = geo.userData.plaatY || {};
  [1, -1].forEach((dir, k) => {
    const y = (dir > 0 ? eigen.front : eigen.rear) ?? uit[k].y;
    const r = endRange(tris, y, 0, PLAAT.h, PLAAT.w, dir);
    if (r) uit[k] = { x: r.uit + dir * 0.004, y };
  });
  if (!damaged) plekCache.set(geo, uit);
  return uit;
}
export function attachPlates(group, { id, len }) {
  const i = atlasIndex(id);
  const m = new THREE.Mesh(plateGeometryPair(i, ...platePlaces(group.userData.body, len)), atlasMaterial());
  m.name = 'kenteken';
  m.userData.plaat = { i, len };
  group.add(m);
  return m;
}
// Na een deuk: de platen weer tegen de (verbogen) romp.
export function snapPlates(group) {
  const body = group.userData.body;
  const m = body && (body.children.find((c) => c.name === 'kenteken') || group.children.find((c) => c.name === 'kenteken'));
  if (m) m.geometry = plateGeometryPair(m.userData.plaat.i, ...platePlaces(body, m.userData.plaat.len));
}
