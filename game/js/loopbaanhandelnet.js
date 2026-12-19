// Handel tussen spelers over het net (#1380, deel 3): zaaigoed, mest, oogst en andere goederen van de ene speler naar de andere, met geld in twee kassen.
// De regels staan in loopbaanhandel.js (puur: reservering, betaling "onderweg" tot de verkoper bevestigt, herhaling bij wegvallen). Dit bestand is het transport en de koppeling met de wereld:
//   - de berichten gaan als gewone gebeurtenissen (k 'handel') over het bestaande JSON-kanaal van Samen spelen, net als 'crew' (loopbaansamennet.js): een oude client negeert ze, PROTO blijft 2;
//   - een speler heeft hier één handelaar: zijn geld is world.money (bij een gast ook world.coopVerdiend voor de save), zijn goederen staan in world.handelOpslag
//     ({ alles(): { goed: aantal }, zet(goed, aantal) }; de boerderij en de loopbanen koppelen hun eigen voorraad), en elke kant boekt alleen in zijn eigen opslag (#429);
//   - de host geeft alleen door (veld `to`) en zet de ECHTE afzender in `from`; wat een gast over zichzelf zegt telt niet. Niemand mag een ander iets laten betalen: betalen doet alleen de koper zelf.
// De koper bevestigt met J (neemt het aanbod) of N (laat het); geen antwoord is nee na 20 s. Wie wegvalt verliest niets: de reservering van de verkoper komt terug, wachtende goederen van de
// koper vervallen, en een betaling die onderweg was wordt herhaald (open) tot de verkoper afrekent, één keer per aanbod-id.
// Geen THREE en geen DOM. Test: scripts/coop/loopbaanhandel_net_test.mjs (echte sessie over TCP en met hostwissel); regels: scripts/loopbaanhandel_test.mjs.
import { sessionTransport } from './bezitnet.js';
import { earnMoney, chargeMoney } from './wallet.js'; // #1653: de schrijfpoort van world.money
import { devWarn } from './devwarn.js';
import * as H from './loopbaanhandel.js';
import { jnAntwoord } from './jnvraag.js';

export const AANBOD_S = 20;       // zo lang staat een aanbod open bij de koper; geen antwoord is nee
export const HERHAAL_S = 5;       // elke zoveel seconden herhaalt een koper de betalingen die nog niet bevestigd zijn
export const RATE_BURST = 20;
export const RATE_PER_S = 2;
const klok = (w) => (w && Number.isFinite(w.time) ? w.time : 0);
const eigenSlot = (w) => (w.coopNet && w.coopNet.role === 'client' && w.coopNet.session ? w.coopNet.session.slot : 0);
const naamVan = (w, slot) => { const r = Array.isArray(w.coopRoster) ? w.coopRoster.find((x) => x && x.slot === slot) : null; return String((r && (r.naam || r.name)) || `Speler ${slot}`).slice(0, 24); };

// De opslag van de goederen van deze speler; zonder koppeling een eigen voorraad in het geheugen (tests, en tot de boerderij zijn voorraad koppelt).
function opslag(w) {
  if (w.handelOpslag) return w.handelOpslag;
  const mem = w.handelVoorraad || (w.handelVoorraad = {});
  return { alles: () => ({ ...mem }), zet: (g, n) => { if (n > 0) mem[g] = n; else delete mem[g]; } };
}
function staat(w) {
  const t = sessionTransport(w);
  if (!t) return null;
  if (!w.handel) w.handel = { P: H.maakHandelaar(`s${eigenSlot(w)}`), aangeboden: null, vraag: null, t: 0 };
  w.handel.P.id = `s${eigenSlot(w)}`;
  return { t, h: w.handel };
}
// De handelaar krijgt voor één handeling de echte stand van geld en goederen en schrijft het resultaat meteen terug.
function metStand(w, h, f) {
  const o = opslag(w);
  h.P.money = Math.max(0, Math.floor(Number(w.money) || 0)); h.P.stock = { ...o.alles() };
  const geld0 = h.P.money, goed0 = { ...h.P.stock };
  const r = f(h.P);
  const verschil = h.P.money - geld0;
  if (verschil !== 0) {
    // #1653: de schrijfpoort; alleen verdiensten tellen bij een gast in world.coopVerdiend (de eigen save): een aankoop mag de teller niet onder nul trekken (audit 13-12)
    if (verschil > 0) earnMoney(w, verschil, 'trade'); else chargeMoney(w, -verschil, 'trade');
  }
  for (const g of new Set([...Object.keys(goed0), ...Object.keys(h.P.stock)])) if ((h.P.stock[g] || 0) !== (goed0[g] || 0)) o.zet(g, h.P.stock[g] || 0);
  return r;
}
function stuur(w, t, to, body) {
  if (!Number.isInteger(to)) return false;
  if (t.role === 'host') { if (to === 0) return false; t.toGuest(to, { k: 'handel', ...body, from: 0 }); return true; }
  t.toHost({ k: 'handel', ...body, to });
  return true;
}

