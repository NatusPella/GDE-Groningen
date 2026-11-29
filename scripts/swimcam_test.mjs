// De volgcam van een zwemmer (game/js/swimcam.js): rekent de camera-pijplijn van scene3d.js na op een waterstrook met kades
// (ook zonder wereldgegevens) en toetst: camera boven het water, geen jitter bij golven, geen camera in een kade of onder een brug,
// geen camera onder het terrein in ondiep water, de speler in beeld, en een vloeiende wissel bij in- en uitstappen.
//   node scripts/swimcam_test.mjs
import { followCameraPose, DEFAULT_PITCH } from '../game/js/cameraplan.js';
import { chaseFollowLerp } from '../game/js/controls.js';

import { swimDepth, makeSwimCam, stepSwimCam, swimPitchFloor, swimCamMinY, swimLookDrop, SWIM_CAM } from '../game/js/swimcam.js';

let n = 0, bad = 0;
const ok = (c, name, extra) => { n++; if (!c) { bad++; console.log('FAIL', name, extra === undefined ? '' : JSON.stringify(extra)); } };
const dt = 1 / 60, RADIUS = 9, FOV = 64;
const STREET = 0;

// Een waterstrook langs de y-as van de kaart: breedte `width`, waterspiegel `surface`, kades (maaiveld STREET) aan beide kanten.
export const strip = (width, surface = -2.3) => ({
  surface, width,
  clearance: (x) => (Math.abs(x) <= width / 2 ? width / 2 - Math.abs(x) : -1),
  inWater: (x) => Math.abs(x) <= width / 2,
});

// De pijplijn van scene3d.js voor één camerastand. swim=false: de oude werkwijze (baseH = max(0, z), ondergrens 0,6).
export function makeSim(map, { swim = true } = {}) {
  const cam = makeSwimCam();
  const st = { x: 0, z: 0, y: 0, baseInit: false };
  const out = [];
  return {
    cam, st, out,
    step(p, dt, opts = {}) { // p: { x, y (kaart), angle, z (speler), mode }
      const mode = swim ? p.mode : 'walk';
      const walkBase = Math.max(0, p.z || 0);
      stepSwimCam(cam, { mode, surface: map.surface, feet: p.z, walkBase }, dt);
      const baseH = cam.h, w = cam.w;
      const eyeY = baseH + 1.3;
      const pose = followCameraPose({ x: p.x, y: p.y, eye: eyeY, angle: p.angle, pitch: swimPitchFloor(opts.pitch ?? DEFAULT_PITCH, w), radius: RADIUS });
      const floor = (x) => (w > 0.001 ? swimCamMinY({ surface: cam.s, ground: Math.max(STREET, cam.s), clearance: map.clearance(x), w, oldFloor: 0.6 }) : 0.6);
      let dy = Math.max(pose.y, floor(pose.x));
      if (opts.ceil != null) dy = Math.min(dy, opts.ceil - 0.45);
      if (!st.baseInit) { st.x = pose.x; st.y = dy; st.z = pose.z; st.baseInit = true; }
      else { const k = chaseFollowLerp(dt, {}); st.x += (pose.x - st.x) * k; st.y += (dy - st.y) * k; st.z += (pose.z - st.z) * k; }
      st.y = Math.max(st.y, floor(st.x)); // de getekende stand (net als scene3d.js)
      if (opts.ceil != null) st.y = Math.min(st.y, opts.ceil - 0.45);
      const lookY = baseH + 1.3 - swimLookDrop(w);
      const r = { x: st.x, y: st.y, z: st.z, lookY, w, baseH };
      out.push(r);
      return r;
    },
  };
}

// Hoek (graden) tussen de kijkrichting en de zwemmer, in het verticale vlak.
function offAxisDeg(r, p, headY) {
  const lx = p.x - r.x, lz = p.y - r.z, hd = Math.hypot(lx, lz) || 1e-6;
  return Math.abs(Math.atan2(headY - r.y, hd) - Math.atan2(r.lookY - r.y, hd)) * 180 / Math.PI;
}

