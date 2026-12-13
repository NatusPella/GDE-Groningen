// Barks per loopbaan en rang (#1389): na een klus mompelt de speler soms een korte zin die bij zijn vak en zijn niveau past,
// zodat de eindeloze loop niet herhalend voelt. Pure regels, geen DOM, geen klok en geen opslag (scripts/loopbaanbarks_test.mjs);
// loopbaanlive.js hangt ze aan loopbaanVerdien. De zinnen staan in loopbaanbarks_data.js (19 vakken x 6 niveaus x 32 zinnen).
// Samen spelen: de bark is lokaal per speler en hoort bij zijn eigen niveau; een gast die later aansluit of wegvalt verliest niets.
import { BARKS } from './loopbaanbarks_data.js';

export const MAX_NIVEAU = 6;
export const GEHEUGEN = 12;          // zoveel recent gebruikte zinnen per set slaan we over (set van 32: er blijven er 20 over)
export const MIN_TUSSENRUIMTE_S = 75; // zoveel spelseconden tussen twee barks, over alle vakken
export const KANS = 0.4;             // niet na elke klus
export const GESPROKEN_PER_SET = 6;   // de eerste zes zinnen van elke set zijn ingesproken (pakketgewicht, besluit coordinator 13-12); de rest is ondertitel

export const barkVakken = () => Object.keys(BARKS);
export const barkSet = (vak, niveau) => {
  const n = Math.min(Math.max(1, Math.floor(niveau) || 1), MAX_NIVEAU);
  return (BARKS[vak] && BARKS[vak][n]) || [];
};

// Kiest een zin uit de set van vak en niveau, niet een van de laatste GEHEUGEN. state = { recent: {sleutel: [index, ...]} }.
export function kiesBark(state, vak, niveau, rnd = Math.random) {
  const set = barkSet(vak, niveau);
  if (!set.length) return null;
  const n = Math.min(Math.max(1, Math.floor(niveau) || 1), MAX_NIVEAU);
  const sleutel = `${vak}:${n}`;
  const recent = (state.recent[sleutel] = state.recent[sleutel] || []);
  const vrij = [];
  for (let i = 0; i < set.length; i++) if (!recent.includes(i)) vrij.push(i);
  const lijst = vrij.length ? vrij : set.map((_, i) => i);
  const r = rnd();
  const i = lijst[Math.min(lijst.length - 1, Math.floor((Number.isFinite(r) ? r : 0) * lijst.length))];
  recent.push(i);
  while (recent.length > GEHEUGEN) recent.shift();
  return set[i];
}

export const nieuweBarkState = () => ({ recent: {}, laatsteTijd: -Infinity });

// Is het moment goed voor een bark? Een kans en een minimum aan tijd sinds de vorige; niet tijdens een gesprek of film.
export function barkMoment(state, nu, { bezig = false, rnd = Math.random } = {}) {
  if (bezig || !Number.isFinite(nu)) return false;
  if (nu - state.laatsteTijd < MIN_TUSSENRUIMTE_S) return false;
  return rnd() < KANS;
}

// Alles in een: geeft de zin (en onthoudt de tijd) of null.
export function barkNaKlus(state, vak, niveau, nu, opties = {}) {
  if (!barkMoment(state, nu, opties)) return null;
  const tekst = kiesBark(state, vak, niveau, opties.rnd);
  if (tekst) state.laatsteTijd = nu;
  return tekst;
}

// Is deze zin ingesproken? (de eerste GESPROKEN_PER_SET van zijn set)
export const isGesproken = (vak, niveau, tekst) => barkSet(vak, niveau).indexOf(tekst) >= 0 && barkSet(vak, niveau).indexOf(tekst) < GESPROKEN_PER_SET;

// De stem bij een bark (#1389): alleen voor de ingesproken zinnen, en alleen als de opname in de lines-manifest staat. lookup(spreker, tekst)
// geeft { src, dur } of null (linevoice.js lineVoiceFor); speel(src, dur, klasse) speelt hem (audio.js playLineVoice). Geeft true als er gespeeld is.
export function spreekBark({ anita, vak, niveau, tekst, lookup, speel }) {
  if (!isGesproken(vak, niveau, tekst) || typeof lookup !== 'function' || typeof speel !== 'function') return false;
  const v = lookup(anita ? 'Anita' : 'Tammo', tekst);
  if (!v || !v.src) return false;
  speel(v.src, v.dur, 'react');
  return true;
}
