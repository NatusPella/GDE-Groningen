// Pure test van de uitzendcamera van de voetbalwedstrijd (29-11): scripts/footballcam_test.mjs
// Framing (de bal en de kern van de spelers altijd in beeld), soepelheid (versnelling en ruk begrensd), zoombereik, camera wisselen, herhaling (opname, volgorde, slow-motion),
// de stadiondoos (geen tribune of dak in), de stick die met de camera meedraait en de voorkeuren. Geen THREE, geen DOM, geen Electron.
import assert from 'node:assert/strict';
import { PITCH, zetFormaat, richtingVan } from '../game/js/voetbalrules.js';
import { makeMatch, tikWedstrijd, setupResume } from '../game/js/voetbalmatch.js';
import { makeRegie, regieTik, cameraVoor, makeOpname, opnameTik, opnameClip, SHOTS } from '../game/js/voetbalregie.js';
import { leesTvVoorkeur } from '../game/js/voetbalpresentatie.js';
import * as C from '../game/js/footballcam.js';

let n = 0;
const t = (naam, f) => { try { f(); n++; } catch (e) { console.error('FAIL', naam); throw e; } };
const DT = 1 / 30;
const tot = (m, fase, max = 120) => { for (let i = 0; i < Math.ceil(max / DT) && m.fase !== fase; i++) tikWedstrijd(m, DT, null); };
const nieuw = (formaat, seed) => { const m = makeMatch([], { duur: 'kort', seed, aiBeide: true, formaat }); tot(m, 'spel', 30); return m; };
const ASPECTEN = [16 / 9, 4 / 3, 21 / 9];

t('keuzes: schoon, wisselen door de vier camera\'s, oude voorkeuren blijven werken', () => {
  assert.deepEqual(C.VIEWS.map(C.cleanView), C.VIEWS); assert.equal(C.cleanView('onzin'), 'tv'); assert.equal(C.cleanCuts('onzin'), 'dodebal');
  let v = 'tv'; const gezien = [];
  for (let i = 0; i < 4; i++) { gezien.push(v); v = C.nextView(v); }
  assert.deepEqual(gezien, ['tv', 'wide', 'pro', 'high']); assert.equal(v, 'tv', 'rond');
  for (const v2 of C.VIEWS) assert.ok(C.VIEW_NAMES[v2] && C.VIEW_SHOT[v2]);
  for (const c of C.CUTS) assert.ok(C.CUT_NAMES[c]);
  assert.equal(C.viewVanModus('speler'), 'pro'); assert.equal(C.cutsVanModus('tv'), 'uitzending'); assert.equal(C.cutsVanModus('speler'), 'uit');
  // opgeslagen voorkeur: geen voorkeur is de tv-camera; een oude eigen keuze blijft; de oude standaard 'auto' wordt de nieuwe
  assert.equal(leesTvVoorkeur(null).view, 'tv'); assert.equal(leesTvVoorkeur(JSON.stringify({ tv: { camera: 'auto' } })).view, 'tv');
  assert.equal(leesTvVoorkeur(JSON.stringify({ tv: { camera: 'hoog' } })).view, 'high'); assert.equal(leesTvVoorkeur(JSON.stringify({ tv: { camera: 'hoog', view: 'pro' } })).view, 'pro');
  assert.equal(leesTvVoorkeur('{kapot').view, 'tv'); assert.equal(leesTvVoorkeur(JSON.stringify({ tv: { view: 'xx' } })).view, 'tv');
});

t('regie: de gekozen camera bepaalt het shot in het spel, de wisselingen alleen de dode ballen', () => {
  const m = nieuw('groot', 41);
  const shot = (o, sim = m, evs = []) => regieTik(makeRegie(o), sim, evs, 0.05).shot;
  for (const v of C.VIEWS) assert.equal(shot({ view: v, cuts: 'uit' }), C.VIEW_SHOT[v]);
  m.fase = 'goal'; m.faseT = 3.2 - 0.5;
  assert.equal(shot({ view: 'tv', cuts: 'uit' }), 'tvvolg', 'uit: nooit een wissel'); assert.equal(shot({ view: 'tv', cuts: 'dodebal' }), 'doel');
  m.faseT = 3.2 - 2; assert.equal(shot({ view: 'pro', cuts: 'uitzending' }), 'viering');
  m.fase = 'spel';
  setupResume(m, 'aftrap', 0, 0, 0); assert.equal(shot({ view: 'tv', cuts: 'dodebal' }), 'aftrap'); assert.equal(shot({ view: 'tv', cuts: 'uit' }), 'tvvolg');
  setupResume(m, 'vrij', 0, 10, 36); assert.equal(shot({ view: 'tv', cuts: 'dodebal' }), 'vrij');
  setupResume(m, 'vrij', 0, 10, 3); assert.equal(shot({ view: 'tv', cuts: 'dodebal' }), 'tvvolg', 'een vrije trap op het middenveld blijft op de gewone camera');
  setupResume(m, 'strafschop', 0, 0, 0); assert.equal(shot({ view: 'tv', cuts: 'dodebal' }), 'strafschop');
  setupResume(m, 'hoek', 0, 20, 40); assert.equal(shot({ view: 'tv', cuts: 'dodebal' }), 'hoek');
  for (const s of ['tvvolg', 'tvtegen', 'aftrap', 'vrij', 'strafschop']) assert.ok(SHOTS.includes(s), s);
});

