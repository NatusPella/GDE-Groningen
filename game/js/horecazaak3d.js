import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';
import { bouwHorecaLagen, HZ_LOD, ATLAS } from './horecazaakmesh.js';
import { NAMEN } from './horecanamen.js';
import { loadHorecazaken, horecazakenLijst } from './horecazaken.js';
import { pointInPolygon } from './util.js';
import { isOnRoad } from './pedgeom.js';

// De horecazaken van de wereld (game/horecazaken.json): uithangbord met de verzonnen naam, luifel, deur, ramen die 's avonds gloeien, menubord en
// een terras met tafels en stoelen, binnen 140 m (terras 70 m). Drie meshes voor alle zaken samen (props, sign, glow); de namen staan op één plaat
// van 8 x 8 vakken. Samen spelen: een wereldlaag van vaste data, bij elke speler lokaal gelijk; wat je er koopt blijft in horeca.js.

let mats = null, atlas = null;
const meshes = {};
let last = null, wait = 0, map = null;

function maakPlaat() {
  if (atlas) return atlas;
  const W = 2048, H = 512, c = document.createElement('canvas');
  c.width = W; c.height = H;
  const g = c.getContext('2d'), cw = W / ATLAS.kol, ch = H / ATLAS.rij;
  const palet = [['#3b1d14', '#f2d9a0'], ['#17352a', '#f0ead2'], ['#f0c020', '#2a1608'], ['#e87aa0', '#fffaf0']];
  NAMEN.forEach((naam, i) => {
    const k = i % ATLAS.kol, r = Math.floor(i / ATLAS.kol), soort = i < 24 ? 0 : i < 44 ? 1 : i < 58 ? 2 : 3, x = k * cw, y = r * ch;
    g.fillStyle = palet[soort][0]; g.fillRect(x, y, cw, ch);
    g.strokeStyle = palet[soort][1]; g.lineWidth = 3; g.strokeRect(x + 4, y + 4, cw - 8, ch - 8);
    g.fillStyle = palet[soort][1]; g.textAlign = 'center'; g.textBaseline = 'middle';
    let px = 26; do { g.font = `bold ${px}px sans-serif`; px -= 1; } while (g.measureText(naam).width > cw - 20 && px > 10);
    const delen = naam.split(' ');
    if (g.measureText(naam).width > cw - 20 && delen.length > 2) { const m = Math.ceil(delen.length / 2); g.fillText(delen.slice(0, m).join(' '), x + cw / 2, y + ch * 0.35); g.fillText(delen.slice(m).join(' '), x + cw / 2, y + ch * 0.68); } else g.fillText(naam, x + cw / 2, y + ch / 2);
  });
  atlas = new THREE.CanvasTexture(c);
  atlas.colorSpace = THREE.SRGBColorSpace; atlas.anisotropy = 4;
  return atlas;
}
function materials() {
  if (mats) return mats;
  mats = {
    props: new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }),
    sign: new THREE.MeshBasicMaterial({ map: maakPlaat(), vertexColors: true, fog: true }),
    glow: new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide, fog: true }),
  };
  for (const m of Object.values(mats)) m.userData.shared = true;
  return mats;
}
function zet(mesh, L) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(L.pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(L.col, 3));
  if (L.uv) g.setAttribute('uv', new THREE.Float32BufferAttribute(L.uv, 2));
  g.setIndex(L.idx);
  g.computeVertexNormals(); g.computeBoundingSphere();
  const oud = mesh.geometry;
  mesh.geometry = g; mesh.visible = L.idx.length > 0;
  if (oud && oud !== EMPTY) oud.dispose();
}
const EMPTY = new THREE.BufferGeometry();

export function initHorecaZaken(scene, kaart) {
  map = kaart;
  const M = materials();
  for (const k of ['props', 'sign', 'glow']) {
    const m = new THREE.Mesh(EMPTY, M[k]);
    m.name = `horecazaken-${k}`; m.frustumCulled = false; m.matrixAutoUpdate = false; m.visible = false; m.castShadow = k === 'props';
    scene.add(m); meshes[k] = m;
  }
  loadHorecazaken().then(() => { last = null; });
}

// Een tafel mag niet op de weg of in een gebouw staan.
const vrijOp = (x, y) => !map || !(isOnRoad(map, x, y, 0.4) || map.buildingsNear(x, y, 1).some((b) => b.pts && pointInPolygon(x, y, b.pts)));

// Elke frame: de ramen volgen de nacht (0 tot 1); opnieuw bouwen als het zicht 25 m is opgeschoven, hoogstens twee keer per seconde.
export function updateHorecaZaken(dt, focus, nacht = 0) {
  if (!meshes.props) return null;
  const lijst = horecazakenLijst();
  if (!lijst.length) return null;
  const n = Math.max(0, Math.min(1, nacht));
  if (mats) mats.glow.color.setRGB(0.28 + n * 1.0, 0.3 + n * 0.85, 0.34 + n * 0.45); // overdag een blauwig raam, 's avonds warm licht
  wait -= dt;
  if (last && (Math.hypot(focus.x - last[0], focus.y - last[1]) < 25 || wait > 0)) return null;
  wait = 0.5; last = [focus.x, focus.y];
  const r = HZ_LOD.bord + 20;
  const dichtbij = lijst.filter((z) => Math.abs(z[0] - focus.x) < r && Math.abs(z[1] - focus.y) < r);
  const L = bouwHorecaLagen(dichtbij, (x, y) => (map && map.groundHeightAt ? map.groundHeightAt(x, y, 0) : 0), vrijOp, focus);
  zet(meshes.props, L.props); zet(meshes.sign, L.sign); zet(meshes.glow, L.glow);
  return L.tel;
}
