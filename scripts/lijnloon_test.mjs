// Het loon van de lijndienst (game/js/lijnloon.js, kwaliteitsronde 0.70 S4b, #1481) naast de S1-norm (scripts/lib/economiesim.mjs NORM:
// actief spel €1.500-2.500 per uur, plafond €3.000). Puur met een synthetische lijn; met de echte lijnen (game/world/provincie-bus.json
// of GAME_WORLD) ook over elke rit van hooguit acht haltes zoals sidejob_lijn.js die plant.
//   node scripts/lijnloon_test.mjs [--tabel]
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { NORM, bijbaanLoon } from './lib/economiesim.mjs';
import { lijnBasis, geplandeDuur } from '../game/js/lijnloon.js';
import { buildTimetable, stopExchange, tripScore } from '../game/js/busservice.js';
import { prepareLines } from '../game/js/busroutes.js';

const HIER = path.dirname(fileURLToPath(import.meta.url));
const VOLGENDE = 1.6, START_HALTE = 9;
let z = 7; const rng = () => ((z = (z * 16807) % 2147483647) / 2147483647);
// een goede rit: alles op tijd, geen harde remmen, tevreden reizigers; per uur met de eerste halte en de pauze tot de volgende rit
function perUur(table, { share = 1, hard = 0 } = {}) {
  let on = 0, p = 0;
  for (let i = 0; i < table.length; i++) { const ex = stopExchange(rng, { index: i, count: table.length, onBoard: on }); on = on - ex.alight + ex.board; p += ex.board; }
  const n = table.length - 1, opTijd = Math.round(n * share);
  const score = tripScore({ passengers: p, deltas: table.slice(1).map((_, i) => (i < opTijd ? 0 : 40)), hardBrakes: hard, satisfaction: 95 });
  return (bijbaanLoon(lijnBasis(score, table), score.perfect ? 15 : 0) * 3600) / (geplandeDuur(table) + START_HALTE + VOLGENDE);
}
const lijn = (km, haltes) => ({ ref: 't', stops: Array.from({ length: haltes }, (_, i) => ({ s: (i * km * 1000) / (haltes - 1) })) });
let n = 0;

// 1. de duur telt: een rit van 8 haltes over 2 km en over 10 km zitten allebei in de norm (eerst: €2.300 tegen €630 per uur)
const kort = perUur(buildTimetable(lijn(2, 8))), lang = perUur(buildTimetable(lijn(10, 8)));
assert.ok(kort >= NORM.actief[0] && kort <= NORM.plafond, `korte rit €${Math.round(kort)}/u`);
assert.ok(lang >= NORM.actief[0] && lang <= NORM.plafond, `lange rit €${Math.round(lang)}/u`);
n += 2;
// 2. netjes rijden loont: te laat en hard remmen geeft minder dan een perfecte rit
const t = buildTimetable(lijn(4, 8));
assert.ok(perUur(t, { share: 0.4, hard: 4 }) < perUur(t) * 0.75, 'een slordige rit betaalt duidelijk minder');
n++;
// 3. de geplande duur, niet de echte: stilstaan bij de eindhalte levert niets op (lijnBasis kent alleen de dienstregeling)
assert.equal(geplandeDuur(t), t[t.length - 1].arrive - t[0].arrive);
assert.equal(geplandeDuur([]), 0);
assert.ok(lijnBasis({ share: 1, smooth: 1, pay: 0 }, []) === 0 && lijnBasis(null, t) > 0, 'zonder rit geen loon, zonder score de volle dienst');
n += 3;

// 4. de echte lijnen: elke rit van hooguit acht haltes (sidejob_lijn.js MAX_STOPS) in beide richtingen
const bron = [process.env.GAME_WORLD && path.join(process.env.GAME_WORLD, 'provincie-bus.json'), path.join(HIER, '../game/world/provincie-bus.json'), path.join(HIER, '../../../../game/world/provincie-bus.json')].find((f) => f && fs.existsSync(f));
if (!bron) console.log('lijnloon_test: geen provincie-bus.json, de echte lijnen overgeslagen');
else {
  const lijnen = prepareLines(JSON.parse(fs.readFileSync(bron, 'utf8')).bus);
  const uur = [];
  for (const l of lijnen) for (const dir of [1, -1]) {
    const full = buildTimetable(l, { dir });
    for (let f = 0; f + 2 < full.length; f += 8) {
      const deel = full.slice(f, f + 8), a0 = deel[0].arrive;
      uur.push(perUur(deel.map((r) => ({ ...r, arrive: r.arrive - a0, depart: r.depart - a0 }))));
    }
  }
  uur.sort((a, b) => a - b);
  const q = (p) => Math.round(uur[Math.floor(p * (uur.length - 1))]);
  if (process.argv.includes('--tabel')) console.log(`ritten ${uur.length}: min ${q(0)}, p10 ${q(0.1)}, mediaan ${q(0.5)}, p90 ${q(0.9)}, max ${q(1)} euro per uur`);
  assert.ok(uur.length > 100, 'genoeg ritten');
  assert.ok(q(0) >= NORM.bijbaanMin, `de slechtste rit €${q(0)}/u onder de bijbaannorm`);
  assert.ok(q(1) <= NORM.plafond, `de beste rit €${q(1)}/u boven het plafond`);
  assert.ok(q(0.1) >= NORM.actief[0] && q(0.9) <= NORM.actief[1], `p10-p90 €${q(0.1)}-${q(0.9)}/u buiten de norm`);
  n += 4;
}
console.log(`lijnloon_test: ${n} controles ok`);
