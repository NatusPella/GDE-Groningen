// Het naamlabel boven de figuur van een speler bij Samen spelen: een kaartje met de online-naam in zijn kleur. Gebruikt door
// coopfigures3d.js (de medespelers) en scene3d.js (de gastheer bij een gast, #455). Een eigen module, zodat scene3d.js het label
// kan maken zonder coopfigures3d.js te importeren (die importeert scene3d.js zelf: geen kringverwijzing).
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';
import { LABEL_Y } from './coopfigures.js';
import { pasLabel } from './multiplayerlabels.js';
import { labelSchaal } from './multiplayerlabels.js';
import { VORM_TEKEN } from './coopspelers.js';

// #872: het naamlabel past op de vaste kaart. Een online-naam mag 16 tekens zijn en de
// spelerslijst leest er 24; zonder meten viel een lange naam buiten het tekstvlak.
const LABEL_B = 256, LABEL_H = 64, LABEL_VLAK = 236;
const WERELD_B = 1.8, WERELD_H = 0.45; // de maat van het label in de wereld bij schaal 1 (meter)
const ONDERKANT = LABEL_Y - WERELD_H / 2; // de onderkant blijft boven het hoofd, hoe groot het label ook wordt
const _pos = new THREE.Vector3(), _cam = new THREE.Vector3();
// F3e (#1474): vlak voor het tekenen de maat bij de afstand tot de camera (multiplayerlabels.js labelSchaal): klein dichtbij, leesbaar veraf.
// onBeforeRender loopt per camera die het label tekent; daarna rekent three.js de modelView uit de matrixWorld, die we hier bijwerken.
// #1460 (perf F3): clientHeight dwingt een layoutberekening af, per label per camera per beeld (na de schrijfacties van de HUD). De hoogte van het
// canvas verandert alleen met het venster: onthouden per venstermaat, en opnieuw lezen als die verandert.
let hoogteCache = { el: null, venster: -1, h: 0 };
function canvasHoogte(renderer) {
  const el = renderer && renderer.domElement;
  const venster = typeof innerHeight === 'number' ? innerHeight : 720;
  if (hoogteCache.el !== el || hoogteCache.venster !== venster) hoogteCache = { el, venster, h: (el && el.clientHeight) || venster };
  return hoogteCache.h;
}
function schaalBijCamera(spr, renderer, camera) {
  if (!camera || !camera.isPerspectiveCamera || !spr.parent) return;
  spr.getWorldPosition(_pos);
  const afstand = _pos.distanceTo(camera.getWorldPosition(_cam));
  const schermPx = canvasHoogte(renderer);
  const ouder = spr.parent.matrixWorld.getMaxScaleOnAxis() || 1; // een groter of kleiner lichaam (postuur) schaalt het label niet mee
  const f = labelSchaal({ afstand, fovGraden: camera.fov / (camera.zoom || 1), schermPx, hoogte: WERELD_H }) / ouder;
  if (Math.abs(spr.scale.y - WERELD_H * f) < 1e-4) return;
  spr.scale.set(WERELD_B * f, WERELD_H * f, 1);
  spr.updateMatrixWorld();
}
const KAARTJE = 'rgba(8,16,10,0.65)'; // het donkere kaartje achter de naam: textuur in de 3D-wereld, geen UI-kleur
export function makeLabel(spec) {
  const c = document.createElement('canvas'); c.width = LABEL_B; c.height = LABEL_H;
  const g = c.getContext('2d');
  const font = (px) => `bold ${px}px "Arial Narrow", Arial, sans-serif`;
  const glyph = spec.vorm && VORM_TEKEN[spec.vorm] ? VORM_TEKEN[spec.vorm] + ' ' : ''; // de vorm van de speler staat voor de naam (ontwerp 24-11)
  const past = pasLabel(glyph + spec.tekst, { maxBreedte: LABEL_VLAK, px: 34, minPx: 18, meet: (tekst, px) => { g.font = font(px); return g.measureText(tekst).width; } });
  g.font = font(past.px); g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillStyle = KAARTJE; g.fillRect(8, 8, LABEL_B - 16, 48);
  g.fillStyle = spec.kleur; g.fillText(past.tekst, LABEL_B / 2, 33);
  const tex = new THREE.CanvasTexture(c);
  tex.userData.eigen = true; // #1593: disposeObject (scene3d.js) geeft deze kaart samen met het materiaal vrij
  const spr = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false }));
  spr.scale.set(WERELD_B, WERELD_H, 1); spr.renderOrder = 10;
  spr.center.set(0.5, 0); spr.position.y = ONDERKANT; // het anker aan de onderkant: groeit het label, dan groeit het omhoog en niet over het hoofd
  spr.onBeforeRender = (renderer, scene, camera) => schaalBijCamera(spr, renderer, camera);
  return spr;
}
