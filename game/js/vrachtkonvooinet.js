// The transport of the truck convoy and the trailer hand-over (#1576): the rules are in vrachtkonvooi.js (pure), this file sends the messages over the
// existing JSON event channel of Samen spelen (coopnet.js handleEvent, body.k === 'vk') and keeps the small state on the world. No new binary format and
// no existing message changed: a client from before does not know 'vk' and ignores it (handleEvent returns false).
//
// Nothing here is host-only (ADR 0069): the owner of a convoy is whoever started it, a guest or the one who opened the game; the host only relays a guest's
// message to another guest and puts the REAL sender in `from` (what a guest says about himself does not count). Every player books his own side in his
// own wallet, once per key (vrachtstaat.js payOnceOnce, so a repeated message after a reconnect gives nothing twice) and remembers it in his own save.
//
// Messages (a): nodig (owner to a player: join my convoy?), antwoord (yes or no), welkom (owner to a member, with the member list), leden (the list to
// all members), weg (a member leaves), stop (the convoy ends), hand (a trailer offered to a player), handja (accepted), handnee (refused).
// scripts/coop/vrachtkonvooi_test.mjs.
import { noteMoney } from './finance.js';
import { jnAntwoord } from './jnvraag.js';
import { sessionTransport } from './bezitnet.js';
import * as K from './vrachtkonvooi.js';
import { readOrder } from './vrachtbeurs.js';
import { vracht, acceptTakeover, payOnceOnce } from './vrachtstaat.js';

export const RATE_BURST = 16;
export const RATE_PER_S = 2;
export const ASK_S = 20;                  // seconds to say J or N, as in every question of Samen spelen
const clock = (w) => (w && Number.isFinite(w.time) ? w.time : 0);
const mySlot = (w) => (w.coopNet && w.coopNet.role === 'client' && w.coopNet.session ? w.coopNet.session.slot : 0);
const nameOf = (w, slot) => { const r = Array.isArray(w.coopRoster) ? w.coopRoster.find((x) => x && x.slot === slot) : null; return String((r && (r.naam || r.name)) || `Speler ${slot}`).slice(0, 24); };
const say = (w, text, s = 4) => { if (w.addMessage) w.addMessage(text, s); };

// Send to one slot: the host directly, a guest via the host (field `to`); the host adds the real sender.
function send(w, to, body) {
  const t = sessionTransport(w);
  if (!t || !Number.isInteger(to) || to === mySlot(w)) return false;
  if (t.role === 'host') { t.toGuest(to, { k: 'vk', ...body, from: 0 }); return true; }
  t.toHost({ k: 'vk', ...body, to });
  return true;
}

// --- my convoy (w.vkConvoy: the one I am in, as owner or as member), questions (w.vkAsk), offers (w.vkOffer) -------------------------------------------

// Start a convoy (as owner) and ask the other players, or ask one slot.
export function convoyInvite(w, slots = null) {
  const t = sessionTransport(w);
  if (!t) return null;
  const me = mySlot(w);
  const cv = w.vkConvoy && !w.vkConvoy.closed ? w.vkConvoy : (w.vkConvoy = K.newConvoy(`k${me}-${(w.vkCount = (w.vkCount || 0) + 1)}`, me));
  w.vkOwner = me;
  const list = Array.isArray(slots) ? slots : (t.role === 'host' ? t.guests() : (w.coopRoster || []).map((r) => r && r.slot).filter((s) => Number.isInteger(s) && s !== me));
  for (const s of list) send(w, s, { a: 'nodig', cv: cv.id });
  return cv;
}
// Answer a question ("Meerijden in het konvooi van X?").
export function convoyAnswer(w, yes) {
  const q = w.vkAsk;
  if (!q) return false;
  w.vkAsk = null;
  send(w, q.owner, { a: 'antwoord', cv: q.cv, ja: yes === true });
  if (yes === true) w.vkJoined = { cv: q.cv, owner: q.owner, members: [q.owner, mySlot(w)] };
  return true;
}
export function convoyLeave(w) {
  const j = w.vkJoined;
  if (j) { send(w, j.owner, { a: 'weg', cv: j.cv }); w.vkJoined = null; }
  if (w.vkConvoy && w.vkOwner === mySlot(w)) convoyStop(w);
}
export function convoyStop(w) {
  const cv = w.vkConvoy;
  if (!cv) return;
  for (const m of cv.members) if (m.slot !== mySlot(w)) send(w, m.slot, { a: 'stop', cv: cv.id });
  w.vkConvoy = null;
}
// The convoy this player is in (owned or joined) as a list of slots including himself, or [].
export function convoyMembers(w) {
  if (w.vkConvoy && !w.vkConvoy.closed || (w.vkConvoy && w.vkConvoy.members.length > 1)) return w.vkConvoy.members.map((m) => m.slot);
  if (w.vkJoined) return w.vkJoined.members.slice();
  return [];
}

