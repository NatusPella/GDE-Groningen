// De haken van de ene reputatie (reputation.js, #1135, G38) naar het spel: lezen en schrijven op de eigen opslag van deze speler, en de
// gevolgen in de wereld (winkelkorting, bijbaanloon, politie, voorbijgangers) als getallen voor wie ze toepast.
// Per speler en per apparaat (een gast schrijft in zijn eigen spel, nooit in dat van de host), nooit in de verhaalsave en nooit over het net.
// Een kapotte of ontbrekende opslag is geen fout: de reputatie blijft dan in het midden (50).
//
// Migratie (G38): de eerste keer dat deze speler na de update leest, komen de oude vier meters samen in één score: de oude lichte
// reputatie (fame, kind) uit deze sleutel, en de wagennaam, de goodwill van de buurt en die van het nieuws uit het bezit (gde-bezit-v1).
// Daarna spiegelt mirrorSnack de wagennaam (S.rep) aan deze ene score: wat de wagen verdient of verliest komt hier binnen, en de wagen
// rekent met dezelfde score. Test: scripts/reputation_test.mjs.
import { straatHaak } from './buurtgroet.js'; // #1679
import {
  saveReputation, loadReputation, storedLegacyState, migrateReputation, adjustReputation, driftReputation,
  reputationView, reputationEffects, scoreOf, tierOf, shopFactor, jobFactor, heatFactor, greetFactor, stareChance, discounted, winkelierGroet,
} from './reputation.js';
import { KEYS } from './storagekeys.js';

let injected = null;
let cache = null, cacheFor = null;
export const setReputationStorage = (s) => { injected = s; cache = null; cacheFor = null; };           // voor tests
const store = () => {
  if (injected) return injected;
  try { return typeof localStorage !== 'undefined' ? localStorage : null; } catch (e) { return null; }
};

// De oude meters uit het bezit (zonder bezitlive te importeren: dat importeert deze module al). Alles wat ontbreekt telt niet mee.
function legacyBezit(st) {
  try {
    const raw = st && st.getItem ? st.getItem(KEYS.bezit) : null;
    const b = raw ? JSON.parse(raw) : null;
    const x = b && b.x && typeof b.x === 'object' ? b.x : {};
    const snack = x.snack && typeof x.snack === 'object' ? x.snack : null;
    return {
      snackRep: snack && Number.isFinite(snack.rep) ? snack.rep : null,
      goodwill: snack && snack.gw && Number.isFinite(snack.gw.goodwill) ? snack.gw.goodwill : null,
      newsGoodwill: x.news && Number.isFinite(x.news.goodwill) ? x.news.goodwill : null,
    };
  } catch (e) { return { snackRep: null, goodwill: null, newsGoodwill: null }; }
}

export function currentReputation() {
  const st = store();
  if (cache && cacheFor === st) return cache;
  let s = loadReputation(st);
  const legacy = storedLegacyState(st);
  if (!s || (legacy && !Number.isFinite(legacy.score))) {
    s = migrateReputation({ legacy, ...legacyBezit(st) });
    saveReputation(st, s);
  }
  cache = s; cacheFor = st;
  return s;
}
export const reputationScore = () => scoreOf(currentReputation());

// Bij een andere trede een kaartje met wat er nu geldt (alleen bij wie het overkomt; nooit over het net).
function announce(w, before, after) {
  const a = tierOf(before), b = tierOf(after);
  if (a.id === b.id || !w || typeof w.addMessage !== 'function') return;
  const fx = reputationEffects(after);
  const up = after > before;
  w.addMessage(`Reputatie: ${b.label}. ${fx.lines[0]}.`, 6, { kind: up ? 'prestatie' : 'tip', kicker: 'Reputatie', key: 'reputatie-trede' });
}

