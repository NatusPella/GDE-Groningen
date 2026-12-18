// De losse voorwerpen van de verhaalscènes (cutscenes): één bouwer per soort, laag-poly, met een eigen
// polygoonbudget (DECOR_BUDGET). Voertuigen en dieren komen uit de wereld (cutscenemodels.js), alleen
// "decor" wordt hier gebouwd. Elk model heeft zijn oorsprong op de grond en +x als voorkant; 2 tot 6
// materialen, een herkenbaar silhouet en geen NaN (scripts/verhaal_props_audit.mjs meet dat). De kwaliteitsnorm per voorwerp staat in
// PROP_NORM (cutscenemodels.js); een nieuw voorwerp komt hier en nergens anders (scripts/cutscene_assets_audit.mjs).
// Verplaatst uit cutscenehost.js (PROP_MAKERS) en uitgebreid met de voorwerpen die scènes noemden maar
// als "doos" of "bord" werden getekend (klomp, stempel, statief, krat, ...), #1121.
import * as THREE from 'three';
import { propGeometry } from './propmodels3d.js';
import { PROP_REGISTER, CUTSCENE_PROPS, propLodSpec } from './propregister.js';
import { DitherLOD } from './lod3d.js';
import { lodLevelCount } from './lodlevels.js';

const MATS = {};
const mat = (c, o = {}) => (MATS[c + JSON.stringify(o)] ||= new THREE.MeshStandardMaterial({ color: c, roughness: 0.8, ...o }));
const put = (m, x, y, z) => { m.position.set(x, y, z); m.castShadow = true; return m; };
const box = (w, h, d, c, y = h / 2, x = 0, z = 0, o = {}) => put(new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat(c, o)), x, y, z);
const cyl = (r, h, c, y = h / 2, x = 0, z = 0, seg = 8, r2 = r) => put(new THREE.Mesh(new THREE.CylinderGeometry(r2, r, h, seg), mat(c)), x, y, z);
const ball = (r, c, y, x = 0, z = 0, sy = 1, detail = 1) => { const m = put(new THREE.Mesh(new THREE.IcosahedronGeometry(r, detail), mat(c)), x, y, z); m.scale.y = sy; return m; };
const grp = (...kids) => { const g = new THREE.Group(); g.add(...kids); return g; };
const tilt = (m, rx = 0, ry = 0, rz = 0) => { m.rotation.set(rx, ry, rz); return m; };

// De gedeelde props uit het register (propregister.js): dezelfde geometrie als op straat in de wereld, één mesh met vertexkleuren.
const VERTEXKLEUR = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8, metalness: 0.1 });
// Een prop met een LOD-opgave (vetvat, jerrycan) krijgt per niveau een mesh met een eigen kopie van het materiaal (de dither-
// uniform hoort bij het exemplaar; het programma is gedeeld) en een DitherLOD die de overgang regelt (lod3d.js).
const registerProp = (id) => () => {
  const lod = propLodSpec(id);
  if (!lod) { const m = new THREE.Mesh(propGeometry(id), VERTEXKLEUR); m.castShadow = true; return grp(m); }
  const g = new THREE.Group(), niveaus = [];
  for (let n = 0; n < lodLevelCount(lod); n++) {
    const mat = VERTEXKLEUR.clone();
    const m = new THREE.Mesh(propGeometry(id, n), mat);
    m.castShadow = true;
    m.userData.lodNiveau = n;
    g.add(m);
    niveaus.push([mat]);
  }
  const d = new DitherLOD(lod, niveaus);
  g.add(d);
  g.userData.lod = d;
  return g;
};

