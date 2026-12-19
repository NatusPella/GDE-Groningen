// Moving through and visiting a tower (#1556), pure: the stairs and the lift between floors, what a door does when you ring or
// knock, and the home of a player (a choice or an assignment, kept per player). Model: flatbuilding.js. Design: docs/FLATS-ONTWERP.md.
import { LIFT, FLOORS, FLOOR_H, PENTHOUSE_FLOOR, makeTower, findApartment, allApartments, floorY } from './flatbuilding.js';
import { mulberry32 } from './rng.js';
import { KEYS } from './storagekeys.js';

// ---- vertical movement ----
// The stair is a ramp walked on foot (no teleport): the height at progress t (0..1) up the flight between two adjacent floors.
export const stairHeight = (fromFloor, toFloor, t) => (toFloor - fromFloor) * FLOOR_H * Math.min(1, Math.max(0, t));
export const stairsReach = (floors) => floors.every((f, i) => i === 0 || !!f.stair); // every floor has a stair to the one below

// Lift: buttons for every floor, a short ride (distance / speed, with ease in and out), doors open at the target.
export const liftButtons = () => Array.from({ length: FLOORS }, (_, n) => ({ floor: n, label: n === 0 ? 'B' : String(n) }));
export function liftRide(from, to) {
  const dist = Math.abs(to - from) * FLOOR_H;
  const t = from === to ? 0 : Math.max(1.5, dist / LIFT.speed);
  return { from, to, duration: t, hold: LIFT.hold, total: t + LIFT.hold };
}
// progress 0..1 of the ride to an eased height fraction (smoothstep: no lineair teleport)
export const liftEase = (p) => { const x = Math.min(1, Math.max(0, p)); return x * x * (3 - 2 * x); };
export const liftY = (fromY, toY, p) => fromY + (toY - fromY) * liftEase(p);

// The ride as a state machine (#1408, #1556), pure and local per player: the doors close, the cabin runs with an ease, the doors open
// and the lift waits. tick() hands back the sound events the caller may play (motor, ding, doors); nothing here touches audio or THREE.
// Samen spelen: the lift is local per player, every player rides his own cabin; a guest who rides along keeps his own floor (flat_goals).
export const LIFT_DOOR_S = 0.8; // seconds the doors need to open or close
export const liftNew = (floor = 0) => ({ floor: Math.max(0, Math.min(FLOORS - 1, floor | 0)), from: floor | 0, to: floor | 0, fase: 'open', t: 0, wacht: 0, rij: [] });
// a call or a pressed button: the floor in the queue (once), or the doors stay open when the lift is already there
export function liftRoep(s, floor) {
  const f = floor | 0;
  if (f < 0 || f >= FLOORS) return false;
  if (s.fase === 'open' && f === s.floor) { s.wacht = 0; return true; }
  if (f !== s.floor && !s.rij.includes(f) && s.to !== f) s.rij.push(f);
  return true;
}
export function liftTik(s, dt) {
  const ev = [];
  if (s.fase === 'open') {
    s.wacht += dt;
    if (s.rij.length && s.wacht >= LIFT.hold) { s.fase = 'sluit'; s.t = 0; ev.push('deur_dicht'); }
  } else if (s.fase === 'sluit') {
    s.t += dt;
    if (s.t >= LIFT_DOOR_S) { s.to = s.rij.shift(); s.from = s.floor; s.fase = 'rijdt'; s.t = 0; s.duur = liftRide(s.from, s.to).duration; ev.push('motor_start'); }
  } else if (s.fase === 'rijdt') {
    s.t += dt;
    if (s.t >= s.duur) { s.floor = s.to; s.fase = 'opent'; s.t = 0; ev.push('motor_stop', 'ding', 'deur_open'); }
  } else if (s.fase === 'opent') {
    s.t += dt;
    if (s.t >= LIFT_DOOR_S) { s.fase = 'open'; s.wacht = 0; s.t = 0; }
  }
  return ev;
}
// height of the cabin floor and how far the doors stand open (0 closed, 1 open)
export const liftHoogte = (s) => (s.fase === 'rijdt' ? liftY(floorY(s.from), floorY(s.to), s.t / Math.max(0.001, s.duur)) : floorY(s.floor));
export const liftDeur = (s) => (s.fase === 'open' ? 1 : s.fase === 'opent' ? Math.min(1, s.t / LIFT_DOOR_S) : s.fase === 'sluit' ? Math.max(0, 1 - s.t / LIFT_DOOR_S) : 0);
// the floor shown on the display above the lift: the nearest one while riding
export const liftDisplay = (s) => (s.fase === 'rijdt' ? (liftEase(s.t / Math.max(0.001, s.duur)) < 0.5 ? s.from : s.to) : s.floor);

