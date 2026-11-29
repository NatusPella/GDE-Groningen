// Test van de 3D-onderdelen van het voetbalbeeld (29-11) met de echte three.js, zonder beeld: het veld (lijnen, doelen, net, vlaggen, banken), de bal (patroon, rol, spoor), de
// deeltjes (caps), de pictogrammen en de score-overlay. Of het er goed uitziet staat in de beeldcontrole (scripts/ai), niet hier.   node scripts/footballvisuals3d_test.mjs
import './node3d.mjs';
import assert from 'node:assert/strict';
const THREE = await import('three');
const Pit = await import('../game/js/footballpitch.js');
const Pit3 = await import('../game/js/footballpitch3d.js');
const Ball3 = await import('../game/js/footballball3d.js');
const Fx = await import('../game/js/footballfx.js');
const Fx3 = await import('../game/js/footballfx3d.js');
const Mk = await import('../game/js/footballmarks3d.js');
const Hud = await import('../game/js/footballhud.js');
const Q = await import('../game/js/footballquality.js');
const { FORMATEN } = await import('../game/js/voetbalrules.js');
const { makeRng } = await import('../game/js/minigamekit.js');
let n = 0;
const t = (naam, f) => { try { f(); n++; } catch (e) { console.error('FAIL', naam); throw e; } };
const toLocal = (x, y) => ({ x, y });
const finiteAll = (root) => { let bad = 0; root.traverse((o) => { if (o.geometry && o.geometry.attributes.position) for (const v of o.geometry.attributes.position.array) if (!Number.isFinite(v)) bad++; if (!Number.isFinite(o.position.x + o.position.y + o.position.z)) bad++; }); return bad; };
const zs = (attr) => Array.from(attr.array).filter((_, j) => j % 3 === 2);

