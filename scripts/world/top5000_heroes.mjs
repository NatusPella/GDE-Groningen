// De hero-lijsten van de andere v077-takken als uitsluitlijst voor de top 5000 (docs/TOP5000-GEBOUWEN.md, "Dubbele dekking").
// Leest de documenten met `git show <tak>:<pad>` (alleen lezen, niets samenvoegen) en haalt er de sleutels uit zoals het gebouwregister
// (ADR 0090) ze spelt: BAG-pand-id (16 cijfers), OSM-way-id, en voor de stations de plek op de kaart (een station zonder pand-id).
// Schrijft scripts/world/top5000_heroes.json; top5000_selectie.mjs sluit die panden uit en scripts/top5000_test.mjs toetst dat er geen
// enkel lijstpand op een van die sleutels of plekken valt. Een tak die er (nog) niet is, wordt overgeslagen en staat in "ontbreekt".
// Gebruik: node scripts/world/top5000_heroes.mjs
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const OUT = path.join(ROOT, 'scripts', 'world', 'top5000_heroes.json');
// tak, document, soort: 'pand' (sleutels uit de tabellen) of 'station' (de kaartplek van elk station met een gebouwd stuk)
export const BRONNEN = [
  ['v077-x-hero-stad2', 'docs/LANDMARKS-HERO-STAD2.md', 'pand'],
  ['v077-x-hero-steden', 'docs/LANDMARKS-HERO-STEDEN.md', 'pand'],
  ['v077-x-landmarks3', 'docs/LANDMARKS-STAD-3.md', 'pand'],
  ['v077-x-hero-provincie', 'docs/LANDMARKS-HERO-PROVINCIE.md', 'pand'],
  ['v077-x-hero-erfgoed', 'docs/LANDMARKS-HERO-ERFGOED.md', 'pand'],
  ['v077-x-stations', 'docs/STATIONS-HERO.md', 'station'],
];
// een stationsgebouw staat niet op de kaartplek van het station (die ligt op het perron): binnen deze straal geen OV-pand in de lijst,
// en binnen de kleine straal helemaal geen lijstpand
export const STATION_R = { ov: 150, alles: 30 };

// Haalt de sleutels uit een markdown-document. Puur (tekst in, sleutels uit), zodat de test hem kan toetsen.
export function sleutelsUit(md, soort = 'pand') {
  const bag = new Set(), osm = new Set(), plek = [];
  let kop = null;
  for (const line of md.split(/\r?\n/)) {
    for (const m of line.matchAll(/(?<!\d)(\d{16})(?!\d)/g)) bag.add(m[1]);
    for (const m of line.matchAll(/\bway\/(\d{4,11})\b/g)) osm.add(m[1]);
    for (const m of line.matchAll(/\bOSM(?:-way)?:? (\d{5,11})\b/g)) osm.add(m[1]);
    if (!line.startsWith('|')) { kop = null; continue; }
    const cells = line.split('|').slice(1, -1).map((c) => c.trim());
    if (cells.every((c) => /^:?-{3,}:?$/.test(c))) continue;
    if (!kop) { kop = cells.map((c) => c.toLowerCase()); continue; }
    cells.forEach((c, i) => {
      const h = kop[i] || '';
      // een kolom met OSM in de kop: elk getal van 5 tot 11 cijfers is een way-id (de 16 cijfers ernaast zijn BAG)
      if (/osm/.test(h)) for (const m of c.matchAll(/(?<!\d)(\d{5,11})(?!\d)/g)) osm.add(m[1]);
      if (soort === 'station' && /kaart/.test(h)) {
        const m = /^(-?\d+(?:\.\d+)?), (-?\d+(?:\.\d+)?)$/.exec(c);
        // alleen een station waar iets gebouwd is (status "gebouwd" of een bestaand hero-stationsgebouw)
        if (m && cells.some((q) => /gebouwd|hero/i.test(q))) plek.push({ naam: cells[0], x: Number(m[1]), y: Number(m[2]) });
      }
    });
  }
  return { bag: [...bag].sort(), osm: [...osm].sort((a, b) => a - b), plek };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const out = { v: 1, bron: 'de hero-documenten van de v077-takken (git show), scripts/world/top5000_heroes.mjs', stationStraal: STATION_R, bronnen: [], ontbreekt: [] };
  for (const [tak, doc, soort] of BRONNEN) {
    let md;
    try { md = execFileSync('git', ['show', `${tak}:${doc}`], { cwd: ROOT, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }); } catch { out.ontbreekt.push(`${tak}:${doc}`); continue; }
    const k = sleutelsUit(md, soort);
    out.bronnen.push({ tak, doc, soort, ...k });
    console.log(`${tak}: ${k.bag.length} BAG, ${k.osm.length} OSM, ${k.plek.length} plekken`);
  }
  fs.writeFileSync(OUT, JSON.stringify(out, null, 1) + '\n');
  console.log(`geschreven: ${path.relative(ROOT, OUT)}${out.ontbreekt.length ? `; ontbreekt: ${out.ontbreekt.join(', ')}` : ''}`);
}
