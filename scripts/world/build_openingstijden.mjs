// Bouwt game/data/openingstijden.json: de echte OSM-openingstijden (opening_hours) van winkels, horeca en diensten in de provincie,
// per plek met de interieursoort (zoals interioropening.js die kent). Geen namen, adressen of telefoonnummers: alleen plek, soort en tijden.
//   node scripts/world/build_openingstijden.mjs <extractmap, bv. data/cache/_neu/province> [uitvoer]
// Leest openingtimes_raw.json.gz (extract_province.py, na de herextractie) en anders facilities_raw.json.gz (dat heeft de tag al voor de zaken die de
// voorzieningen kennen). Alleen strings die game/js/openinghours.js kan lezen komen erin; de rest valt terug op de typestandaard.
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';
import { wgsToWorld } from '../../game/js/rdnew.js';
import { parseOpeningHours, openingTagOf } from '../../game/js/openinghours.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const dir = process.argv[2];
const out = process.argv[3] || path.join(ROOT, 'game/data/openingstijden.json');
if (!dir) { console.error('gebruik: build_openingstijden.mjs <extractmap> [uitvoer]'); process.exit(1); }

// OSM-tags -> [interieursoort, variant] (interiorkinds.js: winkel, horeca, kantoor, publiek, bibliotheek, ...)
export function soortUitTags(t) {
  const s = t.shop, a = t.amenity;
  if (s) {
    if (s === 'supermarket' || s === 'convenience' || s === 'greengrocer') return ['winkel', 'supermarkt'];
    if (s === 'bakery' || s === 'pastry' || s === 'confectionery') return ['winkel', 'bakker'];
    if (s === 'butcher' || s === 'seafood' || s === 'deli') return ['winkel', 'slager'];
    if (s === 'hairdresser' || s === 'beauty') return ['winkel', 'kapper'];
    if (s === 'florist' || s === 'garden_centre') return ['winkel', 'bloemist'];
    if (s === 'kiosk' || s === 'newsagent' || s === 'tobacco' || s === 'lottery') return ['winkel', 'kiosk'];
    return ['winkel', null];
  }
  if (a === 'cafe') return ['horeca', 'cafe'];
  if (a === 'pub' || a === 'bar' || a === 'nightclub') return ['horeca', 'kroeg'];
  if (a === 'restaurant') return ['horeca', 'restaurant'];
  if (a === 'fast_food' || a === 'ice_cream' || a === 'food_court') return ['horeca', 'snackbar'];
  if (a === 'pharmacy') return ['publiek', 'apotheek'];
  if (a === 'library') return ['bibliotheek', null];
  if (a === 'cinema') return ['publiek', 'bioscoop'];
  if (a === 'townhall') return ['publiek', 'gemeente'];
  if (a === 'police') return ['publiek', 'politie'];
  if (a === 'fire_station') return ['publiek', 'brandweer'];
  if (a === 'hospital') return ['publiek', 'ziekenhuis'];
  if (a === 'school' || a === 'college' || a === 'university') return ['publiek', 'school'];
  if (a === 'bank' || a === 'post_office' || a === 'dentist' || a === 'doctors' || a === 'clinic' || a === 'veterinary') return ['kantoor', null];
  if (t.tourism === 'museum' || t.tourism === 'gallery') return ['publiek', 'museum'];
  if (t.tourism === 'hotel' || t.tourism === 'hostel') return ['publiek', 'hotel'];
  if (t.leisure === 'fitness_centre' || t.leisure === 'sports_centre') return ['publiek', 'sportschool'];
  if (t.office) return ['kantoor', null];
  if (t.craft) return ['garage', null];
  if (t.healthcare) return ['kantoor', null];
  return null;
}

const gz = (f) => JSON.parse(zlib.gunzipSync(fs.readFileSync(f)));
const bron = fs.existsSync(path.join(dir, 'openingtimes_raw.json.gz')) ? 'openingtimes_raw.json.gz' : 'facilities_raw.json.gz';
const raw = gz(path.join(dir, bron));
const uren = [], uIdx = new Map();
const rows = [];
const tel = { gelezen: 0, metTijden: 0, onleesbaar: 0, geenSoort: 0, onleesbareVoorbeelden: [] };
for (const e of raw.elements) {
  tel.gelezen++;
  const t = e.tags || {};
  const tag = openingTagOf(t);
  if (!tag) continue;
  tel.metTijden++;
  const sp = soortUitTags(t);
  if (!sp) { tel.geenSoort++; continue; }
  const spec = parseOpeningHours(tag);
  if (!spec.ok) { tel.onleesbaar++; if (tel.onleesbareVoorbeelden.length < 12) tel.onleesbareVoorbeelden.push(tag); continue; }
  let lat = e.lat, lon = e.lon;
  if (lat === undefined && e.geometry) { lat = e.geometry.reduce((a, g) => a + g.lat, 0) / e.geometry.length; lon = e.geometry.reduce((a, g) => a + g.lon, 0) / e.geometry.length; }
  if (lat === undefined) continue;
  const [x, y] = wgsToWorld(lat, lon);
  const norm = tag.trim();
  if (!uIdx.has(norm)) { uIdx.set(norm, uren.length); uren.push(norm); }
  rows.push([Math.round(x * 10) / 10, Math.round(y * 10) / 10, sp[0], sp[1], uIdx.get(norm)]);
}
rows.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
const data = {
  bron: 'OpenStreetMap-bijdragers (ODbL), tag opening_hours uit het provincie-extract; alleen plek, soort en tijden',
  kader: 'rd-new-wereld', n: rows.length, kolommen: 'x, y, interieursoort, variant, index in uren', uren, rijen: rows,
};
fs.mkdirSync(path.dirname(out), { recursive: true });
fs.writeFileSync(out, JSON.stringify(data));
console.log(JSON.stringify({ bron, ...tel, rijen: rows.length, verschillendeTijden: uren.length, kB: Math.round(fs.statSync(out).size / 1024) }));
