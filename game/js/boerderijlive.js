// Eigen boerderij (#415): de haken van het spel naar boerderij.js. Houdt de boerderij van deze speler bij in de eigen opslag
// (gde-boerderij-v1, los van elke savegame, net als de loopbaan), telt de speluren mee uit de klok van het spel, betaalt huur,
// zaaigoed en machines uit het geld van de speler en verkoopt de oogst met de loonfactor van het vak Landbouw. Geen DOM en geen THREE
// (scripts/boerderij_live_test.mjs). De leveringscontracten (#492) leven in dezelfde stand: de klok laat ze verlopen en een
// geslaagde verkoop of aflevering telt de kilo's mee; de bonus gaat via loopbaanVerdien, nooit met world.money +=.
//
// Samen spelen: de boerderij is van wie speelt, op zijn eigen apparaat. Een gast ziet zijn gewassen en contracten met de klok van de
// host meelopen (boerderijTijd op het gastpad, #471); verkopen en afleveren doet hij in zijn eigen spel, want in de wereld van de
// ander kan dat niet (boerderijui.js verbergt de loonwerker-leverknop voor een gast). De bonus van een contract is van de eigen boerderij
// en gaat niet naar de gasten van de sessie (deel: false); de gewone verkoop deelt zoals alle verdiensten.

import { devWarn } from './devwarn.js';
import { KEYS } from './storagekeys.js';
import { saveGame } from './savehook.js';
import { noteMoney } from './finance.js';
import { euro } from './geldtekst.js';
import { loopbaanVerdien, loopbaanTel, getProfiel as getLoopbaanProfiel } from './loopbaanlive.js';
import { niveauVoorVak } from './loopbaan.js';
import { rangSlot, rangTitel, volgendeRang } from './boerrang.js';
import * as HW from './farmshop.js';
import * as B from './boerderij.js';
import * as PC from './percelen.js';
import * as M from './machines.js';
import * as CT from './boerderijcontracten.js';
import { dagVan } from './gewasmarkt.js';
import { speelUren } from './speeltijd.js';
import { yieldInfo } from './bezithooks.js';
import { unlockAchievement } from './achievements.js';
import { metGroepsbonus } from './groepsbonus.js';
import { erfOogstKlaar, oogstInzet } from './loopbaancrewronde.js'; // een gezelschap op het erf deelt de teambonus van een levering (#1380)
import { farmFractie, farmOpbrengst, heeftBonus, characterForActivity, TESSA_LINES } from './karakterbonus.js';

const SCHRIJF_VERTRAGING_MS = 2000;
export const VAK = 'landbouw';

let boer = null;
let opslagOverride = null;
let timer = 0;
let vuil = false;
let vorigeKlok = null;
let vorigeTijd = null; // w.time bij de vorige meting: de echte speeltijd waar de klokstap mee gemeten wordt (#1647)
let laatsteSchrijf = -Infinity;

const opslag = () => {
  if (opslagOverride !== null) return opslagOverride;
  try { return typeof localStorage !== 'undefined' ? localStorage : null; } catch (e) { return null; }
};

// Het boerderijzaad van een verse boerderij: uit de klok, één keer, en daarna bewaard. De regels zelf blijven puur.
const nieuwZaad = () => (typeof Date !== 'undefined' ? Math.floor(Date.now() / 1000) % 0x7fffffff : CT.ZAAD);

// Bezit (bezitlive.js) meldt zich hier aan: voor het laden de gekochte percelen in het register zetten, anders kent normaliseer hun id's niet.
let voorLaad = null;
export const setVoorLaadHaak = (fn) => { voorLaad = typeof fn === 'function' ? fn : null; };

export function getBoerderij() {
  if (!boer) {
    if (voorLaad) { try { voorLaad(); } catch (e) { /* bezit niet klaar: de vaste percelen werken gewoon */ } }
    const st = opslag();
    let raw = null;
    try { raw = st ? st.getItem(KEYS.boerderij) : null; } catch (e) { raw = null; }
    boer = raw == null ? B.nieuweBoerderij() : B.normaliseer(raw);
    // een nieuwe boerderij kiest een eigen zaad voor het contractenaanbod: niet elke speler ziet dezelfde contracten.
    // Daarna staat het vast in de stand, dus dezelfde boerderij houdt hetzelfde aanbod (boerderijcontracten.js is puur).
    if (raw == null) { boer.contracten = CT.leeg(nieuwZaad(), 0); vuil = true; }
    // de tijd stond stil: een contract waarvan de uiterste tijd intussen voorbij is, is dat nu ook (en kost niets)
    else if (CT.verval(boer.contracten, boer.uren).verlopen.length) vuil = true;
  }
  return boer;
}

