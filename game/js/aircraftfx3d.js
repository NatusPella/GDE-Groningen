// Zichtbare schade aan een vliegtuig (29-11), de THREE-kant van aircraftdamage.js: doorgebogen vleugeltippen,
// afgebroken onderdelen die als brokstuk vallen, zwartgeblakerde plekken op de beschadigde zone, een doffere lak
// en een gestel dat uitklapt. Alleen bestaande materiaalsoorten (Lambert) en een vaste pool van brokstukken
// (frame-budget: geen nieuwe shaderprogramma's, geen lichten, geen deeltjes per beeld). Per beeld kost een
// toestel zonder schade één vergelijking van een sleutel; alleen bij een verandering wordt het model aangepast.
// De helikopter blijft zoals hij was: die toont schade met rook en vuur (scene3d.js) en de HUD.
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';
import { zonesOf, lostParts, bend, zoneStatus } from './aircraftdamage.js';

export const DEBRIS_MAX = 6;       // brokstukken tegelijk in de wereld
export const DEBRIS_LIFE_S = 14;   // daarna zijn ze weg
export const PATCH_MAX = 14;       // zwarte plekken per toestel

const unit = new THREE.BoxGeometry(1, 1, 1);
let burntMat = null, debrisMat = null;
const burnt = () => burntMat || (burntMat = new THREE.MeshLambertMaterial({ color: 0x17120f }));
const debrisM = () => debrisMat || (debrisMat = new THREE.MeshLambertMaterial({ color: 0x2c2724 }));

// Waar de zwarte plekken van een zone zitten: [x, y, z, sx, sy, sz] in het toestel (links is +z).
const PATCHES = {
  motor: [[3.0, 1.665, 0, 1.0, 0.03, 0.9], [3.05, 1.2, 0.665, 1.0, 0.5, 0.03], [3.05, 1.2, -0.665, 0.8, 0.45, 0.03]],
  vleugelL: [[0.5, 2.635, 2.4, 1.1, 0.03, 1.8], [0.5, 2.635, 4.6, 1.0, 0.03, 1.2]],
  vleugelR: [[0.5, 2.635, -2.4, 1.1, 0.03, 1.8], [0.5, 2.635, -4.6, 1.0, 0.03, 1.2]],
  staart: [[-3.2, 1.755, 0.9, 0.9, 0.03, 1.3], [-3.2, 1.755, -0.9, 0.7, 0.03, 1.1], [-3.2, 2.2, 0.07, 0.8, 0.8, 0.03]],
  romp: [[0.3, 1.45, 0.665, 2.2, 0.5, 0.03], [-1.6, 1.4, -0.665, 1.8, 0.45, 0.03], [-0.3, 1.66, 0.4, 1.4, 0.03, 0.5]],
  gestel: [[0.9, 0.9, 0.0, 0.5, 0.1, 1.5]],
};

const CLEAN_KEY = 'a:20:20:20:20:20:20';
const key = (v) => {
  const zs = zonesOf(v);
  let k = v.wrecked ? 'W' : 'a';
  for (const z of Object.keys(zs)) k += ':' + Math.round(zs[z] / 5);
  return k;
};

function patchesFor(v) {
  const zs = zonesOf(v);
  const out = [];
  for (const z of Object.keys(PATCHES)) {
    const st = zoneStatus(zs[z]);
    if (st === 'heel') continue;
    const n = st === 'geel' ? 1 : st === 'rood' ? 2 : PATCHES[z].length;
    for (const p of PATCHES[z].slice(0, Math.min(n, PATCHES[z].length))) if (out.length < PATCH_MAX) out.push(p);
  }
  return out;
}

const PART_SIZE = { tipL: [1.5, 0.12, 4.0], tipR: [1.5, 0.12, 4.0], stabL: [1.0, 0.1, 1.9], fin: [1.0, 1.3, 0.12], prop: [0.06, 2.2, 0.2], gearL: [0.35, 0.8, 0.35], tail: [0.4, 0.6, 0.3] };

// De pool: vaste meshes, hergebruikt. Zo groeit er niets en is er niets op te ruimen.
const pool = [];
const tmp = new THREE.Vector3();

export function spawnDebris(scene, mesh, name, v) {
  const part = mesh.userData.parts && mesh.userData.parts[name === 'gearL' ? 'gearL' : name];
  if (!scene || !part) return null;
  const size = PART_SIZE[name] || [0.5, 0.2, 0.5];
  let d = pool.length < DEBRIS_MAX ? null : pool.reduce((a, b) => (b.age > a.age ? b : a));
  if (!d) { d = { mesh: new THREE.Mesh(unit, debrisM()), age: 0, vx: 0, vy: 0, vz: 0, sx: 0, sz: 0, rest: false }; pool.push(d); scene.add(d.mesh); }
  if (!d.mesh.parent) scene.add(d.mesh);
  part.getWorldPosition(tmp);
  d.mesh.position.copy(tmp);
  d.mesh.scale.set(size[0], size[1], size[2]);
  d.mesh.quaternion.copy(mesh.quaternion);
  d.mesh.visible = true;
  d.age = 0; d.rest = false;
  const a = v.angle || 0, sp = Math.min(40, Math.abs(v.speed || 0));
  const side = name.endsWith('L') ? 1 : name.endsWith('R') ? -1 : 0;
  d.vx = Math.cos(a) * sp * 0.5 + (-Math.sin(a)) * side * 3;
  d.vz = Math.sin(a) * sp * 0.5 + Math.cos(a) * side * 3;
  d.vy = 2 + (v.vz || 0) * 0.3;
  d.sx = (Math.random() - 0.5) * 5; d.sz = (Math.random() - 0.5) * 5;
  return d;
}

