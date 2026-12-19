// Goods that travel between careers (#1379): a farmer (or the snack van) sends goods, a ship or a truck carries them, another player receives them.
// Both ends are booked, nobody loses goods or money, and every step survives a dropout. Pure: no DOM, no network, no clock, no Math.random (scripts/freightchain_test.mjs).
//
// There is ONE trade protocol in the game (loopbaanhandel.js: offer, take, delivery, paid, confirm; see snackhandel.js for the snack van). A chain is nothing more than two of
// those trades in a row, with the carrier in the middle:
//   leg 1  the shipper OFFERS the goods to the carrier at their value; the carrier takes the offer and pays that value. The goods are now in the carrier's hold.
//   leg 2  the carrier OFFERS the same goods to the consignee at the same value; the consignee takes and pays. The goods are now in the consignee's own store.
// So the shipper is paid by the carrier, the carrier by the consignee, and the carrier makes no profit on the goods: the carrier's pay is the freight fee (`fee`), which the game pays
// from the contract (new money, like the team bonus) exactly once, when leg 2 is confirmed. Everything the game books, it books on the machine of the player it belongs to (#429);
// a guest and the host are equal (ADR 0069): the carrier may be anyone, so may the shipper and the consignee.
//
// Dropout: before the carrier paid, nothing moved. After leg 1 the goods are in the carrier's hold and stay there (saved): if the carrier drops, the hold is his and waits in his save;
// if the consignee drops after leg 2 was offered, the reservation goes back to the hold (loopbaanhandel.weggevallen) and the chain is 'stranded': the carrier may offer the goods
// to someone else (reroute) or keep them for the next contract. If the shipper drops before leg 1 was taken, the offer is withdrawn. A repeated message books nothing twice.
import * as LH from './loopbaanhandel.js';
import { accepteer as takeOffer } from './snackhandel.js';
import { isGood, GOODS } from './deliveries.js';

export const MAX_CHAINS = 12;
export const MAX_AMOUNT = 400;            // goods per chain (a "partij"); the per-contract tonnage of vaarvracht.js stays with the contract
export const MAX_FEE = 5000;
export const KINDS = Object.freeze(['water', 'truck']);
export const ID_RE = /^k-[A-Za-z0-9]{1,28}$/;       // chain ids start with k-, so a handler can tell a chain trade (k-<id>-<n>) from a snack trade
export const UNIT_VALUE = Object.freeze({ kg: 1.5, pcs: 6 });   // euro per kg or per piece (snackvan.FARM_CREDIT_PER_KG is 1.5 as well)
export const PHASES = Object.freeze(['offered', 'loaded', 'sent', 'delivered', 'stranded', 'cancelled']);
const DONE_MAX = 40;

export const legId = (id, n) => `${id}-${n}`;
const whole = (x, max) => (Number.isFinite(Number(x)) ? Math.max(0, Math.min(max, Math.floor(Number(x)))) : 0);
export const valueOf = (good, amount) => (isGood(good) ? Math.round(whole(amount, 1e6) * UNIT_VALUE[GOODS[good].unit]) : 0);
// What a haul pays the carrier when the screen proposes it: a flat part and a fifth of the value, never more than MAX_FEE (the contract of the career may set another fee).
export const feeFor = (value) => Math.min(MAX_FEE, 10 + Math.round(whole(value, 1e6) * 0.2));
const slotOk = (s) => Number.isInteger(s) && s >= 0 && s <= 63;

