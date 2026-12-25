// Samen spelen (#1708): de verhaalgroepen (storygroups.js) op het netwerk. Geen DOM; alleen een kleine adapter naar de hub, zodat alles zonder echt netwerk te testen is.
// Het netwerkknooppunt (wie de sessie opende) is hier alleen de doorgever: hij houdt de kopie van het register bij die de anderen ook krijgen, en elke speler kan
// hem overnemen (momentopname in coophostwissel.js). Er is geen hostrecht: elke speler nodigt uit, antwoordt, kiest "Mijn eigen verhaal" of "Samen met ..." voor zichzelf.
//
// Berichten (JSON-gebeurtenissen, het protocol en de codec blijven gelijk; een oudere client kent de soorten niet en negeert ze):
//   host -> allen   { k: 'vgroepen', v: 1, ...snapshot }     het hele register (klein), alleen bij een wijziging
//   gast -> host    { k: 'vgvraag', a: 'nodig', naar }        "Samen met ..." (uitnodiging aan een speler)
//                   { k: 'vgvraag', a: 'antwoord', ja, van }  J of N op een uitnodiging
//                   { k: 'vgvraag', a: 'eigen' }              "Mijn eigen verhaal"
//   host -> speler  { k: 'vgnodig', van, naam, sec }          je bent uitgenodigd: J of N (geen antwoord is nee)
//   host -> speler  { k: 'vgnodigklaar', van, ja }            de uitnodiger hoort je antwoord
// net: { roster: [{ slot, verbinding }], announce(body, slot?), nameOf(slot) }  (hub.roster.spelers en hub.announce)
import { createRegistry, join, groups, groupOf, invite, answer, goOwn, followMissionGroups, prune, tickInvites, registryEvent, readRegistryEvent, setAway, restore, renumber, setHub, INVITE_SEC, OWN_LABEL } from './storygroups.js';
import { expireScenes } from './groupscene.js';
import { jnKlaar } from './jnvraag.js';

export const NODIG_TEKST = {
  verlopen: (naam) => `De uitnodiging van ${naam || 'een medespeler'} is verlopen.`,
  vraag: (naam) => `${naam} wil samen met je spelen. {J} = ja, {N} = nee (geen antwoord is nee).`,
  ja: (naam) => `${naam} speelt nu samen met je.`,
  nee: (naam) => `${naam} wil liever zijn eigen verhaal volgen.`,
  eigen: OWN_LABEL,
};
const slotsOf = (net) => (net && Array.isArray(net.roster) ? net.roster : []);
const connected = (net) => slotsOf(net).filter((p) => p.verbinding !== 'lost').map((p) => p.slot);

export function ensureRegistry(world) { return world.verhaalGroepen || (world.verhaalGroepen = createRegistry()); }

// De host (het knooppunt) onderhoudt zijn kopie: nieuwe spelers beginnen met hun eigen verhaal, wie wegvalt houdt zijn plek, wie weg is gaat eruit.
// Geeft true als er iets veranderde en naar de spelers ging.
export function hostTick(world, net, nu = 0, missionGroups = [], own = () => null) {
  const reg = ensureRegistry(world);
  const all = slotsOf(net).map((p) => p.slot);
  applyRenumber(world, reg, net, nu);
  if (world.vgRenummer) return false; // de oude plekken zijn nog niet aan de nieuwe gekoppeld: niets aanmaken of opruimen met verkeerde nummers
  for (const p of slotsOf(net)) {
    if (!groupOf(reg, p.slot)) join(reg, p.slot, own(p.slot), nu, { together: true }); // de standaard: samen in één groep, zoals voorheen
    setAway(reg, p.slot, p.verbinding === 'lost');
  }
  prune(reg, all);
  followMissionGroups(reg, missionGroups, nu);
  for (const inv of tickInvites(reg, nu)) { const kl = { k: 'vgnodigklaar', van: inv.to, ja: false }; if (inv.from === 0 && net.local) net.local(kl); else net.announce(kl, inv.from); }
  expireScenes(reg, nu);
  if (world.vgGestuurd === reg.rev) return false;
  world.vgGestuurd = reg.rev;
  for (const s of connected(net)) if (s !== 0) net.announce(registryEvent(reg), s);
  return true;
}

