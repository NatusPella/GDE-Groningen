// Het zeil leeft in beeld (#1636): de zeilboot kreeg nooit een mast (het is de bijboot-romp met een buitenboordmotor). Hier krijgt hij
// een mast, een grootzeil dat met de schoot meeslaat, een fok, een wimpel die met de echte wind meewappert en een zeil dat klappert in de dode hoek.
// Daarnaast op het water: windstrepen rond de eigen boot, donkere banen waar een vlaag aankomt (zeilwedstrijd.js) en in een regatta de startlijn
// en doelstreep. De regels staan in zeilbeeld.js en zeilwedstrijd.js (met tests); dit bestand tekent alleen.
// Samen spelen: elke speler tekent het tuig van elke zeilboot in zijn eigen scherm uit de boot zelf (koers, trim, helling zitten al in de
// momentopname of volgen uit koers en wind); niets over het net. Niet in beeld bekeken: maten en richtingen zijn blind gekozen.
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';
import { getScene } from './scene3d.js';
import { hoofdspeler } from './players.js';
import { getVehicleMesh } from './models3d_vehicles.js';
import { windOp, windHoek } from './zeilrules.js';
import { wimpelHoek } from './zeilbeeld.js';
import { vlaagPlekken, windStrepen } from './zeilwedstrijd.js';
import { WATER_Y } from './util.js';
import { dsWereld } from './worldpalette.js';

const TUIG_R = 260;      // m: zo ver van de speler krijgt een zeilboot zijn tuig
const MAST_H = 6.4, BOOM_L = 2.7, BOOM_Y = 0.95, MAST_X = 0.55;
const zeilMat = new THREE.MeshLambertMaterial({ color: dsWereld(0xf6f3ea), emissive: 0x3a3a36, side: THREE.DoubleSide });
const fokMat = new THREE.MeshLambertMaterial({ color: dsWereld(0xe9eef4), emissive: 0x30343a, side: THREE.DoubleSide });
const houtMat = new THREE.MeshLambertMaterial({ color: dsWereld(0xb8bcc2) });
const wimpelMat = new THREE.MeshBasicMaterial({ color: dsWereld(0xe8541c), side: THREE.DoubleSide });

const driehoek = (a, b, c) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([...a, ...b, ...c], 3)); g.computeVertexNormals(); return g; };

function bouwTuig() {
  const g = new THREE.Group(); g.name = 'zeiltuig';
  g.position.set(MAST_X, 0.3, 0);
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.06, MAST_H, 6), houtMat); mast.position.y = MAST_H / 2; g.add(mast);
  // het grootzeil hangt aan de mast en de giek; de groep draait om de mast met de schoot
  const zeil = new THREE.Group(); zeil.position.y = BOOM_Y; g.add(zeil);
  const giek = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, BOOM_L, 5), houtMat); giek.rotation.z = Math.PI / 2; giek.position.x = -BOOM_L / 2; zeil.add(giek);
  const doek = new THREE.Mesh(driehoek([0, 0.05, 0], [-BOOM_L, 0.05, 0], [0, MAST_H - BOOM_Y - 0.3, 0]), zeilMat); zeil.add(doek);
  // de fok voor de mast, naar de boeg
  const fok = new THREE.Mesh(driehoek([0, 0.5 - BOOM_Y + 0.3, 0], [1.9, 0.2, 0], [0, MAST_H - 0.8, 0]), fokMat); fok.position.set(0, 0, 0); g.add(fok);
  const wimpel = new THREE.Group(); wimpel.position.y = MAST_H + 0.02; g.add(wimpel);
  wimpel.add(new THREE.Mesh(driehoek([0, 0.05, 0], [0.7, 0, 0], [0, -0.05, 0]), wimpelMat));
  g.userData = { zeil, doek, fok, wimpel, fase: Math.random() * 6 };
  return g;
}

let water = null;   // { groep, strepen, vlagen, lijn, poelen }
const STREEP_N = 14, VLAAG_N = 14;
function ensureWater(scene) {
  if (water) return water;
  const groep = new THREE.Group(); groep.name = 'zeilwater';
  const strepen = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 0.12).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.22, depthWrite: false, fog: false }), STREEP_N);
  const vlagen = new THREE.InstancedMesh(new THREE.CircleGeometry(1, 14).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: dsWereld(0x0b2a44), transparent: true, opacity: 0.2, depthWrite: false, fog: false }), VLAAG_N);
  const lijn = new THREE.Group();
  const streep = new THREE.Mesh(new THREE.BoxGeometry(1, 0.05, 0.7), new THREE.MeshBasicMaterial({ color: dsWereld(0xffd23a), fog: false })); streep.name = 'streep';
  const paal = (m) => { const p = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 3, 6), new THREE.MeshLambertMaterial({ color: dsWereld(0xff7a1a) })); p.name = m; return p; };
  lijn.add(streep, paal('pa'), paal('pb')); lijn.visible = false;
  for (const m of [strepen, vlagen]) { m.frustumCulled = false; m.count = 0; groep.add(m); }
  groep.add(lijn); scene.add(groep);
  water = { groep, strepen, vlagen, lijn };
  return water;
}

