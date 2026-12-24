// Loopbaan (#381): de haken van het spel naar loopbaan.js. Houdt het profiel van deze speler bij in de eigen opslag
// (gde-loopbaan-v1, los van elke savegame), betaalt het loon met de loonfactor van het niveau en meldt een niveau omhoog
// als een kaartje. Geen DOM en geen THREE (de meldingen lopen via world.addMessage): scripts/loopbaan_live_test.mjs.
//
// Samen spelen: de gastheer deelt een beloning met de gasten (coopnet.js deelMetGasten) en stuurt het vak en het deel
// van de punten mee in hetzelfde bericht; de gast verdient daar op zijn eigen apparaat zijn eigen loonfactor over en
// telt de punten bij zijn eigen profiel (loopbaanGast). Een gast draait updateGameplay niet; zijn tellers lopen dus
// alleen via die beloningen.

import { careerTalk } from './careerbeats.js';
import { terugblikTalk, VERVOER_VLAG } from './vervoer.js'; // ook: meldt de rangmomenten van bus, taxi en trein aan (rankmoments.js)
import { luchtTerugblikTalk, BALLON_VLAG } from './airstory.js'; // ook: meldt de rangmomenten van Lucht aan (rankmoments.js)
import { terugblikTalk as waterTerugblik, WATER_VLAG } from './boatcareer.js'; // idem voor het vak Water (rondvaart en binnenvaart)
import { rangHook as vrachtRangHook, introTalk as vrachtIntro } from './truckcareer.js'; // meldt de rangmomenten van het vak Vrachtwagen aan (rankmoments.js)
import { storyWorldOpen, storyGateHint, storyFlag, storyEarlyPay } from './storyquery.js';
import { KEYS } from './storagekeys.js';
import { loonFactor as evenementFactor } from './evenementtaken.js';   // #1379: een taak bij een gezamenlijk evenement betaalt iets meer
import { LATER_IN_VERHAAL } from './sidejobgate.js';
import { euro } from './geldtekst.js';
import { noteMoney } from './finance.js';
import { zetGarageKorting } from './economy.js';
import { barkNaKlus, nieuweBarkState, isGesproken, spreekBark } from './loopbaanbarks.js'; // #1389: een zin per vak en rang na een klus
import { playerBusy } from './busy.js';
import { hoofdspeler } from './players.js';
import * as L from './loopbaan.js';
import { makeRankHook } from './rankmoments.js';
import { gebiedenOpUniek, gebiedenOpStat } from './gebiedenlive.js';
// #846: de eerste klussen en de prestatie "De Duizendpoot" lopen via de bestaande prestatiehaken (recordStat/
// setStatMax in achievements.js); die module importeert geen loopbaan, dus er is geen cyclus.
import { setStatMax } from './achievements.js';

// #674: de garagekorting van een meester in een vervoersvak, via de haak in economy.js (garages.js
// hoeft de loopbaan zo niet te importeren). De haak leest pas bij gebruik, dus het profiel is dan geladen.
zetGarageKorting(() => L.garageKorting(getProfiel()));

const SCHRIJF_VERTRAGING_MS = 1500;
// Een gast krijgt de volle punten en het volle bedrag van de gastheer (coopnet.js deelMetGasten, #452).

let profiel = null;
let opslagOverride = null;
let poort = null;          // () => true zolang cheats de prestaties blokkeren
let momentopname = null;   // () => { stats, sets }: wat de prestaties al telden, voor een eerste keer
let timer = 0;
let vuil = false;
const luisteraars = new Set();

