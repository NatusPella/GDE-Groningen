// Writes areas.json, points.json, land.json, safehouses.json and ../../text/places.nl.json from the data and
// rules of the JavaScript game. Run: node godot/data-src/places/export.mjs
//
// Names of real businesses, clubs and people never leave the source files: shops, eateries, garages and marinas
// get the invented names of the JavaScript game, water and land features stay unnamed, and landmarks keep a name
// only for the kinds that are buildings or places.
import { readFileSync, writeFileSync } from 'node:fs';
import { wgsToWorld } from '../../../game/js/rdnew.js';
import { ontvouw, gebiedIn } from '../../../game/js/grenzen.js';
import { bouwIndeling, huisVan } from '../../../game/js/gebieden.js';
import { SHOP_TYPES } from '../../../game/js/shopdata.js';
import { PERCELEN, SCHENK_PERCELEN, ERVEN, SCHENK_ERVEN } from '../../../game/js/percelen.js';
import { NAMEN, soortVan } from '../../../game/js/horecanamen.js';
import { MARINA_NAMES } from '../../../game/js/marinas.js';
import { padelDefs, golfVenues } from '../../../game/js/echteplekken.js';
import { STAD2_SITES } from '../../../game/js/landmarks/herocity2_data.js';
import { HERO_PROV_SITES } from '../../../game/js/landmarks/heroprovincie_sites.js';
import { STEDEN } from '../../../game/js/landmarks/herosteden_data.js';
import { STAD3 } from '../../../game/js/landmarks/stad3data.js';

const game = (name) => JSON.parse(readFileSync(new URL(`../../../game/${name}.json`, import.meta.url)));
const place = (name) => JSON.parse(readFileSync(new URL(`${name}.json`, import.meta.url)));
const out = (name, data) => writeFileSync(new URL(name, import.meta.url), data);
const round = (v) => Math.round((v || 0) * 10) / 10;
const byRow = (rows) => '[\n' + rows.map((r) => JSON.stringify(r)).join(',\n') + '\n]';

// ---- text: every name once ----
const names = new Map();
const name = (s) => {
  if (!s) return -1;
  if (!names.has(s)) names.set(s, names.size);
  return names.get(s);
};

// ---- areas ----
const raw = game('grenzen');
const grenzen = ontvouw(raw);
const ind = bouwIndeling({ grenzen });
const LEVELS = {
  provincie: ['province', 'pv', [raw.provincie]],
  gemeente: ['municipality', 'gm', raw.gemeenten],
  woonplaats: ['town', 'wp', raw.woonplaatsen],
  wijk: ['district', 'wk', raw.wijken],
  buurt: ['neighbourhood', 'bu', raw.buurten],
};
const rings = new Map();
for (const [, prefix, list] of Object.values(LEVELS)) for (const g of list) rings.set(`${prefix}:${g.id}`, g.p);
const areas = ind.gebieden.map((g) => {
  if (!rings.has(g.id)) throw new Error(`no outline for ${g.id}`);
  return {
    id: g.id,
    level: LEVELS[g.niveau][0],
    name: name(g.naam),
    parent: g.ouder,
    x: round(g.x),
    y: round(g.y),
    polygons: rings.get(g.id),
  };
});

const inProvince = (x, y) => !!gebiedIn([grenzen.provincie], x, y);
const townAt = (x, y) => gebiedIn(grenzen.woonplaatsen, x, y)?.naam || '';

// villages just outside the province: labels only
const neighbours = game('borderplaces')
  .map(([n, kind, lat, lon]) => [n, kind, ...wgsToWorld(lat, lon)])
  .filter(([, , x, y]) => !inProvince(x, y))
  .map(([n, kind, x, y]) => [name(n), kind, round(x), round(y)]);

