// Reputatie (#1135, besluit eigenaar 11-12, G38): één meter van 0 tot 100 met echte gevolgen. Vroeger waren het vier meters die ongeveer
// hetzelfde maten (fame/kind/buurt hier, de wagennaam S.rep, de goodwill van de buurt en die van het nieuws); die komen nu allemaal in deze
// ene score samen (migrateReputation leest de oude stand één keer over, reputationlive.js spiegelt de wagen en het nieuws).
//
// Gevolgen (alles hieronder is zuiver en getest, de haken staan in reputationlive.js):
//   hoog (60+): korting in winkels (tot 10%), beter betaalde bijbanen (tot +15%), voorbijgangers groeten vaker;
//   laag (onder 40): de politie let beter op (misdaad telt zwaarder, tot x1,5), onder 30 kijken mensen je na en betalen klussen iets minder.
// Een gebeurtenis beweegt de score hoogstens STEP_MAX; onder 50 trekt elke speldag hem een punt terug naar het midden (je naam herstelt).
//
// Zuiver: geen DOM, geen wereld; de opslag wordt meegegeven. Opslag: de eigen sleutel `reputatie` (storagekeys.js), per speler en per
// apparaat, net als bezit (de wagen, de panden), nooit in de verhaalsave en nooit over het net: bij Samen spelen heeft elke speler zijn
// eigen reputatie, een gast ook (#429). Constitution: een ramp is een komische misser, nooit leed. Test: scripts/reputation_test.mjs.
import { KEYS } from './storagekeys.js';
export const REPUTATION_KEY = KEYS.reputatie;
export const REPUTATION_VERSION = 2;
export const NEUTRAL = 50;
export const STEP_MAX = 5;
export const SHOP_DISCOUNT_MAX = 0.10;
export const JOB_BONUS_MAX = 0.15;
export const JOB_MALUS_MAX = 0.10;
export const HEAT_MAX = 1.5;

const round1 = (x) => Math.round(x * 10) / 10;
const clampScore = (x) => round1(Math.max(0, Math.min(100, Number.isFinite(x) ? x : NEUTRAL)));
const fin = (x, d = 0) => (Number.isFinite(x) ? x : d);

// De vijf treden, van laag naar hoog. `id` is stabiel (tests en kaartjes), `label` is wat de speler leest.
export const TIERS = [
  { id: 'berucht', min: 0, label: 'Berucht' },
  { id: 'omstreden', min: 20, label: 'Omstreden' },
  { id: 'gewoon', min: 40, label: 'Gewoon' },
  { id: 'gewaardeerd', min: 60, label: 'Gewaardeerd' },
  { id: 'geliefd', min: 80, label: 'Geliefd' },
];
export function tierOf(score) {
  const s = clampScore(score);
  let t = TIERS[0];
  for (const x of TIERS) if (s >= x.min) t = x;
  return t;
}

export function emptyReputation() { return { v: REPUTATION_VERSION, score: NEUTRAL, day: null }; }

// De oude vier meters naar één score (eenmalig): de wagennaam (0-100, standaard 50) is het anker, bekendheid en vriendelijkheid van de
// oude lichte reputatie tellen elk hoogstens 10 punten, de goodwill van de buurt 6 en die van het nieuws tussen -2 en 4.
export function migrateReputation({ legacy = null, snackRep = null, goodwill = null, newsGoodwill = null } = {}) {
  const l = legacy && typeof legacy === 'object' ? legacy : {};
  let s = Number.isFinite(snackRep) ? Math.max(0, Math.min(100, snackRep)) : NEUTRAL;
  s += Math.max(0, Math.min(100, fin(l.fame))) / 100 * 10;
  s += Math.max(-50, Math.min(50, fin(l.kind))) / 50 * 10;
  s += Math.max(0, Math.min(100, fin(goodwill))) / 100 * 6;
  s += Math.max(-50, Math.min(100, fin(newsGoodwill))) / 100 * 4;
  return { v: REPUTATION_VERSION, score: clampScore(s), day: null, migrated: true };
}

// Een stand uit de opslag of een lege: alles wat niet klopt leest als het midden (nooit een fout). Een stand van versie 1 (fame, kind,
// buurt) wordt hier meteen omgezet, zodat geen enkele lezer de oude vorm nog ziet.
export function readReputation(raw) {
  const s = raw && typeof raw === 'object' ? raw : null;
  if (!s) return emptyReputation();
  if (Number.isFinite(s.score)) return { v: REPUTATION_VERSION, score: clampScore(s.score), day: Number.isInteger(s.day) ? s.day : null, ...(s.migrated ? { migrated: true } : {}) };
  if ('fame' in s || 'kind' in s || 'buurt' in s) return migrateReputation({ legacy: s });
  return emptyReputation();
}
export const scoreOf = (state) => readReputation(state).score;

