// Het eigen model (models3d_people.js) als lichaam voor kledingvolume.js (#1151): dezelfde doorsneden-interface (ctx.bone, ctx.points, ctx.cap, ctx.face) als
// de modulaire mens (modularpeople.js wearContext), maar uit de pure maten van het eigen model: de romp uit torsoshape.js (de ringen per lichaamsvorm:
// vrouw, smal, zwaar, oud) en de ledematen als kegels langs het skelet. Zo bouwt hetzelfde kledingmodel op elke lichaamsvorm, en test
// kleding_volume_test.mjs voor elke vorm dat de kleding buiten het oppervlak ligt. Pure maten, geen three.js.
// Assen zoals de modulaire rig: de mens kijkt langs +x, links is -z (het eigen model heeft links op +z: de aanhechting spiegelt, zie models3d_outfitdetail.js).
import { torsoRings, loftPolygon, polygonRadius } from './torsoshape.js';

const HIP_Y = 0.93, KNEE_Y = 0.49, ANKLE_Y = 0.08, SHOULDER_Y = 1.4, UPPER_ARM = 0.29, FOREARM = 0.25, NECK_Y = 1.49, ARM_SPLAY = 0.06;
export const OWN_BONES = ['Root', 'Body', 'Hips', 'Abdomen', 'Torso', 'Chest', 'Neck', 'Head', 'ShoulderL', 'UpperArmL', 'LowerArmL', 'WristL', 'ShoulderR', 'UpperArmR', 'LowerArmR', 'WristR', 'UpperLegL', 'LowerLegL', 'UpperLegR', 'LowerLegR', 'FootL', 'FootR'];

