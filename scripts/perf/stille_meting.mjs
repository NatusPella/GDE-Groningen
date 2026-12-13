// Stille meetmachine (#1300): meet fps, frametijden en draw calls van een gestagede game zonder dat iemand ernaar kijkt, en keurt ze
// tegen drempels, zodat het in CI en in nachtruns kan draaien. Onder Xvfb (Linux-runner, workflow meetmachine.yml) is er geen echt
// venster; lokaal opent Electron wel een venster (Chromium tekent niet zonder), dus lokaal alleen als niemand de machine nodig heeft.
// Het meten zelf is scripts/perf/fpslaad.mjs (echte opwarm, vaste route: stad dag en nacht, platteland met de auto, water, binnenset).
//   node scripts/perf/stille_meting.mjs --game-dir=<gestagede game> --out=<map> [--profiel=software|gpu] [--rounds=1] [--dur=8000]
//     [--only=stad-dag,binnen] [--basislijn=<stille-meting.json>] [--max-daling=0.2] [--slot | --exclusief]
// Uitvoer: <out>/stille-meting.json (compact: per fase fps, p5, p1, frametijden, draw calls; laadtijd; uitslag) en stille-meting.md.
// Exit 0: gemeten en binnen de drempels. 1: onder een drempel of slechter dan de basislijn. 2: verkeerd gebruik. 3: niets gemeten.
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { compact, keur, tegenBasis, samenvattingMd } from './stille_meting_lib.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const arg = (k, d) => { const a = process.argv.find((v) => v.startsWith(`--${k}=`)); return a ? a.slice(k.length + 3) : d; };
const flag = (k) => process.argv.includes(`--${k}`);
const game = arg('game-dir', process.env.GDE_GAME_DIR);
const out = arg('out');
if (!game || !out) { console.error('gebruik: node scripts/perf/stille_meting.mjs --game-dir=<gestagede game> --out=<map> [--profiel=software|gpu] [--basislijn=<json>]'); process.exit(2); }
const OUT = path.resolve(out);
fs.mkdirSync(OUT, { recursive: true });
const drempels = JSON.parse(fs.readFileSync(path.join(HERE, 'stille_meting_drempels.json'), 'utf8'));
const profiel = arg('profiel', process.env.CI ? 'software' : 'gpu');
if (!drempels[profiel]) { console.error(`onbekend profiel '${profiel}' (kies uit ${Object.keys(drempels).filter((k) => !k.startsWith('_')).join(', ')})`); process.exit(2); }

const args = [path.join(HERE, 'fpslaad.mjs'), `--variant=meting=${path.resolve(game)}`, `--rounds=${arg('rounds', 1)}`, `--dur=${arg('dur', 8000)}`, `--out=${path.join(OUT, 'fpslaad')}`];
if (arg('only')) args.push(`--only=${arg('only')}`);
if (arg('preset')) args.push(`--preset=${arg('preset')}`);
if (flag('exclusief')) args.push('--exclusief'); else if (flag('slot')) args.push('--slot');
console.log(`stille meting: profiel ${profiel}, fpslaad ${args.slice(1).join(' ')}`);
const r = spawnSync(process.execPath, args, { stdio: 'inherit', env: process.env, maxBuffer: 1 << 28 });
let runs = [];
try { runs = JSON.parse(fs.readFileSync(path.join(OUT, 'fpslaad', 'fpslaad.json'), 'utf8')).runs || []; } catch (e) { /* geen resultaat: hieronder niets-gemeten */ }
const res = compact(runs);
const k = keur(res, drempels[profiel]);
let fouten = [...k.fouten];
let uitslag = k.uitslag;
if (arg('basislijn')) {
  try { fouten.push(...tegenBasis(res, JSON.parse(fs.readFileSync(path.resolve(arg('basislijn')), 'utf8')), Number(arg('max-daling', 0.2)))); } catch (e) { fouten.push(`basislijn onleesbaar: ${e.message}`); }
  if (uitslag === 'goed' && fouten.length) uitslag = 'onder-drempel';
}
fs.writeFileSync(path.join(OUT, 'stille-meting.json'), JSON.stringify({ datum: new Date().toISOString(), profiel, uitslag, fouten, fpslaadExit: r.status, ...res }, null, 1));
const md = samenvattingMd(res, { uitslag }, fouten);
fs.writeFileSync(path.join(OUT, 'stille-meting.md'), md + '\n');
console.log('\n' + md);
process.exit(uitslag === 'goed' ? 0 : uitslag === 'niets-gemeten' ? 3 : 1);
