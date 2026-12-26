// De werktuigen van de boerderij in 3D (#415 stap 2), laag-poly: ploeg, cultivator, zaaimachine, mestverspreider, spuit, maaier en aanhanger.
// Elk werktuig is een groep met de voorkant naar +z (naar de trekker) en het midden van het werktuig in de oorsprong; het deel dat de hef
// optilt zit in `userData.hef` (omhoog of omlaag), de lading van de aanhanger in `userData.lading`. Geen echte merken, alleen vormen en kleuren.
// De vaste delen en de delen aan de hef zijn elk een samengevoegd mesh met kleur per hoekpunt: meer vorm zonder meer tekenopdrachten.
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';
import { GeoBuilder, composeMatrix, tubeGeometry } from './pixelart3d.js';

const GRIJS = 0x7b8085, STAAL = 0xc9d0d6, BLINK = 0xe6eaee, DONKER = 0x33373b, BAND = 0x1f1f21, VELG = 0x9aa0a5;
const ROOD = 0xb8362c, GEEL = 0xd8a31c, GROEN = 0x2f7d4a, SPUITGROEN = 0x2f7d6a, MOSGROEN = 0x5c7a3a, HOUT = 0x8a6a3c, HOUTDONKER = 0x6f5430;

const balk = (B, a, b, r, kleur, zijden = 4) => B.geo(tubeGeometry(a, b, r, r, zijden), null, kleur);
// een cilinder met de as langs x (wielen en schijven) of langs z
const ton = (B, x, y, z, r, lang, kleur, as = 'x', zijden = 10) => B.geo(new THREE.CylinderGeometry(r, r, lang, zijden),
  composeMatrix(x, y, z, as === 'z' ? Math.PI / 2 : 0, 0, as === 'x' ? Math.PI / 2 : 0), kleur);
// een plaat met twee zichtbare kanten
function plaat(B, a, b, c, d, kleur, achter = kleur) { B.quad(a, b, c, d, kleur); B.quad(a, d, c, b, achter); }

function wiel(B, x, z, r, br, nokken = 10) {
  ton(B, x, r, z, r * 0.93, br, BAND, 'x', 12);
  for (let k = 0; k < nokken; k++) {
    const h = (k / nokken) * Math.PI * 2;
    B.box(x, r + Math.cos(h) * r * 0.93, z + Math.sin(h) * r * 0.93, br * 1.02, r * 0.14, r * 0.2, BAND, 0, h);
  }
  ton(B, x, r, z, r * 0.52, br * 1.1, VELG, 'x', 10);
  ton(B, x, r, z, r * 0.16, br * 1.3, DONKER, 'x', 6);
}

// de driepuntsbok aan de voorkant: twee benen, een top en twee pennen voor de hefarmen
function bok(B, z, kleur) {
  for (const s of [-1, 1]) {
    balk(B, [s * 0.42, 0.55, z], [0, 1.2, z - 0.04], 0.055, kleur);
    ton(B, s * 0.48, 0.55, z, 0.045, 0.16, STAAL, 'x', 6);
  }
  balk(B, [-0.45, 0.55, z], [0.45, 0.55, z], 0.06, kleur);
  ton(B, 0, 1.2, z - 0.04, 0.04, 0.16, STAAL, 'x', 6);
}

function ploeg(vast, hef) {
  bok(hef, 1.05, ROOD);
  balk(hef, [0, 0.85, 1.02], [0.6, 0.85, 0.55], 0.08, ROOD);
  balk(hef, [0.6, 0.85, 0.55], [-0.7, 0.85, -0.85], 0.09, ROOD); // de schuine hoofdbalk
  for (let k = 0; k < 3; k++) {
    const x = 0.42 - k * 0.52, z = 0.36 - k * 0.56;
    balk(hef, [x, 0.85, z], [x - 0.04, 0.3, z + 0.08], 0.055, DONKER); // de poot
    // het rister: twee stroken die vanaf de punt omhoog draaien en de grond naar buiten keren
    const b0 = [x + 0.26, 0.03, z + 0.4], b1 = [x - 0.08, 0.05, z + 0.02], b2 = [x - 0.52, 0.14, z - 0.26];
    const t0 = [x + 0.24, 0.3, z + 0.34], t1 = [x - 0.06, 0.66, z - 0.04], t2 = [x - 0.74, 0.72, z - 0.34];
    plaat(hef, b0, b1, t1, t0, BLINK, STAAL);
    plaat(hef, b1, b2, t2, t1, STAAL, BLINK);
    plaat(hef, [x + 0.34, 0.01, z + 0.62], b0, b1, [x + 0.12, 0.02, z + 0.14], DONKER); // de schaar
  }
  balk(hef, [0.72, 0.85, 0.62], [0.72, 0.34, 0.62], 0.035, DONKER);
  ton(hef, 0.72, 0.3, 0.62, 0.28, 0.035, STAAL, 'x', 14); // de kouterschijf
  balk(hef, [-0.7, 0.85, -0.85], [-0.86, 0.3, -1.0], 0.045, ROOD);
  wiel(hef, -0.92, -1.02, 0.28, 0.16, 8); // het dieptewiel
}

