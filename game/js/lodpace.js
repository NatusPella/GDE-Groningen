// Het bouwtempo per grafische stand: hoe snel het goede detailniveau binnenkomt (29-11, "de LODing voelt nog niet passend, zeker niet
// op Ultra"). Puur: geen three.js, geen DOM, zodat scripts/lodpace_test.mjs en scripts/perf/lodlate_sim.mjs elke regel zonder browser
// keuren.
//
// Tot nu toe was het streamingwerk voor elke stand gelijk: het planner-plafond (streamplanner.js PLAN.capMs, 4 ms), de wachttijd van de
// detailring (lodstable.js RING_HOLD_MS 300 ms en 80 m/s) en de voorbouwmarge (30 m) golden voor Laag en Ultra. Een snelle machine op
// Ultra liet daardoor zijn ruimte ongebruikt, terwijl de ring van het goede niveau (gebouwen met ramen) juist daar het meest in beeld is.
//
// Een stand krijgt een tempoprofiel:
//   budget      het hoogste plafondvermenigvuldigtal (1 = zoals voorheen). Het geldt alleen zolang de frames het toelaten: bij een
//               werktijd tot FULL_MS (11 ms) het hele profiel, tot de goede grens van de planner (14 ms) lineair terug naar 1, daarboven 1.
//               Dus een trage machine of een zwaar beeld krijgt NIETS extra (adaptief, de waakhond scripts/perf/frame_budget.mjs blijft
//               het gemiddelde bewaken).
//   ringHoldMs  hoe lang de detailring wacht met groeien na zijn laatste krimp (lodstable.js createRingSmoother)
//   ringGrowMps en hoe snel hij daarna groeit
//   prefetchM   de voorbouwmarge buiten de detailring, rondom
//   aheadM      hoeveel verder (m) er in de rijrichting wordt voorgebouwd, naar snelheid (tot dit maximum)
//   viewBias    m voorrang in de bouwvolgorde voor wat de camera inkijkt (streambudget.js noteStreamView): bij stilstand en draaien
//               komt wat in beeld is eerder dan wat achter de speler ligt
//   fadeS       de duur (s) waarin een voetganger inkomt (scene3d.js PED_FADE_TIME is 0,6 s); de gevel- en LOD-fades lopen op afstand en
//               kosten geen tijd
// Laag en Midden blijven zoals voorheen (Laag mag trager, Midden is de middenweg).

export const PACE_FULL_MS = 11;

export const PACE = {
  laag: { budget: 1, ringHoldMs: 300, ringGrowMps: 80, prefetchM: 30, aheadM: 0, viewBias: 0, fadeS: 0.6 },
  middel: { budget: 1, ringHoldMs: 300, ringGrowMps: 80, prefetchM: 30, aheadM: 0, viewBias: 0, fadeS: 0.6 },
  vlot: { budget: 1.5, ringHoldMs: 200, ringGrowMps: 140, prefetchM: 40, aheadM: 60, viewBias: 30, fadeS: 0.4 },
  hoog: { budget: 2, ringHoldMs: 120, ringGrowMps: 240, prefetchM: 50, aheadM: 120, viewBias: 45, fadeS: 0.3 },
};
// het profiel van vroeger: voor de vergelijking en als terugval
export const PACE_NEUTRAL = Object.freeze({ budget: 1, ringHoldMs: 300, ringGrowMps: 80, prefetchM: 30, aheadM: 0, viewBias: 0, fadeS: 0.6 });

// de sleutels van gfxprofile.js (laag, middel, vlot = Hoog, hoog = Ultra); een onbekende stand krijgt het neutrale profiel
export const paceFor = (preset) => PACE[preset] || PACE_NEUTRAL;

// Het plafondvermenigvuldigtal van dit frame: het profiel bij een snelle frame, 1 bij een trage, ertussen lineair.
export function paceScale(pace, workMs, goodMs = 14, fullMs = PACE_FULL_MS) {
  const max = pace && pace.budget > 1 ? pace.budget : 1;
  if (max === 1 || !Number.isFinite(workMs)) return 1;
  if (workMs <= fullMs) return max;
  if (workMs >= goodMs) return 1;
  return 1 + (max - 1) * (goodMs - workMs) / (goodMs - fullMs);
}

// De voorbouwmarge in de rijrichting (m): naar snelheid, tot het maximum van het profiel; 0 als het profiel niets voorbouwt of de
// speler stilstaat. `lead` is de vooruitkijkafstand van het vervoermiddel (tileready.js leadFor).
export function aheadFor(pace, lead, speed, minSpeed = 4) {
  if (!pace || !(pace.aheadM > 0) || !(speed >= minSpeed)) return 0;
  return Math.min(pace.aheadM, Math.max(0, lead));
}
