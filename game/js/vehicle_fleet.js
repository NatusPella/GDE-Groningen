// De vloot (#1460, 19-12): welke auto rijdt of staat waar, volgens de verdeling in vlootdata.js (docs/VLOOT-VERDELING.md): de klasse per
// wijkprofiel, de kleur (grijs, zwart, wit, blauw en rood als grootste aandelen), de leeftijd (een oudere auto is een oudere generatie
// met een ander ontwerp en meer vuil en roest, zie vehiclewear.js) en het model uit de catalogus (vehicle_catalog.js).
// Pure keuzes zonder THREE: trafficfleet.js (rijdend verkeer, met zijn eigen rng), parkedcars.js (deterministisch per vak, via een
// vast zwembad per wijkprofiel) en de tests gebruiken dit. Samen spelen: wat een auto is volgt uit het voertuig (model, kleur,
// bouwjaar, generatie) en gaat als modelcode mee in de snapshot; er is geen aparte vlootstaat.
import { MODELLEN, KLASSEN, NU_JAAR, isOud, catalogusModel } from './vehicle_catalog.js';
import { KIND_GEWICHT, HATCH_MIX, KLEUR_AANDEEL, KLEUR_TINTEN, KLEUR_NEIGING, KLEUR_PER_SOORT, LEEFTIJD, PARKEER_UIT, PARKEER_POOL } from './vlootdata.js';

// welke catalogusklasse hoort bij welke soort verkeer (de soortnaam van trafficfleet.js CAR); 'hatch' kiest via HATCH_MIX
export const SOORT_KLASSE = { hatch: null, wagon: 'stationwagen', sedan: 'sedan', suv: 'suv', elektrisch: 'elektrisch', van: 'bestel', delivery: 'bestel', taxi: 'taxi' };
export const heeftCatalogus = (kind) => Object.prototype.hasOwnProperty.call(SOORT_KLASSE, kind);

export function gewogen(rng, tabel) {
  let som = 0;
  for (const k in tabel) som += tabel[k];
  let r = rng() * som;
  for (const k in tabel) { r -= tabel[k]; if (r <= 0) return k; }
  return Object.keys(tabel)[0];
}

