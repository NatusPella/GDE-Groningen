// M08 Fatbikes ontwijken: de rijder staat nooit in een T-houding. Een fiets uit de missie heeft altijd een rij- of trapanimatie,
// ook het eerste beeld na het verschijnen, ver weg (het verkeer synchroniseert de modulaire rijder alleen binnen 45 m) en na een val.
// Puur: geen three.js; de aanroeper (scene3d.js) geeft de plaatsing van de modulaire mens (syncBikeRiderPedals) mee.
//
//   needsRiderSync(v, dist)                 moet de rijder van deze fiets dit beeld worden gezet?
//   riderPoseFor(v)                         'pedal' | 'coast' | 'down': de houding die bij de staat van de fiets hoort (nooit 'rest')
//   applyFallbackPose(rider, phase, speed)  eigen kleine terugval voor een rijder zonder rigplaatsing: armen aan het stuur, benen trappen
//   ensureRiderPosed(mesh, v, t, seat)      zet de rijder van een fietsmesh; geeft 'seated' | 'fallback' | 'ok' | 'down' | 'none'
const NEAR_SYNC = 45; // m: zoals het gewone verkeer (scene3d.js)

export function needsRiderSync(v, dist) {
  // een motor of brommer in het verkeer ook (#1418): zijn modulaire rijder zit anders met de benen door tank en zadel
  if (!v || !(v.isBike || (v.isScooter && v.model && (v.model.motorbike || v.model.moped)))) return false;
  return !!v.missionFatbike || dist < NEAR_SYNC;
}

export function riderPoseFor(v) {
  if (v && v.riderOff) return 'down';
  return v && Math.abs(v.speed || 0) > 0.4 ? 'pedal' : 'coast';
}

// Een rijder is in zijn rustpose (T-houding) als beide armen en beide benen hoek 0 hebben.
export function isRestPose(rider) {
  const u = rider && rider.userData;
  if (!u || !u.armL || !u.armR || !u.legL || !u.legR) return false;
  return u.armL.rotation.z === 0 && u.armR.rotation.z === 0 && u.legL.rotation.z === 0 && u.legR.rotation.z === 0;
}

export function applyFallbackPose(rider, phase = 0, speed = 0) {
  const u = rider && rider.userData;
  if (!u || !u.armL || !u.armR || !u.legL || !u.legR) return false;
  const swing = Math.sin(phase) * 0.2 * Math.min(1, Math.abs(speed) / 1.5);
  u.armL.rotation.z = 0.95; u.armR.rotation.z = 0.95;   // de handen naar het stuur
  u.legL.rotation.z = 0.55 + swing; u.legR.rotation.z = 0.55 - swing;
  return true;
}

export function ensureRiderPosed(mesh, v, t, seat) {
  const ud = mesh && mesh.userData;
  if (!ud) return 'none';
  const rider = ud.riderFig || ud.riderMesh;
  if (!rider) return 'none';
  if (riderPoseFor(v) === 'down') return 'down';
  if (rider.userData && rider.userData.qRig) {
    if (typeof seat === 'function' && seat(mesh, v, t)) return 'seated';
    return 'none'; // nog geen rig-plaatsing mogelijk: de aanroeper verbergt de rijder zolang dat zo is
  }
  if (isRestPose(rider)) { applyFallbackPose(rider, t * 6, v.speed || 0); return 'fallback'; }
  return 'ok';
}
