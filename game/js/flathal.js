// The lift hall behind the front door of Tammo and Tessa's flat (#1408, #1402), as pure data in the flat's frame (flatplan.js):
// the corridor of the 11th floor (z from FLAT_D to FLAT_D + COR), the two lifts, the stairwell with its flight and a call panel.
// No THREE and no map, so scripts/flathal_test.mjs can check the pieces against the front door, the neighbours and each other.
// home3d.js builds the meshes from this. Everything stays at the hip-high cutaway height (HALL_CUT_H): the follow camera hangs
// over the corridor when you arrive from the lift, so a full-height lift front would hide the player (#1343).
import { FLAT_W, FLAT_D, FRONT_DOOR } from './flatplan.js';

export const COR = 1.8; // depth of the corridor between the flat and the neighbours
export const HALL_CUT_H = 1.05; // = home3d.js CUT_H, the height of the closed blocks behind the corridor
export const BACK_Z = FLAT_D + COR; // the face the lifts and the stairwell sit in
export const BLOCK_X = 0.3; // the neighbours start 0,3 m inside the tower wall
// two lifts, side by side behind the front door: door width and the gap between the two doors
export const LIFT_DOOR = { w: 1.1, h: 2.1, frame: 0.1 };
export const LIFTS = [
  { id: 'A', x: FRONT_DOOR.x, label: 'A' },
  { id: 'B', x: FRONT_DOOR.x + 1.5, label: 'B' },
];
// the stairwell: a door in the face of the blocks, behind it a flight that climbs along z (riser 0,17 m, tread 0,28 m)
export const STAIRWELL = { x0: 4.4, x1: 5.9, depth: 2.6, w: 1.2, riser: 0.17, tread: 0.28, steps: 6, landing: 0.9 };
// the call panel between the two lifts' side: a plate with an up arrow and a floor display ("11")
export const CALL_PANEL = { x: (LIFTS[0].x + LIFTS[1].x) / 2, y: 1.0 };

// the two blocks of neighbours behind the corridor, split at the stairwell (x ranges; the old split was at W / 2)
export function neighbourBlocks() {
  return [[BLOCK_X, STAIRWELL.x0], [STAIRWELL.x1, FLAT_W + 0.3]].map(([x0, x1]) => ({ x0, x1, z0: BACK_Z, z1: Infinity }));
}
// the steps of the flight: centre z and top height of every step, starting at the corridor
export function stairSteps(s = STAIRWELL) {
  const out = [];
  for (let i = 0; i < s.steps; i++) out.push({ z: BACK_Z + s.landing + s.tread * (i + 0.5), top: s.riser * (i + 1) });
  return out;
}
export const stairTopHeight = (s = STAIRWELL) => s.riser * s.steps;