// Eén gebeurtenis: een nieuwe score, bewaard. Geeft de nieuwe score (of null als er niets veranderde).
export function changeReputation(delta, w = null) {
  const st = store();
  const before = currentReputation();
  const after = adjustReputation(before, delta);
  if (after.score === before.score) return null;
  cache = after; cacheFor = st;
  saveReputation(st, after);
  announce(w, before.score, after.score);
  return after.score;
}
// #1679: iets wat je op straat doet beweegt je naam, met een dagplafond per soort (buurtgroet.js STRAAT_HAKEN). Per speler: de teller staat op zijn eigen wereld.
export function recordStraat(actie, w = null) {
  const dag = w && w.calendar && Number.isFinite(w.calendar.day) ? w.calendar.day : 0;
  const r = straatHaak(w && w.straatLedger, actie, dag);
  if (w) w.straatLedger = r.ledger;
  if (!r.telt) return null;
  return changeReputation(r.delta, w);
}
// Een nieuwe speldag: onder het midden herstelt je naam een punt per dag.
export function noteReputationDay(day, w = null) {
  const st = store();
  const before = currentReputation();
  const after = driftReputation(before, day);
  if (after.score === before.score && after.day === before.day) return before.score;
  cache = after; cacheFor = st;
  saveReputation(st, after);
  announce(w, before.score, after.score);
  return after.score;
}

// De wagen (snackvan.js S.rep) rekent met dezelfde score: wat de wagen sinds de vorige spiegeling verdiende of verloor, gaat de reputatie in
// (in stappen van hoogstens 5, dus een lange inhaalsprong telt in delen), daarna staat S.rep gelijk aan de reputatie.
export function mirrorSnack(S, w = null) {
  if (!S || typeof S !== 'object' || !store()) return;   // zonder opslag (tests in Node) houdt de wagen zijn eigen getal
  if (Number.isFinite(S._repMirror) && Number.isFinite(S.rep)) {
    let d = Math.round((S.rep - S._repMirror) * 10) / 10;
    while (Math.abs(d) > 0.05) { const step = Math.max(-5, Math.min(5, d)); changeReputation(step, w); d = Math.round((d - step) * 10) / 10; }
  }
  const sc = reputationScore();
  S.rep = sc;
  Object.defineProperty(S, '_repMirror', { value: sc, writable: true, enumerable: false, configurable: true });   // niet in de opslag van het bezit
}

// ---- de gebeurtenissen die de naam bewegen ----
export const recordHelp = (spot, size = 1, w = null) => changeReputation(Math.max(1, Math.min(3, Math.round(Number(size) || 1))), w) !== null;
export const recordNewsChoice = (goodwill, w = null) => changeReputation(Math.max(-2, Math.min(3, Number(goodwill) || 0)), w);
export const recordMissionDone = (w = null) => changeReputation(1.5, w);
export const recordJobDone = (w = null) => changeReputation(0.5, w);
export const recordStar = (w = null) => changeReputation(-2, w);
// golf4-g2: voor de plekken die zelf een ster zetten (getuige, aangifte, inbraak, agent aangevallen): een fout in de naam mag de ster niet breken
export function recordStarSafe(w = null) { try { return recordStar(w); } catch (e) { return null; } }
export const recordBusted = (w = null) => changeReputation(-3, w);
export const recordShowroomRide = (w = null) => changeReputation(0.5, w);

// ---- de gevolgen, als getal voor wie ze toepast ----
export const shopFactorNow = () => shopFactor(reputationScore());
export const discountedNow = (price) => discounted(price, reputationScore());
export const jobFactorNow = () => jobFactor(reputationScore());
export const heatFactorNow = () => heatFactor(reputationScore());
export const greetFactorNow = () => greetFactor(reputationScore());
export const stareChanceNow = () => stareChance(reputationScore());
export const winkelierGroetNow = (bezoeken) => winkelierGroet(reputationScore(), bezoeken); // #1642
export const reputationEffectsNow = () => reputationEffects(reputationScore());
export const reputationNow = () => reputationView(currentReputation());
