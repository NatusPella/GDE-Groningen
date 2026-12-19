// De kaartautomaten van de stations en haltes als één laag (v077, #1460). Tot nu toe was elke automaat een eigen groep in de scène: vijf
// kasten, een vloerplaat en een deinende badge (8 knopen, 6 meshes, 6 nieuwe materialen en 6 nieuwe geometrieën per automaat, bij
// ~190 stations ~1500 knopen en ~1100 meshes die altijd in de scène staan). Door de badge (onBeforeRender) kon zo'n groep ook nooit
// vastgehouden worden (statichold3d.js) en liep hij elk frame mee in de matrixwandeling.
//
// Nu: per onderdeel één InstancedMesh voor alle automaten (gedeelde geometrie en materiaal, de verschuiving van het onderdeel zit in de
// geometrie), de badges als het gedeelde deinende vierkant van bobbadge3d.js (zelfde programma als de horecabadges). Wat er getekend wordt
// is hetzelfde: dezelfde kasten op dezelfde plek met dezelfde kleur en schaduw (scripts/ticketmachines_test.mjs vergelijkt het punt voor
// punt met de oude bouw, scripts/perf/drawequal.mjs). Twee kleine verschillen, bewust: de vloerplaten en de badges worden als één
// doorzichtig object gesorteerd in plaats van elk apart (ze schrijven geen of weinig diepte en liggen zelden over elkaar), en de badge
// is een vierkant in de vertexshader in plaats van een THREE.Sprite (zelfde maat, zelfde deining).
//
// ?perfoff=stationlaag bouwt de oude losse groepen (A/B). Samen spelen: alleen beeld, vaste wereld, bij elke speler gelijk; er reist niets mee.
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';
import { bobBadgeMaterial, tickBadgeTime, BADGE_Y } from './bobbadge3d.js';
import { dsWereldCss } from './worldpalette.js';
const kleur = (hex) => dsWereldCss('#' + hex.toString(16).padStart(6, '0')); // canvaskleuren door het wereldpalet (artdirection_los_test)

export const BADGE_COLOR = kleur(0x2d5fa8);
const CREAM = kleur(0xf2ede0);
const BADGE_AT = 2.45; // hoogte van het midden van de badge boven de voet van de automaat
const BADGE_SIZE = 0.55;

// De onderdelen van een automaat: maat, kleur, plek in het raam van de automaat (x opzij, y omhoog, z naar voren), emissie.
const BOXES = [
  [0.7, 1.75, 0.45, 0x1d3f73, 0, 0.875, 0],
  [0.62, 1.1, 0.02, 0xe8c93a, 0, 0.95, 0.235],
  [0.4, 0.28, 0.02, 0x9fd4ff, 0, 1.3, 0.25, 0x3a8ad0],
  [0.16, 0.06, 0.03, 0x222222, 0, 0.82, 0.25],
  [0.74, 0.14, 0.5, 0x2d5fa8, 0, 1.8, 0],
];
const PAD = { r: 0.6, h: 0.04, seg: 20, at: [0, 0.03, 0.75], opacity: 0.8 };

// het treintje op de badge en op de kaart (verhuisd uit stationtravel.js)
export function drawTrainGlyph(g, r, color = CREAM, cut = BADGE_COLOR) {
  g.save();
  g.scale(r / 10, r / 10);
  g.fillStyle = color;
  g.beginPath();
  g.roundRect(-6, -8.5, 12, 14, 3);
  g.fill();
  g.fillStyle = cut;
  g.fillRect(-4.3, -6.3, 8.6, 4.6);
  g.beginPath();
  g.arc(-3.2, 2.2, 1.2, 0, Math.PI * 2);
  g.arc(3.2, 2.2, 1.2, 0, Math.PI * 2);
  g.fill();
  g.strokeStyle = color;
  g.lineWidth = 1.5;
  g.lineCap = 'round';
  g.beginPath();
  g.moveTo(-3.5, 6.5); g.lineTo(-6.5, 9.5);
  g.moveTo(3.5, 6.5); g.lineTo(6.5, 9.5);
  g.stroke();
  g.restore();
}
export function badgeCanvas(S) {
  const c = document.createElement('canvas');
  c.width = c.height = S;
  const g = c.getContext('2d');
  g.translate(S / 2, S / 2);
  g.beginPath(); g.arc(0, 0, S / 2 - S * 0.05, 0, Math.PI * 2);
  g.fillStyle = BADGE_COLOR; g.fill();
  g.lineWidth = S * 0.055; g.strokeStyle = CREAM; g.stroke();
  drawTrainGlyph(g, S * 0.3);
  return c;
}
let badgeTex = null;
function badgeTexture() {
  if (badgeTex) return badgeTex;
  badgeTex = new THREE.CanvasTexture(badgeCanvas(128));
  badgeTex.colorSpace = THREE.SRGBColorSpace;
  badgeTex.anisotropy = 4;
  badgeTex.userData.sigId = 'station-badge';
  return badgeTex;
}
let spriteMat = null;
function badgeSpriteMaterial() {
  if (!spriteMat) spriteMat = new THREE.SpriteMaterial({ map: badgeTexture(), transparent: true, depthWrite: false, fog: true });
  return spriteMat;
}
function boxMaterial(b) {
  const mat = new THREE.MeshLambertMaterial({ color: b[3] });
  if (b[7]) { mat.emissive = new THREE.Color(b[7]); mat.emissiveIntensity = 0.6; }
  return mat;
}
const padMaterial = () => new THREE.MeshLambertMaterial({ color: new THREE.Color(BADGE_COLOR), transparent: true, opacity: PAD.opacity });

