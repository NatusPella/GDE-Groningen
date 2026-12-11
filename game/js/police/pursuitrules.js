// G40 (kwaliteitsronde 0.70, besluiten eigenaar 11-12): wanneer de politie komt en hoe lastig het is om haar kwijt te raken.
// Niet te snel politie achter je aan (een getuige moet het echt zien), maar als ze komt is ontsnappen werk: de zoekcirkel,
// wegversperringen bij hogere niveaus (eerder op Pittig, later op Ontspannen), eenheden die vooruitkijken en afsnijden, en
// 's nachts iets meer politie. police.js, pedestrians.js en crime.js lezen de getallen hier.
// Puur: geen three.js, geen DOM, geen netwerk; getest in scripts/pursuitrules_test.mjs.
//
// Afhankelijkheid (G37, moeilijkheid per save): de stand komt uit difficulty.js getDifficultyLevel(). Vandaag heten de standen
// 'ontspannen', 'standaard' en 'uitdagend'; G37 noemt ze Ontspannen, Normaal en Pittig. Beide namen staan in LEVEL_ALIAS, dus een
// hernoeming van de sleutels breekt hier niets. Politie kwijtraken (opt policeEscape) en Politiemacht (policeUnits) blijven in
// wantedlevels.js; dit bestand voegt alleen toe wat die twee opties niet dekken.
import { getDifficultyLevel } from '../difficulty.js';
import { isNightAtHour } from '../sunrules.js';

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

// --- moeilijkheid -----------------------------------------------------------------------------------------------------------
// roadblockFrom: vanaf hoeveel sterren er wegversperringen komen; roadblockEvery: factor op de tijd tussen twee versperringen;
// searchRadius: factor op de begincirkel van het zoeken; witnessRange: factor op hoe ver een getuige kijkt; cutoffFrom: vanaf
// hoeveel sterren een deel van de wagens je probeert af te snijden.
export const POLICE_TUNING = Object.freeze({
  ontspannen: Object.freeze({ roadblockFrom: 4, roadblockEvery: 1.25, searchRadius: 0.85, witnessRange: 0.85, cutoffFrom: 3 }),
  standaard: Object.freeze({ roadblockFrom: 3, roadblockEvery: 1, searchRadius: 1, witnessRange: 1, cutoffFrom: 2 }),
  pittig: Object.freeze({ roadblockFrom: 2, roadblockEvery: 0.8, searchRadius: 1.15, witnessRange: 1.1, cutoffFrom: 2 }),
});
export const LEVEL_ALIAS = Object.freeze({ ontspannen: 'ontspannen', standaard: 'standaard', normaal: 'standaard', uitdagend: 'pittig', pittig: 'pittig' });

export function policeTuning(level = getDifficultyLevel()) {
  return POLICE_TUNING[LEVEL_ALIAS[level] || 'standaard'];
}

// --- wegversperringen -------------------------------------------------------------------------------------------------------
// Het plan van een versperring bij dit niveau, of null. rowOf: wantedlevels.js levelOf. Onder drie sterren heeft de tabel geen
// versperring; op Pittig komt die er vanaf twee sterren met de tijden van drie sterren.
export function roadblockPlan(stars, rowOf, tuning = policeTuning()) {
  const n = Math.floor(stars) || 0;
  if (n < 1 || n < tuning.roadblockFrom) return null;
  const row = rowOf(n), base = row.roadblockEvery > 0 ? row : rowOf(3);
  return { every: base.roadblockEvery * tuning.roadblockEvery, life: base.roadblockLife, spikes: !!row.spikes };
}

// --- de nacht ---------------------------------------------------------------------------------------------------------------
// 's Nachts iets meer politie (besluit eigenaar 11-12): vanaf twee sterren één eenheid extra en komen ze iets sneller achter elkaar.
// Eén ster blijft één eenheid: een kleine melding is 's nachts niet ineens een klopjacht.
export const NIGHT = Object.freeze({ extraFrom: 2, extra: 1, stagger: 0.8 });
export const isNightWorld = (w) => isNightAtHour(w && w.dayNight && Number.isFinite(w.dayNight.hour) ? w.dayNight.hour : w && w.clock);
export function nightDensity(density, stars, night) {
  if (!density || !night || !(density.target > 0)) return density;
  const extra = (Math.floor(stars) || 0) >= NIGHT.extraFrom ? NIGHT.extra : 0;
  return { ...density, target: density.target + extra, stagger: density.stagger * NIGHT.stagger };
}