// de letters van een bord in de scène (3D-textuur, geen UI): kleur als getal, lettertype van de sticker
const css = (n) => '#' + n.toString(16).padStart(6, '0');
const BORDFONT = (px) => `700 ${px}px sans-serif`;
export const DECOR_MAKERS = {
  ...Object.fromEntries(CUTSCENE_PROPS.map((id) => [id, registerProp(id)])),
  // --- regie H1 tot H3 (28-11, #1404): de voorwerpen die de reisscènes van het eerste uur noemen en die eerst ontbraken ---
  // een kraam op de Vismarkt: schraagtafel, vier palen met een gestreepte luifel, kratten met vis en een emmer bloemen
  marktkraam: () => {
    const g = grp(box(0.8, 0.76, 1.8, 0x8a6a46, 0.38), box(1.0, 0.05, 2.0, 0xd8d2c4, 0.79));
    for (const z of [-0.95, 0.95]) g.add(box(0.06, 2.2, 0.06, 0x5b4630, 1.1, -0.45, z), box(0.06, 1.9, 0.06, 0x5b4630, 0.95, 0.45, z));
    for (let i = 0; i < 5; i++) g.add(tilt(box(1.3, 0.05, 0.4, i % 2 ? 0xf2f0ea : 0xc8442c, 2.1, 0, -0.8 + i * 0.4), 0, 0, -0.14));
    for (const z of [-0.55, 0.15]) g.add(box(0.4, 0.12, 0.5, 0x8a6a46, 0.86, 0.1, z), box(0.34, 0.04, 0.44, 0xa8b8c4, 0.94, 0.1, z));
    g.add(cyl(0.13, 0.3, 0x5a8fb0, 0.97, 0.15, 0.7, 8, 0.15), ball(0.08, 0xe8c030, 1.18, 0.15, 0.7));
    return g;
  },
  // het bord VRIJE STANDPLAATS (h1-vismarkt): paal, wit bord met rode kop en de echte tekst (3D-textuur, zoals de sticker)
  standplaatsbord: () => {
    const g = grp(box(0.07, 2.0, 0.07, 0x666666, 1.0), box(0.04, 0.7, 1.0, 0xf2f0ea, 1.85), box(0.045, 0.12, 1.04, 0xc8261e, 2.14), box(0.05, 0.04, 1.06, 0x3c3f45, 1.5));
    if (typeof document !== 'undefined') {
      const cv = document.createElement('canvas');
      cv.width = 256; cv.height = 128;
      const c = cv.getContext('2d');
      c.fillStyle = css(0xf2f0ea); c.fillRect(0, 0, 256, 128);
      c.fillStyle = css(0x20232a); c.font = BORDFONT(34); c.textAlign = 'center'; c.textBaseline = 'middle';
      c.fillText('VRIJE', 128, 40); c.fillText('STANDPLAATS', 128, 86);
      const m = new THREE.Mesh(new THREE.PlaneGeometry(0.94, 0.5), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(cv) }));
      m.rotation.y = Math.PI / 2; m.position.set(0.026, 1.8, 0);
      g.add(m);
    }
    return g;
  },
  // de pui van Pand & Poen (N1): drie treden, een deur in een kozijn en een bord erboven met de naam van de zaak
  winkelpui: () => {
    const g = grp(box(0.9, 0.18, 2.0, 0xb8b2a6, 0.09, 0.9), box(0.6, 0.36, 1.8, 0xb8b2a6, 0.18, 0.6), box(0.3, 0.54, 1.6, 0xb8b2a6, 0.27, 0.35));
    g.add(box(0.2, 2.5, 2.6, 0xa89a82, 1.45, -0.05), box(0.06, 2.0, 0.9, 0x3a4a5a, 1.55, 0.05), box(0.08, 2.1, 0.07, 0x5b4630, 1.6, 0.07, 0.5), box(0.08, 2.1, 0.07, 0x5b4630, 1.6, 0.07, -0.5), box(0.08, 0.07, 1.1, 0x5b4630, 2.62, 0.07));
    g.add(box(0.14, 0.45, 2.2, 0x23303f, 3.05, 0.04));
    if (typeof document !== 'undefined') {
      const cv = document.createElement('canvas');
      cv.width = 256; cv.height = 56;
      const c = cv.getContext('2d');
      c.fillStyle = css(0x23303f); c.fillRect(0, 0, 256, 56);
      c.fillStyle = css(0xe8d8a8); c.font = BORDFONT(32); c.textAlign = 'center'; c.textBaseline = 'middle';
      c.fillText('PAND & POEN', 128, 30);
      const m = new THREE.Mesh(new THREE.PlaneGeometry(2.1, 0.4), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(cv) }));
      m.rotation.y = Math.PI / 2; m.position.set(0.115, 3.05, 0);
      g.add(m);
    }
    return g;
  },
  // een kopieermachine op een steekkar: kast met klep, glasplaat, papierlade en paneel; twee rails en twee wielen
  kopieermachine: () => {
    const g = grp(box(0.7, 0.7, 0.9, 0xd8d4c8, 0.75), box(0.72, 0.07, 0.94, 0x8a8f98, 1.14), box(0.5, 0.01, 0.7, 0x9fc4d0, 1.18, 0, 0), box(0.04, 0.12, 0.3, 0x3a3d44, 1.0, 0.37, 0), box(0.3, 0.05, 0.5, 0x3a3d44, 0.55, 0.45, 0), box(0.05, 0.08, 0.22, 0x2f5d9e, 1.0, 0.36, -0.28));
    for (const z of [-0.3, 0.3]) g.add(box(0.04, 1.55, 0.04, 0x6a6f78, 0.78, -0.4, z), tilt(cyl(0.11, 0.05, 0x222222, 0.11, -0.2, z * 1.3, 10), Math.PI / 2, 0, 0));
    g.add(box(0.28, 0.03, 0.8, 0x6a6f78, 0.38, -0.2, 0));
    return g;
  },
  // een deelscooter in neon-oranje: voetplank, stuurkolom met stuur, accukast en twee wielen
  scooter: () => {
    const g = grp(box(0.9, 0.05, 0.2, 0xff6a1a, 0.2), box(0.25, 0.28, 0.18, 0xff8a3a, 0.36, -0.35), box(0.05, 0.85, 0.05, 0x333840, 0.62, 0.5), box(0.05, 0.05, 0.46, 0x15181c, 1.04, 0.5), box(0.1, 0.04, 0.12, 0xf2f0ea, 0.84, 0.5));
    for (const x of [-0.5, 0.52]) g.add(tilt(cyl(0.11, 0.05, 0x15181c, 0.11, x, 0, 10), Math.PI / 2, 0, 0));
    return g;
  },
  // de balie van het politiebureau: houten front met blauwe band, blad, belletje en een stempelkussen
  balie: () => {
    const g = grp(box(0.6, 1.0, 2.4, 0x6b5a46, 0.5), box(0.72, 0.05, 2.5, 0xd8d2c4, 1.03), box(0.62, 0.12, 2.42, 0x2a4a8a, 0.78));
    g.add(cyl(0.07, 0.03, 0xc9a227, 1.075, 0.12, 0.5, 10), ball(0.035, 0xc9a227, 1.12, 0.12, 0.5), box(0.14, 0.02, 0.1, 0x2a3a5a, 1.07, 0.1, -0.2), box(0.2, 0.01, 0.15, 0xf7f4e8, 1.065, 0.05, -0.6));
    return g;
  },
  // de koperen bel van de omroeper: houten handvat en een uitlopende klok met klepel
  omroepbel: () => grp(cyl(0.022, 0.16, 0x6b4a2e, 0.08), cyl(0.07, 0.12, 0xc9a227, 0.22, 0, 0, 12, 0.03), cyl(0.075, 0.015, 0xb8901e, 0.155, 0, 0, 12), ball(0.018, 0x3a2a14, 0.15)),
  // een terrastafel met twee stoelen en een parasol
  terrastafel: () => {
    const g = grp(cyl(0.4, 0.04, 0xe8e3d6, 0.75, 0, 0, 12), cyl(0.04, 0.72, 0x3c3f45, 0.36), cyl(0.2, 0.03, 0x3c3f45, 0.015, 0, 0, 10), cyl(0.03, 2.3, 0xa8a8a8, 1.15, 0, 0, 6), cyl(1.15, 0.3, 0xc8442c, 2.3, 0, 0, 10, 0.05));
    for (const z of [-0.65, 0.65]) g.add(box(0.4, 0.04, 0.4, 0x8a6a46, 0.45, 0, z), box(0.04, 0.45, 0.4, 0x8a6a46, 0.7, z > 0 ? 0 : 0, z + (z > 0 ? 0.2 : -0.2)), box(0.03, 0.45, 0.03, 0x3c3f45, 0.22, 0.17, z + 0.17), box(0.03, 0.45, 0.03, 0x3c3f45, 0.22, -0.17, z - 0.17));
    return g;
  },
  // het blad met vier glazen (N10): ronde plaat met een rand en vier glazen
  dienblad: () => {
    const g = grp(cyl(0.2, 0.015, 0xb8bcc4, 0.008, 0, 0, 14), cyl(0.205, 0.02, 0x8a8f98, 0.012, 0, 0, 14));
    for (const [x, z] of [[0.08, 0.08], [-0.08, 0.08], [0.08, -0.08], [-0.08, -0.08]]) g.add(cyl(0.03, 0.11, 0xcfe8ee, 0.075, x, z, 8, 0.036));
    return g;
  },
  // de tablet van Sander (h2-scooters): zwart kader, blauw scherm
  tablet: () => grp(box(0.17, 0.012, 0.24, 0x15181c, 0.006), box(0.15, 0.013, 0.21, 0x8ec6e8, 0.006)),
  // het huisje van Beppe (N3): muren, zadeldak met gevels, deur met kozijn, twee ramen, schoorsteen en een rij laarsjes bij de deur
  boerenhuisje: () => {
    const g = grp(box(4.4, 2.6, 5.8, 0xd8c9a8, 1.3), box(0.08, 2.0, 0.92, 0x7a3a2a, 1.0, 2.24, 0), box(0.1, 2.1, 0.07, 0xf2f0ea, 1.05, 2.25, 0.5), box(0.1, 2.1, 0.07, 0xf2f0ea, 1.05, 2.25, -0.5), box(0.1, 0.07, 1.07, 0xf2f0ea, 2.07, 2.25, 0));
    for (const z of [-1.9, 1.9]) g.add(box(0.08, 0.9, 0.8, 0xaee0d8, 1.5, 2.23, z), box(0.1, 0.07, 0.9, 0xf2f0ea, 1.98, 2.24, z), box(0.1, 0.07, 0.9, 0xf2f0ea, 1.02, 2.24, z));
    g.add(tilt(box(2.75, 0.12, 6.2, 0x8a3a2a, 3.38, -1.1), 0, 0, 0.62), tilt(box(2.75, 0.12, 6.2, 0x8a3a2a, 3.38, 1.1), 0, 0, -0.62));
    for (const z of [-2.9, 2.9]) g.add(box(3.6, 0.5, 0.06, 0xd8c9a8, 2.85, 0, z), box(2.4, 0.5, 0.06, 0xd8c9a8, 3.35, 0, z), box(1.2, 0.5, 0.06, 0xd8c9a8, 3.85, 0, z));
    g.add(box(0.5, 1.2, 0.5, 0x8a5a3a, 4.1, -1.2, 1.8));
    for (let k = 0; k < 4; k++) g.add(box(0.12, 0.28, 0.1, 0x2f4a66, 0.16, 2.5, 1.0 + k * 0.2), box(0.16, 0.04, 0.12, 0x15181c, 0.02, 2.52, 1.0 + k * 0.2));
    return g;
  },
  // een matras met een bies en een kussen (de verhuisbeats van de opening)
  matras: () => grp(box(1.9, 0.2, 1.0, 0x6b8fb8, 0.1), box(1.9, 0.02, 0.05, 0xe8e3d6, 0.21), box(1.94, 0.04, 1.04, 0x4c6f96, 0.04), box(0.4, 0.1, 0.55, 0xf2efe6, 0.25, -0.7)),
  doos: () => grp(box(0.5, 0.38, 0.4, 0xb98d56), box(0.52, 0.04, 0.12, 0xe8d3a8, 0.38)),
  // een koffer met hoeken, een greep en twee sloten
  koffer: () => grp(box(0.55, 0.38, 0.2, 0x3b4a6b), box(0.2, 0.04, 0.05, 0x222222, 0.4), box(0.04, 0.05, 0.22, 0xc9a227, 0.28, 0.2), box(0.04, 0.05, 0.22, 0xc9a227, 0.28, -0.2), box(0.56, 0.03, 0.21, 0x2a3550, 0.02)),
  // a bag with a flap, a buckle and a handle (a plain red block read as a placeholder up close, M03.2)
  // een heteluchtballon (L2, de ballon van Us Mem Snacks): de oorsprong is de vloer van de open mand (0,9 m hoge rand, de figuren staan erin);
  // de envelop hangt erboven met een rode band, vier kabels en een brander
  luchtballon: () => {
    const g = grp(box(1.5, 0.08, 1.3, 0xa27d4c, 0.04), box(1.5, 0.9, 0.06, 0xa27d4c, 0.5, 0, 0.62), box(1.5, 0.9, 0.06, 0xa27d4c, 0.5, 0, -0.62), box(0.06, 0.9, 1.3, 0xa27d4c, 0.5, 0.72, 0), box(0.06, 0.9, 1.3, 0xa27d4c, 0.5, -0.72, 0), box(1.56, 0.07, 1.36, 0x5c4328, 0.97), cyl(0.28, 0.4, 0x3a3c40, 2.7, 0, 0, 10, 0.32));
    g.add(ball(4.4, 0xf2c230, 7.4, 0, 0, 1.22, 3), put(new THREE.Mesh(new THREE.CylinderGeometry(4.34, 4.34, 0.9, 20, 1, true), mat(0xc0392b, { side: THREE.DoubleSide })), 0, 7.4, 0));
    for (const [x, z] of [[0.7, 0.6], [-0.7, 0.6], [0.7, -0.6], [-0.7, -0.6]]) g.add(box(0.03, 2.4, 0.03, 0x2b2620, 2.1, x * 1.4, z * 1.5));
    return g;
  },
  tas: () => grp(box(0.4, 0.3, 0.2, 0x9e3027), box(0.42, 0.1, 0.22, 0x7a231c, 0.27), box(0.06, 0.06, 0.02, 0xd8b45a, 0.2, 0.0, 0.11), box(0.22, 0.03, 0.03, 0x3a2a20, 0.34)),
  // een voetbal: witte bol met zes donkere vlakken (de bal van Jelle en Veendam)
  bal: () => {
    const g = grp(ball(0.15, 0xf4f1e8, 0.15));
    const dirs = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, 0, 1], [0, 0, -1], [0.7, 0.7, 0.1], [-0.6, 0.6, 0.5]];
    for (const d of dirs) {
      const n = new THREE.Vector3(...d).normalize();
      const p = new THREE.Mesh(new THREE.CircleGeometry(0.058, 5), mat(0x20232a));
      p.position.copy(n).multiplyScalar(0.156).y += 0.15;
      p.lookAt(p.position.clone().add(n));
      g.add(p);
    }
    return g;
  },
  bord: () => grp(box(0.05, 1.2, 0.05, 0x666666), box(0.7, 0.45, 0.04, 0xf2f0ea, 1.3), box(0.74, 0.49, 0.03, 0x3c3f45, 1.3)),
  radio: () => grp(box(0.4, 0.22, 0.14, 0x6b4a2e), box(0.12, 0.12, 0.02, 0xd8c88a, 0.12, 0.08, 0.08), box(0.02, 0.3, 0.02, 0xaaaaaa, 0.35, -0.15)),
  automaat: () => grp(box(0.8, 1.5, 0.6, 0x7a808a, 0.75), box(0.5, 0.3, 0.02, 0xaee0d8, 1.15, 0.0, 0.31), box(0.4, 0.04, 0.02, 0x15181c, 0.8, 0.0, 0.31)),
  duiventil: () => {
    // a loft on legs: planks, a pitched roof, small doorways
    const g = new THREE.Group();
    for (const x of [-0.55, 0.55]) for (const z of [-0.3, 0.3]) g.add(box(0.08, 1.0, 0.08, 0x5b4630, 0.5, x, z));
    g.add(box(1.4, 0.9, 0.8, 0x8a6a46, 1.45), box(1.6, 0.08, 1.0, 0x3c3f45, 1.95), box(1.2, 0.08, 0.9, 0x3c3f45, 2.08), box(0.02, 0.2, 0.2, 0x15181c, 1.5, 0.71, -0.2), box(0.02, 0.2, 0.2, 0x15181c, 1.5, 0.71, 0.2));
    return g;
  },
  zuil: () => grp(box(0.4, 1.25, 0.4, 0xb23a3a, 0.62), box(0.3, 0.2, 0.02, 0xe8d98a, 1.2, 0.0, 0.21), box(0.1, 0.06, 0.02, 0xf2f0ea, 0.9, 0.0, 0.21)),
  // een klembord met klem en regels
  klembord: () => grp(box(0.3, 0.02, 0.4, 0x8a6a46, 0.01), box(0.26, 0.012, 0.34, 0xf2f0ea, 0.026), box(0.12, 0.03, 0.04, 0x9aa0a8, 0.04, 0, -0.17), box(0.2, 0.004, 0.012, 0x5b4a36, 0.034, 0, 0.02), box(0.2, 0.004, 0.012, 0x5b4a36, 0.034, 0, 0.07)),
  // a bumper car for the fair (#864): a small cart with a rubber rim, not a full Escapade
  botsauto: () => grp(box(1.7, 0.26, 1.0, 0x222831, 0.17), box(1.35, 0.4, 0.85, 0xc4402c, 0.5), box(1.0, 0.34, 0.6, 0xe8e2d2, 0.82, -0.2), box(1.74, 0.14, 1.04, 0x2f5d9e, 0.3)),
  // een los briefje (#740: het dankbriefje op de klomp): een vel papier met één geschreven regel
  briefje: () => grp(box(0.21, 0.012, 0.15, 0xf7f4e8, 0.01), box(0.15, 0.006, 0.014, 0x5b4a36, 0.017)),

  // --- nieuw (#1121): voorwerpen die een scène noemt en die eerst als doos of bord stonden ---
  // de klomp van het dankbriefje en de overweg: een houten schoen met open boord en een hak
  klomp: () => {
    const g = new THREE.Group();
    g.add(box(0.32, 0.03, 0.12, 0xa8741f, 0.015), box(0.2, 0.09, 0.11, 0xd8a24a, 0.075, -0.05));
    const neus = ball(0.06, 0xd8a24a, 0.065, 0.13, 0, 0.9); neus.scale.x = 1.5; g.add(neus);
    g.add(box(0.12, 0.012, 0.08, 0x3a2a14, 0.122, -0.08), box(0.06, 0.04, 0.12, 0xa8741f, 0.03, -0.13));
    return g;
  },
  // het stempel van het Loket: houten knop, metalen schacht, rubberen blok en een inktkussen
  stempel: () => grp(box(0.18, 0.02, 0.12, 0x2a3a5a, 0.01, 0, 0.16), box(0.1, 0.04, 0.06, 0x7a1f1f, 0.02, 0, 0.16), cyl(0.04, 0.05, 0x6b4a2e, 0.045, 0, 0, 8), cyl(0.012, 0.06, 0x9aa0a8, 0.09), ball(0.04, 0x6b4a2e, 0.15)),
  // de pinpas: een te grote bankpas (leesbaar op een tafel) met chip en magneetstrip
  pinpas: () => grp(box(0.12, 0.006, 0.075, 0x2f5d9e, 0.003), box(0.12, 0.0065, 0.016, 0x15181c, 0.0033, 0, 0.02), box(0.022, 0.0075, 0.018, 0xd8b45a, 0.0038, -0.035, -0.012)),
  // een dossiermap met een tabblad en een rubber, papier steekt eruit
  map: () => grp(box(0.32, 0.02, 0.24, 0xc9a24a, 0.01), box(0.1, 0.02, 0.03, 0xb28a2e, 0.01, 0.0, -0.135), box(0.29, 0.012, 0.21, 0xf2f0ea, 0.026), box(0.012, 0.024, 0.24, 0x8a6a2e, 0.012, -0.16)),
  // een bierviltje: rond, met een rode rand
  bierviltje: () => grp(cyl(0.05, 0.008, 0xe8d6a8, 0.004, 0, 0, 14), cyl(0.036, 0.0095, 0x9e3027, 0.0045, 0, 0, 14)),
  // een ingelijste foto op een houten ezel (de prijs van 1953): twee poten met een steunpoot, lijst, foto en passe-partout
  fotolijst: () => {
    const g = new THREE.Group();
    for (const z of [-0.14, 0.14]) g.add(tilt(box(0.03, 1.2, 0.03, 0x5b4630, 0.6, 0, z), 0, 0, 0.12));
    g.add(tilt(box(0.03, 1.2, 0.03, 0x5b4630, 0.6, -0.22, 0), 0, 0, -0.25));
    g.add(tilt(box(0.03, 0.46, 0.36, 0x5b4630, 1.18, 0.02, 0), 0, 0, 0.12), tilt(box(0.012, 0.38, 0.28, 0xf0ead8, 1.18, 0.04, 0), 0, 0, 0.12), tilt(box(0.01, 0.28, 0.2, 0x6a5a48, 1.18, 0.05, 0), 0, 0, 0.12));
    return g;
  },
  // het statief van de streamer: drie poten, een telefoon en een ringlamp
  statief: () => {
    const g = new THREE.Group();
    for (const a of [0, 2.1, 4.2]) { const l = box(0.025, 1.25, 0.025, 0x1c1c1f, 0.6, Math.cos(a) * 0.22, Math.sin(a) * 0.22); l.rotation.set(Math.sin(a) * 0.18, 0, -Math.cos(a) * 0.18); g.add(l); }
    g.add(box(0.07, 0.12, 0.2, 0x2a2d33, 1.34), box(0.004, 0.1, 0.17, 0x7ab4d8, 1.34, 0.037));
    g.add(tilt(put(new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.018, 5, 14), mat(0xf6f3e6, { emissive: 0xf6f3e6, emissiveIntensity: 0.5 })), 0.05, 1.34, 0), 0, Math.PI / 2, 0));
    return g;
  },
  // een krat (eieren, Vet van Grunn): latten, hoekstijlen en een rij eieren erop
  krat: () => {
    const g = grp(box(0.5, 0.04, 0.34, 0x8a6238, 0.02), box(0.5, 0.05, 0.02, 0x8a6238, 0.1, 0, 0.16), box(0.5, 0.05, 0.02, 0x8a6238, 0.2, 0, 0.16), box(0.5, 0.05, 0.02, 0x8a6238, 0.1, 0, -0.16), box(0.5, 0.05, 0.02, 0x8a6238, 0.2, 0, -0.16));
    for (const [x, z] of [[-0.24, -0.15], [0.24, -0.15], [-0.24, 0.15], [0.24, 0.15]]) g.add(box(0.03, 0.26, 0.03, 0x5b4630, 0.13, x, z));
    for (let i = 0; i < 6; i++) g.add(ball(0.045, 0xf0e4c8, 0.09, -0.2 + (i % 3) * 0.2, i < 3 ? -0.07 : 0.07, 1.25, 0));
    return g;
  },
  // een kookpan met deksel en twee oren (frituurpannen; de krentjebrij van Oma)
  pan: () => grp(cyl(0.2, 0.22, 0x8a8f98, 0.11, 0, 0, 12), cyl(0.205, 0.04, 0x5a5f68, 0.24, 0, 0, 12), ball(0.03, 0x15181c, 0.285), box(0.1, 0.03, 0.04, 0x15181c, 0.18, 0, 0.23), box(0.1, 0.03, 0.04, 0x15181c, 0.18, 0, -0.23)),
  // een doos vuurwerk met drie pijlen (de overweg bij Zuidhorn)
  vuurwerk: () => {
    const g = grp(box(0.5, 0.2, 0.34, 0xc4402c, 0.1), box(0.52, 0.03, 0.36, 0xf2c94c, 0.2));
    for (const z of [-0.1, 0, 0.1]) g.add(cyl(0.02, 0.42, 0x2f5d9e, 0.4, 0, z, 6), cyl(0.0, 0.07, 0xc4402c, 0.64, 0, z, 6, 0.022));
    return g;
  },
  // een koelbox met wit deksel en greep (het picknickuitje van Geesje)
  koelbox: () => grp(box(0.6, 0.3, 0.4, 0x2f6fb0, 0.15), box(0.62, 0.06, 0.42, 0xf2f0ea, 0.33), box(0.22, 0.03, 0.04, 0x15181c, 0.4)),
  // een jas, opgevouwen over een tafel of arm: romp, twee mouwen en een kraag
  jas: () => grp(box(0.42, 0.08, 0.3, 0x3a4a6a), box(0.3, 0.07, 0.09, 0x33415e, 0.075, 0.02, 0.2), box(0.3, 0.07, 0.09, 0x33415e, 0.075, 0.02, -0.2), box(0.08, 0.05, 0.22, 0x1c2438, 0.105, 0.19)),
  // een aktetas met een bruin leren handvat en een goudkleurig slot
  aktetas: () => grp(box(0.46, 0.32, 0.12, 0x5b3a22, 0.16), box(0.16, 0.03, 0.04, 0x3a2412, 0.34), box(0.04, 0.05, 0.13, 0xc9a227, 0.22, 0.17)),
  // hesjes van de bouwploeg: gestapeld, oranje met een lichtgevende streep
  hesjes: () => grp(box(0.5, 0.08, 0.4, 0xe8742a, 0.04), box(0.5, 0.04, 0.06, 0xe8e8d8, 0.1, 0, 0.1), box(0.48, 0.08, 0.38, 0xe8742a, 0.12, 0.01, 0.01), box(0.5, 0.04, 0.06, 0xe8e8d8, 0.18, 0, -0.1)),
  // een zeecontainer (10 voet): gegolfde wanden, deurbalken en hoekstukken (de terminal van Lammert)
  container: () => {
    const g = grp(box(3.0, 2.4, 2.4, 0x9a3b2a, 1.4), box(3.1, 0.12, 2.5, 0x6e2a1e, 0.06), box(3.1, 0.12, 2.5, 0x6e2a1e, 2.66));
    for (let i = 0; i < 6; i++) for (const s of [-1, 1]) g.add(box(0.06, 2.2, 0.05, 0x7e2f21, 1.4, -1.25 + i * 0.5, s * 1.2));
    for (const z of [-0.45, 0.45]) g.add(box(0.05, 2.2, 0.06, 0x9aa0a8, 1.4, 1.52, z));
    return g;
  },
  // een scherm op een voet: zwart kader, lichtgevend vlak (het nummerscherm bij het Loket; de logs van Wiebelwerk)
  scherm: () => grp(box(0.3, 0.05, 0.3, 0x2a2d33, 0.025), box(0.06, 0.9, 0.06, 0x2a2d33, 0.5), box(0.06, 0.62, 0.9, 0x15181c, 1.3), box(0.01, 0.52, 0.8, 0x2a6a5a, 1.3, 0.036, 0, { emissive: 0x2a6a5a }), box(0.012, 0.12, 0.3, 0xe85a3a, 1.36, 0.04, -0.12)),
  // een bewakingscamera op een paal (M18.8 en M18.9, Wiebelwerk): voet, paal en een kast met lens en een rood lampje; kijkt langs +x
  bewakingscamera: () => {
    const g = grp(cyl(0.16, 0.05, 0x2a2d33, 0.025), cyl(0.04, 2.35, 0x4a4f57, 1.2), box(0.5, 0.15, 0.17, 0xcfd3d8, 2.45, 0.1), cyl(0.07, 0.08, 0x15181c, 2.45, 0.38, 0, 8));
    g.children[3].rotation.z = Math.PI / 2;
    g.add(box(0.03, 0.04, 0.04, 0xe84a3a, 2.52, 0.2, -0.05, { emissive: 0xe84a3a }));
    return g;
  },
  // de serverdeur van Wiebelwerk (M18.8): een stalen deur in een kozijn met een toetsenbord en een groen-rood lampje; voorkant +x
  serverdeur: () => grp(box(0.1, 2.2, 0.1, 0x30383f, 1.1, 0, -0.62), box(0.1, 2.2, 0.1, 0x30383f, 1.1, 0, 0.62), box(0.1, 0.1, 1.34, 0x30383f, 2.25), box(0.06, 2.1, 1.14, 0x9aa4ac, 1.05, -0.01), box(0.1, 0.12, 0.05, 0x1b1f23, 1.05, 0.04, 0.46), box(0.06, 0.04, 0.04, 0xe84a3a, 1.2, 0.06, 0.46, { emissive: 0xe84a3a }), box(0.04, 0.03, 0.5, 0x1e9e56, 1.9, 0.04, 0)),
  // een prikbord op een ezel met vijf briefjes en rode punaises (het bord met de vijf vrienden, N8)
  prikbord: () => {
    const g = grp(box(0.04, 0.76, 1.0, 0x6b4a2e, 1.0), box(0.02, 0.68, 0.92, 0xc08f5a, 1.0, 0.012));
    for (const x of [-0.45, 0.45]) g.add(box(0.05, 1.35, 0.05, 0x5b4630, 0.67, 0, x * 1.1));
    [[-0.28, 1.15], [0.0, 1.2], [0.28, 1.12], [-0.14, 0.88], [0.18, 0.86]].forEach(([z, y], i) => {
      g.add(box(0.012, 0.2, 0.17, i % 2 ? 0xf2efe6 : 0xf3e6a8, y, 0.03, z));
      g.add(box(0.014, 0.025, 0.025, 0xc83a3a, y + 0.08, 0.04, z));
    });
    return g;
  },
  // het kantoor op wielen van Jelle (M15.5, TERPSTRA MOBIEL KANTOOR): een witte kist met een rij ramen, een deur, een bord in bedrijfsblauw,
  // een airco op het dak, een dissel voorop en twee assen. Laag-poly: veertien dozen en vier wielen.
  kantoorwagen: () => {
    const g = new THREE.Group();
    g.add(box(5.0, 0.18, 2.1, 0x3a3d42, 0.55), box(4.8, 2.0, 2.2, 0xe9e6dc, 1.65), box(4.9, 0.12, 2.3, 0x2c4a7a, 2.7), box(1.0, 0.3, 0.8, 0x9aa0a6, 2.9, -0.8, 0.3));
    for (const x of [-1.5, -0.2, 1.1]) for (const z of [-1.11, 1.11]) g.add(box(0.9, 0.7, 0.04, 0x2a3946, 2.0, x, z));
    g.add(box(0.9, 1.7, 0.04, 0x6b4a2e, 1.4, -2.0, 1.11), box(3.2, 0.4, 0.04, 0x2c4a7a, 1.15, 0.2, 1.11), box(3.0, 0.07, 0.05, 0xd8b45a, 1.15, 0.2, 1.12), box(3.2, 0.4, 0.04, 0x2c4a7a, 1.15, 0.2, -1.11));
    g.add(box(1.0, 0.1, 0.12, 0x3a3d42, 0.62, 2.9), box(0.12, 0.3, 0.12, 0x3a3d42, 0.5, 3.3));
    for (const x of [-1.6, -0.7]) for (const z of [-1.12, 1.12]) {
      const w = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.4, 0.25, 10), mat(0x1c1c1c));
      w.rotation.x = Math.PI / 2; w.position.set(x, 0.4, z); w.castShadow = true; g.add(w);
    }
    return g;
  },
  // F1: de verroeste frituuraanhanger aan het hek: romp, luik met klep, TE KOOP-bord, dissel en twee wielen (laag-poly, ca. 60 driehoeken per doos)
  frituuraanhanger: () => {
    const g = new THREE.Group();
    g.add(box(2.6, 1.3, 1.6, 0x9a6b4a, 0.95), box(2.7, 0.08, 1.7, 0x6f4b33, 1.64), box(1.3, 0.62, 0.05, 0x2b2622, 1.1, 0.1, 0.82), box(1.4, 0.05, 0.5, 0xb88a64, 1.45, 0.1, 1.05),
      box(0.05, 0.4, 0.05, 0x5a5048, 1.25, -0.5, 1.28), box(0.05, 0.4, 0.05, 0x5a5048, 1.25, 0.7, 1.28), box(1.5, 0.06, 0.08, 0x4a4540, 0.4, -2.0, 0), box(0.4, 0.3, 0.04, 0xf2efe4, 1.1, -0.85, 0.82));
    for (const z of [-0.95, 0.95]) { const w = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.34, 0.14, 10), mat(0x222428)); w.rotation.x = Math.PI / 2; w.position.set(0, 0.34, z); w.castShadow = true; g.add(w); }
    return g;
  },
  // F2: de friteuse: een rvs-kast met twee manden en een bedieningspaneel
  friteuse: () => { const g = new THREE.Group(); g.add(box(0.8, 0.9, 0.6, 0x9aa1a8, 0.45), box(0.3, 0.12, 0.4, 0x2a2d31, 0.95, -0.18, 0), box(0.3, 0.12, 0.4, 0x2a2d31, 0.95, 0.18, 0), box(0.5, 0.1, 0.02, 0xd8d2c0, 0.7, 0, 0.31), box(0.06, 0.06, 0.02, 0xc4402c, 0.7, 0.18, 0.32)); return g; },
  // F5: een deken om op de rand van het luik te zitten
  deken: () => { const g = new THREE.Group(); g.add(box(1.3, 0.03, 0.9, 0xc4402c, 0.02), box(1.3, 0.032, 0.12, 0xf2efe4, 0.021, 0, 0.2), box(1.3, 0.032, 0.12, 0xf2efe4, 0.021, 0, -0.2), box(0.12, 0.032, 0.9, 0xf2efe4, 0.021, 0.3, 0)); return g; },
  // de soeppan van Beppe (h15-jas; canon eigenaar 11-12: in het slot op de plank boven het luik, F5 en h16-vrijdag)
  soepketel: () => { const g = new THREE.Group(); const p = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.2, 0.3, 12), mat(0x9aa1a8)); p.position.y = 0.15; p.castShadow = true; const l = new THREE.Mesh(new THREE.CylinderGeometry(0.23, 0.23, 0.03, 12), mat(0x7e858c)); l.position.y = 0.32; g.add(p, l, box(0.1, 0.03, 0.03, 0x3a3128, 0.34), box(0.12, 0.04, 0.04, 0x3a3128, 0.2, 0.27, 0)); return g; },
  // F4: de pot mosterd van 1953, met een lap eromheen
  mosterdpot: () => { const g = new THREE.Group(); const p = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.14, 10), mat(0xe2b93b)); p.position.y = 0.07; p.castShadow = true; const l = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.03, 10), mat(0x7a5a2a)); l.position.y = 0.155; g.add(p, l, box(0.2, 0.01, 0.2, 0xe8e2d0, 0.17)); return g; },
  // F6: de kaart van de provincie op het luik: eenenveertig rode stippen (Us Mem Snacks) en één blauwe (de Vismarkt)
  kaart: () => {
    const g = new THREE.Group();
    g.add(box(0.9, 0.012, 0.65, 0xe8e0c4, 0.006));
    let s = 41;
    const rnd = () => { s = (s * 1103515245 + 12345) % 2147483648; return s / 2147483648; };
    for (let i = 0; i < 41; i++) g.add(box(0.025, 0.012, 0.025, 0xc4302a, 0.016, (rnd() - 0.5) * 0.78, (rnd() - 0.5) * 0.54));
    g.add(box(0.04, 0.014, 0.04, 0x2f5d9e, 0.018, 0.04, 0.02));
    return g;
  },
  // F1: het hek waar de aanhanger aan staat: twee palen en twee latten
  hek: () => { const g = new THREE.Group(); for (const x of [-1.2, 1.2]) g.add(box(0.1, 1.1, 0.1, 0x6b5a3e, 0.55, x, 0)); g.add(box(2.5, 0.08, 0.05, 0x7e6a48, 0.9), box(2.5, 0.08, 0.05, 0x7e6a48, 0.5)); return g; },
  // H2: de pinautomaat die Durk en Douwe uit de muur trokken, rechtop op een aanhangertje: bak met randen, twee wielen, dissel,
  // een kast met scherm, toetsenbord en kaartgleuf (was een losse grijze doos op een plaat in missionstory.js)
  pinautomaat: () => grp(
    box(2.2, 0.08, 1.4, 0x3a3a3a, 0.42), box(2.2, 0.18, 0.05, 0x2a2a2b, 0.55, 0, 0.68), box(2.2, 0.18, 0.05, 0x2a2a2b, 0.55, 0, -0.68),
    box(0.05, 0.18, 1.4, 0x2a2a2b, 0.55, 1.08), box(0.05, 0.18, 1.4, 0x2a2a2b, 0.55, -1.08),
    tilt(cyl(0.22, 0.12, 0x1b1b1b, 0.22, 0, 0.78, 10), Math.PI / 2), tilt(cyl(0.22, 0.12, 0x1b1b1b, 0.22, 0, -0.78, 10), Math.PI / 2),
    box(0.9, 0.05, 0.06, 0x555555, 0.42, 1.55),
    box(0.7, 1.6, 0.6, 0x9aa0a6, 1.27, 0, 0, { metalness: 0.4, roughness: 0.5 }),
    box(0.4, 0.28, 0.02, 0x1e9e56, 1.62, 0, 0.31, { emissive: 0x0c4a28 }),
    box(0.3, 0.14, 0.03, 0x2a2a2b, 1.36, 0, 0.31), box(0.12, 0.02, 0.03, 0x111111, 1.5, 0.16, 0.31),
  ),
  // de gouden bal (M10): metaal met een naad
  goudbal: () => grp(
    put(new THREE.Mesh(new THREE.IcosahedronGeometry(0.12, 2), mat(0xf2c14e, { metalness: 0.9, roughness: 0.28, emissive: 0x3a2804 })), 0, 0.12, 0),
    tilt(put(new THREE.Mesh(new THREE.TorusGeometry(0.121, 0.006, 4, 24), mat(0xb88a2a, { metalness: 0.9, roughness: 0.35 })), 0, 0.12, 0), Math.PI / 2),
  ),
  // de polsstok van het fierljeppen (M24): één meter lang vanaf de voet (de scène schaalt hem naar de lengte), hout met een greepband
  polsstok: () => grp(cyl(0.05, 1, 0x8a6a3a, 0.5, 0, 0, 6, 0.045), cyl(0.052, 0.12, 0x2a2a2b, 0.88, 0, 0, 6)),
  // drie glazen voor de toosts (H11): oorsprong op de bodem (missionstory.js glassMesh legt het midden in de hand)
  bierglas: () => glassOf('beer'),
  jeneverglas: () => glassOf('jenever'),
  wijnglas: () => glassOf('wine'),
  // de snackkiosk die "VERKOCHT" krijgt (de opening, c2-raam): kast, dak met overstek, luik met toonbank
  kiosk: () => grp(box(2.6, 2.3, 2.0, 0xe0b04a, 1.15), box(2.9, 0.12, 2.4, 0xb4492f, 2.36), box(0.04, 0.8, 1.3, 0x3a2a20, 1.45, 1.31), box(0.3, 0.06, 1.4, 0xd8d2c4, 1.0, 1.42)),
  // de sticker VERKOCHT (rood met witte letters en een witte rand), plat; +z is de voorkant
  sticker: () => {
    const ROOD = 0xc8261e; // de inkt van de sticker: 3D-textuur, geen UI-kleur
    const g = grp(box(1.56, 0.62, 0.005, 0xf4f1e8, 0.31));
    let face;
    if (typeof document !== 'undefined') {
      const cv = document.createElement('canvas');
      cv.width = 256; cv.height = 96;
      const c = cv.getContext('2d');
      c.fillStyle = '#' + ROOD.toString(16).padStart(6, '0'); c.fillRect(0, 0, 256, 96);
      c.fillStyle = '#ffffff'; c.font = '700 40px sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('VERKOCHT', 128, 50);
      const tex = new THREE.CanvasTexture(cv);
      face = new THREE.MeshBasicMaterial({ map: tex });
    } else face = mat(ROOD);
    const m = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 0.56), face);
    m.position.set(0, 0.31, 0.004);
    g.add(m);
    return g;
  },
  // --- regie H11 tot H16 (28-11, #1404, #1406): de voorwerpen die de scènes van het slot noemen en die eerst ontbraken ---
  // de koepel van de Gouden Eierbal (h12-hoving): een stenen voetstuk met een glazen koepel, een doek eroverheen en een koord
  vitrinedoek: () => grp(
    box(0.7, 0.9, 0.7, 0xb8b2a6), box(0.78, 0.06, 0.78, 0x8a857a, 0.93),
    cyl(0.3, 0.55, 0xd9e6ea, 1.22, 0, 0, 12, 0.2, 0),
    cyl(0.34, 0.5, 0x7a1f2b, 1.25, 0, 0, 12, 0.24), box(0.04, 0.5, 0.04, 0x7a1f2b, 1.5, 0.18, 0.1),
    cyl(0.3, 0.025, 0xc9a227, 1.0, 0, 0, 12),
  ),
  // het horloge van Tammo's opa: een zakhorloge met een ketting op een kussentje (h15-horloge, F5)
  zakhorloge: () => grp(
    cyl(0.032, 0.012, 0xc9a227, 0.01, 0, 0, 14), cyl(0.026, 0.004, 0xf2efe6, 0.017, 0, 0, 14),
    box(0.004, 0.003, 0.02, 0x222222, 0.02, 0.007, 0), box(0.003, 0.003, 0.014, 0x222222, 0.02, 0, 0.006),
    cyl(0.007, 0.012, 0xc9a227, 0.014, -0.036, 0, 8), tilt(cyl(0.012, 0.003, 0xc9a227, 0.014, -0.05, 0, 8), Math.PI / 2),
    box(0.1, 0.002, 0.003, 0xb88a2a, 0.006, -0.1, 0.01),
  ),
  // één wollen handschoen (F5): vier vingers, een duim en een manchet, plat op een kist
  handschoen: () => grp(
    box(0.1, 0.02, 0.09, 0x3f6f8a, 0.012), box(0.07, 0.018, 0.02, 0x3f6f8a, 0.012, 0.085, 0.032), box(0.07, 0.018, 0.02, 0x3f6f8a, 0.012, 0.09, 0.008),
    box(0.07, 0.018, 0.02, 0x3f6f8a, 0.012, 0.085, -0.016), box(0.06, 0.018, 0.018, 0x3f6f8a, 0.012, 0.075, -0.04), box(0.05, 0.018, 0.02, 0x3f6f8a, 0.012, 0.0, 0.07),
    box(0.03, 0.026, 0.1, 0xe8e3d6, 0.014, -0.065),
  ),
  // de koeienbel uit het dorp (F5): koperen klok met een leren riem en een klepel
  koeienbel: () => grp(
    cyl(0.07, 0.11, 0xb8862a, 0.07, 0, 0, 10, 0.045), cyl(0.07, 0.012, 0x8a6a1e, 0.014, 0, 0, 10),
    box(0.012, 0.09, 0.14, 0x6b4a2e, 0.17), ball(0.02, 0x3a2a14, 0.025),
  ),
  // een kop thee op een schoteltje (h13-bankje): wit servies met een dampend rood bandje
  theekop: () => grp(
    cyl(0.07, 0.01, 0xf2efe6, 0.006, 0, 0, 12), cyl(0.045, 0.065, 0xf2efe6, 0.042, 0, 0, 10, 0.055), cyl(0.04, 0.008, 0x8a4a1e, 0.074, 0, 0, 10),
    box(0.012, 0.03, 0.02, 0xf2efe6, 0.05, 0.062), cyl(0.047, 0.01, 0xb4492f, 0.06, 0, 0, 10),
  ),
  // een houten trap-ladder (h12-henk): twee zijliggers met zes sporten, schuin tegen iets aan
  ladder: () => {
    const g = grp(box(0.05, 2.4, 0.05, 0x8a6a3a, 1.2, 0, -0.22), box(0.05, 2.4, 0.05, 0x8a6a3a, 1.2, 0, 0.22));
    for (let k = 0; k < 7; k++) g.add(box(0.04, 0.04, 0.44, 0x6b4f2a, 0.3 + k * 0.33));
    g.rotation.z = -0.22;
    return g;
  },
  // het krijtbord van Henk (h12-henk): een schoolbord op een ezel met de plattegrond van het museum in krijt
  krijtbord: () => {
    const g = grp(box(0.06, 1.0, 1.5, 0x2c3a34, 1.15), box(0.07, 0.05, 1.56, 0x8a6a3a, 0.64), box(0.07, 0.05, 1.56, 0x8a6a3a, 1.68), box(0.07, 1.1, 0.05, 0x8a6a3a, 1.16, 0, 0.78), box(0.07, 1.1, 0.05, 0x8a6a3a, 1.16, 0, -0.78), box(0.05, 1.1, 0.05, 0x6b4f2a, 0.55, -0.25, 0.5), box(0.05, 1.1, 0.05, 0x6b4f2a, 0.55, -0.25, -0.5));
    g.add(box(0.07, 0.03, 0.6, 0xf2efe6, 1.15, 0.01, 0.1), box(0.07, 0.5, 0.03, 0xf2efe6, 1.15, 0.01, -0.2), box(0.07, 0.03, 0.4, 0xf2efe6, 1.3, 0.01, 0.5), box(0.07, 0.25, 0.03, 0xe8c030, 1.1, 0.01, 0.4));
    return g;
  },
  // de kraam van Sjabbe in de Herestraat (h15-horloge): een toonbank met een luifel, een kist met spullen en een bordje PAND
  pandkraam: () => {
    const g = grp(box(0.9, 0.95, 2.0, 0x6b5a46, 0.475), box(1.0, 0.05, 2.1, 0xd8d2c4, 0.97), box(0.06, 2.3, 0.06, 0x5b4630, 1.15, -0.4, -1.0), box(0.06, 2.3, 0.06, 0x5b4630, 1.15, -0.4, 1.0));
    for (let i = 0; i < 4; i++) g.add(tilt(box(1.1, 0.05, 0.55, i % 2 ? 0xf2f0ea : 0x2a5a8a, 2.28, 0.05, -0.85 + i * 0.57), 0, 0, -0.1));
    g.add(box(0.3, 0.18, 0.4, 0xb98d56, 1.1, 0.0, 0.5), box(0.2, 0.06, 0.3, 0x8a8f98, 1.04, 0.1, -0.5), box(0.04, 0.2, 0.7, 0x23303f, 2.0, 0.55, 0));
    return g;
  },
  // een stoptrein van opzij (h14-perron): twee wagens aaneen met een open deur in het midden; de vloer ligt op perronhoogte
  stoptrein: () => {
    const g = grp(box(18, 0.16, 2.9, 0x3a3f4a, 0.92), box(18, 0.6, 2.9, 0x23303f, 0.3));
    for (const z of [-1.45, 1.45]) {
      for (const [x0, x1] of [[-9, -0.9], [0.9, 9]]) g.add(box(x1 - x0, 1.0, 0.1, 0xf2f0ea, 1.5, (x0 + x1) / 2, z), box(x1 - x0, 0.55, 0.1, 0x2a5a8a, 2.55, (x0 + x1) / 2, z), box(x1 - x0, 0.7, 0.1, 0x9fc4d0, 2.1, (x0 + x1) / 2, z));
      g.add(box(0.08, 2.1, 0.12, 0xd8d2c4, 2.0, -0.9, z), box(0.08, 2.1, 0.12, 0xd8d2c4, 2.0, 0.9, z));
    }
    g.add(box(18, 0.1, 3.0, 0x6a6f78, 3.52), box(0.1, 2.6, 2.8, 0x23303f, 2.2, 9.0), box(0.1, 2.6, 2.8, 0x23303f, 2.2, -9.0));
    return g;
  },
};
export const DECOR_KIND_LIST = Object.keys(DECOR_MAKERS);