export function schrijfNu() {
  timer = 0;
  if (!vuil) return;
  const st = opslag();
  if (!st) return;
  try {
    st.setItem(KEYS.boerderij, JSON.stringify(getBoerderij()));
    vuil = false;
  } catch (e) { /* opslag vol of geblokkeerd: de boerderij blijft in dit spel */ }
}

function markeer() {
  vuil = true;
  if (!timer && typeof setTimeout === 'function') { timer = setTimeout(schrijfNu, SCHRIJF_VERTRAGING_MS); if (timer && timer.unref) timer.unref(); }
}

// Een aankoop, verkoop of lening die geld verschuift staat meteen vast: eerst de boerderij naar de opslag, dan de save (zoals een
// winkelaankoop, shopui.js). De boerderij staat naast de save in de opslag (savescope.js): zonder dit kon wie in het pauzemenu een machine
// kocht en daarna dezelfde save laadde, de machine én het geld houden. Een gast bewaart zijn eigen save niet zo (saveGuestEarnings).
export function bewaarBoerderijNu() { markeer(); schrijfNu(); }
export function legVast(w) {
  bewaarBoerderijNu();
  if (w && w.coopRole !== 'client') { try { saveGame(w, { toast: false }); } catch (e) { devWarn('boerderijlive', e); } }
}

export function initBoerderij({ opslag: st } = {}) {
  if (vuil) schrijfNu();
  if (st !== undefined) opslagOverride = st;
  boer = null;
  vuil = false;
  vorigeKlok = null; vorigeTijd = null;
  getBoerderij();
  if (typeof window !== 'undefined' && window.__debug) window.__debug.boerderij = { get: getBoerderij, tik: (u) => { B.tikUren(getBoerderij(), u); markeer(); }, kies: kiesGewas };
  if (typeof window !== 'undefined' && window.addEventListener) window.addEventListener('pagehide', () => { if (timer) clearTimeout(timer); schrijfNu(); });
  return boer;
}

// Elk beeld (updateGameplay): de speluren die voorbij zijn gegaan. Alleen gespeelde tijd telt (speeltijd.js): een sprong vooruit (slapen,
// de trein, een cheat) laat de akker niet rijpen en tikt geen passief inkomen door, en een sprong terug (een lading) ook niet. Het schrijven gebeurt hooguit elke minuut.
export function boerderijTijd(w, nu = w && w.time) {
  const klok = w && w.clock;
  if (!Number.isFinite(klok)) return 0;
  let uren = 0;
  if (vorigeKlok != null) {
    const d = ((klok - vorigeKlok) % 24 + 24) % 24;
    if (d < 12) uren = speelUren(d, Number.isFinite(nu) && vorigeTijd != null ? nu - vorigeTijd : null, vorigeKlok);
  }
  vorigeKlok = klok;
  vorigeTijd = Number.isFinite(nu) ? nu : null;
  if (uren > 0) {
    const b = getBoerderij();
    B.tikUren(b, uren);
    CT.ververs(b.contracten, dagVan(b.uren), { campagne: campagneOpen() });                  // een nieuwe speldag: een nieuw aanbod
    meldVerlopen(w, CT.verval(b.contracten, b.uren).verlopen);  // te laat is te laat, zonder boete
    huurTik(w);
    vuil = true;
    if (Number.isFinite(nu) && nu - laatsteSchrijf > 60) { laatsteSchrijf = nu; markeer(); }
  }
  return uren;
}

// Een gast die net aansluit krijgt de klok van de gastheer: dat sprongetje telt niet als groeitijd (main.js, #429).
export function boerderijKlokNul() { vorigeKlok = null; vorigeTijd = null; }

// Ligt de eigen akker van de Zonnehoek al vast (dan boert de speler zelf)? De bietenoogst-bijbaan hangt hieraan (#437): bieten
// rooien hoort vanaf dat moment bij de eigen boerderij en niet meer als los loonwerk ernaast.
export const heeftEigenAkker = () => !!getBoerderij().perceel;

