// Economiesim (#985 punt 45): een speelsessie van N uur, per bron inkomen en per post kosten, met de bestaande data.
// Puur en deterministisch (geen willekeur, geen klok, geen opslag): scripts/economie_sim_test.mjs bewaakt de uitkomst,
// docs/BALANS-21-11.md onderbouwt de keuzes. De tijden per gebeurtenis zijn schattingen uit de speeltesten (dezelfde als in
// scripts/loopbaan_balans_test.mjs); de test beschermt de verhoudingen, niet de seconden.
import { START_MONEY, SIDEJOB_PAY_MULT, PG_PRIZE, EIERBAL_FIND_PAY, bustFine, repairCost, SPEED_FINE } from '../../game/js/economy.js';
import { VEHICLE_STOCK } from '../../game/js/shopdata.js';
import { PERCELEN } from '../../game/js/percelen.js';
import * as L from '../../game/js/loopbaan.js';

// Het verhaal: 30 missies met samen 24.350 euro beloning (scripts/endgame_economie_test.mjs), in ongeveer 12 uur spelen.
export const VERHAAL = { beloning: 24350, missies: 30, uren: 12 };

// Inkomen per uur actief spelen per bron, op niveau 1 (factor 1,0). bezetting: het deel van de tijd dat je echt aan het
// verdienen bent (de rest is rijden naar de volgende klus). perUur is bruto, zonder bezetting.
export const BRONNEN = {
  missie: { naam: 'verhaalmissies', perUur: VERHAAL.beloning / VERHAAL.uren },
  bijbaan: { naam: 'bijbaantjes (bus, bezorger, balie)', perUur: ((90 + 40 + 60) / 3) * SIDEJOB_PAY_MULT * 60 / 1.8, bezetting: 0.6, loopbaan: 'bus' },
  boerderij: { naam: 'eigen boerderij', perUur: 330 * 60 / 10, bezetting: 0.8, loopbaan: 'landbouw' },
  padel: { naam: 'padel', perUur: 100 * 60 / 6, bezetting: 0.8, loopbaan: 'padel' },
  hengelen: { naam: 'hengelen (vrij)', perUur: 0.6 * 60 / (11 / 60), bezetting: 1, loopbaan: 'hengelen' },
  race: { naam: 'racen en driften', perUur: 17.5 * 60 / 4.2, bezetting: 0.8, loopbaan: 'race' },
  postgame: { naam: 'revanche-uitdaging (goud)', perUur: PG_PRIZE[3] * 60 / 20, bezetting: 0.9 },
  eierbal: { naam: 'eierballen zoeken', perUur: EIERBAL_FIND_PAY * 60 / 6, bezetting: 0.7 },
  // De voetbalcarrière (#1116): zelf elke ronde spelen, gemeten met scripts/voetbal_carriere_sim.mjs (ongeveer 800 euro per actief uur over drie seizoenen, sinds de
  // kwaliteitsronde 0.70 (S5) anderhalf keer uitrekenen; was 420); scripts/voetbal_balans_test.mjs bewaakt dat de sim dit blijft opleveren.
  voetbal: { naam: 'voetbalcarrière (zelf spelen)', perUur: 800, bezetting: 1, loopbaan: 'buiten' },
};

// Hoe een speler van 10 uur zijn tijd verdeelt (de som is 1; de revanches horen bij het eindspel en tellen hier niet mee).
// voetbal staat op 0: de standaardsessie blijft zoals gemeten; economie_sim_test geeft een verdeling mee waarin een deel van de tijd naar het voetbal gaat.
export const VERDELING = { missie: 0.40, bijbaan: 0.25, boerderij: 0.08, padel: 0.04, hengelen: 0.03, race: 0.05, postgame: 0, eierbal: 0.05, voetbal: 0 };

