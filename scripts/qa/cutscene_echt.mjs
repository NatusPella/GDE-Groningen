// Echte sessie voor cutscenes: nieuw spel, de opening en de scènes erna in real time, met een skip-test (cutscene_echt.page.js).
//   node scripts/qa/cutscene_echt.mjs --out=<map binnen de worktree> [--max=300] [--scherm=1600x900] [--skip-na=<s>] [--dens=<van>,<tot>] [--game-dir=<stage>] [--openingfilm]
// --openingfilm: de geënsceneerde openingsfilm in plaats van de oude opening (--autoplay zet hem anders uit, devflags.js). De film zelf
// controleren (shots, ondertitels, zwart, speelbaar einde) doet scripts/qa/openingfilm_echt.mjs.
// Via de veilige runner (slot, wegwerpprofiel). Uitvoer: <out>/shots-*.png, echt.json, run.log, electron.log.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import R from '../lib/electronrunner.cjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..', '..');
const arg = (k, d) => { const a = process.argv.find((v) => v.startsWith(`--${k}=`)); return a ? a.slice(k.length + 3) : d; };
const out = path.resolve(arg('out', path.join(ROOT, '.tmp-qa', 'cutscene-echt')));
const dirs = R.prepareRunDir(out);
const log = R.makeLog(out, 'run.log');
const gameDir = path.resolve(arg('game-dir', process.env.GDE_GAME_DIR || path.join(ROOT, 'desktop', 'build', 'game')));
if (!fs.existsSync(path.join(gameDir, 'index.html'))) { log(`geen gestagede game in ${gameDir}`); process.exit(2); }
const script = path.join(out, '_page.js');
const skipNa = arg('skip-na', '');
fs.writeFileSync(script, `window.__ce = ${JSON.stringify({ maxS: Number(arg('max', 300)), skipNa: skipNa === '' ? null : Number(skipNa), dens: arg('dens', '') ? arg('dens').split(',').map(Number) : null })};\n` + fs.readFileSync(path.join(HERE, 'cutscene_echt.page.js'), 'utf8'));
const args = ['.', '--windowed', '--stil', '--audio-graph', '--autoplay=1', '--force-device-scale-factor=1', `--window-size=${/^\d{3,4}x\d{3,4}$/.test(arg('scherm', '')) ? arg('scherm') : '1600x900'}`,
  '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows', '--disable-background-timer-throttling', '--disable-features=CalculateNativeWinOcclusion',
  `--smoke-test=${path.join(out, 'shots.png')}`, `--perf-script=${script}`, ...(process.argv.includes('--openingfilm') ? ['--url-flags=openingfilm'] : [])];
const env = R.electronEnv({ profile: dirs.profile, tmp: dirs.tmp, gameDir, extra: { GDE_NO_THROTTLE: '1', GDE_NIEUW_VERHAAL: '1' } });
try {
  const r = await R.runElectron({ electron: R.findElectron(ROOT), args, cwd: path.join(ROOT, 'desktop'), env, out, log, slot: { label: 'cutscene-echt', maxOthers: Number(process.env.UXC_MAXOTHERS || 1), waitMin: 240 }, timeoutMin: Number(arg('max', 300)) / 60 + 12 });
  R.removeProfile(dirs.profile);
  if (r.perfScript) fs.writeFileSync(path.join(out, 'echt.json'), r.perfScript);
  log(`klaar: ${r.perfScript ? 'resultaat' : 'geen [perf-script]-resultaat'}; exit ${r.code}`);
  process.exit(r.perfScript ? 0 : 1);
} catch (e) { log('fout: ' + e.message); process.exit(1); }