// Het perceel van de speler staat vast zodra het gevonden is: bewaar het, zodat het er de volgende keer nog ligt.
export function zetPerceel(perceel) {
  const b = getBoerderij();
  if (!perceel || !Number.isFinite(perceel.x) || !Number.isFinite(perceel.y)) return false;
  b.perceel = { x: perceel.x, y: perceel.y, a: Number.isFinite(perceel.a) ? perceel.a : 0 };
  markeer();
  return true;
}

// De rijen van een ander perceel dan de Zonnehoek liggen vast zodra ze gevonden zijn (boerderijwereld.js zoekt open land bij het perceel).
export function zetVeldPositie(id, q) {
  const b = getBoerderij();
  if (id === PC.START_PERCEEL) return zetPerceel(q);
  if (!PC.perceelDef(id) || !q || !Number.isFinite(q.x) || !Number.isFinite(q.y)) return false;
  b.posities[id] = { x: q.x, y: q.y, a: Number.isFinite(q.a) ? q.a : 0 };
  markeer();
  return true;
}

// Een onbewerkt veld dat op water bleek te liggen (het water stond bij het zoeken nog niet in de kaart) krijgt een nieuwe plek: de oude vervalt.
export function wisVeldPositie(id) {
  const b = getBoerderij();
  if (id === PC.START_PERCEEL) b.perceel = null; else delete b.posities[id];
  markeer();
}

export function kiesGewas(gewas) {
  const ok = B.kiesGewas(getBoerderij(), gewas);
  if (ok) markeer();
  return ok;
}

// Een taak beginnen: de kosten gaan van het geld af (huur van de machine, zaaigoed of mest). { ok, kosten } of { ok: false, reden }.
// vrij: met je eigen trekker en werktuig (geen machinehuur; ook cultiveren en spuiten kunnen).
export function neemTaak(w, taak, { vrij = false } = {}) {
  const b = getBoerderij();
  const m = B.magTaak(b, taak, w.money || 0, { vrij });
  if (!m.ok) return m;
  if (m.kosten.totaal > 0) { noteMoney('Winkels'); w.money -= m.kosten.totaal; }
  return m;
}

// Een taak is gedaan: het perceel verandert en het vak Landbouw telt punten. Geeft de uitkomst voor een melding.
export function rondAf(w, taak, fractie, { vrij = false } = {}) {
  const b = getBoerderij();
  // Boeren doe je als Tessa (karakterbonus.js): de regels van de activiteit gelden voor wie de klus doet, per speler, nooit voor de wereld.
  const kar = characterForActivity('farm');
  // Handwerk-oogst: een droogte, stortbui, mierenplaag of wespen op dit perceel drukt de opbrengst (bezitevents.js via bezithooks.js) en je krijgt een melding.
  const verlies = taak === 'oogsten' ? yieldInfo(b.bedrijf.actief, dagVan(b.uren)) : { mult: 1, text: '' };
  const uit = B.rondTaakAf(b, taak, farmFractie(kar, taak, fractie), { vrij, opbrengst: farmOpbrengst(kar) * verlies.mult, overloop: true });
  if (verlies.mult < 0.995 && uit.kg > 0) { uit.verlies = Math.round((1 - verlies.mult) * 100); if (w && typeof w.addMessage === 'function') w.addMessage(`Oogst ${uit.verlies}% lager: ${verlies.text}${verlies.tip ? ' ' + verlies.tip : ''}`, verlies.tip ? 8 : 5, { kind: 'tip', key: 'bz-oogstverlies' }); }
  const f = uit.fractie || 0;
  if (heeftBonus(kar) && taak === 'oogsten' && uit.kg > 0 && unlockAchievement(w, TESSA_LINES.prestatie.id) && w && typeof w.addMessage === 'function') {
    w.addMessage(TESSA_LINES.farm.beat, 7, { kind: 'tip', key: 'tessa-beat-boer' });   // de eerste oogst als Tessa: een boer herkent haar
    w.addMessage(TESSA_LINES.farm.telefoon, 6, { kind: 'tip', key: 'tessa-beat-mam' });
  }
  loopbaanTel(w, VAK, { xp: Math.round(4 + 8 * f), n: 0, uniek: taak === 'zaaien' && uit.gewas ? 'gewas-' + uit.gewas : null });
  markeer();
  return uit;
}

