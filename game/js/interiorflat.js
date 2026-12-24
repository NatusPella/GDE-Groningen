// Flats in de wereld (#1556, opdracht 19-12): de verdiepingen van een appartementencomplex. Een complex van drie lagen en meer heeft in de
// portiek een lift; boven is elke verdieping een gang met de lift en het trappenhuis voorin en de voordeuren van de appartementen langs
// de gang, elk met een deurplaatje (nummer en een verzonnen familienaam, zoals flatnav.js). Er staat steeds één verdieping in de scene:
// interiors.js bouwt bij de lift of de trap de volgende verdieping in plaats van de huidige (een vloer is klein: een paar ms, onder de 8).
// Aanbellen geeft een bewoner die reageert (flatnav.js RESIDENT_LINES); 19-12 (eigenaar: "en kun je elk appartement in"): elke voordeur
// leidt naar een eigen woning (apartmentPlan), deterministisch uit pand, verdieping en deurnummer, 40 tot 110 m2 naar het pand. Open is
// hij als hij van jou is, als het pand bij een opdracht of het verhaal hoort, met de instelling Alle deuren open, of als de bewoner je
// binnenlaat na het aanbellen (aptAccess); interiors.js bouwt hem in plaats van de gang (steeds één ruimte in de scene).
// #1556 (hotel): een hotel van drie lagen en meer krijgt boven een gang met genummerde kamers (geen familienamen); achter een deur
// ligt een hotelkamer met bed, bureau, kast en een badkamertje (hotelRoomPlan). Een grote winkel van drie lagen en meer krijgt een
// kern met lift en trap en op elke verdieping een eigen winkelvloer (hasCoreFloors). Samen spelen: lokaal per speler, deterministisch.
// Puur: geen three.js, geen wereld, geen opslag; alles volgt uit het plan van de begane grond (interiorrules.js) en de verdieping.
// Samen spelen: lokaal per speler. Iedereen kan elke verdieping op (geen hostrecht); medespelers zie je als gewone spelers op hun hoogte,
// de verdieping zelf bouwt elke speler voor zichzelf (deterministisch uit het pand, dus voor iedereen dezelfde gang en dezelfde deuren).
// scripts/interiorflat_test.mjs.
import { Plan, FACE, PART_T, validateLayout, generateLayout } from './interiorlayout.js';
import { FAMILIENAMEN, RESIDENT_LINES } from './flatnav.js';
import { floorLabel } from './interiorfloors.js';
import { auditLayout } from './interioraudit.js';
import { mulberry32 } from './rng.js';

export const FLAT_MIN_LAGEN = 3;   // vanaf zoveel lagen heeft een complex een lift en verdiepingen om op te gaan
export const FLAT_MAX_FLOORS = 16; // de hoogste flat van de provincie telt er zo'n vijftien
export const LOBBY_D = 2.8;        // m: de diepte van het halletje voor de lift en het trappenhuis
export const GANG_HALF = 0.85;     // m: de halve breedte van de gang
export const APT_W = 3.6;          // m: de breedte van een appartement langs de gang (een voordeur per 3,6 m)
const APT_MIN_D = 2.4;             // m: zo diep moet er achter de gangwand nog een appartement passen

// Het aantal verdiepingen waar je kunt komen (begane grond meegeteld), of 1 (geen flat). plan: de begane grond.
export function flatFloorsOf(plan, lagen) {
  if (!plan || plan.stairs || !(plan.core || (plan.kind === 'woning' && plan.sub === 'appartement'))) return 1;
  const n = Math.min(FLAT_MAX_FLOORS, Math.floor(lagen || 1));
  return n >= FLAT_MIN_LAGEN ? n : 1;
}

// Het nummer van een appartement: verdieping en volgnummer (1101 is de eerste van de elfde, zoals in flatnav.js)
export const aptNumber = (floor, k) => floor * 100 + k + 1;

// Liftpaneel per verdieping (#1556): geordende knoppenlijst (0 .. floors-1, begrensd op FLAT_MAX_FLOORS) met leesbaar label.
export function liftPanelFloors(currentFloor, totalFloors) {
  const n = Math.min(FLAT_MAX_FLOORS, Math.max(1, Math.floor(totalFloors || 1)));
  const cur = Math.max(0, Math.min(n - 1, Math.floor(currentFloor || 0)));
  const out = [];
  for (let floor = 0; floor < n; floor++) {
    out.push({ floor, label: floorLabel(floor, n), current: floor === cur });
  }
  return out;
}