// Een vraag van een speler (van = zijn slot; de host zelf is 0). Geeft true als er iets gebeurde.
export function hostMessage(world, net, body, van, nu = 0) {
  if (!body || body.k !== 'vgvraag' || !Number.isInteger(van)) return false;
  const reg = ensureRegistry(world);
  if (!groupOf(reg, van)) join(reg, van, null, nu);
  if (body.a === 'nodig') {
    const naar = Number(body.naar);
    if (!Number.isInteger(naar) || !connected(net).includes(naar)) return false;
    if (!groupOf(reg, naar)) join(reg, naar, null, nu);
    const inv = invite(reg, van, naar, nu);
    if (!inv) return false;
    const ev = { k: 'vgnodig', van, naam: net.nameOf ? net.nameOf(van) : '', sec: INVITE_SEC };
    if (naar === 0 && net.local) net.local(ev); else net.announce(ev, naar);
    return true;
  }
  if (body.a === 'antwoord') {
    const r = answer(reg, van, !!body.ja, Number.isInteger(body.van) ? body.van : null, nu);
    if (!r.ok) return false;
    const kl = { k: 'vgnodigklaar', van: van, ja: !!r.joined };
    if (r.from === 0 && net.local) net.local(kl); else net.announce(kl, r.from);
    return true;
  }
  if (body.a === 'eigen') { goOwn(reg, van, nu); return true; }
  return false;
}

// Een gast ontvangt het register van het knooppunt (alleen nieuwere standen gelden).
export function readEvent(world, body) {
  const next = readRegistryEvent(body, world.verhaalGroepen || null);
  const changed = next !== (world.verhaalGroepen || null);
  if (changed) world.verhaalGroepen = next;
  return changed;
}
// Een speler kiest voor zichzelf (geen hostrecht): de host voert het zelf uit, een gast stuurt het naar het knooppunt. send(body) = session.sendEvent.
export function playerAction(world, net, mySlot, body, send, nu = 0) {
  const b = { k: 'vgvraag', ...body };
  if (typeof send === 'function') return send(b) !== false;
  return hostMessage(world, net, b, mySlot, nu);
}
// De groepen voor het overzicht "Wie speelt wat" (samenoverzicht.js): het register is de bron.
export const overviewSource = (world) => world.verhaalGroepen || null;
// Een nieuwe knooppunt-speler leest de momentopname en gaat verder (hostwissel #439): de groepen blijven zoals ze waren.
// De plekken kunnen na de wissel anders genummerd zijn: `spelers` ([{ slot, wie }] uit de momentopname) en `nieuweHost` (zijn oude plek, hij wordt 0) laten
// hostTick de oude plekken op naam aan de nieuwe koppelen (renumber), zodra de anderen weer binnen zijn.
export const RENUMBER_WAIT_S = 12; // zo lang wachten op de anderen voor wie nog niet terug is uit de groepen valt
export function adoptSnapshot(world, snap, { spelers = [], nieuweHost = null, nu = 0 } = {}) {
  const reg = snap ? restore(snap) : null;
  if (!reg) return false;
  world.verhaalGroepen = reg; world.vgGestuurd = -1;
  const namen = {};
  for (const p of spelers || []) if (p && Number.isInteger(p.slot) && p.wie) namen[p.slot] = String(p.wie);
  world.vgRenummer = Object.keys(namen).length || nieuweHost != null ? { namen, host: Number.isInteger(nieuweHost) ? nieuweHost : null, t0: nu } : null;
  return groups(reg).length > 0;
}
function applyRenumber(world, reg, net, nu) {
  const r = world.vgRenummer;
  if (!r) return;
  const now = slotsOf(net).map((p) => p.slot);
  const map = {}, taken = new Set();
  if (r.host != null) { map[r.host] = 0; taken.add(0); }
  const oldSlots = Object.keys(r.namen).map(Number).filter((s) => s !== r.host);
  for (const o of oldSlots) {
    const kand = now.filter((s) => !taken.has(s) && net.nameOf && net.nameOf(s) === r.namen[o]);
    if (kand.length === 1) { map[o] = kand[0]; taken.add(kand[0]); }
  }
  const inGroups = new Set(); for (const g of groups(reg)) for (const s of g.members) inGroups.add(s);
  const compleet = [...inGroups].every((s) => Object.prototype.hasOwnProperty.call(map, s));
  if (!compleet && nu - r.t0 < RENUMBER_WAIT_S) return;
  renumber(reg, map); setHub(reg, 0);
  world.vgRenummer = null; world.vgGestuurd = -1;
}