// Rangmomenten (rankmoments.js, docs/RANKMOMENTS.md): wat de speler al zag staat in zijn eigen profiel (momenten); het afspelen
// gaat via playRankMoment. De haak wordt bij elke niveau-omhoog gevoed (meldOmhoog) en leeggemaakt door rankmomentsrun.js.
function playRankMoment(m, w) {
  const s = m.scene;
  if (s.soort === 'spel') return s.speel(w, { vak: m.vak, rang: m.rang });
  if (s.soort === 'kaart') {
    if (!w || !w.addMessage) return false;
    w.addMessage(`${s.wie}: ${s.tekst}`, 6.5, { kind: 'missie', kicker: 'Loopbaan', key: 'rangmoment-' + m.id });
    return true;
  }
  // #1373: een regel met een opname (de boer, sinds de stemronde) wordt ingesproken; zonder opname blijft hij tekst. Tessa heet in de bank Anita.
  const BANK_NAAM = { Tessa: 'Anita', Ypie: 'Ypie Boekema', Jorrit: 'Jorrit Tilma' };
  const bouw = (rec) => s.regels.map(([speaker, text]) => { const v = rec ? rec(BANK_NAAM[speaker] || speaker, text) : null; return { speaker, text, voice: v, channel: 'stem', textOnly: !v }; });
  import('./missionstory.js').then((ms) => bouw(ms.lineRecording), () => bouw(null)).catch(() => bouw(null))
    .then((regels) => import('./storytalk.js').then((x) => x.playTalk(regels, { id: 'rangmoment:' + m.id }))).catch(() => {});
  return true;
}
export const rankHook = makeRankHook({
  store: { gezien: (id) => L.momentGezien(getProfiel(), id), markeer: (id) => { if (L.markeerMoment(getProfiel(), id)) markeer(); } },
  speel: playRankMoment,
});

const opslag = () => {
  if (opslagOverride !== null) return opslagOverride;
  try { return typeof localStorage !== 'undefined' ? localStorage : null; } catch (e) { return null; }
};

function lees() {
  const st = opslag();
  let raw = null;
  try { raw = st ? st.getItem(KEYS.loopbaan) : null; } catch (e) { raw = null; }
  if (raw == null) {
    // een eerste keer: een deel van wat de prestaties al telden, zodat wie al lang speelt niet bij nul begint
    let snap = null;
    try { snap = momentopname ? momentopname() : null; } catch (e) { snap = null; }
    return snap ? L.zaaiUitPrestaties(snap.stats, snap.sets) : L.nieuwProfiel();
  }
  return L.normaliseer(raw);
}

// Het profiel van deze speler (geladen bij de eerste vraag).
export function getProfiel() {
  if (!profiel) profiel = lees();
  return profiel;
}

// De baan Hunze Vrachtvervoer leest de rang van deze speler in het vak Vrachtwagen (sidejob_vracht.js, vrachtbeurs per rang).
vrachtRangHook.haal = () => L.niveauVoorVak(getProfiel(), 'vracht');

export function schrijfNu() {
  timer = 0;
  if (!vuil) return;
  const st = opslag();
  if (!st) return;
  try {
    // een tweede tabblad kan ook geschreven hebben: neem per vak het grootste
    let nu = getProfiel();
    let bestaand = null;
    try { bestaand = st.getItem(KEYS.loopbaan); } catch (e) { bestaand = null; }
    if (bestaand != null) nu = profiel = L.voegSamen(nu, bestaand);
    st.setItem(KEYS.loopbaan, JSON.stringify(nu));
    vuil = false;
  } catch (e) { /* opslag vol of geblokkeerd: de loopbaan blijft in dit spel, de rest werkt */ }
}

function markeer() {
  vuil = true;
  for (const f of luisteraars) { try { f(profiel); } catch (e) { /* de luisteraar is niet ons probleem */ } }
  if (!timer && typeof setTimeout === 'function') { timer = setTimeout(schrijfNu, SCHRIJF_VERTRAGING_MS); if (timer && timer.unref) timer.unref(); }
}

// Eenmalig bij het opstarten (achievementtracker.js): hoe de prestaties heten die al geteld zijn en of cheats de tellers blokkeren.
export function initLoopbaan({ gate = null, snapshot = null, opslag: st } = {}) {
  if (vuil) schrijfNu(); // een nieuwe start verliest niets wat nog niet geschreven was
  poort = gate;
  momentopname = snapshot;
  if (st !== undefined) opslagOverride = st;
  profiel = null;
  vuil = false;
  getProfiel();
  eersteKlussenBijwerken(null); // #846: teller en prestatie ook voor een bestaand, oud of gezaaid profiel
  if (!opslagLeestAl()) { vuil = true; schrijfNu(); }
  if (typeof window !== 'undefined' && window.addEventListener) window.addEventListener('pagehide', () => { if (timer) clearTimeout(timer); schrijfNu(); });
  return profiel;
}
function opslagLeestAl() {
  const st = opslag();
  try { return !!st && st.getItem(KEYS.loopbaan) != null; } catch (e) { return true; }
}

