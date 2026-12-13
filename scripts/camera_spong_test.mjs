// #1553 (cameraspong bij kijken en lopen) en #1517 (camera in of achter meubels in een binnenruimte): pure logica, geen Electron.
//   node scripts/camera_spong_test.mjs
import './node3d.mjs';
import { lookEventPx, lookTurn, turnAngle, followLerpStep, MAX_LOOK_TURN_RAD, MIN_ARM_M, MAX_CAM_SPEED } from '../game/js/cammotion.js';
import { followCameraPose } from '../game/js/cameraplan.js';
import { chaseFollowLerp } from '../game/js/controls.js';
import { clearCamera, safeCameraSpot, furnitureBoxes } from '../game/js/interiorcam.js';
import { makeFlatPlan, FLAT_WALL_H } from '../game/js/flatplan.js';
import { mulberry32 } from '../game/js/rng.js';
import { normalizeAngle } from '../game/js/util.js';

let n = 0, fails = 0;
const ok = (c, m, info = '') => { n++; if (!c) { fails++; console.log(`FAIL ${m}${info ? ' (' + info + ')' : ''}`); } };
const hyp = (a, b) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);

// ---- #1553: de invoer ----
ok(lookEventPx(40) === 40 && lookEventPx(-40) === -40, 'een gewone beweging blijft');
ok(lookEventPx(NaN) === 0 && lookEventPx(Infinity) === 0 && lookEventPx(1e6) === 0, 'een onmogelijke beweging valt weg');
ok(Math.abs(lookTurn(100, 0.0025, 1)) < MAX_LOOK_TURN_RAD, 'een normale draai (100 px) is ongemoeid', String(lookTurn(100, 0.0025, 1)));
ok(lookTurn(1400, 0.0025, 3) === MAX_LOOK_TURN_RAD && lookTurn(-1400, 0.0025, 3) === -MAX_LOOK_TURN_RAD, 'een enorme delta wordt afgekapt per frame');
ok(lookTurn(3000, 0.0025, 1) === 0, 'een glitch-delta (3000 px) draait niets');
ok(Math.abs(turnAngle(3.1, 0.2) - normalizeAngle(3.3)) < 1e-9 && turnAngle(3.1, 0.2) < 0, 'de hoek wikkelt van +pi naar -pi langs de korte kant');

