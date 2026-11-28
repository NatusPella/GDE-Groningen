// The walkable ground floor of the Groninger Museum (world coordinates, no
// three.js: mapdata.js attaches it to the museum footprint at load). Rooms are
// oriented rectangles; where two overlap there is a doorway. The cycle bridge
// runs through the entrance building (noord, atrium, zuid: open to bikes),
// the main entrance is the glass door from the atrium into the gang to the
// Entreehal under the gold tower, the back door (achterdeur) leads from the
// north passage into zaal 1, and zaal 3 holds the Gouden Eierbal case (H6).
// Walking inside uses passages.js (inRooms), drawing museum3d.js.
import { P } from './worldframe.js';
import { ZONE, makeOpenAreas } from './openair.js';

// the museum's grid runs ~3.7 degrees off the map axes
const TH = -0.0806;
const UX = Math.cos(TH), UY = Math.sin(TH);

function room(id, cx, cy, lenU, lenV, h, extra = {}) {
  return { id, cx, cy, ux: UX, uy: UY, hl: lenU / 2, hw: lenV / 2, h, ...extra };
}

export const MUSEUM_ROOMS = [
  room('noord', 62.44, 786.8, 4.2, 15.4, 4.0, { bikes: true, name: 'Fietspassage', zone: ZONE.OVERDEKT }),
  room('atrium', 64.82, 803.57, 6.0, 20.4, 4.4, { bikes: true, name: 'Atrium' }),
  // the west half of the loop the cycle path makes round the entrance desk
  room('atriumW', 61.92, 803.62, 2.4, 12.0, 4.4, { bikes: true, name: 'Atrium' }),
  room('zuid', 64.4, 820.49, 4.0, 15.4, 4.0, { bikes: true, name: 'Fietspassage', zone: ZONE.OVERDEKT }),
  room('gang', 72.33, 802.74, 10.2, 3.2, 3.4, { name: 'Entree' }),
  room('entreehal', 86.25, 802.11, 19.0, 9.6, 6.0, { name: 'Entreehal' }),
  room('zaal1', 84.4, 787.04, 11.6, 16.0, 4.8, { name: 'Zaal 1' }),
  room('zaal3', 86.59, 816.6, 10.6, 15.6, 4.8, { name: 'Zaal 3' }),
  room('deur1', 83.95, 796.41, 2.4, 3.2, 3.0),
  room('deur3', 85.14, 807.77, 2.4, 3.2, 3.0),
  room('achterdeur', 71.54, 785.24, 15.6, 2.2, 3.0, { name: 'Achteringang' }),
];

// Open air inside the outline (28-11): the two inner courts, each a pond (the OSM ponds 'vijver' of the island). The pavilions (building:part)
// leave them uncovered and the walkable rooms stay clear of them; before this the outline made them "building": solid, roofed, indoor.
export const MUSEUM_COURTS = [
  [[64.8, 793.2], [65, 795.6], [65.6, 796.3], [66.1, 797.1], [66.6, 797.9], [67, 798.8], [67.3, 799.6], [67.6, 800.5], [67.8, 801.4], [76.1, 800.7], [75.8, 797.3], [79.1, 797], [78.6, 792], [73.3, 792.4], [64.8, 793.2]],
  [[68.2, 805], [68.1, 805.9], [68, 806.8], [67.8, 807.6], [67.5, 808.5], [67.2, 809.4], [66.8, 810.3], [66.3, 811.1], [66.5, 813.6], [80.5, 812.5], [80, 807.8], [76.8, 808.1], [76.4, 804.3], [68.2, 805]],
];

