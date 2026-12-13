import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';
import { getScene } from './scene3d.js';
import { WATER_Y } from './util.js';
import { CEL, celVan, partsToWorld } from './waterplekken.js';
import { hoofdspeler } from './players.js';
import { dropWaterParts } from './propfilter.js';
import { createCalmGate } from './tilestream.js';
import { cellNeedsRebuild } from './tilecache.js';
const tilesCalmGate = createCalmGate(); // wacht ook op de achtergrondwachtrij van de tegelwereld, hoogstens twee seconden achter elkaar (#1052)

// Waterplekken (#23, #7, scripts/world/waterplekken.mjs -> game/waterplekken.json): sluizen,
// brugtorens, havens, vuurtorens en dijk- en zeewerken, per cel van 512 m als
// InstancedMesh (een per vorm: doos, cilinder, kegel), met een kleur per instantie.
// De budgetten (onderdelen per cel) zitten al in het bestand (waterplekken.js tileBudget).
// Stream: cellen binnen STREAM_IN van de speler komen erbij, buiten STREAM_OUT gaan ze weg.

const STREAM_IN = 700;
const STREAM_OUT = 900;
const mat = new THREE.MeshLambertMaterial({ color: 0xffffff });
const GEO = {
  box: new THREE.BoxGeometry(1, 1, 1),
  cyl: new THREE.CylinderGeometry(1, 1, 1, 10),
  cone: new THREE.ConeGeometry(1, 1, 10),
};
// de kegel en cilinder staan op hun midden; de onderdelen willen hun onderkant op y
const BASE = { box: 0.5, cyl: 0.5, cone: 0.5 };

let cellen = null;          // null: nog niet gevraagd; Map cel -> [plek]
const live = new Map();     // cel -> group
let tick = 0;

function load() {
  if (cellen) return;
  cellen = new Map();
  fetch(new URL('waterplekken.json', location.href).href).then((r) => (r.ok ? r.json() : null)).then((j) => {
    if (!j || !Array.isArray(j.plekken)) return;
    for (const p of j.plekken) { const k = celVan(p.x, p.y); (cellen.get(k) || cellen.set(k, []).get(k)).push(p); }
  }).catch((e) => console.warn('waterplekken not loaded', e && e.message));
}

const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _p = new THREE.Vector3(), _s = new THREE.Vector3(), _c = new THREE.Color();
const UP = new THREE.Vector3(0, 1, 0);

// Door de tegelkaart (propfilter.js): geen onderdeel op de weg of in een huis, en een kade, pier of strekdam hoort aan
// water (een kraan in een weiland ver van het water was een haven-kit op de binnenhoek van een schuin vlak).
// Een cel wordt opnieuw gebouwd als er tegels bijkwamen (map.geoVer).
function celGroup(lijst, map) {
  const per = { box: [], cyl: [], cone: [] };
  for (const p of lijst) for (const q of dropWaterParts(partsToWorld(p), map, p)) per[q.s].push(q);
  const g = new THREE.Group();
  g.name = 'waterplekken';
  for (const s of Object.keys(per)) {
    const arr = per[s];
    if (!arr.length) continue;
    // an own geometry per mesh: meshes that share one make three set the vertex attributes up again at every change from one mesh to the next (~14 GL calls a draw, 164 a frame for these)
    const im = new THREE.InstancedMesh(GEO[s].clone(), mat, arr.length);
    arr.forEach((q, i) => {
      _q.setFromAxisAngle(UP, q.ry);
      _p.set(q.x, WATER_Y + q.y + q.h * BASE[s], q.z);
      _s.set(q.w, q.h, q.d);
      _m.compose(_p, _q, _s);
      im.setMatrixAt(i, _m);
      im.setColorAt(i, _c.setHex(q.c));
    });
    im.instanceMatrix.needsUpdate = true;
    if (im.instanceColor) im.instanceColor.needsUpdate = true;
    im.castShadow = false;
    im.frustumCulled = true;
    g.add(im);
  }
  return g;
}

export function updateWaterplekken3D(world) {
  load();
  if (!cellen.size || (tick = (tick + 1) % 20) !== 0) return;
  const scene = getScene();
  if (!scene) return;
  const p = hoofdspeler(world);
  const px = p.inVehicle ? p.inVehicle.x : p.x, py = p.inVehicle ? p.inVehicle.y : p.y;
  const dist = (k) => {
    const [i, j] = k.split(',').map(Number);
    const x0 = i * CEL, y0 = j * CEL;
    return Math.hypot(Math.max(x0 - px, 0, px - (x0 + CEL)), Math.max(y0 - py, 0, py - (y0 + CEL)));
  };
  for (const [k, g] of live) {
    if (dist(k) > STREAM_OUT) {
      scene.remove(g);
      g.traverse((o) => { if (o.isInstancedMesh) { o.dispose(); o.geometry.dispose(); } });
      live.delete(k);
    }
  }
  for (const [k, lijst] of cellen) {
    if (live.has(k) || dist(k) > STREAM_IN) continue;
    const g = celGroup(lijst, world.map);
    g.userData.ver = world.map ? world.map.geoVer : 0;
    scene.add(g);
    live.set(k, g);
    break;   // een cel per tik
  }
  if (world.map && world.map.geoVer !== undefined && tilesCalmGate(world.map)) for (const [k, g] of live) {
    if (g.userData.ver === world.map.geoVer || dist(k) > STREAM_IN) continue;
    // #1588: alleen een cel waar een gewijzigde tegel binnen bereik van ligt wordt opnieuw gebouwd; de rest krijgt alleen de nieuwe stand
    const [ci, cj] = k.split(',').map(Number);
    if (!cellNeedsRebuild(world.map.geoLog, g.userData.ver, world.map.geoVer, ci * CEL, cj * CEL, CEL, 60)) { g.userData.ver = world.map.geoVer; continue; }
    scene.remove(g);
    g.traverse((o) => { if (o.isInstancedMesh) { o.dispose(); o.geometry.dispose(); } });
    const g2 = celGroup(cellen.get(k) || [], world.map);
    g2.userData.ver = world.map.geoVer;
    scene.add(g2);
    live.set(k, g2);
    break;
  }
}
