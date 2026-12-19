// Goods between careers in the running game (#1379): the glue between freightchain.js (pure) and the stores of this player. The carrier's hold and chains live in bezit.x.chain (per player, #429);
// the shipper's and the consignee's goods are the stock of their snack van (snackhandel.speler), the same trader the snack trade uses. Messages are the ones of loopbaanhandel.js over the
// existing channel (bezitnet 'snack-handel', ids start with k-). Every player does everything locally: a guest and the host are equal, nobody needs to be the host (ADR 0069).
import { noteMoney } from './finance.js';
import { crewBoek } from './loopbaansamennet.js';     // een bemanning of wagenpark deelt de teambonus van een levering (loopbaansamen.js)
import * as L from './bezitlive.js';
import * as FC from './freightchain.js';
import * as HD from './snackhandel.js';
import * as LH from './loopbaanhandel.js';
import * as SN from './snackvan.js';
import { GOODS } from './deliveries.js';

const incoming = {};                       // offers of this session that this player did not answer yet (leg 1 for a carrier, leg 2 for a consignee)
let send = () => false;
export const setSend = (fn) => { send = typeof fn === 'function' ? fn : () => false; };
export const isChainId = (id) => typeof id === 'string' && FC.ID_RE.test(id.replace(/-\d+$/, ''));

const money = (w) => (Number.isFinite(w && w.money) ? w.money : 0);
const store = () => L.chainState();
const van = (w) => { const S = L.snackState(); return HD.speler(S.hd, S, money(w)); };
const hold = (w) => FC.carrierOf(store(), money(w));
// Run a step with a copy of the money; the difference goes on the real wallet (like snacklive.metHandel).
function booked(w, P, fn) {
  const before = P.money, r = fn(P), d = P.money - before;
  if (d > 0) { noteMoney('Verkoop'); w.money += d; } else if (d < 0) { noteMoney('Winkels'); w.money += d; }
  L.markeer();
  return r;
}
function afterCarrier(w, P) {
  const a = FC.advance(P, store());
  for (const u of a.uit) send({ ...u.bericht, to: u.to });
  for (const b of a.betaal) { noteMoney('Vracht'); w.money += b.geld; if (w.crew) crewBoek(w, b.id, b.geld); }   // wie met een bemanning of wagenpark vaart krijgt zijn deel van de teambonus, per speler
  if (a.betaal.length && w.addMessage) w.addMessage(`Vrachtloon voor de levering: €${a.betaal.reduce((s, b) => s + b.geld, 0)}.`, 5);
}