// De lading is bij de afnemer: verkopen met de loonfactor van Landbouw. Geeft het uitbetaalde bedrag terug.
// groepsn (G29, #1460): zoveel spelers deden de boerderijbijbaan samen; de opbrengst gaat met 1+1=3 omhoog, net als bij leverLading.
export function leverAf(w, kwaliteit, { groepsn = 1 } = {}) {
  const b = getBoerderij();
  const r = B.lever(b, kwaliteit);
  if (!(r.kg > 0)) return { ...r, betaald: 0 };
  const basis = metGroepsbonus(r.bedrag, groepsn);
  const betaald = loopbaanVerdien(w, VAK, basis, { xp: 14, n: 1, uniek: r.gewas, rubriek: 'Overig inkomsten' });
  if (basis > r.bedrag) { B.boek(b, { omzet: basis - r.bedrag }); b.totaal.omzet += basis - r.bedrag; }
  const contract = verwerkLevering(w, b, r);
  // wie met een gezelschap op het erf boert (loopbaansamen.js) krijgt zijn deel van de teambonus; alleen wie het erf recent bewerkte telt mee (boerDeelnemers), de eigenaar altijd
  if (w && w.crew && betaald > 0) erfOogstKlaar(w, betaald, oogstInzet(w, typeof w.coopBoerDeelnemers === 'function' ? w.coopBoerDeelnemers() : []));
  markeer();
  return { ...r, betaald, contract };
}

// --- leveringscontracten (#492) ------------------------------------------------------

const contractTekst = (c) => `${Math.round(c.kg)} kg ${B.GEWASSEN[c.gewas].naam.toLowerCase()}`;

// Een contract waarvan de tijd om is: uit de actieve lijst, de historie in, en een melding. Er gaat geen geld af.
function meldVerlopen(w, lijst) {
  if (!w || typeof w.addMessage !== 'function') return;
  for (const c of lijst || []) w.addMessage(`Contract verlopen: ${contractTekst(c)}. Dat kost je niets.`, 4.5, { kind: 'tip', key: 'contract-verlopen-' + c.id });
}

// De kilo's van een geslaagde verkoop of aflevering tellen mee voor een actief contract van dat gewas. Een afgerond
// contract betaalt zijn bonus via dezelfde haak als de verkoop (loopbaanVerdien): nooit met world.money +=, en met de
// loonfactor van het vak Landbouw. Geeft wat er met de contracten gebeurde (het scherm en de tests lezen het).
function verwerkLevering(w, b, r) {
  const oud = CT.verval(b.contracten, b.uren);                  // wat al te laat was, telt niet meer mee
  const uit = CT.lever(b.contracten, r.gewas, r.kg, b.uren);
  let betaald = 0;
  if (uit.bonus > 0) {
    // De bonus is van deze boerderij: niet naar de gasten van een sessie delen (#492).
    betaald = loopbaanVerdien(w, VAK, uit.bonus, { xp: 24, n: 1, deel: false, rubriek: 'Overig inkomsten' });
    if (betaald > 0) { B.boek(b, { omzet: betaald }); b.totaal.omzet += betaald; }
  }
  if (uit.kg > 0 || uit.afgerond.length || oud.verlopen.length) markeer();
  if (w && typeof w.addMessage === 'function') {
    for (const c of uit.afgerond) w.addMessage(`Contract voldaan: ${contractTekst(c)} geleverd, bonus ${euro(betaald)}.`, 5, { kind: 'geld', key: 'contract-klaar-' + c.id });
  }
  meldVerlopen(w, oud.verlopen);
  return { ...uit, verlopen: oud.verlopen, betaald };
}

// Het aanbod van vandaag, de actieve contracten en de historie, voor het Gewas-tabblad (boerderijui.js). Een contract waarvan
// de tijd om is, staat hier al als verlopen en niet meer als lopend.
export function contracten() {
  const b = getBoerderij();
  CT.ververs(b.contracten, dagVan(b.uren), { campagne: campagneOpen() });
  if (CT.verval(b.contracten, b.uren).verlopen.length) markeer();
  return { dag: b.contracten.dag, uren: b.uren, aanbod: b.contracten.aanbod, actief: b.contracten.actief, historie: b.contracten.historie };
}

// Een contract aannemen: geen geld en geen nieuwe opslagsleutel, het staat in de boerderijstand. { ok, contract } of { ok: false, reden }.
export function neemContract(id) {
  const b = getBoerderij();
  CT.ververs(b.contracten, dagVan(b.uren), { campagne: campagneOpen() });
  const r = CT.neemAan(b.contracten, id, b.uren);
  if (r.ok) markeer();
  return r;
}

export function koopMachine(w, id) {
  const b = getBoerderij();
  const r = B.koop(b, id, w.money || 0);
  if (r.ok) { noteMoney('Winkels'); w.money -= r.prijs; markeer(); }
  return r;
}