// De plek van een automaat: een Object3D (niet in de scène) met de positie en draaiing van de oude groep. z: de hoogte waarop hij staat
// (het perron), niet de grond. De laag leest zijn matrix; stationtravel.js bewaart hem als s.machine.
export function machineSpot(x, y, facing, z = 0) {
  const o = new THREE.Object3D();
  o.position.set(x, z, y);
  o.rotation.y = -facing + Math.PI / 2;
  o.updateMatrix();
  return o;
}

// De oude bouw: een losse groep per automaat (A/B met ?perfoff=stationlaag, en de vergelijking in de test).
export function buildMachine(x, y, facing, z = 0) {
  const group = new THREE.Group();
  group.position.set(x, z, y);
  group.rotation.y = -facing + Math.PI / 2;
  for (const b of BOXES) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(b[0], b[1], b[2]), boxMaterial(b));
    m.position.set(b[4], b[5], b[6]);
    m.castShadow = true;
    group.add(m);
  }
  const pad = new THREE.Mesh(new THREE.CylinderGeometry(PAD.r, PAD.r, PAD.h, PAD.seg), padMaterial());
  pad.position.set(...PAD.at);
  group.add(pad);
  const badge = new THREE.Sprite(badgeSpriteMaterial());
  badge.scale.set(BADGE_SIZE, BADGE_SIZE, 1);
  badge.position.y = BADGE_AT;
  const phase = Math.random() * Math.PI * 2;
  badge.onBeforeRender = () => { badge.position.y = BADGE_AT + Math.sin(performance.now() / 650 + phase) * 0.06; };
  group.add(badge);
  return group;
}

// Gedeelde geometrie en materialen van de laag (één keer gemaakt, voor elke laag dezelfde).
let shared = null;
function sharedParts() {
  if (shared) return shared;
  const parts = BOXES.map((b) => ({ geo: new THREE.BoxGeometry(b[0], b[1], b[2]).translate(b[4], b[5], b[6]), mat: boxMaterial(b), cast: true }));
  parts.push({ geo: new THREE.CylinderGeometry(PAD.r, PAD.r, PAD.h, PAD.seg).translate(...PAD.at), mat: padMaterial(), cast: false });
  for (const p of parts) { p.geo.userData.shared = true; p.mat.userData.shared = true; }
  const badgeGeo = new THREE.PlaneGeometry(BADGE_SIZE, BADGE_SIZE);
  badgeGeo.userData.shared = true;
  const badgeMat = bobBadgeMaterial(badgeTexture());
  badgeMat.userData.shared = true;
  shared = { parts, badgeGeo, badgeMat };
  return shared;
}

// Alle automaten als één groep 'station-machines'. spots: Object3D's van machineSpot. Een vaste groep (matrixAutoUpdate uit); de
// laag wordt één keer gevuld en verandert daarna niet.
const _b = new THREE.Matrix4();
export function buildMachineLayer(spots) {
  const S = sharedParts(), n = spots.length;
  const root = new THREE.Group();
  root.name = 'station-machines';
  root.matrixAutoUpdate = false;
  const fill = (m) => {
    m.matrixAutoUpdate = false;
    m.frustumCulled = false; // ~190 kleine kasten over de hele kaart: één draw, de bol zou toch alles omvatten
    m.userData.shared = true;
    root.add(m);
    return m;
  };
  for (const p of S.parts) {
    const m = fill(new THREE.InstancedMesh(p.geo, p.mat, Math.max(1, n)));
    m.name = 'station-machines';
    m.castShadow = p.cast;
    m.count = n;
    for (let i = 0; i < n; i++) m.setMatrixAt(i, spots[i].matrix);
    m.instanceMatrix.needsUpdate = true;
  }
  // de badges: dezelfde voet, BADGE_AT - BADGE_Y hoger (de shader legt hem BADGE_Y boven de instantie)
  const geo = S.badgeGeo.clone();
  geo.userData.shared = false;
  const phase = new Float32Array(Math.max(1, n));
  for (let i = 0; i < n; i++) phase[i] = Math.random() * Math.PI * 2;
  geo.setAttribute('aPhase', new THREE.InstancedBufferAttribute(phase, 1));
  const badges = fill(new THREE.InstancedMesh(geo, S.badgeMat, Math.max(1, n)));
  badges.name = 'station-badges';
  badges.count = n;
  for (let i = 0; i < n; i++) {
    _b.copy(spots[i].matrix);
    _b.elements[13] += BADGE_AT - BADGE_Y;
    badges.setMatrixAt(i, _b);
  }
  badges.instanceMatrix.needsUpdate = true;
  badges.onBeforeRender = tickBadgeTime;
  root.updateMatrixWorld(true);
  return root;
}
