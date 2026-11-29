// Vroege loopbaanstart (#1393, 29-11): boeren of voetballen kan de speler zelf al kiezen vanaf het Loket (M03), in plaats van pas bij akte 2 (T1).
// Eigenaarswens: "Ik wil trouwens ook wel eerder kunnen boeren of voetballen als ik dat wil." De wereld blijft dicht tot het verhaal hem opent (unlockgate.js,
// besluit 21-11), tenzij de speler hier zelf vroeg begint. Dit bestand is de koppeltabel en de regels; het zet niets in de savegame zelf.
//
// Hoe het werkt (alles per speler, #429):
//  - Een aanbod (boer, voetbal) is beschikbaar zodra het Loket achter de rug is (M03) en de akte-2-poort nog dicht staat. De partner (de ander dan de speler)
//    meldt het eenmalig, stil; het Overzicht > Loopbanen toont de knop "Nu al beginnen"; de kaartmarkers van de bijbanen en sportparken lichten vanzelf op
//    zodra de wereld openstaat (kaart toont dichte bijbanen gedimd).
//  - Beginnen zet twee dingen: de vlag `vroeg:<id>` in de verhaalvlaggen (savegame; de poort leest hem via `begun`, dus alle bestaande poortvragers
//    (loopbaan, bijbaan, Bezit-tak Land, voetbalcarrière) gaan open) en de keten 'dieper' in het keuzeprofiel (career_chains.js: de stappen van die keten komen op hun
//    eigen plek in het verhaal aan de beurt). Een vroege start is dus gewoon 'dieper' in dezelfde keten, vanaf een eerder moment.
//  - Geen dubbele start: wie al begonnen is, wie de keten al aan heeft of wie de wereld al van het verhaal kreeg, ziet geen aanbod meer. De keuzekaart van het verhaal
//    (career_choice.js) slaat de momenten over van een loopbaan die vroeg begon.
//  - Geld: tot de akte-2-poort betaalt een vroeg gestarte loopbaan 75 procent loon (EARLY_PAY_FACTOR), zodat de geldcurve van SPEELDUUR-29-11 niet verschuift.
// Samen spelen: de vlag staat in het eigen verhaal van de speler, het keuzeprofiel is lokaal; een gast begint voor zichzelf en ziet niets van de keuze van een ander;
// bij wegvallen is er niets te herstellen (de vlag staat pas na het starten), een later aansluitende gast begint op zijn eigen moment.
// Puur: geen DOM, geen wereld, geen opslag, geen klok (scripts/career_early_test.mjs).
import { STEPS } from './storyarc.js';
import { PART_ORDER, gateWorld } from './unlockgate.js';
import { CHAIN_IDS } from './career_chains_data.js';

export const EARLY_FROM_STEP = 'M03';           // het Loket: de kennismaking met Tammo en Tessa en de stad is af
export const EARLY_PAY_FACTOR = 0.75;           // loon van een vroeg gestarte loopbaan zolang het verhaal die wereld nog niet zelf opende
export const EARLY_OFFERED_FLAG = 'vroeg:aangeboden';
export const earlyFlag = (id) => 'vroeg:' + id;

// Per aanbod: de ketenloopbaan (career_chains_data.js), de werelden die de poort opent (unlockgate.js), de vakken waarvan het loon telt, de plek en de teksten.
// Teksten: hooguit 14 woorden per melding (hudtext WORD_BUDGET.phone); de partner spreekt (`anita`: je speelt Tessa, dan appt Tammo; `tammo`: andersom), stil.
export const EARLY_OFFERS = Object.freeze([
  {
    id: 'boer', chain: 'boer', naam: 'Boeren', worlds: ['landbouw', 'farm'], vakken: ['landbouw'],
    plek: 'Akker De Zonnehoek bij Hoogkerk', knop: 'Nu al boeren',
    uitleg: 'Akker De Zonnehoek bij Hoogkerk is van jou: zaai, oogst en verkoop. De bietenoogst en het erf staan dan open.',
    aanbod: { anita: { wie: 'Tammo', tekst: 'Een akker bij Hoogkerk is van jou. Boeren kan al, kijk bij Loopbanen.' }, tammo: { wie: 'Tessa', tekst: 'Een akker bij Hoogkerk is van jou. Boeren kan al, kijk bij Loopbanen.' } },
    gestart: { anita: { wie: 'Tammo', tekst: 'De bietenoogst en de akker bij Hoogkerk staan open. Zie de kaart.' }, tammo: { wie: 'Tessa', tekst: 'De bietenoogst en de akker bij Hoogkerk staan open. Zie de kaart.' } },
  },
  {
    id: 'voetbal', chain: 'voetbal', naam: 'Voetballen', worlds: ['voetbal'], vakken: [],
    plek: 'De sportparken op de kaart', knop: 'Nu al voetballen',
    uitleg: 'De clubs hier in de buurt zoeken spelers: train, speel een wedstrijd en groei door. De sportparken staan op de kaart.',
    aanbod: { anita: { wie: 'Tammo', tekst: 'De club hier in de buurt zoekt spelers. Voetballen kan al, kijk bij Loopbanen.' }, tammo: { wie: 'Tessa', tekst: 'De club hier in de buurt zoekt spelers. Voetballen kan al, kijk bij Loopbanen.' } },
    gestart: { anita: { wie: 'Tammo', tekst: 'Ik heb je aangemeld bij de club. De sportparken staan op de kaart.' }, tammo: { wie: 'Tessa', tekst: 'Ik heb je opgegeven bij de club. De sportparken staan op de kaart.' } },
  },
]);
export const earlyOffer = (id) => EARLY_OFFERS.find((o) => o.id === id) || null;
export const earlyText = (offer, soort, char) => { const t = offer && offer[soort]; return t ? (char === 'tammo' ? t.tammo : t.anita) : null; };
// de vlag-id van de wereld-vraag: welk aanbod hoort bij een poortwereld ('farm' en 'landbouw' bij boer, 'voetbal' bij voetbal)
export const earlyOfferOfWorld = (worldId) => EARLY_OFFERS.find((o) => o.worlds.includes(worldId)) || null;