function cultivator(vast, hef) {
  bok(hef, 0.75, GEEL);
  for (const z of [0.4, -0.15]) balk(hef, [-1.5, 0.64, z], [1.5, 0.64, z], 0.07, GEEL);
  for (const x of [-1.45, -0.45, 0.45, 1.45]) balk(hef, [x, 0.64, 0.4], [x, 0.64, -0.15], 0.055, GEEL);
  balk(hef, [0, 1.16, 0.72], [0, 0.66, -0.15], 0.045, GEEL);
  for (let k = 0; k < 9; k++) {
    const x = -1.36 + k * 0.34, z = k % 2 ? 0.4 : -0.15;
    balk(hef, [x, 0.64, z], [x, 0.36, z - 0.2], 0.04, DONKER);
    balk(hef, [x, 0.36, z - 0.2], [x, 0.07, z - 0.02], 0.035, DONKER);
    plaat(hef, [x - 0.13, 0.04, z - 0.04], [x, 0.05, z + 0.18], [x + 0.13, 0.04, z - 0.04], [x, 0.09, z - 0.04], BLINK, GRIJS); // de ganzenvoet
  }
  // de kooirol: staven rond de as in plaats van een dichte ton
  for (const x of [-1.45, 1.45]) { balk(hef, [x, 0.64, -0.15], [x, 0.3, -0.72], 0.045, GEEL); ton(hef, x, 0.28, -0.72, 0.27, 0.05, GRIJS, 'x', 10); }
  for (let k = 0; k < 8; k++) {
    const h = (k / 8) * Math.PI * 2, y = 0.28 + Math.cos(h) * 0.24, z = -0.72 + Math.sin(h) * 0.24;
    balk(hef, [-1.45, y, z], [1.45, y, z], 0.025, STAAL);
  }
}

function zaaimachine(vast, hef) {
  bok(hef, 0.72, DONKER);
  // de zaadbak: smal onder, breed boven, met een deksel
  const b = [[-1.42, 0.82, 0.22], [1.42, 0.82, 0.22], [1.42, 0.82, -0.22], [-1.42, 0.82, -0.22]];
  const t = [[-1.5, 1.34, 0.45], [1.5, 1.34, 0.45], [1.5, 1.34, -0.45], [-1.5, 1.34, -0.45]];
  for (let k = 0; k < 4; k++) { const n = (k + 1) % 4; plaat(hef, b[k], b[n], t[n], t[k], GEEL); }
  plaat(hef, b[0], b[3], b[2], b[1], GEEL);
  hef.box(0, 1.39, 0, 3.08, 0.1, 0.96, DONKER);
  hef.box(0, 1.47, 0, 2.9, 0.06, 0.6, GRIJS);
  balk(hef, [-1.45, 0.72, 0], [1.45, 0.72, 0], 0.07, DONKER);
  for (let k = 0; k < 8; k++) {
    const x = -1.3 + k * 0.371;
    balk(hef, [x, 0.82, -0.05], [x, 0.22, -0.48], 0.028, DONKER, 5); // de zaaipijp
    for (const s of [-0.035, 0.035]) ton(hef, x + s, 0.17, -0.5, 0.17, 0.02, STAAL, 'x', 10); // de dubbele schijf
    ton(hef, x, 0.1, -0.78, 0.1, 0.09, BAND, 'x', 8); // het aandrukrolletje
    balk(hef, [x, 0.6, -0.1], [x, 0.14, -0.76], 0.018, GRIJS);
  }
  wiel(vast, -1.62, 0.05, 0.4, 0.18); wiel(vast, 1.62, 0.05, 0.4, 0.18);
}