// ---- wat de speler zelf doet (geen hostrecht: de host voert alleen uit)
export const ownSlot = (world) => { const n = world && world.coopNet; return !n ? null : n.role === 'host' ? 0 : n.joined && n.session && Number.isInteger(n.session.slot) ? n.session.slot : null; };
// De adapter naar de hub van de host (de verbonden spelers, aankondigen, namen, en de host zelf als ontvanger).
export function hostNet(world, nameOf = null) {
  const n = world.coopNet;
  return { roster: n.hub.roster.spelers, announce: (b, s) => n.hub.announce(b, s), local: (b) => hostLocal(world, b), nameOf: nameOf || ((s) => { const r = (world.coopRoster || []).find((x) => x && x.slot === s); return (r && r.naam) || ''; }) };
}
const netVan = (world) => hostNet(world);
const nowOf = (world) => (Number.isFinite(world.time) ? world.time : 0);
// "Samen met <slot>": nodig een speler uit bij jouw groep. Geeft true als het verzoek de deur uit ging.
export function uitnodigen(world, naarSlot) {
  const n = world.coopNet, mij = ownSlot(world);
  if (!n || mij == null || naarSlot === mij) return false;
  if (n.role === 'host') return hostMessage(world, netVan(world), { k: 'vgvraag', a: 'nodig', naar: naarSlot }, 0, nowOf(world));
  return n.session.sendEvent({ k: 'vgvraag', a: 'nodig', naar: naarSlot }) !== false;
}
// "Mijn eigen verhaal": verlaat jouw groep, midden in een missie speel je door waar je was.
export function eigenVerhaal(world) {
  const n = world.coopNet, mij = ownSlot(world);
  if (!n || mij == null) return false;
  if (n.role === 'host') return hostMessage(world, netVan(world), { k: 'vgvraag', a: 'eigen' }, 0, nowOf(world));
  return n.session.sendEvent({ k: 'vgvraag', a: 'eigen' }) !== false;
}
// J of N op een uitnodiging die je kreeg (world.verhaalNodig).
export function antwoordUitnodiging(world, ja) {
  const v = world.verhaalNodig, n = world.coopNet, mij = ownSlot(world);
  if (!v || !n || mij == null) return false;
  world.verhaalNodig = null;
  jnKlaar(world, 'vgnodig');
  if (n.role === 'host') return hostMessage(world, netVan(world), { k: 'vgvraag', a: 'antwoord', ja: !!ja, van: v.van }, 0, nowOf(world));
  return n.session.sendEvent({ k: 'vgvraag', a: 'antwoord', ja: !!ja, van: v.van }) !== false;
}
// De host als genodigde: de vraag komt niet over het net maar rechtstreeks (hub.announce naar plek 0 bestaat niet).
function hostLocal(world, b) {
  if (b.k === 'vgnodig') world.verhaalNodig = { van: b.van, naam: String(b.naam || '').slice(0, 40), sec: b.sec, t: nowOf(world), rest: b.sec };
  else if (b.k === 'vgnodigklaar') meldAntwoord(world, b);
}
export function meldAntwoord(world, b) {
  if (!world.addMessage || !b) return;
  const r = (world.coopRoster || []).find((x) => x && x.slot === b.van);
  const naam = (r && r.naam) || 'De ander';
  world.addMessage(b.ja ? NODIG_TEKST.ja(naam) : NODIG_TEKST.nee(naam), 5);
}
// De uitnodiging die je kreeg: J of N, geen antwoord is nee. `jn` levert 'j', 'n' of null (jnvraag.js jnAntwoord; de tests geven een eigen).
export function uitnodigingTik(world, dt, jn) {
  const v = world.verhaalNodig;
  if (!v) return false;
  v.rest = (Number.isFinite(v.rest) ? v.rest : v.sec) - dt;
  if (v.rest <= 0) { // ook achter een andere vraag telt hij af: verlopen wordt gezegd, niet stil weggehaald
    if (world.addMessage) world.addMessage(NODIG_TEKST.verlopen(v.naam), 4);
    antwoordUitnodiging(world, false); return true;
  }
  const a = typeof jn === 'function' ? jn('vgnodig') : null;
  if (a) { antwoordUitnodiging(world, a === 'j'); return true; }
  return false;
}
