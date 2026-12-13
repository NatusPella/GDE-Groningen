// Convoy and trailer hand-over for Samen spelen (#1576, truck career). Two or more players drive their own orders in a convoy: staying close
// together pays a bonus to each of them, and a player can hand his trailer over to another one on the road: the one who delivers gets the pay of the
// rest of the way, the one who handed over the pay of the distance he drove. Pure rules on plain objects: no DOM, no THREE, no clock, no storage,
// no network (the messages are built here and sent by coopbijbaan.js / the EXTRA channel); scripts/coop/vrachtkonvooi_test.mjs.
//
// Samen spelen (ADR 0069, nothing host-only): everyone is equal. A convoy has a lead, but the lead is only the one who started it: when he leaves,
// the next one in the order of joining leads, and it goes on. Each player keeps his own order, rank and money; the bonus and the hand-over pay land in
// each player's own wallet and count once (the ledger keys are `orderId:leg`, like coopbeloning.js), also when a message arrives twice. The world
// state (where the convoy members are, who pulls which trailer) is the same for everybody; the progress and the reward are per player.
import { readOrder } from './vrachtbeurs.js';

const getal = (v) => (Number.isFinite(v) ? v : 0);
const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);

export const CONVOY_R = 70;              // m: members closer than this to the nearest other member are "together"
export const SPEED_TOL = 5;              // m/s: and drive about the same speed (so a parked mate does not count)
export const MAX_MEMBERS = 4;
export const BONUS_MAX = 0.12;           // of the order price, at 100 percent together
export const MIN_TOGETHER_S = 30;        // below this no bonus
export const HANDOVER_R = 15;            // m: the receiver must be this close to the trailer
export const HANDOVER_MAX_SPEED = 1.5;   // m/s: and the one who hands over must stand still

export function newConvoy(id, leadSlot) {
  return { id: String(id).slice(0, 30), members: [{ slot: leadSlot | 0, orderId: '', togetherS: 0, drivenS: 0 }], closed: false };
}
export const isMember = (cv, slot) => cv.members.some((m) => m.slot === (slot | 0));
export const leadOf = (cv) => (cv.members[0] ? cv.members[0].slot : null);

export function join(cv, slot, orderId = '') {
  const s = slot | 0;
  if (cv.closed) return { ok: false, reason: 'Het konvooi is al vertrokken en gesloten.' };
  if (isMember(cv, s)) return { ok: false, reason: 'Je rijdt al mee.' };
  if (cv.members.length >= MAX_MEMBERS) return { ok: false, reason: 'Het konvooi zit vol.' };
  cv.members.push({ slot: s, orderId: String(orderId).slice(0, 80), togetherS: 0, drivenS: 0 });
  return { ok: true };
}
// A member leaves or drops out: the next in line leads. Returns the new lead (or null when the convoy is empty and thus over).
export function leave(cv, slot) {
  cv.members = cv.members.filter((m) => m.slot !== (slot | 0));
  return leadOf(cv);
}

// One step: `pos` = { [slot]: { x, y, speed } }. Each member that drives and has a driving mate nearby gets togetherS; everyone who drives gets drivenS.
export function tick(cv, pos, dt) {
  const step = clamp(getal(dt), 0, 5);
  for (const m of cv.members) {
    const p = pos && pos[m.slot];
    if (!p || Math.abs(getal(p.speed)) < 1) continue;
    m.drivenS += step;
    const mate = cv.members.some((o) => {
      if (o.slot === m.slot) return false;
      const q = pos[o.slot];
      return q && Math.abs(getal(q.speed)) >= 1 && Math.hypot(getal(q.x) - getal(p.x), getal(q.y) - getal(p.y)) <= CONVOY_R && Math.abs(getal(q.speed) - getal(p.speed)) <= SPEED_TOL;
    });
    if (mate) m.togetherS += step;
  }
  if (cv.members.some((m) => m.drivenS >= 5)) cv.closed = true; // once someone drives off, no one joins any more
}

// The bonus of a member on the price of his own order: scaled by the share of his driving time spent together, nothing below MIN_TOGETHER_S.
export function bonus(cv, slot, price) {
  const m = cv.members.find((x) => x.slot === (slot | 0));
  if (!m || m.togetherS < MIN_TOGETHER_S || !(m.drivenS > 0)) return 0;
  return Math.round(Math.max(0, getal(price)) * BONUS_MAX * clamp(m.togetherS / m.drivenS, 0, 1));
}

