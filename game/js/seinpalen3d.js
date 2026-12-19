// Seinpalen en stopmarkers langs het spoor (#1695). De plekken en de kleur komen uit blokseinen.js (seinBeeldInBuurt); deze module tekent alleen:
// een kleine pool van palen met een lamp (rood, geel of groen) en een pool van stopmarkers op het perron. Niets over het net: een gast heeft de
// treinen uit de snapshot, dus gast en host zien dezelfde kleuren. Nog niet in beeld bekeken (geen Electron in deze ronde).
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';
import { getRoutes, routePoint, blokseinenVoor, railZ } from './railway.js';
import { seinPalen, stopMarkers, seinBeeldInBuurt } from './blokseinen.js';
import { dsWereld } from './worldpalette.js';

const STRAAL = 320;        // m: zo ver van de speler staan er palen getekend
const MAX = 20;            // hoogstens zoveel palen en markers tegelijk (een vaste pool)
const TIK = 0.25;          // s: de kleur wordt vier keer per seconde bijgewerkt
const KLEUREN = { rood: 0xff2a1a, geel: 0xffb81a, groen: 0x2fd05a };

let root = null, pool = null, markPool = null, mats = null, acc = 0;

function bouw(scene) {
  root = new THREE.Group();
  root.name = 'seinpalen';
  const paal = new THREE.MeshLambertMaterial({ color: dsWereld(0x4a4f55) });
  const bord = new THREE.MeshLambertMaterial({ color: dsWereld(0xe9e4d4) });
  const strook = new THREE.MeshLambertMaterial({ color: dsWereld(0xf0b81a) });
  mats = { uit: new THREE.MeshBasicMaterial({ color: dsWereld(0x20262b) }) };
  for (const [k, hex] of Object.entries(KLEUREN)) mats[k] = new THREE.MeshBasicMaterial({ color: hex });
  const postGeo = new THREE.CylinderGeometry(0.08, 0.1, 4.2, 8).translate(0, 2.1, 0);
  const kopGeo = new THREE.BoxGeometry(0.3, 0.9, 0.5).translate(0, 4.4, 0);
  const lampGeo = new THREE.CircleGeometry(0.16, 14);
  // Eén sjabloon per soort, daarna clone() per plek van de pool (geen nieuwe meshes in een lus: geen per-bouw-kosten per paal).
  const paalSjabloon = new THREE.Group();
  paalSjabloon.add(new THREE.Mesh(postGeo, paal), new THREE.Mesh(kopGeo, paal));
  const lampSjabloon = new THREE.Mesh(lampGeo, mats.groen);
  lampSjabloon.name = 'lamp';
  lampSjabloon.position.set(-0.16, 4.4, 0);
  lampSjabloon.rotation.y = -Math.PI / 2;   // kijkt tegen de rijrichting in: naar de trein die nadert
  paalSjabloon.add(lampSjabloon);
  pool = [];
  for (let i = 0; i < MAX; i++) {
    const g = paalSjabloon.clone();
    g.visible = false;
    g.userData.lamp = g.getObjectByName('lamp');
    root.add(g);
    pool.push(g);
  }
  const markPostGeo = new THREE.CylinderGeometry(0.06, 0.06, 1.6, 6).translate(0, 0.8, 0);
  const markBordGeo = new THREE.BoxGeometry(0.05, 0.5, 0.8).translate(0, 1.7, 0);
  const markStrookGeo = new THREE.BoxGeometry(0.06, 0.12, 0.8).translate(0, 1.95, 0);
  const markSjabloon = new THREE.Group();
  markSjabloon.add(new THREE.Mesh(markPostGeo, paal), new THREE.Mesh(markBordGeo, bord), new THREE.Mesh(markStrookGeo, strook));
  markPool = [];
  for (let i = 0; i < MAX; i++) {
    const g = markSjabloon.clone();
    g.visible = false;
    root.add(g);
    markPool.push(g);
  }
  scene.add(root);
}

// De palen en markers van een route: een keer berekend en op de route bewaard (ze hangen alleen van de route af).
function plekkenVan(route, bl) {
  if (!route.seinPlekken) {
    const rp = (at) => routePoint(route, at);
    route.seinPlekken = { palen: seinPalen(bl.vakken, rp), markers: stopMarkers(route.stops, rp) };
  }
  return route.seinPlekken;
}

const zet = (g, o) => { g.position.set(o.x, railZ(o.x, o.y), o.y); g.rotation.y = -o.hoek; g.visible = true; };

export function updateSeinpalen3d(scene, px, py, dt) {
  if (!scene) return;
  if (!root) bouw(scene);
  acc += dt;
  if (acc < TIK) return;
  acc = 0;
  let np = 0, nm = 0;
  for (const route of getRoutes()) {
    if (np >= MAX && nm >= MAX) break;
    // een route zonder punt in de buurt hoeft niet gerekend te worden: de grove controle op haar punten
    if (!route.pts.some((p) => Math.abs(p[0] - px) < STRAAL * 3 && Math.abs(p[1] - py) < STRAAL * 3)) continue;
    const bl = blokseinenVoor({ route });
    if (!bl) continue;
    const { palen, markers } = plekkenVan(route, bl);
    const b = seinBeeldInBuurt({ palen, markers, vakken: bl.vakken, punten: bl.punten, treinen: bl.treinen, px, py, straal: STRAAL, max: MAX });
    for (const p of b.palen) {
      if (np >= MAX) break;
      const g = pool[np++];
      zet(g, p);
      g.userData.lamp.material = mats[p.kleur] || mats.uit;
    }
    for (const m of b.markers) { if (nm >= MAX) break; zet(markPool[nm++], m); }
  }
  for (let i = np; i < MAX; i++) pool[i].visible = false;
  for (let i = nm; i < MAX; i++) markPool[i].visible = false;
}
