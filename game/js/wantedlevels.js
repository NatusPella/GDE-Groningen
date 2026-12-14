import { policeEscapeFactor, policeRoadblockChoice, scaleUnits } from './difficulty.js'; // #1169: moeilijkheid per save
import { policeTuning, nightDensity } from './police/pursuitrules.js'; // G40: zoekcirkel, getuigen en afsnijden per moeilijkheid
// Wanted per star level (#43), pure data and rules. police.js reads the
// search area, the cooldown and the units from here, so the five levels feel
// different without scattering numbers over the chase code.
//
//   levelOf(stars)           -> the row for 1..5 (clamped)
//   chaseLayers(stars)       -> which unit kinds are in the chase
//   npcBudget(stars, ...)    -> how many reacting bystanders we afford (#52)
//   bystanderReaction(...)   -> what a civilian does near a passing chase

// searchRadius: start of the search circle (m); shrink: m/s; loseAfter: s out
// of sight before the search begins; cooldown: s inside the circle for one
// star to drop (outside the circle it runs twice as fast).
const LEVELS = [
  { searchRadius: 70, shrink: 1.4, loseAfter: 4, cooldown: 10, roadblockEvery: 0, roadblockLife: 0, copPeds: 1, spikes: false },
  { searchRadius: 85, shrink: 1.3, loseAfter: 4.5, cooldown: 12, roadblockEvery: 0, roadblockLife: 0, copPeds: 2, spikes: false },
  { searchRadius: 100, shrink: 1.2, loseAfter: 5, cooldown: 14, roadblockEvery: 22, roadblockLife: 45, copPeds: 3, spikes: false },
  { searchRadius: 115, shrink: 1.1, loseAfter: 6, cooldown: 17, roadblockEvery: 18, roadblockLife: 50, copPeds: 5, spikes: true },
  { searchRadius: 130, shrink: 1.0, loseAfter: 7, cooldown: 20, roadblockEvery: 14, roadblockLife: 55, copPeds: 5, spikes: true },
];

// #1169: de tijd uit het zicht en de afkoeltijd volgen Moeilijkheid > Politie kwijtraken (op Standaard factor 1).
export const loseAfterOf = (lvl) => lvl.loseAfter * policeEscapeFactor();
export const cooldownOf = (lvl) => lvl.cooldown * policeEscapeFactor();
// G40: de begincirkel van het zoeken volgt de moeilijkheid (Ontspannen kleiner, Pittig groter; Standaard de tabel).
export const searchRadiusOf = (lvl) => lvl.searchRadius * policeTuning().searchRadius;

// 11-12 (besluit eigenaar): wegversperringen volgen Moeilijkheid > Wegversperringen. 'gewoon' (Normaal) is de tabel hierboven: vanaf drie
// sterren. 'minder' (Ontspannen): pas bij vier sterren en minder vaak. 'meer' (Pittig): al bij twee sterren (met een eigen, rustiger ritme)
// en vaker. Geeft null (geen versperring) of { every, life } in seconden. Puur, zodat wegversperring_test het per keuze toetst.
const ROADBLOCK_PLAN = Object.freeze({ minder: { from: 4, every: 1.4 }, gewoon: { from: 3, every: 1 }, meer: { from: 2, every: 0.75 } });
const LOW_STAR_ROADBLOCK = Object.freeze({ every: 26, life: 40 });
export function roadblockPlan(stars, choice = policeRoadblockChoice()) {
  const plan = ROADBLOCK_PLAN[choice] || ROADBLOCK_PLAN.gewoon;
  const n = Number.isFinite(stars) ? Math.floor(stars) : 0;
  if (n < plan.from) return null;
  const lvl = levelOf(n);
  const base = lvl.roadblockEvery > 0 ? { every: lvl.roadblockEvery, life: lvl.roadblockLife } : LOW_STAR_ROADBLOCK;
  return { every: base.every * plan.every, life: base.life };
}

export function levelOf(stars) {
  const n = Math.max(1, Math.min(5, Math.floor(stars) || 1));
  return LEVELS[n - 1];
}

