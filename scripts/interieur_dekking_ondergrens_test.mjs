// Ondergrens van de interieurdekking (opdracht eigenaar 19-12, "interieurs overal waar die passen"; epic #1150, #1555): per bouwtype het
// aandeel panden dat een interieur kan krijgen mag niet zakken onder de grens in scripts/interieur_dekking_ondergrens.json. De grenzen
// komen uit de meting op de echte wereld (docs/INTERIEUR-DEKKING.md) met een marge voor de steekproef.
//  - altijd: het grensbestand is geldig en elke grens staat met zijn meting in docs/INTERIEUR-DEKKING.md (de meting haalt de grens);
//  - met een wereld (GAME_WORLD=<map> of game/world met index-provincie.json): de audit draait (alleen lezen, steekproef 1 op 40) en elk
//    bouwtype met genoeg panden in de steekproef haalt zijn grens, en het totaal ook. Zonder wereld: dat deel SKIP.
// Draai: node scripts/interieur_dekking_ondergrens_test.mjs   (met wereld ca. 1 minuut)
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { findWorld } from './lib/worldlocator.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(here, '..');
let n = 0, bad = 0;
const ok = (c, m, info = '') => { n++; if (!c) { bad++; console.error('FAIL', m + (info ? ` (${info})` : '')); } };

const G = JSON.parse(fs.readFileSync(path.join(here, 'interieur_dekking_ondergrens.json'), 'utf8'));
ok(G.totaal > 0 && G.totaal <= 100, 'de grens voor het totaal is een percentage', String(G.totaal));
const doc = fs.readFileSync(path.join(ROOT, 'docs', 'INTERIEUR-DEKKING.md'), 'utf8');
for (const [type, floor] of Object.entries(G.perType)) {
  ok(floor >= 0 && floor <= 100, `${type}: de grens is een percentage`, String(floor));
  const row = doc.split('\n').find((l) => l.startsWith(`| ${type} |`));
  ok(!!row, `${type}: staat in docs/INTERIEUR-DEKKING.md`);
  if (row) {
    const pct = Number((row.split('|')[4] || '').replace('%', '').replace(',', '.').trim());
    ok(Number.isFinite(pct) && pct >= floor, `${type}: de gemeten dekking in de doc haalt de grens`, `${pct} < ${floor}`);
  }
}

const world = findWorld(ROOT) || path.join(ROOT, 'desktop', 'build', 'game', 'world'); // ook een releasebouw (desktop/build) en GDE_GAME_DIR tellen mee
if (!fs.existsSync(path.join(world, 'index-provincie.json'))) {
  console.log('SKIP het wereld-deel: geen GAME_WORLD of game/world met index-provincie.json');
} else {
  const out = path.join(os.tmpdir(), `gde-dekking-${process.pid}.json`);
  const r = spawnSync(process.execPath, [path.join(here, 'interieur_dekking_audit.mjs'), `--world=${world}`, `--sample=${G.steekproef || 40}`, `--out=${out}`], { encoding: 'utf8', timeout: 20 * 60 * 1000 });
  ok(r.status === 0 && fs.existsSync(out), 'de audit draait op de wereld', (r.stderr || '').slice(0, 300));
  if (fs.existsSync(out)) {
    const res = JSON.parse(fs.readFileSync(out, 'utf8'));
    fs.rmSync(out, { force: true });
    ok(res.aandeel >= G.totaal, `totaal: ${res.aandeel}% van de panden kan een interieur krijgen (grens ${G.totaal}%)`);
    for (const [type, floor] of Object.entries(G.perType)) {
      const t = res.perType.find((x) => x.type === type);
      if (!t || (t.sampled || 0) + (t.poiN || 0) < (G.minSteekproef || 20)) continue; // te weinig gemeten om te keuren
      ok(t.rate >= floor, `${type}: ${t.rate}% betreedbaar (grens ${floor}%)`);
    }
  }
}

if (bad) { console.error(`interieur_dekking_ondergrens_test: ${bad} van ${n} controles faalden`); process.exit(1); }
console.log(`interieur_dekking_ondergrens_test: ${n} controles ok`);