// ---- points: [kind, sub, name, x, y, angle, length, width] ----
const points = [];
const add = (kind, sub, label, x, y, angle = 0, length = 0, width = 0) => {
  const row = [kind, sub, name(label), round(x), round(y)];
  if (angle || length || width) row.push(Math.round((angle || 0) * 1000) / 1000, round(length), round(width));
  points.push(row);
};

const stad = game('stad').meta;
const inCity = (x, y) => x > stad.bounds[0] && x < stad.bounds[2] && y > stad.bounds[1] && y < stad.bounds[3];
const wijkPunt = (x, y) => {
  let best = '',
    bd = Infinity;
  for (const h of stad.neighbourhoodPoints) {
    const d = (h.x - x) ** 2 + (h.y - y) ** 2;
    if (d < bd) {
      bd = d;
      best = h.name;
    }
  }
  return best;
};

// facilities.json and shopplaces.json (facilities.js imports the 3D code, so its naming rules are repeated here)
const fac = place('facilities');
const LABEL = {
  hospital: 'Ziekenhuis',
  gppost: 'Huisartsenpost',
  doctors: 'Huisartsenpraktijk',
  ambulance: 'Ambulancepost',
  police: 'Politiebureau',
  fire: 'Brandweerkazerne',
  pharmacy: 'Apotheek',
  fuel: 'Pomp & Poets',
  car_repair: 'Garage Knalpot',
  taxi: 'Taxistandplaats',
  busstation: 'Busstation',
  parking: 'Parkeerplaats',
  garagepark: 'Parkeergarage',
};
const OWN_KINDS = new Set(['police', 'fire', 'hospital', 'ambulance', 'gppost', 'doctors', 'pharmacy']);
const facilities = [];
const taken = new Set();
for (const r of fac.f) {
  const [x, y] = wgsToWorld(r[1], r[2]);
  const city = inCity(x, y);
  if (!city && !inProvince(x, y)) continue;
  const kind = fac.kinds[r[0]];
  const place = (city && wijkPunt(x, y)) || fac.places[r[3]] || townAt(x, y);
  const own = (fac.names && fac.names[r[6]]) || '';
  const umcg = !!((r[5] || 0) & 1);
  const nameOf = () => {
    if (kind === 'hospital' && umcg) return 'UMCG';
    if (own && OWN_KINDS.has(kind)) return own;
    const label = LABEL[kind];
    return !label ? '' : place ? `${label} ${place}` : label;
  };
  let label = nameOf();
  // parkings share a name, the rest is unique as in the game
  if (label && kind !== 'parking') {
    const street = fac.streets[r[4]];
    // a street named after a person would read as that person next to the label
    if (taken.has(label) && street && !/^Hendrik /.test(street)) label = `${LABEL[kind] || label} ${street}`;
    for (let k = 2; taken.has(label); k++) label = `${nameOf()} ${k}`;
    taken.add(label);
  }
  facilities.push({ kind, x, y, place, street: fac.streets[r[4]] || '', label, city });
}

const sp = place('shopplaces');
const FACILITY_OF = {
  supermarkt: 'supermarket',
  bakker: 'bakery',
  slager: 'butcher',
  snackbar: 'snack',
  kleding: 'clothes',
  fietsen: 'bicycle',
  bloemist: 'florist',
  kapper: 'hairdresser',
  elektronica: 'electronics',
  tweedehands: 'second_hand',
  souvenir: 'gift',
  kiosk: 'tobacco',
};
const places = [];
const seen = new Set();
for (const list of Object.values(sp.tiles)) {
  for (const r of list) {
    const [x, y] = wgsToWorld(r[0], r[1]);
    const type = sp.types[r[2]];
    const kind = FACILITY_OF[type];
    const key = `${kind}|${Math.round(x / 4)}|${Math.round(y / 4)}`;
    if (!kind || seen.has(key) || inCity(x, y) || !inProvince(x, y)) continue;
    seen.add(key);
    places.push({
      kind,
      x,
      y,
      place: (sp.places && sp.places[r[6]]) || townAt(x, y),
      street: '',
      label: r[3],
      sub: type,
      invented: true,
    });
  }
}