const d = new THREE.Object3D();
export function updateZeilwimpel3D(world) {
  const scene = getScene();
  if (!scene || !world) return;
  const p = hoofdspeler(world);
  if (!p) return;
  const t = world.time || 0;
  const wind = world.wind || windOp(0, Math.floor(world.clock || 12));
  // het tuig van elke zeilboot dichtbij
  let eigen = null;
  for (const v of world.vehicles || []) {
    if (!v.isBoat || !v.model || !v.model.zeil || Math.hypot(v.x - p.x, v.y - p.y) > TUIG_R) continue;
    const mesh = getVehicleMesh(v.id);
    if (!mesh) continue;
    let tuig = mesh.userData.zeiltuig;
    if (!tuig) { tuig = mesh.userData.zeiltuig = bouwTuig(); mesh.add(tuig); }
    const u = tuig.userData, hoek = windHoek(v.angle, wind), trim = Number.isFinite(v.zeilTrim) ? v.zeilTrim : 0.6;
    const luff = Number.isFinite(v.sailLuff) ? v.sailLuff : 0;
    const los = v.omgeslagen > 0;
    // de giek zwaait naar lij: aan de wind strak bij de boot, voor de wind ver uit; een wind van +z (hoek > 0) zet de giek naar -z
    const zwaai = los ? 1.35 : 0.12 + (1 - trim) * 1.2;
    u.zeil.rotation.y = -Math.sign(hoek || 1) * zwaai + Math.sin(t * 14 + u.fase) * 0.06 * luff;
    u.fok.rotation.y = -Math.sign(hoek || 1) * Math.min(0.9, zwaai * 0.7) + Math.sin(t * 17 + u.fase) * 0.08 * luff;
    u.wimpel.rotation.y = -wimpelHoek(wind.dir, v.angle) + Math.sin(t * 9 + u.fase) * 0.18;
    u.wimpel.scale.x = 0.8 + 0.4 * Math.min(1, wind.speed / 8);
    if (v === p.inVehicle) eigen = v;
  }
  if (!eigen && !world.regattaLijn) { if (water) { water.strepen.count = 0; water.vlagen.count = 0; water.lijn.visible = false; } return; }
  const w = ensureWater(scene);
  if (eigen) {
    const strepen = windStrepen(eigen.x, eigen.y, t, wind);
    w.strepen.count = strepen.length;
    strepen.forEach((s, i) => { d.position.set(s.x, WATER_Y + 0.06, s.y); d.rotation.set(0, -s.hoek, 0); d.scale.set(s.lengte, 1, 1); d.updateMatrix(); w.strepen.setMatrixAt(i, d.matrix); });
    w.strepen.instanceMatrix.needsUpdate = true;
    const vl = world.regattaLijn ? vlaagPlekken(eigen.x, eigen.y, t, wind).slice(0, VLAAG_N) : [];
    w.vlagen.count = vl.length;
    vl.forEach((q, i) => { d.position.set(q.x, WATER_Y + 0.05, q.y); d.rotation.set(0, 0, 0); d.scale.setScalar(16 + q.sterkte * 8); d.updateMatrix(); w.vlagen.setMatrixAt(i, d.matrix); });
    w.vlagen.instanceMatrix.needsUpdate = true;
  } else { w.strepen.count = 0; w.vlagen.count = 0; }
  // de startlijn en doelstreep van de regatta
  const L = world.regattaLijn;
  w.lijn.visible = !!L;
  if (L) {
    const len = Math.hypot(L.b.x - L.a.x, L.b.y - L.a.y), mx = (L.a.x + L.b.x) / 2, my = (L.a.y + L.b.y) / 2;
    const streep = w.lijn.getObjectByName('streep'), pa = w.lijn.getObjectByName('pa'), pb = w.lijn.getObjectByName('pb');
    streep.position.set(mx, WATER_Y + 0.12, my); streep.scale.set(len, 1, 1); streep.rotation.y = -Math.atan2(L.b.y - L.a.y, L.b.x - L.a.x);
    pa.position.set(L.a.x, WATER_Y + 1.4, L.a.y); pb.position.set(L.b.x, WATER_Y + 1.4, L.b.y);
  }
}