// De raamlijst van de zolder in de openingsfilm (c2-raam, 29-11): een witte lijst (dag, post, dorpel met schaduwlijn) die voor de
// camera staat, groter dan het beeld rond de opening (halfW x halfH, in meters op de afstand van de lijst). Ongelit en zonder mist:
// de lijst moet in de ochtendstemming leesbaar wit blijven. Oorsprong in het midden van de opening, +z naar de camera.
export function windowFrameModel(halfW, halfH, big = 4) {
  const paint = new THREE.MeshBasicMaterial({ color: 0xe8e1d2, fog: false });
  const shade = new THREE.MeshBasicMaterial({ color: 0xb9ae98, fog: false });
  const g = new THREE.Group();
  const bar = (w, h, d, m, x, y, z) => { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); b.position.set(x, y, z); g.add(b); };
  bar(big, big, 0.06, paint, 0, halfH + big / 2, 0); // dag
  bar(big, big, 0.06, paint, 0, -halfH - big / 2, 0); // dorpel
  bar(big, 2 * halfH + 0.02, 0.06, paint, -halfW - big / 2, 0, 0); // linkerpost
  bar(big, 2 * halfH + 0.02, 0.06, paint, halfW + big / 2, 0, 0); // rechterpost
  bar(2 * halfW + 0.02, 0.012, 0.16, shade, 0, -halfH + 0.006, 0.08); // de schaduwlijn van de dorpel
  return g;
}

