// Wendakker-audit (S13, kwaliteitsronde 0.70): hoeveel ruimte heeft een trekker om aan het eind van een rij te keren voordat hij het water
// (een sloot) raakt? In de live boerentest (S2, #1476) reed de trekker van de host ~6 m voorbij het einde van een rij van De Zonnehoek een
// sloot in. Meet voor de vaste percelen de plek die het spel kiest (vindAkker, zoekstralen van boerderijwereld.js) over meerdere zaden: de
// kleinste afstand van een rijeinde, recht vooruit en in een keerboog, tot het water.
//   node scripts/world/wendakker_audit.mjs [--world=<map>] [--seeds=12] [--min=<m>] [--strict]
// --strict: afsluiten met 1 als een gekozen plek minder dan --min meter (standaard KEER_RUIMTE uit fieldsite.js) keerruimte heeft.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import '../node3d.mjs';
import { findWorld } from '../lib/worldlocator.mjs';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const arg = (k, d) => { const a = process.argv.find((x) => x.startsWith(`--${k}=`)); return a ? a.slice(k.length + 3) : d; };
const WORLD = arg('world', '') ? path.resolve(arg('world', '')) : (process.env.GDE_WORLD || findWorld(ROOT));
const SEEDS = Number(arg('seeds', 12)), STRICT = process.argv.includes('--strict');
if (!WORLD || !fs.existsSync(path.join(WORLD, 'index-provincie.json'))) { console.log('SKIP: geen wereld (index-provincie.json)'); process.exit(0); }

const PC = await import('../../game/js/percelen.js');
const { wgsToWorld } = await import('../../game/js/rdnew.js');
const { vindAkker } = await import('../../game/js/sidejob_bieten.js');
const { akkerRijen } = await import('../../game/js/bietenrules.js');
const FS = await import('../../game/js/fieldsite.js');
const { isInWater } = await import('../../game/js/util.js');
const { loadFieldMap } = await import('../lib/fieldworld.mjs');
const MIN = Number(arg('min', FS.KEER_RUIMTE ?? 0));

const STRALEN = (id) => (id === PC.START_PERCEEL ? [140, 220, 320, 450] : [0, 70, 150, 260, 380, 520, 700, 950, 1300]);
const lcg = (seed) => { let s = (seed * 2654435761) >>> 0; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; };

// De keerruimte aan één rijeinde: hoe ver kan de trekker voorbij het einde (recht door, en 3,5 m opzij naar de volgende rij) zonder water.
function keerRuimte(map, r) {
  let best = 99;
  for (const opzij of [-3.5, 0, 3.5]) {
    for (let d = 0; d <= 30; d += 0.5) {
      const x = r.bx + r.ux * d - r.uy * opzij, y = r.by + r.uy * d + r.ux * opzij;
      if (isInWater(map, x, y)) { best = Math.min(best, d); break; }
    }
  }
  return best;
}
const targets = [];
for (const p of [...PC.PERCELEN, ...PC.SCHENK_PERCELEN]) { const [x, y] = wgsToWorld(p.lat, p.lon); targets.push({ id: p.id, naam: p.naam, x, y }); }
const { map } = loadFieldMap(WORLD, targets, 1200);
let slecht = 0;
for (const t of targets) {
  let min = 99, geen = 0;
  for (let s = 0; s < SEEDS; s++) {
    const a = vindAkker(map, t, STRALEN(t.id), lcg(s + 1));
    if (!a) { geen++; continue; }
    for (const r of akkerRijen(a.center, a.angle)) {
      min = Math.min(min, keerRuimte(map, r));
      const terug = { bx: r.ax, by: r.ay, ux: -r.ux, uy: -r.uy }; // het begin van de rij is het einde van de vorige
      min = Math.min(min, keerRuimte(map, terug));
    }
  }
  if (min < MIN) slecht++;
  console.log(`${String(t.id).padEnd(14)} ${String(t.naam || '').padEnd(28)} keerruimte min ${min >= 99 ? '>30' : min.toFixed(1)} m${geen ? `, ${geen}x geen plek` : ''}${min < MIN ? '  TE KRAP' : ''}`);
}
console.log(`wendakker_audit: ${targets.length} percelen, ${slecht} met minder dan ${MIN} m keerruimte`);
if (STRICT && slecht) process.exit(1);
