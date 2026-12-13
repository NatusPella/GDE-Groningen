// Ragdoll op de modulaire mensen (#1350): de deeltjes sturen de 22 echte botten (ragdollmodular.js). Geen sprong bij het neergaan, geen
// bot dat explodeert of door de grond zakt, de lengtes van de ledematen blijven, opstaan eindigt rechtop met een overgang naar de animatie.
//   node scripts/ragdoll_modular_test.mjs
import './node3d.mjs';
import fs from 'node:fs';
const THREE = await import('three');
const M = await import('../game/js/modularpeople.js');
const P = await import('../game/js/models3d_people.js');
const R = await import('../game/js/ragdoll.js');
for (const r of ['man', 'vrouw']) M.registerModularRig(r, JSON.parse(fs.readFileSync(new URL(`../game/models/mensen/${r}.json`, import.meta.url))), fs.readFileSync(new URL(`../game/models/mensen/${r}.bin`, import.meta.url)));
P.setModularPlayerLooks(true);

// Deterministisch (Actions is trager dan lokaal, #1350): de ragdoll kiest met Math.random en houdt een klok bij (performance.now) om verlaten
// ragdolls uit de actieve set te halen. Vaste klok, die per scenario 5 s opschuift, en een vaste reeks: geen invloed van volgorde of snelheid.
let seed = 12345;
Math.random = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
let klok = 0;
performance.now = () => klok;
const knock = (...a) => { klok += 5000; return R.knockDown(...a); };

let fails = 0, n = 0;
const ok = (c, msg) => { n++; if (!c) { fails++; console.log('FAIL', msg); } };
const v = new THREE.Vector3();
const wp = (m, name) => { m.updateMatrixWorld(true); return m.userData.qBones[m.userData.qIdxBy[name]].getWorldPosition(new THREE.Vector3()); };
const lowest = (m) => { m.updateMatrixWorld(true); const b = m.userData.body, g = b.geometry; let lo = 1e9, hi = -1e9, bad = 0; for (let i = 0; i < g.attributes.position.count; i += 5) { v.fromBufferAttribute(g.attributes.position, i); b.applyBoneTransform(i, v); if (!Number.isFinite(v.x + v.y + v.z)) bad++; lo = Math.min(lo, v.y); hi = Math.max(hi, v.y); } return { lo, hi, bad }; };
const LIMBS = [['UpperArmL', 'LowerArmL'], ['LowerArmL', 'WristL'], ['UpperArmR', 'LowerArmR'], ['UpperLegL', 'LowerLegL'], ['UpperLegR', 'LowerLegR']];