// Kies de doelverdieping vanuit het liftpaneel (#1556): een concreet nummer, 'omhoog'/'omlaag', of terugval op een laag omhoog (rond).
export function liftTargetFloor(currentFloor, totalFloors, choice = 'omhoog') {
  const n = Math.min(FLAT_MAX_FLOORS, Math.max(1, Math.floor(totalFloors || 1)));
  const cur = Math.max(0, Math.min(n - 1, Math.floor(currentFloor || 0)));
  if (n <= 1) return 0;
  if (typeof choice === 'number' && Number.isFinite(choice)) {
    const f = Math.floor(choice);
    if (f >= 0 && f < n) return f;
  }
  if (choice === 'omlaag') return cur > 0 ? cur - 1 : n - 1;
  return (cur + 1) % n;
}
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
export function flatFloorLayout(plan, floor, { hotel = false, liftAt = null } = {}) {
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
  const liftLeft = liftAt ? liftAt.u < (H.u0 + H.u1) / 2 : !both || p.rnd() < 0.5;
  const lift = p.add('cubicle', liftAt ? liftAt.u : liftLeft ? H.u0 + 0.8 : H.u1 - 0.8, liftAt ? liftAt.v : H.v0 + 0.8, 1.4, 1.4, FACE.BACK, { h: 2.3, color: 0x9aa0a6, tag: 'lift' }, lobby);
  const trap = p.onWall(lobby, liftLeft ? 'right' : 'left', 'cabinet', H.v0 + 1.3, 1.0, 0.08, { h: 2.1, color: 0x6b5a4a, tag: 'trapdeur' });
  p.onWall(lobby, liftLeft ? 'right' : 'left', 'noticeboard', H.v0 + 2.1, 0.5, 0.04, { h: 0.3, y0: 1.5, solid: false, color: 0xf2f0e6, tag: 'verdieping' });
  if (lift) p.useAt('lift', lift.u, lift.v + 1.25, 0.9, { face: FACE.DOOR });
  if (trap) p.useAt('trap', trap.u + (liftLeft ? -0.75 : 0.75), trap.v, 0.9, { face: liftLeft ? FACE.E : FACE.W });
  if (trap && floor + 1 < (plan.flatFloors || 0)) p.useAt('trapop', trap.u + (liftLeft ? -0.75 : 0.75), trap.v + 0.7, 0.6, { face: liftLeft ? FACE.E : FACE.W }); // 19-12: de trap ook omhoog
  // de voordeuren langs de gang, met een deurplaatje en een bel
  const doors = [];
  let k = 0;
  for (let v = vL + 1.2; v <= H.v1 - 0.7; v += APT_W) {
    for (const side of both ? ['left', 'right'] : ['right']) {
      const d = p.onWall(gang, side, 'cabinet', v, 0.95, 0.08, { h: 2.1, color: 0x5a3a2a, tag: 'voordeur' });
      if (!d) continue;
      const plate = { h: 0.14, y0: 1.45, solid: false, color: 0xd8c890, tag: 'deurplaat' };
      if (!p.onWall(gang, side, 'noticeboard', v + 0.7, 0.3, 0.03, plate) && !p.onWall(gang, side, 'noticeboard', v - 0.7, 0.3, 0.03, plate)) { p.items.splice(p.items.indexOf(d), 1); continue; }
      const number = aptNumber(floor, k), name = hotel ? '' : aptName(plan.seed, floor, k);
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
    v: 1, kind: hotel ? 'publiek' : 'woning', sub: hotel ? 'hotel' : 'appartement', style: null, seed: plan.seed >>> 0, hall: p.hall, door: null, height,
    items: p.items, walls: p.walls, openings: p.openings, rooms: p.rooms, npc: p.npc, use: p.use, lamps: p.lamps,
    palette: hotel ? HOTEL_PALETTE : { wall: 0xe6e1d6, floor: 0x8a8378, floorPattern: 1, accent: 0x5a6a7a, ceil: 0xf2f0ea }, density: 1, stairs: null, rails: [],
    removed: 0, upper: null, flat: { floor, doors, ...(hotel ? { hotel: true } : {}) },
  };
  const start = p.use.find((s) => s.id === 'lift') || p.use[0];
  if (validateLayout(L, start ? { u: start.u, v: start.v } : null).length) return null;
  return L;
}

// Het plan van verdieping `floor` (1 en hoger): het plan van de begane grond met de gang erin, zonder voordeur in de gevel en zonder ramen
// (de gevel van een verdieping heeft geen deur; de ramen tekent de gevel zelf). null als de gang niet past.
export function flatFloorPlan(plan, floor, floors) {
  if (!(floor >= 1 && floor < floors)) return null;
  let layout = null;
  if (plan.core && plan.sub === 'hotel') {
    // (de lift en het trappenhuis in dezelfde hoek als beneden; past de gang niet, dan een gewone kernvloer)
    const lift = plan.layout.items.find((it) => it.tag === 'lift');
    layout = flatFloorLayout(plan, floor, { hotel: true, liftAt: lift ? { u: lift.u, v: lift.v } : null });
  }
  if (plan.core && !layout) return coreFloorPlan(plan, floor, floors);
  if (!layout) layout = flatFloorLayout(plan, floor);
  if (!layout) return null;
  return {
    ...plan, layout, door: { ...plan.door, w: 0 }, groundDoor: plan.door, stairs: null, levels: 1, height: layout.height, topY: layout.height, windows: [], info: null,
    flatFloor: floor, flatFloors: floors, label: `${plan.label}, ${floorLabel(floor, floors).toLowerCase()}`,
  };
}

// 19-12 (eigenaar: "gebouwen met meer verdiepingen kun je ook in"): kantoren en publieke gebouwen van drie lagen en meer hebben een kern met lift
// en trappenhuis op dezelfde plek op elke verdieping (interiorlayout.js liftCoreOf/placeLiftCore). Een verdieping is een eigen indeling van
// dezelfde soort (een kantoorvloer, lokalen, kamers), vast per pand en verdieping; de trap gaat op en neer, de lift een verdieping hoger.
const CORE_SUBS = { kantoor: null, publiek: new Set(['gemeente', 'school', 'ziekenhuis', 'hotel', 'museum', 'zorg', 'universiteit', 'politie']) };
export const BOVENWINKEL_MIN_M2 = 220; // een winkel van drie lagen en meer en minstens zo groot heeft winkelvloeren boven (bovenwinkels)
export const hasCoreFloors = (kind, sub, oppervlak = 0) => (kind === 'winkel' ? oppervlak >= BOVENWINKEL_MIN_M2 : kind in CORE_SUBS && (CORE_SUBS[kind] === null || CORE_SUBS[kind].has(sub)));
export const coreSeed = (seed, floor) => ((seed >>> 0) ^ Math.imul(floor + 11, 0x2c1b3c6d)) >>> 0;
export function coreFloorPlan(plan, floor, floors) {
  const height = Math.max(2.4, Math.min(plan.height, (plan.floorH || 3) - 0.15)), seed = coreSeed(plan.seed, floor);
  const groundLift = plan.layout.items.find((it) => it.tag === 'lift');
  const liftCore = { up: floor + 1 < floors, down: true, left: groundLift ? groundLift.u < 0 : null }; // (the same corner as on the ground floor)
  // (de deur in het plan is waar de trap van de begane grond uitkomt: de gevel zelf heeft op een verdieping geen deur, plan.door.w = 0)
  const spec = { kind: plan.kind, sub: plan.sub, seed, hall: plan.hall, door: { w: plan.door.w, h: 2.1 }, height, look: plan.look || null, profile: plan.profile ? { ...plan.profile } : null, windows: [], liftCore };
  // (een vloer die de audit niet haalt vanaf de lift, krijgt een andere indeling; als laatste een lege vloer met alleen de kern)
  let L = null;
  for (let k = 0; k < 4 && !L; k++) {
    const t = generateLayout(k < 3 ? { ...spec, seed: (seed + k * 0x9e37) >>> 0 } : { ...spec, noFill: true });
    const lift = t && t.use.find((u) => u.id === 'lift');
    if (lift && (k === 3 || !auditLayout(t, { wins: [], startAt: { u: lift.u, v: lift.v } }).bad.length)) L = t;
  }
  if (!L) return null;
  L.npc = L.npc.filter((n, i) => i % 2 === 0); // (boven is het rustiger dan bij de ingang)
  return {
    ...plan, layout: { ...L, upper: null, core: { floor } }, door: { ...plan.door, w: 0 }, groundDoor: plan.door, stairs: null, levels: 1, height: L.height, topY: L.height, windows: [], info: null, seed,
    flatFloor: floor, flatFloors: floors, label: `${plan.label}, ${floorLabel(floor, floors).toLowerCase()}`,
  };
}

// Waar de lift heen gaat: een verdieping hoger, en vanaf de bovenste weer naar beneden. De trap gaat een verdieping lager.
export const liftTarget = (floor, floors) => liftTargetFloor(floor, floors, 'omhoog');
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

// --- 19-12: de appartementen achter de voordeuren ----------------------------------------------------------------------------------
export const APT_AREA = { min: 40, max: 110 }; // m2
export const APT_EMPTY = 0.12;                  // zoveel appartementen staan leeg (te huur): niemand thuis
// de seed van een appartement: pand, verdieping en deurnummer (dezelfde woning bij elke speler)
export const aptSeed = (seed, floor, number) => ((seed >>> 0) ^ Math.imul(floor + 3, 0x27d4eb2f) ^ Math.imul(number, 0x165667b1)) >>> 0;
// De oppervlakte van een appartement: de vloer van het pand gedeeld door de deuren van de verdieping (80% is woning, de rest gang en
// trappenhuis), tussen 40 en 110 m2, en nooit groter dan het pand zelf.
export function aptArea(plan, doors) {
  const H = plan.hall, W = H.u1 - H.u0, D = H.v1 - H.v0;
  const a = W * D * 0.8 / Math.max(1, Math.min(doors, Math.ceil(W * D / 85))); // (zoveel woningen als er ruim passen, hooguit een per deur)
  return Math.min(W * D, Math.max(APT_AREA.min, Math.min(APT_AREA.max, a)));
}
// Het plan van het appartement achter deur `door` ({ number, name, side, v } van flatFloorLayout) op verdieping `floor`: een woning met de
// kamerplanner (hal, woonkamer, keuken, slaapkamer(s), badkamer) in een deel van de hal van het pand, de voordeur bij u = 0 (je komt binnen
// waar de gang was; de gevel heeft geen deur: plan.door.w = 0). Bewoners of leeg. null als er geen woning past.
export function apartmentPlan(plan, floor, door, doors = 4) {
  if (!plan || !door || !(floor >= 1)) return null;
  if (plan.core && plan.sub === 'hotel') return hotelRoomPlan(plan, floor, door);
  const H = plan.hall, W = H.u1 - H.u0, D = H.v1 - H.v0;
  const area = aptArea(plan, doors), seed = aptSeed(plan.seed, floor, door.number);
  // (vanaf 6,5 bij 7,5 m maakt de kamerplanner een woonkamer, keuken en slaapkamer; kleiner wordt een studio)
  const aw = Math.min(W, Math.max(6.5, Math.min(10, Math.sqrt(area) * 0.95))), ad = Math.min(D, Math.max(7.5, area / aw));
  const u0 = Math.min(Math.max(-aw / 2, H.u0), H.u1 - aw), hall = { u0, u1: u0 + aw, v0: H.v0, v1: H.v0 + ad };
  if (hall.u0 > -0.8 || hall.u1 < 0.8) return null;
  const height = Math.max(2.4, Math.min(plan.height, (plan.floorH || 3) - 0.15));
  const L = generateLayout({ kind: 'woning', sub: null, seed, hall, door: { w: 1.0, h: 2.1 }, height, look: null, profile: { type: 'apartments', tijdperk: plan.era || 0, lagen: 1, oppervlak: aw * ad, woningen: doors }, windows: [] });
  if (!L) return null;
  const rnd = mulberry32(seed ^ 0x3c6ef372);
  const empty = rnd() < APT_EMPTY;
  if (empty) L.npc = [];
  // de voordeur van binnen (een deurblad tegen de voorwand, je gaat er weer door naar de gang) en de plek om naar buiten te gaan
  L.items.push({ type: 'cabinet', u: 0, v: hall.v0 + 0.04, w: 0.95, d: 0.08, h: 2.1, face: FACE.BACK, solid: false, y0: 0, color: 0x5a3a2a, tag: 'voordeur' });
  L.use.push({ id: 'gang', u: 0, v: hall.v0 + 0.6, r: 0.8, face: FACE.DOOR, number: door.number });
  return {
    ...plan, layout: { ...L, upper: null, apt: { floor, number: door.number, name: door.name, empty, area: Math.round(aw * ad) } }, hall, door: { ...plan.door, w: 0 }, groundDoor: plan.door,
    stairs: null, levels: 1, height: L.height, topY: L.height, windows: [], info: null, seed,
    flatFloor: floor, flatFloors: plan.flatFloors, flatApt: door.number, label: `${door.number}, fam. ${door.name}`,
  };
}
// Een hotelkamer achter de kamerdeur (#1556): een tweepersoonsbed met nachtkastjes tegen de achterwand, een kledingkast, een bureau
// met stoel, een tv en links voorin een badkamertje met toilet en wastafel. Vast per pand, verdieping en kamernummer.
export const HOTEL_PALETTE = { wall: 0xece3d2, floor: 0x6e3a3a, floorPattern: 0, accent: 0x8a6a3a, ceil: 0xf4f1ea };
export const HOTEL_ROOM = { w: 4.6, d: 6.2 };
export function hotelRoomPlan(plan, floor, door) {
  const H = plan.hall, seed = aptSeed(plan.seed, floor, door.number);
  const w = Math.min(HOTEL_ROOM.w, H.u1 - H.u0), d = Math.min(HOTEL_ROOM.d, H.v1 - H.v0);
  const u0 = Math.min(Math.max(-w / 2, H.u0), H.u1 - w), hall = { u0, u1: u0 + w, v0: H.v0, v1: H.v0 + d };
  if (hall.u0 > -0.8 || hall.u1 < 0.8 || w < 3.4 || d < 4.6) return null;
  const height = Math.max(2.4, Math.min(plan.height, (plan.floorH || 3) - 0.15));
  const rnd = mulberry32(seed ^ 0x1b873593);
  const p = new Plan(hall, { w: 1.0, h: 2.1 }, mulberry32(seed), height, 1);
  const fabric = [0x8a2f3a, 0x2f5a7a, 0x3f6a4a, 0x8a6a2a][Math.floor(rnd() * 4)];
  // het badkamertje links voorin: een wand langs de gangkant met een open deur aan het eind
  const bu = Math.min(-0.7, hall.u0 + 1.7), bv = hall.v0 + 2.0;
  const bath = { u0: hall.u0, u1: bu - PART_T / 2, v0: hall.v0, v1: bv - PART_T / 2 };
  p.wall('u', bv, hall.u0, bu);
  p.wall('v', bu, hall.v0, bv - 1.0);
  p.rooms.push({ id: 'badkamer', role: 'bad', ...bath });
  p.rooms.push({ id: 'kamer', role: 'slapen', u0: hall.u0, u1: hall.u1, v0: bv + PART_T / 2, v1: hall.v1 });
  p.add('cubicle', hall.u0 + 0.45, hall.v0 + 0.5, 0.7, 0.8, FACE.E, { h: 0.8, color: 0xf4f4f2, tag: 'toilet' }, bath);
  p.onWall(bath, 'left', 'sink', hall.v0 + 1.45, 0.7, 0.45, { h: 0.9, color: 0xf4f4f2 });
  p.onWall(bath, 'left', 'mirror', hall.v0 + 1.45, 0.7, 0.05, { h: 0.7, y0: 1.2, solid: false });
  const bedU = Math.max(hall.u0 + 1.3, Math.min(hall.u1 - 1.3, 0));
  p.add('bed', bedU, hall.v1 - 1.05, 1.6, 2.0, FACE.DOOR, { h: 0.55, color: fabric });
  for (const s of [-1, 1]) p.add('cabinet', bedU + s * 1.05, hall.v1 - 0.25, 0.45, 0.45, FACE.DOOR, { h: 0.55, color: 0x6b4a32 });
  p.onWall(hall, 'right', 'wardrobe', hall.v0 + 0.9, 1.2, 0.55, { h: 2.1, color: 0x6b4a32 });
  p.onWall(hall, 'right', 'desk', hall.v0 + 2.7, 1.3, 0.55, { h: 0.75, color: 0x6b4a32 });
  p.add('chair', hall.u1 - 1.05, hall.v0 + 2.7, 0.5, 0.5, FACE.E, { h: 0.9, color: fabric });
  p.onWall(hall, 'left', 'tv', bv + 1.3, 1.0, 0.12, { h: 0.6, y0: 1.0, solid: false });
  p.onWall(hall, 'back', 'painting', bedU, 0.9, 0.04, { h: 0.5, y0: 1.45, solid: false, color: 0x5a7a8a });
  p.lamps.push([bedU, hall.v0 + d * 0.6], [hall.u0 + 0.9, hall.v0 + 1.0]);
  p.items.push({ type: 'cabinet', u: 0, v: hall.v0 + 0.04, w: 0.95, d: 0.08, h: 2.1, face: FACE.BACK, solid: false, y0: 0, color: 0x5a3a2a, tag: 'voordeur' });
  p.useAt('gang', 0, hall.v0 + 0.6, 0.8, { face: FACE.DOOR, number: door.number });
  const L = {
    v: 1, kind: 'publiek', sub: 'hotel', style: null, seed, hall: p.hall, door: null, height, items: p.items, walls: p.walls, openings: p.openings, rooms: p.rooms,
    npc: p.npc, use: p.use, lamps: p.lamps, palette: HOTEL_PALETTE, density: 1, stairs: null, rails: [], removed: 0, upper: null,
    apt: { floor, number: door.number, name: '', empty: true, area: Math.round(w * d), hotel: true },
  };
  return {
    ...plan, layout: L, hall, door: { ...plan.door, w: 0 }, groundDoor: plan.door, stairs: null, levels: 1, height, topY: height, windows: [], info: null, seed,
    flatFloor: floor, flatFloors: plan.flatFloors, flatApt: door.number, label: `Kamer ${door.number}`,
  };
}
// Wat er op de deur staat: "203, fam. Bos" of "kamer 203" in een hotel
export const deurTekst = (s) => (s.name ? `${s.number}, fam. ${s.name}` : `kamer ${s.number}`);
// Een hotelkamer: de eigen kamer (instelling, verhaal, ingebroken) altijd, verder is een deel wordt schoongemaakt en staat open
export const HOTEL_SCHOON = 0.3;
export function hotelAccess(seed, floor, number, { always = false } = {}) {
  if (always) return { open: true, why: 'open' };
  return mulberry32(aptSeed(seed, floor, number) ^ 0x85ebca6b)() < HOTEL_SCHOON ? { open: true, why: 'schoonmaak' } : { open: false, why: 'bezet' };
}

// Mag je naar binnen? own: van jou (Thuis/Bezit); always: opdracht, verhaal of de instelling Alle deuren open; asked: je hebt net aangebeld.
// Overdag laat een bewoner je na het aanbellen vaak binnen (vast per deur en per uur); 's nachts en in een leeg appartement niet.
// -> { open, why: 'eigen'|'open'|'binnen'|'leeg'|'nacht'|'nee'|'bellen' }
export function aptAccess(seed, floor, number, hour, { own = false, always = false, asked = false } = {}) {
  if (own) return { open: true, why: 'eigen' };
  if (always) return { open: true, why: 'open' };
  const rnd = mulberry32(aptSeed(seed, floor, number) ^ 0x3c6ef372);
  if (rnd() < APT_EMPTY) return { open: false, why: 'leeg' };
  if (!asked) return { open: false, why: 'bellen' };
  if (hour < 8 || hour >= 22) return { open: false, why: 'nacht' };
  const r = mulberry32(aptSeed(seed, floor, number) ^ Math.imul(Math.floor(hour) + 1, 0x9e3779b1))();
  return r < 0.6 ? { open: true, why: 'binnen' } : { open: false, why: 'nee' };
}
export const ACCESS_LINES = { schoonmaak: 'De schoonmaker heeft de deur open laten staan.', bezet: 'Niet storen, staat er op het bordje.', binnen: 'Kom maar binnen, de deur is open.', leeg: 'Er doet niemand open. Dit appartement staat leeg.', nacht: 'Het is midden in de nacht. Niemand doet open.', nee: 'Liever niet, ik ken je niet. Fijne dag nog!' };
