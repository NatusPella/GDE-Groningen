// The model of a multi-storey residential tower (#1556, epic #1555), pure data: no THREE, no map. One footprint source for every LOD
// (House of Groningen: the tower and its parking plinth), floors with a corridor, a stair core and a lift, apartments with a number and
// their own front door, a small set of layouts (studio, tweekamer, hoek, penthouse), floor visibility for the camera and the lazy-load
// set per floor. Design: docs/FLATS-ONTWERP.md. Navigation, visits and the home choice: flatnav.js.
//
// Floor frame (metres): x along the corridor (0 at the stair core), z across (0 = north facade, FLOOR_D = south facade).
import { mulberry32 } from './rng.js';

export const FLOOR_H = 3.1; // = home.js LEVEL_HEIGHT
export const GROUND_H = 3.4; // the plinth (garage), home.js GARAGE_H
export const FLOORS = 13; // 0 = lobby, 1..11 homes, 12 = penthouse floor
export const PENTHOUSE_FLOOR = 12;
export const FLOOR_W = 26, FLOOR_D = 12;
export const CORE_W = 4; // the stair and the lift sit at the west end
export const CORRIDOR = { z0: 5, z1: 7 };
export const COLS = 3, UNIT_W = (FLOOR_W - CORE_W) / COLS;
export const DOOR = { w: 1.0, h: 2.1 };
export const LIFT = { w: 1.6, d: 1.6, doorW: 1.1, speed: 1.6, hold: 1.2 }; // m/s, seconds the doors stay open
export const STAIR = { w: 1.2, rise: FLOOR_H, tread: 0.28, riser: 0.17 };

// The one footprint of House of Groningen, read by home.js and by every LOD (OSM way 749915414; the plinth is the garage).
export const HOUSE_FOOTPRINT = {
  tower: [[-1303.66, -1090.58], [-1291.84, -1097.21], [-1285.79, -1100.63], [-1272.27, -1076.59], [-1290.35, -1066.43]],
  plinth: [[-1319.65, -1081.66], [-1303.66, -1090.58], [-1290.35, -1066.43], [-1292.23, -1065.4], [-1293.33, -1064.77], [-1291.22, -1058.16], [-1290.79, -1056.76], [-1309.84, -1051.02]],
};

export const floorY = (n) => (n <= 0 ? 0 : GROUND_H + (n - 1) * FLOOR_H); // top of the slab of floor n
export const floorTop = (n) => floorY(n) + FLOOR_H;
export const floorOfY = (y) => (y < GROUND_H ? 0 : Math.min(PENTHOUSE_FLOOR, 1 + Math.floor((y - GROUND_H) / FLOOR_H)));

// Layouts in door-side coordinates: u along the unit's width, v from the door wall inwards, both as fractions of the unit.
// Every layout tiles its unit exactly (flatbuilding_test checks it). `balcony` = a room with a facade window onto the outside.
export const LAYOUTS = {
  studio: { rooms: [{ id: 'woonslaapkamer', u0: 0, u1: 1, v0: 0.3, v1: 1 }, { id: 'badkamer', u0: 0, u1: 0.4, v0: 0, v1: 0.3 }, { id: 'keukenhoek', u0: 0.4, u1: 1, v0: 0, v1: 0.3 }], beds: 1 },
  tweekamer: { rooms: [{ id: 'woonkamer', u0: 0, u1: 0.6, v0: 0.25, v1: 1 }, { id: 'slaapkamer', u0: 0.6, u1: 1, v0: 0.25, v1: 1 }, { id: 'keuken', u0: 0, u1: 0.6, v0: 0, v1: 0.25 }, { id: 'badkamer', u0: 0.6, u1: 1, v0: 0, v1: 0.25 }], beds: 1 },
  hoek: { rooms: [{ id: 'woonkamer', u0: 0, u1: 0.55, v0: 0.3, v1: 1 }, { id: 'slaapkamer', u0: 0.55, u1: 1, v0: 0.3, v1: 0.65 }, { id: 'werkkamer', u0: 0.55, u1: 1, v0: 0.65, v1: 1 }, { id: 'keuken', u0: 0.3, u1: 1, v0: 0, v1: 0.3 }, { id: 'badkamer', u0: 0, u1: 0.3, v0: 0, v1: 0.3 }], beds: 2 },
  penthouse: { rooms: [{ id: 'woonkamer', u0: 0, u1: 0.55, v0: 0.2, v1: 1 }, { id: 'keuken', u0: 0, u1: 0.55, v0: 0, v1: 0.2 }, { id: 'slaapkamer', u0: 0.55, u1: 1, v0: 0.2, v1: 0.6 }, { id: 'slaapkamer 2', u0: 0.55, u1: 1, v0: 0.6, v1: 1 }, { id: 'badkamer', u0: 0.55, u1: 1, v0: 0, v1: 0.2 }], beds: 2 },
};
export const LAYOUT_IDS = Object.keys(LAYOUTS);

