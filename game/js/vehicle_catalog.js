// De voertuigcatalogus (#1460, 19-12): per echte voertuigklasse een eigen verzonnen model met een eigen merk- en modelnaam, in de
// GTA-aanpak: de silhouetverhoudingen van de klasse (wielbasis, overhang, daklijn, hoogte), nooit het design, de grille of het embleem
// van een echt model. Alle namen zijn verzonnen, naar Groninger streekwoorden en met een Nederlandse knipoog; scripts/vehicle_catalog_test.mjs
// houdt een lijst bekende automerken en -modellen buiten de speltekst.
// De carrosserie komt uit het CC0-autopakket van Quaternius (game/js/models/qcars.js, docs/MODEL-LICENTIES.md): elk model is een eigen
// getekende maat op een van die rompen (zelfde bouwwijze als de hybride auto's van 23-11: onze deuren, wielen, interieur en schade).
// Pure data en keuzes, Node-safe, zonder THREE (models3d_vehicles.js, propregister.js, trafficfleet.js, parkedcars.js, de codec en de
// tests importeren dit).
//
// Samen spelen: het model volgt uit het voertuig-id en de wijk (deterministisch) en gaat als modelcode (1 byte, met versieveld, zie
// modelCode/modelUitCode) mee in het uiterlijkrecord van de snapshot; elke speler ziet dezelfde auto. Een ouder spel negeert het veld.

export const KATALOOG_VERSIE = 1;
// De vrachtwagenvormen (vehicle_truck_variants.js): de vuilniswagen, de brandweer-tankwagen en de containerwagen (achteraan toevoegen: de index gaat over het net); de vorm gaat in het extra-veld van het uiterlijkrecord
export const TRUCK_VORMEN = ['vuilnis', 'brandweer', 'container', 'oplegger', 'verhuis', 'tankoplegger', 'dieploplegger', 'koeloplegger', 'zeiloplegger', 'trekker'];

// kind: de naam waaronder de rest van het spel het model kent (CAR in trafficfleet.js, model.name); de klasse is de echte klasse.
export const KLASSEN = {
  stad: { nl: 'Stadsauto', kind: 'hatch' },
  compact: { nl: 'Compacte hatchback', kind: 'hatch' },
  midden: { nl: 'Middenklasse hatchback', kind: 'hatch' },
  stationwagen: { nl: 'Stationwagen', kind: 'wagon' },
  sedan: { nl: 'Sedan', kind: 'sedan' },
  suv: { nl: 'SUV en crossover', kind: 'suv' },
  elektrisch: { nl: 'Elektrische auto', kind: 'hatch' },
  bestel: { nl: 'Bestelbus', kind: 'van' },
  taxi: { nl: 'Taxi', kind: 'taxi' },
  politie: { nl: 'Politieauto', kind: 'police' },
};