// the counters of the game: the city's own (stad.json), and per village a few at real shop spots (shops.js)
const COUNTRY_SHOPS = {
  super: ['supermarket', 'convenience'],
  snack: ['snack'],
  kapper: ['hairdresser', 'beauty'],
  kleding: ['clothes', 'shoes'],
  fietsenmaker: ['craft_bicycle', 'bicycle'],
  fietsen: ['bicycle'],
  tabak: ['tobacco', 'newsagent', 'kiosk'],
  auto: ['car'],
  tuning: ['car_parts', 'tyres'],
  pand: ['pawnbroker', 'second_hand'],
  wapens: ['outdoor'],
};
const REPLACED = new Set([
  'supermarket',
  'convenience',
  'clothes',
  'shoes',
  'hairdresser',
  'beauty',
  'bicycle',
  'craft_bicycle',
  'tobacco',
  'newsagent',
  'kiosk',
  'second_hand',
  'pawnbroker',
  'variety_store',
  'furniture',
  'paint',
  'bakery',
  'butcher',
  'snack',
  'fastfood',
]);
const candidates = [...facilities.filter((f) => !f.city && !REPLACED.has(f.kind)), ...places];
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const counters = stad.shops.map((s) => ({ type: s.t, x: s.x, y: s.y, wijk: s.wijk, street: s.street }));
const used = new Set();
for (const [type, kinds] of Object.entries(COUNTRY_SHOPS)) {
  const mine = [];
  const cands = candidates
    .filter((f) => kinds.includes(f.kind) && !used.has(f))
    .sort((a, b) => kinds.indexOf(a.kind) - kinds.indexOf(b.kind) || a.x - b.x || a.y - b.y);
  for (const f of cands) {
    if (
      f.invented
        ? mine.some((q) => dist(q, f) < 160) || mine.filter((q) => q.wijk === f.place).length >= 3
        : mine.some((q) => dist(q, f) < 900 || q.wijk === f.place)
    )
      continue;
    const wijk = f.place || f.street;
    if (!wijk) continue;
    used.add(f);
    const shop = { type, x: f.x, y: f.y, wijk, street: f.street, fixed: f.invented ? f.label : '' };
    mine.push(shop);
    counters.push(shop);
  }
}
const byType = {};
// biome-ignore lint/suspicious/noAssignInExpressions: bewust in dit exportscript; herschrijven verandert niets aan de uitvoer
for (const s of counters) (byType[s.type] ||= []).push(s);
for (const [type, branches] of Object.entries(byType)) {
  const count = {};
  for (const b of branches) count[b.wijk] = (count[b.wijk] || 0) + 1;
  const suffixes = new Set();
  branches.forEach((b, i) => {
    let suffix = b.wijk && count[b.wijk] === 1 ? b.wijk : b.street || b.wijk || String(i + 1);
    if (suffixes.has(suffix)) suffix = `${suffix} ${i + 1}`;
    suffixes.add(suffix);
    add('shop', type, b.fixed || `${SHOP_TYPES[type].chain} ${suffix}`, b.x, b.y);
  });
}
for (const p of places) if (!used.has(p)) add('storefront', p.sub, p.label, p.x, p.y);