// De glazen van de toost: afmeting en kleur per soort (missionstory.js glassHold leest dezelfde tabel)
export const GLASS = {
  beer: { r: 0.038, h: 0.15, color: 0xd99a2b, top: 0xf4efe2, small: false },
  jenever: { r: 0.022, h: 0.07, color: 0xe8eef0, top: 0xe8eef0, small: true },
  wine: { r: 0.03, h: 0.11, color: 0x7a1f2b, top: 0x7a1f2b, small: false },
};
function glassOf(kind) {
  const g = GLASS[kind] || GLASS.beer;
  const body = put(new THREE.Mesh(new THREE.CylinderGeometry(g.r, g.r * 0.82, g.h, 10), mat(g.color, { roughness: 0.2, metalness: 0.1, transparent: true, opacity: 0.85 })), 0, g.h * 0.5, 0);
  const top = put(new THREE.Mesh(new THREE.CylinderGeometry(g.r * 1.02, g.r, g.h * 0.18, 10), mat(g.top === g.color ? g.top + 0x050505 : g.top, { roughness: 0.6 })), 0, g.h, 0);
  return grp(body, top);
}

// Gedeelde fabriek voor scènecode (cutscenehost.js, missionstory.js, intromontage.js): de schaduwvlek onder een figuur. Eén geometrie
// en één materiaal voor alle scènes (gemarkeerd als gedeeld, de opruimcode laat ze staan).
const SHADOW_DISC_GEO = new THREE.CircleGeometry(0.42, 16).rotateX(-Math.PI / 2);
const SHADOW_DISC_MAT = new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.35, depthWrite: false });
SHADOW_DISC_GEO.userData.shared = true;
SHADOW_DISC_MAT.userData.shared = true;
export function shadowDisc() {
  const sh = new THREE.Mesh(SHADOW_DISC_GEO, SHADOW_DISC_MAT);
  sh.userData.shared = true;
  return sh;
}