// --- trailer hand-over -----------------------------------------------------------------------------------------------------------------------------

// Whether player `from` may hand his trailer to `to`: both stand close, the giver stands still, the order is valid and not handed over twice in a row
// by the same leg. `job` = { order, doneFrac (0..1 of the distance driven), leg }.
export function canHandOver(job, giver, receiver) {
  const o = job && readOrder(job.order);
  if (!o) return { ok: false, reason: 'Geen oplegger om over te dragen.' };
  if (!giver || !receiver) return { ok: false, reason: 'De ander is niet in de buurt.' };
  if (Math.abs(getal(giver.speed)) > HANDOVER_MAX_SPEED) return { ok: false, reason: 'Sta stil om de oplegger over te dragen.' };
  if (Math.hypot(getal(giver.x) - getal(receiver.x), getal(giver.y) - getal(receiver.y)) > HANDOVER_R) return { ok: false, reason: 'De ander staat te ver weg.' };
  if (getal(job.leg) >= 4) return { ok: false, reason: 'Deze oplegger is al vaak overgedragen.' };
  return { ok: true, reason: '' };
}

// The hand-over: the receiver takes over the order for the rest. Returns the new job for the receiver and the split of the price: `giverShare`
// is the part for the one who drove (half of the done fraction, so the one who still has to deliver is not worse off), the rest goes to the receiver
// when he delivers. The legs are chained: leg n+1 carries what is left of the price.
export function handOver(job, giverSlot, receiverSlot) {
  const o = readOrder(job.order);
  const done = clamp(getal(job.doneFrac), 0, 1);
  const left = clamp(getal(job.priceLeft) || o.price, 0, o.price);
  const giverShare = Math.round(left * done * 0.5);
  return {
    giver: { slot: giverSlot | 0, key: `${o.id}:${getal(job.leg) | 0}`, share: giverShare },
    receiver: { slot: receiverSlot | 0, job: { order: o, doneFrac: 0, leg: (getal(job.leg) | 0) + 1, priceLeft: left - giverShare } },
  };
}

// The pay of the one who delivers: what is left of the price (priceLeft) instead of the whole price, so the two shares together are never more than the price.
export const deliverShare = (job) => { const o = readOrder(job && job.order); return o ? clamp(getal(job.priceLeft) || o.price, 0, o.price) : 0; };

// --- the ledger: a payment counts once ----------------------------------------------------------------------------------------------------------------
export const newLedger = () => ({ paid: {} });
export function payOnce(ledger, key, euro) {
  if (!ledger || typeof key !== 'string' || ledger.paid[key]) return 0;
  const e = Math.max(0, Math.round(getal(euro)));
  ledger.paid[key] = e;
  return e;
}

// --- messages (EXTRA channel): small, validated on arrival -----------------------------------------------------------------------------------------------
export const msgJoin = (cv, slot) => ({ k: 'vk', f: 'join', id: cv.id, s: slot | 0 });
export const msgLeave = (cv, slot) => ({ k: 'vk', f: 'leave', id: cv.id, s: slot | 0 });
export const msgHand = (orderId, from, to, leg) => ({ k: 'vk', f: 'hand', o: String(orderId).slice(0, 80), a: from | 0, b: to | 0, l: getal(leg) | 0 });
export function readMsg(m) {
  if (!m || m.k !== 'vk' || typeof m.f !== 'string') return null;
  if (m.f === 'join' || m.f === 'leave') return typeof m.id === 'string' && Number.isInteger(m.s) && m.s >= 0 && m.s < 16 ? { f: m.f, id: m.id.slice(0, 30), s: m.s } : null;
  if (m.f === 'hand') return typeof m.o === 'string' && Number.isInteger(m.a) && Number.isInteger(m.b) && m.a !== m.b && m.a >= 0 && m.b >= 0 && m.a < 16 && m.b < 16 ? { f: 'hand', o: m.o.slice(0, 80), a: m.a, b: m.b, l: clamp(m.l | 0, 0, 9) } : null;
  return null;
}
