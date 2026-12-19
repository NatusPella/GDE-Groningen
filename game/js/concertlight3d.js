// Concertlicht (v077, docs/SFEER-ONTWERP.md): een rig van volumetrische lichtkegels, kleurwisselende spots en rookwaas voor een podium (het podium van
// het Openluchtconcert in evenementen3d.js; een poppodium-interieur krijgt later dezelfde rig binnen het budget van ADR 0078).
// Alles is emissief en additief: één InstancedMesh met kegels (instantiekleur wisselt), één met spotschijfjes en één lage waasvlak met een
// scrollende ruistextuur. Geen dynamisch licht en geen nieuw shaderprogramma (MeshBasicMaterial); CONCERT.maxLichten blijft 0 in deze rig.
// Elke rig heeft eigen geometrie (de teardown van evenementen3d.js ruimt die op) en deelt alleen de textuur.
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';
import { CONCERT } from './ambiencedata.js';
import { concertKegelGeometrie } from './ambiencemodels.js';
import { composeMatrix } from './pixelart3d.js';
import { dsWereld } from './worldpalette.js';

const rigs = new Set();
let rookTex = null, kegelMat = null, spotMat = null, waasMat = null;

function rookTextuur() {
  if (rookTex) return rookTex;
  if (typeof document === 'undefined' || !document.createElement) return null;
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const g = c.getContext && c.getContext('2d');
  if (!g || !g.fillRect) return null;
  g.fillStyle = '#000'; g.fillRect(0, 0, 64, 64);
  let s = 99;
  const r = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
  for (let i = 0; i < 40; i++) {
    const x = r() * 64, y = r() * 64, rad = 6 + r() * 12, gr = g.createRadialGradient(x, y, 0, x, y, rad);
    gr.addColorStop(0, 'rgba(255,255,255,0.32)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.fillRect(x - rad, y - rad, rad * 2, rad * 2);
  }
  rookTex = new THREE.CanvasTexture(c);
  rookTex.wrapS = rookTex.wrapT = THREE.RepeatWrapping;
  rookTex.repeat.set(3, 3);
  rookTex.colorSpace = THREE.SRGBColorSpace;
  return rookTex;
}

function materialen() {
  if (kegelMat) return;
  const add = { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, side: THREE.DoubleSide };
  kegelMat = new THREE.MeshBasicMaterial({ ...add, vertexColors: true, opacity: 0.0 });
  spotMat = new THREE.MeshBasicMaterial({ ...add, opacity: 0.0 });
  waasMat = new THREE.MeshBasicMaterial({ ...add, map: rookTextuur(), color: dsWereld(0xb8c4ff), opacity: 0.0 });
}

// De kleur van kegel i op tijd t: vijf kleuren die om en om wisselen (stapS seconden per kleur) met een zachte overgang.
export function concertKleur(i, t, out = new THREE.Color()) {
  const k = CONCERT.kleuren, f = t / CONCERT.stapS + i * 0.7, a = Math.floor(f), u = f - a, z = u * u * (3 - 2 * u);
  out.setHex(k[((a % k.length) + k.length) % k.length]);
  return out.lerp(new THREE.Color(k[(((a + 1) % k.length) + k.length) % k.length]), z);
}

// De rig voor een podium van breedte `breed` m: kegels in een rij langs de voorrand van het dak, spotschijfjes boven het podium en een waasvlak
// laag voor het podium. Oorsprong = de grond onder het midden van het podium; het dak hangt op hoogte `hoog`.
export function maakConcertRig(breed = 8, hoog = CONCERT.hoogte) {
  materialen();
  const n = CONCERT.kegels;
  const kegels = new THREE.InstancedMesh(concertKegelGeometrie(), kegelMat, n);
  const spots = new THREE.InstancedMesh(new THREE.CircleGeometry(0.22, 8), spotMat, n);
  const kegelBasis = [];
  const schaalY = Math.max(0.2, (hoog - 1.25) / CONCERT.hoogte); // de kegels reiken tot het podiumdek
  for (let i = 0; i < n; i++) {
    const x = (i / (n - 1) - 0.5) * (breed - 1.2);
    kegelBasis.push(x);
    kegels.setMatrixAt(i, composeMatrix(x, hoog, 0.4, 0, 0, 0, 1, schaalY, 1));
    kegels.setColorAt(i, new THREE.Color(1, 1, 1));
    spots.setMatrixAt(i, composeMatrix(x, hoog - 0.04, 0.4, -Math.PI / 2, 0, 0));
    spots.setColorAt(i, new THREE.Color(1, 1, 1));
  }
  kegels.instanceColor.setUsage(THREE.DynamicDrawUsage); spots.instanceColor.setUsage(THREE.DynamicDrawUsage);
  kegels.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  const waas = new THREE.Mesh(new THREE.PlaneGeometry(breed * 1.1, 4.6).rotateX(-Math.PI / 2).translate(0, 1.15, 3.4), waasMat);
  const g = new THREE.Group();
  g.name = 'sfeer-concertrig';
  for (const m of [kegels, spots, waas]) { m.frustumCulled = false; m.castShadow = false; m.receiveShadow = false; g.add(m); }
  g.userData.concert = { kegels, spots, waas, kegelBasis, hoog, breed, schaalY };
  rigs.add(g);
  return g;
}

const _c = new THREE.Color();
// Elke frame: de kegels zwaaien, de kleuren wisselen, de waas schuift; sterkte volgt de nacht (overdag zwak). Alleen voor rigs die in een scene staan.
export function updateConcertRigs(t, night = 1, uit = false) {
  if (!rigs.size) return;
  const sterkte = uit ? 0 : 0.18 + 0.82 * Math.min(1, Math.max(0, night));
  for (const g of rigs) {
    let p = g;
    while (p.parent) p = p.parent;
    if (!p.isScene) { rigs.delete(g); continue; } // het evenement is weer weg (de groep hangt niet meer in de scene)
    const c = g.userData.concert;
    for (let i = 0; i < c.kegelBasis.length; i++) {
      const sw = Math.sin(t * (0.5 + i * 0.13) + i) * 0.55, sw2 = Math.cos(t * (0.37 + i * 0.1) + i * 2) * 0.35;
      c.kegels.setMatrixAt(i, composeMatrix(c.kegelBasis[i], c.hoog, 0.4, 0.3 + sw2, 0, sw, 1, c.schaalY, 1));
      concertKleur(i, t, _c);
      c.kegels.setColorAt(i, _c);
      c.spots.setColorAt(i, _c);
    }
    c.kegels.instanceMatrix.needsUpdate = c.kegels.instanceColor.needsUpdate = c.spots.instanceColor.needsUpdate = true;
  }
  kegelMat.opacity = 0.42 * sterkte;
  spotMat.opacity = 0.95 * sterkte;
  waasMat.opacity = 0.34 * sterkte;
  if (rookTex) { rookTex.offset.x = (t * 0.012) % 1; rookTex.offset.y = (t * 0.007) % 1; }
}

export const concertRigAantal = () => rigs.size;

// Stand-ins om de programma's van de rig vooraf te laten compileren (scene3d/prewarm3d.js scant de scene): zelfde materiaal en laag, ver buiten beeld.
export function concertWarmers(tiny) {
  materialen();
  const k = new THREE.InstancedMesh(tiny(true), kegelMat, 1), sp = new THREE.InstancedMesh(tiny(true), spotMat, 1), w = new THREE.Mesh(tiny(false), waasMat);
  k.setColorAt(0, new THREE.Color(1, 1, 1)); sp.setColorAt(0, new THREE.Color(1, 1, 1));
  return [k, sp, w];
}