for (const female of [false, true]) for (const kind of ['hit', 'shot', 'blast']) {
  const tag = `${female ? 'vrouw' : 'man'} ${kind}`;
  const m = P.buildPersonMesh(0x3f6ea8, 0xd9a47a, { seed: 77 + (female ? 1 : 0), variant: female ? 'female' : 'male', role: 'voetganger' });
  ok(m.userData.qRig, `${tag}: modulair`);
  const world = { time: 0, map: null, vehicles: [], pedestrians: [], particles: [] };
  const actor = { x: 10, y: 5, angle: 0.7, state: 'alive', speed: 0, gz: 0 };
  m.position.set(actor.x, 0, actor.y); m.rotation.y = -actor.angle;
  for (let f = 0; f < 40; f++) P.animatePersonWalk(m, 0, 1 / 30);
  m.updateMatrixWorld(true);
  const rest = LIMBS.map(([a, b]) => wp(m, a).distanceTo(wp(m, b)));
  const headBefore = wp(m, 'Head');
  knock(actor, world, { kind, vx: 3.2 * Math.cos(actor.angle), vy: 3.2 * Math.sin(actor.angle), vz: kind === 'blast' ? 5 : 1.5, lieFor: 1.2 });
  let maxJump = 0, prev = headBefore.clone(), minHead = 9, driven = false, finishedAt = -1, sawLie = false;
  for (let f = 0; f < 60 * 14; f++) {
    world.time += 1 / 60;
    const d = R.driveRagdoll(actor, m, world, 1 / 60);
    if (!d) { finishedAt = f; break; }
    driven = true;
    const h = wp(m, 'Head');
    if (f < 3) maxJump = Math.max(maxJump, h.distanceTo(headBefore));
    minHead = Math.min(minHead, h.y);
    const bb = lowest(m);
    ok(bb.bad === 0, `${tag} f${f}: eindige hoekpunten`);
    ok(bb.lo > -0.12, `${tag} f${f}: niet door de grond (${bb.lo.toFixed(2)})`);
    ok(bb.hi < 4, `${tag} f${f}: niet de lucht in (${bb.hi.toFixed(2)})`);
    if (f % 20 === 0) LIMBS.forEach(([a, b], i) => ok(Math.abs(wp(m, a).distanceTo(wp(m, b)) - rest[i]) < 0.08 * m.scale.y + 0.02, `${tag} f${f}: ${a}-${b} behoudt zijn lengte`));
    if (R.isKnockedDown(actor, world) && wp(m, 'Head').y < 0.45 && wp(m, 'Hips').y < 0.4) sawLie = true;
    prev = h;
  }
  ok(driven, `${tag}: de ragdoll stuurt de mens`);
  ok(maxJump < 0.45, `${tag}: geen sprong bij het neergaan (${maxJump.toFixed(2)} m)`);
  ok(sawLie, `${tag}: de mens ligt op de grond (laagste kop ${minHead.toFixed(2)})`);
  ok(finishedAt > 0, `${tag}: staat weer op (frame ${finishedAt})`);
  ok(!actor.ragdoll, `${tag}: ragdoll weg`);
  // na het opstaan: de animatie mengt vanuit de pose, rechtop en eindig
  ok(!!m.userData.qBlendFrom, `${tag}: overgang naar de animatie`);
  for (let f = 0; f < 30; f++) { m.position.set(actor.x, 0, actor.y); m.rotation.y = -actor.angle; P.animatePersonWalk(m, 0, 1 / 60); if (f === 0) { const h = wp(m, 'Head').y / m.scale.y; ok(h > 1.35, `${tag}: eerste animatieframe rechtop (${h.toFixed(2)})`); } }
  const hh = wp(m, 'Head').y / m.scale.y, bb = lowest(m);
  ok(hh > 1.35 && hh < 1.9, `${tag}: na de overgang rechtop (${hh.toFixed(2)})`);
  ok(bb.bad === 0 && bb.lo > -0.05, `${tag}: na de overgang eindig en op de grond (${bb.lo.toFixed(2)})`);
  ok(!m.userData.qBlendFrom, `${tag}: overgang klaar`);
}
// #1350: overreden door een auto: een voertuig als vaste doos rijdt over een neergeslagen mens heen; geen deeltje in de doos, geen sprong door de grond, ledematen houden hun lengte
for (const speed of [6, 14]) {
  const tag = `overreden ${speed} m/s`;
  const m = P.buildPersonMesh(0x3f6ea8, 0xd9a47a, { seed: 91, variant: 'male', role: 'voetganger' });
  const car = { x: -8, y: 0, angle: 0, speed, halfLen: 2.2, halfWid: 0.9, driftX: 0, driftY: 0 };
  const world = { time: 0, map: { elev: { has: false } }, vehicles: [car], pedestrians: [], particles: [] };
  const actor = { x: 0, y: 0, angle: Math.PI / 2, state: 'alive', speed: 0, gz: 0 };
  m.position.set(actor.x, 0, actor.y);
  for (let f = 0; f < 40; f++) P.animatePersonWalk(m, 0, 1 / 30);
  m.updateMatrixWorld(true);
  const rest = LIMBS.map(([a, b]) => wp(m, a).distanceTo(wp(m, b)));
  knock(actor, world, { kind: 'hit', vx: speed * 0.5, vy: 0, vz: 2, lieFor: 1.2 });
  let inBox = 0, minLo = 9, maxHi = 0, frames = 0, badLen = 0, bad = 0;
  for (let f = 0; f < 60 * 8; f++) {
    world.time += 1 / 60; car.x += car.speed / 60;
    if (car.x > 30) car.speed = 0;
    if (!R.driveRagdoll(actor, m, world, 1 / 60)) break;
    frames++;
    const bb = lowest(m); bad += bb.bad; minLo = Math.min(minLo, bb.lo); maxHi = Math.max(maxHi, bb.hi);
    // de heup en het hoofd mogen niet midden in de doos van de auto staan (onder het dak)
    for (const nm of ['Hips', 'Head']) { const p = wp(m, nm); if (Math.abs(p.x - car.x) < car.halfLen - 0.3 && Math.abs(p.z - car.y) < car.halfWid - 0.25 && p.y < 1.2) inBox++; }
    if (f % 20 === 0) LIMBS.forEach(([a, b], i) => { if (Math.abs(wp(m, a).distanceTo(wp(m, b)) - rest[i]) >= 0.08 * m.scale.y + 0.02) badLen++; });
  }
  ok(frames > 30, `${tag}: de ragdoll draait (${frames} beelden)`);
  ok(bad === 0, `${tag}: eindige hoekpunten`);
  ok(minLo > -0.12, `${tag}: niet door de grond (${minLo.toFixed(2)})`);
  ok(maxHi < 6, `${tag}: niet de lucht in (${maxHi.toFixed(2)})`);
  ok(inBox === 0, `${tag}: niet in de doos van de auto (${inBox} beelden)`);
  ok(badLen === 0, `${tag}: ledematen behouden hun lengte (${badLen} fouten)`);
}
console.log(`${n} controles, ${fails} fouten`);
process.exit(fails ? 1 : 0);