// Het polygoonbudget per soort: maximaal aantal driehoeken, het toegestane aantal materialen en de grootste afmeting (m).
// Ruim genoeg voor het silhouet, krap genoeg dat een scène er honderden van kan hebben.
export const DECOR_BUDGET = {
  default: { tris: 400, mats: [2, 6], maxDim: 3.2 },
  container: { tris: 600, mats: [2, 6], maxDim: 3.3 },
  matras: { tris: 300, mats: [2, 6], maxDim: 2.1 },
  statief: { tris: 400, mats: [2, 6], maxDim: 1.6 },
  duiventil: { tris: 400, mats: [2, 6], maxDim: 2.4 },
  botsauto: { tris: 300, mats: [2, 6], maxDim: 1.8 },
  prikbord: { tris: 400, mats: [2, 6], maxDim: 1.6 },
  bewakingscamera: { tris: 300, mats: [2, 6], maxDim: 2.6 },
  serverdeur: { tris: 300, mats: [2, 8], maxDim: 2.4 },
  // wagens van akte 3 en 5 (M15.5 het kantoor van Jelle, F1 de verroeste aanhanger): groot als een kleine caravan, 8 materialen
  // F6: de kaart van de provincie met 41 stippen van Us Mem Snacks (516 driehoeken)
  kaart: { tris: 600, mats: [2, 6], maxDim: 3.2 },
  pinautomaat: { tris: 400, mats: [2, 8], maxDim: 3.2 },
  kiosk: { tris: 300, mats: [2, 6], maxDim: 3.1 },
  goudbal: { tris: 600, mats: [2, 6], maxDim: 0.3 },
  kantoorwagen: { tris: 400, mats: [2, 8], maxDim: 6.0 },
  frituuraanhanger: { tris: 400, mats: [2, 8], maxDim: 4.2 },
  // de ballon van Us Mem Snacks (L2): een envelop van bijna 11 m hoog boven een open mand; hij hangt altijd ver weg of boven de speler
  luchtballon: { tris: 600, mats: [2, 8], maxDim: 13 },
  // regie H1 tot H3 (28-11)
  marktkraam: { tris: 400, mats: [2, 8], maxDim: 2.4 },
  standplaatsbord: { tris: 400, mats: [2, 8], maxDim: 2.4 },
  winkelpui: { tris: 400, mats: [2, 8], maxDim: 3.6 },
  kopieermachine: { tris: 400, mats: [2, 8], maxDim: 1.7 },
  scooter: { tris: 400, mats: [2, 8], maxDim: 1.3 },
  balie: { tris: 400, mats: [2, 8], maxDim: 2.6 },
  omroepbel: { tris: 400, mats: [2, 8], maxDim: 0.4 },
  terrastafel: { tris: 400, mats: [2, 8], maxDim: 2.5 },
  dienblad: { tris: 400, mats: [2, 8], maxDim: 0.5 },
  tablet: { tris: 400, mats: [2, 8], maxDim: 0.3 },
  boerenhuisje: { tris: 800, mats: [2, 8], maxDim: 6.4 },
  // regie H11 tot H16 (28-11)
  vitrinedoek: { tris: 400, mats: [2, 8], maxDim: 1.9 },
  zakhorloge: { tris: 400, mats: [2, 8], maxDim: 0.3 },
  handschoen: { tris: 400, mats: [2, 8], maxDim: 0.3 },
  koeienbel: { tris: 400, mats: [2, 8], maxDim: 0.3 },
  theekop: { tris: 400, mats: [2, 8], maxDim: 0.3 },
  ladder: { tris: 400, mats: [2, 8], maxDim: 2.6 },
  krijtbord: { tris: 400, mats: [2, 8], maxDim: 1.8 },
  pandkraam: { tris: 400, mats: [2, 8], maxDim: 2.6 },
  stoptrein: { tris: 500, mats: [2, 8], maxDim: 19 },
};
// de props uit het register houden zich aan hun eigen norm (driehoeken; één vertexkleur-materiaal telt als één)
for (const id of CUTSCENE_PROPS) DECOR_BUDGET[id] = { tris: PROP_REGISTER[id].norm.tris[1], mats: [1, 6], maxDim: 4.4 };
export const budgetOf = (kind) => ({ ...DECOR_BUDGET.default, ...(DECOR_BUDGET[kind] || {}) });

