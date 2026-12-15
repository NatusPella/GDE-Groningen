// #1676 (vervolg van #1622): de taxidienst zonder dode minuten. Puur, geen DOM en geen THREE (scripts/taxiklanten_test.mjs).
//  - de volgende klant staat dichtbij: de keuze weegt de afstand van de taxi tot de ophaalplek, en nooit twee keer dezelfde klant achter elkaar;
//  - de lopende fooi: wat je klant nu zou geven, uit het comfort van dit moment (zo ziet de speler de fooi lopen in plaats van achteraf te raden);
//  - de Soepel-teller: hoeveel ritten achter elkaar zonder bult en zonder kots (een foutloze rit, taxistatus.js ritFoutloos).
// Samen spelen: elke speler rijdt zijn eigen dienst; teller en fooi zijn lokaal en gaan niet over het net.
import { COMFORT_FOUTLOOS, COMFORT_LAAG } from './taxistatus.js';

// Tot hoever een klant "dichtbij" heet, en hoeveel liever zo'n klant wordt gekozen dan een klant ver weg.
export const DICHTBIJ_M = 450;
export const DICHTBIJ_GEWICHT = 4;

// kandidaten: een lijst klanten; afstandVan(klant) is de afstand in m van de taxi tot zijn ophaalplek (null als onbekend);
// rng() is 0..1. Een onbekende afstand telt als gewoon (gewicht 1). Geeft altijd een klant uit de lijst, of null bij een lege lijst.
export function kiesKlantDichtbij(kandidaten, afstandVan, rng = Math.random, laatste = null) {
  const lijst = (kandidaten || []).filter((k) => k && k !== laatste);
  const pool = lijst.length ? lijst : (kandidaten || []).filter(Boolean);
  if (!pool.length) return null;
  const gewichten = pool.map((k) => {
    const d = typeof afstandVan === 'function' ? afstandVan(k) : null;
    return Number.isFinite(d) && d <= DICHTBIJ_M ? DICHTBIJ_GEWICHT : 1;
  });
  let r = Math.min(0.999999, Math.max(0, rng())) * gewichten.reduce((a, b) => a + b, 0);
  for (let i = 0; i < pool.length; i++) { r -= gewichten[i]; if (r < 0) return pool[i]; }
  return pool[pool.length - 1];
}

// De fooi per comfort (de enige bron: sidejob_taxi.js trekt de fooi hieruit): vanaf 80 een grote, vanaf 50 een kleine, daaronder niets.
export const FOOI_TREDEN = Object.freeze([
  Object.freeze({ vanaf: COMFORT_FOUTLOOS, min: 8, max: 16, label: 'Grote fooi' }),
  Object.freeze({ vanaf: COMFORT_LAAG, min: 2, max: 6, label: 'Kleine fooi' }),
]);
export function fooiBereik(comfort) {
  const c = Number.isFinite(comfort) ? comfort : 0;
  return FOOI_TREDEN.find((t) => c >= t.vanaf) || { vanaf: 0, min: 0, max: 0, label: 'Geen fooi' };
}
const euro = (n) => `€${Math.round(n)}`;
// De waarde van de chip "Fooi" op de strook: "€8 tot €16", of "geen" als de klant te boos is.
export function fooiWaarde(comfort) {
  const t = fooiBereik(comfort);
  return t.max > 0 ? `${euro(t.min)} tot ${euro(t.max)}` : 'geen';
}
// De regel op de strook tijdens de rit: "Grote fooi €8 tot €16" of "Geen fooi: rij rustiger".
export function fooiTekst(comfort) {
  const t = fooiBereik(comfort);
  return t.max > 0 ? `${t.label} ${euro(t.min)} tot ${euro(t.max)}` : 'Geen fooi: rij rustiger';
}

// De Soepel-teller: foutloos telt op, elke andere afgeronde rit zet hem terug op nul; een rit die niet doorging (pech) laat hem staan.
export function soepelTeller(voor, uitkomst) {
  const n = Math.max(0, Math.floor(voor) || 0);
  if (uitkomst === 'pech') return n;
  return uitkomst === 'foutloos' ? n + 1 : 0;
}
export function soepelTekst(n) {
  const k = Math.max(0, Math.floor(n) || 0);
  return k >= 2 ? `Soepel: ${k} ritten achter elkaar` : '';
}
