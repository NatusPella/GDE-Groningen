// De dekkingsaudit van de echte wereld (docs/ECHTE-WERELD-DEKKING.md): per kenmerkklasse hoeveel de bron (het OSM-extract van de
// provincie, data/cache/province) heeft en hoeveel er in de gebouwde wereld terechtkomt (de tegels, het landbestand, de busbestanden,
// de perceelindex). Waar het kan via het OSM-id (dezelfde node of way), anders als telling. Puur lezen: schrijft niets in de wereld.
//
//   node scripts/world/echte_wereld_realisme_audit.mjs [--world=<map>] [--osm=<map met c*.json.gz>] [--json=<bestand>] [--strict]
//
// Zonder --world zoekt hij de wereld zoals de andere audits (scripts/lib/worldlocator.mjs, GAME_WORLD). --strict: exit 1 als een klasse
// met een vloer (MIN) daaronder zakt. Duur: ca. 40 s (het extract uitpakken en 3.000 tegels lezen).
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';
import { worldDir } from '../lib/worldlocator.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const G = await import('../../game/js/gdt.js');

const CAR = new Set(['motorway', 'motorway_link', 'trunk', 'trunk_link', 'primary', 'primary_link', 'secondary', 'secondary_link', 'tertiary', 'tertiary_link', 'residential', 'unclassified', 'living_street', 'service']);