// ---- framing, zoom en de doos over een hele wedstrijd
function loop(formaat, seed, sec, f) {
  const m = nieuw(formaat, seed);
  const me = 4;
  for (let i = 0; i < sec / DT; i++) { tikWedstrijd(m, DT, null); f(m, me, i); }
}
t('framing: de bal en de eigen speler altijd in beeld, de nabije spelers ook; elke beeldverhouding en elk formaat', () => {
  let maxVoorbij = 0, getest = 0;
  for (const formaat of ['klein', 'groot']) for (const aspect of ASPECTEN) {
    loop(formaat, 51, 40, (m, me, i) => {
      if (m.fase !== 'spel' || i % 3) return;
      const pose = C.tvPose(m, { eigenId: me, aspect });
      const pts = C.framePoints(m, me);
      for (const p of pts) {
        const q = C.project(pose, aspect, p);
        const marge = p.kind === 'speler' && p.w < 1 ? 1.0 : 0.97;
        maxVoorbij = Math.max(maxVoorbij, Math.max(Math.abs(q.x), Math.abs(q.y)));
        assert.ok(Math.abs(q.x) <= marge && Math.abs(q.y) <= marge, `${formaat} ${aspect.toFixed(2)} ${p.kind} buiten beeld: ${q.x.toFixed(2)}, ${q.y.toFixed(2)}`);
        getest++;
      }
      // alles wat echt dicht bij de bal staat staat in beeld
      for (const s of m.spelers) if (Math.hypot(s.x - m.bal.x, s.y - m.bal.y) < C.TV.near * (formaat === 'groot' ? 1.55 : 1) && !s.rood) {
        const q = C.project(pose, aspect, { x: s.x, y: s.y, z: 1 });
        assert.ok(Math.abs(q.x) <= 1 && Math.abs(q.y) <= 1, `speler ${s.id} dicht bij de bal staat buiten beeld`);
      }
    });
  }
  assert.ok(getest > 500, 'genoeg punten getest: ' + getest);
});
t('framing: ook de ver uitgerekte standen (bal in de hoek, speler aan de overkant) houden de bal en jou in beeld', () => {
  const m = nieuw('groot', 52);
  for (const [bx, by, mx, my] of [[26, 44, -26, -44], [-26, 44, 26, 44], [0, 0, 0, 0], [27, -44, -27, 44], [0, 30, 0, -30]]) {
    m.bal.x = bx; m.bal.y = by; m.bal.vx = 0; m.bal.vy = 0;
    const me = m.spelers[4]; me.x = mx; me.y = my;
    for (const aspect of ASPECTEN.filter((a) => a >= 1.7)) {        // een smaller beeld (4:3) haalt de hoekdiagonaal van 106 m niet; de wedstrijd zelf wel (test hierboven)
      const pose = C.tvPose(m, { eigenId: 4, aspect });
      assert.ok(C.inFrame(pose, aspect, [{ x: bx, y: by, z: 0.2 }, { x: mx, y: my, z: 1 }], 0.99), `bal ${bx},${by} en ik ${mx},${my} (${aspect.toFixed(2)})`);
    }
  }
});
t('zoom: groter bij meer spreiding, binnen het bereik, en een voorsprong in de looprichting van de bal', () => {
  const m = nieuw('groot', 53), me = m.spelers[4];
  const dicht = (c) => { for (const s of m.spelers) { s.x = 20 * (s.id % 3 === 0 ? 1 : -1) + s.id; s.y = (s.id % 2 ? 1 : -1) * 38; } m.bal.x = c[0]; m.bal.y = c[1]; me.x = c[0] + 2; me.y = c[1]; m.bal.vx = 0; m.bal.vy = 0; };
  dicht([0, 0]);
  m.spelers.forEach((s, i) => { if (i < 8) { s.x = (i - 4) * 1.2; s.y = (i % 3) * 1.5; } });
  const pk = C.tvPose(m, { eigenId: 4 });
  m.spelers.forEach((s, i) => { if (i < 8) { s.x = (i - 4) * 4; s.y = (i - 4) * 4.5; } });
  const pg = C.tvPose(m, { eigenId: 4 });
  const afstand = (p) => Math.hypot(p.pos.x - p.at.x, p.pos.y - p.at.y, p.pos.z - p.at.z);
  assert.ok(afstand(pg) * Math.tan(pg.fov * Math.PI / 360) > afstand(pk) * Math.tan(pk.fov * Math.PI / 360) * 1.15, 'meer spreiding: een bredere beeldbreedte op het veld');
  for (const p of [pk, pg]) assert.ok(p.fov >= C.TV.fovStart - 1e-9 && p.fov <= C.TV.fovMax + 1e-9, 'zoombereik ' + p.fov);
  const hel = (p) => { const dz = p.pos.z - p.at.z, dh = Math.hypot(p.pos.x - p.at.x, p.pos.y - p.at.y); return Math.atan2(dz, dh) * 180 / Math.PI; };
  assert.ok(hel(pk) > 20 && hel(pk) < 36, 'hellend ca. 25 tot 35 graden: ' + hel(pk).toFixed(1));
  // een snelle bal naar het doel: de camera kijkt vooruit
  m.bal.x = 0; m.bal.y = 0; me.x = 2; me.y = 0;
  for (const s2 of m.spelers) if (s2 !== me) { s2.x = 26; s2.y = -43; }
  m.bal.vy = 0; const stil = C.tvPose(m, { eigenId: 4 }).at.y;
  m.bal.vy = 20; assert.ok(C.tvPose(m, { eigenId: 4 }).at.y > stil + 3, 'voorsprong in de looprichting');
  assert.ok(C.tvPose(m, { eigenId: 4 }).at.y - stil <= C.TV.leadMax * 1.55 + 1e-9, 'de voorsprong is begrensd');
  // de camera staat aan de zijlijn: de tegencamera aan de overkant
  assert.ok(pk.pos.x > 0 && C.tvPose(m, { eigenId: 4, side: -1 }).pos.x < 0);
});