// Every frame: a question expires as no, J or N answers; the convoy clock runs on the positions of the players (world.players, spelersregister.js).
export function convoyTick(w, dt = 0) {
  const nu = clock(w);
  const q = w.vkAsk;
  if (q) {
    if (nu - q.since >= ASK_S) w.vkAsk = null;
    else if (!w.paused && !w.uiPaused && !w.coopUitnodiging) { const a = jnAntwoord(w, 'vk-nodig'); if (a) convoyAnswer(w, a === 'j'); }
  }
  const o = w.vkOffer;
  if (o && nu - o.since >= ASK_S) { send(w, o.from, { a: 'handnee', o: o.order.id, leg: o.leg }); w.vkOffer = null; } // de gever hoort dat het aanbod verliep
  if (w.vkGiven && nu - w.vkGiven.since >= ASK_S + 10) w.vkGiven = null; // een aanbod blijft niet eeuwig open staan
  if (o && w.vkOffer && !w.paused && !w.uiPaused && !w.coopUitnodiging) { const a = jnAntwoord(w, 'vk-hand'); if (a) trailerAnswer(w, a === 'j'); }
  // my own bonus clock: the members' speed from the position change between two frames
  const list = convoyMembers(w);
  if (list.length < 2 || !Array.isArray(w.players)) return;
  const pos = {}, last = w.vkLast || (w.vkLast = {});
  for (const r of w.players) {
    if (!list.includes(r.slot) || !Number.isFinite(r.x)) continue;
    const prev = last[r.slot];
    const speed = prev && dt > 0 ? Math.hypot(r.x - prev.x, r.y - prev.y) / dt : 0;
    last[r.slot] = { x: r.x, y: r.y };
    pos[r.slot] = { x: r.x, y: r.y, speed: Math.min(60, speed) };
  }
  if (!w.vkClock) w.vkClock = K.newConvoy('lokaal', mySlot(w));
  w.vkClock.members = list.map((s) => w.vkClock.members.find((m) => m.slot === s) || { slot: s, orderId: '', togetherS: 0, drivenS: 0 });
  K.tick(w.vkClock, pos, dt);
  w.vkSpeeds = Object.values(pos).map((p) => p.speed); // #1687: de konvooiklok van de eigen schermregel (lokaal, niets over het net)
}

// The bonus for my own run: the part of the price for the time driven together, once per order id. Zero outside a convoy or without a partner.
export function konvooiBonusVoorRit(w, price, orderId = '') {
  const cl = w.vkClock;
  if (!cl) return 0;
  const b = K.bonus(cl, mySlot(w), price);
  if (!(b > 0)) return 0;
  // de sleutel hoort bij DEZE rit (rittenteller), niet alleen bij de opdracht: dezelfde opdracht opnieuw rijden betaalt weer (audit 13-12)
  const euro = payOnceOnce(`konvooi:${orderId}:r${vracht().runs | 0}`, b);
  return euro;
}
// After a run the clock starts again (the convoy itself stays as long as the players want it).
export function konvooiRitEinde(w) { if (w.vkClock) w.vkClock = null; w.vkSpeeds = null; }
export const convoySnelheden = (w) => (w && w.vkClock && Array.isArray(w.vkSpeeds) ? w.vkSpeeds : null);

