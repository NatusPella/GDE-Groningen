// #1685 (vervolg van #1626): de telefoon als dienst. Puur, geen DOM en geen wereld (scripts/phonediensten_test.mjs).
//  - brengPlan: auto, motor, boot en heli laten brengen, met een plek per soort (de deur, de steiger, het platform) en een prijs naar afstand;
//  - taxiKomtPlan: een taxi laten komen: prijs en wachttijd naar afstand, niet midden in een missie of achtervolging.
// De prijs van de auto volgt afleverprijs.js; boot en heli zijn duurder (een sleper, een piloot). Wie niet genoeg heeft, krijgt een reden in woorden.
// Samen spelen: de telefoon werkt voor een gast in zijn eigen spel en betaalt van zijn eigen geld; het voertuig staat bij hem (coopbezit.js, zoals bij het safehuis).
import { afleverPrijs } from './afleverprijs.js';

export const SOORT_FACTOR = Object.freeze({ boat: 1.5, heli: 2.5 });
const PLEK = Object.freeze({ boat: 'de dichtstbijzijnde steiger', heli: 'het dichtstbijzijnde helikopterplatform' });
// Hoe ver een steiger of platform hoogstens mag zijn om iets te laten brengen (m); daarna is er geen plek.
export const PLEK_MAX_M = Object.freeze({ boat: 600, heli: 900 });

// o: { kind: 'car' | 'bike' | 'boat' | 'heli' ..., lost (afgeschreven), eigenRisico (euro), afstand (m van het voertuig tot jou) };
// ctx: { geld, afstandPlek (m tot de steiger of het platform voor boot en heli; null = onbekend), bezig (missie of achtervolging) }.
// Teruggave: { mag, prijs, plek, reden, tekst }.
export function brengPlan(o, { geld = 0, afstandPlek = null, bezig = false } = {}) {
  if (!o) return { mag: false, prijs: 0, plek: '', reden: 'Dat voertuig is er niet', tekst: '' };
  const soort = SOORT_FACTOR[o.kind] ? o.kind : 'weg';
  const plek = soort === 'weg' ? 'je deur' : PLEK[soort];
  let prijs = Math.round(afleverPrijs(o.afstand) * (SOORT_FACTOR[soort] || 1)) + (o.lost ? Math.max(0, Math.round(o.eigenRisico) || 0) : 0);
  let reden = '';
  if (bezig) reden = 'Niet nu: maak eerst af waar je mee bezig bent';
  else if (soort !== 'weg' && !(Number.isFinite(afstandPlek) && afstandPlek <= PLEK_MAX_M[soort])) reden = soort === 'boat' ? 'Er ligt geen steiger in de buurt' : 'Er is geen helikopterplatform in de buurt';
  else if (!(geld >= prijs)) reden = 'Te weinig geld';
  return { mag: !reden, prijs, plek, reden, tekst: reden ? '' : `Wordt bij ${plek} gezet voor €${prijs}` };
}

// Een taxi laten komen: eerst de rit naar jou (wachttijd), dan jouw rit. afstand: van de dichtstbijzijnde taxi (m); de taxi rijdt gemiddeld 11 m/s.
export const TAXI_KOMT = Object.freeze({ basis: 6, perKm: 2, snelheid: 11, minWacht: 8, maxWacht: 90 });
export function taxiKomtPlan({ afstand = 0, geld = 0, bezig = false } = {}) {
  const d = Math.max(0, Number.isFinite(afstand) ? afstand : 0);
  const prijs = Math.round(TAXI_KOMT.basis + (d / 1000) * TAXI_KOMT.perKm);
  const wacht = Math.round(Math.max(TAXI_KOMT.minWacht, Math.min(TAXI_KOMT.maxWacht, d / TAXI_KOMT.snelheid)));
  const reden = bezig ? 'Niet nu: maak eerst af waar je mee bezig bent' : geld >= prijs ? '' : 'Te weinig geld';
  return { mag: !reden, prijs, wacht, reden, tekst: reden ? '' : `Een taxi komt over ${wacht} seconden, €${prijs} voorrijkosten` };
}
