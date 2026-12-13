// Shared economy numbers and formulas (docs/verhaal/nieuw/00-OVERZICHT.md:
// money must never be the thing that stops the story). Shop and vehicle prices stay next to their stock in
// shops.js; this holds the costs of bad luck (repairs, wrecks, fines) and
// the income that is not a mission reward. No game imports: storytest.js
// reads it for the money checks.

// A fresh save: enough for the first hours (a first weapon, food, a repair), not a free pass.
export const START_MONEY = 500;

export const HERO_REPLACE_FEE = 50;

// Garage repair: damage 0-100, dents 0-3 (garages.js).
export function repairCost(dmg, dents, twoWheel) {
  if (twoWheel) return Math.max(3, Math.round(dmg * 0.2 + dents * 2));
  return Math.max(10, Math.round((dmg * 1.2 + dents * 10) / 5) * 5);
}

export function platesCost(wanted) {
  return 40 + wanted * 50;
}

// Busted: a fine per star, never more than a fifth of what you carry.
export function bustFine(wanted, money) {
  return Math.min(wanted * 60, Math.floor(Math.max(0, money) * 0.2));
}

// In a car the mission lent you (not your own, not the Escapade) the arrest is free: the
// getaway is the mission's, so no fine on top of the restart (#306).
export const isBorrowedMissionCar = (v) => !!v && !!v.missionCar && !v.playerOwned && !v.isHeroCar;
export function bustFineIn(wanted, money, vehicle) {
  return isBorrowedMissionCar(vehicle) ? 0 : bustFine(wanted, money);
}

// Flauwgevallen (besluit eigenaar 11-12, G40): je wordt wakker in het ziekenhuis en mist een deel van je contant geld; spullen en
// wapens houd je. Zonder sterren is dat de rekening van het ziekenhuis: een tiende van wat je bij je hebt, nooit meer dan €100.
// Wat in beeld staat als je neergaat (constitutie 6: satire, geen leed): je valt flauw, je gaat niet dood. De melding en de titel
// van het moment; de grote kaart (bigmoment.js) zegt "Buiten westen". PvP houdt zijn eigen "neergeslagen" (cooppvp.js PVP_TEKST).
export const NEER_MELDING = 'Flauwgevallen';
export const NEER_TITEL = 'FLAUWGEVALLEN';
export const HOSPITAL_SHARE = 0.1;
export const HOSPITAL_MAX = 100;
export function hospitalBill(money) {
  return Math.min(HOSPITAL_MAX, Math.floor(Math.max(0, Number(money) || 0) * HOSPITAL_SHARE));
}

// Neergaan met sterren (besluit coördinator 09-12, S1 #1475): dezelfde boete als opgepakt worden, anders was flauwvallen de goedkope
// uitweg uit een achtervolging. Zonder sterren de ziekenhuisrekening (G40); dood door een medespeler (PvP) loopt hier niet langs en is gratis.
export function deathFine(wanted, money, vehicle) {
  return (wanted | 0) > 0 ? bustFineIn(wanted, money, vehicle) : hospitalBill(money);
}

// Overspuiten (S1, #1475): de lak kost een vast bedrag plus per ster; zo is wegkomen met vijf sterren geen koopje van €60 meer.
// De garage en de spuiterij weigeren het zolang de politie je ziet (shops.js, garages.js).
export const PAINT_PRICE = 60;
export const PAINT_PER_STAR = 40;
export function paintCost(wanted) {
  return PAINT_PRICE + PAINT_PER_STAR * Math.max(0, Math.min(5, wanted | 0));
}

// #492: één plek voor een gewone betaling buiten de prijstabellen (de Beleidswinkel): het saldo gaat
// er alleen af als het kan. Zo blijft economy.js de eigenaar van world.money.
export function betaal(world, bedrag) {
  const b = Math.max(0, Math.round(Number(bedrag) || 0));
  if (!world || b <= 0 || (world.money || 0) < b) return false;
  world.money -= b;
  return true;
}
// Een bedrag erbij op het saldo (bijv. de lening van het softlock-vangnet), zodat het saldo achter deze API blijft.
export function ontvang(world, bedrag) {
  const b = Math.max(0, Math.round(Number(bedrag) || 0));
  if (!world || b <= 0) return 0;
  world.money = (world.money || 0) + b;
  return b;
}

// S1 (#1475): de flitspaal is even zwaar als een agent die je te hard ziet rijden (offences.js OFFENCE_FINE.teHard).
export const SPEED_FINE = [45, 45];
export const SIDEJOB_ACCIDENT_FINE = 10;