// De klassen met hun bronfilter (een OSM-element) en hoe de wereld ze telt. join: 'furniture' (FURNITURE-rij met dit osm-id en soort k),
// 'road' (ROADS-rij met dit osm-id), 'building' (BUILDINGS-rij met dit osm-id) of een eigen teller w(world). MIN: de vloer voor --strict.
export const CLASSES = [
  // ---- wegen (de wegen zelf zijn van branch v077-g-wegen; hier alleen de bronanalyse)
  { id: 'weg.maxspeed', groep: 'wegen', naam: 'maximumsnelheid (maxspeed)', src: (e, t) => e.type === 'way' && CAR.has(t.highway) && !!t.maxspeed, join: 'road', col: 'ms', owner: 'v077-g-wegen' },
  { id: 'weg.lanes', groep: 'wegen', naam: 'rijstroken (lanes)', src: (e, t) => e.type === 'way' && CAR.has(t.highway) && !!t.lanes, join: 'road', col: 'lanes', owner: 'v077-g-wegen' },
  { id: 'weg.oneway', groep: 'wegen', naam: 'eenrichting (oneway=yes)', src: (e, t) => e.type === 'way' && CAR.has(t.highway) && t.oneway === 'yes', join: 'road', col: 'oneway', owner: 'v077-g-wegen' },
  { id: 'weg.surface', groep: 'wegen', naam: 'wegdek (surface)', src: (e, t) => e.type === 'way' && CAR.has(t.highway) && !!t.surface, join: 'road', col: 'sf', owner: 'v077-g-wegen' },
  { id: 'weg.lit', groep: 'wegen', naam: 'verlicht (lit)', src: (e, t) => e.type === 'way' && CAR.has(t.highway) && !!t.lit, join: 'road', col: 'lit', owner: 'v077-g-wegen' },
  { id: 'weg.name', groep: 'wegen', naam: 'straatnaam (name)', src: (e, t) => e.type === 'way' && CAR.has(t.highway) && !!t.name, join: 'road', col: 'name' },
  { id: 'weg.fietspad', groep: 'wegen', naam: 'fietspaden (highway=cycleway)', src: (e, t) => e.type === 'way' && t.highway === 'cycleway', join: 'road', owner: 'v077-g-wegen' },
  { id: 'weg.rotonde', groep: 'wegen', naam: 'rotondes (junction=roundabout)', src: (e, t) => e.type === 'way' && t.junction === 'roundabout' && CAR.has(t.highway), join: 'road', col: 'roundabout', owner: 'v077-g-wegen' },
  { id: 'weg.brug', groep: 'wegen', naam: 'bruggen (bridge=*)', src: (e, t) => e.type === 'way' && !!t.highway && !!t.bridge && t.bridge !== 'no', join: 'road', col: 'bridge', owner: 'v077-g-wegen' },
  { id: 'weg.tunnel', groep: 'wegen', naam: 'tunnels (tunnel=*)', src: (e, t) => e.type === 'way' && !!t.highway && !!t.tunnel && t.tunnel !== 'no', join: 'road', col: 'tunnel', owner: 'v077-g-wegen' },
  { id: 'weg.signals', groep: 'wegen', naam: 'verkeerslichten', src: (e, t) => e.type === 'node' && t.highway === 'traffic_signals', join: 'furniture', k: 'signals', owner: 'v077-g-wegen' },
  { id: 'weg.giveway', groep: 'wegen', naam: 'voorrangsborden (give_way)', src: (e, t) => e.type === 'node' && t.highway === 'give_way', join: 'furniture', k: 'giveway', owner: 'v077-g-wegen' },
  { id: 'weg.crossing', groep: 'wegen', naam: 'oversteekplaatsen (zebra/marked/uncontrolled)', src: (e, t) => e.type === 'node' && t.highway === 'crossing' && ['zebra', 'marked', 'uncontrolled'].includes(t.crossing), join: 'furniture', k: 'crossing', owner: 'v077-g-wegen' },
  { id: 'weg.flitspaal', groep: 'wegen', naam: 'flitspalen (highway=speed_camera)', src: (e, t) => e.type === 'node' && t.highway === 'speed_camera', join: 'furniture', k: 'speedcam' },
  { id: 'weg.busstop', groep: 'wegen', naam: 'bushaltes (highway=bus_stop)', src: (e, t) => e.type === 'node' && t.highway === 'bus_stop', w: (W) => W.busStops },
  // ---- spoor
  { id: 'spoor.lijn', groep: 'spoor', naam: 'spoorlijnen (railway=rail)', src: (e, t) => e.type === 'way' && t.railway === 'rail', w: (W) => W.counts.RAILS },
  { id: 'spoor.station', groep: 'spoor', naam: 'stations en haltes', src: (e, t) => e.type === 'node' && (t.railway === 'station' || t.railway === 'halt') && t.train !== 'no' && t.usage !== 'tourism', w: (W) => W.stations, MIN: 0.7 },
  { id: 'spoor.overweg', groep: 'spoor', naam: 'overwegen (railway=level_crossing)', src: (e, t) => e.type === 'node' && t.railway === 'level_crossing', w: () => null, owner: 'v077-g-wegen' },
  // ---- water
  { id: 'water.sluis', groep: 'water', naam: 'sluizen (lock=yes / lock_gate)', src: (e, t) => (e.type === 'way' && t.lock === 'yes') || t.waterway === 'lock_gate', w: (W) => W.locks },
  { id: 'water.naam', groep: 'water', naam: 'vaarwegen met naam', src: (e, t) => e.type === 'way' && !!t.waterway && !!t.name && ['canal', 'river'].includes(t.waterway), w: (W) => W.namedWater },
  // ---- land
  { id: 'land.akker', groep: 'land', naam: 'akkers (landuse=farmland)', src: (e, t) => e.type === 'way' && t.landuse === 'farmland', w: (W) => W.parcelUse.akker || 0 },
  { id: 'land.weide', groep: 'land', naam: 'weiden (landuse=meadow)', src: (e, t) => e.type === 'way' && t.landuse === 'meadow', w: (W) => W.parcelUse.weide || 0 },
  { id: 'land.boomgaard', groep: 'land', naam: 'boomgaarden (landuse=orchard)', src: (e, t) => e.type === 'way' && t.landuse === 'orchard', w: (W) => W.parcelUse.boomgaard || 0 },
  { id: 'land.kwekerij', groep: 'land', naam: 'boomkwekerijen en kassen (plant_nursery, greenhouse_horticulture)', src: (e, t) => e.type === 'way' && ['plant_nursery', 'greenhouse_horticulture'].includes(t.landuse), w: () => 0 },
  { id: 'land.begraafplaats', groep: 'land', naam: 'begraafplaatsen (landuse=cemetery)', src: (e, t) => e.type === 'way' && t.landuse === 'cemetery', w: (W) => W.green.cemetery || 0 },
  { id: 'land.sportveld', groep: 'land', naam: 'sportvelden (leisure=pitch)', src: (e, t) => e.type === 'way' && t.leisure === 'pitch', w: (W) => W.green.pitch || 0 },
  { id: 'land.gewas', groep: 'land', naam: 'percelen met echt gewas (BRP)', src: null, w: (W) => W.crops },
  // ---- hoge dingen en energie
  { id: 'hoog.turbine', groep: 'hoog', naam: 'windturbines (generator:source=wind)', src: (e, t) => e.type === 'node' && t.power === 'generator' && t['generator:source'] === 'wind', w: (W) => W.land.turbines, MIN: 0.9 },
  { id: 'hoog.mast', groep: 'hoog', naam: 'hoogspanningsmasten (power=tower)', src: (e, t) => e.type === 'node' && t.power === 'tower', w: (W) => W.land.pylons, MIN: 0.9 },
  { id: 'hoog.zon', groep: 'hoog', naam: 'zonneparken (generator:source=solar, vlak)', src: (e, t) => e.type !== 'node' && (t['generator:source'] === 'solar' || t['plant:source'] === 'solar') && t.building !== 'roof', w: () => 0 },
  { id: 'hoog.molen', groep: 'hoog', naam: 'molens (man_made=windmill)', src: (e, t) => t.man_made === 'windmill', join: 'building' },
  { id: 'hoog.watertoren', groep: 'hoog', naam: 'watertorens', src: (e, t) => t.man_made === 'water_tower', join: 'building' },
  { id: 'hoog.kerk', groep: 'hoog', naam: 'kerken (amenity=place_of_worship, vlak)', src: (e, t) => e.type === 'way' && t.amenity === 'place_of_worship', join: 'building' },
  // ---- straatmeubilair
  { id: 'meubel.lamp', groep: 'meubilair', naam: 'lantaarnpalen (street_lamp)', src: (e, t) => e.type === 'node' && t.highway === 'street_lamp', join: 'furniture', k: 'lamp', MIN: 0.9 },
  { id: 'meubel.bank', groep: 'meubilair', naam: 'bankjes (bench, picnic_table)', src: (e, t) => e.type === 'node' && (t.amenity === 'bench' || t.leisure === 'picnic_table'), join: 'furniture', k: 'bench', MIN: 0.75 },
  { id: 'meubel.afval', groep: 'meubilair', naam: 'afvalbakken (waste_basket)', src: (e, t) => e.type === 'node' && t.amenity === 'waste_basket', join: 'furniture', k: 'bin', MIN: 0.6 },
  { id: 'meubel.paal', groep: 'meubilair', naam: 'paaltjes (bollard)', src: (e, t) => e.type === 'node' && t.barrier === 'bollard', join: 'furniture', k: 'bollard' },
  { id: 'meubel.post', groep: 'meubilair', naam: 'brievenbussen (post_box)', src: (e, t) => e.type === 'node' && t.amenity === 'post_box', join: 'furniture', k: 'postbox' },
  { id: 'meubel.hectometer', groep: 'meubilair', naam: 'hectometerpalen (milestone)', src: (e, t) => e.type === 'node' && t.highway === 'milestone', join: 'furniture', k: 'milestone' },
  // ---- plekken
  { id: 'plek.tankstation', groep: 'plekken', naam: 'tankstations (amenity=fuel; verzonnen namen)', src: (e, t) => t.amenity === 'fuel', w: () => null },
  { id: 'plek.monument', groep: 'plekken', naam: 'rijksmonumenten (BUILDINGS.mon)', src: null, w: (W) => W.counts.monuments },
];

