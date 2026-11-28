// Floors of an interior (epic Interieurs, #1150, wish 28-11 "meerdere verdiepingen beter uitwerken"): the pure bits that tell you
// which floor you are on, how it is called on the HUD, which floors must be fully alive, and the simple "camera shell" of a floor.
// Pure: no THREE, no scene, no map. The shell is a list of triangles in WORLD coordinates (x, height, map y) that interiors.js hands
// to the follow camera as its only occluder inside a pand, instead of the whole visible mesh. Furniture, the stair ramp and the rails
// are NOT in it, so in a narrow terraced house the camera no longer sits against the stair and the couch; the outer walls, the
// partition walls and the ceiling of the floor you stand on are, so it never leaves the room.
//
// Samen spelen: purely local presentation (HUD text and camera); nothing is sent over the net and no host right is involved.
import { toWorld } from './interiorframe.js';

// above this share of a storey over the ground floor, the walker counts as upstairs (interiorwalk.js: upFrom)
export const UP_SHARE = 0.6;
// the follow camera switches to the upper shell earlier (on the ramp), or its ceiling would sit below the head of the walker
export const CAM_UP_SHARE = 0.4;
export const SHELL_MARGIN = 0.05;

export const levelsOf = (plan) => (plan && plan.layout && plan.layout.upper && plan.stairs ? 2 : 1);

// the floor index (0 = begane grond) for a height `rel` above the ground floor
export function levelAt(plan, rel, share = UP_SHARE) {
  return levelsOf(plan) > 1 && rel > plan.floorH * share ? 1 : 0;
}

// Dutch names of the floors: 0 Begane grond, 1 1e verdieping, 2 2e verdieping, ... ; '' for a pand with one floor (nothing to tell)
export function floorLabel(level, levels = 2) {
  if (levels < 2 || level < 0) return '';
  return level === 0 ? 'Begane grond' : `${level}e verdieping`;
}

// Which floors are fully built and alive for a walker on `level`: his own and the ones next to it (the budget of
// docs/INTERIEURS-STAND-22-11.md: people and lamps only where you can get to in one flight of stairs). With two floors that is both.
export function aliveLevels(level, levels) {
  const out = [];
  for (let l = Math.max(0, level - 1); l <= Math.min(levels - 1, level + 1); l++) out.push(l);
  return out;
}

// the ceiling height (above the ground floor) of a floor
export const ceilingOf = (plan, level) => (level > 0 && levelsOf(plan) > 1 ? plan.topY : plan.height);

// The shell of one floor as a flat array of triangle coordinates (9 numbers a triangle): the four outer walls of the hall, the
// partition walls of that floor and its ceiling. `ground` is the absolute height of the ground floor.
export function shellTriangles(plan, ground, level) {
  const { frame, hall } = plan;
  const L = level > 0 && plan.layout.upper ? plan.layout.upper : plan.layout;
  const y0 = ground + (level > 0 ? plan.floorH : 0) - 0.05, y1 = ground + ceilingOf(plan, level);
  const out = [];
  const P = (u, v, y) => { const [x, z] = toWorld(frame, u, v); return [x, y, z]; };
  const quad = (a, b, c, d) => out.push(...a, ...b, ...c, ...a, ...c, ...d);
  const m = SHELL_MARGIN;
  // the front wall keeps the doorway open like the real mesh does: a camera that follows you through the door must not snap in
  const g = (plan.door && plan.door.w ? plan.door.w / 2 : 0.6) + 0.1, dh = plan.door && plan.door.h ? plan.door.h : 2.1, fv = hall.v0 - m;
  const front = () => {
    const U0 = hall.u0 - m, U1 = hall.u1 + m;
    if (level > 0) { quad(P(U0, fv, y0), P(U1, fv, y0), P(U1, fv, y1), P(U0, fv, y1)); return; } // upstairs the front wall is closed
    quad(P(U0, fv, y0), P(-g, fv, y0), P(-g, fv, y1), P(U0, fv, y1));
    quad(P(g, fv, y0), P(U1, fv, y0), P(U1, fv, y1), P(g, fv, y1));
    if (ground + dh < y1) quad(P(-g, fv, ground + dh), P(g, fv, ground + dh), P(g, fv, y1), P(-g, fv, y1));
  };
  const wall = (u0, u1, v0, v1) => {
    if (u1 - u0 < 1e-3 && v1 - v0 < 1e-3) return;
    quad(P(u0, v0, y0), P(u1, v0, y0), P(u1, v0, y1), P(u0, v0, y1));
    quad(P(u0, v1, y0), P(u1, v1, y0), P(u1, v1, y1), P(u0, v1, y1));
    quad(P(u0, v0, y0), P(u0, v1, y0), P(u0, v1, y1), P(u0, v0, y1));
    quad(P(u1, v0, y0), P(u1, v1, y0), P(u1, v1, y1), P(u1, v0, y1));
  };
  // outer walls: the back and the two sides just outside the hall rectangle, and the front wall with its doorway
  wall(hall.u0 - m, hall.u1 + m, hall.v1 + m, hall.v1 + m);
  wall(hall.u0 - m, hall.u0 - m, hall.v0 - m, hall.v1 + m);
  wall(hall.u1 + m, hall.u1 + m, hall.v0 - m, hall.v1 + m);
  front();
  // ceiling, closed over the whole hall and out to the outer walls (no crack for a ray to slip through)
  quad(P(hall.u0 - m, hall.v0 - m, y1), P(hall.u1 + m, hall.v0 - m, y1), P(hall.u1 + m, hall.v1 + m, y1), P(hall.u0 - m, hall.v1 + m, y1));
  for (const w of L.walls || []) wall(w.u0, w.u1, w.v0, w.v1);
  return out;
}

// Which camera shell should be handed to the camera: the level the camera is on, or null when there is no point in one
// (a hall that is not narrow in any direction keeps the full mesh as before: the old behaviour stays the default there).
export const NARROW_HALL = 5.2;
export function wantsShell(plan) {
  const { hall } = plan;
  return Math.min(hall.u1 - hall.u0, hall.v1 - hall.v0) < NARROW_HALL;
}
