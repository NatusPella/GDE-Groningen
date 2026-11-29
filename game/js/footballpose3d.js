// De houding van een voetballer op de rig zetten (29-11): footballpose.js kiest toestand en hoeken, dit bestand schrijft ze op de botten van de modulaire mens, ná animatePersonWalk
// (die de loopcyclus op snelheid synchroon met de afgelegde weg doet: geen voetglijden). Armen, romp en hoofd gaan via modularTurn; de benen draaien als geheel om het heupgewricht en
// de voet volgt (de voeten hangen in de rig aan de wortel, niet aan het onderbeen). Daarbovenop kantelt het hele lichaam (glijden, vallen) rond het zwaartepunt.
// scripts/footballpose_test.mjs meet het resultaat op de echte rig: de voet gaat bij een schot naar voren, de handen boven het hoofd bij de jubel, niets onder de grond.
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';
import { modularTurn } from './modularpeople.js';

const _q = new THREE.Quaternion(), _p = new THREE.Quaternion(), _d = new THREE.Quaternion(), _ax = new THREE.Vector3(), _hip = new THREE.Vector3(), _knee = new THREE.Vector3(), _foot = new THREE.Vector3();
const _fw = new THREE.Vector3(), _mq = new THREE.Quaternion();
const FLIP = new Set(['Torso', 'Chest', 'Abdomen', 'Head', 'Neck']);   // modularTurn telt deze botten + als achterover; footballpose.js telt + als voorover
export const HIP_CENTER = 0.85;        // m: het zwaartepunt van een volwassene (het draaipunt bij glijden en vallen)
export const GROUND_CENTER = 0.24;     // m: de hoogte van dat punt als iemand plat op de grond ligt

function worldDelta(bone, axis, angle) {
  if (!bone || !bone.parent || Math.abs(angle) < 1e-5) return;
  bone.parent.getWorldQuaternion(_p);
  _d.setFromAxisAngle(axis, angle);
  _q.copy(_p).invert().multiply(_d).multiply(_p);
  bone.quaternion.premultiply(_q);
}
const rotAbout = (v, pivot, axis, a) => v.sub(pivot).applyAxisAngle(axis, a).add(pivot);

// Het been als geheel: bovenbeen `th` naar voren, knie `flex` buigen (rad). side 'L' of 'R'. Geeft false zonder skelet.
export function swingLeg(mesh, side, th, flex = 0) {
  const ud = mesh && mesh.userData;
  if (!ud || !ud.qBones || !ud.qIdxBy || (Math.abs(th) < 1e-4 && Math.abs(flex) < 1e-4)) return false;
  const B = ud.qBones, I = ud.qIdxBy, up = B[I['UpperLeg' + side]], lo = B[I['LowerLeg' + side]], ft = B[I['Foot' + side]];
  if (!up || !lo || !ft) return false;
  mesh.updateMatrixWorld(true);
  up.getWorldPosition(_hip); lo.getWorldPosition(_knee); ft.getWorldPosition(_foot);
  mesh.getWorldQuaternion(_mq); _ax.set(0, 0, 1).applyQuaternion(_mq);
  rotAbout(_knee, _hip, _ax, th); rotAbout(_foot, _hip, _ax, th);
  rotAbout(_foot, _knee, _ax, -flex);
  worldDelta(up, _ax, th);
  up.updateMatrixWorld(true);
  worldDelta(lo, _ax, -flex);
  worldDelta(ft, _ax, th - flex);
  if (ft.parent) { ft.parent.updateMatrixWorld(true); ft.position.copy(ft.parent.worldToLocal(_foot)); }
  return true;
}

// Zet de houding. mesh: de mens (positie en draaiing (y) zijn al gezet door de aanroeper); out: één rij uit tickPoses; opts: { weight (0..1), forwardYaw }.
// Geeft het aantal botten dat is bijgestuurd (0 bij een mens zonder rig).
export function applyFootballPose(mesh, out, { weight = 1 } = {}) {
  const pose = out && out.pose;
  if (!mesh || !pose) return 0;
  const w = Math.max(0, Math.min(1, weight));
  const ud = mesh.userData;
  let n = 0;
  if (ud && ud.qRig) {
    const b = pose.bones;
    const swingR = b.UpperLegR || 0, swingL = b.UpperLegL || 0;
    for (const name of Object.keys(b)) {
      if (name === 'UpperLegR' || name === 'UpperLegL' || name === 'LowerLegR' || name === 'LowerLegL') continue;
      if (modularTurn(mesh, name, (FLIP.has(name) ? -b[name] : b[name]) * w)) n++;
    }
    if (swingR || b.LowerLegR) { if (swingLeg(mesh, 'R', swingR * w, (b.LowerLegR || 0) * w)) n++; }
    if (swingL || b.LowerLegL) { if (swingLeg(mesh, 'L', swingL * w, (b.LowerLegL || 0) * w)) n++; }
  }
  // het hele lichaam: kanteling om het zwaartepunt (+ = voorover; de mens kijkt langs +X, dus draaien om de lokale z-as) en de zakking
  const a = pose.pitch * w;
  mesh.rotation.order = 'YZX';
  mesh.rotation.z = -a;
  if (Math.abs(a) > 1e-4) {
    const s = Math.sin(a), c = Math.cos(a), ch = HIP_CENTER + (GROUND_CENTER - HIP_CENTER) * s * s;
    _fw.set(1, 0, 0).applyAxisAngle(_ax.set(0, 1, 0), mesh.rotation.y);
    mesh.position.x -= _fw.x * HIP_CENTER * s; mesh.position.z -= _fw.z * HIP_CENTER * s;
    mesh.position.y += ch - HIP_CENTER * c;
  }
  mesh.position.y += (pose.hop - pose.drop) * w;
  return n;
}
// Terug naar rechtop (een mesh die uit een toestand komt waarin hij gekanteld was).
export function resetFootballPose(mesh) { if (mesh) { mesh.rotation.z = 0; } }
