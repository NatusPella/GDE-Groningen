// De wal van een monumentgebied op volle hoogte (#1221): de kaart heeft hoogtedata voor negen voetpaden (monumentRampartProfile),
// de rest van de ring heeft geen hoogte en bleef plat. Dit maakt voor een voet- of fietspad dat als een ring om het middelpunt loopt
// (lang genoeg, binnen de ringafstanden van het gebied, meer langs dan naar het middelpunt) een eigen hoogteprofiel: een aarden wal
// van `height` meter met een oprit aan beide uiteinden. Een pad dat het plein oversteekt (radiaal) of kort is blijft op de grond.
// Puur (geen THREE, geen DOM): scripts/rampartsynth_test.mjs. Samen spelen: de wereld is van wie het spel opende; elke speler bouwt
// dezelfde kaart uit dezelfde data, dus de wal is overal gelijk (deterministisch, geen toestand).
import { heritageAreaAt } from './heritagearea.js';

const CATS = new Set(['foot', 'cycle', 'path']);
const pathLength = (pts) => { let L = 0; for (let i = 1; i < pts.length; i++) L += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); return L; };

// De hoogte (m) van elk punt van de wal: 0 aan de uiteinden, de volle hoogte na `ramp` meter, vloeiend (smoothstep).
export function rampartHeights(pts, height, ramp) {
  const n = pts.length, cum = [0];
  for (let i = 1; i < n; i++) cum.push(cum[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  const L = cum[n - 1], r = Math.min(ramp, L / 2);
  const sm = (t) => { const x = Math.max(0, Math.min(1, t)); return x * x * (3 - 2 * x); };
  return cum.map((c) => height * sm(r > 0 ? Math.min(c, L - c) / r : 1));
}
// Is dit pad een stuk ring? De hoek tussen het pad en de straal naar het middelpunt moet groot zijn bij alle stukken (gemiddeld).
export function isRingPath(area, pts) {
  const [cx, cy] = area.at;
  let tang = 0, tot = 0;
  for (let i = 1; i < pts.length; i++) {
    const dx = pts[i][0] - pts[i - 1][0], dy = pts[i][1] - pts[i - 1][1], len = Math.hypot(dx, dy);
    if (len < 1e-6) continue;
    const mx = (pts[i][0] + pts[i - 1][0]) / 2 - cx, my = (pts[i][1] + pts[i - 1][1]) / 2 - cy, rd = Math.hypot(mx, my);
    if (rd < 1e-6) continue;
    const cross = Math.abs(dx * my - dy * mx) / (len * rd); // sinus van de hoek met de straal: 1 = langs de ring
    tang += cross * len; tot += len;
  }
  return tot > 0 && tang / tot >= 0.82; // hoek van minstens ca. 55 graden met de straal, gemiddeld
}
// -> de nieuwe hoogtes van het pad of null. road: { cat, pts, z? }; een pad met eigen hoogte (monumentRampartProfile) blijft aan de kaart.
export function rampartSynthProfile(road) {
  if (!road || !CATS.has(road.cat) || !Array.isArray(road.pts) || road.pts.length < 2 || road.z) return null;
  const mx = road.pts.reduce((s, p) => s + p[0], 0) / road.pts.length, my = road.pts.reduce((s, p) => s + p[1], 0) / road.pts.length;
  const area = heritageAreaAt(mx, my);
  const sy = area && area.rampart && area.rampart.synth;
  if (!sy) return null;
  const rad = (p) => Math.hypot(p[0] - area.at[0], p[1] - area.at[1]);
  if (!road.pts.every((p) => rad(p) >= sy.ringMin && rad(p) <= sy.ringMax)) return null;
  if (pathLength(road.pts) < sy.minLen || !isRingPath(area, road.pts)) return null;
  return rampartHeights(road.pts, sy.height, sy.ramp);
}