// Meteen naar de opslag, voor een levering aan een andere opslag (farmdelivery.js): het journaal moet op schijf staan voor de wagen iets krijgt.
export function bewaarNu() { vuil = true; schrijfNu(); if (vuil) throw new Error('boerderij niet bewaard'); }

export function zetBoerderijVoorTest(raw, st) {
  boer = raw ? B.normaliseer(raw) : null;
  if (st !== undefined) opslagOverride = st;
  vuil = false;
  vorigeKlok = null; vorigeTijd = null;
  laatsteSchrijf = -Infinity;
  if (timer) { clearTimeout(timer); timer = 0; }
}

// --- percelen en erven (percelen.js, #415 stap 1) -----------------------------------------------------------------------------------

export const getBedrijf = () => getBoerderij().bedrijf;

const HUUR_TEKST = {
  betaald: (e) => `Huur betaald: ${euro(e.bedrag)}.`,
  achterstand: (e) => `Je loopt achter met de huur van ${PC.perceelOfErf(e.soort, e.id).naam} (${euro(e.schuld)} open). Betaal snel, anders gaat hij terug naar de verhuurder.`,
  terug: (e) => `${PC.perceelOfErf(e.soort, e.id).naam} is terug naar de verhuurder: te laat betaald.`,
};

// De huur loopt mee met de speluren; wat niet kan staat als achterstand open. Elke betaling komt in het kasboek, een melding alleen bij problemen.
export function huurTik(w) {
  const b = getBoerderij();
  const geld = w && Number.isFinite(w.money) ? w.money : 0;
  const r = PC.verwerkHuur(b.bedrijf, b.uren, geld);
  if (r.uitgave > 0) {
    noteMoney('Overige uitgaven'); w.money -= r.uitgave;
    for (const e of r.events) if (e.type === 'betaald') B.uitgaven(b, e.bedrag, 'huur', e.soort === 'perceel' ? e.id : null);
  }
  // de huur van machines en werktuigen (per speldag) en de rente van de bank lopen mee
  const mh = M.verwerkMachineHuur(b.bedrijf, b.uren, geld - r.uitgave);
  if (mh.uitgave > 0) { noteMoney('Overige uitgaven'); w.money -= mh.uitgave; B.uitgaven(b, mh.uitgave, 'machines'); }
  const events = mh.events.length ? r.events.concat(mh.events) : r.events;
  B.renteTik(b);
  if (B.syncVeld(b)) vuil = true;                      // een perceel dat terug naar de verhuurder ging neemt zijn gewas mee
  if (events.length) vuil = true;
  if (w && typeof w.addMessage === 'function') for (const e of events) {
    if (e.type === 'betaald') continue;
    if (e.uid) w.addMessage(e.type === 'terug' ? `${e.naam} is terug naar de verhuurder: de huur was te laat.` : `Je loopt achter met de huur van ${e.naam}. Betaal snel, anders gaat hij terug.`, 5);
    else w.addMessage(HUUR_TEKST[e.type](e), 5);
  }
  return mh.uitgave ? { uitgave: r.uitgave + mh.uitgave, events } : r;
}

const vastNa = (w, r) => { if (r && r.ok) legVast(w); return r; };
function bedrijfActie(r) {
  if (r.ok) { B.syncVeld(getBoerderij()); markeer(); }
  return r;
}

// De rangeis (boerrang.js, #1373): wat vanaf een hogere rang van Landbouw te koop of te huur is, alleen voor wie de hoeve kreeg. Geeft null (open) of { eis, titel, nu, tekst }.
export function rangSlotVoor(soort, id) {
  try { return rangSlot({ niveau: niveauVoorVak(getLoopbaanProfiel(), VAK), hoeve: PC.heeftHoeve(getBedrijf()) }, soort, id); } catch (e) { devWarn('boerderij.rangSlotVoor', e); return null; }
}
// Waar staat deze speler op de ladder van de boer? { niveau, titel, volgende: { niveau, titel, opent } | null, hoeve }; voor een regel in het scherm.
export function rangStand() {
  let niveau = 1;
  try { niveau = niveauVoorVak(getLoopbaanProfiel(), VAK); } catch (e) { devWarn('boerderij.rangStand', e); niveau = 1; }
  return { niveau, titel: rangTitel(niveau), volgende: volgendeRang(niveau), hoeve: PC.heeftHoeve(getBedrijf()) };
}
// De Bietencampagne (boerderijcontracten.CAMPAGNE) is er alleen voor de Bietenbaron van Oldambt (niveau 6) die de hoeve kreeg.
const campagneOpen = () => { const s = rangStand(); return s.hoeve && s.niveau >= 6; };
const slotRegel = (soort, id) => { const s = rangSlotVoor(soort, id); return s ? { ok: false, reden: s.tekst, slot: s } : null; };