// Een nieuwe stand na een gebeurtenis (de oude blijft heel). Eén gebeurtenis beweegt hoogstens STEP_MAX.
export function adjustReputation(state, delta) {
  const s = readReputation(state);
  const d = Math.max(-STEP_MAX, Math.min(STEP_MAX, Number(delta) || 0));
  if (!d) return s;
  return { ...s, score: clampScore(s.score + d) };
}

// Een nieuwe speldag: onder het midden herstelt je naam een punt per dag (hoogstens 5 dagen tegelijk); erboven blijft hij staan.
export function driftReputation(state, day) {
  const s = readReputation(state);
  if (!Number.isInteger(day)) return s;
  if (s.day === null || day <= s.day) return { ...s, day: s.day === null ? day : Math.max(s.day, day) };
  const days = Math.min(5, day - s.day);
  const score = s.score < NEUTRAL ? Math.min(NEUTRAL, s.score + days) : s.score;
  return { ...s, score: clampScore(score), day };
}

// ---- de gevolgen ----
// Winkels: vanaf 60 een korting die oploopt tot 10% bij 100. Laag maakt niets duurder: verkopen doen ze toch.
export function shopFactor(score) {
  const s = clampScore(score);
  if (s < 60) return 1;
  return Math.round((1 - Math.min(SHOP_DISCOUNT_MAX, (s - 60) / 40 * SHOP_DISCOUNT_MAX)) * 100) / 100;
}
export const discounted = (price, score) => (Number.isFinite(price) && price > 0 ? Math.max(1, Math.round(price * shopFactor(score))) : price);
// Bijbanen: vanaf 60 beter betaald (tot +15%), onder 30 vragen ze je liever niet (tot -10%).
export function jobFactor(score) {
  const s = clampScore(score);
  if (s >= 60) return Math.round((1 + (s - 60) / 40 * JOB_BONUS_MAX) * 100) / 100;
  if (s < 30) return Math.round((1 - (30 - s) / 30 * JOB_MALUS_MAX) * 100) / 100;
  return 1;
}
// De politie: onder 40 telt een vergrijp zwaarder (tot x1,5 bij 0), dus een ster komt eerder.
export function heatFactor(score) {
  const s = clampScore(score);
  return s >= 40 ? 1 : Math.round((1 + (40 - s) / 40 * (HEAT_MAX - 1)) * 100) / 100;
}
// Voorbijgangers: de kans op een groet (vermenigvuldiger) en de kans dat iemand je nakijkt (0 tot 0,6) in plaats van groet.
export function greetFactor(score) {
  const s = clampScore(score);
  return s >= 60 ? Math.round((1 + (s - 60) / 40) * 100) / 100 : s < 30 ? 0.3 : 1;
}
export function stareChance(score) {
  const s = clampScore(score);
  return s >= 30 ? 0 : Math.round((0.25 + (30 - s) / 30 * 0.35) * 100) / 100;
}
export const STARE_LINES = ['Is dat niet die van de krant?', 'Ik hou je in de gaten, hoor.', 'Daar heb je die weer.', 'Hou je handen maar thuis.'];

// #1642: de winkelier kent je. Een korte regel bij het openen van de winkel, naar je naam in de stad en hoe vaak je er kwam
// (bezoeken telt dit bezoek mee). Alleen tekst, geen stem; leeg als er niets te zeggen valt (een eerste bezoek met een gewone naam).
// De regel wisselt per bezoek, zonder toeval, zodat hij niet elke keer hetzelfde klinkt.
export const WINKELIER_LAAG = ['Jij weer. Handen in je zakken, graag.', 'Ik heb je naam gehoord. Niet van de leuke kant.', 'Kijk maar, maar aanraken kost geld.'];
export const WINKELIER_HOOG = ['Als dat niet de burgemeester van de straat is! Fijn dat je er bent.', 'Voor jou doe ik de deur open. Zeg het maar.', 'Iedereen praat over je. Ik heb nog wat achter de hand.'];
export const WINKELIER_VAST = ['Dag, vaste klant. Het gewone?', 'Daar is ons trouwe publiek weer.', 'Weer langs? Gezellig. Zeg het maar.'];
export function winkelierGroet(score, bezoeken = 1) {
  const s = clampScore(score);
  const n = Math.max(1, Math.floor(fin(bezoeken, 1)));
  if (s < 30) return WINKELIER_LAAG[(n - 1) % WINKELIER_LAAG.length];
  if (s >= 70) return WINKELIER_HOOG[(n - 1) % WINKELIER_HOOG.length];
  if (n >= 4 && s >= 40) return WINKELIER_VAST[(n - 4) % WINKELIER_VAST.length];
  return '';
}

