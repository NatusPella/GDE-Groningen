// Erfgoed-hero's tegen de echte kaartdata (de OSM-tegels van de provincie, alleen lezen): elk gebouw uit de lijst wordt door het register gevonden zoals het spel het
// aanlevert (naam en omtrek in kaartmeters), en GEEN ander gebouw van de provincie krijgt een erfgoed-model (geen valse treffers van een buurpand met dezelfde naam
// of van een tweeling naast een boerderij zonder naam). Zonder data/cache/province (of GDE_PROVINCE_SRC): SKIP.
//   node scripts/hero_erfgoed_kaart_test.mjs
import './node3d.mjs';
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const dir = process.env.GDE_PROVINCE_SRC || path.join(ROOT, 'data/cache/province');
if (!fs.existsSync(dir)) { console.log('SKIP hero_erfgoed_kaart_test: geen ' + dir); process.exit(0); }
const { wgsToWorld } = await import('../game/js/rdnew.js');
const R = await import('../game/js/landmarks/heroregistry.js');
const I = await import('../game/js/landmarks/heroerfgoed_index.js');
const byOsm = new Map(I.ERFGOED_ENTRIES.map((e) => [e.row.osm, e.id]));
let ways = 0, bad = 0;
const gevonden = new Set(), gemist = new Map(); // een way die in twee tegels staat kan in de ene afgeknipt zijn: een van de twee moet gevonden worden
const hits = [];
for (const f of fs.readdirSync(dir).filter((x) => x.endsWith('.json.gz'))) {
  const t = JSON.parse(zlib.gunzipSync(fs.readFileSync(path.join(dir, f))));
  for (const e of (t.elements || [])) {
    if (e.type !== 'way' || !e.g || e.g.length < 4 || !e.tags || !e.tags.building) continue;
    ways++;
    const b = { name: e.tags.name || undefined, type: e.tags.building, pts: e.g.slice(0, -1).map(([la, lo]) => wgsToWorld(la, lo)) };
    const en = R.heroEntryFor(b);
    const want = byOsm.get(e.id) || null;
    const isErf = en && I.ERFGOED_ENTRIES.some((x) => x.id === en.id);
    if (want) { if (en && en.id === want) gevonden.add(want); else gemist.set(want, `${en ? en.id : 'niets'} (OSM ${e.id})`); }
    else if (isErf) { bad++; console.log(`FAIL valse treffer: OSM ${e.id} (${e.tags.name || 'zonder naam'}, ${e.tags.building}) krijgt ${en.id}`); hits.push(e.id); }
  }
}
for (const [w, info] of gemist) if (!gevonden.has(w)) { bad++; console.log(`FAIL ${w}: het register vindt ${info}`); }
const found = gevonden.size;
console.log(`${ways} gebouwen in de tegels, ${found} van ${I.ERFGOED_ENTRIES.length} erfgoed-hero's gevonden, ${bad} fouten`);
process.exit(bad ? 1 : 0);