// --- hand over a trailer -----------------------------------------------------------------------------------------------------------------------------
// Offer my trailer (the order of my run) to another player. `job` = { order, doneFrac, leg, priceLeft }; `giver` and `receiver` positions come from the register.
export function trailerOffer(w, slot, job) {
  const reg = Array.isArray(w.players) ? w.players : [];
  const me = reg.find((r) => r.lokaal), you = reg.find((r) => r.slot === slot);
  const speed = Number.isFinite(job && job.speed) ? job.speed : 0;
  if (w.vkGiven) { say(w, 'Je hebt al een aanbod open. Wacht op het antwoord.', 3); return false; } // een tweede aanbod zou het eerste overschrijven: dan krijgt de gever zijn deel niet en wordt de opdracht twee keer afgeleverd
  const ok = K.canHandOver(job, me ? { x: me.x, y: me.y, speed } : null, you ? { x: you.x, y: you.y } : null);
  if (!ok.ok) { say(w, ok.reason, 3); return false; }
  const h = K.handOver(job, mySlot(w), slot);
  w.vkGiven = { key: `${h.giver.key}:r${vracht().runs | 0}`, share: h.giver.share, to: slot, orderId: job.order.id, since: clock(w) };
  send(w, slot, { a: 'hand', o: job.order, left: h.receiver.job.priceLeft, leg: h.receiver.job.leg });
  say(w, `Je biedt ${nameOf(w, slot)} je oplegger aan.`, 3);
  return true;
}
export function trailerAnswer(w, yes) {
  const o = w.vkOffer;
  if (!o) return false;
  w.vkOffer = null;
  if (yes === true) {
    acceptTakeover(o.order, o.left, o.leg, o.from);
    say(w, 'Je neemt de oplegger over bij je volgende rit.', 4);
  }
  send(w, o.from, { a: yes === true ? 'handja' : 'handnee', o: o.order.id, leg: o.leg });
  return true;
}

// --- messages --------------------------------------------------------------------------------------------------------------------------------------
const buckets = new WeakMap();
function rateOk(w, slot, now) {
  let m = buckets.get(w); if (!m) buckets.set(w, (m = new Map()));
  let b = m.get(slot); if (!b) m.set(slot, (b = { tokens: RATE_BURST, last: now }));
  b.tokens = Math.min(RATE_BURST, b.tokens + Math.max(0, now - b.last) * RATE_PER_S); b.last = now;
  if (b.tokens < 1) return false;
  b.tokens -= 1; return true;
}

// A 'vk' message from handleEvent. van: the slot of the sender (0 = the host itself). Returns true when the message is ours.
export function convoyEvent(w, body, van) {
  if (!body || body.k !== 'vk' || typeof body.a !== 'string') return false;
  const t = sessionTransport(w);
  if (!t) return false;
  if (t.role === 'host') {
    if (!(van >= 1)) return true;
    if (!rateOk(w, van, clock(w))) return true; // één klok: world.time (bij 0 gaf Date.now() een emmer die nooit meer vulde)
    const to = Number.isInteger(body.to) ? body.to : null;
    if (to === null) return true;
    const copy = { ...body }; delete copy.to;
    if (to !== 0) { if (t.guests().includes(to) && to !== van) t.toGuest(to, { ...copy, from: van }); return true; }
    return handle(w, { ...copy, from: van });
  }
  if (!Number.isInteger(body.from)) return true;
  return handle(w, body);
}

function broadcastMembers(w) {
  const cv = w.vkConvoy;
  if (!cv) return;
  const list = cv.members.map((m) => m.slot);
  for (const s of list) if (s !== mySlot(w)) send(w, s, { a: 'leden', cv: cv.id, m: list });
}