const stepIdx = (id) => STEPS.findIndex((s) => s.id === id);
const flagSet = (f) => (f instanceof Set ? f : new Set(f || []));

// Is het Loket (M03) achter de rug? Gedaan, of het verhaal staat al verder (een overgeslagen stap, een andere route naar voren). null als huidige stap: het verhaal is uit.
export function earlyReached({ done, currentId = null } = {}) {
  const d = done instanceof Set ? done : new Set(done || []);
  if (d.has(EARLY_FROM_STEP)) return true;
  const k = stepIdx(EARLY_FROM_STEP);
  if (k < 0) return false;
  if (currentId === null) return d.size > 0;
  return stepIdx(currentId) > k;
}

// Heeft het verhaal de wereld zelf al geopend (de akte van de poort)? Dan is er niets vroegs meer aan: de gewone keuzekaart en het Overzicht doen het.
export function naturallyOpen(offer, partNow) {
  if (!offer || !partNow) return false;
  const pi = PART_ORDER.indexOf(partNow);
  return offer.worlds.every((w) => { const g = gateWorld(w); return !g || PART_ORDER.indexOf(g.part) <= pi; });
}

// De stand van een aanbod voor deze speler:
//  'dicht'      het Loket is nog niet gehaald: er is nog niets te kiezen
//  'beschikbaar' vroeg beginnen kan nu
//  'gestart'    de speler begon vroeg (de vlag staat)
//  'bezig'      de keten staat al aan of de loopbaan is al begonnen (een gewone 'dieper'-keuze, een eerdere save): geen tweede start
//  'regulier'   het verhaal heeft de wereld zelf geopend: geen aanbod meer nodig
// ctx: { done, flags, currentId, partNow, profiel (keuzeprofiel met ketens), begun: (vak of wereld) => boolean }
export function earlyStatus(id, ctx = {}) {
  const o = earlyOffer(id);
  if (!o) return 'dicht';
  const flags = flagSet(ctx.flags);
  if (flags.has(earlyFlag(id))) return 'gestart';
  if (!earlyReached(ctx)) return 'dicht';
  if (naturallyOpen(o, ctx.partNow) || (typeof ctx.open === 'function' && ctx.open(id))) return 'regulier';   // `open`: de poort stond al open (een oude save, het verhaal uit)
  const p = ctx.profiel;
  if ((p && p.ketens && p.ketens[o.chain] && p.ketens[o.chain].aan) || (typeof ctx.begun === 'function' && (o.vakken.some((v) => ctx.begun(v)) || (!o.vakken.length && o.worlds.some((w) => ctx.begun(w)))))) return 'bezig';
  return 'beschikbaar';
}

// Begin vroeg (puur op profiel en vlaggen): zet de vlag en de keten 'dieper', onthoudt wanneer. Geeft { ok, reden, flag, chain, worlds }; muteert profiel en flags.
// De aanroeper (story.js) bewaart en meldt. Geen tweede start: een aanbod dat niet 'beschikbaar' is, doet niets.
export function startEarly(id, ctx = {}, nu = 0) {
  const st = earlyStatus(id, ctx);
  if (st !== 'beschikbaar') return { ok: false, reden: st };
  const o = earlyOffer(id);
  if (!CHAIN_IDS.includes(o.chain) || !ctx.profiel) return { ok: false, reden: 'geen-profiel' };
  const p = ctx.profiel;
  if (!p.ketens || typeof p.ketens !== 'object') p.ketens = {};
  p.ketens[o.chain] = { aan: true, sinds: nu };
  if (!p.vroeg || typeof p.vroeg !== 'object') p.vroeg = {};
  p.vroeg[o.chain] = { sinds: nu, stap: EARLY_FROM_STEP };
  const flags = ctx.flags instanceof Set ? ctx.flags : null;
  if (flags) flags.add(earlyFlag(id));
  return { ok: true, reden: 'gestart', flag: earlyFlag(id), chain: o.chain, worlds: [...o.worlds] };
}

// Een loopbaan die vroeg begon (voor career_choice.js: de keuzekaart van het verhaal slaat haar over, geen dubbele start)
export const startedEarly = (profiel, chain) => !!(profiel && profiel.vroeg && profiel.vroeg[chain]);

// De wereld-vraag van de poort (unlockgate.js `begun`): is deze wereld of dit vak vroeg geopend door de speler?
export function earlyBegun(worldOrVak, flags) {
  const f = flagSet(flags);
  return EARLY_OFFERS.some((o) => (o.worlds.includes(worldOrVak) || o.vakken.includes(worldOrVak)) && f.has(earlyFlag(o.id)));
}

// Het loon van een vroeg gestarte loopbaan: 75 procent zolang het verhaal de wereld nog niet zelf opende. partNow: de akte van de huidige stap.
export function earlyPayFactor(vak, flags, partNow) {
  const f = flagSet(flags);
  const o = EARLY_OFFERS.find((x) => x.vakken.includes(vak) && f.has(earlyFlag(x.id)));
  if (!o || naturallyOpen(o, partNow)) return 1;
  return EARLY_PAY_FACTOR;
}