// Apartment number: the floor and two digits (101 = floor 1, unit 1). One string id everywhere ('0101' is not used).
export const aptNumber = (floor, k) => floor * 100 + k + 1;

// All the floors of the tower, deterministic from the seed. Floor 0 is the lobby (corridor, stair, lift, no apartments).
export function makeTower(seed = 749915414) {
  const floors = [];
  for (let n = 0; n < FLOORS; n++) {
    const rnd = mulberry32((seed ^ (n * 0x9e3779b1)) >>> 0);
    const f = { n, y: floorY(n), top: floorTop(n), h: FLOOR_H, corridor: corridorRect(n), stair: stairRect(), lift: liftRect(), apartments: [] };
    if (n > 0) {
      let k = 0;
      for (let row = 0; row < 2; row++) {
        for (let c = 0; c < COLS; c++) {
          if (n === PENTHOUSE_FLOOR && c === COLS - 1) {
            if (row === 0) f.apartments.push(makeApt(n, k++, c, null, rnd));
            continue;
          }
          f.apartments.push(makeApt(n, k++, c, row, rnd));
        }
      }
    }
    floors.push(f);
  }
  return floors;
}

// the corridor runs from the core to the last unit; the penthouse floor ends it at the penthouse door
function corridorRect(n) {
  return { x0: 0, x1: FLOOR_W, z0: CORRIDOR.z0, z1: CORRIDOR.z1, floor: n };
}
const stairRect = () => ({ x0: 0, x1: CORE_W, z0: CORRIDOR.z1, z1: FLOOR_D, w: STAIR.w });
const liftRect = () => ({ x0: 0, x1: CORE_W, z0: 0, z1: CORRIDOR.z0, door: { x: CORE_W / 2, z: CORRIDOR.z0 } });

function makeApt(n, k, col, row, rnd) {
  const x0 = CORE_W + col * UNIT_W, x1 = x0 + UNIT_W;
  const pent = row === null;
  const rect = pent ? { x0, x1, z0: 0, z1: FLOOR_D } : row === 0 ? { x0, x1, z0: 0, z1: CORRIDOR.z0 } : { x0, x1, z0: CORRIDOR.z1, z1: FLOOR_D };
  // the end units of a row are corner units (hoek); the middle ones are a studio or a tweekamer
  const layout = pent ? 'penthouse' : col === COLS - 1 ? 'hoek' : rnd() < 0.4 ? 'studio' : 'tweekamer';
  const number = aptNumber(n, k);
  // the front door sits on the corridor side, in the middle of the unit (the penthouse: at the end of the corridor)
  const door = pent ? { x: x0, z: (CORRIDOR.z0 + CORRIDOR.z1) / 2, face: 'west', w: DOOR.w, h: DOOR.h }
    : { x: (x0 + x1) / 2, z: row === 0 ? CORRIDOR.z0 : CORRIDOR.z1, face: row === 0 ? 'south' : 'north', w: DOOR.w, h: DOOR.h };
  return { id: String(number), number, floor: n, row, col, layout, rect, door, rooms: apartmentRooms(layout, rect, pent ? 'west' : row === 0 ? 'south' : 'north') };
}

// rooms of a layout in floor coordinates: the door wall is the rect side facing the corridor
export function apartmentRooms(layout, rect, doorSide) {
  const w = rect.x1 - rect.x0, d = rect.z1 - rect.z0;
  return LAYOUTS[layout].rooms.map((r) => {
    let x0, x1, z0, z1;
    if (doorSide === 'south') { x0 = rect.x0 + r.u0 * w; x1 = rect.x0 + r.u1 * w; z0 = rect.z1 - r.v1 * d; z1 = rect.z1 - r.v0 * d; }
    else if (doorSide === 'north') { x0 = rect.x0 + r.u0 * w; x1 = rect.x0 + r.u1 * w; z0 = rect.z0 + r.v0 * d; z1 = rect.z0 + r.v1 * d; }
    else { // west: the door wall is the west side, v runs east, u along z
      x0 = rect.x0 + r.v0 * w; x1 = rect.x0 + r.v1 * w; z0 = rect.z0 + r.u0 * d; z1 = rect.z0 + r.u1 * d;
    }
    return { id: r.id, x0, x1, z0, z1 };
  });
}