function handle(w, b) {
  const from = b.from, now = clock(w), me = mySlot(w);
  switch (b.a) {
    case 'nodig': { // someone asks: ride in my convoy?
      if (typeof b.cv !== 'string' || w.vkAsk || w.vkJoined) return true;
      w.vkAsk = { cv: b.cv.slice(0, 30), owner: from, since: now };
      say(w, `${nameOf(w, from)} vraagt: meerijden in zijn konvooi? {J} of {N}.`, ASK_S);
      return true;
    }
    case 'antwoord': { // only the owner of this convoy listens
      const cv = w.vkConvoy;
      if (!cv || cv.id !== b.cv || w.vkOwner !== me) return true;
      if (b.ja === true) { const r = K.join(cv, from); if (r.ok) { say(w, `${nameOf(w, from)} rijdt mee.`, 3); send(w, from, { a: 'welkom', cv: cv.id }); broadcastMembers(w); } else send(w, from, { a: 'stop', cv: cv.id }); }
      return true;
    }
    case 'welkom': { const j = w.vkJoined; if (j && j.cv === b.cv && j.owner === from) say(w, 'Je rijdt mee in het konvooi.', 3); return true; }
    case 'leden': {
      const j = w.vkJoined;
      if (!j || j.cv !== b.cv || j.owner !== from || !Array.isArray(b.m)) return true;
      j.members = b.m.filter((s) => Number.isInteger(s) && s >= 0 && s < 16).slice(0, K.MAX_MEMBERS);
      return true;
    }
    case 'weg': { const cv = w.vkConvoy; if (cv && cv.id === b.cv) { const lead = K.leave(cv, from); if (lead === null) w.vkConvoy = null; else broadcastMembers(w); } return true; }
    case 'stop': { const j = w.vkJoined; if (j && j.cv === b.cv && j.owner === from) { w.vkJoined = null; say(w, 'Het konvooi is afgelopen.', 3); } return true; }
    case 'hand': { // a trailer offered to me: J or N
      const order = readOrder(b.o);
      if (!order) return true;
      if (w.vkOffer) { send(w, from, { a: 'handnee', o: order.id, leg: b.leg | 0 }); return true; } // ik heb al een aanbod open: de gever hoort het
      w.vkOffer = { order, left: Math.max(0, Math.min(order.price, Math.round(Number(b.left)) || order.price)), leg: Math.max(0, Math.min(9, b.leg | 0)), from, since: now };
      say(w, `${nameOf(w, from)} biedt je een oplegger aan (${order.what}, nog €${w.vkOffer.left}). {J} of {N}.`, ASK_S);
      return true;
    }
    case 'handja': { // my offer was accepted: I book my share once and stop hauling that order
      const g = w.vkGiven;
      if (!g || g.to !== from || g.orderId !== b.o) return true;
      w.vkGiven = null;
      const euro = payOnceOnce(g.key, g.share);
      if (euro > 0) { noteMoney('Vracht'); w.money = (w.money || 0) + euro; if (w.coopNet && w.coopNet.role === 'client') w.coopVerdiend = (w.coopVerdiend || 0) + euro; say(w, `Oplegger overgedragen: €${euro} voor je stuk van de rit.`, 4); }
      w.vrachtOverdragen = { orderId: b.o };
      return true;
    }
    case 'handnee': { const g = w.vkGiven; if (g && g.to === from && g.orderId === b.o) { w.vkGiven = null; say(w, `${nameOf(w, from)} neemt de oplegger niet over.`, 3); } return true; }
    default: return true;
  }
}

// A player left the session: he is out of my convoy; when the owner leaves, the convoy ends for the others and each goes on with his own run.
export function convoyPlayerLeft(w, slot) {
  if (w.vkConvoy) { const lead = K.leave(w.vkConvoy, slot); if (w.vkConvoy.members.length < 2) { /* alone: the convoy stays but pays nothing */ } else broadcastMembers(w); void lead; }
  const j = w.vkJoined;
  if (j && j.owner === slot) { w.vkJoined = null; say(w, 'Het konvooi is afgelopen.', 3); }
  else if (j) j.members = j.members.filter((s) => s !== slot);
  if (w.vkOffer && w.vkOffer.from === slot) w.vkOffer = null;
  if (w.vkGiven && w.vkGiven.to === slot) w.vkGiven = null;
}
export function convoyReset(w) { w.vkConvoy = null; w.vkJoined = null; w.vkAsk = null; w.vkOffer = null; w.vkGiven = null; w.vkClock = null; w.vkSpeeds = null; w.vkLast = null; w.vkOwner = null; }