// ---- de verkoper ----
// Bied een partner (plek) iets aan. Geeft het aanbod of null (te weinig goederen, een ongeldig bedrag of geen sessie).
export function handelBied(w, to, { id, goed, aantal, prijs }) {
  const s = staat(w);
  if (!s || !Number.isInteger(to) || to === eigenSlot(w)) return null;
  const aanbod = metStand(w, s.h, (P) => H.biedAan(P, { id: `${s.h.P.id}-${id}`, goed, aantal, prijs }));
  if (!aanbod) return null;
  s.h.aangeboden = s.h.aangeboden || {}; s.h.aangeboden[aanbod.id] = { to };
  stuur(w, s.t, to, aanbod);
  return aanbod;
}
export function handelTrekIn(w, id) { const s = staat(w); return !!s && metStand(w, s.h, (P) => H.trekIn(P, id)); }

// ---- de koper ----
export function handelNeem(w) {
  const s = staat(w), v = s && s.h.vraag;
  if (!v) return false;
  s.h.vraag = null;
  const r = metStand(w, s.h, (P) => H.neem(P, v.aanbod, v.van));
  if (!r) return false;
  stuur(w, s.t, v.van, r);
  return true;
}
export function handelWeiger(w) {
  const s = staat(w), v = s && s.h.vraag;
  if (!v) return false;
  s.h.vraag = null;
  return true;
}

// ---- berichten ----
const emmer = new WeakMap();
function rateOk(w, slot, nu) {
  let m = emmer.get(w); if (!m) emmer.set(w, (m = new Map()));
  let b = m.get(slot); if (!b) m.set(slot, (b = { tokens: RATE_BURST, last: nu }));
  b.tokens = Math.min(RATE_BURST, b.tokens + Math.max(0, nu - b.last) * RATE_PER_S); b.last = nu;
  if (b.tokens < 1) return false;
  b.tokens -= 1; return true;
}
export function handelEvent(w, body, van) {
  if (!body || body.k !== 'handel' || typeof body.a !== 'string' || typeof body.id !== 'string' || body.id.length > 40) return false;
  const t = sessionTransport(w);
  if (!t) return false;
  if (t.role === 'host') {
    if (!(van >= 1)) return true;
    if (!rateOk(w, van, klok(w))) return true;
    const to = Number.isInteger(body.to) ? body.to : null;
    if (to === null) return true;
    const kopie = { ...body }; delete kopie.to;
    if (to !== 0) { if (t.guests().includes(to) && to !== van) t.toGuest(to, { ...kopie, from: van }); return true; } // doorgeven met de echte afzender
    return verwerk(w, t, { ...kopie, from: van });
  }
  if (!Number.isInteger(body.from)) return true;
  return verwerk(w, t, body);
}
function verwerk(w, t, b) {
  const s = staat(w); if (!s) return true;
  const h = s.h, from = b.from;
  switch (b.a) {
    case 'aanbod': { // een medespeler biedt iets aan: J om te kopen, N om te laten
      if (h.vraag || !H.GOED_RE.test(String(b.goed))) return true;
      // een opslag die niet genoeg ruimte heeft (de erven van de boerderij): meteen nee, zodat niemand betaalt voor goederen die nergens heen kunnen
      { const o = opslag(w); if (typeof o.ruimte === 'function' && o.ruimte() < Math.floor(Number(b.aantal) || 0)) { stuur(w, t, from, { a: 'weiger', id: b.id }); if (w.addMessage) w.addMessage(`Het aanbod van ${naamVan(w, from)} (${b.aantal}x ${b.goed}) past niet in je opslag.`, 4); return true; } }
      h.vraag = { aanbod: { id: b.id, goed: String(b.goed), aantal: b.aantal, prijs: b.prijs }, van: from, sinds: klok(w) };
      if (w.addMessage) w.addMessage(`${naamVan(w, from)} biedt ${b.aantal}x ${b.goed} voor €${b.prijs}. {J} kopen, {N} laten.`, AANBOD_S);
      return true;
    }
    case 'neem': { // de verkoper: de eerste wint, de goederen gaan naar de reservering
      const l = metStand(w, h, (P) => H.levering(P, b, from));
      if (l) stuur(w, t, from, l); else stuur(w, t, from, { a: 'weiger', id: b.id });
      return true;
    }
    case 'levering': { // de koper: klopt wat er komt met wat hij koos, dan betaalt hij meteen
      const weiger = metStand(w, h, (P) => H.ontvang(P, b, from));
      if (weiger) { stuur(w, t, from, weiger); return true; }
      const bet = metStand(w, h, (P) => H.betaal(P, b.id));
      if (bet) { stuur(w, t, from, bet); if (bet.a === 'betaald' && w.addMessage) w.addMessage(`Gekocht: ${b.aantal}x ${b.goed} voor €${b.prijs}.`, 3.5); }
      if (bet && bet.a === 'weiger') { stuur(w, t, from, bet); if (w.addMessage) w.addMessage('Te weinig geld voor deze aankoop.', 3.5); }
      return true;
    }
    case 'betaald': { // de verkoper rekent af (een herhaald bericht boekt niets opnieuw)
      const was = (h.P.journaal[b.id] || {}).fase;
      const bev = metStand(w, h, (P) => H.afrekenen(P, b, from));
      if (bev) { stuur(w, t, from, bev); if (was !== 'afgerekend' && w.addMessage) w.addMessage(`Verkocht voor €${b.prijs}.`, 3.5); }
      return true;
    }
    case 'weggevallen': { // de host meldt: deze plek is weg (alleen van de host, from 0); wat nog niet betaald was gaat terug
      if (from !== 0 || !Number.isInteger(b.slot)) return true;
      handelLeave(w, b.slot, true);
      return true;
    }
    case 'bevestig': metStand(w, h, (P) => H.bevestig(P, b)); return true;
    case 'weiger': { // de koper wil niet meer of heeft te weinig geld: de reservering komt terug
      metStand(w, h, (P) => { H.zetTerug(P, b.id, { heropen: false }); H.geefOp(P, b.id); });
      return true;
    }
    default: return true;
  }
}

