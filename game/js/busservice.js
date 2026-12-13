// Bus-sim bovenop busroutes.js (#15): dienstregeling, punctualiteit, in- en
// uitstappen en de score van een rit. Puur: geen THREE, geen wereld. De bus
// zelf rijdt via de bus-AI en stepRunner; hier staat alleen wat een lijndienst
// een spel maakt. Tests: scripts/busservice_test.mjs.

import { DWELL } from './busroutes.js';

export const CRUISE = 8.5;      // m/s gemiddeld tussen haltes, met optrekken en remmen
const EARLY_OK = 12;     // s: zo ver voor de tijd mag je nog net aankomen
const LATE_OK = 10;      // s: zo laat is nog "op tijd"
export const CAPACITY = 40;

const STOP_NAMES = ['Kerkpad', 'Molenlaan', 'Dorpsstraat', 'Het Hoogeland', 'Zijlweg', 'Wierdeplein', 'Veenkade', 'De Pol', 'Kleiweg', 'Havenhoofd', 'Schoolstraat', 'Brugwachter', 'Marktplein', 'Oosterkade'];

// verzonnen haltenaam: stabiel per lijn en volgnummer
export function stopName(line, i) {
  const s = String(line.ref || line.id || '');
  let h = 7;
  for (let k = 0; k < s.length; k++) h = (h * 31 + s.charCodeAt(k)) >>> 0;
  return STOP_NAMES[(h + i * 5) % STOP_NAMES.length];
}

// Dienstregeling voor één rit vooruit (dir +1) of terug (-1): per halte de
// geplande aankomst en vertrek in seconden na de start van de rit.
export function buildTimetable(line, { dir = 1, cruise = CRUISE, dwell = DWELL, start = 0 } = {}) {
  const stops = dir > 0 ? line.stops : [...line.stops].reverse();
  const rows = [];
  let t = start, prev = null;
  stops.forEach((st, i) => {
    if (prev) t += Math.abs(st.s - prev.s) / cruise;
    const arrive = t;
    const depart = i === stops.length - 1 ? t : t + dwell;
    rows.push({ index: i, name: stopName(line, dir > 0 ? i : line.stops.length - 1 - i), s: st.s, arrive, depart });
    t = depart;
    prev = st;
  });
  return rows;
}

// afwijking = werkelijke aankomst min geplande; <0 is te vroeg
export function punctuality(delta) {
  if (delta < -EARLY_OK) return { state: 'vroeg', delta };
  if (delta > LATE_OK) return { state: 'laat', delta };
  return { state: 'op tijd', delta };
}

// Bij een te vroege aankomst moet de bus wachten tot de geplande vertrektijd.
export function holdSeconds(row, now) {
  return Math.max(0, row.depart - now);
}

// #1631 (G12): de drukte hangt van het uur af. Spits op werkdagen (7 tot 9 en 16 tot 18 uur), rustig in de nacht en 's avonds laat, en in het
// weekend zonder spits maar met een middagpiek. Factor voor stopExchange (demand); 1 is de oude vaste drukte. uur 0..24, weekend: boolean.
export function drukteVoorUur(uur, weekend = false) {
  const h = Number.isFinite(uur) ? ((uur % 24) + 24) % 24 : 12;
  const rond = (x) => Math.round(x * 100) / 100;
  if (h < 5 || h >= 23) return 0.25;
  if (weekend) return rond(h < 9 ? 0.45 : h < 20 ? (h >= 12 && h < 17 ? 1.2 : 0.95) : 0.7);
  if ((h >= 7 && h < 9) || (h >= 16 && h < 18)) return 1.6;
  if (h < 7) return 0.5;
  if (h < 16) return 0.9;
  return h < 20 ? 0.9 : 0.55;
}

// #1631 (G2): het oordeel over één halte, uit wat de chauffeur deed: op tijd, voor de deur, lage instap, zachte rit. Geeft { punten 0..100, tekst }.
export function halteOordeel({ state = 'op tijd', voordeur = false, kneel = false, hardeRem = 0 } = {}) {
  let punten = state === 'op tijd' ? 70 : state === 'vroeg' ? 35 : 45;
  if (voordeur) punten += 15;
  if (kneel) punten += 5;
  punten -= Math.min(30, hardeRem * 15);
  punten = Math.max(0, Math.min(100, punten));
  const delen = [state === 'op tijd' ? 'op tijd' : state === 'vroeg' ? 'te vroeg' : 'te laat'];
  if (voordeur) delen.push('voor de deur');
  if (kneel) delen.push('lage instap');
  if (hardeRem > 0) delen.push(hardeRem > 1 ? 'hobbelige rit' : 'een harde rem');
  const woord = punten >= 90 ? 'Netjes' : punten >= 65 ? 'Goed' : punten >= 40 ? 'Kan beter' : 'Rommelig';
  return { punten, tekst: `${woord}: ${delen.join(', ')}.` };
}

// Passagiers per halte. rng() in [0,1). Op de eerste halte stapt niemand uit,
// op de laatste stapt iedereen uit.
export function stopExchange(rng, { index, count, onBoard, capacity = CAPACITY, demand = 1 }) {
  if (index >= count - 1) return { alight: onBoard, board: 0 };
  const alight = index === 0 ? 0 : Math.min(onBoard, Math.round(onBoard * (0.25 + 0.3 * rng())));
  const want = Math.round((2 + 8 * rng()) * demand);
  const board = Math.max(0, Math.min(want, capacity - (onBoard - alight)));
  return { alight, board };
}

// Score van een rit: starttarief per passagier, minus straf voor te laat of te
// vroeg, plus een bonus voor een zachte rit (aantal harde remmingen).
// satisfaction (0..100, busbestuur.js, optioneel): de tevredenheid van de reizigers telt mee in het loon en voor "perfect".
export function tripScore({ passengers, deltas, hardBrakes = 0, farePer = 1.4, satisfaction = null }) {
  let punctual = 0;
  for (const d of deltas) if (punctuality(d).state === 'op tijd') punctual++;
  const share = deltas.length ? punctual / deltas.length : 1;
  const fare = passengers * farePer;
  const smooth = Math.max(0, 1 - hardBrakes * 0.12);
  const hasSat = satisfaction != null;
  const satMul = hasSat ? 0.8 + 0.4 * Math.min(100, Math.max(0, satisfaction)) / 100 : 1;
  const pay = fare * (0.4 + 0.6 * share) * (0.7 + 0.3 * smooth) * satMul;
  return { pay: Math.round(pay * 100) / 100, share, smooth, satisfaction: hasSat ? Math.round(satisfaction) : null, perfect: share === 1 && hardBrakes === 0 && (!hasSat || satisfaction >= 85) };
}