// Op vijf sterren is de achtervolging zwaarder (#436): meer eenheden tegelijk en
// een pantser, zodat de speler ze niet met een paar rammen stuk rijdt of
// leegschiet. De waarden zijn een balansregel, geen nieuwe Eenheid: dezelfde
// politieauto's, alleen taaiers en met meer volk.
const TARGET = [1, 2, 3, 4, 7];
const ARMOR = [1, 1, 1, 0.85, 0.6]; // hoeveel schade een politicauto op dat niveau nog krijgt
const starsOf = (s) => (Number.isFinite(s) ? Math.max(0, Math.min(5, Math.floor(s))) : 0);
// Zonder gezocht-niveau komt er geen eenheid bij (#933): de oude tabel telde 0 sterren
// als 1 en hield zo altijd één politieauto in de buurt, ook in de weilanden.
export function policeTarget(stars) {
  const n = starsOf(stars);
  return n < 1 ? 0 : scaleUnits(TARGET[n - 1]);
}

// #933: de politiedichtheid per niveau. In de stad komt er per ster meer volk; buiten
// de stad (het Ommeland) is het korps veel dunner bezet en duurt het langer voor er
// iemand bijkomt. Bij 0 sterren is het overal 0: politie verschijnt alleen als je
// echt gezocht wordt.
const COUNTRY_TARGET = [0, 1, 1, 2, 2, 3];
const CITY_STAGGER = 1.4;      // s tussen twee eenheden in de stad
const COUNTRY_STAGGER = 6;     // s tussen twee eenheden in het Ommeland
// G40: 's nachts (night) iets meer politie, vanaf twee sterren één eenheid extra (pursuitrules.js nightDensity).
export function policeDensity(stars, { country = false, night = false } = {}) {
  const n = starsOf(stars);
  if (n === 0) return { target: 0, stagger: 0 };
  const target = scaleUnits(country ? COUNTRY_TARGET[n] : TARGET[n - 1]); // #1169: Politiemacht
  const stagger = country ? COUNTRY_STAGGER : CITY_STAGGER + (n <= 1 ? 1 : 0);
  return nightDensity({ target, stagger }, n, night);
}
// Mag er nu een patrouillewagen bij? (police.js trySpawnPolice) Nee zonder sterren, bij een volle bezetting of tijdens de aanlooptijd;
// anders { target, stagger } van de dichtheid. Puur, zodat politie_dichtheid_test de koppeling als gedrag bewijst (#1298).
export function policeSpawnAllowed(stars, alive, now, nextSpawnAt, { country = false, night = false } = {}) {
  const density = policeDensity(stars, { country, night });
  if (!(stars >= 1) || density.target <= 0) return null;
  if (alive >= density.target || now < nextSpawnAt) return null;
  return density;
}
// Na de achtervolging (0 sterren) ruimt een gewone patrouillewagen op die ver weg en uit zicht is (#933).
// #1605 (25): een agent te voet blijft zichtbaar weglopen als de laatste ster wegvalt; hij verdwijnt pas buiten beeld of ver weg.
// hidden: functie (de zichtcontrole is duur). unit: hoort bij een patrouilleauto (die loopt terug naar zijn wagen).
export const copPedOpruimen = (stars, unit, dist, hidden, minDist) => stars === 0 && !unit && (dist > minDist || !!hidden());
// #1605: de posten van een wegversperring (state guard) blijven niet staan als de versperring is opgeheven: ze lopen weer rond.
// Geeft het aantal vrijgegeven agenten.
export function roadblockPostenVrij(peds) {
  let n = 0;
  for (const c of peds) {
    if (!c || !c._roadblock || c.state === 'dead') continue;
    c._roadblock = false;
    c.guard = null;
    if (c.state === 'guard') c.state = 'wander';
    n++;
  }
  return n;
}
export const policeCleanupAfterChase = (stars, patrol, dist, hidden, minDist) => stars === 0 && !!patrol && dist > minDist && !!hidden(); // hidden: functie, de zichtcontrole is duur
export function policeArmor(stars) {
  const n = Math.max(1, Math.min(5, Math.floor(stars) || 1));
  return ARMOR[n - 1];
}

// A layered chase: every layer joins at its star level and stays.
const LAYERS = [['foot', 1], ['patrol', 1], ['boat', 2], ['roadblock', 3], ['interceptor', 3], ['motor', 4], ['mount', 4], ['heli', 4]];

// Interceptors (#204): from three stars every third patrol car is a faster one (the same
// car, a stronger engine). slot: how many patrol cars are already out when this one spawns.
export const INTERCEPTOR = { from: 3, every: 3, boost: 1.12 };
export const isInterceptorSlot = (stars, slot) => stars >= INTERCEPTOR.from && slot % INTERCEPTOR.every === INTERCEPTOR.every - 1;

export function chaseLayers(stars) {
  return LAYERS.filter(([, from]) => stars >= from).map(([kind]) => kind);
}