// ---- de bron: het OSM-extract (één keer per element, de packs overlappen niet maar een way kan in twee packs staan)
export function readOsm(dir) {
  const seen = new Set(), els = [];
  for (const f of fs.readdirSync(dir).filter((q) => /^c-?\d+_-?\d+\.json\.gz$/.test(q)).sort()) {
    const j = JSON.parse(zlib.gunzipSync(fs.readFileSync(path.join(dir, f))));
    for (const e of j.elements || []) {
      const k = e.type[0] + e.id;
      if (seen.has(k)) continue;
      seen.add(k);
      if (e.tags) els.push(e);
    }
  }
  return els;
}

// ---- de wereld: tegels (stad en provincie), het landbestand, de bus en de perceelindex
export function readWorld(dir) {
  const W = { roads: new Map(), furniture: new Map(), buildings: new Set(), counts: { RAILS: 0, monuments: 0 }, green: {}, parcelUse: {}, namedWater: 0, locks: 0, stations: 0, busStops: 0, crops: null, land: { turbines: 0, pylons: 0 } };
  const waterNames = new Set();
  for (const idxName of ['index.json', 'index-provincie.json']) {
    const f = path.join(dir, idxName);
    if (!fs.existsSync(f)) continue;
    const index = JSON.parse(fs.readFileSync(f, 'utf8'));
    const fds = new Map();
    for (const [, t] of Object.entries(index.tiles)) {
      const pf = index.packs[t.pack].file;
      if (!fds.has(pf)) fds.set(pf, fs.openSync(path.join(dir, pf), 'r'));
      const buf = Buffer.alloc(t.len);
      fs.readSync(fds.get(pf), buf, 0, t.len, t.off);
      const blob = G.decodeBlob(new Uint8Array(zlib.inflateRawSync(buf)));
      for (const s of blob.sections) {
        if (!s.rows) continue;
        if (s.type === G.SECTION.ROADS) for (const r of s.rows) { if (r.osm !== undefined && !W.roads.has(r.osm)) W.roads.set(r.osm, r); }
        else if (s.type === G.SECTION.FURNITURE) for (const r of s.rows) { if (r.osm !== undefined) W.furniture.set(r.k + ':' + r.osm, r); }
        else if (s.type === G.SECTION.BUILDINGS) for (const r of s.rows) { if (r.osm !== undefined) W.buildings.add(r.osm); if (r.mon) W.counts.monuments++; }
        else if (s.type === G.SECTION.RAILS) W.counts.RAILS += s.rows.length;
        else if (s.type === G.SECTION.GREEN) for (const r of s.rows) W.green[r.kind] = (W.green[r.kind] || 0) + 1;
        else if (s.type === G.SECTION.PARCELS) for (const r of s.rows) W.parcelUse[r.use] = (W.parcelUse[r.use] || 0) + 1;
        else if (s.type === G.SECTION.WATER) for (const r of s.rows) { if (r.name && (r.kind === 'kanaal' || r.kind === 'diep' || r.kind === 'vaart')) waterNames.add(r.name); }
      }
    }
    for (const fd of fds.values()) fs.closeSync(fd);
    const g = index.global || {};
    if (idxName === 'index-provincie.json') {
      W.locks = (g.locks || []).length;
      W.stations = (g.stations || []).length;
      if (g.landFile && fs.existsSync(path.join(dir, g.landFile))) {
        const land = JSON.parse(fs.readFileSync(path.join(dir, g.landFile), 'utf8'));
        W.land = { turbines: (land.turbines || []).length, pylons: (land.pylons || []).length };
      }
      if (g.busFile && fs.existsSync(path.join(dir, g.busFile))) {
        const bus = JSON.parse(fs.readFileSync(path.join(dir, g.busFile), 'utf8'));
        const stops = new Set();
        for (const l of bus.bus || []) for (const s of l.stops || []) stops.add(Array.isArray(s) ? s.join(',') : JSON.stringify(s));
        W.busStops = stops.size;
      }
      if (g.bezitFile && fs.existsSync(path.join(dir, g.bezitFile))) {
        const b = JSON.parse(fs.readFileSync(path.join(dir, g.bezitFile), 'utf8'));
        W.parcels = (b.rows || []).length;
        W.crops = Array.isArray(b.crops) ? (b.rows || []).filter((r) => Number.isInteger(r[8])).length : 0;
      }
    }
  }
  W.namedWater = waterNames.size;
  return W;
}

