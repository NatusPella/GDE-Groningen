// Test van de voetbalhoudingen (29-11): de keuze per toestand, geldige clips (ook het eerste frame), en een meting op de echte rig (schot, jubel, glijden, vallen).
//   node scripts/footballpose_test.mjs
import './node3d.mjs';
import fs from 'node:fs';
import assert from 'node:assert/strict';
const THREE = await import('three');
const M = await import('../game/js/modularpeople.js');
const P = await import('../game/js/models3d_people.js');
const F = await import('../game/js/footballpose.js');
const F3 = await import('../game/js/footballpose3d.js');
const { makeMatch, tikWedstrijd } = await import('../game/js/voetbalmatch.js');
const rigs = {};
for (const r of ['man', 'vrouw']) { rigs[r] = JSON.parse(fs.readFileSync(new URL(`../game/models/mensen/${r}.json`, import.meta.url))); M.registerModularRig(r, rigs[r], fs.readFileSync(new URL(`../game/models/mensen/${r}.bin`, import.meta.url))); }
P.setModularPlayerLooks(true);

let n = 0;
const t = (naam, f) => { try { f(); n++; } catch (e) { console.error('FAIL', naam); throw e; } };

t('elke toestand heeft een basisclip die in beide rigs bestaat', () => {
  for (const st of F.STATES) {
    assert.ok(F.BASE_CLIP[st], `${st} heeft geen clip`);
    for (const r of Object.keys(rigs)) assert.ok(rigs[r].clips.some ? rigs[r].clips.some((c) => c.name === F.BASE_CLIP[st]) : F.BASE_CLIP[st] in rigs[r].clips, `${st}: clip ${F.BASE_CLIP[st]} ontbreekt in ${r}`);
  }
});
t('poseAt: eindige getallen voor elke toestand en tijd, en een eenmalige actie eindigt in rust', () => {
  for (const st of F.STATES) for (let k = 0; k <= 20; k++) {
    const p = F.poseAt(st, k * 0.05);
    for (const v of [p.pitch, p.drop, p.hop, p.u, ...Object.values(p.bones)]) assert.ok(Number.isFinite(v), `${st} ${k}`);
  }
  for (const st of ['pass', 'shoot', 'header', 'tackle']) { const e = F.poseAt(st, 5); for (const v of Object.values(e.bones)) assert.ok(Math.abs(v) < 1e-6, `${st} eindigt niet in rust`); assert.ok(Math.abs(e.pitch) < 1e-6 || st === 'slide', st); }
  assert.ok(F.poseAt('slide', 0.2).pitch < -0.5, 'glijden: achterover');
  assert.ok(F.poseAt('fall', 0.8).pitch > 1.2, 'vallen: voorover op de grond');
});

const nieuw = (chars = ['tammo']) => makeMatch(chars.map((c, i) => ({ slot: i, naam: c, char: c })), { seed: 7, duur: 'kort' });
t('het eerste frame (dt 0) en daarna: elke speler heeft een geldige toestand en clip, ook de keepers', () => {
  const sim = nieuw(); const tr = F.makePoseTracker(sim.spelers.length);
  let out = F.tickPoses(tr, sim, 0);
  assert.equal(out.length, sim.spelers.length);
  for (const o of out) { assert.ok(F.STATES.includes(o.state)); assert.ok(F.BASE_CLIP[o.state] === o.clip); assert.ok(o.pose); }
  const seen = new Set();
  for (let i = 0; i < 60 * 150; i++) {
    for (const e of tikWedstrijd(sim, 1 / 60, null)) F.noteEvent(tr, sim, e);
    out = F.tickPoses(tr, sim, 1 / 60);
    for (const o of out) { assert.ok(F.STATES.includes(o.state), o.state); seen.add(o.state); assert.ok(o.pose && Number.isFinite(o.pose.pitch)); }
  }
  for (const s of ['idle', 'jog', 'sprint']) assert.ok(seen.has(s), `komt nooit voor: ${s} (gezien: ${[...seen]})`);
  assert.ok(seen.size >= 6, `te weinig verschillende houdingen: ${[...seen]}`);
});
t('na een doelpunt juichen de teamgenoten, omhelst het koppel elkaar en zijn de tegenstanders teleurgesteld', () => {
  const sim = nieuw(); const tr = F.makePoseTracker(sim.spelers.length);
  tikWedstrijd(sim, 1 / 60, null);
  const sc = sim.spelers.find((p) => p.team === 0 && p.rol === 'aanvaller');
  sim.fase = 'goal'; sim.faseT = 4;
  for (const p of sim.spelers) if (p.team === 0) p.vier = 2;
  sc.vier = 3; const mate = sim.spelers.find((p) => p.team === 0 && p.rol !== 'keeper' && p.id !== sc.id); mate.x = sc.x + 1.5; mate.y = sc.y; sc.speed = 0;
  F.noteEvent(tr, sim, { type: 'goal', team: 0, speler: sc.id, eigen: false });
  const out = F.tickPoses(tr, sim, 0.016);
  const st = (i) => out[i].state;
  assert.ok(['celebrate_scorer', 'embrace'].includes(st(sc.id)), st(sc.id));
  assert.ok(out.some((o) => o.state === 'embrace'), 'er is een omhelzing');
  assert.ok(sim.spelers.filter((p) => p.team === 1 && p.rol !== 'keeper').every((p) => st(p.id) === 'disappointed'));
  const emb = out.map((o, i) => [o, i]).filter(([o]) => o.state === 'embrace'); assert.equal(emb.length, 2); assert.equal(out[emb[0][0].partner].partner, emb[0][1]);
});

