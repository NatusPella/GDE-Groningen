// Akkerplek-audit (percelen-29-11): ligt het werkveld van elk verhaal- en kooppercelen op de echte kaart vrij van water, sloot, weg en gebouw?
// Meet voor de vaste percelen (percelen.js: start, koop, huur, schenking) en een steekproef uit de bezitindex (bezit-percelen.json): de plek die het
// spel kiest (vindAkker, met de zoekstralen van boerderijwereld.js zoekVeld) over meerdere zaden, exact gekeurd met fieldsite.js.
// Elk perceel met zijn eigen maat (werkgang.veldMaat, #1476): een groot perceel heeft meer en langere rijen en heeft dus een grotere vrije plek nodig.
//   node scripts/world/field_site_audit.mjs [--world=<map>] [--seeds=12] [--sample=120] [--strict] [--json]
// Zonder wereld: SKIP. --strict: afsluiten met 1 als een gekozen plek water, weg of gebouw raakt, of als een perceel geen plek krijgt.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import '../node3d.mjs';
import { findWorld } from '../lib/worldlocator.mjs';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const arg = (k, d) => { const a = process.argv.find((x) => x.startsWith(`--${k}=`)); return a ? a.slice(k.length + 3) : d; };
const WORLD = arg('world', '') ? path.resolve(arg('world', '')) : (process.env.GDE_WORLD || findWorld(ROOT));
const SEEDS = Number(arg('seeds', 12)), SAMPLE = Number(arg('sample', 120));
const STRICT = process.argv.includes('--strict'), JSON_OUT = process.argv.includes('--json');
if (!WORLD || !fs.existsSync(path.join(WORLD, 'index-provincie.json'))) { console.log('SKIP: geen wereld (index-provincie.json)'); process.exit(0); }

const PC = await import('../../game/js/percelen.js');
const { wgsToWorld } = await import('../../game/js/rdnew.js');
const { vindAkker } = await import('../../game/js/sidejob_bieten.js');
const { fieldConflicts } = await import('../../game/js/fieldsite.js');
const { veldMaat } = await import('../../game/js/werkgang.js');
const { loadFieldMap } = await import('../lib/fieldworld.mjs');

// de zoekstralen van boerderijwereld.js zoekVeld
const STRALEN = (id) => (id === PC.START_PERCEEL ? [140, 220, 320, 450] : [0, 70, 150, 260, 380, 520, 700, 950, 1300]);
const lcg = (seed) => { let s = (seed * 2654435761) >>> 0; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; };

const targets = [];
for (const p of [...PC.PERCELEN, ...PC.SCHENK_PERCELEN]) { const [x, y] = wgsToWorld(p.lat, p.lon); targets.push({ id: p.id, naam: p.naam, x, y, vast: true, maat: veldMaat(p.ha) }); }
const bz = JSON.parse(fs.readFileSync(path.join(WORLD, 'bezit-percelen.json'), 'utf8'));
const rows = (bz.rows || []).filter((r) => r[4] === 1 || r[4] === 0 || r[4] === 2);
for (let i = 0; i < Math.min(SAMPLE, rows.length); i++) { const r = rows[Math.floor((i * rows.length) / SAMPLE)]; targets.push({ id: r[0], naam: r[0], x: r[1], y: r[2], vast: false, maat: veldMaat(r[3] / 100) }); }   // parcelindex.js: r[3] is ha x 100
const { map, counts } = loadFieldMap(WORLD, targets, 1200);

const res = [];
for (const t of targets) {
  let ok = 0, geen = 0; const bad = { water: 0, road: 0, building: 0 }; let maxD = 0;
  for (let s = 0; s < SEEDS; s++) {
    const a = vindAkker(map, t, STRALEN(t.id), lcg(s + 1), t.maat);
    if (!a) { geen++; continue; }
    const c = fieldConflicts(map, a.center, a.angle, { pad: 0, maat: t.maat });
    maxD = Math.max(maxD, Math.hypot(a.center.x - t.x, a.center.y - t.y));
    if (c.water + c.road + c.building === 0) ok++; else { if (c.water) bad.water++; if (c.road) bad.road++; if (c.building) bad.building++; }
  }
  res.push({ id: t.id, vast: t.vast, maat: `${t.maat.rijen}x${t.maat.len}`, seeds: SEEDS, ok, geen, ...bad, maxAfstand: Math.round(maxD) });
}
const fout = res.filter((r) => r.water + r.road + r.building > 0), geen = res.filter((r) => r.geen > 0);
if (JSON_OUT) console.log(JSON.stringify({ counts, res }, null, 1));
else {
  console.log(`wereld ${WORLD}: ${counts.tiles} tegels, ${counts.water} water, ${counts.roads} wegen, ${counts.buildings} gebouwen`);
  for (const r of res.filter((x) => x.vast)) console.log(`  ${r.id.padEnd(18)} ${r.maat.padEnd(6)} ok ${r.ok}/${r.seeds}  water ${r.water} weg ${r.road} gebouw ${r.building}  geen plek ${r.geen}  tot ${r.maxAfstand} m`);
  const bz = res.filter((x) => !x.vast);
  console.log(`steekproef bezit: ${bz.length} percelen, ${bz.filter((r) => r.maat !== '4x100').length} met een andere maat dan 4x100, ${bz.filter((r) => r.geen > 0).length} met een zaad zonder plek`);
  console.log(`TOTAAL: ${res.length} percelen x ${SEEDS} zaden; met water ${res.filter((r) => r.water).length}, weg ${res.filter((r) => r.road).length}, gebouw ${res.filter((r) => r.building).length}; zonder plek ${geen.length}`);
}
if (STRICT && (fout.length || res.some((r) => r.vast && r.geen > 0))) process.exit(1);