t('soepelheid: kritisch gedempt zonder overshoot, begrensde versnelling en ruk over een hele helft', () => {
  // de veer zelf: stap van 0 naar 10, nooit voorbij het doel, monotoon
  let x = 0, v = 0, vorig = -1;
  for (let i = 0; i < 300; i++) { [x, v] = C.smoothDamp(x, 10, v, 0.5, 1 / 60); assert.ok(x <= 10 + 1e-9 && x >= vorig - 1e-9, 'overshoot of terugval'); vorig = x; }
  assert.ok(Math.abs(x - 10) < 1e-3, 'bereikt het doel');
  for (const [formaat, hz] of [['groot', 60], ['klein', 60], ['groot', 30]]) {
    const st = C.makeCamState(), box = null; void box;
    const dt = 1 / hz, vorige = [], maxA = { pos: 0, fov: 0 }, maxJ = { pos: 0 };
    let a2 = 0, snelheidMax = 0, k = 0, vp = null, ap = null;
    const m = nieuw(formaat, 61), lead = C.makeLead();
    let dood = 0;
    for (let i = 0; i < 90 / DT; i++) {
      tikWedstrijd(m, DT, null);
      dood = m.fase === 'spel' ? Math.max(0, dood - DT) : 3;      // na een aftrap (de bal staat ineens in het midden) trekt de camera over het veld: dat meten we niet mee
      const goal = C.tvPose(m, { eigenId: 4, vel: C.leadStep(lead, m.bal, DT) });
      for (let s = 0; s < Math.round(DT / dt); s++) {
        const p = C.stepCam(st, goal, dt, 'tvvolg', false);
        if (k++ === 0 || dood > 0) { vp = null; ap = null; vorige[0] = p; continue; }
        const pr = vorige[0], vel = { x: (p.pos.x - pr.pos.x) / dt, y: (p.pos.y - pr.pos.y) / dt, z: (p.pos.z - pr.pos.z) / dt };
        snelheidMax = Math.max(snelheidMax, Math.hypot(vel.x, vel.y, vel.z));
        if (vp) { const ac = { x: (vel.x - vp.x) / dt, y: (vel.y - vp.y) / dt, z: (vel.z - vp.z) / dt }; maxA.pos = Math.max(maxA.pos, Math.hypot(ac.x, ac.y, ac.z));
          if (ap) maxJ.pos = Math.max(maxJ.pos, Math.hypot(ac.x - ap.x, ac.y - ap.y, ac.z - ap.z) / dt); ap = ac; }
        vp = vel; vorige[0] = p; a2++;
      }
    }
    assert.ok(a2 > 1000);
    assert.ok(snelheidMax < 48, `${formaat}@${hz}: snelheid ${snelheidMax.toFixed(1)} m/s`);
    assert.ok(maxA.pos < 90, `${formaat}@${hz}: versnelling ${maxA.pos.toFixed(1)} m/s2`);
    assert.ok(maxJ.pos < 2500, `${formaat}@${hz}: ruk ${maxJ.pos.toFixed(0)} m/s3`);
  }
});
t('soepelheid: een snit zet de camera meteen, anders volgt hij zacht; de eerste stap is een snit', () => {
  const st = C.makeCamState(), a = { pos: { x: 30, y: 0, z: 12 }, at: { x: 0, y: 0, z: 0 }, fov: 45 }, b = { pos: { x: 30, y: 40, z: 12 }, at: { x: 0, y: 40, z: 0 }, fov: 55 };
  assert.deepEqual(C.stepCam(st, a, 1 / 60, 'tvvolg'), a);
  const z = C.stepCam(st, b, 1 / 60, 'tvvolg'); assert.ok(z.pos.y > 0 && z.pos.y < 2, 'zacht: ' + z.pos.y);
  assert.deepEqual(C.stepCam(st, b, 1 / 60, 'doel', true), b);
  // een lange tik (hapering) laat de camera niet doorschieten
  const st2 = C.makeCamState(); C.stepCam(st2, a, 1 / 60); const q = C.stepCam(st2, b, 2, 'tvvolg'); assert.ok(q.pos.y <= 40 + 1e-6 && q.fov <= 55 + 1e-6);
});