// ---- the store of a carrier: the hold, the chains and the open trades (goes in the save, bezit.x.chain) ----
export const newStore = () => ({ hold: {}, chains: {}, hd: { reserve: {}, wacht: {}, aanbod: {}, journaal: {} }, done: [] });
const HD_KEYS = ['reserve', 'wacht', 'aanbod', 'journaal'];
// Tolerant: rubbish falls away, a missing field is empty; to and fro gives the same. An old save has no chain store and gets an empty one.
export function normalizeStore(raw) {
  const s = newStore();
  if (!raw || typeof raw !== 'object') return s;
  for (const [g, a] of Object.entries(raw.hold || {})) if (isGood(g)) { const n = whole(a, 1e6); if (n > 0) s.hold[g] = n; }
  for (const [id, c] of Object.entries(raw.chains || {}).slice(0, MAX_CHAINS * 2)) {
    if (!ID_RE.test(id) || !c || !isGood(c.good) || !PHASES.includes(c.phase) || !KINDS.includes(c.kind)) continue;
    s.chains[id] = { id, good: c.good, amount: whole(c.amount, MAX_AMOUNT), value: whole(c.value, 1e6), fee: whole(c.fee, MAX_FEE), kind: c.kind, shipper: whole(c.shipper, 63), consignee: whole(c.consignee, 63), phase: c.phase, tries: whole(c.tries, 99), feePaid: c.feePaid === true, send: c.send === true, vaart: c.vaart === true && c.kind === 'water', gevaren: c.gevaren === true };
  }
  const hd = raw.hd && typeof raw.hd === 'object' ? raw.hd : {};
  for (const k of HD_KEYS) if (hd[k] && typeof hd[k] === 'object') s.hd[k] = JSON.parse(JSON.stringify(hd[k]));
  s.done = (Array.isArray(raw.done) ? raw.done : []).filter((x) => typeof x === 'string' && x.length <= 48).slice(-DONE_MAX);
  return s;
}
// The trader the loopbaanhandel functions work on: the stock IS the hold (the same object, so every step is in the store at once), the money is the player's money.
export const carrierOf = (store, money) => ({ id: 'ik', money: whole(money, 1e9), stock: store.hold, reserve: store.hd.reserve, wacht: store.hd.wacht, aanbod: store.hd.aanbod, journaal: store.hd.journaal });

// ---- the shipper: offer goods to a carrier. { ok, bericht } for the offer message (to the carrier) or { ok: false, why }. ----
// P is the shipper's trader (snackhandel.speler). `id` is a fresh chain id (k-...). The goods stay his until the carrier takes the offer.
export function offerLoad(P, { id, good, amount }) {
  const n = whole(amount, MAX_AMOUNT);
  if (!ID_RE.test(String(id)) || !isGood(good) || n < 1) return { ok: false, why: 'onbekend' };
  const m = LH.biedAan(P, { id: legId(id, 1), goed: good, aantal: n, prijs: valueOf(good, n) });
  if (!m) return { ok: false, why: (P.stock[good] || 0) < n ? 'te-weinig' : 'al-gedaan' };
  return { ok: true, bericht: { op: 'aanbod', id: m.id, goed: m.goed, aantal: m.aantal, prijs: m.prijs } };
}

