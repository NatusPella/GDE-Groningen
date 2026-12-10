import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';
import { applyInteriorCut } from './interiorcut3d.js';
import { bouwVeldLagen } from './soccerfieldmesh.js';
import { VELD_LOD } from './soccerfieldgeo.js';

// Alle voetbalvelden van de provincie (game/voetbalvelden.json, scripts/world/build_soccerfields.mjs) als herkenbare velden: maaistrepen en
// witte lijnen vanaf 450 m, doelen met net, hoekvlaggen, wisselbanken en hek vanaf 170 m. Drie meshes voor alle velden samen
// (turf, props, net): een tekencall per laag, de geometrie wordt opnieuw gebouwd als het zicht 30 m is opgeschoven. Geen eigen verlichting.
// Samen spelen: een wereldlaag, bij elke speler lokaal gelijk (vaste data, geen toestand).

let velden = [];
let mats = null;
const meshes = {};
let last = null, wait = 0, uitgesloten = null;

async function loadVoetbalvelden() {
  try {
    const res = await fetch(new URL('voetbalvelden.json', location.href).href);
    velden = res.ok ? ((await res.json()).velden || []) : [];
  } catch (e) { velden = []; }
  last = null;
  return velden;
}
export function zetVeldUitsluiting(site) { uitgesloten = site ? { x: site.x, y: site.y } : null; last = null; wait = 0; } // het veld van een lopende wedstrijd tekent voetbal.js zelf
export const voetbalveldenLijst = () => velden;
function zetVoetbalvelden(l) { velden = l || []; last = null; } // voor tests en proefpagina's

function materials() {
  if (mats) return mats;
  const base = { vertexColors: true, side: THREE.DoubleSide };
  mats = {
    turf: new THREE.MeshLambertMaterial({ ...base, polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -6 }),
    props: new THREE.MeshLambertMaterial(base),
    net: new THREE.MeshBasicMaterial({ ...base, transparent: true, opacity: 0.35, depthWrite: false }),
  };
  for (const m of Object.values(mats)) { m.userData.shared = true; applyInteriorCut(m, { street: true }); } // F3s: geen veld of doel door de vloer van een binnenset
  return mats;
}

function zetGeometrie(mesh, L) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(L.pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(L.col, 3));
  g.setIndex(L.idx);
  g.computeVertexNormals();
  g.computeBoundingSphere();
  const oud = mesh.geometry;
  mesh.geometry = g;
  mesh.visible = L.idx.length > 0;
  if (oud && oud !== EMPTY) oud.dispose();
}
const EMPTY = new THREE.BufferGeometry();

export function initVeldLaag(scene, map) {
  const M = materials();
  for (const k of ['turf', 'props', 'net']) {
    const m = new THREE.Mesh(EMPTY, M[k]);
    m.name = `voetbalvelden-${k}`; m.frustumCulled = false; m.matrixAutoUpdate = false; m.visible = false; m.receiveShadow = k === 'turf'; m.renderOrder = k === 'net' ? 2 : 0;
    scene.add(m); meshes[k] = m;
  }
  meshes.map = map;
  loadVoetbalvelden();
}

// Eén keer per frame: opnieuw bouwen als het zicht 30 m is opgeschoven (of de lijst is vervangen), hoogstens twee keer per seconde.
export function updateVeldLaag(dt, focus) {
  if (!meshes.turf || !velden.length) return null;
  wait -= dt;
  if (last && (Math.hypot(focus.x - last[0], focus.y - last[1]) < 30 || wait > 0)) return null;
  wait = 0.5; last = [focus.x, focus.y];
  const r = VELD_LOD.turf + 80;
  const dichtbij = velden.filter((v) => Math.abs(v.x - focus.x) < r && Math.abs(v.y - focus.y) < r && !(uitgesloten && Math.hypot(v.x - uitgesloten.x, v.y - uitgesloten.y) < 30));
  const map = meshes.map;
  const L = bouwVeldLagen(dichtbij, (x, y) => (map && map.groundHeightAt ? map.groundHeightAt(x, y, 0) : 0), focus);
  zetGeometrie(meshes.turf, L.turf); zetGeometrie(meshes.props, L.props); zetGeometrie(meshes.net, L.net);
  return L.tel;
}