t('doos: elke camera van elk shot blijft binnen het stadion (boven de tribune, onder het dak, niet ver achter het doel)', () => {
  for (const formaat of ['klein', 'groot']) {
    const m = nieuw(formaat, 71), box = C.stadiumBox(m);
    for (const pos of [[0, 0], [27, 44], [-27, -44], [20, -44], [-5, 30]]) {
      m.bal.x = pos[0] * (formaat === 'groot' ? 1 : 0.45); m.bal.y = pos[1] * (formaat === 'groot' ? 1 : 0.45);
      for (const shot of SHOTS) {
        const raw = cameraVoor(shot, m, 4, 3, { speler: 3, aspect: 16 / 9 });
        for (const p of [raw, { ...raw, pos: { ...raw.pos, z: 80 } }, { ...raw, pos: { x: 90, y: -90, z: 0.1 } }]) {
          const b = C.boxPose(p, box);
          assert.ok(Math.abs(b.pos.x) <= box.xMax && Math.abs(b.pos.y) <= box.yMax, `${shot}: buiten de doos`);
          assert.ok(b.pos.z >= C.BOX.minZ && b.pos.z <= box.roofZ - C.BOX.roofMargin + 1e-9, `${shot}: hoogte ${b.pos.z}`);
          assert.ok(b.pos.z >= C.standHeight(b.pos.x, box.W) + (Math.abs(b.pos.x) > box.W + 3 ? C.BOX.clearance : 0) - 1e-9, `${shot}: in de tribune`);
          assert.ok(b.at.z >= 0 && Number.isFinite(b.fov));
        }
        for (const v of [raw.pos.x, raw.pos.y, raw.pos.z, raw.at.x, raw.at.y, raw.at.z, raw.fov]) assert.ok(Number.isFinite(v), shot);
      }
    }
    // de tv-camera zelf hoeft bijna nooit door de doos te worden verschoven (de tribune is hoog genoeg overbrugd)
    let verschoven = 0, totaal = 0;
    loop(formaat, 72, 30, (mm, me, i) => { if (i % 5) return; const p = C.tvPose(mm, { eigenId: me }); const b = C.boxPose(p, box); totaal++; if (Math.hypot(b.pos.x - p.pos.x, b.pos.y - p.pos.y, b.pos.z - p.pos.z) > 1e-6) verschoven++; });
    assert.equal(verschoven, 0, 'tvPose levert al een stand in de doos');
  }
  assert.equal(C.standHeight(0, 28), 0); assert.ok(C.standHeight(28 + 10, 28) > 3 && C.standHeight(28 + 40, 28) === C.BOX.standTop);
});