// --- getuigen ---------------------------------------------------------------------------------------------------------------
// Een getuige moet het zien (besluit eigenaar 11-12). Een schot of een ontploffing ziet en hoort iedereen met vrij zicht binnen
// 45 m; een stille misdaad (een klap, een gestolen auto) ziet alleen wie binnen 30 m staat én die kant op kijkt, behalve van
// vlakbij. Zicht door gebouwen heen (los) toetst de aanroeper (pedestrians.js lineOfSight).
export const WITNESS = Object.freeze({ loud: 45, quiet: 30, near: 8, fovCos: Math.cos(75 * Math.PI / 180) });
export const LOUD_CRIMES = new Set(['shot', 'boom']);

export function witnessSees(ped, ev, { los = true, range = 1 } = {}) {
  if (!ped || !ev || !los) return false;
  const dx = ev.x - ped.x, dy = ev.y - ped.y, d = Math.hypot(dx, dy);
  const loud = LOUD_CRIMES.has(ev.kind);
  if (d > (loud ? WITNESS.loud : WITNESS.quiet) * range) return false;
  if (loud || d <= WITNESS.near) return true;
  if (!Number.isFinite(ped.angle)) return true; // zonder kijkrichting telt het zicht
  return (Math.cos(ped.angle) * dx + Math.sin(ped.angle) * dy) / Math.max(1e-6, d) >= WITNESS.fovCos;
}

// --- slimmer achtervolgen ---------------------------------------------------------------------------------------------------
// Waar de speler heen gaat: de rijrichting van zijn voertuig, of zijn looprichting; null als hij stilstaat.
export function headingOf(p) {
  const pv = p && p.inVehicle;
  if (pv) return Math.abs(pv.speed || 0) > 1 ? (pv.speed >= 0 ? pv.angle : pv.angle + Math.PI) : null;
  const vx = (p && p.vx) || 0, vy = (p && p.vy) || 0;
  return Math.hypot(vx, vy) > 0.5 ? Math.atan2(vy, vx) : null;
}

// Vooruitkijken: een wagen die over de weg achter je aan rijdt, mikt op waar je over een paar tellen bent, niet op waar je nu
// bent (anders kiest hij op elke kruising de kant waar je net vandaan kwam). Hoe verder weg, hoe verder vooruit, met een plafond.
export const LEAD = Object.freeze({ perMetre: 1 / 30, min: 0.4, max: 2.5, maxDist: 45 });
export function leadGoal(p, d) {
  const pv = p && p.inVehicle;
  if (!pv || !(Math.abs(pv.speed || 0) > 2)) return p;
  const t = clamp(d * LEAD.perMetre, LEAD.min, LEAD.max);
  const s = Math.min(LEAD.maxDist, Math.abs(pv.speed) * t) * Math.sign(pv.speed);
  return { x: p.x + Math.cos(pv.angle) * s, y: p.y + Math.sin(pv.angle) * s };
}

// Afsnijden: elke tweede patrouillewagen (vanaf cutoffFrom sterren) rijdt naar een punt vóór je in plaats van achter je aan,
// zolang hij nog ver is en jij hard rijdt; dichtbij doet hij weer gewoon mee.
export const CUTOFF = Object.freeze({ ahead: 70, perSpeed: 2, max: 110, near: 35, minSpeed: 6 });
export const isCutoffSlot = (slot) => slot % 2 === 1;
export function cutoffGoal(p, d, stars, tuning = policeTuning()) {
  const pv = p && p.inVehicle;
  if (!pv || pv.isBoat || (Math.floor(stars) || 0) < tuning.cutoffFrom || d < CUTOFF.near || Math.abs(pv.speed || 0) < CUTOFF.minSpeed) return null;
  const h = headingOf(p);
  if (h === null) return null;
  const ahead = Math.min(CUTOFF.max, CUTOFF.ahead + Math.abs(pv.speed) * CUTOFF.perSpeed);
  return { x: p.x + Math.cos(h) * ahead, y: p.y + Math.sin(h) * ahead };
}

// Het doel van een achtervolgende wagen die over de weg rijdt (police.js updateChase).
export function chaseGoal(v, p, d, stars, tuning = policeTuning()) {
  return (v && v._cutoff && cutoffGoal(p, d, stars, tuning)) || leadGoal(p, d);
}

// Zoeken in de rijrichting: tijdens het zoeken kiest een wagen twee van de drie keer een punt in de voorste helft van de cirkel
// (de kant op waar je het laatst heen ging), anders ergens in de cirkel. Zonder bekende richting overal.
export const SEARCH_AHEAD_SHARE = 0.65;
export function searchPoint(pol, rnd = Math.random) {
  let a = rnd() * Math.PI * 2;
  if (Number.isFinite(pol.lastHeading) && rnd() < SEARCH_AHEAD_SHARE) a = pol.lastHeading + (rnd() - 0.5) * Math.PI;
  const r = Math.sqrt(rnd()) * pol.searchRadius;
  return { x: pol.searchCenter.x + Math.cos(a) * r, y: pol.searchCenter.y + Math.sin(a) * r };
}