// ---- the carrier ----
// Says yes to an incoming leg-1 offer (inkomend[legId(id,1)], as snackhandel.verwerk stores it) and decides at that moment where the goods go and what the haul pays.
// Needs the money for the goods (he buys them) and no more chains than MAX_CHAINS. { ok, bericht, to } or { ok: false, why }.
export function acceptLoad(P, store, inkomend, id, { kind, consignee, fee, vaart = false }) {
  const a = inkomend[legId(id, 1)];
  if (!ID_RE.test(String(id)) || !a) return { ok: false, why: 'onbekend' };
  if (!KINDS.includes(kind) || !slotOk(consignee) || consignee === a.van) return { ok: false, why: 'ontvanger' };
  if (Object.keys(store.chains).length >= MAX_CHAINS || store.chains[id]) return { ok: false, why: 'vol' };
  const r = takeOffer(P, inkomend, legId(id, 1), 1e9);
  if (!r.ok) return r;
  store.chains[id] = { id, good: a.goed, amount: a.aantal, value: a.prijs, fee: whole(fee, MAX_FEE), kind, shipper: a.van, consignee, phase: 'offered', tries: 0, feePaid: false, send: false, vaart: !!vaart && kind === 'water', gevaren: false };
  return r;
}
const leg2 = (c) => legId(c.id, 2 + c.tries);
// After every message: move the chains one step on. { uit: [{ bericht, to }], betaal: [{ id, geld }] }: offers to send to the consignee and the freight fees now due (each id once).
export function advance(P, store) {
  const uit = [], betaal = [];
  for (const c of Object.values(store.chains)) {
    const j1 = P.journaal[legId(c.id, 1)];
    if (c.phase === 'offered') {
      if (j1 && j1.rol === 'koper' && j1.fase === 'klaar') c.phase = 'loaded';
      else if (j1 && j1.fase === 'afgewezen') c.phase = 'cancelled';
    }
    // een lading die je zelf moet varen (c.vaart, #1376) gaat pas naar de ontvanger als de overtocht gevaren is (varenKlaar)
    if ((c.phase === 'loaded' && (!c.vaart || c.gevaren)) || (c.phase === 'stranded' && c.send)) {
      const m = LH.biedAan(P, { id: leg2(c), goed: c.good, aantal: c.amount, prijs: c.value });
      if (m) { c.phase = 'sent'; c.send = false; uit.push({ bericht: { op: 'aanbod', id: m.id, goed: m.goed, aantal: m.aantal, prijs: m.prijs }, to: c.consignee }); }
    }
    if (c.phase === 'sent') {
      const j2 = P.journaal[leg2(c)], o2 = P.aanbod[leg2(c)];
      if (j2 && j2.rol === 'verkoper' && j2.fase === 'afgerekend') {
        c.phase = 'delivered';
        if (!c.feePaid && c.fee > 0) { c.feePaid = true; betaal.push({ id: `chain:${c.id}`, geld: c.fee }); store.done = [...store.done, c.id].slice(-DONE_MAX); }
      } else if ((j2 && (j2.fase === 'teruggezet' || j2.fase === 'afgewezen')) || (!j2 && !o2)) c.phase = 'stranded';
    }
  }
  return { uit, betaal };
}
// The consignee fell away or said no: the carrier keeps the goods (they are in the hold) and may offer them to someone else. { ok } or { ok: false, why }.
export function reroute(P, store, id, consignee) {
  const c = store.chains[id];
  if (!c || c.phase !== 'stranded' || !slotOk(consignee)) return { ok: false, why: 'onbekend' };
  const o = P.aanbod[leg2(c)];
  if (o && o.fase === 'open') LH.trekIn(P, leg2(c));
  c.tries++; c.consignee = consignee; c.send = true;
  return { ok: true };
}
// Someone drops out: the loopbaanhandel part (reservation back, waiting goods gone) plus the chain. Returns the number of changed trades.
export function dropout(P, store, ander) {
  const n = LH.weggevallen(P, ander);
  for (const c of Object.values(store.chains)) {
    if (c.phase === 'offered' && c.shipper === ander) {
      const j = P.journaal[legId(c.id, 1)];
      if (!j || j.fase === 'afgewezen') c.phase = 'cancelled';
    }
    if (c.phase === 'sent' && c.consignee === ander) {
      const o = P.aanbod[leg2(c)];
      if (o && o.fase === 'open') LH.trekIn(P, leg2(c));
      const j = P.journaal[leg2(c)];
      if (!j || j.fase === 'teruggezet') c.phase = 'stranded';
    }
  }
  return n;
}
// At the next meeting: payments still unconfirmed, to send again (the receiver books them once).
export const reopen = (P, ander) => LH.open(P, ander).map((m) => ({ op: 'betaald', id: m.id, prijs: m.prijs }));

// What the screen shows: the chains with their phase and a short Dutch line.
export const PHASE_TEXT = Object.freeze({
  offered: 'De lading is aangeboden.', loaded: 'De lading ligt in het ruim.', sent: 'Onderweg naar de ontvanger.', delivered: 'Afgeleverd en betaald.',
  stranded: 'De ontvanger viel weg: de lading blijft in het ruim.', cancelled: 'Niet doorgegaan.',
});
// De overtocht van een lading die je zelf vaart is gevaren: de lading mag naar de ontvanger (advance stuurt hem bij de volgende stap). { ok } of { ok: false }.
export function varenKlaar(store, id) {
  const c = store.chains[id];
  if (!c || !c.vaart || c.phase !== 'loaded' || c.gevaren) return { ok: false };
  c.gevaren = true;
  return { ok: true };
}
// De ladingen die nog gevaren moeten worden, voor het contractscherm van de binnenvaart.
export const teVaren = (store) => Object.values(store.chains).filter((c) => c.vaart && c.phase === 'loaded' && !c.gevaren);
export const overview = (store) => Object.values(store.chains).map((c) => ({ id: c.id, good: c.good, amount: c.amount, kind: c.kind, phase: c.phase, vaart: !!c.vaart, text: c.vaart && c.phase === 'loaded' && !c.gevaren ? 'De lading ligt aan de kade: vaar haar met een binnenvaartschip naar de ontvanger.' : PHASE_TEXT[c.phase] }));
