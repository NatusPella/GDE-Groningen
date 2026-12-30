// Audit van het stadsmeubilair van de gemeente (godot/data-src/city/stadsmeubilair_groningen.json.gz) tegen de OSM-extractie:
//   - dekking: aantallen per type in het bestand tegen de bron (data.aantallen) en per stadsdeel-vak;
//   - positiecorrectheid: hoeveel objecten in een OSM-gebouw, op een OSM-rijbaan of in OSM-water vallen (het plaatsingsfilter van de bouw laat die weg);
//   - overlap met OSM: hoeveel OSM-bomen en -straatmeubilair binnen 2 m van een gemeente-object liggen (dubbelen die de bouw samenvoegt),
//     en binnen 6 m (de projectie klopt: de twee bronnen leggen hetzelfde object op dezelfde plek).
// Gebruik: node scripts/world/stadsmeubilair_audit.mjs <OSM-packmap, bv. data/cache/_neu/province> [--strict]
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { wgsToWorld } from '../../game/js/rdnew.js';
import { createWaterIndex } from '../../game/js/waterindex.js';
import { loadData, decode, maakPlaatsingsfilter, DEDUP_M } from './gemeente_meubilair.mjs';

const dir = process.argv[2];
const strict = process.argv.includes('--strict');
if (!dir) { console.error('gebruik: stadsmeubilair_audit.mjs <packmap> [--strict]'); process.exit(1); }
const data = loadData();
const d = decode(data, (id) => 0);
const all = [...d.trees, ...d.lamps, ...d.shelters, ...d.containers];
let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
for (const p of all) { x0 = Math.min(x0, p[0]); y0 = Math.min(y0, p[1]); x1 = Math.max(x1, p[0]); y1 = Math.max(y1, p[1]); }
const W = (g) => g.map(([la, lo]) => wgsToWorld(la, lo));
const WIDTH = { motorway: 12, trunk: 10, primary: 8, secondary: 7, tertiary: 6, residential: 5.5, unclassified: 5.5, living_street: 5, service: 3.5, motorway_link: 6, trunk_link: 6, primary_link: 5, secondary_link: 5, tertiary_link: 5 };
const roads = [], buildings = [], waters = [], osmTrees = [], osmFurn = [];
for (const f of fs.readdirSync(dir).filter((n) => /^c.*\.json\.gz$/.test(n))) {
  const j = JSON.parse(zlib.gunzipSync(fs.readFileSync(path.join(dir, f))));
  for (const e of j.elements) {
    const t = e.tags || {};
    if (e.type === 'node' && e.lat !== undefined) {
      const [x, y] = wgsToWorld(e.lat, e.lon);
      if (x < x0 - 50 || x > x1 + 50 || y < y0 - 50 || y > y1 + 50) continue;
      if (t.natural === 'tree') osmTrees.push([x, y]);
      else if (t.highway === 'street_lamp') osmFurn.push({ k: 'lamp', p: [x, y] });
      else if (t.amenity === 'bench') osmFurn.push({ k: 'bench', p: [x, y] });
      else if (t.amenity === 'waste_basket') osmFurn.push({ k: 'bin', p: [x, y] });
      else if (t.amenity === 'recycling') osmFurn.push({ k: 'container', p: [x, y] });
      continue;
    }
    const rings = e.type === 'way' && e.g ? [e.g] : (e.members || []).filter((m) => m.role === 'outer' && m.g).map((m) => m.g);
    for (const g of rings) {
      if (g.length < 2) continue;
      const P = W(g);
      if (P[0][0] < x0 - 200 && P[P.length - 1][0] < x0 - 200) continue;
      if (t.highway && e.type === 'way') {
        const w = WIDTH[t.highway];
        if (w) roads.push({ pts: P, width: parseFloat(t.width) || w, cat: 'car', bridge: !!t.bridge, tunnel: !!t.tunnel });
        else if (['footway', 'cycleway', 'path', 'pedestrian'].includes(t.highway)) roads.push({ pts: P, width: 2, cat: 'foot', bridge: !!t.bridge, tunnel: !!t.tunnel });
      } else if (t.building && P.length > 3) buildings.push({ pts: P });
      else if ((t.natural === 'water' || t.waterway === 'riverbank') && P.length > 3) waters.push({ pts: P });
    }
  }
}
const water = createWaterIndex(waters);
const filter = maakPlaatsingsfilter({ roads, buildings, water });
const rapport = {};
function toets(naam, lijst, soort) {
  const r = { n: lijst.length, gebouw: 0, rijbaan: 0, water: 0 };
  for (const p of lijst) { const w = filter.reden(p[0], p[1], soort); if (w) r[w]++; }
  r.afgekeurd = r.gebouw + r.rijbaan + r.water;
  r.pct = +((100 * r.afgekeurd) / Math.max(1, r.n)).toFixed(2);
  rapport[naam] = r;
}
toets('bomen', d.trees, 'tree'); toets('lichtmasten', d.lamps, 'lamp'); toets('abri', d.shelters, 'shelter'); toets('containers', d.containers, 'bin');
toets('banken', d.play.filter((p) => p[2] === 0), 'bench'); toets('speeltoestellen', d.play.filter((p) => p[2] === 1), 'play');
// overlap met OSM
const G = new Map();
const key = (x, y) => Math.floor(x / 8) + ',' + Math.floor(y / 8);
for (const t of d.trees) { const k = key(t[0], t[1]); (G.get(k) || G.set(k, []).get(k)).push(t); }
function dichtste(x, y, grid, r) { let b = Infinity; for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) for (const t of grid.get((Math.floor(x / 8) + dx) + ',' + (Math.floor(y / 8) + dy)) || []) { const dd = Math.hypot(t[0] - x, t[1] - y); if (dd < b) b = dd; } return b; }
const overlap = { osmBomen: osmTrees.length, binnen2: 0, binnen6: 0 };
for (const [x, y] of osmTrees) { const b = dichtste(x, y, G, 6); if (b <= DEDUP_M) overlap.binnen2++; if (b <= 6) overlap.binnen6++; }
const lampG = new Map(); for (const l of d.lamps) { const k = key(l[0], l[1]); (lampG.get(k) || lampG.set(k, []).get(k)).push(l); }
overlap.osmLampen = osmFurn.filter((m) => m.k === 'lamp').length; overlap.lampBinnen2 = 0; overlap.lampBinnen6 = 0;
for (const m of osmFurn) if (m.k === 'lamp') { const b = dichtste(m.p[0], m.p[1], lampG, 6); if (b <= DEDUP_M) overlap.lampBinnen2++; if (b <= 6) overlap.lampBinnen6++; }
// dichtheid per vak van 1 km (de tegelgroei): de drukste tegel
const per = new Map();
for (const t of d.trees) { const k = Math.floor(t[0] / 1000) + ',' + Math.floor(t[1] / 1000); per.set(k, (per.get(k) || 0) + 1); }
const top = [...per.values()].sort((a, b) => b - a);
const tegels = { tegelsMetBomen: per.size, drukste: top[0], mediaan: top[Math.floor(top.length / 2)], gemiddeld: Math.round(top.reduce((a, b) => a + b, 0) / top.length) };
const uit = { bron: data.bron, aantallen: data.aantallen, omvang: { x: [Math.round(x0), Math.round(x1)], y: [Math.round(y0), Math.round(y1)] }, osmGelezen: { wegen: roads.length, gebouwen: buildings.length, water: waters.length }, positie: rapport, overlap, tegels };
console.log(JSON.stringify(uit, null, 1));
let fouten = 0;
// grenzen per soort: een container of bank staat vaak aan de kant van de straat, waar de OSM-hartlijn en de gedachte breedte naast zitten; het bouwfilter laat wat afvalt weg
const GRENS = { bomen: 4, lichtmasten: 10, abri: 12, containers: 25, banken: 15, speeltoestellen: 6 };
for (const [n, r] of Object.entries(rapport)) if (r.pct > GRENS[n]) { console.error(`FOUT ${n}: ${r.pct}% op gebouw, rijbaan of water (grens ${GRENS[n]}%)`); fouten++; }
if (overlap.osmBomen && overlap.binnen6 / overlap.osmBomen < 0.2) { console.error('FOUT: minder dan 20% van de OSM-bomen ligt binnen 6 m van een gemeenteboom: klopt de projectie?'); fouten++; }
if (strict && fouten) process.exit(1);
