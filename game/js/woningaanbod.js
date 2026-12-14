// Alle woningen te koop of te huur (#1409, golf 9): elk gebouw met een woonfunctie krijgt een vast aanbod, gedeterministisch uit zijn id, zijn grootte en
// zijn wijk. Host en gast rekenen hetzelfde uit dezelfde rij, dus iedereen ziet hetzelfde bord zonder dat er iets over het net hoeft. Puur: geen DOM, geen
// wereld, geen klok, geen opslag, geen Math.random (scripts/woningaanbod_test.mjs).
//
// De koopprijs volgt business.js (300 per m2 woonoppervlak) maal een wijkfactor en een vaste afwijking van hoogstens 10% per woning; de huur is een vast
// deel van de koopprijs per speldag (HUUR_RATE). Woningen met een gesynthetiseerd id (housing.js) kopen via Bezit: die staan hier met viaBezit, zodat
// niemand dezelfde woning twee keer kan kopen. Wie de speler is bepaalt de aanroeper: het aanbod zelf is van niemand.
import { hashUnit, clamp, finite } from './bezithash.js';
import { isHomeId } from './housing.js';
import { STARTWONINGEN } from './startwoning.js';

export const PRIJS_PER_M2 = 300;          // gelijk aan business.js PRICE_PER_M2.home
export const HUUR_RATE = 0.0015;          // huur per speldag als deel van de koopprijs (de torenflat: 40 per dag)
export const WOON_TYPEN = new Set(['house', 'apartments', 'terrace', 'detached', 'semidetached_house', 'residential', 'bungalow', 'dormitory', 'yes']);
export const FLAT_TYPEN = new Set(['apartments', 'dormitory']);
export const TYPE_NAAM = { house: 'Woning', apartments: 'Appartement', terrace: 'Rijtjeswoning', detached: 'Vrijstaande woning', semidetached_house: 'Twee-onder-een-kap', residential: 'Woning', bungalow: 'Bungalow', dormitory: 'Studentenkamer', yes: 'Woning' };

// Wijkfactor op de prijs: de binnenstad en de oude villawijken duur, de naoorlogse buitenwijken goedkoper; een onbekende wijk of dorp telt als 1.
export const WIJK_FACTOR = {
  binnenstad: 1.4, helpman: 1.3, hortusbuurt: 1.25, oranjebuurt: 1.25, ebbingekwartier: 1.2, 'corpus den hoorn': 1.15, haren: 1.15, zuid: 1.1,
  paddepoel: 0.95, selwerd: 0.9, vinkhuizen: 0.9, hoogkerk: 1.0, lewenborg: 0.85, beijum: 0.85, 'de held': 0.85, kardinge: 0.85,
};
export const wijkFactor = (wijk) => (typeof wijk === 'string' && WIJK_FACTOR[wijk.trim().toLowerCase()]) || 1;

export const isWoning = (type) => WOON_TYPEN.has(type);
const rond = (n, stap) => Math.round(n / stap) * stap;

// #1705: het woonoppervlak volgt de OSM-voetafdruk (m2 van de rij) en het gebouwtype. Een grote of samengevoegde voetafdruk (een rij, een blok)
// is meer dan een woning: ze wordt verdeeld over round(voetafdruk / EENHEID_M2) woningen, en elk type heeft een eigen bovengrens, zodat niet
// bijna alles tegen het plafond van 260 m2 en 8 kamers aan zit. Voor een kleine voetafdruk (tot ruim 1,5 maal EENHEID_M2) verandert niets.
export const EENHEID_M2 = 150;
export const TYPE_MAX_M2 = { terrace: 150, semidetached_house: 190, house: 220, residential: 220, yes: 220, detached: 260, bungalow: 200 };
export const MAX_ETAGES = 2;
export function woonOppervlak(row) {
  const voet = Math.max(0, finite(row.m2, 0));
  const woningen = Math.max(1, Math.round(voet / EENHEID_M2));
  const etages = clamp(Math.round(finite(row.h, 3) / 3), 1, MAX_ETAGES);
  return Math.round(clamp((voet / woningen) * etages, 45, TYPE_MAX_M2[row.type] || 220));
}

// Het aanbod van één rij ({ osm, x, y, m2, type, h }) of null als het geen woning is. wijk: de naam van de wijk of het dorp (de aanroeper vraagt districtAt).
export function aanbodVoor(row, wijk = '') {
  if (!row || !Number.isSafeInteger(row.osm) || !isWoning(row.type)) return null;
  const flat = FLAT_TYPEN.has(row.type);
  const m2 = flat ? Math.round(45 + 50 * hashUnit('aanbod-flat-m2', row.osm)) : woonOppervlak(row);
  const prijs = Math.max(2000, rond(m2 * PRIJS_PER_M2 * wijkFactor(wijk) * (0.9 + 0.2 * hashUnit('aanbod-prijs', row.osm)), 50));
  // Flats en kamers worden vooral verhuurd, huizen vooral verkocht; de uitkomst staat per id vast.
  const modus = hashUnit('aanbod-modus', row.osm) < (flat ? 0.7 : 0.35) ? 'huur' : 'koop';
  const schoonWijk = String(wijk || '').trim();
  return {
    id: row.osm, modus, type: row.type, naam: `${TYPE_NAAM[row.type] || 'Woning'}${schoonWijk ? ` in ${schoonWijk}` : ''}`, wijk: schoonWijk,
    m2, kamers: clamp(Math.round(m2 / 35), 1, 8), prijs, huurPerDag: rond(prijs * HUUR_RATE, 1), x: finite(row.x), y: finite(row.y),
    viaBezit: isHomeId(row.osm),
  };
}

// Het bord rond een punt: alle woningen uit rows binnen straal meter, dichtstbij eerst, hoogstens max. wijkVan(x, y) geeft de wijknaam.
export function bordRond(rows, x, y, { straal = 800, max = 12, wijkVan = () => '', modus = null } = {}) {
  const uit = [];
  for (const r of Array.isArray(rows) ? rows : []) {
    if (!r || !Number.isFinite(r.x) || !Number.isFinite(r.y)) continue;
    const d = Math.hypot(r.x - x, r.y - y);
    if (d > straal) continue;
    const o = aanbodVoor(r, wijkVan(r.x, r.y));
    if (o && (!modus || o.modus === modus)) uit.push({ ...o, dist: Math.round(d) });
  }
  return uit.sort((a, b) => a.dist - b.dist || a.id - b.id).slice(0, Math.max(0, max));
}

// De vier appartementen van de keuzekaart als huuraanbod: dezelfde huur als op de kaart, zodat bord en kaart elkaar niet tegenspreken.
export const startAanbod = () => STARTWONINGEN.map((w) => ({ id: `start:${w.id}`, modus: 'huur', type: 'apartments', naam: w.naam, wijk: w.buurt, m2: 55 + w.kamers * 10, kamers: w.kamers,
  prijs: Math.round(w.huurPerDag / HUUR_RATE / 50) * 50, huurPerDag: w.huurPerDag, x: 0, y: 0, viaBezit: false, start: true }));