const pct = (a, b) => (b > 0 ? Math.round((1000 * a) / b) / 10 : null);

export function audit(els, W) {
  const out = [];
  for (const c of CLASSES) {
    const row = { id: c.id, groep: c.groep, naam: c.naam, owner: c.owner || null, bron: null, wereld: null, dekking: null, min: c.MIN || null };
    if (c.src) {
      const hits = els.filter((e) => c.src(e, e.tags));
      row.bron = hits.length;
      if (c.join === 'road') {
        let n = 0;
        for (const e of hits) { const r = W.roads.get(e.id); if (r && (!c.col || (r[c.col] !== undefined && r[c.col] !== null && r[c.col] !== false))) n++; }
        row.wereld = n;
      } else if (c.join === 'furniture') row.wereld = hits.filter((e) => W.furniture.has(c.k + ':' + e.id)).length;
      else if (c.join === 'building') row.wereld = hits.filter((e) => W.buildings.has(e.id)).length;
    } else if (c.id === 'land.gewas') row.bron = W.parcels || null;
    if (row.wereld === null && c.w) row.wereld = c.w(W);
    row.dekking = row.wereld === null || row.bron === null ? null : pct(row.wereld, row.bron);
    out.push(row);
  }
  return out;
}

export function table(rows) {
  const lines = ['| klasse | bron (OSM) | in de wereld | dekking | eigenaar |', '| --- | ---: | ---: | ---: | --- |'];
  const f = (v) => (v === null || v === undefined ? '—' : String(v).replace(/\B(?=(\d{3})+(?!\d))/g, '.'));
  for (const r of rows) lines.push(`| ${r.naam} | ${f(r.bron)} | ${f(r.wereld)} | ${r.dekking === null ? '—' : String(r.dekking).replace('.', ',') + ' %'} | ${r.owner || ''} |`);
  return lines.join('\n');
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const opt = (n, d) => { const a = process.argv.find((q) => q.startsWith('--' + n + '=')); return a ? a.slice(n.length + 3) : d; };
  const world = opt('world', worldDir());
  const osm = opt('osm', path.join(ROOT, 'data/cache/province'));
  if (!world || !fs.existsSync(path.join(world, 'index-provincie.json'))) { console.log('SKIP echte_wereld_realisme_audit: geen gebouwde wereld (GAME_WORLD)'); process.exit(0); }
  if (!fs.existsSync(osm)) { console.log(`SKIP echte_wereld_realisme_audit: geen OSM-extract in ${osm} (--osm=)`); process.exit(0); }
  const t0 = Date.now();
  const rows = audit(readOsm(osm), readWorld(world));
  console.log(table(rows));
  const json = opt('json');
  if (json) fs.writeFileSync(json, JSON.stringify({ world, osm, rows }, null, 1));
  const low = rows.filter((r) => r.min && r.dekking !== null && r.dekking < r.min * 100);
  for (const r of low) console.log(`ONDER DE VLOER: ${r.naam} ${r.dekking} % < ${r.min * 100} %`);
  console.log(`echte_wereld_realisme_audit: ${rows.length} klassen in ${Math.round((Date.now() - t0) / 1000)} s${low.length ? `, ${low.length} onder de vloer` : ''}`);
  if (process.argv.includes('--strict') && low.length) process.exit(1);
}
