// Inbreken (#1401, golf13): de buren herkennen je. Belt een bewoner de politie, dan hebben de buren van die buurt je gezien of gehoord. Eén keer is
// pech; wie in dezelfde buurt vaker ontdekt wordt, krijgt een steeds diepere deuk in zijn naam (en dus een kleinere winkelkorting en meer wantrouwen: dat
// loopt via de ene reputatiescore, reputation.js). Pure regels, getest in scripts/inbraakburen_test.mjs; de glue staat in inbraak.js.
//
// Samen spelen: de buurtherinnering is per speler en blijft in het eigen spel (world.inbraakBuren, niet over het net; wel in je eigen save): wat jij
// in een straat deed weten alleen jouw buren, niet die van een medespeler. Elke speler kan het overkomen; er is geen hostrecht. De deuk gaat
// naar de eigen reputatie van wie ontdekt werd (reputationlive.js changeReputation), de sterren blijven het gezocht-niveau van die speler.
import { typeVan } from './inbraakgesprek.js';

export const BUURT_CEL = 120;          // m: zo groot is een buurt (een raster op de ingang van de woning)
export const BUREN_GEHEUGEN_S = 2400;  // s speltijd dat de buren het zich herinneren (een speldag of wat)
export const BUREN_MAX = 24;           // buurten die we onthouden
const DEUK_PER_KEER = -1;       // de eerste ontdekking: een kleine deuk
export const DEUK_MAX = -4;            // nooit zwaarder dan dit per ontdekking (reputation.js STEP_MAX is 5)
const TYPE_EXTRA = { gewoon: 0, schuchter: 0, buurtapp: -1 }; // de buurtapp verspreidt het nieuws

export const buurtSleutel = (x, y) => `${Math.floor((Number(x) || 0) / BUURT_CEL)},${Math.floor((Number(y) || 0) / BUURT_CEL)}`;

export const BUREN_TEKST = {
  eerste: 'De buren hebben iets gezien. Ze fluisteren achter de gordijnen.',
  herhaling: (n) => `De buren herkennen je al: dit is de ${n}e keer in deze buurt. Je naam heeft er een deuk bij.`,
  buurtapp: 'Het staat al in de buurtapp, met een foto van je jas.',
};

export const burenStand = (world) => (world.inbraakBuren instanceof Map ? world.inbraakBuren : (world.inbraakBuren = new Map()));
export function wisBuren(world) { if (world.inbraakBuren instanceof Map) world.inbraakBuren.clear(); }

// Het geheugen in de save: per buurt [sleutel, aantal, ouderdom in seconden, woningzaden]. Vergeten buurten vallen weg.
export function burenSave(world) {
  const nu = Number(world.time) || 0, uit = [];
  for (const [key, b] of burenStand(world)) if (nu - b.t <= BUREN_GEHEUGEN_S) uit.push([key, b.n, Math.max(0, Math.round(nu - b.t)), [...b.woningen].slice(-BUREN_MAX)]);
  return uit.slice(-BUREN_MAX);
}
export function burenLaad(world, data) {
  const m = burenStand(world), nu = Number(world.time) || 0;
  m.clear();
  if (!Array.isArray(data)) return;
  for (const r of data.slice(-BUREN_MAX)) {
    if (!Array.isArray(r) || typeof r[0] !== 'string' || !(r[1] > 0) || !(r[2] >= 0) || r[2] > BUREN_GEHEUGEN_S || !Array.isArray(r[3])) continue;
    m.set(r[0], { n: Math.floor(r[1]), t: nu - r[2], woningen: new Set(r[3].slice(0, BUREN_MAX).map((s) => Number(s) >>> 0)) });
  }
}

// Een ontdekte inbraak (de bewoner belde) in deze buurt. Geeft { n, rep, tekst }: de hoeveelste keer in de geheugenduur, de deuk in je naam (negatief)
// en de regel voor in beeld. Een woning die al is onthouden telt niet nog eens (dezelfde bewoner belt niet twee keer in één klus).
export function noteOntdekt(world, x, y, seed, nu = 0) {
  const m = burenStand(world), key = buurtSleutel(x, y), s = seed >>> 0;
  let b = m.get(key);
  if (!b || nu - b.t > BUREN_GEHEUGEN_S) b = { n: 0, t: nu, woningen: new Set() };
  if (b.woningen.has(s)) { m.set(key, b); return { n: b.n, rep: 0, tekst: null }; }
  b.woningen.add(s); b.n++; b.t = nu;
  m.delete(key); m.set(key, b); // vers achteraan: de oudste buurt valt als eerste weg
  while (m.size > BUREN_MAX) m.delete(m.keys().next().value);
  const type = typeVan(s);
  const rep = Math.max(DEUK_MAX, DEUK_PER_KEER * b.n + (TYPE_EXTRA[type] || 0));
  const tekst = b.n <= 1 ? BUREN_TEKST.eerste : type === 'buurtapp' ? BUREN_TEKST.buurtapp : BUREN_TEKST.herhaling(b.n);
  return { n: b.n, rep, tekst };
}