// --- de rig ---
const bouw = (seed = 5) => P.buildPersonMesh(0x3f6ea8, 0xd9b48f, { variant: 'male', seed, look: { age: 'adult' } });
const world = (m, name) => { m.updateMatrixWorld(true); return m.userData.qBones[m.userData.qIdxBy[name]].getWorldPosition(new THREE.Vector3()); };
const posed = (state, tt, seed) => { const m = bouw(seed); P.animatePersonWalk(m, 0, 0.016); m.position.set(0, 0, 0); m.rotation.y = 0; F3.applyFootballPose(m, { pose: F.poseAt(state, tt) }); return m; };
t('rig: een schot zwaait het been naar voren (voet vooruit en omhoog), een pass minder', () => {
  const base = bouw(); P.animatePersonWalk(base, 0, 0.016); const f0 = world(base, 'FootR');
  const sh = world(posed('shoot', 0.42 * 0.5), 'FootR'), pa = world(posed('pass', 0.3 * 0.55), 'FootR');
  assert.ok(sh.x - f0.x > 0.35, `schot: voet maar ${(sh.x - f0.x).toFixed(2)} m naar voren`);
  assert.ok(sh.y > f0.y + 0.1, 'schot: voet van de grond');
  assert.ok(pa.x - f0.x > 0.15 && pa.x < sh.x, `pass ${(pa.x - f0.x).toFixed(2)}`);
});
t('rig: jubel = handen boven het hoofd, teleurgesteld = handen bij het hoofd, omhelzing = armen naar voren', () => {
  const m = posed('celebrate_scorer', 0), head = world(m, 'Head');
  assert.ok(world(m, 'WristL').y > head.y + 0.1 && world(m, 'WristR').y > head.y + 0.1, 'handen boven het hoofd');
  const d = posed('disappointed', 0.3), hd = world(d, 'Head');
  for (const s of ['L', 'R']) assert.ok(Math.hypot(world(d, 'Wrist' + s).y - hd.y, world(d, 'Wrist' + s).x - hd.x) < 0.45, `hand ${s} bij het hoofd`);
  const e = posed('embrace', 0), e0 = bouw(); P.animatePersonWalk(e0, 0, 0.016);
  assert.ok(world(e, 'WristL').x > world(e0, 'WristL').x + 0.2, 'armen vooruit');
});
t('rig: glijden en vallen leggen het lichaam laag, niets zakt onder de grond, alles is eindig', () => {
  for (const [st, tt] of [['slide', 0.3], ['fall', 0.6], ['tackle', 0.14], ['header', 0.2], ['keeper_ready', 0]]) {
    const m = posed(st, tt); m.updateMatrixWorld(true);
    let minY = 9, maxY = -9;
    m.traverse((o) => { if (o.isBone) { const p = o.getWorldPosition(new THREE.Vector3()); assert.ok(Number.isFinite(p.x + p.y + p.z), st); minY = Math.min(minY, p.y); maxY = Math.max(maxY, p.y); } });
    assert.ok(minY > -0.12, `${st}: bot onder de grond (${minY.toFixed(2)})`);
    if (st === 'slide' || st === 'fall') assert.ok(maxY < 1.1, `${st}: hoogste bot ${maxY.toFixed(2)} m (moet laag liggen)`);
  }
});
console.log(`footballpose_test: ${n} groepen ok`);