function mestverspreider(vast, hef) {
  ton(vast, 0, 1.38, -0.05, 0.82, 2.3, MOSGROEN, 'z', 14);
  for (const s of [-1, 1]) { ton(vast, 0, 1.38, -0.05 + s * 1.2, 0.68, 0.14, MOSGROEN, 'z', 14); ton(vast, 0, 1.38, -0.05 + s * 0.75, 0.85, 0.07, DONKER, 'z', 14); }
  ton(vast, 0, 2.23, 0.2, 0.22, 0.14, DONKER, 'y', 10);
  for (const s of [-1, 1]) {
    balk(vast, [s * 0.5, 0.66, -1.25], [s * 0.5, 0.66, 1.1], 0.07, DONKER);
    balk(vast, [s * 0.5, 0.66, 1.1], [0, 0.66, 2.0], 0.06, DONKER);
    wiel(vast, s * 1.08, -0.2, 0.55, 0.34);
    vast.box(s * 1.08, 1.17, -0.2, 0.4, 0.05, 1.0, MOSGROEN);
    balk(hef, [s * 0.4, 0.66, -1.25], [s * 0.4, 0.5, -1.45], 0.04, DONKER);
    ton(hef, s * 0.4, 0.48, -1.45, 0.34, 0.04, STAAL, 'y', 12); // de strooischijf met schoepen
    for (let k = 0; k < 4; k++) hef.box(s * 0.4, 0.53, -1.45, 0.62, 0.06, 0.05, DONKER, 0, 0, (k / 4) * Math.PI);
  }
}

function spuit(vast, hef) {
  ton(vast, 0, 1.12, 0.2, 0.52, 1.0, SPUITGROEN, 'x', 12);
  for (const s of [-1, 1]) ton(vast, s * 0.53, 1.12, 0.2, 0.42, 0.08, SPUITGROEN, 'x', 12);
  ton(vast, 0, 1.66, 0.2, 0.14, 0.1, DONKER, 'y', 8);
  for (const s of [-1, 1]) {
    balk(vast, [s * 0.4, 0.62, -0.5], [s * 0.4, 0.62, 0.7], 0.06, DONKER);
    balk(vast, [s * 0.4, 0.62, 0.7], [0, 0.6, 0.95], 0.05, DONKER);
    wiel(vast, s * 0.72, 0.1, 0.45, 0.18);
  }
  // de spuitboom als vakwerk, met doppen eronder en een rode beschermer aan het eind
  balk(hef, [-2.5, 0.72, -0.72], [2.5, 0.72, -0.72], 0.035, GRIJS);
  balk(hef, [-2.4, 0.94, -0.72], [2.4, 0.94, -0.72], 0.025, GRIJS);
  for (let k = 0; k < 12; k++) {
    const x = -2.4 + k * 0.4;
    balk(hef, [x, k % 2 ? 0.94 : 0.72, -0.72], [x + 0.4, k % 2 ? 0.72 : 0.94, -0.72], 0.018, GRIJS);
  }
  for (let k = 0; k < 11; k++) { const x = -2.25 + k * 0.45; balk(hef, [x, 0.72, -0.72], [x, 0.56, -0.72], 0.018, DONKER); hef.box(x, 0.54, -0.72, 0.06, 0.05, 0.06, ROOD); }
  for (const s of [-1, 1]) balk(hef, [s * 2.5, 0.96, -0.72], [s * 2.55, 0.45, -0.72], 0.04, ROOD);
  balk(hef, [0, 0.62, -0.2], [0, 0.82, -0.72], 0.06, DONKER);
}

function maaier(vast, hef) {
  bok(hef, 0.66, ROOD);
  balk(hef, [0, 0.9, 0.64], [0, 0.66, -0.15], 0.09, ROOD);
  balk(hef, [-1.5, 0.66, -0.15], [1.5, 0.66, -0.15], 0.08, ROOD);
  hef.box(0, 0.2, -0.3, 3.1, 0.09, 0.42, DONKER);
  for (let k = 0; k < 4; k++) {
    const x = -1.14 + k * 0.76;
    balk(hef, [x, 0.64, -0.2], [x, 0.3, -0.42], 0.05, DONKER);
    ton(hef, x, 0.27, -0.45, 0.33, 0.05, STAAL, 'y', 12);
    ton(hef, x, 0.33, -0.45, 0.11, 0.1, GRIJS, 'y', 8);
    hef.box(x, 0.27, -0.45, 0.78, 0.025, 0.07, BLINK, 0, 0, k * 0.8); // de mesjes
  }
  // de beschermkap met de zeilflappen rondom
  const boven = [[-1.52, 0.72, 0.1], [1.52, 0.72, 0.1], [1.52, 0.72, -0.62], [-1.52, 0.72, -0.62]];
  const onder = [[-1.66, 0.4, 0.22], [1.66, 0.4, 0.22], [1.66, 0.4, -0.92], [-1.66, 0.4, -0.92]];
  plaat(hef, boven[0], boven[1], boven[2], boven[3], ROOD, DONKER);
  for (let k = 1; k < 4; k++) { const n = (k + 1) % 4; plaat(hef, onder[k], onder[n], boven[n], boven[k], DONKER); }
}

