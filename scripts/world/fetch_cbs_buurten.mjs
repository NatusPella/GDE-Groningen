// Dev-time fetch (never by the game): CBS Wijk- en Buurtkaart 2024 via PDOK (open, CC-BY 4.0), the buurten of the province box.
// Aggregated figures per buurt only. Raw pages go to data/cache/cbs (outside git); derive with scripts/world/build_buurtprofielen.mjs.
// Usage: node scripts/world/fetch_cbs_buurten.mjs <cache dir>   (<= 1 request/s, generic User-Agent)
import fs from 'node:fs';
import path from 'node:path';
const dir = process.argv[2];
if (!dir) { console.error('usage: fetch_cbs_buurten.mjs <cache dir>'); process.exit(1); }
fs.mkdirSync(dir, { recursive: true });
const BASE = 'https://api.pdok.nl/cbs/wijken-en-buurten-2024/ogc/v1/collections/buurten/items';
let url = `${BASE}?f=json&limit=100&bbox=6.15,52.83,7.25,53.57`;
let n = 0;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
while (url) {
  const res = await fetch(url, { headers: { 'User-Agent': 'GDE-Groningen-dev/1.0' } });
  if (!res.ok) { console.error('HTTP', res.status, url); process.exit(2); }
  const j = await res.json();
  fs.writeFileSync(path.join(dir, `buurten_${String(n).padStart(3, '0')}.json`), JSON.stringify(j));
  n++;
  const next = (j.links || []).find((l) => l.rel === 'next');
  url = next ? next.href : null;
  console.log('page', n, j.features.length);
  await sleep(1100);
}
console.log('klaar', n, 'paginas');