// Reacting civilians (filming, cowering, gawking) cost animation and
// pathing. The cap follows the load: a busy frame or a big chase gets fewer.
const REACT_BASE = 8;
export function npcBudget(stars, frameMs = 8) {
  let n = REACT_BASE - Math.floor(Math.max(0, stars) / 2);
  if (frameMs > 20) n = Math.floor(n / 2);
  else if (frameMs > 14) n -= 2;
  return Math.max(1, n);
}

// Near a chasing patrol car at speed civilians step back and look, never
// block the road (no panic: nobody is hurt). Returns 'gawk' | 'flee' | null.
export function bystanderReaction({ dist, unitSpeed, onRoad, seated = false, roll = 0.5 }) {
  if (unitSpeed < 8 || dist > 22) return null;
  if (onRoad && dist < 9) return 'flee';
  if (seated || roll > 0.6) return null;
  return 'gawk';
}

// --- the search and the cooldown (#43), the pure core of police.js updateSearch ---------
// pol: world.police { searching, searchCenter, searchRadius, lastSeen, seenRecently, unseenFor };
// w: the world's { wanted, wantedDecayTimer }. Pure, so the headless pursuit
// simulation (scripts/pursuit_sim_test.mjs) steps the real rules.
export const SEARCH_MIN_RADIUS = 25;

// QoL (#985): de vulling van de zoekbalk in de HUD, 0..1. De helft is hoe ver je buiten de cirkel zit (de
// cirkel krimpt, dus de actuele straal telt), de andere helft hoe ver de teller naar de volgende ster is
// (de afkoeltijd van dit niveau: 10 tot 20 s, niet vast 24 zoals eerst).
// #989: de zoektocht als teller (regelwidget 'teller') in plaats van een zin: nog `rest` van `totaal` seconden tot er
// een ster af gaat. Buiten de cirkel loopt de klok dubbel zo snel (zie de decay hieronder), dus de teller ook.
export function zoekTeller(wanted, timer, afstand, straal) {
  const totaal = cooldownOf(levelOf(Math.max(1, wanted | 0)));
  const rest = Math.max(0, totaal - (Number(timer) || 0));
  return { rest, totaal, buiten: Number(afstand) > Number(straal) };
}

export function zoekBalkVulling(afstand, straal, timer, cooldown) {
  const buiten = Math.max(0, Math.min(1, (Number(afstand) || 0) / Math.max(1, Number(straal) || 0)));
  const tijd = Math.max(0, Math.min(1, (Number(timer) || 0) / Math.max(1, Number(cooldown) || 0)));
  return (buiten + tijd) * 0.5;
}

// A unit sees the player (or the escalation still holds): the chase is on.
// heading (G40): de rijrichting op dat moment (pursuitrules.js headingOf); het zoeken kijkt daarna vooral die kant op.
export function markSeen(pol, w, px, py, heading = null) {
  pol.lastSeen = { x: px, y: py };
  if (Number.isFinite(heading)) pol.lastHeading = heading;
  pol.unseenFor = 0;
  pol.seenRecently = true;
  pol.searching = false;
  w.wantedDecayTimer = 0;
}

// Nobody sees the player for dt more seconds. decay: signalement.js factor
// (a changed vehicle or colour cools down faster). Returns true when the last
// star just dropped.
export function stepUnseen(pol, w, dt, px, py, decay = 1) {
  pol.unseenFor += dt;
  const lvl = levelOf(w.wanted);
  if (pol.unseenFor < loseAfterOf(lvl) && !pol.searching) {
    pol.seenRecently = true;
    return false;
  }
  pol.seenRecently = false;
  if (!pol.searching) {
    pol.searching = true;
    pol.searchCenter = pol.lastSeen ? { ...pol.lastSeen } : { x: px, y: py };
    pol.searchRadius = searchRadiusOf(lvl);
    w.wantedDecayTimer = 0;
  }
  pol.searchRadius = Math.max(SEARCH_MIN_RADIUS, pol.searchRadius - lvl.shrink * dt);
  const outside = Math.hypot(px - pol.searchCenter.x, py - pol.searchCenter.y) > pol.searchRadius;
  w.wantedDecayTimer += dt * (outside ? 2 : 1) * decay;
  if (w.wantedDecayTimer >= cooldownOf(lvl)) {
    w.wanted = Math.max(0, w.wanted - 1);
    w.wantedDecayTimer = 0;
    return w.wanted === 0;
  }
  return false;
}