const SERVICE = {
  hospital: 'hospital',
  gppost: 'gppost',
  doctors: 'doctors',
  ambulance: 'ambulance',
  police: 'police',
  fire: 'fire',
  pharmacy: 'pharmacy',
  busstation: 'busstation',
  taxi: 'taxi',
  parking: 'parking',
  streetpark: 'streetparking',
  garagepark: 'parkinggarage',
  carwash: 'carwash',
  boat_rental: 'boatrental',
  bicycle_rental: 'bikerental',
  fuel: 'fuel',
};
const workshops = [];
for (const f of facilities) {
  if (SERVICE[f.kind]) add(SERVICE[f.kind], '', f.label, f.x, f.y);
  if (['car_repair', 'car', 'tyres'].includes(f.kind) && !workshops.some((w) => dist(w, f) < 40)) workshops.push(f);
}
for (const w of workshops) {
  let label = w.label;
  if (w.kind !== 'car_repair') {
    const base = `Garage Knalpot ${w.place}`.trim();
    label = base;
    for (let k = 2; taken.has(label); k++) label = `${base} ${k}`;
    taken.add(label);
  }
  add('garage', '', label, w.x, w.y);
}

const EATERY = { cafe: 'cafe', restaurant: 'restaurant', snack: 'snackbar', salon: 'icecream' };
for (const z of game('horecazaken').zaken) add('eatery', EATERY[soortVan(z[5])], NAMEN[z[5]], z[0], z[1]);

// water: no names from the map data; marinas get the invented names
const WATER = {
  sluis: 'lock',
  sluisdeur: 'lockgate',
  vuurtoren: 'lighthouse',
  haven: 'harbour',
  brug: 'bridge',
  stuw: 'weir',
  helling: 'slipway',
  dijk: 'dike',
  golfbreker: 'breakwater',
  pier: 'pier',
  strekdam: 'groyne',
};
const SUB = {
  kolk: 'chamber',
  deur: 'gate',
  haven: 'quay',
  dok: 'dock',
  werf: 'yard',
  bascule: 'bascule',
  lift: 'lift',
  swing: 'swing',
  weir: 'weir',
  sluice_gate: 'sluicegate',
  dam: 'dam',
};
const marinas = place('marinas').marinas;
marinas.forEach((m, i) => {
  add('marina', '', MARINA_NAMES[i % MARINA_NAMES.length], m.x, m.y);
});
let extra = marinas.length;
for (const w of game('waterplekken').plekken) {
  if (w.t !== 'jachthaven') add(WATER[w.t], SUB[w.sub] || '', '', w.x, w.y, w.a, w.l, w.w);
  else if (!marinas.some((m) => dist(m, w) < 150)) {
    const base = `${MARINA_NAMES[extra++ % MARINA_NAMES.length]} ${townAt(w.x, w.y)}`.trim();
    add('marina', '', base, w.x, w.y, w.a, w.l, w.w);
  }
}
for (const d of game('duikplekken').plekken) add('divespot', '', d.naam, d.x, d.y, 0, d.diepte, 0);

const LAND = { perron: 'platform', schoorsteen: 'chimney', mast: 'mast', monument: 'monument', park: 'park' };
for (const p of game('streekplekken').plekken) add(LAND[p.t], '', '', p.x, p.y, p.a, p.l, p.w);
for (const v of game('voetbalvelden').velden) add('footballpitch', '', '', v.x, v.y, v.a, v.L, v.B);
const real = game('echteplekken');
for (const p of padelDefs(real)) add('padel', '', p.name, p.x, p.y);
for (const g of golfVenues(real)) add('golf', '', g.name, g.x, g.y);

// landmarks: a name only for buildings and places, never for companies, schools, farms or flats
const NAMED = new Set(['church', 'chapel', 'mill', 'castle', 'tower', 'watertower', 'station', 'museum', 'lighthouse']);
const NOT_A_NAME = /gemeente\b|\bB\.?V\.?\b|theresia|anna borema|ludger|jozef|sebastiaan|fabius|johannes/i;
for (const l of stad.landmarks) add('landmark', l.kind, l.name, l.x, l.y);
for (const l of game('landmarkkits').items) {
  if (stad.landmarks.some((m) => dist(m, l) < 80)) continue;
  add('landmark', l.k, NAMED.has(l.k) && l.n && !NOT_A_NAME.test(l.n) ? l.n : '', l.x, l.y);
}