// Eerste klus per loopbaan: minuten dat de klus zelf duurt; REISTIJD_MIN komt per loopbaan bovenop (naar de startplek).
export const EERSTE_KLUS = { trein: 1.5, bus: 1.7, taxi: 2, bezorg: 1.7, vracht: 2.5, water: 2.5, lucht: 3, handhaving: 2, kantoor: 2, podium: 2,
  horeca: 2, kermis: 2, landbouw: 3.5, klus: 2, padel: 6, golf: 12, hengelen: 7, race: 3.5, buiten: 3 };
export const REISTIJD_MIN = 3;
// Wat die eerste klus zelf al uitbetaalt (euro, geschat uit de bijbaan- en premietabellen): de bonus komt hier bovenop.
export const EERSTE_KLUS_LOON = { trein: 0, bus: 135, taxi: 60, bezorg: 60, vracht: 150, water: 100, lucht: 25, handhaving: 70, kantoor: 90, podium: 60,
  horeca: 20, kermis: 50, landbouw: 100, klus: 90, padel: 100, golf: 20, hengelen: 10, race: 15, buiten: 10 };

export function duizendpootInspanning() {
  const ids = Object.keys(EERSTE_KLUS);
  const minuten = ids.reduce((s, id) => s + EERSTE_KLUS[id] + REISTIJD_MIN, 0);
  const loon = ids.reduce((s, id) => s + EERSTE_KLUS_LOON[id], 0);
  return { vakken: ids.length, minuten, uren: minuten / 60, loon };
}

// Kosten per speeluur: reparaties, boetes, munitie en kleine uitgaven.
export const KOSTEN = {
  reparatie: { naam: 'reparaties', perUur: 2 * repairCost(40, 1, false) },        // twee schades van 40% en een deuk
  aanhouding: { naam: 'aanhoudingen', perUur: bustFine(2, 3000) },               // eens per uur, twee sterren (opgepakt of neergegaan: sinds S1 kost dat hetzelfde)
  snelheid: { naam: 'snelheidsboetes', perUur: 2 * SPEED_FINE[0] },
  winkel: { naam: 'winkel (munitie, eten, kleding)', perUur: 120 },
};

export const EERSTE_AUTO = 'mug';
export const EERSTE_PERCEEL = PERCELEN.filter((p) => p.koop > 0).reduce((m, p) => (p.koop < m.koop ? p : m));
const DUURSTE_AUTO = Math.max(...Object.values(VEHICLE_STOCK).filter((v) => v.kind === 'car' && !v.unlock).map((v) => v.price));

// Een sessie. opties: { uren, duizendpoot (euro), factor (loonfactor over de bronnen met een vak), verdeling (aandeel van de tijd per bron; standaard VERDELING) }.
export function simuleer({ uren = 10, duizendpoot = L.DUIZENDPOOT_EURO, factor = 1, verdeling = VERDELING } = {}) {
  const per = {};
  let bruto = 0;
  for (const [id, b] of Object.entries(BRONNEN)) {
    const uur = uren * (verdeling[id] || 0);
    const geld = uur * b.perUur * (b.bezetting ?? 1) * (b.loopbaan ? factor : 1);
    per[id] = { uur, geld, perUur: uur ? geld / uur : 0 };
    bruto += geld;
  }
  const kosten = Object.values(KOSTEN).reduce((s, k) => s + k.perUur * uren, 0);
  const inz = duizendpootInspanning();
  const bonus = uren >= inz.uren ? duizendpoot : 0;
  const netto = bruto - kosten + bonus;
  const netPerUur = (bruto - kosten) / uren;
  const tijdTot = (bedrag) => Math.max(0, (bedrag - START_MONEY) / netPerUur * 60); // minuten
  return {
    uren, per, bruto, kosten, bonus, netto, netPerUur, bonusUren: bonus / netPerUur,
    minutenEersteAuto: tijdTot(VEHICLE_STOCK[EERSTE_AUTO].price), minutenEerstePerceel: tijdTot(EERSTE_PERCEEL.koop),
    // inflatie: vermogen na afloop gedeeld door de prijs van de duurste vrij te koop staande auto
    inflatie: (START_MONEY + netto) / DUURSTE_AUTO,
  };
}