export function koopPerceel(w, soort, id) {
  const dicht = slotRegel(soort, id); if (dicht) return dicht;
  const r = PC.koop(getBedrijf(), soort, id, w.money || 0);
  if (r.ok) { noteMoney('Winkels'); w.money -= r.prijs; B.boek(getBoerderij(), { kosten: r.prijs, post: 'aankoop' }); }
  return vastNa(w, bedrijfActie(r));
}

export function huurPerceel(w, soort, id, betaling) {
  const dicht = slotRegel(soort, id); if (dicht) return dicht;
  const r = PC.huur(getBedrijf(), soort, id, betaling, getBoerderij().uren, w.money || 0);
  if (r.ok) { noteMoney('Overige uitgaven'); w.money -= r.bedrag; B.uitgaven(getBoerderij(), r.bedrag, 'huur', soort === 'perceel' ? id : null); }
  return bedrijfActie(r);
}

export function zegOpPerceel(soort, id) { return bedrijfActie(PC.zegOp(getBedrijf(), soort, id)); }

export function verkoopPerceel(w, soort, id) {
  const r = PC.verkoop(getBedrijf(), soort, id);
  if (r.ok) { noteMoney('Verkoop'); w.money += r.opbrengst; B.boek(getBoerderij(), { verkocht: r.opbrengst }); }
  return vastNa(w, bedrijfActie(r));
}

export function betaalSchuldPerceel(w, soort, id) {
  const r = PC.betaalSchuld(getBedrijf(), soort, id, w.money || 0);
  if (r.ok) { noteMoney('Overige uitgaven'); w.money -= r.bedrag; B.uitgaven(getBoerderij(), r.bedrag, 'huur', soort === 'perceel' ? id : null); }
  return bedrijfActie(r);
}

// De schenking van hoeve Zeldenrust (#1373, percelen.schenk): erf en percelen erbij, zonder dat er geld bij komt of weg gaat en zonder iets te overschrijven.
// Per speler en lokaal: een gast zonder schenking boert gewoon op De Zonnehoek, en de hoeve is in de wereld van de host niet zichtbaar. Het verhaal roept dit aan
// (de schenkingsscène); tot die er is, doet niets in het spel dit vanzelf. Geeft { ok, nieuw } of { ok: false, reden }.
export function schenkHoeve() {
  return bedrijfActie(PC.schenk(getBedrijf()));
}
export const heeftHoeve = () => PC.heeftHoeve(getBedrijf());

// De hofwinkel van Zeldenrust (farmshop.js, #1373): het aanbod van vandaag en een verkoop; het geld gaat via loopbaanVerdien (loonfactor van het vak), de kilo's van het erf af.
export function hofwinkelStand() {
  const b = getBoerderij();
  return HW.winkelAanbod(b.bedrijf, b.hofwinkel, dagVan(b.uren), rangStand().niveau);
}
export function verkoopHofwinkel(w, gewas, kg) {
  const b = getBoerderij();
  const r = HW.verkoopInWinkel(b.bedrijf, b.hofwinkel, dagVan(b.uren), rangStand().niveau, gewas, kg);
  if (!r.ok) return r;
  const betaald = loopbaanVerdien(w, VAK, r.bedrag, { xp: 6, n: 1, uniek: 'hofwinkel-' + gewas, rubriek: 'Overig inkomsten' });
  B.boek(b, { omzet: betaald });
  b.totaal.omzet += betaald;
  markeer();
  return { ...r, betaald };
}

export const zetThuis = (erfId) => bedrijfActie({ ok: PC.zetThuis(getBedrijf(), erfId) }).ok;
export const zetActief = (id) => bedrijfActie({ ok: PC.zetActief(getBedrijf(), id) }).ok;

// Te doen (todo.js) kent de akker (landbouwaudit 09-12): boerderijwereld.js zet hier de bron die de regels maakt (oogstklaar, schuur vol), met een kaartdoel.
// Een register in plaats van een import, zodat todo.js niets van de wereld en three.js hoeft te laden.
let todoBron = null;
export function zetBoerderijTodoBron(fn) { todoBron = typeof fn === 'function' ? fn : null; }
export function boerderijTodo(world) { try { return (todoBron && todoBron(world)) || []; } catch (e) { return []; } }