t('dode ballen: aftrap, vrije trap en strafschop kijken naar de juiste plek, voor beide helften van het veld', () => {
  const m = nieuw('groot', 81);
  const ap = C.kickoffPose(m); assert.ok(ap.pos.x > 28 && ap.fov > 50 && Math.abs(ap.at.x) < 1e-9 && Math.abs(ap.at.y) < 1e-9);
  for (const sy of [1, -1]) {
    m.bal.x = 6; m.bal.y = sy * 34;
    const vt = C.freeKickPose(m); assert.ok(Math.abs(vt.pos.y) < Math.abs(m.bal.y), 'achter de bal');
    assert.ok(Math.sign(vt.at.y - vt.pos.y) === sy, 'kijkt naar het doel'); assert.ok(vt.pos.z < 6);
    m.bal.x = 0; m.bal.y = sy * 38;
    const st = C.penaltyPose(m); assert.ok(Math.sign(st.at.y - st.pos.y) === sy && st.at.y * sy > 44 && st.fov < 50);
    // het keepersvlak en de nemer zijn in beeld
    assert.ok(C.inFrame(st, 16 / 9, [{ x: 0, y: sy * 44.7, z: 1.1 }, { x: 0, y: sy * 38, z: 0.2 }], 0.98));
  }
});

t('herhaling: de opname is begrensd, de hoeken wisselen (andere kant, achter het doel, jubel) en de slow-motion is zacht', () => {
  const m = nieuw('klein', 91), op = makeOpname();
  for (let i = 0; i < 30 * 25; i++) { tikWedstrijd(m, DT, null); opnameTik(op, m, DT); }
  assert.ok(op.frames.length <= 12 * 15 + 2, 'ringbuffer begrensd: ' + op.frames.length);
  const clip = opnameClip(op, op.t - 6.2, op.t); assert.ok(clip && clip.duur > 5.5);
  assert.deepEqual([0.0, 0.3, 0.6, 0.9, 1].map(C.replaySegment), ['tvtegen', 'tvtegen', 'doel', 'viering', 'viering']);
  // volgorde: eerst de overkant, dan het doel, dan de jubel
  let vorig = -1; const volg = ['tvtegen', 'doel', 'viering'];
  for (let f = 0; f <= 1; f += 0.01) { const i = volg.indexOf(C.replaySegment(f)); assert.ok(i >= vorig); vorig = i; }
  let minR = 9, maxR = 0, maxStap = 0, vr = C.replayRate(0);
  for (let f = 0; f <= 1.0001; f += 0.005) { const r = C.replayRate(f); minR = Math.min(minR, r); maxR = Math.max(maxR, r); maxStap = Math.max(maxStap, Math.abs(r - vr)); vr = r; }
  assert.ok(minR >= 0.4 && minR < 0.5 && maxR <= 0.9, `slow-motion ${minR}..${maxR}`);
  assert.ok(maxStap < 0.02, 'de snelheid springt niet: ' + maxStap);
  const wand = C.replayWallTime(clip.duur); assert.ok(wand > clip.duur * 1.2 && wand < clip.duur * 2.5, `herhaling duurt ${wand.toFixed(1)} s voor ${clip.duur.toFixed(1)} s opname`);
  // de overkant is echt de andere kant, en de jubelcamera staat op de maker
  const tegen = cameraVoor('tvtegen', m, -1, 0, { aspect: 16 / 9 }), voor = cameraVoor('tvvolg', m, -1, 0, { aspect: 16 / 9 });
  assert.ok(tegen.pos.x < 0 && voor.pos.x > 0);
  const maker = m.spelers[7], vier = cameraVoor('viering', m, -1, 0, { speler: 7, sinds: 0 }), later = cameraVoor('viering', m, -1, 0, { speler: 7, sinds: 3 });
  assert.ok(Math.hypot(vier.at.x - maker.x, vier.at.y - maker.y) < 1e-9);
  assert.ok(later.fov < vier.fov && Math.hypot(later.pos.x - maker.x, later.pos.y - maker.y) < Math.hypot(vier.pos.x - maker.x, vier.pos.y - maker.y), 'de doelpuntcamera zoomt in');
});