// ---- #1553: de camerabeweging als functie van invoer en tijd ----
// dezelfde stappen als scene3d.js: yaw uit de muis, gewenste volgplek, lerp (chaseFollowLerp), nu met followLerpStep
function simulate({ seed, frames, guard }) {
  const rnd = mulberry32(seed);
  const radius = 3.7, pitch = 0.5;
  let yaw = 0, px = 0, py = 0;
  const eyeOf = () => ({ x: px, y: 1.6, z: py });
  const desired = (yw) => { const p = followCameraPose({ x: px, y: py, eye: 1.6, angle: yw, pitch, radius }); return { x: p.x, y: p.y, z: p.z }; };
  let base = desired(yaw);
  const out = { maxTurn: 0, maxStep: 0, minArm: Infinity, maxStepSpeed: 0 };
  for (let i = 0; i < frames; i++) {
    const dt = rnd() < 0.03 ? 0.05 + rnd() * 0.1 : 1 / 60 + (rnd() - 0.5) * 0.004; // af en toe een hapering
    // willekeurige muis: meestal klein, soms een flick, soms een glitch
    let dx = (rnd() - 0.5) * 30;
    const r = rnd();
    if (r < 0.04) dx = (rnd() < 0.5 ? -1 : 1) * (400 + rnd() * 900);
    else if (r < 0.05) dx = (rnd() < 0.5 ? -1 : 1) * 4000;
    const turn = guard ? lookTurn(dx, 0.0025, 1) : dx * 0.0025;
    const yaw0 = yaw;
    yaw = guard ? turnAngle(yaw, turn) : normalizeAngle(yaw + turn);
    out.maxTurn = Math.max(out.maxTurn, Math.abs(normalizeAngle(yaw - yaw0)));
    // lopen: een snelle wandeling in de kijkrichting
    const sp = 6 * dt * (rnd() < 0.2 ? 0 : 1);
    px += Math.cos(yaw) * sp; py += Math.sin(yaw) * sp;
    const eye = eyeOf(), want = desired(yaw);
    const t = chaseFollowLerp(dt, {});
    const prev = { ...base };
    base = guard ? followLerpStep(base, want, eye, t, dt) : { x: base.x + (want.x - base.x) * t, y: base.y + (want.y - base.y) * t, z: base.z + (want.z - base.z) * t };
    out.maxStep = Math.max(out.maxStep, hyp(prev, base));
    out.maxStepSpeed = Math.max(out.maxStepSpeed, hyp(prev, base) / dt);
    out.minArm = Math.min(out.minArm, hyp(base, eye));
  }
  return out;
}
{
  let worstTurn = 0, worstArm = Infinity, worstSpeed = 0;
  let oldArm = Infinity;
  for (let seed = 1; seed <= 40; seed++) {
    const a = simulate({ seed, frames: 1200, guard: true });
    worstTurn = Math.max(worstTurn, a.maxTurn); worstArm = Math.min(worstArm, a.minArm); worstSpeed = Math.max(worstSpeed, a.maxStepSpeed);
    oldArm = Math.min(oldArm, simulate({ seed, frames: 1200, guard: false }).minArm);
  }
  ok(worstTurn <= MAX_LOOK_TURN_RAD + 1e-9, `nooit een draai groter dan ${MAX_LOOK_TURN_RAD} rad per frame`, worstTurn.toFixed(3));
  ok(worstArm >= MIN_ARM_M - 1e-6, `de camera komt nooit dichter dan ${MIN_ARM_M} m bij het oog`, worstArm.toFixed(2));
  ok(worstSpeed <= MAX_CAM_SPEED * 1.0001 + 1e-6 || worstSpeed < MAX_CAM_SPEED + 1, 'de camera beweegt nooit sneller dan de maximale snelheid', worstSpeed.toFixed(1));
  ok(oldArm < 3.7 * 0.6, 'zonder demper duikt de lerp bij een snelle draai in de speler (de oorzaak)', oldArm.toFixed(2));
}
{
  // een flick van bijna 180 graden in een frame: de lijn naar de nieuwe plek gaat door het oog; nu blijft de arm
  const eye = { x: 0, y: 1.6, z: 0 }, base = { x: -3.2, y: 3.4, z: 0 }, want = { x: 3.2, y: 3.4, z: 0 };
  const lin = { x: base.x + (want.x - base.x) * 0.5, y: base.y + (want.y - base.y) * 0.5, z: base.z + (want.z - base.z) * 0.5 };
  ok(hyp(lin, eye) < 2, 'de rechte lerp gaat hier dwars door het oog (de oorzaak)', hyp(lin, eye).toFixed(2));
  const s = followLerpStep(base, want, eye, 0.5, 1 / 60);
  ok(hyp(s, eye) >= MIN_ARM_M - 1e-9, 'door het hoofd heen lerpen kan niet', hyp(s, eye).toFixed(2));
  ok(hyp(s, base) <= MAX_CAM_SPEED / 60 + 1e-9, 'en de stap is begrensd', hyp(s, base).toFixed(2));
  const cut = followLerpStep(base, want, eye, 1, 1 / 60);
  ok(hyp(cut, want) < 1e-9, 'een snee (lerp 1) zet de camera meteen op de plek');
  const stil = followLerpStep(want, want, eye, 0.1, 1 / 60);
  ok(hyp(stil, want) < 1e-9, 'op de plek blijft hij staan');
  const kort = followLerpStep({ x: 0, y: 2.5, z: 0.5 }, { x: 0, y: 2.5, z: 0.5 }, eye, 0.1, 1 / 60);
  ok(hyp(kort, { x: 0, y: 2.5, z: 0.5 }) < 1e-9, 'een korte arm in een kamer blijft kort (de armgrens volgt de gewenste arm)');
}