// De oogst uit de werkschuur (waar het afleveren hem ophaalt) naar de opslag van je thuis (of van een ander erf van jou: de laadmachine), en terug.
export function schuurNaarErf(erfId = null) {
  const b = getBoerderij();
  const s = b.schuur;
  if (!(s.kg > 0)) return { ok: false, kg: 0, reden: 'De schuur is leeg.' };
  const r = PC.bergOp(b.bedrijf, erfId || b.bedrijf.thuis, s.gewas, s.kg);
  if (!r.ok) return r;
  s.kg -= r.kg;
  if (s.kg <= 0) b.schuur = { gewas: null, kg: 0, kwaliteit: 1 };
  markeer();
  return r;
}

export function erfNaarSchuur(erfId, gewas) {
  const b = getBoerderij();
  if (b.schuur.kg > 0) return { ok: false, kg: 0, reden: 'Lever eerst af wat in de schuur ligt.' };
  const ligt = (b.bedrijf.opslag[erfId] || {})[gewas] || 0;
  const r = PC.haalUit(b.bedrijf, erfId, gewas, ligt);
  if (!r.ok) return r;
  if (!B.GEWASSEN[gewas]) { PC.bergOp(b.bedrijf, erfId, gewas, r.kg); return { ok: false, kg: 0, reden: 'Dat gewas kun je niet afleveren.' }; }
  b.schuur = { gewas, kg: r.kg, kwaliteit: 1, veld: null };
  markeer();
  return r;
}

// Hoeveel van een gewas er op het thuis-erf ligt (voor het paneel van de snackwagen, #1378); het verplaatsen zelf doet farmdelivery.sendToVan.
export const oogstOpErf = (gewas) => ((getBedrijf().opslag[getBedrijf().thuis] || {})[gewas]) || 0;

// --- machines en werktuigen (machines.js, #415 stap 2) --------------------------------------------------------------------------------

const naamMachine = (m) => (PC.MACHINE_CATALOGUS[m.type] || { naam: m.type }).naam;

export function koopMachineCat(w, type, erfId) {
  const dicht = slotRegel('machine', type); if (dicht) return dicht;
  const r = M.koopUitCatalogus(getBedrijf(), type, erfId, w.money || 0);
  if (r.ok) { noteMoney('Winkels'); w.money -= r.prijs; B.boek(getBoerderij(), { kosten: r.prijs, post: 'aankoop' }); }
  return vastNa(w, bedrijfActie(r));
}

export function huurMachineCat(w, type, erfId) {
  const dicht = slotRegel('machine', type); if (dicht) return dicht;
  const r = M.huurUitCatalogus(getBedrijf(), type, erfId, getBoerderij().uren, w.money || 0);
  if (r.ok) { noteMoney('Overige uitgaven'); w.money -= r.prijs; B.uitgaven(getBoerderij(), r.prijs, 'machines'); }
  return bedrijfActie(r);
}

// Een gehuurde machine terugbrengen of een gekochte verkopen.
export function verkoopMachineCat(w, uid) {
  const r = M.terugOfVerkoop(getBedrijf(), uid);
  if (r.ok && r.bedrag > 0) { noteMoney('Verkoop'); w.money += r.bedrag; B.boek(getBoerderij(), { verkocht: r.bedrag }); }
  return vastNa(w, bedrijfActie(r));
}

// Diesel bijtanken: op het erf (dieselvat) of bij een pomp. maxLiter beperkt wat erin gaat (leeg is genoeg voor de klus).
export function tankMachine(w, uid, plek, maxLiter = Infinity) {
  const m = M.vind(getBedrijf(), uid);
  if (!m) return { ok: false, reden: 'Die machine heb je niet.' };
  const r = M.tankBij(m, plek, w.money || 0, maxLiter);
  if (r.ok) { noteMoney(plek === 'pomp' ? 'Brandstof' : 'Overige uitgaven'); w.money -= r.kosten; B.uitgaven(getBoerderij(), r.kosten, 'brandstof'); }
  return bedrijfActie(r);
}

export function onderhoudMachine(w, uid) {
  const m = M.vind(getBedrijf(), uid);
  if (!m) return { ok: false, reden: 'Die machine heb je niet.' };
  const r = M.onderhoud(m, w.money || 0);
  if (r.ok) { noteMoney('Overige uitgaven'); w.money -= r.kosten; B.uitgaven(getBoerderij(), r.kosten, 'onderhoud'); }
  return bedrijfActie(r);
}