t('derby: wie in team 1 speelt ziet de tv- en pro-camera van de andere kant', () => {
  const m = nieuw('groot', 95); m.bal.x = 5; m.bal.y = 20;
  for (const shot of ['tvvolg', 'speler']) {
    const a = cameraVoor(shot, m, 4, 3, { team1: true }), b = cameraVoor(shot, m, 4, 3, {});
    assert.ok(Math.sign(a.pos.x) !== Math.sign(b.pos.x) || Math.sign(a.at.y - a.pos.y) !== Math.sign(b.at.y - b.pos.y), shot + ' gespiegeld');
  }
});

// ---- de stick draait mee
t('stick: bij de oude kijkrichting (+y, team 0 en 1) is de besturing ongewijzigd; bij de tv-camera is omhoog van de camera af', () => {
  const dichtBij = (a, b) => Math.abs(a.mx - b.mx) < 1e-9 && Math.abs(a.my - b.my) < 1e-9;
  for (const [mx, my] of [[0, -1], [1, 0], [-0.6, 0.3], [0.3, 0.9]]) {
    assert.ok(dichtBij(C.stickToField({ x: 0, y: 1 }, mx, my, 0), { mx, my }));
    assert.ok(dichtBij(C.stickToField({ x: 0, y: -1 }, mx, my, 1), { mx, my }), 'team 1 kijkt naar -y: identiteit na de eigen omkering');
  }
  const zij = C.stickToField({ x: -1, y: 0 }, 0, -1, 0);       // de camera op +x kijkt naar -x: omhoog is naar -x
  assert.ok(Math.abs(zij.mx - -1) < 1e-9 && Math.abs(zij.my) < 1e-9);
  const rechts = C.stickToField({ x: -1, y: 0 }, 1, 0, 0);     // rechts op het scherm is naar +y
  assert.ok(Math.abs(rechts.mx) < 1e-9 && Math.abs(rechts.my - -1) < 1e-9);
  for (let a = 0; a < 6.3; a += 0.4) for (const team of [0, 1]) { const s = C.stickToField({ x: Math.sin(a), y: Math.cos(a) }, 0.6, -0.5, team); assert.ok(Math.abs(Math.hypot(s.mx, s.my) - Math.hypot(0.6, 0.5)) < 1e-9); }
  assert.deepEqual(C.stickToField({ x: 0, y: 1 }, NaN, undefined, 0), { mx: 0, my: 0 });
  assert.deepEqual(C.forwardOf({ pos: { x: 30, y: 5, z: 9 }, at: { x: 0, y: 5, z: 0 } }), { x: -1, y: 0 });
});
t('stick: in de sim loopt een speler met omhoog van de camera af, voor beide teams en elke kijkrichting', () => {
  for (const team of [0, 1]) for (const fwd of [{ x: 0, y: 1 }, { x: -1, y: 0 }, { x: 0, y: -1 }, { x: 1, y: 0 }, { x: Math.SQRT1_2, y: Math.SQRT1_2 }]) {
    zetFormaat('groot');
    const d = makeMatch([{ slot: 0, naam: 'Jij', team }], { duur: 'kort', seed: 9, formaat: 'groot' }); tot(d, 'spel', 30);
    const st = C.stickToField(fwd, 0, -1, team), inv = () => ({ mx: st.mx, my: st.my, buttons: 0 });
    for (let i = 0; i < 10; i++) tikWedstrijd(d, DT, inv);          // eerst de draai en het optrekken
    let dx = 0, dy = 0;
    for (let i = 0; i < 12; i++) {                                  // de bestuurde speler wisselt vanzelf naar wie het dichtst bij de bal staat: volg steeds degene van deze tik
      const q = d.spelers[d.mensen[0].ctl], x0 = q.x, y0 = q.y;
      tikWedstrijd(d, DT, inv); dx += q.x - x0; dy += q.y - y0;
    }
    const l = Math.hypot(dx, dy) || 1;
    assert.ok(l > 0.8, 'loopt'); assert.ok((dx * fwd.x + dy * fwd.y) / l > 0.9, `team ${team} fwd ${fwd.x.toFixed(1)},${fwd.y.toFixed(1)}: richting ${(dx / l).toFixed(2)},${(dy / l).toFixed(2)}`);
  }
  void richtingVan; void PITCH;
});

console.log(`footballcam_test ok (${n} groepen)`);
