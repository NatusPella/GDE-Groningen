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
  const echt = line.echteNamen && line.echteNamen[i];   // de echte haltenaam uit de dienstregeling (echtedienstlijm.js), anders de verzonnen naam
  if (echt) return echt;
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

// #1631 (bus G12): drukte per tijdstip. Het aantal wachtenden op een halte volgt de dag: spits 's ochtends en aan het eind van de middag,
// rustig 's avonds, bijna leeg 's nachts. Een factor op `demand` van stopExchange; 1 is een gewone middag.
export function drukteFactor(hour) {
  const h = Number.isFinite(hour) ? ((hour % 24) + 24) % 24 : 14;
  if (h < 5) return 0.3;
  if (h < 6.5) return 0.6;
  if (h < 9) return 1.6;       // ochtendspits: scholieren en forenzen
  if (h < 15) return 1;
  if (h < 18.5) return 1.5;    // middagspits
  if (h < 23) return 0.7;
  return 0.4;
}

// #1631 (bus G2): een oordeel per halte, uit wat de speler daar deed: op tijd (de afwijking), voor de deur en een lage instap. cijfer 1 tot 5;
// de tekst is wat de chauffeur terugkrijgt. Puur: geen geld of tevredenheid hier, dat staat in busbestuur.js.
export function halteOordeel({ delta = 0, voordeur = false, kneel = false } = {}) {
  const pun = punctuality(delta);
  let cijfer = pun.state === 'op tijd' ? 4 : pun.state === 'vroeg' ? 2 : 2;
  if (pun.state === 'laat' && delta > 40) cijfer = 1;
  if (pun.state === 'op tijd' && Math.abs(delta) <= 4) cijfer = 5;
  if (voordeur && cijfer < 5) cijfer += 1;
  if (kneel && cijfer < 5 && pun.state === 'op tijd') cijfer = 5;
  const tekst = pun.state === 'vroeg' ? 'Te vroeg bij de halte' : pun.state === 'laat' ? (cijfer === 1 ? 'Ruim te laat' : 'Te laat') : cijfer === 5 ? 'Netjes gehalteerd' : 'Op tijd';
  return { cijfer, tekst, state: pun.state };
}

// Bij een te vroege aankomst moet de bus wachten tot de geplande vertrektijd.
export function holdSeconds(row, now) {
  return Math.max(0, row.depart - now);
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