// Wat de speler leest: de trede en per gevolg één korte regel, alleen wat nu echt geldt (het menu toont dit op één plek).
export function reputationEffects(score) {
  const s = clampScore(score);
  const t = tierOf(s);
  const lines = [];
  const shop = shopFactor(s), job = jobFactor(s), heat = heatFactor(s);
  if (shop < 1) lines.push(`${Math.round((1 - shop) * 100)}% korting in winkels`);
  if (job > 1) lines.push(`Bijbanen betalen ${Math.round((job - 1) * 100)}% meer`);
  if (job < 1) lines.push(`Bijbanen betalen ${Math.round((1 - job) * 100)}% minder`);
  if (greetFactor(s) > 1) lines.push('Mensen groeten je vaker');
  if (heat > 1) lines.push('De politie let beter op je');
  if (stareChance(s) > 0) lines.push('Mensen kijken je na');
  if (!lines.length) lines.push('Nog geen voor- of nadelen: vanaf 60 krijg je korting, onder 40 let de politie beter op');
  const next = TIERS.find((x) => x.min > s);
  return { score: Math.round(s), tier: t.id, label: t.label, shop, job, heat, lines, next: next ? { label: next.label, at: next.min } : null };
}

// ---- opslag per speler (een apart sleutelveld: { v, perSpeler: { <id>: stand } }); een gast heeft zijn eigen ----
// Geeft de stand, of null als deze speler nog niets heeft (dan migreert reputationlive.js de oude meters).
export function loadReputation(storage, playerId = 'lokaal') {
  try {
    const raw = storage && storage.getItem ? storage.getItem(REPUTATION_KEY) : null;
    const j = raw ? JSON.parse(raw) : null;
    const own = j && j.perSpeler ? j.perSpeler[playerId] : null;
    return own ? readReputation(own) : null;
  } catch (e) { return null; }
}
// Is de bewaarde stand nog van versie 1 (fame, kind, buurt)? Dan telt de migratie de wagen en het nieuws er nog bij.
export function storedIsLegacy(storage, playerId = 'lokaal') {
  try {
    const raw = storage && storage.getItem ? storage.getItem(REPUTATION_KEY) : null;
    const j = raw ? JSON.parse(raw) : null;
    const own = j && j.perSpeler ? j.perSpeler[playerId] : null;
    return !!(own && typeof own === 'object' && !Number.isFinite(own.score));
  } catch (e) { return false; }
}
export function storedLegacyState(storage, playerId = 'lokaal') {
  try {
    const raw = storage && storage.getItem ? storage.getItem(REPUTATION_KEY) : null;
    const j = raw ? JSON.parse(raw) : null;
    return j && j.perSpeler && j.perSpeler[playerId] && typeof j.perSpeler[playerId] === 'object' ? j.perSpeler[playerId] : null;
  } catch (e) { return null; }
}
export function saveReputation(storage, state, playerId = 'lokaal') {
  try {
    if (!storage || !storage.setItem) return false;
    const raw = storage.getItem ? storage.getItem(REPUTATION_KEY) : null;
    let j = { v: REPUTATION_VERSION, perSpeler: {} };
    try { if (raw) j = JSON.parse(raw) || j; } catch (e) { /* een kapotte opslag wordt overschreven */ }
    const perPlayer = { ...(j && typeof j.perSpeler === 'object' && j.perSpeler ? j.perSpeler : {}), [playerId]: readReputation(state) };
    storage.setItem(REPUTATION_KEY, JSON.stringify({ v: REPUTATION_VERSION, perSpeler: perPlayer }));
    return true;
  } catch (e) { return false; }
}

// ---- kleur bij de wagen ----
// Een andere zin voor een bijpersoon: `lines` is [laag, midden, hoog] (of een lijst van twee). De scène werkt met elke regel.
export function reputationLine(state, lines) {
  const s = scoreOf(state);
  const list = Array.isArray(lines) ? lines : [];
  if (!list.length) return '';
  if (list.length === 2) return s >= 55 ? list[1] : list[0];
  return s < 40 ? list[0] : s >= 65 ? list[2] : list[1];
}
export const CROWD_LINES = [
  'Die wagen? Ja, die staat er. Ik heb hem nog niet geprobeerd.',
  'Ik hoor goede dingen over die frietwagen.',
  'Ik ben speciaal voor uw friet gekomen. Iedereen praat erover.',
];
// Jelle spiegelt het: pas bij een goede naam, anders valt er voor hem niets te zeggen.
export const JELLE_MIRROR = [
  'Uw wagen heeft een goede naam. Dat is jammer voor mij.',
  'Een hele buurt die u bedankt. Dat valt niet te declareren.',
];
export function jelleMirror(state) {
  const s = scoreOf(state);
  if (s < 65) return '';
  return s >= 80 ? JELLE_MIRROR[1] : JELLE_MIRROR[0];
}
// Alles wat de wagenpagina toont, in één keer: de score, de trede, de zin en Jelles spiegel.
export function reputationView(state) {
  const s = scoreOf(state);
  return { score: Math.round(s), label: tierOf(s).label, line: reputationLine(state, CROWD_LINES), jelle: jelleMirror(state) };
}