function aanhanger(vast) {
  vast.box(0, 0.98, -0.1, 2.2, 0.1, 3.5, HOUT);
  for (const s of [-1, 1]) {
    for (const [y, k] of [[1.16, HOUT], [1.45, HOUTDONKER], [1.74, HOUT]]) vast.box(s * 1.11, y, -0.1, 0.07, 0.27, 3.5, k);
    for (const z of [-1.82, -0.66, 0.5, 1.62]) vast.box(s * 1.16, 1.42, z, 0.08, 0.98, 0.1, DONKER);
    balk(vast, [s * 0.5, 0.86, -1.8], [s * 0.5, 0.86, 1.6], 0.08, DONKER);
    balk(vast, [s * 0.5, 0.86, 1.6], [0, 0.72, 2.65], 0.07, DONKER); // de dissel
    for (const z of [-1.2, -0.02]) wiel(vast, s * 1.0, z, 0.52, 0.3);
    vast.box(s * 1.2, 1.1, -0.61, 0.12, 0.05, 2.45, DONKER); // het spatbord
    vast.box(s * 0.92, 0.95, -1.9, 0.18, 0.12, 0.05, ROOD);
  }
  for (const [z, k] of [[1.68, HOUTDONKER], [-1.88, HOUT]]) vast.box(0, 1.45, z, 2.2, 0.86, 0.08, k);
  ton(vast, 0, 0.72, 2.68, 0.09, 0.06, GRIJS, 'y', 8);
}

const BOUWERS = { ploeg, cultivator, zaaimachine, mestverspreider, spuit, maaier, aanhanger };

// Breedte en lengte (m) per type, voor de plek op het erf en de koppeling.
export const AFMETING = { ploeg: [2.0, 2.2], cultivator: [3.0, 1.8], zaaimachine: [3.0, 1.8], mestverspreider: [2.4, 3.0], spuit: [5.0, 1.8], maaier: [3.2, 1.6], aanhanger: [2.3, 4.6] };
export const GEWAS_KLEUR = { aardappelen: 0xb99b5a, bieten: 0x8d4a52, graan: 0xd9b84a, gras: 0x6fb04a, uien: 0xc9a24f, fruit: 0xc8503a };

function mesh(B) {
  if (!B.groups[0].p.length) return null;
  return new THREE.Mesh(B.build(), new THREE.MeshLambertMaterial({ vertexColors: true }));
}

export function bouwWerktuig(type) {
  const g = new THREE.Group();
  const hef = new THREE.Group();
  g.add(hef);
  g.userData.hef = hef;
  const vast = new GeoBuilder(), aanDeHef = new GeoBuilder();
  if (BOUWERS[type]) BOUWERS[type](vast, aanDeHef);
  for (const [B, ouder] of [[vast, g], [aanDeHef, hef]]) { const m = mesh(B); if (m) ouder.add(m); }
  if (type === 'aanhanger') {
    const lading = new THREE.Mesh(new THREE.BoxGeometry(2.0, 1, 3.3), new THREE.MeshLambertMaterial({ color: 0xb99b5a }));
    lading.position.z = -0.1;
    lading.visible = false;
    g.add(lading);
    g.userData.lading = lading;
  }
  g.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  return g;
}

// De lading van de aanhanger zichtbaar: hoogte volgens het aandeel van de capaciteit (0..1), kleur van het gewas.
export function zetLading(g, aandeel, gewas) {
  const l = g && g.userData.lading;
  if (!l) return;
  l.visible = aandeel > 0.01;
  const h = Math.max(0.05, 0.85 * Math.min(1, aandeel));
  l.scale.y = h;
  l.position.y = 1.0 + h / 2;
  l.material.color.setHex(GEWAS_KLEUR[gewas] || 0xb99b5a);
}

// De hef: een werktuig dat omhoog hangt zit 0,55 m boven de grond, omlaag staat het erop.
export function zetHef(g, omlaag) {
  if (g && g.userData.hef) g.userData.hef.position.y = omlaag ? 0 : 0.55;
}

export function ruimWerktuig(g) {
  if (!g) return;
  if (g.parent) g.parent.remove(g);
  g.traverse((o) => { if (o.geometry) o.geometry.dispose(); if (o.material) o.material.dispose(); });
}
