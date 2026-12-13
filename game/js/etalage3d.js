// De etalageruit die breekt, het beeld en de props (golf10, pakket 4; regels en vormen: etalage.js). Rond elke speler van de sessie krijgt elke
// grote ruit van een winkelpui een prop `ruit` (breekt bij een kogel of een voertuig vanaf 5 m/s); is hij kapot, dan hangt op zijn plek een
// gebroken rand: een donker gat met glaspunten. Terug na 180 s (breakables.js respawn), dan verdwijnt de rand weer.
// Samen spelen: de ruit is data van het gebouw, voor iedereen gelijk; het kapotgaan reist als gewone sleutel `ruit@x10,y10`.
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';
import { vcMaterial, markShared } from './pixelart3d.js';
import { makeProp, addProp, removeProp, isPropBroken, addPropStreamer } from './breakables.js';
import { streamPointsOf, nearAnyPlayer } from './playerreach.js';
import { etalagePanes, ruitPlace, ruitBreuk } from './etalage.js';

const REACH = 70;          // m rond elke speler waar ruiten bestaan
const EVERY_MS = 700;      // hoe vaak de lijst ververst wordt
const GAP_DARK = 0x1f1d1c, GLASS_EDGE = 0xcfe2de;

let scene = null, map = null, lastScan = -1e9;
const live = new Map();    // sleutel -> { prop, place, group }
let mat = null;

function gapMesh(key, place) {
  const { gap, spikes } = ruitBreuk(key, place.w, place.h);
  const pos = [], col = [];
  const c1 = new THREE.Color(GAP_DARK), c2 = new THREE.Color(GLASS_EDGE);
  const tri = (a, b, c, k) => { for (const q of [a, b, c]) { pos.push(q[0], q[1], 0); col.push(k.r, k.g, k.b); } };
  for (let i = 0; i < gap.length; i++) tri([0, 0], gap[i], gap[(i + 1) % gap.length], c1);
  for (const s of spikes) tri(s[0], s[1], s[2], c2);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pos), 3));
  g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(col), 3));
  g.computeVertexNormals();
  if (!mat) { mat = vcMaterial({ side: THREE.DoubleSide }); markShared(mat); }
  const m = new THREE.Mesh(g, mat);
  const grp = new THREE.Group();
  grp.add(m);
  const gh = map && map.groundHeightAt ? map.groundHeightAt(place.gx, place.gy, 0) : 0;
  grp.position.set(place.gx, gh + place.gz, place.gy);
  grp.rotation.y = -place.angle;
  return grp;
}

function drop(key) {
  const e = live.get(key);
  if (!e) return;
  removeProp(e.prop);
  if (e.group) { scene.remove(e.group); e.group.traverse((o) => { if (o.geometry) o.geometry.dispose(); }); }
  live.delete(key);
}

function stream(world, px, py, points) {
  if (!scene || !map) return;
  const now = performance.now();
  if (now - lastScan < EVERY_MS) return;
  lastScan = now;
  const pts = streamPointsOf(points, px, py);
  for (const q of pts) {
    for (const b of map.buildingsNear(q.x, q.y, REACH)) {
      const en = b.entrance;
      if (!en || !en.shop) continue;
      for (const pane of etalagePanes(en)) {
        const place = ruitPlace(en, pane);
        if (!nearAnyPlayer(pts, place.x, place.y, REACH)) continue;
        const key = 'ruit@' + Math.round(place.x * 10) + ',' + Math.round(place.y * 10);
        if (live.has(key)) continue;
        const prop = makeProp('ruit', place.x, place.y, { key, half: place.half, angle: place.angle });
        addProp(prop);
        live.set(key, { prop, place, group: null });
      }
    }
  }
  for (const [key, e] of [...live]) {
    if (!nearAnyPlayer(pts, e.place.x, e.place.y, REACH + 20)) { drop(key); continue; }
    const kapot = isPropBroken(key);
    if (!kapot && !e.prop.cell) addProp(e.prop); // terug na het herstel (breakables.js haalt hem bij het breken uit het raster)
    if (kapot && !e.group) { e.group = gapMesh(key, e.place); scene.add(e.group); }
    else if (!kapot && e.group) { scene.remove(e.group); e.group.traverse((o) => { if (o.geometry) o.geometry.dispose(); }); e.group = null; }
  }
}

export function initEtalage3D(sceneRef, mapRef) {
  scene = sceneRef; map = mapRef;
  for (const key of [...live.keys()]) drop(key);
  addPropStreamer(stream);
}

export const etalageStats = () => ({ ruiten: live.size, kapot: [...live.values()].filter((e) => e.group).length });