t('het veld: een lijnenmesh (een draw call), twee doelen, vier vlaggen, banken en camerastandaarden volgens de kwaliteitsstand; geen NaN', () => {
  for (const k of ['klein', 'groot']) for (const qn of ['laag', 'middel', 'hoog']) {
    const spec = Pit.pitchSpec(FORMATEN[k]), root = new THREE.Group(), q = Q.quality(qn);
    const p = Pit3.buildPitch(root, { spec, plan: Pit.grassPlan('amateur', { seed: 3 }), toLocal, q, subs: q.subs });
    assert.equal(p.goals.length, 2); assert.equal(p.flags.length, 4);
    assert.equal(p.group.children.filter((o) => o.name === 'veldlijnen').length, 1);
    assert.ok(p.lines.geometry.index.count > 400, 'de lijnen hebben vlakjes');
    assert.equal(finiteAll(root), 0, `${k} ${qn}: NaN`);
    const meshes = []; root.traverse((o) => { if (o.isMesh) meshes.push(o); });
    assert.ok(meshes.length < 140, `${k} ${qn}: ${meshes.length} meshes`);
    p.update(0.016);
  }
});
t('het net veert na een doelpunt en komt tot rust; de paal trilt na een treffer en komt tot rust', () => {
  const spec = Pit.pitchSpec(FORMATEN.groot), root = new THREE.Group(), p = Pit3.buildPitch(root, { spec, plan: Pit.grassPlan('pro'), toLocal, q: Q.quality('hoog') });
  const back = p.goals[1].back.geometry.attributes.position;
  assert.ok(zs(back).every((v) => v === 0));
  p.hitNet(1, 1, 1.2, 1); p.hitPost(1, 3.66, 0.9);
  let max = 0, maxPaal = 0;
  for (let i = 0; i < 60; i++) { p.update(1 / 60); max = Math.max(max, ...zs(back).map(Math.abs)); maxPaal = Math.max(maxPaal, ...p.goals[1].pivots.map((x) => Math.abs(x.g.rotation.x))); }
  assert.ok(max > 0.05, `het net beweegt (${max})`); assert.ok(maxPaal > 0.005, 'de paal trilt');
  for (let i = 0; i < 400; i++) p.update(1 / 60);
  assert.ok(zs(back).every((v) => Math.abs(v) < 1e-6), 'het net hangt weer stil');
  assert.ok(p.goals[1].pivots.every((x) => Math.abs(x.g.rotation.x) < 1e-6));
  assert.ok(zs(p.goals[0].back.geometry.attributes.position).every((v) => v === 0), 'het andere doel beweegt niet');
});
t('de bal: 320 driehoeken, vijfhoeken (donker) op wit, gedeelde geometrie, draait bij rollen, spoor alleen bij een harde bal en vast begrensd', () => {
  const g = Ball3.ballGeometry();
  assert.equal(g.attributes.position.count / 3, 320); assert.equal(Ball3.ballGeometry(), g);
  let donker = 0; const c = g.attributes.color; for (let i = 0; i < c.count; i += 3) if (c.getX(i) < 0.5) donker++;
  assert.ok(donker > 40 && donker < 160, `donkere vlakken ${donker}`);
  assert.equal(Ball3.PENTAGON_DIRS.length, 12);
  const b = Ball3.makeBall3d(0.11, { trailCap: 8 });
  b.spin({ x: 0, y: 0, z: 0 }, 0.016); const q0 = b.mesh.quaternion.clone(); b.spin({ x: 0.2, y: 0, z: 0 }, 0.016);
  assert.ok(b.mesh.quaternion.angleTo(q0) > 0.5, 'de bal draait als hij rolt');   // 0,2 m / 0,11 = 1,8 rad
  b.spin({ x: 0.2, y: 0, z: 0 }, 0.016); const q1 = b.mesh.quaternion.clone(); b.spin({ x: 0.2, y: 0, z: 0 }, 0.016);
  assert.ok(b.mesh.quaternion.angleTo(q1) < 1e-6, 'stilstaand: geen draaiing');
  for (let i = 0; i < 30; i++) b.trailTick({ x: i * 0.3, y: 0.3, z: 0 }, 5, null);
  assert.equal(b.ribbon.visible, false);
  for (let i = 0; i < 30; i++) b.trailTick({ x: i * 0.3, y: 0.3, z: 0 }, 22, null);
  assert.equal(b.ribbon.visible, true); assert.equal(b.ribbon.geometry.drawRange.count, 7 * 6); assert.equal(b.ribbon.geometry.attributes.position.count, 16);
  assert.equal(Ball3.makeBall3d(0.11, { trailCap: 0 }).ribbon, null);
});
t('deeltjes: nooit meer dan de cap, per soort een cap, frame-budget, alles dooft uit, verminderde beweging geeft er geen', () => {
  const rng = makeRng(5);
  for (const qn of ['laag', 'middel', 'hoog']) {
    const q = Q.quality(qn), fx = Fx.makeFx(q);
    for (let f = 0; f < 600; f++) {
      Fx.beginFrame(fx);
      for (let i = 0; i < 12; i++) Fx.dustPuff(fx, rng, i, 0, 0, 3, 3, 9);
      Fx.grassBurst(fx, rng, 0, 0, 0, 2, 2, 8);
      if (f % 100 === 0) Fx.confettiBurst(fx, rng, 0, 0, 0, [0xffffff, 0xcc2222], 200);
      Fx.stepFx(fx, 1 / 60, 0);
      assert.ok(fx.n <= q.fx && fx.count.dust <= q.dust && fx.count.grass <= q.grass && fx.count.confetti <= q.confetti, `${qn}: cap overschreden ${JSON.stringify(fx.count)}`);
      for (let i = 0; i < fx.n; i++) assert.ok(Number.isFinite(fx.pos[i * 3 + 1]) && fx.pos[i * 3 + 1] >= -1e-6);
    }
    for (let f = 0; f < 600; f++) Fx.stepFx(fx, 1 / 60, 0);
    assert.equal(fx.n, 0, `${qn}: alles dooft uit`);
  }
  const fx = Fx.makeFx(Q.quality('hoog')); Fx.beginFrame(fx); let ok = 0;
  for (let i = 0; i < 40; i++) if (Fx.emit(fx, 'dust', 0, 0, 0, 0, 0, 0, 1, 0.3, 0xffffff)) ok++;
  assert.equal(ok, Fx.MAX_EMIT_PER_FRAME, 'frame-budget');
  const z = Fx.makeFx(Q.withMotion(Q.quality('hoog'), true)); assert.equal(Fx.confettiBurst(z, rng, 0, 0, 0, [1], 50), 0, 'verminderde beweging: geen deeltjes');
});
t('de deeltjesmesh tekent hooguit de pool en geeft geen NaN', () => {
  const fx = Fx.makeFx(Q.quality('middel')), rng = makeRng(2), m = Fx3.makeFxMesh(fx);
  Fx.confettiBurst(fx, rng, 0, 0, 0, [0xff0000, 0x00ff00], 500); Fx.beginFrame(fx); Fx.dustPuff(fx, rng, 0, 0, 0, 1, 1, 9);
  const k = m.draw(fx, new THREE.Quaternion(), 1); assert.equal(k, fx.n); assert.ok(k <= Q.quality('middel').fx); assert.equal(m.mesh.count, k);
  for (const v of m.mesh.instanceMatrix.array.slice(0, k * 16)) assert.ok(Number.isFinite(v));
});
t('pictogrammen en vrije trap: een pool van vaste grootte; de muur en de boog verschijnen bij een vrije trap en gaan weg erna', () => {
  const scene = new THREE.Scene(), F = FORMATEN.groot, mk = Mk.makeMarks(scene, Q.quality('middel'));
  assert.equal(mk.pool.length, 3);
  for (let i = 0; i < 9; i++) mk.icon(Mk.ICON_KINDS[i % 4], i, i, 0);
  assert.equal(mk.pool.filter((e) => e.s.visible).length, 3, 'nooit meer dan de pool');
  mk.tick(0.1, null, 0); assert.ok(mk.pool.every((e) => Number.isFinite(e.s.position.y)));
  for (let i = 0; i < 60; i++) mk.tick(0.05, null, 0);
  assert.ok(mk.pool.every((e) => !e.s.visible), 'de pictogrammen doven');
  assert.equal(Mk.makeMarks(scene, Q.quality('laag')).pool.length, 2);
  const sim = { fase: 'hervat', hervat: { kind: 'vrij', team: 0 }, bal: { x: 3, y: F.L / 2 - 22 } };
  const w = (x, y) => ({ x, y }), hulp = () => scene.children.find((c) => c.name === 'vrijetrap-hulp');
  assert.ok(mk.freeKick(sim, F, w, 0)); const kinderen = hulp().children.length; assert.ok(kinderen >= 5, `${kinderen}`);
  assert.ok(mk.freeKick(sim, F, w, 0)); assert.equal(hulp().children.length, kinderen, 'zelfde trap: niet opnieuw bouwen');
  sim.fase = 'spel'; assert.equal(mk.freeKick(sim, F, w, 0), null); assert.equal(hulp().children.length, 0);
  mk.dispose();
});
t('score-overlay: minuut, regels per team, banner in het Nederlands', () => {
  const sim = { duurHelft: 150, helft: 1, klok: 150, score: [0, 0], spelers: [{ naam: 'Tammo' }, { naam: 'Hinderk' }] };
  assert.equal(Hud.goalMinute(sim), 1);
  sim.klok = 75; assert.equal(Hud.goalMinute(sim), 23); sim.helft = 2; sim.klok = 0; assert.equal(Hud.goalMinute(sim), 90);
  const log = Hud.makeGoalLog(); sim.helft = 1; sim.klok = 75; sim.score = [1, 0]; Hud.addGoal(log, sim, { team: 0, speler: 0 });
  sim.helft = 2; sim.klok = 100; sim.score = [2, 0]; Hud.addGoal(log, sim, { team: 0, speler: 0 }); sim.score = [2, 1]; Hud.addGoal(log, sim, { team: 1, speler: -1, eigen: true });
  assert.equal(Hud.scorerLines(log, 0), "Tammo 23', 60'"); assert.equal(Hud.scorerLines(log, 1), "eigen doelpunt 60'");
  const b = Hud.bannerText(log.rows[0], 0); assert.equal(b.kop, 'Doelpunt!'); assert.equal(b.stand, '1 - 0'); assert.equal(Hud.bannerText(log.rows[0], 1).kop, 'Tegendoelpunt');
  for (let i = 0; i < 30; i++) Hud.addGoal(log, sim, { team: 0, speler: 1 });
  assert.equal(log.rows.length, Hud.MAX_ROWS);
  const h = Hud.createGoalHud(null); h.show(log.rows[0], 0); h.update(log, ['A', 'B'], 0); h.dispose();
});
console.log(`footballvisuals3d_test: ${n} groepen ok`);