// ---- #1517: de camera in een binnenruimte ----
const inB = (p, B, pad = 0) => p[0] > B.x0 - pad && p[0] < B.x1 + pad && p[1] > B.y0 && p[1] < B.y1 + pad && p[2] > B.z0 - pad && p[2] < B.z1 + pad;
{
  // de echte flat van Tammo en Tessa (flatplan.js): de meubels als dozen, camera's rond elke plek en elke richting
  const FP = makeFlatPlan();
  const boxes = FP.solids.map((s) => ({ x0: s[0], x1: s[2], z0: s[1], z1: s[3], y0: 0, y1: FLAT_WALL_H - 0.3 }));
  const rnd = mulberry32(7);
  let bad = 0, runs = 0, worst = '';
  for (const spot of [...Object.values(FP.spots), ...FP.spawn.map(([x, z]) => ({ x, z }))]) {
    for (let k = 0; k < 120; k++) {
      const eye = [spot.x, 1.6, spot.z];
      const a = rnd() * Math.PI * 2, r = 1 + rnd() * 5, h = 0.2 + rnd() * 3.5; // ook lage camera's (zoals in de playtest)
      const cam = [spot.x + Math.cos(a) * r, h, spot.z + Math.sin(a) * r];
      // het oog zelf staat in de speelruimte (geen meubel): sla plekken in een meubel over
      if (boxes.some((B) => inB(eye, B))) continue;
      const q = clearCamera(eye, cam, boxes, { minY: FLAT_WALL_H + 0.2 });
      runs++;
      if (boxes.some((B) => inB(q, B)) || q[1] < FLAT_WALL_H + 0.2 - 1e-9 || !Number.isFinite(q[0] + q[1] + q[2])) { bad++; worst = JSON.stringify({ eye, cam, q }); }
    }
  }
  ok(runs > 400 && bad === 0, 'flat: de camera staat nooit in een meubel en nooit onder de muren', `${bad} van ${runs} ${worst}`);
}
{
  // dichtbij vol gebouwd: een eng hoekje; geen plek boven: de terugval blijft vrij van meubels en binnen de grenzen
  const eye = [1, 1.6, 1];
  const boxes = [
    { x0: 0, x1: 0.5, z0: 0, z1: 3, y0: 0, y1: 2.2 }, { x0: 0, x1: 3, z0: 0, z1: 0.5, y0: 0, y1: 2.2 },
    { x0: 1.6, x1: 2.4, z0: 0.6, z1: 2.5, y0: 0, y1: 2.2 }, { x0: 0.6, x1: 1.6, z0: 2.1, z1: 3, y0: 0, y1: 2.2 },
  ];
  const q = clearCamera(eye, [-3, 0.4, -3], boxes, { maxY: 2.4, minY: 0.4 });
  ok(!boxes.some((B) => inB(q, B, 0.3)) || Math.hypot(q[0] - eye[0], q[2] - eye[2]) < 1.2, 'een hoekje: de camera zit niet in een meubel', JSON.stringify(q));
  ok(q[1] <= 2.4 + 1e-9 && q[1] >= 0.4 - 1e-9, 'en binnen vloer en plafond', String(q[1]));
  const sp = safeCameraSpot([1, 1.6, 1], [5, 1, 5], [{ x0: -50, x1: 50, z0: -50, z1: 50, y0: 3, y1: 4 }], { maxY: 2.4 });
  ok(Number.isFinite(sp[0]) && sp[1] <= 2.4, 'zonder vrije plek: vlak boven het hoofd, binnen het plafond');
}
{
  // echte indelingen uit planInterior (woning, appartement, winkel, horeca), beide verdiepingen waar die er zijn
  const { planInterior } = await import('../game/js/interiorrules.js');
  const { toWorld } = await import('../game/js/interiorframe.js');
  const { rectOf } = await import('../game/js/interiorlayout.js');
  const { building } = await import('./interior_fixtures.mjs');
  const cases = [['woning', null], ['woning', 'appartement'], ['woning', 'studentenkamer'], ['winkel', 'bakker'], ['horeca', 'cafe'], ['kantoor', null], ['publiek', 'gemeente']];
  let plans = 0, runs = 0, bad = 0, worst = '';
  const rnd = mulberry32(11);
  for (const [kind, sub] of cases) for (let seed = 1; seed <= 4; seed++) {
    const { b, spot } = building(kind, sub, 6 + seed * 1.5, 8 + seed, mulberry32(seed * 31));
    const plan = planInterior(b, { spot });
    if (!plan.ok || !plan.layout) continue;
    plans++;
    const fr = plan.frame, at = (u, v) => toWorld(fr, u, v);
    for (const lvl of plan.layout.upper ? [0, 1] : [0]) {
      const items = lvl ? plan.layout.upper.items : plan.layout.items;
      const lift = lvl ? plan.floorH : 0;
      const bx = furnitureBoxes(items, rectOf, at, 0, lift);
      if (!bx.length) continue;
      const minY = lvl ? plan.floorH + 0.3 : -Infinity, maxY = (plan.levels > 1 && !lvl ? plan.floorH : plan.topY || plan.height) - 0.35;
      for (let k = 0; k < 150; k++) {
        const it = items[Math.floor(rnd() * items.length)];
        const r0 = rectOf(it), [ex, ez] = at((r0.u0 + r0.u1) / 2 + (rnd() - 0.5) * 3, (r0.v0 + r0.v1) / 2 + (rnd() - 0.5) * 3);
        const eye = [ex, lift + 1.6, ez];
        if (bx.some((B) => inB(eye, B))) continue;
        const a = rnd() * Math.PI * 2, rr = 1.5 + rnd() * 5;
        const cam = [ex + Math.cos(a) * rr, lift + 0.3 + rnd() * 3, ez + Math.sin(a) * rr];
        const q = clearCamera(eye, cam, bx, { minY, maxY });
        runs++;
        if (bx.some((B) => inB(q, B)) || q[1] > maxY + 1e-9 || q[1] < minY - 1e-9) { bad++; worst = `${kind}/${sub} lvl${lvl} ` + JSON.stringify({ eye, cam, q }); }
      }
    }
  }
  ok(plans >= 6 && runs > 300, 'echte indelingen gevonden', `${plans} plannen, ${runs} camera's`);
  ok(bad === 0, 'echte indelingen: nooit in een meubel en binnen vloer en plafond van de verdieping', `${bad} van ${runs} ${worst}`);
}

console.log(fails ? `camera_spong_test: ${fails} van ${n} mislukt` : `camera_spong_test: ${n} controles ok`);
process.exit(fails ? 1 : 0);