// Per beeld: de brokstukken vallen, stuiteren niet en verdwijnen na DEBRIS_LIFE_S. groundAt(x, y) in wereldcoördinaten.
export function updateAircraftDebris(dt, groundAt) {
  for (const d of pool) {
    if (!d.mesh.visible) continue;
    d.age += dt;
    if (d.age > DEBRIS_LIFE_S) { d.mesh.visible = false; continue; }
    const m = d.mesh;
    if (!d.rest) {
      d.vy -= 9.8 * dt;
      m.position.x += d.vx * dt; m.position.y += d.vy * dt; m.position.z += d.vz * dt;
      m.rotation.x += d.sx * dt; m.rotation.z += d.sz * dt;
      const g = (groundAt ? groundAt(m.position.x, m.position.z) : 0) + 0.1;
      if (!Number.isFinite(g)) { d.rest = true; continue; }
      if (m.position.y <= g) { m.position.y = g; d.rest = true; m.rotation.x = 0.1; m.rotation.z = 0.05; }
    }
    const left = DEBRIS_LIFE_S - d.age;
    if (left < 2) m.scale.multiplyScalar(Math.max(0.9, left / 2));
  }
}

export function debrisCount() { return pool.filter((d) => d.mesh.visible).length; }

// Pas een mesh aan de zones van het toestel aan. Geeft true als er iets veranderde.
export function updateAircraftMesh(mesh, v, scene = null) {
  const ud = mesh && mesh.userData;
  if (!ud || !v.isPlane || !ud.parts) return false;
  const k = key(v);
  if (ud.airKey === k) return false;
  const first = ud.airKey === undefined;
  ud.airKey = k;
  const P = ud.parts;
  const lost = new Set(lostParts(v));
  if (!ud.paint0 && ud.paintMat) ud.paint0 = ud.paintMat.color.clone();
  // heel of beschadigd: een heel toestel tekent de oorspronkelijke delen, een beschadigd de gesplitste (dezelfde maten)
  const dmg = key(v) !== CLEAN_KEY;
  for (const m of P.whole) m.visible = !dmg;
  for (const m of P.wholeGear) m.visible = !dmg;
  for (const m of P.split) m.visible = dmg;
  // doorbuigen: een vleugeltip zakt voor hij breekt, het gestel klapt bij schade naar buiten
  P.tipL.rotation.x = bend(v, 'vleugelL') * 0.5;
  P.tipR.rotation.x = -bend(v, 'vleugelR') * 0.5;
  P.tipL.visible = dmg && !lost.has('tipL');
  P.tipR.visible = dmg && !lost.has('tipR');
  P.stabL.visible = dmg && !lost.has('stabL');
  P.fin.visible = !lost.has('fin');
  if (P.prop && P.prop.children[0]) P.prop.children[0].visible = !lost.has('prop');
  P.gearL.userData.dmgRot = lost.has('gearL') ? -0.8 : 0; // planegear.js telt dit op bij de intrekhoek
  P.gearR.userData.dmgRot = lost.has('gearL') ? 0.5 : 0;
  P.tail.visible = dmg && !lost.has('tail');
  // lak: doffer en zwarter naarmate er meer stuk is
  if (ud.paintMat && ud.paint0 && !v.wrecked) {
    const zs = zonesOf(v);
    let avg = 0, n = 0;
    for (const z of Object.keys(zs)) { avg += 1 - zs[z] / 100; n++; }
    ud.paintMat.color.copy(ud.paint0).lerp(burnt().color, Math.min(0.6, (avg / Math.max(1, n)) * 1.2));
  }
  // zwartgeblakerde plekken: één groep, opnieuw opgebouwd bij een verandering
  if (ud.scorch) { mesh.remove(ud.scorch); ud.scorch = null; }
  const ps = patchesFor(v);
  if (ps.length) {
    const g = new THREE.Group();
    for (const p of ps) {
      const m = new THREE.Mesh(unit, burnt());
      m.position.set(p[0], p[1], p[2]);
      m.scale.set(p[3], p[4], p[5]);
      g.add(m);
    }
    mesh.add(g);
    ud.scorch = g;
  }
  // wat nu net losraakte valt als brokstuk (niet bij het opbouwen van het model)
  if (!first && scene) for (const name of lost) if (!(ud.lost && ud.lost.has(name))) spawnDebris(scene, mesh, name, v);
  ud.lost = lost;
  return true;
}
