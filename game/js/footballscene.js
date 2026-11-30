// Het voetbalbeeld rond de sim (29-11): de spelers (Tammo en Tessa altijd in de opstelling, elk met het eigen uiterlijk en nummer), de scheidsrechter en assistenten, de houdingen per
// frame, de bal die aan de voet blijft, de deeltjes, de pictogrammen, het veerende net en de score-overlay. voetbal.js geeft de sim en de plek van het veld (toWorld, ground, site) en
// roept createVisuals aan; alle keuzes staan in de pure modules (footballroster, footballpose, footballball, footballfx, footballquality) en zijn getest. Geen PointLights, geen allocatie
// per speler per frame buiten wat de animatie al doet. Samen spelen: alles volgt de sim die elke machine heeft (host: de sim; gast: de spiegel), er reist niets extra.
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';
import { buildPersonMesh, animatePersonWalk, TAMMO_APPEARANCE, ANITA_APPEARANCE } from './models3d_people.js';
import { actorLook } from './footballkit.js';
import { levelPattern } from './clothingkit.js';
import { modularHandSocket } from './modularpeople.js';
import { disposeObject } from './scene3d.js';
import { buildRoster, kitPlan, officialsStart, refereeStep, PROTAGONIST_NAMES } from './footballroster.js';
import { makePoseTracker, noteEvent, tickPoses, DURATION } from './footballpose.js';
import { applyBones, applyBody } from './footballpose3d.js';
import { dribbleOffset } from './footballball.js';
import { makeFx, beginFrame, stepFx, dustPuff, grassBurst, confettiBurst } from './footballfx.js';
import { makeFxMesh } from './footballfx3d.js';
import { makeMarks } from './footballmarks3d.js';
import { makeGoalLog, addGoal, createGoalHud } from './footballhud.js';
import { quality, withMotion, lodLevel, updatesNow } from './footballquality.js';
import { makeRng } from './minigamekit.js';

import { devWarn } from './devwarn.js';
const VROUW = new Set(['Wietske', 'Grietje', 'Fenna', 'Marrit']);
export const FALLBACK_AD_NAMES = ['Delfstof Noord', 'Wiebelwerk', 'Terp en Kwel', 'Hunebed Hypotheek', 'Kwelder Koffie', 'De Zoute Hap'];   // verzonnen: geen echte merken
const dist2 = (a, b) => (a.x - b.x) ** 2 + (a.y - b.y) ** 2 + (a.z - b.z) ** 2;

// Het kleurplan en de tenues voor beide teams, op het niveau van de klasse (patroon alleen als dat niveau het toestaat).
function teamLooks(sim, level, plan) {
  return [0, 1].map((t) => ({ ...sim.teams[t], shirt: plan.shirts[t], keeperShirt: plan.keepers[t], patroon: levelPattern(sim.teams[t].patroon, level) }));
}

function buildActor(row, p, looks, kc, level) {
  const t = looks[p.team];
  const app = row.char === 'anita' ? ANITA_APPEARANCE : row.char === 'tammo' ? TAMMO_APPEARANCE : null;
  if (app) {
    // Tammo of Tessa: precies de figuur uit de wereld met het clubtenue erop (de kit-override van footballkitlive.js); zonder tenue de eigen kleren in de kleuren van het team
    if (app.look) return buildPersonMesh(app.shirt, app.skin, { ...app });
    return buildPersonMesh(t.shirt, app.skin, { ...app, shirt: t.shirt, pants: t.broek != null ? t.broek : app.pants });
  }
  const al = actorLook(t, { level, role: p.rol, number: row.number, seed: row.seed, clubId: t.id || '', name: true, sponsors: p.team === 0 && kc ? kc.sponsors : [] });
  return buildPersonMesh(al.shirt, row.skin, {
    skinVary: true, variant: row.female ? 'female' : 'male', seed: row.seed, pants: al.pants, shoes: al.shoes, shirtBands: al.shirtBands, ...(al.body ? { body: al.body } : {}),
    hairStyle: row.hairStyle, hair: row.hair, look: { ...al.look, age: 'adult', umbrella: null },
  });
}

