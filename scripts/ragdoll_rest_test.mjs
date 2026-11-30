// Doden en omgevallen lichamen rusten op het oppervlak (ragdollrest.js, ragdoll.js): het laagste hoekpunt van het echte, beklede model
// (kleding, haar, hoed, tas) ligt op vlakke grond, een helling, over een stoeprand en op een brug niet onder de ondergrond (>= -0,02 m)
// en zweeft er ook niet boven; ook de val zonder ragdoll (dode voetganger, gast) rust erop; opstaan eindigt zonder verschuiving.
//   node scripts/ragdoll_rest_test.mjs
import './node3d.mjs';
// vast zaad: de ragdoll gebruikt Math.random voor zijn stoot; zonder zaad rust hij in ongeveer 1 van 10 runs op de helling niet binnen de tijd (mulberry32)
{ let a = 20261130; Math.random = () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

import fs from 'node:fs';
const THREE = await import('three');
const M = await import('../game/js/modularpeople.js');
const P = await import('../game/js/models3d_people.js');
const R = await import('../game/js/ragdoll.js');
const RR = await import('../game/js/ragdollrest.js');
for (const r of ['man', 'vrouw']) M.registerModularRig(r, JSON.parse(fs.readFileSync(new URL(`../game/models/mensen/${r}.json`, import.meta.url))), fs.readFileSync(new URL(`../game/models/mensen/${r}.bin`, import.meta.url)));
P.setModularPlayerLooks(true);

let fails = 0, n = 0;
const ok = (c, msg) => { n++; if (!c) { fails++; console.log('FAIL', msg); } };

const c7 = Math.cos(0.7), s7 = Math.sin(0.7);
const along = (x, z) => x * c7 + z * s7;
const TERRAIN = {
  vlak: () => 0,
  helling15: (x, z) => Math.tan(0.26) * along(x, z),
  helling30: (x, z) => Math.tan(0.52) * along(x, z),
  stoeprand: (x, z) => (along(x, z) > 11 ? 0.15 : 0),
  brug: () => 6,
  trap: (x, z) => 0.17 * Math.max(0, Math.floor(along(x, z) - 10)),
};
const mapOf = (gh) => ({ elev: { has: true }, groundHeightAt: (x, z) => gh(x, z), buildingsNear: () => [] });
const v = new THREE.Vector3();
const clearance = (m, gh) => RR.lowestClearance(m, (x, z) => gh(x, z));
// onafhankelijke meting (alle hoekpunten, elk met zijn eigen ondergrond), om de celmeting van de module te controleren
const exact = (m, gh) => { m.updateMatrixWorld(true); let lo = 1e9; m.traverse((o) => { if (!(o.isMesh || o.isSkinnedMesh) || !o.visible) return; const a = o.geometry.attributes.position; for (let i = 0; i < a.count; i++) { v.fromBufferAttribute(a, i); if (o.isSkinnedMesh) o.applyBoneTransform(i, v); v.applyMatrix4(o.matrixWorld); lo = Math.min(lo, v.y - gh(v.x, v.z)); } }); return lo; };

const LOOKS = [];
for (let seed = 1; seed <= 6; seed++) LOOKS.push({ tag: `voetganger${seed}`, shirt: 0x3f6ea8, skin: 0xd9a47a, opts: { seed, variant: seed % 2 ? 'male' : 'female', role: 'voetganger' } });
LOOKS.push({ tag: 'agent', shirt: 0x1c3fae, skin: 0xd9a47a, opts: { seed: 40, variant: 'male', role: 'agent' } });
LOOKS.push({ tag: 'tammo', shirt: P.TAMMO_APPEARANCE.shirt, skin: P.TAMMO_APPEARANCE.skin, opts: { ...P.TAMMO_APPEARANCE } });

let worstLow = 1e9, worstHigh = -1e9;
for (const look of LOOKS) for (const [tn, gh] of Object.entries(TERRAIN)) for (const kind of ['hit', 'shot', 'blast']) {
  const tag = `${look.tag} ${tn} ${kind}`;
  const m = P.buildPersonMesh(look.shirt, look.skin, look.opts);
  const world = { time: 0, map: mapOf(gh), vehicles: [], pedestrians: [], particles: [] };
  const actor = { x: 10, y: 5, angle: 0.7, state: 'dead', speed: 0, gz: gh(10, 5) };
  m.position.set(10, gh(10, 5), 5); m.rotation.y = -0.7;
  for (let f = 0; f < 30; f++) P.animatePersonWalk(m, 0, 1 / 30);
  R.knockDown(actor, world, { kind, vx: 3 * c7, vy: 3 * s7, vz: kind === 'blast' ? 5 : 1.5, dead: true });
  for (let f = 0; f < 60 * 10; f++) { world.time += 1 / 60; R.driveRagdoll(actor, m, world, 1 / 60); }
  const rd = actor.ragdoll;
  ok(!!rd && rd.sleeping, `${tag}: het lichaam ligt stil`);
  const lo = exact(m, gh);
  worstLow = Math.min(worstLow, lo); worstHigh = Math.max(worstHigh, lo);
  ok(lo >= -0.02, `${tag}: niet in de grond (${lo.toFixed(3)} m)`);
  ok(lo <= 0.08, `${tag}: zweeft niet (${lo.toFixed(3)} m)`);
  ok(Math.abs(clearance(m, gh) - lo) < 0.03, `${tag}: de celmeting klopt met de exacte meting`);
}

// zonder ragdoll: de val uit scene3d/coopextra3d (90 graden om de voeten) en de meting daarvan
for (const look of LOOKS.slice(0, 3)) for (const [tn, gh] of Object.entries(TERRAIN)) {
  const tag = `${look.tag} ${tn} zonder ragdoll`;
  const m = P.buildPersonMesh(look.shirt, look.skin, look.opts);
  const map = mapOf(gh);
  m.position.set(10, gh(10, 5) + 0.14, 5); m.rotation.set(0, -0.7, Math.PI / 2);
  P.animatePersonWalk(m, 0, 1 / 30);
  const lift = RR.lieLift(m, map);
  m.position.y += lift;
  const lo = exact(m, gh);
  ok(lo >= -0.02, `${tag}: niet in de grond (${lo.toFixed(3)} m)`);
  ok(lo <= 0.1, `${tag}: zweeft niet (${lo.toFixed(3)} m)`);
  ok(m.userData.lieLift === lift, `${tag}: de verschuiving wordt onthouden`);
}

// een levende die omvalt rust er ook op en staat daarna weer zonder verschuiving
{
  const gh = TERRAIN.helling15, m = P.buildPersonMesh(0x3f6ea8, 0xd9a47a, { seed: 9, variant: 'male', role: 'voetganger' });
  const world = { time: 0, map: mapOf(gh), vehicles: [], pedestrians: [], particles: [] };
  const actor = { x: 10, y: 5, angle: 0.7, state: 'alive', speed: 0, gz: gh(10, 5) };
  m.position.set(10, gh(10, 5), 5); m.rotation.y = -0.7;
  for (let f = 0; f < 30; f++) P.animatePersonWalk(m, 0, 1 / 30);
  R.knockDown(actor, world, { kind: 'hit', vx: 2, vy: 2, vz: 1, lieFor: 4 });
  let lay = null, done = -1;
  for (let f = 0; f < 60 * 16; f++) {
    world.time += 1 / 60;
    if (!R.driveRagdoll(actor, m, world, 1 / 60)) { done = f; break; }
    if (actor.ragdoll && actor.ragdoll.sleeping && actor.ragdoll.lift === actor.ragdoll.liftTo && lay === null) lay = exact(m, gh);
  }
  ok(lay !== null && lay >= -0.02 && lay <= 0.08, `levend: ligt op de helling (${lay === null ? 'nooit stil' : lay.toFixed(3)} m)`);
  ok(done > 0 && !actor.ragdoll, 'levend: staat weer op');
}
console.log(`${n} controles, ${fails} fouten (laagste ${worstLow.toFixed(3)} m, hoogste ${worstHigh.toFixed(3)} m)`);
process.exit(fails ? 1 : 0);