// bouw: [eerste jaar, laatste jaar] van de nieuwste generatie; een auto die ouder is dan `bouw[0]` is de oudere generatie (eigen
// ontwerp: korter, kantiger, een tikje hoger, ronde lampen, geen ledstrip). trek: de onderdelen die dit model herkenbaar maken
// (vehicle_traits.js): lamp 'rond' | 'blok' | 'smal', reling (dakreling), uitlaat 0 | 1 | 2, velg 'vijf' | 'zes' | 'dicht' | 'dik',
// spiegel 'lak' | 'zwart', strip (ledstrip achter), lip (lage bumperlip).
// schaal: de getekende maat in meter (lengte, breedte, hoogte van de romp; oh < 1: kortere overhangen, een langere wielbasis), basis: de romp uit qcars.js (QALIAS in models3d_vehicles.js).
export const MODELLEN = [
  // --- stadsauto's (A-segment: kort, hoog, kleine wielen) ---
  { id: 'mussie', merk: 'Kardinge', naam: 'Mussie', klasse: 'stad', basis: 'hatch', schaal: { len: 3.68, wid: 1.66, hoog: 1.5, oh: 0.84 }, bouw: [2012, 2026], trek: { lamp: 'rond', uitlaat: 1, velg: 'dicht', spiegel: 'lak' } },
  { id: 'pinkje', merk: 'Fivel', naam: 'Pinkje', klasse: 'stad', basis: 'hatch', schaal: { len: 3.76, wid: 1.68, hoog: 1.48, oh: 0.84 }, bouw: [2014, 2026], trek: { lamp: 'smal', uitlaat: 0, velg: 'zes', spiegel: 'zwart', strip: true } },
  { id: 'knuffel', merk: 'Hogeland', naam: 'Knuffel', klasse: 'stad', basis: 'hatch', schaal: { len: 3.84, wid: 1.7, hoog: 1.52, oh: 0.84 }, bouw: [2010, 2026], trek: { lamp: 'blok', uitlaat: 1, velg: 'vijf', spiegel: 'lak' } },
  // --- compacte hatchbacks (B-segment) ---
  { id: 'kuier', merk: 'Gorecht', naam: 'Kuier', klasse: 'compact', basis: 'hatch', schaal: { len: 4.02, wid: 1.74, hoog: 1.46 }, bouw: [2013, 2026], trek: { lamp: 'smal', uitlaat: 1, velg: 'vijf', spiegel: 'lak' } },
  { id: 'wandelaar', merk: 'Humsterland', naam: 'Wandelaar', klasse: 'compact', basis: 'hatch', schaal: { len: 4.10, wid: 1.75, hoog: 1.45 }, bouw: [2015, 2026], trek: { lamp: 'blok', uitlaat: 0, velg: 'zes', spiegel: 'zwart', strip: true } },
  { id: 'spurt', merk: 'Vierverlaten', naam: 'Spurt', klasse: 'compact', basis: 'hatch', schaal: { len: 4.06, wid: 1.76, hoog: 1.43 }, bouw: [2011, 2026], trek: { lamp: 'rond', uitlaat: 2, velg: 'vijf', spiegel: 'lak', lip: true } },
  // --- middenklasse hatchbacks (C-segment) ---
  { id: 'dagdromer', merk: 'Reitdiep', naam: 'Dagdromer', klasse: 'midden', basis: 'hatch', schaal: { len: 4.34, wid: 1.8, hoog: 1.44 }, bouw: [2012, 2026], trek: { lamp: 'smal', uitlaat: 1, velg: 'zes', spiegel: 'lak', strip: true } },
  { id: 'zuinigaard', merk: 'Oldambt', naam: 'Zuinigaard', klasse: 'midden', basis: 'hatch', schaal: { len: 4.42, wid: 1.82, hoog: 1.46 }, bouw: [2016, 2026], trek: { lamp: 'blok', uitlaat: 0, velg: 'dicht', spiegel: 'zwart' } },
  { id: 'dorpsgek', merk: 'Eemshaven', naam: 'Dorpsgek', klasse: 'midden', basis: 'hatch', schaal: { len: 4.28, wid: 1.79, hoog: 1.45 }, bouw: [2009, 2026], trek: { lamp: 'rond', uitlaat: 1, velg: 'vijf', spiegel: 'lak' } },
  // --- stationwagens ---
  { id: 'dijkwacht', merk: 'Ommelander', naam: 'Dijkwacht', klasse: 'stationwagen', basis: 'wagon', schaal: { len: 4.62, wid: 1.82, hoog: 1.5 }, bouw: [2013, 2026], trek: { lamp: 'smal', reling: true, uitlaat: 2, velg: 'zes', spiegel: 'lak' } },
  { id: 'weekendje', merk: 'Eemsmond', naam: 'Weekendje', klasse: 'stationwagen', basis: 'wagon', schaal: { len: 4.52, wid: 1.8, hoog: 1.48 }, bouw: [2010, 2026], trek: { lamp: 'blok', reling: true, uitlaat: 1, velg: 'vijf', spiegel: 'zwart' } },
  // --- sedans ---
  { id: 'voorzitter', merk: 'Wierde', naam: 'Voorzitter', klasse: 'sedan', basis: 'sedan', schaal: { len: 4.58, wid: 1.82, hoog: 1.44 }, bouw: [2011, 2026], trek: { lamp: 'smal', uitlaat: 2, velg: 'zes', spiegel: 'lak', strip: true } },
  { id: 'raadsheer', merk: 'Humsterland', naam: 'Raadsheer', klasse: 'sedan', basis: 'sedan', schaal: { len: 4.72, wid: 1.84, hoog: 1.46 }, bouw: [2014, 2026], trek: { lamp: 'blok', uitlaat: 1, velg: 'dik', spiegel: 'zwart', lip: true } },
  // --- SUV's en crossovers ---
  { id: 'terpje', merk: 'Kardinge', naam: 'Terpje', klasse: 'suv', basis: 'suv', schaal: { len: 4.3, wid: 1.82, hoog: 1.62 }, bouw: [2015, 2026], trek: { lamp: 'smal', reling: true, uitlaat: 1, velg: 'zes', spiegel: 'zwart', lip: true } },
  { id: 'dijkgraaf', merk: 'Fivel', naam: 'Dijkgraaf', klasse: 'suv', basis: 'suv', schaal: { len: 4.46, wid: 1.85, hoog: 1.66 }, bouw: [2013, 2026], trek: { lamp: 'blok', reling: true, uitlaat: 2, velg: 'dik', spiegel: 'lak' } },
  { id: 'warfheer', merk: 'Hogeland', naam: 'Warfheer', klasse: 'suv', basis: 'suv', schaal: { len: 4.62, wid: 1.9, hoog: 1.72 }, bouw: [2017, 2026], trek: { lamp: 'smal', reling: true, uitlaat: 2, velg: 'dik', spiegel: 'zwart', strip: true } },
  // --- elektrische auto's (een eigen neus zonder grille en een ledstrip) ---
  { id: 'stroompje', merk: 'Gorecht', naam: 'Stroompje', klasse: 'elektrisch', basis: 'hatch', schaal: { len: 4.15, wid: 1.78, hoog: 1.5 }, bouw: [2019, 2026], elektrisch: true, trek: { lamp: 'smal', uitlaat: 0, velg: 'dicht', spiegel: 'zwart', strip: true } },
  { id: 'wattage', merk: 'Hogeland', naam: 'Wattage', klasse: 'elektrisch', basis: 'hatch', schaal: { len: 4.45, wid: 1.85, hoog: 1.56 }, bouw: [2020, 2026], elektrisch: true, trek: { lamp: 'smal', uitlaat: 0, velg: 'dicht', spiegel: 'zwart', strip: true } },
  // --- bestelbussen (de bestelbus-bouwer van het spel; maat verschilt) ---
  { id: 'kruier', merk: 'Hogeland', naam: 'Kruier', klasse: 'bestel', basis: null, schaal: { len: 4.5, wid: 1.86, hoog: 2.0 }, bouw: [2012, 2026], trek: { lamp: 'blok', uitlaat: 0, velg: 'dicht' } },
  { id: 'sjouwer', merk: 'Gorecht', naam: 'Sjouwer', klasse: 'bestel', basis: null, schaal: { len: 5.0, wid: 2.0, hoog: 2.08 }, bouw: [2010, 2026], trek: { lamp: 'smal', uitlaat: 0, velg: 'dicht' } },
  { id: 'laadbaas', merk: 'Fivel', naam: 'Laadbaas', klasse: 'bestel', basis: null, schaal: { len: 5.8, wid: 2.05, hoog: 2.08 }, bouw: [2014, 2026], trek: { lamp: 'blok', uitlaat: 0, velg: 'dicht' } },
  // --- taxi's (daklicht van de taxi-romp) ---
  { id: 'stadsritje', merk: 'Vierverlaten', naam: 'Stadsritje', klasse: 'taxi', basis: 'taxi', schaal: { len: 4.55, wid: 1.82, hoog: 1.45 }, bouw: [2014, 2026], trek: { lamp: 'smal', uitlaat: 0, velg: 'dicht', spiegel: 'zwart' } },
  { id: 'nachtbraker', merk: 'Reitdiep', naam: 'Nachtbraker', klasse: 'taxi', basis: 'taxi', schaal: { len: 4.7, wid: 1.84, hoog: 1.47 }, bouw: [2012, 2026], trek: { lamp: 'blok', uitlaat: 1, velg: 'zes', spiegel: 'lak' } },
  // --- politie: stationwagen- en SUV-klasse met het blauw-wit-geel van het Nederlandse korps (patroon, geen logo) ---
  { id: 'achtervolger', merk: 'Politie', naam: 'Stationwagen Achtervolger', klasse: 'politie', basis: 'police', schaal: { len: 4.7, wid: 1.84, hoog: 1.52 }, bouw: [2015, 2026], trek: { lamp: 'smal', uitlaat: 0, velg: 'zes', spiegel: 'zwart' } },
  { id: 'surveillant', merk: 'Politie', naam: 'Surveillancewagen', klasse: 'politie', basis: 'police', schaal: { len: 4.45, wid: 1.82, hoog: 1.58, oh: 0.9 }, bouw: [2016, 2026], trek: { lamp: 'blok', reling: true, uitlaat: 0, velg: 'zes', spiegel: 'zwart' } },
];