// ---- land for sale (percelen.js) ----
const KIND = { akker: 'a', weiland: 'w', boomgaard: 'b' };
const OFFER = { beide: 'both', koop: 'buy', huur: 'rent', schenking: 'gift' };
const base = (d) => {
  const [x, y] = wgsToWorld(d.lat, d.lon).map(round);
  return {
    id: d.id,
    name: name(d.naam),
    place: name(d.plaats),
    x,
    y,
    price: d.koop,
    rentPerDay: d.huurDag,
    owner: name(d.eigenaar),
    offer: d.koop || d.huurDag || d.aanbod === 'schenking' ? OFFER[d.aanbod] : 'start',
  };
};
const parcels = [...PERCELEN, ...SCHENK_PERCELEN].map((d) => ({
  ...base(d),
  kind: KIND[d.soort],
  ha: d.ha,
  soil: d.bodem,
}));
const yards = [...ERVEN, ...SCHENK_ERVEN].map((d) => ({
  ...base(d),
  house: !!d.huis,
  barn: !!d.schuur,
  silo: !!d.silo,
  storageKg: d.opslagKg,
  machineSlots: d.machinePlekken,
}));

// ---- safehouses: one per town and district (which are offered depends on what there is to do, gebieden.js) ----
const safehouses = [];
for (const g of ind.gebieden) {
  if (g.niveau !== 'woonplaats' && g.niveau !== 'wijk') continue;
  g.veroverbaar = true;
  const h = huisVan(ind, g.id);
  safehouses.push({
    id: h.id,
    area: g.id,
    name: name(h.naam),
    address: name(h.adres),
    agent: name(h.makelaar),
    x: round(h.x),
    y: round(h.y),
  });
}

// the counters the JavaScript game puts in code (shops.js): the rare guns, the helicopter dealer, the woonwarenhuis and the
// boat yards along the quays. The doors were measured once on the built world, outside walls and water. Added last, so the
// numbers of the names before them stay. The paint shop has no counter: it is in every garage.
for (const [type, label, x, y] of [
  ['jacht', `${SHOP_TYPES.jacht.chain} Baflo`, -3976, -15988],
  ['garagebox', `${SHOP_TYPES.garagebox.chain} Selwerd`, -749.7, -1822.7],
  ['heli', 'Rotor Roelf Eelde', 1764.5, 9959.9],
  ['eikea', 'Bouwpakhuis', 1572.5, 246],
  ['boot', `${SHOP_TYPES.boot.chain} Hoge der A`, -378, 189.7],
  ['boot', `${SHOP_TYPES.boot.chain} Oosterkade`, 902.3, 287.6],
  ['boot', `${SHOP_TYPES.boot.chain} Noorderhaven`, -506.3, 29.7],
  ['boot', `${SHOP_TYPES.boot.chain} Eendrachtskade`, -872.9, 565.3],
  ['boot', `${SHOP_TYPES.boot.chain} Winschoterkade`, 748.9, 408.9],
])
  add('shop', type, label, x, y);

// ---- hero buildings and offices (game/js/landmarks/*_points.js and stad3places.js). Their modules pull in the 3D
// code, so the lists and lines are read from the sources. Added last, so earlier name numbers stay.
const source = (file) => readFileSync(new URL(`../../../game/js/landmarks/${file}.js`, import.meta.url), 'utf8');
// an object literal `const NAME = {...};` of one of those sources
const literal = (file, constant) => {
  const found = source(file).match(new RegExp(`const ${constant} = (\\{[\\s\\S]*?\\});`));
  if (!found) throw new Error(`no ${constant} in ${file}`);
  return new Function(`return (${found[1]});`)();
};
const slug = (s) =>
  s
    .toLowerCase()
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
    .replace(/ /g, '-');