// Een luisteraar (het Loopbaan-scherm) hoort van elke verandering; geeft een functie om hem weer weg te halen.
export function opVeranderen(f) {
  luisteraars.add(f);
  return () => luisteraars.delete(f);
}

const geblokkeerd = () => { try { return !!(poort && poort()); } catch (e) { return false; } };

// #846: de teller van de eerste klussen en de prestatie "De Duizendpoot". De maatstaf is de eerste klus die
// echt gedaan is (loopbaan.js eersteKlusGedaan: punten of teller > 0), niet de menuknop. De stand gaat als
// levensduur-teller naar de prestaties (setStatMax: alleen omhoog, dus een oude of gezaaide stand telt mee en
// de prestatie ontgrendelt vanzelf bij negentien). Zonder wereld (bij het laden) telt het alleen mee.
export const EERSTE_KLUS_STAT = 'careerFirstJobs';
function eersteKlussenBijwerken(w) {
  const p = getProfiel();
  const stand = L.eersteKlusStand(p);
  setStatMax(w, EERSTE_KLUS_STAT, stand.gedaan);
  if (!stand.klaar || L.duizendpootKlaar(p)) return 0;
  // Uitbetalen kan pas met een portemonnee; een gezaaid of oud profiel dat al op negentien staat, krijgt het
  // bedrag bij de eerstvolgende loopbaangebeurtenis. Cheats die de prestaties blokkeren houden ook dit tegen.
  if (!w || geblokkeerd()) return 0;
  if (!L.markeerDuizendpoot(p)) return 0;
  markeer();
  const bedrag = L.DUIZENDPOOT_EURO;
  noteMoney('Overig inkomsten');
  w.money = (w.money || 0) + bedrag;
  // Samen spelen: de loopbaan is van de speler en dit is een mijlpaal van zijn eigen apparaat. Het bedrag gaat
  // daarom niet mee in coopDeel; gasten verdienen hun eigen loopbaan in hun eigen spel (docs/LOOPBAAN.md).
  if (w.addMessage) w.addMessage(`${L.DUIZENDPOOT_TITEL}: alle ${stand.totaal} loopbanen begonnen. +${euro(bedrag)}`, 6, { kind: 'prestatie', kicker: 'Loopbaan', key: 'loopbaan-duizendpoot' });
  return bedrag;
}

// De kalenderdag van het spel voor de evenementen (main.js zet hem; zonder spel is het dag 0 en is er geen evenement). Een haak, zodat dit bestand de kalender niet hoeft te importeren.
let kalenderDag = () => 0;
export const setEvenementDag = (fn) => { kalenderDag = typeof fn === 'function' ? fn : () => 0; };

// Het loon voor een bedrag in dit vak, met de factor van het niveau van deze speler.
export function loopbaanLoon(vak, basis) {
  const loon = L.loon(getProfiel(), vak, basis);
  const f = storyEarlyPay(vak);   // een vroeg gestarte loopbaan betaalt 75 procent tot het verhaal de wereld zelf opent (career_early.js)
  const betaald = f < 1 && loon > 0 ? Math.max(1, Math.round(loon * f)) : loon;
  // #1379: bij een gezamenlijk evenement (Oogstfeest, Dag van de Vaart, kermis, ...) betaalt het werk dat erbij hoort 15 procent meer; per speler, via de eigen loopbaan
  let ev = 1;
  try { ev = evenementFactor(vak, kalenderDag()); } catch (e) { ev = 1; }
  return ev > 1 && betaald > 0 ? Math.max(1, Math.round(betaald * ev)) : betaald;
}

// Een prijs die je zelf betaalt (een treinkaartje): vaste reizigers krijgen korting, omgekeerd evenredig met de loonfactor.
export function loopbaanPrijs(vak, bedrag) {
  if (!(bedrag > 0)) return 0;
  return Math.max(1, Math.round(bedrag / L.loonFactor(getProfiel(), vak)));
}