// De klasse-eigen kleur: een taxi is crème of zwart, de politie wit met patroon (geen vrije lak)
export const VASTE_LAK = { taxi: ['#e8c93a', '#1b1c1f'], politie: ['#eceae4'] };

export const MODEL_PER_ID = Object.freeze(Object.fromEntries(MODELLEN.map((m, i) => [m.id, Object.freeze({ ...m, nr: i + 1 })])));
export const MODEL_NAMEN = Object.freeze(MODELLEN.map((m) => m.id));
export const modelNr = (id) => (MODEL_PER_ID[id] ? MODEL_PER_ID[id].nr : 0);

// De oudere generatie van een model: een eigen ontwerp (korter, smaller, kantiger = een tikje hoger, ronde lampen, geen ledstrip).
export function oudSchaal(m) {
  return { len: +(m.schaal.len * 0.94).toFixed(2), wid: +(m.schaal.wid * 0.975).toFixed(2), hoog: +(m.schaal.hoog * 1.03).toFixed(2), ...(m.schaal.oh ? { oh: m.schaal.oh } : {}) };
}
export const OUD_TREK = (m) => ({ ...m.trek, lamp: 'rond', strip: false, lip: false, spiegel: 'zwart', velg: m.trek.velg === 'dicht' ? 'dicht' : 'vijf' });

