// Game feel per player in Samen spelen (13-12). A guest's vehicle lives in the simulation of whoever opened the game, and every
// feel rule there asked `v.driver === 'player'`, which is also true for a vehicle a guest drives (coopbestuur.js). So a guest's
// crash shook the host's camera, dipped the host's time scale and rumbled the host's controller, and the guest felt nothing;
// rakelings and the jump bonus only existed for the host. This module holds the pure rules that put each effect with the
// player it belongs to: who feels an impact, the small messages for it ('klap', 'rijbonus'), and the driving juice of every
// guest who drives. Node-safe: no THREE, no DOM; coopnet.js, main.js, vehicleimpact.js and fx3d.js do the wiring.
//
// Samen spelen: everybody is equal. Whoever sits in the vehicle (driver or passenger, host or guest) feels its impact on his
// own screen and controller; nobody else does. The bonus of a pass or a jump goes to whoever steers, into his own money.
import { makeDriveFeel, driveFeelHit, driveFeelJump, driveFeelNear } from './rakelings.js';
import { VEHICLE_LAND_MIN } from './landfeel.js';

const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);

// --- who feels an impact ------------------------------------------------------------------------
// a, b: the vehicles involved (b may be null). hostVehicle: the vehicle the local player of the host sits in. bodies: the guest
// figures [[slot, figure]] (coopbestuur.js gastLichamen). out is reused: { host, slots }.
export function impactAudience(a, b, hostVehicle, bodies, out = { host: false, slots: [] }) {
  out.host = false; out.slots.length = 0;
  for (let i = 0; i < 2; i++) {
    const v = i ? b : a;
    if (!v) continue;
    const guestDrives = v.coopBestuurder > 0;
    if ((v.driver === 'player' && !guestDrives) || (hostVehicle && hostVehicle === v)) out.host = true;
  }
  if (bodies) for (const pair of bodies) {
    const slot = pair[0], f = pair[1];
    if (!(slot >= 1) || !f || !f.inVeh) continue;
    if ((f.inVeh === a || f.inVeh === b) && !out.slots.includes(slot)) out.slots.push(slot);
  }
  return out;
}

// An explosion is felt by distance, by everybody near it (vehicle.js explodeVehicle used the host's distance only).
export const BLAST_RANGE = 60;
export function blastStrength(dist) {
  return dist < BLAST_RANGE ? clamp(1.25 - dist / 45, 0.15, 1) : 0;
}

// --- the 'klap' message (host -> one guest) --------------------------------------------------------
// s: strength 0..100; l: landing speed in dm/s (a hard landing, landfeel.js vehicleLandFx) and kl: a bike or scooter;
// b: 1 for a blast. The guest treats the host as untrusted: everything is clamped, anything else is dropped.
export const KLAP_MIN = 0.05;
export function klapBody(strength) {
  if (!(strength >= KLAP_MIN)) return null;
  return { k: 'klap', s: Math.round(clamp(strength, 0, 1) * 100) };
}
export function blastBody(strength) {
  const b = klapBody(strength);
  if (b) b.b = 1;
  return b;
}
export function landBody(hit, small) {
  if (!(hit > VEHICLE_LAND_MIN)) return null; // the suspension eats it: no message
  return { k: 'klap', l: Math.round(clamp(hit, 0, 40) * 10), kl: small ? 1 : 0 };
}
export function klapFromNet(body) {
  if (!body || body.k !== 'klap') return null;
  if (body.l != null) {
    const l = Number(body.l);
    if (!Number.isFinite(l) || l <= 0) return null;
    return { land: clamp(l / 10, 0, 40), small: body.kl === 1, strength: 0, blast: false };
  }
  const s = Number(body.s);
  if (!Number.isFinite(s) || s <= 0) return null;
  return { land: 0, small: false, strength: clamp(s / 100, 0, 1), blast: body.b === 1 };
}
// No flood of messages from a car scraping along a wall: one per KLAP_GAP_S, unless this one is clearly harder.
export const KLAP_GAP_S = 0.12;
export function klapDue(last, now, strength) {
  if (!last) return true;
  if (now < last.t) return true; // the clock went back (a load): never stay silent
  return now - last.t >= KLAP_GAP_S || strength > last.s + 0.2;
}

// --- the 'rijbonus' message (host -> the guest who steers) -------------------------------------------
// t: 'r' rakelings (c: counted passes, g: euros, n: place in the streak) or 's' a jump (g: euros, d: metres).
export const RIJBONUS_MAX_NEAR = 45; // gamefeel.js: 15 x 3
export const RIJBONUS_MAX_JUMP = 30;
export function nearBody(counted, geld, n) {
  if (!(counted > 0)) return null;
  return { k: 'rijbonus', t: 'r', c: Math.min(3, counted | 0), g: Math.max(0, geld | 0), n: Math.max(1, n | 0) };
}
export function jumpBody(geld, dist) {
  if (!(geld > 0)) return null;
  return { k: 'rijbonus', t: 's', g: geld | 0, d: Math.round(dist) };
}
export function rijbonusFromNet(body) {
  if (!body || body.k !== 'rijbonus') return null;
  const g = Number(body.g);
  if (!Number.isFinite(g) || g < 0) return null;
  if (body.t === 'r') {
    const c = Number(body.c), n = Number(body.n);
    if (!Number.isInteger(c) || c < 1) return null;
    return { kind: 'near', counted: Math.min(3, c), geld: Math.min(RIJBONUS_MAX_NEAR, Math.floor(g)), n: Number.isInteger(n) ? clamp(n, 1, 99) : 1, dist: 0 };
  }
  if (body.t === 's') {
    const d = Number(body.d);
    if (!(g >= 1) || !Number.isFinite(d) || d < 0) return null;
    return { kind: 'jump', counted: 0, geld: Math.min(RIJBONUS_MAX_JUMP, Math.floor(g)), n: 1, dist: Math.min(500, d) };
  }
  return null;
}
// The guest's own brake on a host that sends bonuses faster than the rules can produce them.
export const RIJBONUS_GAP_S = 0.4;
export const rijbonusDue = (lastT, now) => !(lastT != null) || now < lastT || now - lastT >= RIJBONUS_GAP_S;