// --- De norm per geldbron (S1 kwaliteitsronde 0.70, #1475) ---------------------------------------------------------------
// Eén maat voor elke bron: actief werk levert 1.500-2.500 euro per uur, een herhaalbare bron hoogstens 3.000, een baan in de
// bijbaanlijst minstens 800, en wat vanzelf binnenkomt (passief) hoogstens de helft van actief werk. Gemeten bij goed spel: elke
// ronde gehaald, een bijbaan met een volle reeks op niveau 1 en loopbaanfactor 1 (de groei van niveau en loopbaan is de beloning
// voor vooruitgang, die komt erbovenop). Een speldag is 24 minuten (daynight.js); een bron met een limiet per speldag rekent met
// die limiet. De tijden per ronde zijn schattingen (sprinten 6,4 m/s met een omweg van 30%); de bedragen komen uit de code.
// scripts/economie_bronnen_test.mjs bewaakt de norm.
import { keuzePay, KEUZE_IDS, KEUZE_NEXT_DIST, QUESTIONS_PER_ROUND } from '../../game/js/keuzewerk.js';
import { BASIS as SNACK_BASIS, GROEP_AFSTAND } from '../../game/js/missie_snackbar.js';
import { cabaretPay, cabaretSchedule, boaVerdict, BOA_AFSTAND } from '../../game/js/casework.js';
import { revanchePrize, FJORD_SHIFT_BONUS, carbidPrize, cashVanLoot, CASHVAN_PER_DAY, PAWN_PER_DAY, HOGELAND_PRIZE } from '../../game/js/economy.js';
import { VLUCHT_LOON } from '../../game/js/luchtverkeer.js';
import { fjordPassief, FJORD_UPGRADE_DAG } from '../../game/js/fjordcijfers.js';
import { PASSIVE_CAP_DAY } from '../../game/js/bezitprijs.js';
import { MONEY_NORM, GAME_DAY_S } from '../../game/js/moneynorm.js';
import { SNACK, totalIncomePerMin } from '../../game/js/snackrules.js';

// De norm zelf staat in game/js/moneynorm.js (één bron, ook voor de rem op passief inkomen in bezitprijs.js); hier alleen met de namen van de sim.
export const NORM = { actief: [...MONEY_NORM.active], plafond: MONEY_NORM.cap, bijbaanMin: MONEY_NORM.sidejobMin, passiefDeel: MONEY_NORM.passiveShare };
export const DAG_S = GAME_DAY_S;
const SPRINT = 6.4, OMWEG = 1.3, VOLGENDE_RONDE_S = 1.6;
const loopS = (m) => (m * OMWEG) / SPRINT;
const gem = (r) => (r[0] + r[1]) / 2;
const opt = async (pad, naam, terug) => { try { const m = await import(pad); return m[naam] ?? terug; } catch (e) { return terug; } };
// Bedragen die (nog) in een module staan die niet in node laadt, of die pas met S1 bestaan: met een terugval op de oude waarde.
const KART_PRIJS = await opt('../../game/js/kartrace.js', 'KART_PRIJS', [0, 30, 20, 12, 6]);
const REGATTA_PRIJS = await opt('../../game/js/regattaplas.js', 'REGATTA_PRIJS', [0, 15, 25, 40]);
const PAWN_RESALE = await opt('../../game/js/economy.js', 'PAWN_BEST', 450);
const SKATE_PREMIE_NUL = await opt('../../game/js/loopbaan.js', 'STAT_VAK', {}).then((s) => (s.skateRuns && s.skateRuns.premieBijMedaille ? 0 : (s.skateRuns || {}).premie || 0));
const SKI_PREMIE_NUL = await opt('../../game/js/loopbaan.js', 'STAT_VAK', {}).then((s) => (s.skiRuns && s.skiRuns.premieBijMedaille ? 0 : (s.skiRuns || {}).premie || 0));

