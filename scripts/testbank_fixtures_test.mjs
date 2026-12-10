// Regressietest van de keuring van de coöp-testbank (borging, #1460): elke fixture in scripts/coop/fixtures/*.json.gz is een
// echte run (events, context en uitslag; gemaakt met testbank.mjs --bewaar-fixture of scripts/coop/fixture_maak.mjs). De
// keuring (scripts/coop/testbank_keuring.mjs) moet daarop precies dezelfde uitslag geven, zonder Electron, in seconden. Daarnaast
// per groene fixture een tegenproef: zonder de events van de gast, of met de run na de helft afgekapt, moet de keuring rood zijn,
// anders keurt hij niets. Geen fixtures: SKIP.
// Draaien: node scripts/testbank_fixtures_test.mjs [--toon]
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';
import { keurRun, schoonFixture, FIXTURE_SCHEMA } from './coop/testbank_keuring.mjs';

const MAP = path.join(path.dirname(fileURLToPath(import.meta.url)), 'coop', 'fixtures');
const toon = process.argv.includes('--toon');
const bestanden = fs.existsSync(MAP) ? fs.readdirSync(MAP).filter((n) => n.endsWith('.json.gz')).sort() : [];

// schoonFixture haalt machinepaden weg (geen gebruikersnaam in git) en laat de rest staan
{
  // 'user' als naam: repo_thuispad_test laat die placeholder door, een echte gebruikersnaam niet
  const s = schoonFixture({ a: 'zie C:\\Users\\user\\gde\\x.png en /home/user/y', b: [1, 'ok'], c: { d: 'D:/werk/z' } });
  assert.equal(s.a, 'zie <pad> en <pad>');
  assert.deepEqual(s.b, [1, 'ok']);
  assert.equal(s.c.d, '<pad>');
}

if (!bestanden.length) { console.log('SKIP testbank_fixtures_test: geen fixtures in scripts/coop/fixtures'); process.exit(0); }

const zelfde = (a, b) => JSON.stringify([...a].sort()) === JSON.stringify([...b].sort());
let n = 0;
for (const f of bestanden) {
  const fx = JSON.parse(zlib.gunzipSync(fs.readFileSync(path.join(MAP, f))).toString('utf8'));
  assert.equal(fx.schema, FIXTURE_SCHEMA, `${f}: schema`);
  for (const k of ['suite', 'E', 'ctx', 'verwacht']) assert.ok(fx[k], `${f}: ${k} ontbreekt`);
  const t0 = Date.now();
  const u = keurRun(fx);
  if (toon) console.log(f, JSON.stringify(u, null, 1));
  const opnieuw = `opnieuw opnemen na een bewuste wijziging van de keuring: node scripts/coop/fixture_maak.mjs --van=<runmap>${fx.verwacht.problems.length ? ' --ook-rood' : ''} (of een nieuwe groene run met testbank.mjs --bewaar-fixture)`;
  if (fx.verwacht.problems.length) {
    // een rode fixture (tegenvoorbeeld) moet rood blijven; andere woorden zijn een melding, geen fout (de keuring mag zijn teksten verbeteren)
    assert.ok(u.problems.length > 0, `${f}: deze run was rood, maar de keuring keurt hem nu groen.\n  verwacht: ${JSON.stringify(fx.verwacht.problems)}\n  ${opnieuw}`);
    if (!zelfde(u.problems, fx.verwacht.problems)) console.log(`let op ${f}: nog rood, maar met andere problemen (${u.problems.length} in plaats van ${fx.verwacht.problems.length}); ${opnieuw}`);
  } else assert.deepEqual(u.problems, [], `${f}: deze run was groen, maar de keuring vindt nu problemen (keuring strenger geworden of kapot?).\n  ${opnieuw}`);
  if (!fx.verwacht.problems.length) {
    // tegenproef 1: de gast was er niet (lege events) -> rood
    if (fx.gasten > 0) assert.ok(keurRun({ ...fx, E: { ...fx.E, gast: [] } }).problems.length > 0, `${f}: zonder events van de gast keurt de keuring de run nog groen`);
    // tegenproef 2: de run hield halverwege op (host en gast afgekapt, zonder 'einde') -> rood
    const half = (lijst) => (lijst || []).slice(0, Math.floor((lijst || []).length / 2)).filter((e) => e.type !== 'einde');
    const E2 = Object.fromEntries(Object.entries(fx.E).map(([k, v]) => [k, half(v)]));
    assert.ok(keurRun({ ...fx, E: E2 }).problems.length > 0, `${f}: een run die halverwege ophield, keurt de keuring nog groen`);
  }
  console.log(`ok ${f}: ${fx.suite} (${fx.route}, ${fx.gasten} gast(en)), ${fx.verwacht.problems.length} probleem(en) verwacht, ${Date.now() - t0} ms`);
  n++;
}
console.log(`testbank_fixtures_test: ${n} fixture(s) opnieuw gekeurd, alles gelijk`);
