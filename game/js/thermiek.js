// Thermiekbellen (#1693): opstijgende warme lucht boven de velden op een zomermiddag, als vaste functie van tijd en plek.
// Pure regels zonder DOM en zonder THREE (scripts/thermiek_test.mjs). Er is geen toeval per speler: de bellen volgen uit de cel, de speldag en het uur,
// dus elke speler in een sessie vindt ze op dezelfde plek op hetzelfde moment (Samen spelen: niets over het net, niets van de host; het decor is lokaal).
// Een luchtvaartuig dat de bellen wil gebruiken (een zweefvliegtuig, een deltavlieger) vraagt thermiekLift(); de Kist en de heli doen er niet aan mee.
import { makeRng } from './minigamekit.js';

export const CEL_M = 1600;            // m: elke cel van het raster heeft hooguit één bel
export const BEL_STRAAL = [90, 170];  // m: de kern van de bel (de lift valt zacht naar buiten toe af tot twee keer deze straal)
export const BEL_HOOGTE = 1400;       // m boven de grond: daarboven is de bel op en is er geen lift meer
export const MAX_LIFT = 3.2;          // m/s in het hart van een bel op het heetst van de dag
const kl = (x, lo, hi) => (x < lo ? lo : x > hi ? hi : x);

// Hoe sterk de zon de grond verwarmt op dit uur (0..1): niets 's nachts, vanaf tien uur komen de bellen op gang, de piek is rond drie uur 's middags.
export function thermiekSterkte(uur) {
  if (!Number.isFinite(uur)) return 0;
  const u = ((uur % 24) + 24) % 24;
  if (u <= 9.5 || u >= 19.5) return 0;
  return Math.max(0, Math.sin(Math.PI * (u - 9.5) / 10));      // 9,5 -> 0, 14,5 -> 1, 19,5 -> 0
}

// De bel van een cel (of null): ligt vast voor deze speldag. Niet elke cel heeft er een: ongeveer twee op de drie.
export function belVanCel(cx, cy, dag = 0) {
  const r = makeRng((Math.imul(cx | 0, 73856093) ^ Math.imul(cy | 0, 19349663) ^ Math.imul(dag | 0, 83492791)) >>> 0 || 7);
  r(); r();
  if (r() > 0.66) return null;
  return { x: (cx + 0.15 + 0.7 * r()) * CEL_M, y: (cy + 0.15 + 0.7 * r()) * CEL_M, straal: BEL_STRAAL[0] + r() * (BEL_STRAAL[1] - BEL_STRAAL[0]), kracht: 0.55 + 0.45 * r() };
}

// De bellen binnen `r` meter van een plek, zonder dat de oproeper het raster hoeft te kennen. Gesorteerd van dichtbij naar ver.
export function bellenNabij(x, y, r = 3000, dag = 0) {
  const uit = [];
  const c0x = Math.floor((x - r) / CEL_M), c1x = Math.floor((x + r) / CEL_M), c0y = Math.floor((y - r) / CEL_M), c1y = Math.floor((y + r) / CEL_M);
  for (let cx = c0x; cx <= c1x; cx++) for (let cy = c0y; cy <= c1y; cy++) {
    const b = belVanCel(cx, cy, dag);
    if (!b) continue;
    const d = Math.hypot(b.x - x, b.y - y);
    if (d <= r) uit.push({ ...b, d });
  }
  return uit.sort((a, b) => a.d - b.d);
}

// De lift (m/s, omhoog) op een plek, hoogte en uur. In het hart van een bel op het heetst van de dag MAX_LIFT; buiten de bel zakt de lucht een klein beetje (de rand van een bel).
// hoogte: meters boven de grond. Boven BEL_HOOGTE of 's nachts is er niets; vlak boven de grond is de bel nog klein (de lift bouwt op tot 150 m).
export function thermiekLift(x, y, hoogte, uur, dag = 0) {
  const sterkte = thermiekSterkte(uur);
  if (sterkte <= 0 || !Number.isFinite(hoogte) || hoogte >= BEL_HOOGTE || hoogte < 0) return 0;
  const op = kl(hoogte / 150, 0, 1) * (1 - kl((hoogte - 0.7 * BEL_HOOGTE) / (0.3 * BEL_HOOGTE), 0, 1));   // opbouw boven de grond en uitdoven onder de top
  let lift = 0;
  for (const b of bellenNabij(x, y, 2 * BEL_STRAAL[1], dag)) {
    const f = b.d / b.straal;
    if (f < 1) lift += MAX_LIFT * b.kracht * (1 - f * f * 0.55);        // de kern: lift, het zwaarst in het midden
    else if (f < 2) lift -= 0.35 * b.kracht * Math.sin(Math.PI * (f - 1));   // de rand: zachte daling rondom de bel
  }
  return lift * sterkte * op;
}

// Wijzer voor het scherm: de dichtstbijzijnde bel met een naam voor de richting ten opzichte van de neus (rad, 0 = recht vooruit, positief = rechts) en de afstand in meters.
// null als er niets in de buurt is of de thermiek nog niet op gang is.
export function thermiekWijzer(x, y, koers, uur, dag = 0, r = 3000) {
  if (thermiekSterkte(uur) < 0.25) return null;
  const b = bellenNabij(x, y, r, dag)[0];
  if (!b) return null;
  let h = Math.atan2(b.y - y, b.x - x) - koers; h = Math.atan2(Math.sin(h), Math.cos(h));
  const kant = Math.abs(h) < 0.3 ? 'recht voor je' : Math.abs(h) > 2.4 ? 'achter je' : h > 0 ? 'rechts' : 'links';
  return { afstand: Math.round(b.d / 10) * 10, hoek: h, kant, tekst: `Thermiek ${Math.round(b.d / 10) * 10} m ${kant}` };
}
