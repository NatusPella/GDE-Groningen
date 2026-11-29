// Voetoriëntatie bij lopen en rennen (melding 29-11: de linkervoet stond bij hardlopen opzij). Pure meting met de echte
// skeletdata van man en vrouw en de echte clips: per fase van de cyclus de draaiing van beide voeten (yaw = wijst opzij, pitch = tenen
// omhoog of omlaag, roll = om de lengteas) ten opzichte van de vlakke voet van de eigen Walk-clip in midden-standfase; de links-rechts-
// symmetrie (rechts een halve cyclus later, gespiegeld); de tenen van de echte voetvertices (met schoenen) in de standfase; en dezelfde
// controle via het echte pad (animatePersonWalk) op een reeks snelheden, met de voet-IK uit en aan op een helling.
//   node scripts/foot_orientation_test.mjs [--table]
import './node3d.mjs';
import fs from 'node:fs';
const THREE = await import('three');
const M = await import('../game/js/modularpeople.js');
const P = await import('../game/js/models3d_people.js');
for (const r of ['man', 'vrouw']) M.registerModularRig(r, JSON.parse(fs.readFileSync(new URL(`../game/models/mensen/${r}.json`, import.meta.url))), fs.readFileSync(new URL(`../game/models/mensen/${r}.bin`, import.meta.url)));
P.setModularPlayerLooks(true);

let fails = 0, n = 0;
const ok = (c, msg) => { n++; if (!c) { fails++; console.log('FAIL', msg); } };
const D = 180 / Math.PI;
const X = new THREE.Vector3(1, 0, 0);
const LIM = { yaw: 45, roll: 30, pitchUp: 60, pitchDown: 90, sym: 40, toe: 25 };   // graden
const wrap = (a) => ((a + 540) % 360) - 180;

// de draaiing van een voet in mesh-ruimte
function footQuat(m, side, out) {
  const ud = m.userData, b = ud.qBones[side ? ud.qIdx.footR : ud.qIdx.footL];
  m.updateMatrixWorld(true);
  const mq = m.getWorldQuaternion(new THREE.Quaternion()).invert();
  return b.getWorldQuaternion(out).premultiply(mq);
}
// vlakke referentie: de voet in midden-standfase van Walk (zelfde keuze als fixRetargetedFeet), per kant
function reference(m) {
  const walk = m.userData.qRig.clips.Walk, ref = [];
  for (let k = 0; k < 2; k++) {
    M.poseModularClip(m, 'Walk', (walk.contact[k] + 0.25) % 1);
    ref.push(footQuat(m, k, new THREE.Quaternion()));
  }
  return ref;
}
// yaw, pitch, roll (graden) van een voet ten opzichte van de referentie. yaw + = tenen naar buiten (links naar links, rechts naar rechts).
function angles(q, ref, side) {
  const d = q.clone().multiply(ref.clone().invert());
  const f = X.clone().applyQuaternion(d);
  const swing = new THREE.Quaternion().setFromUnitVectors(X, f), tw = swing.clone().invert().multiply(d);
  const pitch = Math.asin(Math.max(-1, Math.min(1, f.y))) * D;
  // + z is de rechterkant van de mens (kijkt langs +X, y omhoog): rechts naar buiten = + z
  const yaw = Math.atan2(side ? f.z : -f.z, f.x) * D;
  const roll = wrap(2 * Math.atan2(tw.x, tw.w) * D);
  return { yaw, pitch, roll, flat: Math.abs(pitch) < 35, q: d };
}
const mirror = (q) => new THREE.Quaternion(-q.x, -q.y, q.z, q.w);   // spiegel in het vlak z -> -z
const angleBetween = (a, b) => 2 * Math.acos(Math.min(1, Math.abs(a.dot(b)))) * D;

const NPH = 24;
function cycleReport(m, setPhase, tag) {
  const ref = reference(m), A = [[], []];
  for (let i = 0; i < NPH; i++) {
    setPhase(i / NPH);
    for (let k = 0; k < 2; k++) A[k].push(angles(footQuat(m, k, new THREE.Quaternion()), ref[k], k));
  }
  let worstYaw = 0, worstRoll = 0, minPitch = 0, maxPitch = 0, worstSym = 0;
  for (let i = 0; i < NPH; i++) for (let k = 0; k < 2; k++) {
    const a = A[k][i];
    if (a.flat) worstYaw = Math.max(worstYaw, Math.abs(a.yaw));
    worstRoll = Math.max(worstRoll, Math.abs(a.roll));
    minPitch = Math.min(minPitch, a.pitch); maxPitch = Math.max(maxPitch, a.pitch);
  }
  // symmetrie: de rechtervoet een halve cyclus later is de gespiegelde linkervoet
  for (let i = 0; i < NPH; i++) worstSym = Math.max(worstSym, angleBetween(A[0][i].q, mirror(A[1][(i + NPH / 2) % NPH].q)));
  ok(worstYaw <= LIM.yaw, `${tag}: een voet wijst ${worstYaw.toFixed(0)} graden opzij (max ${LIM.yaw})`);
  ok(worstRoll <= LIM.roll, `${tag}: voetroll ${worstRoll.toFixed(0)} graden (max ${LIM.roll})`);
  ok(maxPitch <= LIM.pitchUp && minPitch >= -LIM.pitchDown, `${tag}: enkelhoek ${minPitch.toFixed(0)}..${maxPitch.toFixed(0)} buiten ${-LIM.pitchDown}..${LIM.pitchUp}`);
  ok(worstSym <= LIM.sym, `${tag}: links-rechts-asymmetrie ${worstSym.toFixed(0)} graden (max ${LIM.sym})`);
  return { worstYaw, worstRoll, minPitch, maxPitch, worstSym };
}