// Side jobs: base pay times this, plus LEVEL_BONUS per level above 1.
export const SIDEJOB_PAY_MULT = 1.5;
export const SIDEJOB_LEVEL_BONUS = 0.15;

// Post-game: challenge prize per medal, and the snackwagen shift bonus on top of the takings.
// #675: de revanche-uitdagingen betalen in verhouding tot de missies en Veroverd: goud is nu €1.500.
export const PG_PRIZE = [0, 500, 1000, 1500];
// #1469: een revanche betaalt elke medailletrede één keer (zoals de driftzones): een herhaling op dezelfde of een lagere trede, en
// verliezen van Jelle, betalen niets. `paid` is de hoogste trede die deze save al kreeg.
export function revanchePrize(medal, paid, won) {
  if (!won) return 0;
  const m = Math.max(0, Math.min(3, medal | 0)), p = Math.max(0, Math.min(3, paid | 0));
  return m > p ? PG_PRIZE[m] - PG_PRIZE[p] : 0;
}
// De dienstbonus van de Fjord: één keer per speldag per plek (pg_foodtruck.js, finance.js quotumNeem); de andere diensten
// betalen alleen de omzet. Bedragen zo dat een rondje langs de plekken per speldag binnen het plafond van actief werk blijft.
export const FJORD_SHIFT_BONUS = [0, 40, 70, 100];
export const FJORD_BONUS_PER_DAY = 1;

// Carbid (S1): de eerste gouden beurt van een speldag betaalt de volle prijs, elke andere beurt met een medaille een kleine premie.
export const CARBID_PRIZE = [0, 20, 45, 90];
export const CARBID_REPEAT = 15;
export function carbidPrize(medal, firstGoldToday) {
  const m = Math.max(0, Math.min(3, medal | 0));
  if (!m) return 0;
  return m === 3 && firstGoldToday ? CARBID_PRIZE[3] : Math.min(CARBID_PRIZE[m], CARBID_REPEAT);
}

// De geldwagen (S1, #1296): de buit groeit met de sterren die je dan hebt, hoogstens drie zakken per speldag per speler.
export const CASHVAN_BASE = 150;
export const CASHVAN_PER_STAR = 100;
export const CASHVAN_PER_DAY = 3;
export const cashVanLoot = (wanted) => CASHVAN_BASE + CASHVAN_PER_STAR * Math.max(0, Math.min(5, wanted | 0));

// De pandjeszaak koopt hoogstens zoveel gejatte voertuigen per speldag (S1), tegen deze prijs per model (bij volle staat; shops.js).
// Met de sportwagen op 350 blijven drie per speldag (24 minuten) onder het plafond van €3.000 per uur (economie_bronnen_test.mjs).
export const PAWN_PER_DAY = 3;
export const PAWN_RESALE = { bike: 15, scooter: 60, hatch: 150, sedan: 200, wagon: 180, van: 220, sport: 350, escort: 0, police: 400 };
export const PAWN_BEST = Math.max(...Object.entries(PAWN_RESALE).filter(([k]) => k !== 'police').map(([, v]) => v));

// De Hogelandrit (S1): alleen een medaille betaalt; een rit zonder medaille levert alleen de rit op.
// Besluit 15 (13-12): racebeloningen zijn verdubbeld, de prijzen van tuning niet verlaagd (alles opvoeren kost 4.755 euro en een ringrace
// leverde 250 op). Eén tabel per race, hier, zodat een test ze tegen de oude waarden kan leggen. Het bedrag per plek of medaille, eigen geld.
export const RACE_PRIZE_FACTOR = 2;
export const HOGELAND_PRIZE = [0, 200, 300, 400];                 // was 0, 100, 150, 200
export const DRIFT_PRIZE = [0, 50, 120, 240];                     // was 0, 25, 60, 120 (per medaillesprong, eenmalig per trede)
export const RING_PRIZE = [0, 500, 300, 160, 60];                 // per plek 1 t/m 4, was 0, 250, 150, 80, 30

// Beppe's tuinbankje geeft de wapens één keer per speldag; gezondheid en reparatie blijven er altijd.
export const BEPPE_WEAPONS_PER_DAY = 1;

