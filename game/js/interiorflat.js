// Flats in de wereld (#1556, opdracht 19-12): de verdiepingen van een appartementencomplex. Een complex van drie lagen en meer heeft in de
// portiek een lift; boven is elke verdieping een gang met de lift en het trappenhuis voorin en de voordeuren van de appartementen langs
// de gang, elk met een deurplaatje (nummer en een verzonnen familienaam, zoals flatnav.js). Er staat steeds één verdieping in de scene:
// interiors.js bouwt bij de lift of de trap de volgende verdieping in plaats van de huidige (een vloer is klein: een paar ms, onder de 8).
// De voordeuren blijven dicht: aanbellen geeft een bewoner die reageert (flatnav.js RESIDENT_LINES); een eigen appartement in zo'n complex
// is werk voor later (#1306, #1556).
// Puur: geen three.js, geen wereld, geen opslag; alles volgt uit het plan van de begane grond (interiorrules.js) en de verdieping.
// Samen spelen: lokaal per speler. Iedereen kan elke verdieping op (geen hostrecht); medespelers zie je als gewone spelers op hun hoogte,
// de verdieping zelf bouwt elke speler voor zichzelf (deterministisch uit het pand, dus voor iedereen dezelfde gang en dezelfde deuren).
// scripts/interiorflat_test.mjs.
import { Plan, FACE, PART_T, validateLayout } from './interiorlayout.js';
import { FAMILIENAMEN, RESIDENT_LINES } from './flatnav.js';
import { floorLabel } from './interiorfloors.js';
import { mulberry32 } from './rng.js';

export const FLAT_MIN_LAGEN = 3;   // vanaf zoveel lagen heeft een complex een lift en verdiepingen om op te gaan
export const FLAT_MAX_FLOORS = 16; // de hoogste flat van de provincie telt er zo'n vijftien
export const LOBBY_D = 2.8;        // m: de diepte van het halletje voor de lift en het trappenhuis
export const GANG_HALF = 0.85;     // m: de halve breedte van de gang
export const APT_W = 3.6;          // m: de breedte van een appartement langs de gang (een voordeur per 3,6 m)
const APT_MIN_D = 2.4;             // m: zo diep moet er achter de gangwand nog een appartement passen

// Het aantal verdiepingen waar je kunt komen (begane grond meegeteld), of 1 (geen flat). plan: de begane grond.
export function flatFloorsOf(plan, lagen) {
  if (!plan || plan.kind !== 'woning' || plan.sub !== 'appartement' || plan.stairs) return 1;
  const n = Math.min(FLAT_MAX_FLOORS, Math.floor(lagen || 1));
  return n >= FLAT_MIN_LAGEN ? n : 1;
}

// Het nummer van een appartement: verdieping en volgnummer (1101 is de eerste van de elfde, zoals in flatnav.js)
export const aptNumber = (floor, k) => floor * 100 + k + 1;
// De naam op het deurplaatje: verzonnen, vast per pand, verdieping en deur
export function aptName(seed, floor, k) {
  const rnd = mulberry32(((seed >>> 0) ^ Math.imul(floor + 1, 0x9e3779b1) ^ Math.imul(k + 7, 0x85ebca6b)) >>> 0);
  return FAMILIENAMEN[Math.floor(rnd() * FAMILIENAMEN.length)];
}
// Wat er gebeurt als je aanbelt: een korte reactie van achter de deur (geen deur gaat open)
export function bellLine(seed, number, n = 0) {
  const rnd = mulberry32(((seed >>> 0) ^ Math.imul(number, 2654435761) ^ n) >>> 0);
  return RESIDENT_LINES[Math.floor(rnd() * RESIDENT_LINES.length)];
}