const lines = {};
const heroLandmark = (sub, label, x, y, line = '') => {
  if (stad.landmarks.some((m) => m.name === label && dist(m, { x, y }) < 120)) return;
  add('landmark', sub, label, x, y);
  if (line) lines[slug(label)] = line;
};

// the discovery points of the city's hero buildings
const cityLines = literal('herocity2_points', 'LINES');
const keys = new Map();
for (const part of ['education', 'care', 'culture', 'sport', 'highrise', 'housing', 'more', 'commerce'])
  for (const [, id, key] of source(`herocity2_${part}`).matchAll(/\bid: '([^']+)', key: '((?:[^'\\]|\\.)*)'/g))
    keys.set(id, key.replace(/\\'/g, "'"));
for (const [id, line] of Object.entries(cityLines)) {
  if (!STAD2_SITES[id] || !keys.has(id)) continue;
  heroLandmark('building', keys.get(id), ...STAD2_SITES[id].cen, line);
}
// harbour and industry
for (const id of source('heroprovincie_points')
  .match(/const KEUZE = \[([\s\S]*?)\];/)[1]
  .matchAll(/'([^']+)'/g)) {
  const s = HERO_PROV_SITES.find((q) => q.id === id[1]);
  // a short message once per player (heroprovincie_points.js)
  if (s) heroLandmark('industry', s.name, s.x, s.y, `Ontdekt: ${s.name}.`);
}
// the best known buildings of the towns, scored as herosteden_markers.js does
const kinds = literal('herosteden_markers', 'KIND');
const kindScore = literal('herosteden_markers', 'KIND_SCORE');
const score = (d) => (kindScore[d.cat] || 5) + Math.min(40, d.h * 1.1) + Math.min(25, d.area / 400);
for (const d of [...STEDEN].sort((a, b) => score(b) - score(a) || a.slug.localeCompare(b.slug)).slice(0, 40))
  heroLandmark(kinds[d.cat] || 'modern', d.naam, d.x, d.y);
// the offices, with their invented names
const officeNames = literal('stad3places', 'NAMES');
const officeLines = literal('stad3places', 'LINES');
for (const r of STAD3) if (officeNames[r.id]) heroLandmark('office', officeNames[r.id], r.x, r.y, officeLines[r.id]);
heroLandmark('office', officeNames.pensioenbureau, 1439.5, 884, officeLines.pensioenbureau);

out('areas.json', `{\n"areas": ${byRow(areas)},\n"neighbours": ${byRow(neighbours)}\n}\n`);
out('points.json', `{\n"points": ${byRow(points)}\n}\n`);
out('land.json', `{\n"parcels": ${byRow(parcels)},\n"yards": ${byRow(yards)}\n}\n`);
out('safehouses.json', `{\n"safehouses": ${byRow(safehouses)}\n}\n`);
const text = {};
for (const [s, i] of names) text[`places.name.${i}`] = s;
for (const [key, line] of Object.entries(lines)) text[`places.line.${key}`] = line;
Object.assign(text, {
  'places.category.shops': 'Winkels',
  'places.category.eateries': 'Eten en drinken',
  'places.category.garages': 'Garages',
  'places.category.fuel': 'Tankstations',
  'places.category.care': 'Zorg',
  'places.category.emergency': 'Hulpdiensten',
  'places.category.transit': 'Vervoer',
  'places.category.parking': 'Parkeren',
  'places.category.water': 'Water en havens',
  'places.category.landmarks': 'Herkenningspunten',
  'places.category.sport': 'Sport',
  'places.category.safehouses': 'Safehouses',
  'places.category.land': 'Land en erven',
  'places.category.scenery': 'In het landschap',
});
out('../../text/places.nl.json', JSON.stringify(text, null, 1) + '\n');
console.log({
  areas: areas.length,
  neighbours: neighbours.length,
  points: points.length,
  parcels: parcels.length,
  yards: yards.length,
  safehouses: safehouses.length,
  names: names.size,
  counters: counters.length,
});