// #675: geen gratis geldautomaat meer. De Fjord levert passief alleen iets op als de wagen openstaat,
// en de dagomzet groeit met de upgrades (pg_foodtruck.js fjordDagomzet). De oude vaste dagomzet blijft
// als ondergrens staan voor de eerste dag.
export const FJORD_DAY_PAY = 80;
export const FJORD_DAY_HOUR = 7;
// Is de dagomzet van de Fjord nu verschuldigd? Eén keer per kalenderdag, vanaf FJORD_DAY_HOUR. Slapen zet de klok in één sprong
// op 7:30 van de volgende dag; de oude regel (de klok gaat in minder dan een uur over 7:00 heen) betaalde die ochtend dus nooit.
// lastDay is de dag die al betaald is (null: nog niets bekend, dan telt vandaag als betaald zodra het 7:00 is, zodat laden niet betaalt).
export function fjordPayDue(lastDay, day, clock) {
  if (!Number.isFinite(day) || !Number.isFinite(clock)) return { pay: false, lastDay };
  if (lastDay == null || !Number.isFinite(lastDay)) return { pay: false, lastDay: clock >= FJORD_DAY_HOUR ? day : day - 1 };
  if (day > lastDay && clock >= FJORD_DAY_HOUR) return { pay: true, lastDay: day };
  return { pay: false, lastDay: Math.min(lastDay, day) }; // een oudere save laden zet de teller terug, zonder te betalen
}

// #674: de garagekorting van een meester in een vervoersvak komt via deze haak, zodat garages.js de
// loopbaan niet hoeft te importeren (de balanstest bewaakt dat geld uit reparaties niet via de loopbaan
// loopt). loopbaanlive.js zet de haak; zonder loopbaan is de korting 0.
let garageKortingFn = null;
export const zetGarageKorting = (fn) => { garageKortingFn = typeof fn === 'function' ? fn : null; };
export function garageKorting() {
  try {
    const v = garageKortingFn ? Number(garageKortingFn()) : 0;
    return Number.isFinite(v) && v > 0 && v < 1 ? v : 0;
  } catch (e) { return 0; }
}

// Hidden eierballen.
export const EIERBAL_FIND_PAY = 50;
export const EIERBAL_ALL_BONUS = 1000;

// Replays: a mission already passed pays a klusloon (a share of its reward),
// and each medal tier (brons, zilver, goud) pays a one-time bonus per
// playthrough the first time it is reached for that mission.
const KLUSLOON_SHARE = 0.5;
const MEDAL_BONUS_SHARE = [0, 0.15, 0.25, 0.4];

// #830: een klus betaalt naar inhoud. Zonder deze schaal was de kortste
// missie per speelbare stap tientallen keren winstgevender dan de langste
// (M12 €750/stap tegenover M06 €16,7), waardoor "herhaal de kortste missie"
// de saaie optimale route werd. Films/plannen/keuzes kosten geen moeite;
// uitdagende of getimede stappen tellen zwaarder. De lange verhaalmissies
// houden hun oude 50%; korte missies zakken naar de vloer van 25%.
const FREE_STAGE_KINDS = new Set(['scene', 'plan', 'shot', 'choice']);
const STAGE_EFFORT = { heli: 4, boatchase: 4, bake: 3, chase: 2, hold: 2, timing: 2, escape: 2, getaway: 2, laser: 2, crack: 2, lock: 2, fuse: 2, pickpocket: 2, vault: 2, board: 1, goto: 1 };
const KLUSLOON_FLOOR = 0.25;
const KLUSLOON_EFFORT_REF = 10;

// Hoeveel inhoud/moeite een missie heeft: 0 voor een pure film, 1-4 per
// speelbare stap, met een extra punt voor een stap met een tijd-/vensterdruk.
export function contentEffort(def) {
  const stages = (def && def.stages) || [];
  let effort = 0;
  for (const s of stages) {
    if (!s || FREE_STAGE_KINDS.has(s.kind)) continue;
    effort += STAGE_EFFORT[s.kind] || 1;
    if (s.limit || s.time || s.window) effort += 1;
  }
  return Math.max(1, effort);
}

const round5 = (v) => Math.round(v / 5) * 5;

export function klusloon(reward, def = null) {
  let share = KLUSLOON_SHARE;
  if (def) {
    const effort = contentEffort(def);
    share = Math.min(KLUSLOON_SHARE, Math.max(KLUSLOON_FLOOR, KLUSLOON_SHARE * (effort / KLUSLOON_EFFORT_REF)));
  }
  return round5((Number(reward) || 0) * share);
}

// Bonus for going from medal `from` to `to` (0 none .. 3 goud) on a mission.
export function medalBonus(reward, from, to) {
  let sum = 0;
  for (let m = from + 1; m <= to; m++) sum += round5(reward * (MEDAL_BONUS_SHARE[m] || 0));
  return sum;
}