// De gang van een verdieping in de hal van de begane grond. -> een indeling zoals generateLayout (met L.flat), of null als hij niet past.
export function flatFloorLayout(plan, floor) {
  const H = plan.hall, W = H.u1 - H.u0, D = H.v1 - H.v0;
  if (W < 2 * GANG_HALF + APT_MIN_D || D < LOBBY_D + APT_W) return null;
  const height = Math.max(2.4, Math.min(plan.height, (plan.floorH || 3) - 0.15));
  const p = new Plan(H, { w: 0, h: 2.1 }, mulberry32(((plan.seed >>> 0) ^ Math.imul(floor, 0x27d4eb2f)) >>> 0), height, 1, []);
  const vL = H.v0 + LOBBY_D;
  // de gang: in het midden als er aan beide kanten een appartement past, anders langs de linkerwand
  const both = W >= 2 * GANG_HALF + 2 * APT_MIN_D;
  const uc = both ? (H.u0 + H.u1) / 2 : H.u0 + GANG_HALF;
  const g0 = uc - GANG_HALF, g1 = uc + GANG_HALF;
  if (both) p.wall('v', g0, vL, H.v1);
  p.wall('v', g1, vL, H.v1);
  if (both) p.wall('u', vL, H.u0, g0);
  p.wall('u', vL, g1, H.u1);
  const t = PART_T / 2, gang = { u0: both ? g0 + t : H.u0, u1: g1 - t, v0: vL, v1: H.v1 };
  const lobby = { u0: H.u0, u1: H.u1, v0: H.v0, v1: vL - t };
  p.rooms.push({ id: 'portiek', role: 'portiek', ...lobby }, { id: 'gang', role: 'gang', ...gang });
  // voorin: de lift tegen de voorgevel aan de ene kant, de deur van het trappenhuis aan de andere
  const liftLeft = !both || p.rnd() < 0.5;
  const lift = p.add('cubicle', liftLeft ? H.u0 + 0.8 : H.u1 - 0.8, H.v0 + 0.8, 1.4, 1.4, FACE.BACK, { h: 2.3, color: 0x9aa0a6, tag: 'lift' }, lobby);
  const trap = p.onWall(lobby, liftLeft ? 'right' : 'left', 'cabinet', H.v0 + 1.3, 1.0, 0.08, { h: 2.1, color: 0x6b5a4a, tag: 'trapdeur' });
  p.onWall(lobby, liftLeft ? 'right' : 'left', 'noticeboard', H.v0 + 2.1, 0.5, 0.04, { h: 0.3, y0: 1.5, solid: false, color: 0xf2f0e6, tag: 'verdieping' });
  if (lift) p.useAt('lift', lift.u, lift.v + 1.25, 0.9, { face: FACE.DOOR });
  if (trap) p.useAt('trap', trap.u + (liftLeft ? -0.75 : 0.75), trap.v, 0.9, { face: liftLeft ? FACE.E : FACE.W });
  // de voordeuren langs de gang, met een deurplaatje en een bel
  const doors = [];
  let k = 0;
  for (let v = vL + 1.2; v <= H.v1 - 0.7; v += APT_W) {
    for (const side of both ? ['left', 'right'] : ['right']) {
      const d = p.onWall(gang, side, 'cabinet', v, 0.95, 0.08, { h: 2.1, color: 0x5a3a2a, tag: 'voordeur' });
      if (!d) continue;
      const plate = { h: 0.14, y0: 1.45, solid: false, color: 0xd8c890, tag: 'deurplaat' };
      if (!p.onWall(gang, side, 'noticeboard', v + 0.7, 0.3, 0.03, plate) && !p.onWall(gang, side, 'noticeboard', v - 0.7, 0.3, 0.03, plate)) { p.items.splice(p.items.indexOf(d), 1); continue; }
      const number = aptNumber(floor, k), name = aptName(plan.seed, floor, k);
      p.useAt('aanbellen', side === 'left' ? gang.u0 + 0.6 : gang.u1 - 0.6, v, 0.8, { face: side === 'left' ? FACE.W : FACE.E, number, name });
      doors.push({ number, name, side, v });
      k++;
    }
  }
  if (!doors.length) return null;
  for (let v = vL + 1.8; v < H.v1; v += APT_W) p.lamps.push([uc, v]);
  p.lamps.push([(H.u0 + H.u1) / 2, H.v0 + LOBBY_D / 2]);
  if (p.rnd() < 0.5) p.npcAt('bewoner', uc, vL + 1.2 + APT_W * Math.floor(p.rnd() * Math.max(1, doors.length / 2)), FACE.DOOR, 'stand');
  const L = {
    v: 1, kind: 'woning', sub: 'appartement', style: null, seed: plan.seed >>> 0, hall: p.hall, door: null, height,
    items: p.items, walls: p.walls, openings: p.openings, rooms: p.rooms, npc: p.npc, use: p.use, lamps: p.lamps,
    palette: { wall: 0xe6e1d6, floor: 0x8a8378, floorPattern: 1, accent: 0x5a6a7a, ceil: 0xf2f0ea }, density: 1, stairs: null, rails: [],
    removed: 0, upper: null, flat: { floor, doors },
  };
  const start = p.use.find((s) => s.id === 'lift') || p.use[0];
  if (validateLayout(L, start ? { u: start.u, v: start.v } : null).length) return null;
  return L;
}

// Het plan van verdieping `floor` (1 en hoger): het plan van de begane grond met de gang erin, zonder voordeur in de gevel en zonder ramen
// (de gevel van een verdieping heeft geen deur; de ramen tekent de gevel zelf). null als de gang niet past.
export function flatFloorPlan(plan, floor, floors) {
  if (!(floor >= 1 && floor < floors)) return null;
  const layout = flatFloorLayout(plan, floor);
  if (!layout) return null;
  return {
    ...plan, layout, door: { ...plan.door, w: 0 }, groundDoor: plan.door, stairs: null, levels: 1, height: layout.height, topY: layout.height, windows: [], info: null,
    flatFloor: floor, flatFloors: floors, label: `${plan.label}, ${floorLabel(floor, floors).toLowerCase()}`,
  };
}

// Waar de lift heen gaat: een verdieping hoger, en vanaf de bovenste weer naar beneden. De trap gaat een verdieping lager.
export const liftTarget = (floor, floors) => (floor + 1 < floors ? floor + 1 : 0);
export const stairTarget = (floor) => Math.max(0, floor - 1);
// De tekst bij de knop
export function liftPrompt(floor, floors) {
  const to = liftTarget(floor, floors);
  return { label: to === 0 ? 'Lift naar beneden' : 'Lift omhoog', sub: to === 0 ? 'Naar de begane grond' : `Naar de ${to}e verdieping` };
}
export function stairPrompt(floor, floors) {
  const to = stairTarget(floor);
  return { label: 'Trap af', sub: to === 0 ? 'Naar de begane grond' : `Naar de ${to}e verdieping (van ${floors - 1})` };
}
