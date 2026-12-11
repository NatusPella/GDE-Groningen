// De HUD-stand van de fietsronde in het skatepark (#537, kwaliteitsronde 0.70 G42): puur, geen DOM en geen THREE
// (scripts/skatefiets_test.mjs). Maakt uit de run (skatefietsrules.js) het model voor de gedeelde strook (simhud.js): de tijd
// als meter, de punten groot, de drie trucs als cijfers, de volgende medaille en één zin "wat nu". Eerst stond er alleen elke
// tien seconden een melding in beeld, zonder klok en zonder uitweg.
import { SIMICOON as I } from './simicoon.js';
import { MEDAL_AT, RUN_S } from './skatefietsrules.js';
import { scaleTarget } from './difficulty.js';

export const HINT_ID = 'skatefiets';
export const HINTS = [
  { icoon: 'fiets', tekst: 'Rij door het park op je fiets of step' },
  { icoon: 'pijl_omhoog', tekst: 'Wheelie, sprongetje en stoppie leveren punten' },
  { icoon: I.klok, tekst: 'Een minuut; {BACKSPACE} stopt' },
];

const num = (n) => Math.round(n).toLocaleString('nl-NL');
const clockText = (s) => `${Math.floor(s / 60)}:${String(Math.max(0, s) % 60).padStart(2, '0')}`;

// De thresholds op deze stand, van brons naar goud (dezelfde afronding als medalFor).
export const thresholds = (mode = 'standaard') => [MEDAL_AT.brons, MEDAL_AT.zilver, MEDAL_AT.goud].map((v) => Math.round(scaleTarget(v, mode, false)));

// Wat er nog nodig is voor de volgende medaille, of '' bij goud.
export function nextMedal(score, mode = 'standaard') {
  const namen = ['brons', 'zilver', 'goud'];
  const d = thresholds(mode);
  const i = d.findIndex((v) => score < v);
  return i < 0 ? '' : `${namen[i]} bij ${num(d[i])}`;
}

// r: de run uit createRun/stepRun; uitleg: de eerste-keer-uitleg tonen; flash: een korte zin na een truc.
export function skateBikeHudModel(r, { uitleg = false, flash = '' } = {}) {
  if (!r) return null;
  const cap = r.cap || RUN_S;
  const links = Math.max(0, Math.ceil(cap - r.t));
  const next = nextMedal(r.score, r.mode);
  const cijfers = [
    { label: 'Punten', waarde: num(r.score), icoon: I.plaats, primair: true },
    { label: 'Wheelie', waarde: `${Math.round(r.wheelieM)} m`, icoon: 'fiets' },
    { label: 'Sprongen', waarde: String(r.hops), icoon: 'pijl_omhoog' },
    { label: 'Stoppies', waarde: String(r.stoppies), icoon: I.punt },
  ];
  if (next) cijfers.push({ label: 'Volgende', waarde: next, icoon: 'medaille' });
  return {
    id: 'skatefiets', titel: 'Fietsronde', icoon: 'fiets', plek: 'Skatepark',
    meter: { pct: Math.max(0, Math.min(100, ((cap - r.t) / cap) * 100)), naam: 'Tijd van de ronde', label: clockText(links), staat: links <= 10 ? 'laag' : '' },
    cijfers, uitleg: uitleg && r.t < 6 ? HINTS : [],
    nu: flash || nowText(r),
    hulp: 'Wheelie, sprongetje of stoppie · {BACKSPACE} stopt',
  };
}

export function nowText(r) {
  if (r.t < 3) return 'Daar gaan we: trek een wheelie of spring';
  if ((r.cap || RUN_S) - r.t <= 10) return 'Nog even: één truc erbij!';
  if (r.score === 0) return 'Nog geen punten: wheelie, sprongetje of stoppie';
  return 'Mooi zo: houd de wheelie langer vast';
}

// Wat opspringt na een nieuwe truc (een stijgend aantal sprongen of stoppies tussen twee beelden).
export function trickPop(voor, na) {
  if (!voor || !na) return '';
  if (na.hops > voor.hops) return 'Sprongetje +40';
  if (na.stoppies > voor.stoppies) return 'Stoppie +20';
  return '';
}

// De uitslag (pure gegevens voor showBanner). Een ronde zonder één punt telt niet mee voor de teller (net als de beiaard).
export function resultOf(r, medal, { best = null } = {}) {
  const stats = [['Punten', num(r.score)], ['Wheelie', `${Math.round(r.wheelieM)} m`], ['Sprongen', String(r.hops)], ['Stoppies', String(r.stoppies)]];
  const next = nextMedal(r.score, r.mode);
  if (next) stats.push(['Volgende', next]);
  const isBest = r.score > 0 && (best == null || r.score > best);
  if (isBest) stats.push(['Record', 'Nieuw!']);
  const namen = { brons: 'brons', zilver: 'zilver', goud: 'goud' };
  return {
    kind: medal ? 'pass' : 'fail',
    title: medal === 'goud' ? 'KONING VAN DE FIETSRONDE' : medal ? 'MOOIE FIETSRONDE' : 'NOG EEN RONDJE?',
    reason: medal ? `Medaille: ${namen[medal]}` : 'Houd een wheelie lang vast: elke meter telt',
    reward: 0, stats, telt: r.score > 0,
  };
}