// Elk frame (coopnet.js tickCoopNet): een aanbod verloopt als nee, J of N antwoordt, en onbevestigde betalingen worden herhaald.
export function handelTik(w, dt = 0) {
  const h = w.handel; if (!h) return;
  const nu = klok(w);
  if (h.vraag) {
    if (nu - h.vraag.sinds >= AANBOD_S) h.vraag = null;
    else {
      const inp = w.input;
      if (!(w.paused || w.uiPaused || w.coopUitnodiging || !inp || typeof inp.wasPressed !== 'function')) { const a = jnAntwoord(w, 'handel'); if (a === 'j') handelNeem(w); else if (a === 'n') handelWeiger(w); }
    }
  }
  h.t += dt;
  if (h.t < HERHAAL_S) return;
  h.t = 0;
  const t = sessionTransport(w); if (!t) return;
  const wie = new Set(Object.values(h.P.journaal).filter((j) => j.rol === 'koper' && j.fase === 'onderweg').map((j) => j.van));
  for (const ander of wie) for (const m of H.open(h.P, ander)) stuur(w, t, ander, m);
  // een reservering of een wachtende levering voor wie niet meer in de sessie is (het weggevallen-bericht kwam te vroeg of te laat): terugzetten
  const er = new Set((w.coopRoster || []).map((r) => r && r.slot).filter((x) => Number.isInteger(x)));
  if (er.size) for (const j of Object.values(h.P.journaal)) { const ander = j.rol === 'verkoper' ? j.met : j.van; if (Number.isInteger(ander) && !er.has(ander)) handelLeave(w, ander, true); }
}

// Iemand valt weg (coopnet.js onLeave): niets blijft hangen en niemand verliest iets (loopbaanhandel.js weggevallen).
export function handelLeave(w, slot, vanHost = false) {
  const h = w.handel;
  const t = sessionTransport(w);
  // de host kent de handel van twee gasten niet, maar de gast die met de weggevallene handelde wel: laat hem het weten
  if (!vanHost && t && t.role === 'host') for (const s of t.guests()) if (s !== slot) t.toGuest(s, { k: 'handel', a: 'weggevallen', id: '-', slot, from: 0 });
  if (!h) return 0;
  if (h.vraag && h.vraag.van === slot) h.vraag = null;
  return metStand(w, h, (P) => H.weggevallen(P, slot));
}
// Einde van de sessie: wat nog gereserveerd was komt terug bij de verkoper, wachtende goederen van de koper vervallen.
export function handelReset(w) {
  const h = w.handel; if (!h) return;
  try { metStand(w, h, (P) => { for (const j of Object.values(P.journaal)) if (j.rol === 'verkoper' && j.met !== undefined) H.weggevallen(P, j.met); for (const j of Object.values(P.journaal)) if (j.rol === 'koper' && j.van !== undefined) H.weggevallen(P, j.van); }); } catch (e) { devWarn('loopbaanhandelnet', e); }
  w.handel = null;
}