// Het loon van een bijbaanronde bij goed spel (sidejobs.js basisFor): basis x 1,5 x een volle reeks (1,6), plus de fooi.
export const bijbaanLoon = (base, tip = 0) => Math.round(base * SIDEJOB_PAY_MULT * 1.6) + tip;

const keuzeBeste = KEUZE_IDS.map((id) => keuzePay(id, QUESTIONS_PER_ROUND)).reduce((a, p) => (p.base + p.tip > a.base + a.tip ? p : a));
const cabaretBeats = cabaretSchedule(3.2).beats.filter((b) => b.cueAt != null).length;
const cabaretTop = cabaretPay(cabaretBeats * 3, cabaretBeats);
const cabaretNul = cabaretPay(0, cabaretBeats);
const boaGoed = boaVerdict({ ok: true });

// Een kroketketen op zijn grootst: alle vestigingen op het hoogste niveau (snackrules.js), per uur spelen.
const volleKeten = () => {
  const c = { outlets: {} };
  for (let i = 0; i < SNACK.maxOutlets; i++) c.outlets['o' + i] = { level: SNACK.maxLevel, till: 0 };
  return c;
};

// soort: actief, bijbaan (actief en in de bijbaanlijst), passief, misdaad (actief, met risico) of eenmalig (betaalt per trede één keer).
// loon: euro per ronde bij goed spel; ronde: seconden per ronde inclusief de weg naar de volgende; perDag: { n, daarna } = n rondes per
// speldag betalen \`loon\`, de rest \`daarna\`; nul: wat een ronde zonder invoer betaalt (null: zonder invoer eindigt de ronde niet).
export const BRON_NORM = {
  kantoor: { naam: 'kantoorklussen (keuzepaneel)', soort: 'bijbaan', bron: 'sidejob_keuze.js, keuzewerk.js', loon: bijbaanLoon(keuzeBeste.base, keuzeBeste.tip), ronde: loopS(gem(KEUZE_NEXT_DIST)) + QUESTIONS_PER_ROUND * 3.4 + 3 + VOLGENDE_RONDE_S, nul: null },
  snackbar: { naam: 'overlast bij de snackbar', soort: 'bijbaan', bron: 'sidejob_snackbar.js, missie_snackbar.js', loon: bijbaanLoon(SNACK_BASIS.snel, SNACK_BASIS.snelTip ?? 8), ronde: loopS(gem(GROEP_AFSTAND)) + 2 * 2.5 + 3.2 + VOLGENDE_RONDE_S, nul: null },
  cabaret: { naam: 'cabaret in de Stadsschouwburg', soort: 'bijbaan', bron: 'sidejob_cabaret.js, casework.js', loon: bijbaanLoon(cabaretTop.base, cabaretTop.tip), ronde: cabaretSchedule(3.2).end + 3.2 + VOLGENDE_RONDE_S, nul: bijbaanLoon(cabaretNul.base, cabaretNul.tip) },
  boa: { naam: 'BOA voor een dag', soort: 'bijbaan', bron: 'sidejob_boa.js, casework.js', loon: bijbaanLoon(boaGoed.base, 6), ronde: loopS(gem(BOA_AFSTAND)) + 6 + 2.4 + VOLGENDE_RONDE_S, nul: null },
  revanche: { naam: 'revanche-uitdaging, herhaald op goud', soort: 'eenmalig', bron: 'postgame.js, economy.js revanchePrize', loon: revanchePrize(3, 3, true), ronde: 300, nul: revanchePrize(1, 0, false) },
  fjord: { naam: 'Fjord-dienst (omzet en dienstbonus)', soort: 'actief', bron: 'pg_foodtruck.js', loon: 60 + FJORD_SHIFT_BONUS[3], ronde: 75 + 60, perDag: { n: 5, daarna: 60 }, nul: 0 },
  carbid: { naam: 'carbidschieten (goud)', soort: 'actief', bron: 'carbid.js, economy.js carbidPrize', loon: carbidPrize(3, true), ronde: 60, perDag: { n: 1, daarna: carbidPrize(3, false) }, nul: carbidPrize(0, true) },
  geldwagen: { naam: 'geldwagen (twee sterren)', soort: 'misdaad', bron: 'cashvan.js, economy.js cashVanLoot', loon: cashVanLoot(2), ronde: 300, perDag: { n: CASHVAN_PER_DAY, daarna: 0 }, nul: 0 },
  heler: { naam: 'pandjeszaak: gejatte auto verkopen', soort: 'misdaad', bron: 'shops.js pandSections', loon: PAWN_RESALE, ronde: 180, perDag: { n: PAWN_PER_DAY, daarna: 0 }, nul: 0 },
  hogelandrit: { naam: 'Hogelandrit (goud)', soort: 'actief', bron: 'streekuitdaginglive.js', loon: HOGELAND_PRIZE[3], ronde: 420, nul: HOGELAND_PRIZE[0], plafond: 3600, plafondReden: 'besluit eigenaar 13-12 (racebeloningen verdubbeld, scripts/racebeloning_test.mjs): ruim boven de norm van 3.000, nooit boven 3.600' },
  vluchtdienst: { naam: 'vluchtdienst (goud)', soort: 'bijbaan', bron: 'luchtverkeer.js', loon: VLUCHT_LOON[3], ronde: 450, nul: VLUCHT_LOON[0] },
  kart: { naam: 'karten in Ulrum (winst)', soort: 'actief', bron: 'kartbaan.js, kartrace.js', loon: KART_PRIJS[1], ronde: 200, nul: 0 },
  regatta: { naam: 'zeilregatta (goud)', soort: 'actief', bron: 'regatta.js, regattaplas.js', loon: REGATTA_PRIJS[3], ronde: 300, nul: REGATTA_PRIJS[0] },
  skate: { naam: 'skatepark (premie)', soort: 'actief', bron: 'skatepark.js, loopbaan.js STAT_VAK', loon: 10, ronde: 75, nul: SKATE_PREMIE_NUL },
  waterski: { naam: 'waterskiën (premie)', soort: 'actief', bron: 'waterski.js, loopbaan.js STAT_VAK', loon: 10, ronde: 60, nul: SKI_PREMIE_NUL },
  kroketkoning: { naam: 'Kroketkoning, de hele keten', soort: 'passief', bron: 'snackrules.js', perUurVast: totalIncomePerMin(volleKeten()) * 60, nul: 0 },
  fjordpassief: { naam: 'Fjord-dagomzet (alle upgrades)', soort: 'passief', bron: 'fjordcijfers.js', perUurVast: fjordPassief(Object.keys(FJORD_UPGRADE_DAG), { open: true }) * (3600 / DAG_S), nul: 0 },
  // het plafond van de rem (bezitprijs.js PASSIVE_CAP_DAY) komt uit dezelfde norm (moneynorm.js): de helft van actief werk (G12, #1460)
  bezit: { naam: 'Bezit: pacht en panden (plafond)', soort: 'passief', bron: 'bezitprijs.js PASSIVE_CAP_DAY', perUurVast: PASSIVE_CAP_DAY * (3600 / DAG_S), nul: 0 },
};