// --- the driving juice of every guest who drives (on the host) -----------------------------------------
export function makeGuestDriveFeel() { return { bySlot: new Map(), cursor: 0, near: { counted: 0, geld: 0, n: 1 } }; }

function slotState(gf, slot, v) {
  let s = gf.bySlot.get(slot);
  if (!s) { s = { feel: makeDriveFeel(), v: null, wasAir: false, vz: 0 }; gf.bySlot.set(slot, s); }
  if (s.v !== v) { s.v = v; s.feel.cand.clear(); s.wasAir = false; s.vz = 0; }
  return s;
}

// Every frame on the host. riders: world.coopRijders ({ slot: { slot, v } }); contacts: vehicleContacts (vehicleimpact.js);
// send(slot, body). Returns the number of messages sent.
export function guestDriveFeelTick(gf, now, riders, vehicles, contacts, send) {
  let sent = 0;
  const has = riders && Object.keys(riders).length > 0;
  if (contacts) {
    if (gf.cursor < contacts.head - contacts.cap || gf.cursor > contacts.head) gf.cursor = Math.max(0, contacts.head - contacts.cap);
    for (; gf.cursor < contacts.head; gf.cursor++) {
      if (!has) continue;
      const c = contacts.list[gf.cursor % contacts.cap];
      for (const key of Object.keys(riders)) {
        const r = riders[key];
        if (!r || !r.v || (c.a !== r.v && c.b !== r.v)) continue;
        const o = c.a === r.v ? c.b : c.a;
        driveFeelHit(slotState(gf, +key, r.v).feel, o && o.id != null ? o.id : null, now);
      }
    }
  }
  if (!has) { if (gf.bySlot.size) gf.bySlot.clear(); return 0; }
  for (const key of Object.keys(riders)) {
    const r = riders[key], slot = +key, v = r && r.v;
    if (!v) continue;
    const s = slotState(gf, slot, v);
    // a hard landing: the thump on his own screen and controller (the dust is drawn where the vehicle is, fx3d.js)
    // (v.landHit is the exact figure but fx3d.js wipes it when it draws; the fall speed of the last frame in the air is the fallback)
    if (s.wasAir && !v.airborne) { const b = landBody(v.landHit > 0 ? v.landHit : -s.vz, !!(v.isBike || v.isScooter)); if (b) { send(slot, b); sent++; } }
    s.wasAir = !!v.airborne;
    s.vz = v.airborne && Number.isFinite(v.vz) ? v.vz : 0;
    const jump = driveFeelJump(s.feel, now, v);
    if (jump) { const b = jumpBody(jump.bonus, jump.dist); if (b) { send(slot, b); sent++; } }
    const nr = gf.near; nr.counted = 0; nr.geld = 0; nr.n = 1;
    driveFeelNear(s.feel, now, v, vehicles, gf.hooks || (gf.hooks = { near() { gf.near.counted++; }, bonus(amount, n) { gf.near.geld += amount; gf.near.n = n; } }));
    if (nr.counted > 0) { const b = nearBody(nr.counted, nr.geld, nr.n); if (b) { send(slot, b); sent++; } }
  }
  if (gf.bySlot.size > Object.keys(riders).length) for (const slot of gf.bySlot.keys()) if (!riders[slot]) gf.bySlot.delete(slot);
  return sent;
}

// --- the result of a joint mission on a guest's screen ---------------------------------------------------
// The host gets the result card (cinematics.js showBanner: the big moment with the counting reward, and a thump in the hand).
// A guest who took part only got one line of text. Same moment for everybody who took part: the options for bigmoment.js
// showBigMoment (gezamenlijk and deelnemer: mayMomentTonen lets it through on a guest's screen), or null when there is none:
// he said no (meedoenNee), the host stopped it for everybody (no result), or the message has no name.
export function uitslagMoment({ ok, gestopt = false, label = '', reden = '', deel = 0, meedoenNee = false } = {}) {
  if (meedoenNee || gestopt) return null;
  const naam = String(label || '').replace(/\s+/g, ' ').trim().slice(0, 80);
  if (!naam) return null;
  if (ok) return { kind: 'pass', reward: Math.max(0, Math.floor(Number(deel)) || 0), missie: naam, reason: '' };
  if (ok === false) return { kind: 'fail', reward: 0, missie: naam, reason: String(reden || '').replace(/\s+/g, ' ').trim().slice(0, 60) };
  return null;
}
