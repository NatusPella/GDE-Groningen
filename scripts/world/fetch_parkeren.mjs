// Ontwikkeltijd-ophaal (nooit door het spel): de parkeerlagen van de gemeente Groningen (maps.groningen.nl, WFS, open data, CC BY 4.0)
// als GeoJSON in RD New. Alleen geometrie en parkeerregels; de ruwe bestanden gaan naar de cachemap (buiten git),
// build_parkeren.mjs maakt er game/data/parkeren_groningen.json.gz van.
// Gebruik: node scripts/world/fetch_parkeren.mjs <cachemap>     (1 verzoek per laag, <= 1 verzoek per 2 s, generieke User-Agent)
import fs from 'node:fs';
import path from 'node:path';
const dir = process.argv[2];
if (!dir) { console.error('gebruik: fetch_parkeren.mjs <cachemap>'); process.exit(1); }
fs.mkdirSync(dir, { recursive: true });
export const LAGEN = ['Parkeervakken gemeente Groningen', 'Parkeerzones gemeente Groningen', 'Schilwijk parkeren gemeente Groningen', 'Parkeerautomaten gemeente Groningen'];
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
for (const naam of LAGEN) {
  const u = new URL('https://maps.groningen.nl/geoserver/geo_info/ows');
  for (const [k, v] of Object.entries({ service: 'WFS', version: '1.0.0', request: 'GetFeature', outputFormat: 'application/json', srsName: 'EPSG:28992', maxFeatures: '1000000', typeName: 'geo_info:' + naam })) u.searchParams.set(k, v);
  const res = await fetch(u, { headers: { 'User-Agent': 'GDE-Groningen-dev/1.0' } });
  if (!res.ok) { console.error('HTTP', res.status, naam); process.exit(2); }
  const buf = Buffer.from(await res.arrayBuffer());
  fs.writeFileSync(path.join(dir, naam.replace(/ /g, '_') + '.json'), buf);
  console.log(naam, (buf.length / 1024).toFixed(0), 'kB');
  await sleep(2000);
}
