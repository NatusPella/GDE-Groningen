// Dev-time fetch (never by the game): the municipal Groningen WFS layers (maps.groningen.nl, open data, CC BY 4.0) as GeoJSON in RD New.
// Only object locations and types; the raw files go to the cache folder (outside git), build_stadsmeubilair.mjs derives the compact file.
// Usage: node scripts/world/fetch_stadsmeubilair.mjs <cache dir>   (1 request per layer, <= 1 request/s, generic User-Agent)
import fs from 'node:fs';
import path from 'node:path';
const dir = process.argv[2];
if (!dir) { console.error('usage: fetch_stadsmeubilair.mjs <cache dir>'); process.exit(1); }
fs.mkdirSync(dir, { recursive: true });
const LAGEN = ['Bomen gemeente Groningen', 'Lichtmasten gemeente Groningen', 'Containers_Huisvuil', 'Containers_Glas', 'Containers_Papier', 'Containers_Textiel',
  'Speelplekken_gemeente_Groningen', 'Laadpalen_gemeente_Groningen', 'Verkeerslichten gemeente Groningen', 'Fonteinen_gemeente_Groningen', 'Bruggen_gemeente_Groningen', 'Bushaltes gemeente Groningen'];
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
for (const naam of LAGEN) {
  const u = new URL('https://maps.groningen.nl/geoserver/geo-data/ows');
  for (const [k, v] of Object.entries({ service: 'WFS', version: '1.0.0', request: 'GetFeature', outputFormat: 'application/json', srsName: 'EPSG:28992', maxFeatures: '1000000', typeName: 'geo-data:' + naam })) u.searchParams.set(k, v);
  const res = await fetch(u, { headers: { 'User-Agent': 'GDE-Groningen-dev/1.0' } });
  if (!res.ok) { console.error('HTTP', res.status, naam); process.exit(2); }
  const buf = Buffer.from(await res.arrayBuffer());
  fs.writeFileSync(path.join(dir, naam.replace(/ /g, '_') + '.json'), buf);
  console.log(naam, (buf.length / 1024).toFixed(0), 'kB');
  await sleep(1200);
}