// ---- as shipper ----
export function offer(w, to, good, kg) {
  const id = `k-${(L.calToday() % 1296).toString(36)}${Math.abs(Math.floor(kg * 31 + to * 131)) % 9973}${Object.keys(L.snackState().hd.journaal).length}`;
  const r = booked(w, van(w), (P) => FC.offerLoad(P, { id, good, amount: kg }));
  if (!r.ok) return { ok: false, why: r.why, text: r.why === 'te-weinig' ? 'Zo veel heb je niet in de wagen.' : 'Dat kan niet.' };
  if (!send({ ...r.bericht, to })) { delete L.snackState().hd.aanbod[r.bericht.id]; return { ok: false, why: 'geen-verbinding', text: 'Die speler is er niet.' }; }
  return { ok: true, id, text: 'De lading is aangeboden. Het gaat pas door als de vervoerder ja zegt.' };
}
// ---- as carrier (needs the water or truck career; the caller checks) ----
export function takeLoad(w, id, kind, consignee, fee, vaart = false) {
  const P = hold(w);
  const r = booked(w, P, (p) => FC.acceptLoad(p, store(), incoming, id, { kind, consignee, fee, vaart }));
  if (!r.ok) return { ok: false, why: r.why, text: r.why === 'te-weinig-geld' ? 'Je hebt niet genoeg geld voor de lading.' : 'Dat kan niet.' };
  send({ ...r.bericht, to: r.to });
  return { ok: true, text: 'Je hebt ja gezegd. Zodra de lading in het ruim ligt, ga je ermee op pad.' };
}
export function reroute(w, id, consignee) {
  const P = hold(w), r = FC.reroute(P, store(), id, consignee);
  if (r.ok) afterCarrier(w, P);
  L.markeer();
  return r;
}
// De overtocht van een lading die je zelf vaart is klaar (sidejob_binnenvaart): de lading gaat naar de ontvanger, het vrachtloon volgt bij zijn betaling.
export function varenKlaar(w, id) {
  const c = hold(w), r = FC.varenKlaar(store(), id);
  if (r.ok) afterCarrier(w, c);
  L.markeer();
  return r;
}
export const teVaren = () => FC.teVaren(store());
// A carrier refuses an incoming leg-1 offer, or a consignee a leg-2 offer: nothing moved, the other side is told.
export function refuse(w, id) {
  const r = HD.weigerInkomend(incoming, id);
  if (r.ok) send({ ...r.bericht, to: r.to });
  return r.ok ? { ok: true, text: 'Aanbod afgewezen.' } : { ok: false, text: 'Dat aanbod is er niet meer.' };
}
// ---- as consignee ----
export function takeDelivery(w, id) {
  const r = booked(w, van(w), (P) => HD.accepteer(P, incoming, id, SN.FARM_STOCK_MAX));
  if (!r.ok) return { ok: false, why: r.why, text: r.why === 'te-weinig-geld' ? 'Je hebt niet genoeg geld voor de lading.' : r.why === 'vol' ? 'Zo veel past er niet meer in je wagen.' : 'Dat kan niet.' };
  send({ ...r.bericht, to: r.to });
  return { ok: true, text: 'Je hebt ja gezegd. Zodra de lading er is, betaal je en staat ze in je wagen.' };
}

// A message with an id k-... from `msg.from` (snacklive.handelOntvang hands it over). Whichever trader knows the id answers; a new offer goes by leg: 1 to the carrier, later to the consignee.
export function receive(msg, w) {
  if (!msg || !HD.OPS.includes(msg.op) || !isChainId(msg.id)) return { ok: false };
  const leg1 = /-1$/.test(msg.id), c = hold(w), s = van(w);
  const knows = (P) => !!(P.aanbod[msg.id] || P.journaal[msg.id] || P.journaal[`${msg.id}@${msg.from}`]);
  const P = msg.op === 'aanbod' ? (leg1 ? c : s) : knows(c) ? c : s;
  const r = booked(w, P, (p) => HD.verwerk(p, incoming, msg, msg.from));
  for (const u of r.uit) send({ ...u.bericht, to: u.to });
  afterCarrier(w, hold(w));
  if (r.tekst === 'aanbod' && incoming[msg.id]) incoming[msg.id].naam = String(msg.naam || 'Een medespeler').slice(0, 24);
  return { ok: true, tekst: r.tekst };
}
export function dropout(w, slot) {
  for (const [id, a] of Object.entries(incoming)) if (a.van === slot) delete incoming[id];
  const c = hold(w), a = FC.dropout(c, store(), slot), b = LH.weggevallen(van(w), slot);
  afterCarrier(w, c); L.markeer();
  return a + b;
}
export function rejoin(w, slot) {
  for (const m of [...FC.reopen(hold(w), slot), ...FC.reopen(van(w), slot)]) send({ ...m, to: slot });
}
// For the screen: the chains of the carrier, the offers waiting for an answer and the hold.
export function view() {
  const st = store();
  return {
    chains: FC.overview(st), hold: Object.entries(st.hold).map(([good, amount]) => ({ good, amount, label: (GOODS[good] || { label: good }).label })),
    waiting: Object.entries(incoming).map(([id, a]) => ({ id, van: a.van, goed: a.goed, aantal: a.aantal, prijs: a.prijs, naam: a.naam || '', leg: /-1$/.test(id) ? 'laden' : 'ontvangen' })),
  };
}