// De metingen van een gebouwd model (voor audit en test): { tris, mats, bbox: { x, y, z }, nan }
export function measureModel(root) {
  const mats = new Set();
  let tris = 0, nan = false;
  const box3 = new THREE.Box3();
  root.updateMatrixWorld(true);
  root.traverse((o) => {
    if (!o.isMesh || o.userData.lodNiveau > 0) return; // een lichter LOD-niveau telt niet mee: het staat er nooit naast niveau 0
    const g = o.geometry, pos = g.attributes.position;
    tris += (g.index ? g.index.count : pos.count) / 3;
    for (let i = 0; i < pos.array.length; i++) if (!Number.isFinite(pos.array[i])) nan = true;
    // een materiaal telt per kleur, structuur en gloed (de aankleding maakt per onderdeel een nieuw materiaal met dezelfde kleur)
    (Array.isArray(o.material) ? o.material : [o.material]).forEach((m) => mats.add(`${m.color ? m.color.getHex() : 0}|${m.map ? 'map' : ''}|${m.emissive ? m.emissive.getHex() : 0}`));
    const b = new THREE.Box3().setFromObject(o);
    box3.union(b);
  });
  for (const v of [box3.min, box3.max]) if (![v.x, v.y, v.z].every(Number.isFinite)) nan = true;
  const size = box3.getSize(new THREE.Vector3());
  return { tris: Math.round(tris), mats: mats.size, bbox: { x: +size.x.toFixed(3), y: +size.y.toFixed(3), z: +size.z.toFixed(3) }, min: { x: box3.min.x, y: box3.min.y, z: box3.min.z }, nan };
}

// Ruimt de eigen geometrie van een gebouwd model op (materialen zijn gedeeld en blijven staan).
export function disposeModel(root) {
  root.traverse((o) => {
    if (o.isMesh && o.geometry) o.geometry.dispose();
    if (o.isMesh && o.userData.lodNiveau != null && o.material) o.material.dispose(); // de eigen kopie van een LOD-niveau
  });
}
