// Het nieuwe eerste uur (H1 tot en met H3, 28-11) in beeld: één Electron (wegwerpprofiel) speelt de reis- en thuisstappen af
// met de debug-haak en neemt een beeld bij elke ondertitelregel (eerste_uur_beeld.page.js).
//   node scripts/qa/eerste_uur_beeld.mjs --out=<map binnen de worktree> [--only=N1,N3] [--max=26] [--scherm=1280x720] [--game-dir=<stage>]
// 23-11: via de veilige runner (scripts/lib/electronrunner.cjs: slot in ~/gde-locks, --no-sandbox, wegwerpprofiel en TEMP in de
// uitvoermap, logboek met hartslag, alleen het eigen kind stoppen). Uitvoer: <out>/shots-*.png, eerste_uur_beeld.json, run.log, electron.log.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import R from '../lib/electronrunner.cjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..', '..');
const arg = (k, d) => { const a = process.argv.find((v) => v.startsWith(`--${k}=`)); return a ? a.slice(k.length + 3) : d; };
const out = path.resolve(arg('out', path.join(ROOT, '.tmp-qa', 'eerste-uur-beeld')));
const dirs = R.prepareRunDir(out);
const log = R.makeLog(out, 'run.log');
const gameDir = path.resolve(arg('game-dir', process.env.GDE_GAME_DIR || path.join(ROOT, 'desktop', 'build', 'game')));
if (!fs.existsSync(path.join(gameDir, 'index.html'))) { log(`geen gestagede game in ${gameDir}`); process.exit(2); }
const script = path.join(out, '_page.js');
fs.writeFileSync(script, `window.__eu = ${JSON.stringify({ only: arg("only", ""), maxScenes: Number(arg("max", 26)) })};\n` + fs.readFileSync(path.isAbsolute(arg('page', '')) ? arg('page') : path.join(HERE, arg('page', 'eerste_uur_beeld.page.js')), 'utf8'));
const args = ['.', '--windowed', '--stil', '--audio-graph', '--autoplay=1', '--force-device-scale-factor=1', `--window-size=${/^\d{3,4}x\d{3,4}$/.test(arg('scherm', '')) ? arg('scherm') : '1600x900'}`,
  '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows', '--disable-background-timer-throttling', '--disable-features=CalculateNativeWinOcclusion',
  `--smoke-test=${path.join(out, 'shots.png')}`, `--perf-script=${script}`];
const env = R.electronEnv({ profile: dirs.profile, tmp: dirs.tmp, gameDir, extra: { GDE_NO_THROTTLE: '1', GDE_NIEUW_VERHAAL: '1' } });
try {
  const r = await R.runElectron({ electron: R.findElectron(ROOT), args, cwd: process.env.GDE_DESKTOP || path.join(ROOT, 'desktop'), env, out, log, slot: { label: 'eerste-uur-beeld', maxOthers: 1 }, timeoutMin: 30 });
  R.removeProfile(dirs.profile);
  if (r.perfScript) fs.writeFileSync(path.join(out, 'eerste_uur_beeld.json'), r.perfScript);
  log(`pagina: ${r.perfScript ? r.perfScript.slice(0, 3000) : 'geen [perf-script]-resultaat'}; exit ${r.code}`);
  process.exit(r.perfScript ? 0 : 1);
} catch (e) { log('fout: ' + e.message); process.exit(1); }