// Een romp-sleutel per model en generatie: het sleutelwoord waaronder models3d_vehicles.js (QALIAS, hybrideSchaal) het model kent.
export const romSleutel = (id, oud = false) => `k_${id}${oud ? '_oud' : ''}`;
export function katalogusSleutels() {
  const out = {};
  for (const m of MODELLEN) {
    if (!m.basis) continue;
    out[romSleutel(m.id)] = { model: m.id, basis: m.basis, schaal: m.schaal, trek: m.trek, oud: false };
    out[romSleutel(m.id, true)] = { model: m.id, basis: m.basis, schaal: oudSchaal(m), trek: OUD_TREK(m), oud: true };
  }
  return out;
}
export const KATALOGUS_SLEUTELS = Object.freeze(katalogusSleutels());
export const sleutelInfo = (key) => KATALOGUS_SLEUTELS[key] || null;
export const trekVan = (key) => { const e = KATALOGUS_SLEUTELS[key]; return e ? e.trek : null; };
export const schaalVan = (key) => { const e = KATALOGUS_SLEUTELS[key]; return e ? e.schaal : null; };

// Generatie en bouwjaar: een auto uit het jaar y is de nieuwste generatie vanaf bouw[0] + 4 (anders de oudere).
export const NU_JAAR = 2026;
export const isOud = (m, bouwjaar) => Number(bouwjaar) < m.bouw[0] + 4;