// ---- visits: what a door does ----
// ctx: { opened: Set of apartment ids opened by the story or a mission, home: the player's own apartment id }
export const RESIDENT_LINES = [
  'Hier is niemand. De deur blijft dicht.',
  'Je hoort een tv achter de deur, maar niemand komt.',
  'Je belt aan. Een stem: "Geen pakketjes, bedankt!"',
  'Je klopt. Het blijft stil.',
  'Een buurman door de brievenbus: "Ik ken je niet. Een fijne dag verder."',
];
export function doorResponse(apt, ctx = {}) {
  if (!apt) return { open: false, line: 'Hier woont niemand.' };
  if (ctx.home === apt.id) return { open: true, own: true, line: null };
  if (ctx.opened && ctx.opened.has(apt.id)) return { open: true, own: false, line: null };
  const rnd = mulberry32(apt.number * 2654435761 >>> 0);
  return { open: false, line: RESIDENT_LINES[Math.floor(rnd() * RESIDENT_LINES.length)] };
}
// The door plate and the bell of an apartment (#1402): the number, and a fictional family name per door (deterministic, nobody real).
// The story flat and the free flats of offerHomes carry the name of the player's household when 'home' says so.
export const FAMILIENAMEN = ['Dijkhuis', 'Brouwer', 'Veenstra', 'Hoekstra', 'de Jonge', 'Kuipers', 'Bosma', 'Wiersma', 'Tuinstra', 'Visscher', 'Klaassens', 'Pot', 'Meester', 'Zandvoort', 'Haverkamp', 'Oosterhof', 'Mulder', 'Schuur', 'Drenth', 'Bakker', 'Ensing', 'Lubbers'];
export function deurplaatje(apt, ctx = {}) {
  if (!apt) return null;
  const eigen = ctx.home === apt.id;
  const naam = eigen ? (ctx.eigenNaam || 'Tammo en Tessa') : FAMILIENAMEN[(apt.number * 7 + apt.floor * 3) % FAMILIENAMEN.length];
  return { nummer: apt.number, label: String(apt.number), naam, bel: eigen ? 'Je eigen deur' : 'Bellen', eigen };
}
// every door of a floor, left to right along the corridor, with its plate: what the portiek bell panel and the corridor draw
export function gangDeuren(floors, floorN, ctx = {}) {
  const f = floors[floorN];
  if (!f) return [];
  return f.apartments.map((a) => ({ id: a.id, x: a.door.x, z: a.door.z, face: a.door.face, plaatje: deurplaatje(a, ctx) })).sort((p, q) => p.x - q.x || p.z - q.z);
}
// the bell panel in the lobby: every apartment of the tower in order, as a list the panel shows (nothing is hidden, nothing dummy)
export const belpaneel = (floors, ctx = {}) => floors.flatMap((f) => f.apartments).map((a) => deurplaatje(a, ctx)).sort((p, q) => p.nummer - q.nummer);

// a guest may enter another player's flat by ringing: the owner answers (a yes or a no); the answer opens the door for that guest only
export function guestRing(ownerApt, ownerPresent, accepted) {
  if (!ownerApt) return { open: false, line: 'Hier woont niemand.' };
  if (!ownerPresent) return { open: false, line: 'Er wordt niet opengedaan; de bewoner is er niet.' };
  return accepted ? { open: true, line: null } : { open: false, line: 'Er wordt niet opengedaan.' };
}

// ---- the home of a player ----
export const HOME_DEFAULT = '1101'; // the flat with the glass facade that Tammo and Tessa rent (home.js), top of the regular floors
export const HOME_KEY = KEYS.flat;
// three apartments the story offers at the start: the fixed story flat, a cheaper lower one and a corner flat (never the penthouse)
export function offerHomes(floors = makeTower(), seed = 1) {
  const rnd = mulberry32(seed >>> 0);
  const pool = allApartments(floors).filter((a) => a.floor >= 2 && a.floor < PENTHOUSE_FLOOR && a.id !== HOME_DEFAULT);
  const pick = (layout) => { const c = pool.filter((a) => a.layout === layout); return c[Math.floor(rnd() * c.length)]; };
  const out = [findApartment(floors, HOME_DEFAULT), pick('studio'), pick('hoek')].filter(Boolean);
  return out.map((a) => ({ id: a.id, number: a.number, floor: a.floor, layout: a.layout, rent: rentOf(a) }));
}
export const rentOf = (a) => 520 + a.floor * 18 + (a.layout === 'hoek' ? 140 : a.layout === 'tweekamer' ? 90 : a.layout === 'penthouse' ? 600 : 0);
// the choice, or the assignment when the player skips the choice (a logical reason is given in the story: the flat shared by two)
export function assignHome(choice, offers) {
  const ok = offers.find((o) => o.id === String(choice));
  const o = ok || offers[0];
  return { id: o.id, chosen: !!ok, reason: ok ? 'gekozen' : 'toegewezen: de huur is door twee te delen' };
}
// save format: { v: 1, id, chosen }. A save without it (all existing saves) means the story flat; unknown or broken data too.
export function normalizeHome(raw, floors = makeTower()) {
  const id = raw && typeof raw === 'object' ? String(raw.id || '') : '';
  const a = findApartment(floors, id);
  if (!a || a.floor >= PENTHOUSE_FLOOR) return { v: 1, id: HOME_DEFAULT, chosen: false };
  return { v: 1, id: a.id, chosen: !!raw.chosen };
}
export function loadHome(storage, floors) {
  let raw = null;
  try { raw = JSON.parse(storage.getItem(HOME_KEY)); } catch { raw = null; }
  return normalizeHome(raw, floors);
}
export function saveHome(storage, home) {
  storage.setItem(HOME_KEY, JSON.stringify({ v: 1, id: home.id, chosen: !!home.chosen }));
}