// ---- 1. kijkrichtingen x snelheden x kijkhoeken x golven: boven water, geen jitter, speler in beeld
{
  const map = strip(10);
  const dirs = [0, Math.PI / 2, Math.PI, -Math.PI / 2, 0.7];
  const pitches = [-0.28, 0.06, DEFAULT_PITCH, 0.9]; // -16 graden (muislook omlaag) tot 52
  let worstJitter = 0, minAbove = 1e9, worstOff = 0, worstOffOld = 0;
  for (const angle of dirs) for (const speed of [0, 2.2, 3.6]) for (const pitch of pitches) {
    const sim = makeSim(map), old = makeSim(map, { swim: false });
    let x = 0, y = 0, prev = null;
    for (let i = 0; i < 600; i++) {
      const t = i * dt;
      x += Math.cos(angle) * speed * dt * 0.3; y += Math.sin(angle) * speed * dt;
      x = Math.max(-3.5, Math.min(3.5, x));
      const z = swimDepth(speed > 0.3 ? -0.85 : -0.25, t, 0, 0) + Math.sin(t * 7) * 0.03; // het zwempeil schommelt
      const p = { x, y, angle, z, mode: 'swim' };
      const r = sim.step(p, dt, { pitch }), ro = old.step(p, dt, { pitch });
      minAbove = Math.min(minAbove, r.y - map.surface);
      if (i > 90) {
        const headY = map.surface + 0.1;
        worstOff = Math.max(worstOff, offAxisDeg(r, p, headY));
        worstOffOld = Math.max(worstOffOld, offAxisDeg(ro, p, headY));
        if (prev) worstJitter = Math.max(worstJitter, Math.abs(r.y - prev.y));
      }
      prev = r;
    }
  }
  ok(minAbove >= SWIM_CAM.minAbove - 1e-6, 'camera blijft boven het water (min boven peil)', minAbove);
  ok(worstJitter < 0.12, 'hoogtevariatie frame-tot-frame onder de drempel bij schommelend zwempeil', worstJitter);
  ok(worstOff < FOV / 2 * 0.75, 'de zwemmer blijft in beeld (hoek buiten de as)', worstOff);
  ok(worstOffOld > worstOff + 5, 'de oude opzet had de zwemmer veel verder buiten het midden (voor/na)', { oud: worstOffOld, nieuw: worstOff });
  console.log(`  buiten de as: oud ${worstOffOld.toFixed(1)} graden, nieuw ${worstOff.toFixed(1)}; jitter max ${worstJitter.toFixed(4)} m; laagste camera ${minAbove.toFixed(2)} m boven water`);
}

// ---- 2. geen camera in een kade: zwemmer langs de wand, de camera erachter ligt boven land en dus boven het maaiveld
{
  for (const width of [4, 8, 14, 30]) for (const angle of [0, Math.PI / 2, Math.PI, 2.2]) for (const off of [0.5, 1.2, 2.5]) {
    const map = strip(width), sim = makeSim(map);
    let bust = null;
    for (let i = 0; i < 300; i++) {
      const p = { x: width / 2 - off, y: i * 0.03, angle, z: swimDepth(-0.85, i * dt, 0, 0), mode: 'swim' };
      const r = sim.step(p, dt);
      if (i > 60 && !map.inWater(r.x) && r.y < STREET + 0.55) bust = { width, angle, off, x: r.x, y: r.y };
      if (i > 60 && map.inWater(r.x) && r.y < map.surface + 0.5) bust = { width, angle, off, x: r.x, y: r.y };
    }
    ok(!bust, 'camera boven land staat boven het maaiveld, boven water boven het water', bust);
  }
  const pitchLow = swimPitchFloor(-0.28, 1);
  ok(pitchLow >= SWIM_CAM.pitchMinDeg * Math.PI / 180 - 1e-9, 'de kijkhoek van een zwemmer is naar onderen begrensd', pitchLow);
  ok(swimPitchFloor(-0.28, 0) === -0.28, 'te voet blijft de kijkhoek ongewijzigd');
}

// ---- 3. onder een brug: de camera blijft onder het dek en toch boven het water
{
  const map = strip(10), sim = makeSim(map);
  let bad1 = null;
  for (let i = 0; i < 300; i++) {
    const p = { x: 0, y: i * 0.03, angle: Math.PI / 2, z: swimDepth(-0.85, i * dt, 0, 0), mode: 'swim' };
    const r = sim.step(p, dt, { ceil: -0.05 });
    if (r.y > -0.05 - 0.45 + 1e-6 || r.y < map.surface + 0.3) bad1 = { y: r.y, i };
  }
  ok(!bad1, 'onder een brug: camera onder het dek en boven het water', bad1);
}

