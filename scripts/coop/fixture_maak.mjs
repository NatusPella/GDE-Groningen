// Maakt van een testbank-runmap een fixture voor scripts/testbank_fixtures_test.mjs (borging, #1460).
//   node scripts/coop/fixture_maak.mjs --van=<runmap> [--uit=<pad.json.gz>] [--ook-rood]
// De runmap is de --out van scripts/coop/testbank.mjs: <venster>/events.jsonl per venster en result.json. Sinds de borging
// schrijft de testbank ook ctx.json (de context van de keuring); bij een oudere run zonder ctx.json bouwt dit script de
// context uit result.json na (genoeg voor de suites zonder nep-tracker of headless gasten) en zegt dat. Standaard alleen een
// groene run (result.json zonder problemen én de keuring hier ook groen); --ook-rood bewaart ook een rode run, als
// tegenvoorbeeld: de test eist dan dat de keuring dezelfde problemen blijft vinden.
// Exitcodes: 0 bewaard, 1 niet bewaard (rood of keuring wijkt af), 2 verkeerd gebruik.
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { testbankContext } from './testbank_check.mjs';
import { keurRun, maakFixture } from './testbank_keuring.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
export const FIXTURE_MAP = path.join(HERE, 'fixtures');
const VENSTERS = ['host', 'gast', 'gast2', 'gast3'];

export const leesEvents = (f) => (fs.existsSync(f) ? fs.readFileSync(f, 'utf8').split(/\r?\n/).filter(Boolean).map((l) => { try { return JSON.parse(l); } catch (e) { return null; } }).filter(Boolean) : []);

/** Leest een runmap: { suite, route, gasten, mock, E, ctx, result, nagebouwd }. */
export function leesRun(dir) {
  const result = JSON.parse(fs.readFileSync(path.join(dir, 'result.json'), 'utf8'));
  const E = Object.fromEntries(VENSTERS.map((v) => [v, leesEvents(path.join(dir, v, 'events.jsonl'))]));
  const ctxPad = path.join(dir, 'ctx.json');
  if (fs.existsSync(ctxPad)) { const c = JSON.parse(fs.readFileSync(ctxPad, 'utf8')); return { ...c, E, result, nagebouwd: false }; }
  const gasten = result.gasten | 0, mock = result.mock | 0;
  const namen = ['host', 'gast', ...(gasten > 1 ? ['gast2'] : []), ...(gasten > 2 ? ['gast3'] : [])];
  const res = [result.host, ...(gasten > 0 ? [result.gast] : []), ...(gasten > 1 ? [result.gast2] : []), ...(gasten > 2 ? [result.gast3] : [])].map((r) => r || { result: 'NIET GESTART' });
  const ctx = testbankContext({ suite: result.suite, route: result.route, menu: result.suite !== 'basis', gasten, expect: 2 + (gasten - 1) + mock, namen, tweede: gasten > 1 ? 'gast2' : 'gast', res });
  return { suite: result.suite, route: result.route, gasten, mock, E, ctx, result, nagebouwd: true };
}

function main(argv) {
  const opt = (k, d) => { const a = argv.find((x) => x.startsWith(`--${k}=`)); return a ? a.slice(k.length + 3) : d; };
  if (!opt('van')) { console.error('gebruik: node scripts/coop/fixture_maak.mjs --van=<runmap> [--uit=<pad.json.gz>] [--ook-rood]'); return 2; }
  const run = leesRun(path.resolve(opt('van')));
  const u = keurRun(run);
  const rood = (run.result.problems || []).length > 0;
  if (run.nagebouwd) console.log('let op: geen ctx.json in de runmap; de context is nagebouwd uit result.json');
  if (!rood && u.problems.length) { console.log(`niet bewaard: de run was groen, maar de keuring hier vindt ${u.problems.length} probleem(en) (context onvolledig of keuring veranderd):\n- ${u.problems.join('\n- ')}`); return 1; }
  if ((rood || u.problems.length) && !argv.includes('--ook-rood')) { console.log('niet bewaard: de run is rood (gebruik --ook-rood voor een tegenvoorbeeld)'); return 1; }
  const uit = path.resolve(opt('uit', path.join(FIXTURE_MAP, `${run.suite}${u.problems.length ? '-rood' : ''}.json.gz`)));
  fs.mkdirSync(path.dirname(uit), { recursive: true });
  const fx = maakFixture({ ...run, uitslag: u });
  fs.writeFileSync(uit, zlib.gzipSync(JSON.stringify(fx), { level: 9 }));
  console.log(`fixture bewaard: ${uit} (${Math.round(fs.statSync(uit).size / 1024)} kB, ${u.problems.length} probleem(en) verwacht)`);
  return 0;
}

if (import.meta.url === pathToFileURL(process.argv[1] || '').href) process.exit(main(process.argv.slice(2)));