// een kleine deterministische rng (mulberry32) uit een getal of tekst
export function zaadRng(zaad) {
  let a = typeof zaad === 'number' ? zaad >>> 0 : [...String(zaad)].reduce((h, c) => (Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0), 2166136261);
  return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

export function kleurTabel(profiel, kind) {
  const basis = KLEUR_PER_SOORT[kind] || KLEUR_AANDEEL;
  const neig = KLEUR_NEIGING[profiel] || {};
  const t = {};
  for (const f in basis) t[f] = basis[f] * (KLEUR_PER_SOORT[kind] ? 1 : (neig[f] ?? 1));
  return t;
}
export const kleurFamilie = (hex) => { for (const f in KLEUR_TINTEN) if (KLEUR_TINTEN[f].includes(hex)) return f; return null; };
export function kiesKleur(rng, profiel, kind) {
  const f = gewogen(rng, kleurTabel(profiel, kind));
  const t = KLEUR_TINTEN[f];
  return t[Math.floor(rng() * t.length) % t.length];
}

// het bouwjaar uit de leeftijdsverdeling (gelijkmatig binnen een klasse)
export function kiesBouwjaar(rng) {
  let r = rng(), van = 0;
  for (const [tot, aandeel] of LEEFTIJD) {
    if (r <= aandeel) return NU_JAAR - (van + Math.floor(rng() * (tot - van + 1)));
    r -= aandeel; van = tot + 1;
  }
  return NU_JAAR - 10;
}
export const leeftijdVan = (bouwjaar) => NU_JAAR - bouwjaar;

const perKlasse = new Map();
export function modellenVan(klasse) {
  let l = perKlasse.get(klasse);
  if (!l) { l = MODELLEN.filter((m) => m.klasse === klasse); perKlasse.set(klasse, l); }
  return l;
}

// De klasse voor een soort verkeer in een wijkprofiel
export function kiesKlasse(rng, kind, profiel) {
  const k = SOORT_KLASSE[kind];
  return k || gewogen(rng, HATCH_MIX[profiel] || HATCH_MIX.standaard);
}

// Een catalogusmodel voor een soort verkeer: { model (catalogusModel), klasse, bouwjaar }, of null voor een soort zonder catalogus.
export function kiesVlootModel(kind, rng, profiel = 'standaard', { kleur = null } = {}) {
  if (!heeftCatalogus(kind)) return null;
  const klasse = kiesKlasse(rng, kind, profiel);
  const lijst = modellenVan(klasse);
  const m = lijst[Math.floor(rng() * lijst.length) % lijst.length];
  let bouwjaar = kiesBouwjaar(rng);
  if (m.elektrisch) bouwjaar = Math.max(bouwjaar, m.bouw[0] - 2);
  bouwjaar = Math.max(bouwjaar, 1998);
  const color = kleur || kiesKleur(rng, profiel, kind);
  const oud = isOud(m, bouwjaar);
  return { model: catalogusModel(m.id, { oud, color, bouwjaar }), klasse, bouwjaar };
}

// --- geparkeerde auto's: een vast zwembad per wijkprofiel -------------------------------------------------------------------------
// Een gebakken blok bewaart een voorbeeld per modelobject (parked3d.js), dus het aantal verschillende voorbeelden in beeld moet klein
// blijven. Het zwembad is een steekproef van PARKEER_POOL auto's met quotumverdeling (grootste rest) over soort, klasse, kleur en
// leeftijd, zodat de verdeling van de straat de data volgt met een fout van hoogstens één auto per categorie; een vak kiest er een
// op zijn hash. carModelFn(kind, rng) levert de oudere soorten (pickup, sport, roestbak, tokkie) als gedeeld model.
export function quotum(n, tabel) {
  const som = Object.values(tabel).reduce((a, b) => a + b, 0);
  const rest = Object.entries(tabel).map(([k, w]) => { const x = (w / som) * n; return { k, n: Math.floor(x), r: x - Math.floor(x) }; });
  let over = n - rest.reduce((a, e) => a + e.n, 0);
  for (const e of [...rest].sort((a, b) => b.r - a.r)) { if (over <= 0) break; e.n++; over--; }
  const uit = [];
  for (const e of rest) for (let i = 0; i < e.n; i++) uit.push(e.k);
  return uit;
}
function schud(lijst, rng) { for (let i = lijst.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [lijst[i], lijst[j]] = [lijst[j], lijst[i]]; } return lijst; }

const pools = new Map();
export function parkeerPool(profiel, carModelFn) {
  const p = KIND_GEWICHT[profiel] ? profiel : 'standaard';
  let pool = pools.get(p);
  if (pool) return pool;
  const rng = zaadRng('parkeer|' + p);
  const gew = {};
  for (const k in KIND_GEWICHT[p]) if (!PARKEER_UIT.includes(k)) gew[k] = KIND_GEWICHT[p][k];
  const kinds = schud(quotum(PARKEER_POOL, gew), rng);
  const leeftijden = schud(quotum(PARKEER_POOL, Object.fromEntries(LEEFTIJD.map(([tot, a], i) => [i, a]))), rng);
  const kleuren = schud(quotum(PARKEER_POOL, kleurTabel(p, 'auto')), rng);
  const vanKleuren = schud(quotum(PARKEER_POOL, kleurTabel(p, 'van')), rng);
  const hatchKlassen = quotum(Math.max(1, kinds.filter((k) => k === 'hatch').length), HATCH_MIX[p] || HATCH_MIX.standaard);
  const teller = {};
  let hatchN = 0;
  pool = kinds.map((kind, i) => {
    const bucket = LEEFTIJD[leeftijden[i]], van = bucket === LEEFTIJD[0] ? 0 : LEEFTIJD[leeftijden[i] - 1][0] + 1;
    const leeftijd = van + Math.floor(rng() * (bucket[0] - van + 1));
    const hex = (fam, rr) => KLEUR_TINTEN[fam][Math.floor(rr() * KLEUR_TINTEN[fam].length) % KLEUR_TINTEN[fam].length];
    const lijstBron = kind === 'van' ? vanKleuren : kleuren;
    const color = hex(lijstBron[i], rng);
    if (!heeftCatalogus(kind)) { const m = carModelFn(kind, () => 0.5); return Object.freeze({ ...m, color: m.rusty || m.tokkie ? m.color : color }); }
    const klasse = SOORT_KLASSE[kind] || hatchKlassen[hatchN++ % hatchKlassen.length];
    const lijst = modellenVan(klasse);
    const n = teller[klasse] = (teller[klasse] || 0) + 1;
    const m = lijst[(n - 1) % lijst.length];
    let bouwjaar = NU_JAAR - leeftijd;
    if (m.elektrisch) bouwjaar = Math.max(bouwjaar, m.bouw[0] - 2);
    bouwjaar = Math.max(bouwjaar, 1998);
    return catalogusModel(m.id, { oud: isOud(m, bouwjaar), color, bouwjaar });
  });
  pools.set(p, pool);
  return pool;
}
export const parkeerModel = (profiel, carModelFn, h) => { const pool = parkeerPool(profiel, carModelFn); return pool[Math.min(pool.length - 1, Math.floor(h * pool.length))]; };