export const findApartment = (floors, id) => { for (const f of floors) for (const a of f.apartments) if (a.id === String(id)) return a; return null; };
export const allApartments = (floors) => floors.flatMap((f) => f.apartments);

// ---- the camera per floor (#1556, owner 12-12): floors above the player's are cut away, the camera stays inside its own floor ----
// Floor n is drawn when n <= current; the floors above are hidden (cutaway). The floors below stay as shells (no interiors).
export const floorVisible = (n, current) => n <= current;
export const visibleFloors = (current) => Array.from({ length: Math.min(FLOORS - 1, current) + 1 }, (_, i) => i);
// the camera box on floor `current`: above the walls of the floor, under the ceiling (which is hidden: slab of current + 1 is cut away)
export const CAM_PAD = 0.15;
export function cameraBand(current) {
  return { yMin: floorY(current) + CAM_PAD, yMax: floorTop(current) - CAM_PAD };
}
export function clampCameraY(y, current) {
  const b = cameraBand(current);
  return Math.min(b.yMax, Math.max(b.yMin, y));
}
// the spring arm inside a flat is shortened so the camera never leaves the floor box: the arm length that keeps (eye + dir * L)
// inside the band, for a camera looking down at `pitch` radians (positive = camera above the eye)
export function armLimit(eyeY, pitch, wanted, current) {
  const b = cameraBand(current);
  const s = Math.sin(pitch);
  if (Math.abs(s) < 1e-6) return wanted;
  const room = s > 0 ? b.yMax - eyeY : eyeY - b.yMin;
  return Math.max(0.4, Math.min(wanted, room / Math.abs(s)));
}

// ---- lazy loading per floor (#1550): only the current floor holds interiors; the floors next to it only their shell (corridor + doors) ----
export function loadSet(current) {
  const set = { interiors: [current], shells: [] };
  for (const n of [current - 1, current + 1]) if (n >= 0 && n < FLOORS && floorVisible(n, current)) set.shells.push(n);
  return set;
}
// an apartment's interior is built when the player stands on its floor and has opened its door (or is inside)
export const interiorWanted = (apt, current, doorOpen) => apt.floor === current && !!doorOpen;

// ---- one footprint for every LOD (#1556, #1514): flat and garage never overlap ----
export function polyArea(p) { let s = 0; for (let i = 0; i < p.length; i++) { const a = p[i], b = p[(i + 1) % p.length]; s += a[0] * b[1] - b[0] * a[1]; } return Math.abs(s) / 2; }
export function pointInPoly(x, y, p) {
  let c = false;
  for (let i = 0, j = p.length - 1; i < p.length; j = i++) {
    if ((p[i][1] > y) !== (p[j][1] > y) && x < (p[j][0] - p[i][0]) * (y - p[i][1]) / (p[j][1] - p[i][1]) + p[i][0]) c = !c;
  }
  return c;
}
// the overlap area of two polygons (grid sampling, `step` metres; good to a few percent, enough for an audit)
export function overlapArea(a, b, step = 0.25) {
  const xs = [...a, ...b].map((p) => p[0]), ys = [...a, ...b].map((p) => p[1]);
  let n = 0;
  for (let x = Math.min(...xs) + step / 2; x < Math.max(...xs); x += step) for (let y = Math.min(...ys) + step / 2; y < Math.max(...ys); y += step) if (pointInPoly(x, y, a) && pointInPoly(x, y, b)) n++;
  return n * step * step;
}
// the footprint a LOD level draws for the tower and for the garage: always the shared source (a LOD may only scale the detail, not
// the outline), optionally inset by `inset` metres. lodFootprints(levelNames) lets a test run one check per level.
export function lodFootprint(level, part) {
  const src = HOUSE_FOOTPRINT[part];
  if (!src) throw new Error('unknown part ' + part);
  return src.map((p) => [p[0], p[1]]);
}
export const LOD_LEVELS = ['lod0', 'lod1', 'lod2', 'far'];
// per LOD: the overlap area (m2) of the tower with the garage and the height each draws; 0 is the only good answer for the area
export function auditLods(levels = LOD_LEVELS) {
  return levels.map((level) => ({ level, overlap: overlapArea(lodFootprint(level, 'tower'), lodFootprint(level, 'plinth')), towerFrom: GROUND_H, garageTop: GROUND_H }));
}