// ---- 4. sloot: peil -0,25 m, de camera zakt niet onder het terrein in ondiep water
{
  const map = strip(2.5, -0.25), sim = makeSim(map);
  let low = 1e9;
  for (let i = 0; i < 300; i++) {
    const p = { x: 0, y: i * 0.03, angle: Math.PI / 2, z: swimDepth(-0.85, i * dt, 0, 0) + 2.05, mode: 'swim' };
    low = Math.min(low, sim.step(p, dt).y);
  }
  ok(low >= map.surface + SWIM_CAM.minAbove, 'sloot: camera boven het slootpeil en niet onder het maaiveld', low);
}

// ---- 5. in- en uitstappen: vloeiend, geen sprong
function transition(seq) {
  const map = strip(10), sim = makeSim(map);
  let prev = null, maxJump = 0, maxLookJump = 0;
  for (const [mode, frames, zf] of seq) for (let i = 0; i < frames; i++) {
    const r = sim.step({ x: 0, y: 0, angle: 0, z: zf(i, frames), mode }, dt);
    if (prev) { maxJump = Math.max(maxJump, Math.abs(r.y - prev.y)); maxLookJump = Math.max(maxLookJump, Math.abs(r.lookY - prev.lookY)); }
    prev = r;
  }
  return { maxJump, maxLookJump, sim };
}
{
  const swimZ = () => swimDepth(-0.25, 0, 0, 0);
  const a = transition([['walk', 60, () => 0], ['fall', 40, (i) => Math.max(swimZ(), -0.5 * 9.8 * (i * dt) ** 2)], ['swim', 240, swimZ]]);
  ok(a.maxJump < 0.2, 'instappen (val van de kade): camera springt niet', a.maxJump);
  ok(a.maxLookJump < 0.15, 'instappen: het kijkpunt springt niet', a.maxLookJump);
  const b = transition([['walk', 30, () => 0], ['swim', 240, swimZ], ['climb', 50, (i, k) => swimZ() + (0.15 - swimZ()) * (i / k)], ['walk', 240, () => 0]]);
  ok(b.maxJump < 0.2, 'uitstappen (klimmen): camera springt niet', b.maxJump);
  ok(b.maxLookJump < 0.15, 'uitstappen: het kijkpunt springt niet', b.maxLookJump);
  ok(b.sim.cam.w === 0 && b.sim.cam.h === 0, 'na het uitstappen is de camera weer exact de gewone volgcam', { w: b.sim.cam.w, h: b.sim.cam.h });
}

// ---- 6. te voet is niets veranderd
{
  const cam = makeSwimCam();
  let same = true;
  for (const z of [0, 0, 0.4, 2.5, 0, -0.3]) { stepSwimCam(cam, { mode: 'walk', surface: 0, feet: z, walkBase: Math.max(0, z) }, dt); if (cam.h !== Math.max(0, z) || cam.w !== 0) same = false; }
  ok(same, 'te voet: ankerhoogte gelijk aan de oude baseH');
  ok(swimCamMinY({ surface: -2.3, w: 0, oldFloor: 0.6 }) === 0.6, 'w=0: oude ondergrens');
  ok(swimCamMinY({ surface: -2.3, ground: 0, clearance: 10, w: 1 }) < 0, 'open water: camera laag boven het water');
  ok(swimCamMinY({ surface: -2.3, ground: 0, clearance: -1, w: 1 }) >= 0.6 - 1e-9, 'boven land: op straathoogte');
}

// ---- 7. meer met een eigen peil (Lauwersmeer, +1,3 m boven de boezem): de camera volgt dat peil
{
  const surface = -2.3 + 1.3, map = strip(400, surface), sim = makeSim(map);
  let low = 1e9;
  for (let i = 0; i < 200; i++) low = Math.min(low, sim.step({ x: 0, y: 0, angle: 0, z: swimDepth(-0.25, i * dt, 0, 1.3), mode: 'swim' }, dt).y - surface);
  ok(low >= SWIM_CAM.minAbove - 1e-6, 'meer met eigen peil: camera boven dat peil', low);
}

console.log(`${n - bad}/${n} gecontroleerd`);
if (bad) process.exit(1);