// Een niveau omhoog als kaartje (hudcards via world.addMessage; titel, vak en wat het oplevert).
function meldOmhoog(w, o) {
  if (!w || !w.addMessage) return;
  const info = L.vakInfo(o.vak);
  const plus = L.percentage(L.factorVoorNiveau(o.naar));
  // het koppelmoment bij het eerste niveau omhoog (careerbeats.js): ze kijken samen terug op wie hier goed was
  rankHook.omhoog(w, o); // aangemelde rangmomenten van dit vak en deze rang (rankmoments.js); geen moment = alleen het kaartje
  if (o.naar === 2) import('./storytalk.js').then((m) => m.playTalk(careerTalk(o.vak, 'koppel'), { id: 'loopbaan-koppel:' + o.vak, delay: 6 })).catch(() => {});
  w.addMessage(`${o.titel}: ${info.naam} niveau ${o.naar}, ${plus}% meer loon`, 5, { kind: 'prestatie', kicker: 'Loopbaan', key: 'loopbaan-' + o.vak });
  // een niveau dat een handeling geeft, zegt erbij wat je nu kunt (#437): niveau 3 bij Spoor is kaartjes knippen, geen getal
  const kan = L.vaardigheidVan(o.vak, o.naar);
  if (kan) w.addMessage(`${kan.titel}: ${kan.wat}`, 6.5, { kind: 'tip', kicker: 'Loopbaan', key: 'loopbaan-kan-' + o.vak });
}

// #1389: na een klus mompelt de speler soms een zin die bij zijn vak en niveau past (loopbaanbarks.js). Lokaal per speler,
// geen opslag: alleen een kaartje met de ondertitel. Niet bij een niveau omhoog (dat heeft zijn eigen kaartje) en niet in een film.
const barkState = nieuweBarkState();
function barkNaKlusMelden(w, vak) {
  if (!w || !w.addMessage || w.paused || !Number.isFinite(w.time)) return;
  const niveau = L.niveauVoorVak(getProfiel(), vak);
  const tekst = barkNaKlus(barkState, vak, niveau, w.time, { bezig: playerBusy(w, ['cinematic']).busy });
  if (!tekst) return;
  const ik = hoofdspeler(w);
  const anita = !!(ik && ik.character === 'anita');
  w.addMessage(`${anita ? 'Tessa' : 'Tammo'}: ${tekst}`, 3.5, { kind: 'tip', kicker: 'Loopbaan', key: 'loopbaan-bark' });
  // de eerste zes zinnen per set hebben een opname in de lines-manifest ("Tammo|<zin>", "Anita|<zin>"); zonder opname blijft het de ondertitel
  if (isGesproken(vak, niveau, tekst)) {
    Promise.all([import('./linevoice.js'), import('./audio.js')])
      .then(async ([lv, au]) => {
        if (lv.ensureCareerBarkVoices) await lv.ensureCareerBarkVoices();
        spreekBark({ anita, vak, niveau, tekst, lookup: lv.lineVoiceFor, speel: au.playLineVoice });
      })
      .catch(() => {});
  }
}

// Tel een gebeurtenis in een vak: teller (n), punten en een nieuwe plek. Geeft de punten terug (voor de gasten).
export function loopbaanTel(w, vak, opties = {}) {
  if (geblokkeerd()) return { xp: 0, omhoog: null };
  const r = L.tel(getProfiel(), vak, opties);
  // de eerste punten in een vak beginnen die loopbaan (#431): de verhaalstap die erbij hoort telt daarna als gedaan
  const begonnen = r.xp > 0 || (opties.n || 0) > 0 ? L.startVak(getProfiel(), vak).nieuw : false;
  if (r.xp > 0 || (opties.n || 0) > 0 || begonnen) markeer();
  if (r.xp > 0 || (opties.n || 0) > 0) eersteKlussenBijwerken(w); // #846: de teller, de prestatie en eenmalig €2.000
  if (r.omhoog) meldOmhoog(w, r.omhoog);
  else if (r.xp > 0 || (opties.n || 0) > 0) barkNaKlusMelden(w, vak);
  if (typeof opties.uniek === 'string' && opties.uniek) gebiedenOpUniek(w, opties.uniek); // gebieden veroveren (#414)
  return r;
}

// #846: ook een speler die al op negentien stond (een gezaaid of oud profiel) krijgt het bedrag zodra er een
// wereld met een portemonnee is; loopbaankaarten.js roept dit bij een verhaalstapwissel aan. Idempotent.
export function controleerDuizendpoot(w) {
  if (geblokkeerd()) return 0;
  return eersteKlussenBijwerken(w);
}