const CLIPS = ['Idle', 'Idle_Neutral', 'Walk', 'Run', 'UAL_Jog_Fwd_Loop', 'UAL_Sprint_Loop', 'UAL_Walk_Formal_Loop', 'UAL_Crouch_Fwd_Loop'];
const rows = [];
for (const variant of ['male', 'female']) {
  const m = P.buildPersonMesh(0x3f6ea8, 0xd9a47a, { seed: 5, variant, role: 'voetganger' });
  ok(m.userData.qRig, `${variant}: modulair`);
  for (const c of CLIPS) rows.push([variant, c, cycleReport(m, (u) => M.poseModularClip(m, c, u), `${variant} ${c}`)]);
}

// de tenen van de echte voetvertices (schoenen en broekspijp inbegrepen) in de standfase van Walk: wijzen voorwaarts, links als rechts
function toeYaw(m, side) {
  const ud = m.userData, g = ud.body.geometry, bi = side ? ud.qIdx.footR : ud.qIdx.footL, si = g.attributes.skinIndex, sw = g.attributes.skinWeight;
  const c = new THREE.Vector3(), v = new THREE.Vector3(); let cnt = 0;
  for (let i = 0; i < g.attributes.position.count; i++) for (let j = 0; j < 4; j++) if (si.getComponent(i, j) === bi && sw.getComponent(i, j) > 0.5) { v.fromBufferAttribute(g.attributes.position, i); ud.body.applyBoneTransform(i, v); c.add(v); cnt++; }
  c.divideScalar(Math.max(1, cnt));
  const a = ud.qBones[bi].getWorldPosition(new THREE.Vector3()), d = c.sub(a);
  return { yaw: Math.atan2(side ? d.z : -d.z, d.x) * D, h: Math.hypot(d.x, d.z), cnt };
}
for (let seed = 1; seed <= 8; seed++) for (const variant of ['male', 'female']) {
  const m = P.buildPersonMesh(0x3f6ea8, 0xd9a47a, { seed: seed * 37, variant, role: 'voetganger' });
  const walk = m.userData.qRig.clips.Walk;
  for (let k = 0; k < 2; k++) {
    M.poseModularClip(m, 'Walk', (walk.contact[k] + 0.25) % 1); m.updateMatrixWorld(true);
    const t = toeYaw(m, k);
    ok(t.cnt > 20 && t.h > 0.05, `seed ${seed} ${variant} ${k ? 'rechts' : 'links'}: voetvertices (${t.cnt}, ${t.h.toFixed(2)} m)`);
    ok(Math.abs(t.yaw) <= LIM.toe, `seed ${seed} ${variant} ${k ? 'rechts' : 'links'}: tenen wijzen ${t.yaw.toFixed(0)} graden opzij (max ${LIM.toe})`);
  }
}

// het echte pad: snelheid -> state-machine -> gemengde clips, met de voet-IK uit en aan (helling)
const slope = (x, z) => 0.18 * x + 0.05 * z;
for (const variant of ['male', 'female']) for (const speed of [1.4, 2.6, 4.6, 6.2, 7.5, 9.5]) for (const ik of [false, true]) {
  const m = P.buildPersonMesh(0x3f6ea8, 0xd9a47a, { seed: 21, variant, role: 'voetganger' });
  const ref = reference(m);
  let worst = 0, worstRoll = 0;
  for (let f = 0; f < 150; f++) {
    P.animatePersonWalk(m, speed, 1 / 30);
    if (ik) M.plantFeetModular(m, slope, 1);
    if (f < 60) continue;   // de overgang van stilstaan naar die snelheid
    for (let k = 0; k < 2; k++) { const a = angles(footQuat(m, k, new THREE.Quaternion()), ref[k], k); if (a.flat) worst = Math.max(worst, Math.abs(a.yaw)); worstRoll = Math.max(worstRoll, Math.abs(a.roll)); }
  }
  ok(worst <= LIM.yaw, `${variant} ${speed} m/s IK ${ik ? 'aan' : 'uit'}: een voet wijst ${worst.toFixed(0)} graden opzij`);
  ok(worstRoll <= LIM.roll, `${variant} ${speed} m/s IK ${ik ? 'aan' : 'uit'}: voetroll ${worstRoll.toFixed(0)} graden`);
}

if (process.argv.includes('--table')) for (const [v, c, r] of rows) console.log(v.padEnd(7), c.padEnd(22), Object.entries(r).map(([k, x]) => `${k} ${x.toFixed(0)}`).join('  '));
console.log(`${n - fails}/${n} controles in orde`);
process.exit(fails ? 1 : 0);
