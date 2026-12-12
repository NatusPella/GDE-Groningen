// Moving through and visiting a tower (#1556), pure: the stairs and the lift between floors, what a door does when you ring or
// knock, and the home of a player (a choice or an assignment, kept per player). Model: flatbuilding.js. Design: docs/FLATS-ONTWERP.md.
import { LIFT, FLOORS, FLOOR_H, PENTHOUSE_FLOOR, makeTower, findApartment, allApartments } from './flatbuilding.js';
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