// Euro per uur van een bron uit BRON_NORM, met de limiet per speldag.
export function bronPerUur(b) {
  if (Number.isFinite(b.perUurVast)) return b.perUurVast;
  const rondes = DAG_S / b.ronde; // per speldag
  const perDag = b.perDag ? Math.min(b.perDag.n, rondes) * b.loon + Math.max(0, rondes - b.perDag.n) * (b.perDag.daarna || 0) : rondes * b.loon;
  return (perDag * 3600) / DAG_S;
}

// --- De akkercyclus (kwaliteitsronde 0.70, S2 #1476 punt 7 en 8) --------------------------------------------------------------
// Wat één akker oplevert per actief uur en per echt uur (met de groeitijd), met de echte regels: opbrengst zoals boerderij.opbrengstKg bij
// netjes werk (bemest, gecultiveerd, gespoten, verse grond), de basisprijs van het gewas, zaaigoed, mest en spuitmiddel, en het rijwerk over de
// rijen van het veld (werkgang.veldMaat: rijen x rijlengte naar de hectares, #1476; met de middensnelheid van de band per taak). Met eigen machines.
// Schattingen: WENDEN_S per rij om te keren, KOPPEL_S per taak om het werktuig te wisselen, RIT_MIN per aanhangervracht naar de afnemer en terug
// (laden en lossen inbegrepen). Een speldag is 24 minuten (daynight.js), dus een speluur groei is een echte minuut.
import * as BOER from '../../game/js/boerderij.js';
import { perceelDef, bodemFactor } from '../../game/js/percelen.js';
import { veldMaat as fieldSize } from '../../game/js/werkgang.js';
import { BANDEN as WORK_BANDS, AANHANGER_KG } from '../../game/js/werktuigen.js';

