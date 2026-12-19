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
import { createRegistry, join, groups, groupOf, invite, answer, goOwn, followMissionGroups, prune, tickInvites, registryEvent, readRegistryEvent, setAway, leave, restore, INVITE_SEC, OWN_LABEL } from './storygroups.js';
import { expireScenes } from './groupscene.js';

export const NODIG_TEKST = {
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
  for (const p of slotsOf(net)) {
    if (!groupOf(reg, p.slot)) join(reg, p.slot, own(p.slot), nu);
    setAway(reg, p.slot, p.verbinding === 'lost');
  }
  prune(reg, all);
  followMissionGroups(reg, missionGroups, nu);
  for (const inv of tickInvites(reg, nu)) net.announce({ k: 'vgnodigklaar', van: inv.to, ja: false }, inv.from);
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
    net.announce({ k: 'vgnodig', van, naam: net.nameOf ? net.nameOf(van) : '', sec: INVITE_SEC }, naar);
    return true;
  }
  if (body.a === 'antwoord') {
    const r = answer(reg, van, !!body.ja, Number.isInteger(body.van) ? body.van : null, nu);
    if (!r.ok) return false;
    net.announce({ k: 'vgnodigklaar', van: van, ja: !!r.joined }, r.from);
    return true;
  }
  if (body.a === 'eigen') { goOwn(reg, van, nu); return true; }
  return false;
}
// De groepen van een speler die weggaat (laatste sessie): ruim hem op en laat de rest doorspelen.
export function hostLeave(world, slot) { return world.verhaalGroepen ? leave(world.verhaalGroepen, slot) : { endedRun: null }; }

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
export function adoptSnapshot(world, snap) {
  const reg = snap ? restore(snap) : null;
  if (!reg) return false;
  world.verhaalGroepen = reg; world.vgGestuurd = -1;
  return groups(reg).length > 0;
}