// Een loopbaan zelf beginnen (#431), vanuit het Loopbaan-scherm: hij telt daarna als gedaan voor de verhaalstap
// die erbij hoort, ook als je die stap nog niet hebt gehaald. Geeft de eerste klus terug.
export function startLoopbaan(w, vak) {
  const info = L.vakInfo(vak);
  if (!info) return { gestart: false, nieuw: false, start: null };
  // de ontgrendelpoort (unlockgate.js, #1131): een nieuw spel opent een loopbaan via het verhaal; een begonnen vak of een oude save is nooit dicht
  if (!L.isGestart(getProfiel(), vak) && !storyWorldOpen(vak)) {
    if (w && w.addMessage) w.addMessage(storyGateHint(vak) || LATER_IN_VERHAAL, 4.5, { kind: 'missie', key: 'loopbaan-poort-' + vak });
    return { gestart: false, nieuw: false, start: null };
  }
  const r = L.startVak(getProfiel(), vak);
  if (!r.nieuw) return r;
  markeer();
  controleerDuizendpoot(w); // #846: een speler die alle eerste klussen al had, krijgt het bedrag hier
  if (w && w.addMessage) {
    w.addMessage(`Loopbaan begonnen: ${info.naam}. Eerste klus: ${r.start.klus}`, 4.5, { kind: 'prestatie', kicker: 'Loopbaan', key: 'loopbaan-start-' + vak });
  }
  // de terugblik van vervoer (vervoer.js, bijbel 02 §0b): wie de aanleiding niet zelf speelde hoort in twee regels wie Dries is en wat er gebeurde
  const terug = [...terugblikTalk(vak, { gezien: storyFlag(VERVOER_VLAG) }), ...luchtTerugblikTalk(vak, { gezien: storyFlag(BALLON_VLAG) }), ...waterTerugblik(vak, { gezien: storyFlag(WATER_VLAG) }), ...vrachtIntro(vak, { naLoket: L.isGestart(getProfiel(), 'kantoor') })]; // lucht en water idem: Gerlof en de ballon (airstory.js)
  if (terug.length) import('./storytalk.js').then((m) => m.playTalk(terug, { id: 'loopbaan-terugblik:' + vak, delay: 2 })).catch(() => {});
  // de vraag van de dag (careerbeats.js): Tammo en Tessa over het vak, als korte ondertitelpraat; nooit een eis
  import('./storytalk.js').then((m) => m.playTalk(careerTalk(vak, 'vraag'), { id: 'loopbaan-vraag:' + vak, delay: 4 })).catch(() => {});
  return r;
}

// Is deze loopbaan al begonnen (voor het scherm en de verhaalstap)?
export const isLoopbaanGestart = (vak) => L.isGestart(getProfiel(), vak);

// Wat de gastheer zijn gasten meestuurt bij een gedeelde beloning.
export function loopbaanDeel(vak, basis, xp = 0) {
  return { vak, basis: Math.max(0, Math.floor(basis || 0)), xp: Math.max(0, Math.round(xp || 0)) };
}

// Verdien geld in een vak: het basisbedrag keer de loonfactor gaat in de portemonnee, de punten in het vak, en de gasten
// krijgen hun deel (met hun eigen factor). Geeft het uitbetaalde bedrag terug.
export function loopbaanVerdien(w, vak, basis, { xp = 0, n = 0, uniek = null, rubriek = null, deel = true } = {}) {
  const betaald = loopbaanLoon(vak, basis);
  if (betaald > 0) {
    // audit werk-kader 09-12: 'Overig inkomsten' (of geen rubriek) boekt in het kasboek op de naam van het vak (Landbouw, Vissen, ...), zodat de boer ziet wat zijn land oplevert
    noteMoney(rubriek && rubriek !== 'Overig inkomsten' ? rubriek : ((L.vakInfo(vak) || {}).naam || rubriek));
    w.money += betaald;
  }
  loopbaanTel(w, vak, { n, xp, uniek });
  if (deel && w.coopDeel && betaald > 0) w.coopDeel(betaald, loopbaanDeel(vak, basis, xp));
  return betaald;
}