export const FIELD_TASKS = ['ploegen', 'cultiveren', 'zaaien', 'bemesten', 'spuiten', 'oogsten'];
export const FIELD_TIMES = { WENDEN_S: 10, KOPPEL_S: 30, RIT_MIN: 6 };
// rented (de bijbaan Eigen boerderij, sidejob_boerderij.js): alleen ploegen, zaaien, bemesten en oogsten met de gehuurde machines van boerderij.MACHINES
// (huur per taak, boerderij.kosten); cultiveren en spuiten kunnen alleen met eigen machines, dus zonder die bonus. parcelId mag ook een definitie
// { id, ha, bodem } zijn (een perceel uit de Bezit-index).
export const RENTED_TASKS = ['ploegen', 'zaaien', 'bemesten', 'oogsten'];
export function fieldCycle(parcelId, crop, { rented = false } = {}) {
  const p = parcelId && typeof parcelId === 'object' ? parcelId : perceelDef(parcelId), g = BOER.GEWASSEN[crop];
  if (!p || !g) return null;
  const haFactor = Math.min(4, Math.max(0.5, p.ha / BOER.HA_REF));   // zoals opbrengstKg
  const kg = g.kgBasis * (1 + BOER.MEST_BONUS) * (rented ? 1 : (1 + BOER.CULT_BONUS) * (1 + BOER.SPUIT_BONUS)) * bodemFactor(p.bodem) * haFactor;
  const revenue = kg * g.prijsKg;
  const rent = rented ? RENTED_TASKS.reduce((sum, t) => sum + BOER.kosten({ machines: {} }, t, crop, { ha: p.ha }).huur, 0) : 0;
  const material = g.zaaigoed + BOER.TAKEN.bemesten.mest + (rented ? 0 : BOER.TAKEN.spuiten.mest) + rent;
  const size = fieldSize(p.ha);
  let workS = 0;
  for (const t of rented ? RENTED_TASKS : FIELD_TASKS) { const b = WORK_BANDS[t]; workS += size.rijen * (size.len / ((b.vMin + b.vMax) / 2) + FIELD_TIMES.WENDEN_S) + FIELD_TIMES.KOPPEL_S; }
  const trips = Math.ceil(kg / AANHANGER_KG);
  const activeMin = workS / 60 + trips * FIELD_TIMES.RIT_MIN;
  const profit = revenue - material;
  return {
    parcel: p.id || parcelId, crop, ha: p.ha, rows: size.rijen, rowLen: size.len, kg: Math.round(kg), revenue: Math.round(revenue), profit: Math.round(profit), trips,
    activeMin: Math.round(activeMin * 10) / 10, growMin: g.groeiUren,
    perActiveHour: Math.round((profit / activeMin) * 60),
    perCycleHour: Math.round((profit / (activeMin + g.groeiUren)) * 60),   // één akker, en tijdens de groei verdien je niets anders
  };
}
