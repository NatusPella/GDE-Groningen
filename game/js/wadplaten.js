// De droogvallende platen van het Wad (#1460): deterministische zandplaten op de zeevlakken, op een afstand van de kust die bij het
// wad past. Elke plaat heeft een hoogte t.o.v. NAP; bij laag water steekt hij boven de zee uit (tidewater.js laat de zee zakken),
// bij hoog water ligt hij onder water. Puur: de aanroeper geeft de zee-afstand (clearance), de vaargeul (blocked) en de polygoon.
// Geen echte platenkaart in de repo (Overpass was onbereikbaar tijdens het bouwen): de plekken zijn gegenereerd, de afstandsregels
// en hoogten volgen de echte wadprofielen (hoog bij de kust, dieper naar buiten); zie docs/ECHTE-DATA-OMGEVING.md.
// Samen spelen: alles uit een vaste hasj van de plek, dus elke speler ziet dezelfde platen.
import { pointInPolygon } from './polygon.js';

const PLAAT_CEL_M = 160;       // raster waarin hoogstens één plaat ligt
export const PLAAT_MAX_AFSTAND = 2600; // m van de kust: verder naar buiten geen platen (open zee)
export const PLAAT_GEUL_MARGE = 450;  // m vrij van een vaargeul (de zee-strips van het vaarnet)
export const PLAAT_MAX_PER_VLAK = 70;

function hash2(a, b, seed = 0) {
  let h = Math.imul(a | 0, 0x27d4eb2d) ^ Math.imul(b | 0, 0x165667b1) ^ Math.imul(seed | 0, 0x9e3779b1);
  h = Math.imul(h ^ (h >>> 15), 0x85ebca6b); h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35); h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}

// hoogte van een plaat t.o.v. NAP bij een afstand tot de kust: ondiep aan de kust, dieper naar buiten (m)
export function plaatHoogteNap(afstand, ruis) {
  const f = Math.min(1, Math.max(0, afstand / PLAAT_MAX_AFSTAND));
  return 0.45 - 1.35 * Math.pow(f, 0.7) + (ruis - 0.5) * 0.5;
}
// kans op een plaat in een cel: veel bij de kust, minder verder af, geen in de open zee
export function plaatKans(afstand) {
  if (!(afstand > 60) || afstand > PLAAT_MAX_AFSTAND) return 0;
  const f = afstand / PLAAT_MAX_AFSTAND;
  return 0.5 * (1 - f * 0.7);
}

// De platen in een zeevlak, cel voor cel (een generator: de 3D-laag haalt er per frame een paar uit, de afstandsvraag is niet gratis).
// poly = { pts: [[x, y], ...] }; clearance(x, y) = afstand tot de kust (m) of null op land; geul(x, y) = true binnen
// PLAAT_GEUL_MARGE van een vaargeul. Levert platen { x, y, r, h } (h = hoogte t.o.v. NAP); een cel zonder plaat levert null.
export function* wadplatenIter(poly, clearance, geul = () => false, seed = 7) {
  const P = poly && poly.pts;
  if (!P || P.length < 3) return;
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const p of P) { if (p[0] < x0) x0 = p[0]; if (p[0] > x1) x1 = p[0]; if (p[1] < y0) y0 = p[1]; if (p[1] > y1) y1 = p[1]; }
  const ci0 = Math.floor(x0 / PLAAT_CEL_M), ci1 = Math.floor(x1 / PLAAT_CEL_M), cj0 = Math.floor(y0 / PLAAT_CEL_M), cj1 = Math.floor(y1 / PLAAT_CEL_M);
  let n = 0;
  for (let i = ci0; i <= ci1; i++) {
    for (let j = cj0; j <= cj1; j++) {
      const x = (i + 0.2 + 0.6 * hash2(i, j, seed + 1)) * PLAAT_CEL_M, y = (j + 0.2 + 0.6 * hash2(i, j, seed + 2)) * PLAAT_CEL_M;
      // eerst de goedkope tests: een cel buiten het vlak of zonder kans vraagt de kustafstand niet
      if (x < x0 || x > x1 || y < y0 || y > y1 || hash2(i, j, seed + 3) >= 0.5 || !pointInPolygon(x, y, P)) { yield null; continue; }
      const d = clearance(x, y);
      const r = 30 + 55 * hash2(i, j, seed + 4);
      if (d == null || hash2(i, j, seed + 3) >= plaatKans(d) || d < r * 0.8 || geul(x, y)) { yield null; continue; }
      if (++n > PLAAT_MAX_PER_VLAK) return;
      yield { x, y, r, h: plaatHoogteNap(d, hash2(i, j, seed + 5)) };
    }
  }
}
export function wadplatenVoor(poly, clearance, geul, seed) {
  const out = [];
  for (const p of wadplatenIter(poly, clearance, geul, seed)) if (p) out.push(p);
  return out;
}

// Zit een boot met diepgang `diepgang` (m) vast op een plaat bij waterstand `zeeNap` (m NAP)? Een plaat telt als er geen diepgang + 0,2 m
// water boven staat. De vaargeulen hebben geen platen (geul), dus een geulvaarder zit nooit vast.
export function platenGrond(platen, x, y, zeeNap, diepgang = 0.6) {
  for (const p of platen) {
    if ((x - p.x) ** 2 + (y - p.y) ** 2 > p.r * p.r) continue;
    if (zeeNap - p.h < diepgang + 0.2) return p;
  }
  return null;
}