// De scheidsrechter (zwart of fel, fluit in de ene hand, gele en rode kaart in de andere) en de assistenten (geel hesje, ze volgen de buitenspellijn langs de zijlijn).
function buildOfficial(o, seed) {
  const mesh = buildPersonMesh(o.kit.shirt, 0xd9b48f, { skinVary: true, variant: 'male', seed: 4400 + seed, pants: o.kit.broek, shoes: 0x111111, hairStyle: seed % 2 ? 'short' : 'buzz', look: { age: 'adult', umbrella: null } });
  if (o.rol === 'scheids') {
    try {
      const r = modularHandSocket(mesh, 'R'), l = modularHandSocket(mesh, 'L');
      if (r) { const w = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.06, 6).rotateZ(Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x111111 })); w.position.set(0.02, 0, 0); r.add(w); }
      if (l) for (const [c, z] of [[0xf6d020, 0.0], [0xd8352a, 0.012]]) { const k = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.1, 0.004), new THREE.MeshBasicMaterial({ color: c })); k.position.set(0.02, 0, z); l.add(k); }
    } catch (e) { /* de rekwisieten zijn versiering */ devWarn('footballscene', e); }
  }
  mesh.rotation.order = 'YZX';
  return mesh;
}

// c: { scene, sim, kc, toWorld, ground(), siteA(), fld(), mijnTeam, F (FORMATEN-rij), PITCH, numbers, settings: { quality, reduced } }
export function createVisuals(c) {
  const { scene, sim } = c;
  const ql = withMotion(quality(c.settings && c.settings.quality), !!(c.settings && c.settings.reduced));
  const level = (c.kc && c.kc.level) || 'amateur';
  const plan = kitPlan(sim.teams[0], sim.teams[1]);
  const looks = teamLooks(sim, level, plan);
  const roster = buildRoster(sim, { mijnTeam: c.mijnTeam, numbers: c.numbers || {}, vrouwen: VROUW });
  // elke speler een mens: de spelers van het veld
  const actors = sim.spelers.map((p, i) => {
    const mesh = buildActor(roster[i], p, looks, c.kc, level);
    mesh.rotation.order = 'YZX';
    scene.add(mesh);
    return { mesh, acc: 0, dust: 0, lod: 0 };
  });
  // scheidsrechter en assistenten (alleen op een veld met ruimte en volgens de kwaliteitsstand)
  const officials = officialsStart(c.PITCH).slice(0, ql.officials).map((o, i) => {
    const mesh = buildOfficial(o, i); scene.add(mesh);
    return { o, mesh, ref: { x: o.x, y: o.y, speed: 0, face: Math.PI / 2 }, acc: 0 };
  });
  const tracker = makePoseTracker(sim.spelers.length);
  const rng = makeRng((sim.seed | 0) + 4242);
  const fx = makeFx(ql), fxMesh = makeFxMesh(fx);
  scene.add(fxMesh.mesh);
  const marks = makeMarks(scene, ql);
  const log = makeGoalLog(), hud = createGoalHud();
  const state = { frame: 0, t: 0, goalAt: -99, lastBall: { x: 0, z: 0 } };
  const camQ = new THREE.Quaternion(), tmp = { x: 0, y: 0, z: 0 };
  const preferId = roster.findIndex((r) => r.kind === 'partner');

  const api = {
    actors, roster, officials, plan, fx, marks, log, tracker,
    // De sim-evenementen van dit frame (host: tikWedstrijd; gast: guestEvents): houdingen, net en palen, confetti, pictogrammen en de lijst van doelpuntenmakers.
    event(e) {
      noteEvent(tracker, sim, e);
      const ground = c.ground(), fl = c.fld();
      if (e.type === 'goal') {
        const b = sim.bal, side = e.team === 0 ? 1 : -1;
        if (fl && fl.pitch) fl.pitch.hitNet(side, b.x, (b.z || 0) + 0.5, Math.min(1, 0.45 + Math.hypot(b.vx || 0, b.vy || 0) / 20));
        const row = addGoal(log, sim, e); hud.show(row, c.mijnTeam); hud.update(log, [sim.teams[0].kort, sim.teams[1].kort], c.mijnTeam);
        const w = c.toWorld(0, side * c.F.L / 2);
        if (e.team === c.mijnTeam) confettiBurst(fx, rng, w.x, ground, w.y, [plan.shirts[e.team], 0xffffff, 0xf4c430], Math.min(ql.confetti, 90));
      } else if ((e.type === 'paal' || e.type === 'lat') && fl && fl.pitch) {
        const b = sim.bal; fl.pitch.hitPost(b.y >= 0 ? 1 : -1, b.x, Math.min(1, 0.4 + (e.sterkte || 0.5)));
      } else if (e.type === 'tackle' || e.type === 'duel') {
        const p = sim.spelers[e.speler]; if (p) { const w = c.toWorld(p.x, p.y); beginFrame(fx); grassBurst(fx, rng, w.x, ground, w.y, Math.cos(p.face) * 3, Math.sin(p.face) * 3, 5); }
      } else if (e.type === 'schop' && (e.sterkte || 0) > 0.7) {
        const p = sim.spelers[e.speler]; if (p) { const w = c.toWorld(p.x, p.y); beginFrame(fx); grassBurst(fx, rng, w.x, ground, w.y, Math.cos(p.face) * 4, Math.sin(p.face) * 4, 3); }
      } else if (e.type === 'overtreding') marks.icon('overtreding', e.speler);
      else if (e.type === 'buitenspel') marks.icon('buitenspel', e.speler);
      else if (e.type === 'kaart') marks.icon(e.kleur === 'rood' ? 'rood' : 'geel', e.speler);
    },
    // Elke frame: de spelers, de scheidsrechter en de effecten. cam: { position (THREE.Vector3-achtig of null), quaternion (of null) }.
    drawPlayers(dt, cam) {
      state.frame++; state.t += dt;
      const ground = c.ground(), siteA = c.siteA(), poses = tickPoses(tracker, sim, dt, { preferId });
      beginFrame(fx);
      const cp = cam && cam.position ? cam.position : null;
      for (let i = 0; i < sim.spelers.length; i++) {
        const p = sim.spelers[i], a = actors[i], out = poses[i], mesh = a.mesh, q = c.toWorld(p.x, p.y);
        let wx = q.x, wz = q.y, yaw = p.face - Math.PI - siteA;
        if (out.state === 'embrace' && out.face != null) { const o = c.toWorld(p.x + Math.cos(out.face) * 0.3, p.y + Math.sin(out.face) * 0.3); wx = o.x; wz = o.y; yaw = out.face - Math.PI - siteA; }
        mesh.position.set(wx, ground, wz); mesh.rotation.order = 'YZX'; mesh.rotation.x = 0; mesh.rotation.y = yaw; mesh.rotation.z = 0;
        const d = cp ? Math.sqrt(dist2({ x: wx, y: ground + 1, z: wz }, cp)) : 0, lod = lodLevel(d, ql);
        a.acc += dt;
        const last = a.lod;
        a.lod = lod;
        if (updatesNow(lod, i, state.frame) || last !== lod) {
          animatePersonWalk(mesh, p.speed || 0, a.acc);
          a.acc = 0;
          if (lod < 2) applyBones(mesh, out, DURATION[out.state] ? 1 : Math.min(1, out.t / 0.15));   // een houding groeit in een kwart seconde in; een eenmalige actie begint meteen
        }
        const ud = mesh.userData;
        if (out.state === 'keeper_dive') { mesh.rotation.order = 'ZYX'; mesh.rotation.z = (p.duikDx || 0) * 1.15; mesh.position.y = ground + 0.35; }
        else {
          applyBody(mesh, out, 1);
          if ((out.state === 'celebrate' || out.state === 'celebrate_scorer') && !(c.settings && c.settings.reduced)) mesh.position.y += Math.abs(Math.sin(state.t * 7 + p.id * 0.9)) * (out.state === 'celebrate_scorer' ? 0.28 : 0.16);
        }
        if (ud && !ud.qRig && (out.state === 'celebrate' || out.state === 'celebrate_scorer') && ud.armL && ud.armR) { const s = Math.sin(state.t * 9 + p.id); ud.armL.rotation.z = 2.4 + s * 0.4; ud.armR.rotation.z = -2.4 - s * 0.4; }
        // stof en gras: een sprinter stoft, een glijder en een tackel spatten gras
        if (ql.dust > 0 && (out.state === 'sprint' || out.state === 'slide') && lod === 0) {
          a.dust += dt;
          if (a.dust > (out.state === 'slide' ? 0.07 : 0.2)) { a.dust = 0; dustPuff(fx, rng, wx, ground, wz, Math.cos(p.face) * (p.speed || 0), Math.sin(p.face) * (p.speed || 0), p.speed || 0); }
        }
      }
      // de scheidsrechter en de assistenten
      for (const o of officials) {
        if (o.o.rol === 'scheids') refereeStep(o.ref, sim.bal, c.PITCH, dt);
        else { const ty = Math.max(-c.PITCH.L / 2 + 3, Math.min(c.PITCH.L / 2 - 3, sim.bal.y * 0.85)), dy = ty - o.ref.y, s = Math.min(Math.abs(dy), 4.5 * dt); o.ref.y += Math.sign(dy) * s; o.ref.speed = dt > 0 ? s / dt : 0; o.ref.x = o.o.x; o.ref.face = -Math.PI; }
        const w = c.toWorld(o.ref.x, o.ref.y);
        o.mesh.position.set(w.x, ground, w.y); o.mesh.rotation.y = o.ref.face - Math.PI - siteA;
        const near = cp ? Math.sqrt(dist2({ x: w.x, y: ground + 1, z: w.y }, cp)) : 0;
        o.acc += dt;
        if (near < ql.strideFar || (state.frame & 3) === 0) { animatePersonWalk(o.mesh, o.ref.speed, o.acc); o.acc = 0; }
      }
      stepFx(fx, dt, ground);
      if (cam && cam.quaternion) camQ.copy(cam.quaternion);
      fxMesh.draw(fx, camQ, state.t);
      const fl = c.fld();
      if (fl && fl.pitch) fl.pitch.update(dt);
      marks.tick(dt, (id) => { const m = actors[id] && actors[id].mesh; if (!m) return null; tmp.x = m.position.x; tmp.z = m.position.z; return tmp; }, ground);
      marks.freeKick(sim, c.F, c.toWorld, ground);
    },
    // De bal: de plek, het draaien (rollen), de bal aan de voet bij een dribbel, het spoor en de schaduw.
    drawBall(dt) {
      const fl = c.fld(); if (!fl) return;
      const b = sim.bal, ground = c.ground(), siteA = c.siteA();
      let fx0 = b.x, fy0 = b.y;
      const o = b.owner >= 0 ? sim.spelers[b.owner] : null;
      if (o && (b.z || 0) < 0.3 && (o.speed || 0) > 0.3 && sim.fase === 'spel') { const off = dribbleOffset(o.speed || 0, state.t); fx0 += Math.cos(o.face) * off; fy0 += Math.sin(o.face) * off; }
      const q = c.toWorld(fx0, fy0), r = fl.ball3d ? fl.ball3d.r : 0.17;
      fl.bal.position.set(q.x, ground + (b.z || 0) + r, q.y);
      fl.schaduw.position.set(q.x, ground + 0.07, q.y);
      fl.schaduw.scale.setScalar(Math.max(0.4, Math.min(1, 1 - (b.z || 0) / 5)));
      if (fl.ball3d) { fl.ball3d.spin(fl.bal.position, dt); fl.ball3d.trailTick(fl.bal.position, Math.hypot(b.vx || 0, b.vy || 0, b.vz || 0), null); }
    },
    dispose() {
      for (const a of actors) { scene.remove(a.mesh); disposeObject(a.mesh); }
      for (const o of officials) { scene.remove(o.mesh); disposeObject(o.mesh); }
      scene.remove(fxMesh.mesh); fxMesh.dispose(); marks.dispose(); hud.dispose();
    },
  };
  return api;
}
export { PROTAGONIST_NAMES };