// Zone per pavilion (building:part of the landmark) and level, bottom up: y0..y1 is the height above the ground (m, 0 = the ground floor).
// 'binnen' a closed room, 'overdekt' a roof over open sides, 'buiten' open sky. The heights are those landmarks3d.js draws. Only the
// ground floor of the entrance wing, the wings and the tower is walkable (MUSEUM_ROOMS); the rest is a flag per part and level.
// The interior chain builds two floors (interiorfloors.js); the gold tower has more floors than that, so its upper floors carry
// `beyondChain` (a flag, no rooms or stairs) and the museum needs no chain rebuild. The levels follow what the model shows and the
// OSM part tags; where the real building is not known to us a level is marked `why: 'schatting'` (see docs/INTERIEURS-21-11.md).
const lvl = (y0, y1, zone, why = '', extra = {}) => ({ y0, y1, zone, why, ...extra });
export const MUSEUM_LEVELS = {
  lucci: [lvl(0, 6, ZONE.BINNEN, 'het bakstenen paviljoen van Lucchi'), lvl(6, 99, ZONE.BUITEN, 'dak van het baksteenpaviljoen onder de schijf')],
  starck: [lvl(6, 13.5, ZONE.BINNEN, 'de aluminium schijf van Starck, glazen band: een gesloten zaal'), lvl(13.5, 99, ZONE.BUITEN, 'dak van de schijf')],
  entrance: [lvl(0, 5, ZONE.BINNEN, 'entreegebouw van Mendini; de fietspassages zijn overdekt (kamerzone)'), lvl(5, 99, ZONE.BUITEN, 'plat dak')],
  wingN: [lvl(0, 5.5, ZONE.BINNEN, 'noordvleugel, zaal 1'), lvl(5.5, 11.5, ZONE.BINNEN, 'noordvleugel, bovenzalen (schatting)'), lvl(11.5, 99, ZONE.BUITEN, 'dak')],
  wingS: [lvl(0, 5.5, ZONE.BINNEN, 'zuidvleugel, zaal 3'), lvl(5.5, 11.5, ZONE.BINNEN, 'zuidvleugel, bovenzalen (schatting)'), lvl(11.5, 99, ZONE.BUITEN, 'dak')],
  tower: [
    lvl(0, 10, ZONE.BINNEN, 'de gouden toren: begane grond met de Entreehal'),
    lvl(10, 20, ZONE.BINNEN, 'depottoren (schatting)'),
    lvl(20, 30, ZONE.BINNEN, 'depottoren (schatting)', { beyondChain: true }),
    lvl(30, 99, ZONE.BUITEN, 'bovenkant van de toren'),
  ],
  bridge: [lvl(0, 4.4, ZONE.OVERDEKT, 'overdekte loopbrug boven het water tussen toren en paviljoen'), lvl(4.4, 99, ZONE.BUITEN, 'dak van de brug')],
  mendini: [lvl(0, 8, ZONE.BINNEN, 'het oostelijke paviljoen van Mendini'), lvl(8, 99, ZONE.BUITEN, 'het stalen dek (terras) boven het paviljoen')],
  coop: [lvl(8, 14, ZONE.BUITEN, 'de stalen en glazen scherven van Coop Himmelb(l)au: open constructie, geen kamer')],
};

export const MUSEUM_CASE = { x: 86.64, y: 819.62 };

// Signed distance from (x, y) to the edge of rectangle r (negative inside).
export function rectDist(r, x, y) {
  const dx = x - r.cx, dy = y - r.cy;
  const a = dx * r.ux + dy * r.uy, c = -dx * r.uy + dy * r.ux;
  return Math.max(Math.abs(a) - r.hl, Math.abs(c) - r.hw);
}

// (x, y) pulled into rectangle r shrunk by `m` on every side.
export function clampToRect(r, x, y, m) {
  const dx = x - r.cx, dy = y - r.cy;
  let a = dx * r.ux + dy * r.uy, c = -dx * r.uy + dy * r.ux;
  const la = Math.max(0.01, r.hl - m), lc = Math.max(0.01, r.hw - m);
  a = Math.max(-la, Math.min(la, a));
  c = Math.max(-lc, Math.min(lc, c));
  return [r.cx + a * r.ux - c * r.uy, r.cy + a * r.uy + c * r.ux];
}

// Do two oriented rectangles share ground (separating axis test)?
export function rectsOverlap(p, q) {
  for (const r of [p, q]) {
    for (const [ax, ay] of [[r.ux, r.uy], [-r.uy, r.ux]]) {
      const rad = (s) => Math.abs(ax * s.ux + ay * s.uy) * s.hl + Math.abs(-ax * s.uy + ay * s.ux) * s.hw;
      if (Math.abs((q.cx - p.cx) * ax + (q.cy - p.cy) * ay) > rad(p) + rad(q)) return false;
    }
  }
  return true;
}

// The doorway between two rooms is the strip where they overlap, however thin.
// A walker (radius m) is free there when it is within m of both rooms: clamping
// it into one room alone would keep its centre m short of that room's end, and
// with an overlap thinner than that it could never cross into the other
// (the Forum's street doors overlapped the foyer by 10 cm).
const LINKS = new WeakMap();
export function inDoorway(rooms, x, y, m) {
  let links = LINKS.get(rooms);
  if (!links) {
    links = [];
    for (let i = 0; i < rooms.length; i++) for (let j = i + 1; j < rooms.length; j++) if (rectsOverlap(rooms[i], rooms[j])) links.push([rooms[i], rooms[j]]);
    LINKS.set(rooms, links);
  }
  for (const [p, q] of links) if (!p.shut && !q.shut && rectDist(p, x, y) < m && rectDist(q, x, y) < m) return true;
  return false;
}

// Rect corners, counter-clockwise: [[x, y] x4]
export function rectCorners(r) {
  const P = (a, c) => [r.cx + a * r.ux - c * r.uy, r.cy + a * r.uy + c * r.ux];
  return [P(-r.hl, -r.hw), P(r.hl, -r.hw), P(r.hl, r.hw), P(-r.hl, r.hw)];
}

export function attachMuseumPlan(buildings) {
  const b = buildings.find((q) => q.landmark === 'Groninger Museum' && q.parts);
  if (!b) return null;
  b.rooms = MUSEUM_ROOMS;
  b.noPassages = true;
  b.openAreas = makeOpenAreas(MUSEUM_COURTS);
  b.zones = { levels: MUSEUM_LEVELS };
  return b;
}