// --- de modelcode in het uiterlijkrecord van de snapshot -----------------------------------------------------------------------
// Een byte: nummer van het model (1..127) in de bovenste zeven bits en de generatie (0 nieuw, 1 oud) in het onderste bit; 0 = geen
// catalogusmodel (een oudere host of een eigen voertuig). Het versieveld (KATALOOG_VERSIE) staat in een eigen byte ervoor: een gast
// die een onbekende versie ontvangt tekent het voertuig als gewone hatchback/sedan/... zonder catalogusmodel.
export function modelCode(id, oud = false) {
  const nr = modelNr(id);
  return nr ? ((nr << 1) | (oud ? 1 : 0)) & 0xff : 0;
}
export function modelUitCode(code, versie = KATALOOG_VERSIE) {
  if (versie !== KATALOOG_VERSIE || !(code > 0)) return null;
  const nr = (code >> 1) & 0x7f, m = MODELLEN[nr - 1];
  return m ? { model: m, oud: !!(code & 1) } : null;
}

// Het modelobject dat de rest van het spel gebruikt ({ name, qcar, len, wid, ..., mk, mkOud, bouwjaar }), gedeeld per (model, generatie,
// kleur): een geparkeerde auto bakt een voorbeeld per modelobject (parked3d.js protoKey), dus gelijke auto's moeten hetzelfde object zijn.
const STATS = {
  hatch: { maxSpeed: 40, accel: 9, brake: 23, turnRate: 3.0 },
  wagon: { maxSpeed: 44, accel: 8.5, brake: 23, turnRate: 2.5 },
  sedan: { maxSpeed: 48, accel: 9, brake: 24, turnRate: 2.6 },
  suv: { maxSpeed: 44, accel: 8.5, brake: 22, turnRate: 2.4 },
  van: { maxSpeed: 36, accel: 6.5, brake: 19, turnRate: 2.0 },
  taxi: { maxSpeed: 44, accel: 9, brake: 24, turnRate: 2.6 },
  police: { maxSpeed: 55, accel: 11, brake: 20, turnRate: 2.8 },
};
const deelCache = new Map();
export function catalogusModel(id, { oud = false, color = '#c7c9cc', bouwjaar = NU_JAAR - 8 } = {}) {
  const m = MODEL_PER_ID[id];
  if (!m) return null;
  const key = `${id}|${oud ? 1 : 0}|${color}|${bouwjaar | 0}`;
  let o = deelCache.get(key);
  if (o) return o;
  const kind = KLASSEN[m.klasse].kind;
  const s = m.basis ? (oud ? oudSchaal(m) : m.schaal) : m.schaal;
  o = {
    name: kind, ...STATS[kind], len: s.len, wid: s.wid, color,
    ...(m.basis ? { qcar: romSleutel(id, oud) } : {}),
    ...(m.elektrisch ? { electric: true } : {}),
    ...(m.klasse === 'taxi' ? { isTaxiModel: true } : {}),
    mk: id, mkOud: oud, bouwjaar: bouwjaar | 0,
  };
  if (m.basis === 'police') o.name = 'police';
  if (deelCache.size > 4000) deelCache.clear();
  deelCache.set(key, o);
  return o;
}

// De weergavenaam van het model (make, model) voor de HUD; null als dit voertuig geen catalogusmodel heeft
export function catalogusNaam(model) {
  const m = model && model.mk && MODEL_PER_ID[model.mk];
  return m ? { make: m.merk, model: m.naam } : null;
}
