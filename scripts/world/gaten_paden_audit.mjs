// Liggen de watergaten van vaarnet_fixes.json over een pad op maaiveld? (F3y, #1460, gevonden met de spelbot in M14: de auto viel
// bij (22813, -13624) in Delfzijl van het fietspad langs de Langelaan in een "gat" dat de kaart daar niet heeft)
// Elk stuk water dat het vaarnet toevoegt (links, gaten, verbindingen, sluisgaten, zee) is een rechthoek. Ligt er een weg op maaiveld
// in (geen brug, geen tunnel, geen dek) op een plek waar de kaart zelf geen water heeft, dan is daar een dam of een duiker: de weg
// loopt eroverheen, het water eronderdoor. De rechthoek maakt er water van, en wie daar loopt, fietst of rijdt valt erin. Hier tellen
// fiets- en voetpaden; autowegen (bij een brug vaak de oprit naast het dek) staan alleen als getal in de uitvoer en zijn niet nagelopen.
// De gaten, verbindingen en sluisgaten maakt vaarnet.mjs --fixes en die houden een pad vrij (Raster.opPad, vrijeStukken); die tellen.
// De zee (een verbinding door de dijk naar de kust, bewust) en de links (met de hand) staan er alleen ter informatie bij.
//   node scripts/world/gaten_paden_audit.mjs [--world=<map>] [--max=0] [--verbose]
// Leest de tegels van game/world, GAME_WORLD of --world. Zonder wereld: SKIP. Exit 1 boven --max getelde rechthoeken met een pad.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { leesTegelRijen, heeftTegels } from '../lib/tegelrijen.mjs';
import { gatPolygon, linkPolygon } from '../../game/js/vaarnet.js';
import { padenIndex } from '../lib/padenindex.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const arg = (k, d) => { const a = process.argv.find((v) => v.startsWith(`--${k}=`)); return a ? a.slice(k.length + 3) : d; };
const verbose = process.argv.includes('--verbose');
const dir = path.resolve(arg('world', process.env.GAME_WORLD || path.join(ROOT, 'game', 'world')));
if (!heeftTegels(dir)) { console.log('SKIP gaten_paden_audit: geen wereld in ' + dir); process.exit(0); }
const fixes = JSON.parse(fs.readFileSync(path.join(ROOT, 'game', 'vaarnet_fixes.json'), 'utf8'));
const rows = await leesTegelRijen(dir);
const paden = padenIndex(rows.roads, rows.water);

let totaal = 0, geraakt = 0, autoweg = 0, info = 0;
const TELT = new Set(['gaten', 'verbindingen', 'sluisgaten']);
const perLijst = [], worst = [];
const lijsten = [
  ['links', fixes.links, linkPolygon],
  ['gaten', fixes.gaten, gatPolygon],
  ['verbindingen', fixes.verbindingen, gatPolygon],
  ['sluisgaten', fixes.sluisgaten, gatPolygon],
  ['zee', (fixes.zee || []).filter((g) => g[2] <= 1000), gatPolygon],
];
for (const [naam, lijst, poly] of lijsten) {
  let n = 0, hit = 0;
  (lijst || []).forEach((g, i) => {
    n++;
    const P = poly(g), d = paden.droog(P);
    if (d.auto) autoweg++;
    if (!d.pad) return;
    hit++;
    worst.push({ lijst: naam, i, x: Math.round(g.from ? g.from[0] : g[0]), y: Math.round(g.from ? g.from[1] : g[1]), meter: d.pad, wegen: d.namen.slice(0, 3) });
  });
  totaal += n;
  if (TELT.has(naam)) geraakt += hit; else info += hit;
  perLijst.push(`${naam} ${hit}/${n}`);
}
worst.sort((a, b) => b.meter - a.meter);
console.log(`gaten_paden_audit: ${totaal} waterstukken, ${geraakt} gaten, verbindingen of sluisgaten leggen water op een fiets- of voetpad op maaiveld waar de kaart droog is (plus ${info} zee en links, ter informatie) [${perLijst.join(', ')}]; ${autoweg} over een autoweg (telt niet)`);
for (const r of worst.filter((q) => verbose || TELT.has(q.lijst)).slice(0, verbose ? 80 : 12)) console.log('  ', JSON.stringify(r));
process.exit(geraakt > Number(arg('max', 0)) ? 1 : 0);