// Een machine draait (boerderijwereld.js): uren speltijd en belasting 0, 1 of 2. Houdt de staat bij; slaat hooguit elke twee seconden op.
export function draaiMachine(uid, uren, belasting) {
  const m = M.vind(getBedrijf(), uid);
  if (!m) return {};
  const r = M.draai(m, uren, belasting);
  vuil = true;
  markeer();
  return r;
}

// De loonwerker doet een klus op je actieve perceel (ook de vrije klussen), tegen een bedrag per hectare en met jouw materiaal.
export function loonwerk(w, taak) {
  const b = getBoerderij();
  if (!M.loonwerkBestaat(taak)) return { ok: false, reden: 'Dat doet de loonwerker niet.' };
  const m = B.magTaak(b, taak, Infinity, { vrij: true });
  if (!m.ok) return m;
  const loon = M.loonwerkKosten(taak, PC.actiefPerceel(b.bedrijf).ha);
  const totaal = loon + m.kosten.totaal;
  if ((w.money || 0) < totaal) return { ok: false, reden: `Je hebt ${euro(totaal)} nodig (loon ${euro(loon)}${m.kosten.totaal ? `, materiaal ${euro(m.kosten.totaal)}` : ''}).` };
  noteMoney('Winkels'); w.money -= totaal;
  B.uitgaven(b, loon, 'loonwerk', b.veldVan);
  const uit = B.rondTaakAf(b, taak, M.LOONWERKER.kwaliteit, { vrij: true, overloop: true });
  markeer();
  return { ok: true, loon, kosten: totaal, ...uit };
}

// De loonwerker brengt de oogst uit de schuur naar de afnemer: een deel van de opbrengst is voor hem, de rit is niet helemaal netjes.
export function loonwerkAfleveren(w) {
  const b = getBoerderij();
  const r = B.lever(b, 0.9);
  if (!(r.kg > 0)) return { ok: false, reden: 'De schuur is leeg.' };
  const fee = Math.round(r.bedrag * M.LOONWERK_AFLEVEREN);
  const betaald = loopbaanVerdien(w, VAK, r.bedrag - fee, { xp: 4, n: 1, uniek: r.gewas, rubriek: 'Overig inkomsten' });
  const contract = verwerkLevering(w, b, r);
  B.uitgaven(b, fee, 'loonwerk', null);
  markeer();
  return { ok: true, ...r, fee, betaald, contract };
}

// Een lading van de aanhanger bij de afnemer: verkopen met de loonfactor van Landbouw. vracht: { gewas, kg, kwaliteit, veld }.
// groepsn (samen boeren, #1476): zoveel spelers boerden samen; de opbrengst gaat met 1+1=3 omhoog. De oogst is van wie het spel opende: er gaat
// niets vanzelf naar de gasten van de sessie (deel: false); wie meeboerde, krijgt zijn loonwerk apart (boerderijwereld.js).
export function leverLading(w, vracht, kwaliteit = 1, { groepsn = 1 } = {}) {
  const b = getBoerderij();
  const r = B.leverVracht(b, vracht, kwaliteit);
  if (!(r.kg > 0)) return { ...r, betaald: 0 };
  const basis = metGroepsbonus(r.bedrag, groepsn);
  const betaald = loopbaanVerdien(w, VAK, basis, { xp: 14, n: 1, uniek: r.gewas, rubriek: 'Overig inkomsten', deel: false });
  if (basis > r.bedrag) { B.boek(b, { omzet: basis - r.bedrag, veld: vracht.veld }); b.totaal.omzet += basis - r.bedrag; }
  const contract = verwerkLevering(w, b, r);
  markeer();
  return { ...r, betaald, contract };
}

// De bank (Boerenbank Noordhoek, verzonnen): een kleine lening en aflossen.
export function leenGeld(w, bedrag) {
  const r = B.leen(getBoerderij(), bedrag);
  if (r.ok) { noteMoney('Lening'); w.money += r.bedrag; legVast(w); }
  return r;
}

export function losAf(w, bedrag) {
  const r = B.los(getBoerderij(), bedrag, w.money || 0);
  if (r.ok) { noteMoney('Overige uitgaven'); w.money -= r.bedrag; legVast(w); }
  return r;
}

export { naamMachine };
