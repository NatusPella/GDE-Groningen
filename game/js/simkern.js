// Fixed-step core for NPC movement (pedestrians, animals) with render interpolation (#1760, ADR 0095, docs/SIM-CADANS-21-12.md).
// Pure: no three.js, no DOM, no Math.random, so scripts/sim_kern_test.mjs checks it directly.
//
// The core clock runs at KERN_HZ. A frame gets 0 or more whole steps; a frame with more than one step runs the system
// ONCE with the summed step time (coalesced: no catch-up loop, so no spiral of death). After a step the pose of every
// entity is recorded; the renderer draws the pose between the two last steps (alpha from the clock). Anything that
// moved an entity outside the step (a knock-back, a teleport, a spawn) is drawn as it is, never smeared.
import { createStepClock } from './simcadence.js';

export const KERN_HZ = 30;
const SNAP_DIST = 4; // m: a step longer than this is a jump (teleport, respawn), not movement
const FIELDS = ['x', 'y', 'z', 'angle'];

const wrapAngle = (d) => { d %= Math.PI * 2; return d > Math.PI ? d - Math.PI * 2 : d < -Math.PI ? d + Math.PI * 2 : d; };

// Pose track: remembers, per entity, the pose after the last two steps and draws the pose in between.
export function createPoseTrack({ snapDist = SNAP_DIST } = {}) {
  const recs = new Map(); // entity -> { has, prev:{}, cur:{}, applied:{}, fields }
  let stamp = 0;
  let applied = []; // entities currently drawn at an interpolated pose
  const snapPose = (e, out) => { for (const f of FIELDS) out[f] = typeof e[f] === 'number' ? e[f] : NaN; };
  return {
    size: () => recs.size,
    // call right after the sim step ran for this list
    afterStep(list) {
      stamp++;
      for (let i = 0; i < list.length; i++) {
        const e = list[i];
        let r = recs.get(e);
        if (!r) { r = { has: false, stamp, prev: {}, cur: {}, out: {} }; recs.set(e, r); snapPose(e, r.cur); r.stamp = stamp; continue; } // a spawn has no earlier pose: no interpolation yet
        const t = r.prev; r.prev = r.cur; r.cur = t;
        snapPose(e, r.cur);
        r.has = true; r.stamp = stamp;
      }
      if (recs.size > list.length) for (const [e, r] of recs) if (r.stamp !== stamp) recs.delete(e); // gone from the world
    },
    // draw the pose at alpha (0..1) between the two last steps; returns how many entities were interpolated
    apply(list, alpha) {
      applied.length = 0;
      if (!(alpha >= 0) || alpha >= 1) return 0; // alpha 0 draws the earlier pose: one step behind keeps the motion continuous
      for (let i = 0; i < list.length; i++) {
        const e = list[i], r = recs.get(e);
        if (!r || !r.has) continue;
        const { prev: p, cur: c } = r;
        // someone moved it since the step (combat, mugging, a cutscene): draw the real pose
        if (e.x !== c.x || e.y !== c.y || (e.angle !== c.angle && !(Number.isNaN(e.angle) && Number.isNaN(c.angle))) || (typeof e.z === 'number' && e.z !== c.z)) continue;
        if (!(Math.abs(c.x - p.x) <= snapDist && Math.abs(c.y - p.y) <= snapDist)) continue; // a jump or a NaN: no smear
        const o = r.out;
        o.x = p.x + (c.x - p.x) * alpha;
        o.y = p.y + (c.y - p.y) * alpha;
        o.z = Number.isFinite(p.z) && Number.isFinite(c.z) ? p.z + (c.z - p.z) * alpha : c.z;
        o.angle = Number.isFinite(p.angle) && Number.isFinite(c.angle) ? p.angle + wrapAngle(c.angle - p.angle) * alpha : c.angle;
        e.x = o.x; e.y = o.y;
        if (typeof e.z === 'number') e.z = o.z;
        if (typeof e.angle === 'number') e.angle = o.angle;
        applied.push(e);
      }
      return applied.length;
    },
    // put the sim pose back, unless the renderer wrote its own value in the meantime
    restore() {
      for (let i = 0; i < applied.length; i++) {
        const e = applied[i], r = recs.get(e);
        if (!r) continue;
        if (e.x === r.out.x) e.x = r.cur.x;
        if (e.y === r.out.y) e.y = r.cur.y;
        if (typeof e.z === 'number' && e.z === r.out.z) e.z = r.cur.z;
        if (typeof e.angle === 'number' && e.angle === r.out.angle) e.angle = r.cur.angle;
      }
      applied.length = 0;
    },
    reset() { this.restore(); recs.clear(); },
  };
}

// The core: tick(dt) returns the sim time to run the system with this frame (0 = not due), always a whole number of steps.
export function createSimKern({ hz = KERN_HZ, maxSteps = 5, enabled = true } = {}) {
  const clock = createStepClock({ hz, maxSteps });
  const kern = {
    clock, enabled, steps: 0,
    tick(dt) {
      if (!kern.enabled) { kern.steps = 0; return dt > 0 ? dt : 0; } // switched off: per frame, as before
      kern.steps = clock.advance(dt);
      return kern.steps * clock.stepDt;
    },
    get alpha() { return kern.enabled ? clock.alpha : 0; },
    reset() { clock.reset(); kern.steps = 0; },
  };
  return kern;
}

// Input edges for a stepped core. The frame's key edges are collected once and handed to the FIRST step of the frame;
// a frame without a step keeps them for the next one, so a press is neither lost nor counted twice.
export function createEdgeGate() {
  const pending = new Set();
  return {
    collect(edges) { for (const k of edges) pending.add(k); },
    // stepIndex is 0 for the first step of the frame; later steps see nothing
    edgesFor(stepIndex) { return stepIndex === 0 ? pending : EMPTY; },
    // end of frame: edges are consumed only if a step ran
    endFrame(stepsRun) { if (stepsRun > 0) pending.clear(); },
    size: () => pending.size,
  };
}
const EMPTY = Object.freeze(new Set());