// achievements.js recordStat: een gebeurtenis die de prestaties al telden en die geen eigen haak heeft.
// Met premie (zie STAT_VAK) is dit ook geld voor vakken die anders niets uitbetalen.
// De laatst betaalde premie per teller (S1, #1475): een minigame leest hem direct na recordStat voor zijn uitslagbanner, die eerst
// €0 toonde terwijl er wel een premie binnenkwam.
const laatstePremie = new Map();
export function premieVanLaatste(key) {
  const b = laatstePremie.get(key) || 0;
  laatstePremie.delete(key);
  return b;
}

export function loopbaanOpStat(w, key, n = 1) {
  if (w && n > 0) gebiedenOpStat(w, key); // gebieden veroveren (#414): ook tellers zonder vak
  const r = L.STAT_VAK[key];
  if (!r || !w || !(n > 0)) return;
  const keer = Math.max(1, Math.round(n));
  if (r.premie && !r.premieBijMedaille) {
    const b = loopbaanVerdien(w, r.vak, r.premie * keer, { xp: r.xp * keer, n: r.n * keer, rubriek: 'Overig inkomsten' });
    laatstePremie.set(key, b);
    if (b > 0 && w.addMessage) w.addMessage(`Premie: ${euro(b)}`, 2.5, { kind: 'geld', key: 'loopbaan-premie' });
  } else {
    loopbaanTel(w, r.vak, { n: r.n * keer, xp: r.xp * keer });
  }
}

// De premie van een teller met premieBijMedaille (S1, #1475): alleen met een medaille, zonder extra punten (die telde recordStat al).
// Geeft het betaalde bedrag, voor de uitslagbanner.
export function loopbaanPremie(w, key, medal) {
  const r = L.STAT_VAK[key];
  if (!r || !r.premie || !w || !((medal | 0) > 0)) return 0;
  return loopbaanVerdien(w, r.vak, r.premie, { rubriek: 'Overig inkomsten' });
}

// Kilometers (achievementtracker.js): per vak punten volgens KM_XP.
export function loopbaanKm(w, vak, meters) {
  const k = L.kmPunten(vak, meters);
  if (k.n > 0) loopbaanTel(w, vak, k);
}

// coopnet.js: een beloning van de gastheer bij een gast. Geeft het bedrag voor de portemonnee van de gast terug:
// zijn eigen factor over het deel dat de gastheer stuurde, en de punten gaan naar zijn eigen profiel.
export function loopbaanGast(w, geld, vak, xp = 0) {
  if (!L.vakInfo(vak)) return geld;
  const bedrag = L.gastBedrag(getProfiel(), geld, vak);
  const punten = Number.isFinite(xp) && xp > 0 ? Math.min(500, xp) : 0;
  if (punten) loopbaanTel(w, vak, { xp: punten });
  return bedrag;
}

// Voor het scherm en de tests.
export const loopbaanSamenvatting = () => L.samenvatting(getProfiel());
// #846: de overkoepelende teller (eerste klussen) en de blijvende titel "De Duizendpoot", voor het Loopbanen-scherm
// en de Te-doen-rij. Puur afgeleid uit het profiel, dus per speler en zonder eigen opslagsleutel.
export const loopbaanEersteKlussen = () => L.eersteKlussen(getProfiel());
export const loopbaanEersteKlusStand = () => L.eersteKlusStand(getProfiel());
// #846: een kaartje van loopbaankaarten.js eenmalig onthouden in het profiel van deze speler (normaliseer bewaart het).
export function markeerKaartGezien(vak) {
  const nieuw = L.markeerKaart(getProfiel(), vak);
  if (nieuw) markeer();
  return nieuw;
}
// #674: de hoogste titel buiten het Loopbanen-scherm en de niet-geldelijke voordelen per groep.
export const loopbaanTeken = () => L.loopbaanTeken(getProfiel());
export const loopbaanVoordelen = () => L.voordelenVan(getProfiel());
export const loopbaanGarageKorting = () => L.garageKorting(getProfiel());
export const loopbaanKermisGratis = () => L.kermisGratis(getProfiel());
export function zetProfielVoorTest(p, st) {
  profiel = p ? L.normaliseer(p) : null;
  if (st !== undefined) opslagOverride = st;
  vuil = false;
  if (timer) { clearTimeout(timer); timer = 0; }
}