export function ownBody(L) {
  const rings = torsoRings(L || {}), poly = (y) => loftPolygon(rings, Math.max(0.84, Math.min(1.48, y)));
  const shW = rings[5].w, hipW = rings[1].w;   // schouderbreedte en heupbreedte (halve maten)
  const arm = (sd) => {
    const s = sd === 'L' ? -1 : 1, z0 = s * (shW + 0.03), sp = Math.sin(ARM_SPLAY) * s;
    const up = [0, SHOULDER_Y, z0], el = [0, SHOULDER_Y - UPPER_ARM * Math.cos(ARM_SPLAY), z0 + UPPER_ARM * sp], wr = [0.01, el[1] - FOREARM, el[2] + FOREARM * sp * 0.3];
    return { up, el, wr, r: [0.052, 0.044, 0.036] };
  };
  const leg = (sd) => {
    const s = sd === 'L' ? -1 : 1, z0 = s * hipW * 0.55;
    return { up: [0, HIP_Y, z0], kn: [0.01, KNEE_Y, z0], an: [0, ANKLE_Y, z0], r: [0.088, 0.062, 0.043] };
  };
  const A = { L: arm('L'), R: arm('R') }, G = { L: leg('L'), R: leg('R') };
  const bones = {
    Root: [0, 0, 0], Body: [0, 0.88, 0], Hips: [0, HIP_Y - 0.06, 0], Abdomen: [0, 1.0, 0], Torso: [0, 1.15, 0], Chest: [0, 1.3, 0], Neck: [0, NECK_Y, 0], Head: [0.01, 1.58, 0],
    ShoulderL: [0, SHOULDER_Y - 0.03, -shW * 0.55], ShoulderR: [0, SHOULDER_Y - 0.03, shW * 0.55],
    UpperArmL: A.L.up, LowerArmL: A.L.el, WristL: A.L.wr, UpperArmR: A.R.up, LowerArmR: A.R.el, WristR: A.R.wr,
    UpperLegL: G.L.up, LowerLegL: G.L.kn, UpperLegR: G.R.up, LowerLegR: G.R.kn, FootL: [-0.04, 0.02, G.L.up[2]], FootR: [-0.04, 0.02, G.R.up[2]],
  };
  const spineBoneAt = (y) => (y < 0.96 ? 'Hips' : y < 1.08 ? 'Abdomen' : y < 1.22 ? 'Torso' : 'Chest');
  const pts = [];   // { p, slot, bone }
  const add = (p, slot, bone) => pts.push({ p, slot, bone });
  // romp: dwarsdoorsneden van de loft (elke 2 cm), 48 hoeken; de hoek 0 is voor (+x), positieve hoek naar links van het figuur (-z in deze assen)
  for (let y = 0.84; y <= 1.481; y += 0.02) {
    const pg = poly(y);
    for (let k = 0; k < 48; k++) { const a = (k / 48) * Math.PI * 2, r = polygonRadius(pg, a); add([r * Math.cos(a), y, -r * Math.sin(a)], 'romp', spineBoneAt(y)); }
  }
  // een kegel van a naar b (straal r0 naar r1)
  const cone = (a, b, r0, r1, slot, bone, steps = 8) => {
    for (let s = 0; s <= steps; s++) {
      const t = s / steps, c = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t], r = r0 + (r1 - r0) * t;
      for (let k = 0; k < 16; k++) { const ang = (k / 16) * Math.PI * 2; add([c[0] + Math.cos(ang) * r, c[1], c[2] + Math.sin(ang) * r], slot, bone); }
    }
  };
  for (const sd of ['L', 'R']) {
    const a = A[sd], g = G[sd];
    cone(a.up, a.el, a.r[0], a.r[1], 'romp', 'UpperArm' + sd); cone(a.el, a.wr, a.r[1], a.r[2], 'romp', 'LowerArm' + sd);
    cone([a.wr[0], a.wr[1] - 0.0, a.wr[2]], [a.wr[0] + 0.01, a.wr[1] - 0.17, a.wr[2]], 0.032, 0.022, 'romp', 'Wrist' + sd, 5);
    cone(g.up, g.kn, g.r[0], g.r[1], 'benen', 'UpperLeg' + sd); cone(g.kn, g.an, g.r[1], g.r[2], 'benen', 'LowerLeg' + sd);
    // de voet: een lage kist van de hiel naar de teen
    for (let x = -0.06; x <= 0.2; x += 0.03) for (let k = 0; k < 8; k++) { const a2 = (k / 8) * Math.PI * 2; add([x, 0.04 + Math.sin(a2) * 0.045, g.up[2] + Math.cos(a2) * 0.045 * (x > 0.12 ? 0.8 : 1)], 'voeten', 'Foot' + sd); }
  }
  // hals en hoofd
  for (let y = 1.42; y <= 1.5; y += 0.02) for (let k = 0; k < 16; k++) { const a = (k / 16) * Math.PI * 2; add([0.01 + Math.cos(a) * 0.055, y, Math.sin(a) * 0.055], 'hoofd', 'Neck'); }
  for (let t = -1; t <= 1.001; t += 0.25) for (let k = 0; k < 16; k++) { const a = (k / 16) * Math.PI * 2, rr = Math.sqrt(Math.max(0, 1 - t * t)); add([0.015 + Math.cos(a) * 0.1 * rr, 1.62 + t * 0.125, Math.sin(a) * 0.09 * rr], 'hoofd', 'Head'); }
  const flat = [];
  for (const q of pts) flat.push(q);
  const ctx = {
    bone: (n) => { const p = bones[n]; return { i: OWN_BONES.indexOf(n), p: p || [0, 0, 0] }; },
    points: (slots, only = null) => {
      const out = [];
      for (const q of flat) if (slots.includes(q.slot) && (!only || only.includes(q.bone))) out.push(q.p[0], q.p[1], q.p[2]);
      return out;
    },
    cap: { cx: 0.015, cy: 1.64, zc: 0, rx: 0.108, ry: 0.115, rz: 0.098 },
    face: { eyes: [{ x: 0.108, c: [0.108, 1.63, -0.036], w: 0.03, h: 0.02 }, { x: 0.108, c: [0.108, 1.63, 0.036], w: 0.03, h: 0.02 }], mouth: [0.105, 1.57, 0] },
    profile: null, surface: null,
  };
  // de afstand van een punt tot het lijf (positief = buiten), voor de test: de romp uit de loft, de ledematen als kegels
  const seg = (p, a, b, r0, r1) => {
    const ab = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], ap = [p[0] - a[0], p[1] - a[1], p[2] - a[2]], l2 = ab[0] * ab[0] + ab[1] * ab[1] + ab[2] * ab[2], t = Math.max(0, Math.min(1, (ap[0] * ab[0] + ap[1] * ab[1] + ap[2] * ab[2]) / (l2 || 1)));
    const q = [a[0] + ab[0] * t, a[1] + ab[1] * t, a[2] + ab[2] * t];
    return Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]) - (r0 + (r1 - r0) * t);
  };
  const distance = (p, group = 'torso') => {
    if (group === 'torso') { if (p[1] < 0.84 || p[1] > 1.48) return 9; const a = Math.atan2(-p[2], p[0]); return Math.hypot(p[0], p[2]) - polygonRadius(poly(p[1]), a); }
    if (group.startsWith('arm')) { const a = A[group.slice(3)]; return Math.min(seg(p, a.up, a.el, a.r[0], a.r[1]), seg(p, a.el, a.wr, a.r[1], a.r[2])); }
    if (group.startsWith('leg')) { const g = G[group.slice(3)]; return Math.min(seg(p, g.up, g.kn, g.r[0], g.r[1]), seg(p, g.kn, g.an, g.r[1], g.r[2])); }
    return 9;
  };
  return { ctx, distance, bones, arms: A, legs: G };
}
