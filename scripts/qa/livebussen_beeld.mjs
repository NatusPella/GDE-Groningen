// Live bussen in beeld (#922): één Electron via de veilige runner (scripts/lib/electronrunner.cjs: slot in ~/gde-locks, wegwerpprofiel
// en TEMP in de uitvoermap, --no-sandbox, logboek met hartslag, alleen het eigen kind stoppen). De pagina staat in
// livebussen_beeld.page.js.
//   node scripts/qa/livebussen_beeld.mjs --out=<map binnen de worktree> [--game-dir=<gestagede game>] [--modus=opname|blok|traag|echt]
//     [--opname=<pb>,<pb>,...] [--settle=2500] [--wacht=300]
// opname: het opgenomen antwoord van de bron (standaard scripts/fixtures/livebussen/vp-2.pb en vp-3.pb, 180 s na elkaar opgenomen)
// wordt als livebus/opname-N.pb naast de gestagede game gezet en in het ritme van de opname afgespeeld; geen netwerk.
// blok/traag: de bron is geblokkeerd of antwoordt niet; de bussen rijden het rooster. echt: de echte bron (een GET per 90 s).
// Stagen met de wereld van een andere build: GDE_PREBUILT_WORLD=<.../desktop/build/game/world> GDE_STAGE_OUT=<map>/game node desktop/build.mjs
// Uitvoer: <out>/shots-<naam>.png, livebussen_beeld.json, run.log, electron.log.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import R from '../lib/electronrunner.cjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..', '..');
const arg = (k, d) => { const a = process.argv.find((v) => v.startsWith(`--${k}=`)); return a ? a.slice(k.length + 3) : d; };
const modus = arg('modus', 'opname');
const out = path.resolve(arg('out', path.join(ROOT, '.scr', `livebussen-${modus}`)));
const dirs = R.prepareRunDir(out);
const log = R.makeLog(out, 'run.log');
const gameDir = path.resolve(arg('game-dir', process.env.GDE_GAME_DIR || path.join(ROOT, 'desktop', 'build', 'game')));
if (!fs.existsSync(path.join(gameDir, 'index.html'))) { log(`geen gestagede game in ${gameDir}`); process.exit(2); }
// het opgenomen antwoord naast het spel (alleen de testvlag leest het; het hoort niet in een release)
const opnameDir = path.join(gameDir, 'livebus');
fs.rmSync(opnameDir, { recursive: true, force: true });
if (modus === 'opname') {
  const bestanden = arg('opname', ['vp-2.pb', 'vp-3.pb'].map((f) => path.join(ROOT, 'scripts', 'fixtures', 'livebussen', f)).join(',')).split(',');
  fs.mkdirSync(opnameDir, { recursive: true });
  bestanden.forEach((f, i) => fs.copyFileSync(path.resolve(f), path.join(opnameDir, `opname-${i + 1}.pb`)));
  log(`opname: ${bestanden.length} bestanden naar ${opnameDir}`);
}
const electron = process.env.ELECTRON_EXE || R.findElectron(ROOT);
const cfg = { modus, settle: Number(arg('settle', 2500)), wacht: Number(arg('wacht', 300)) * 1000 };
const script = path.join(out, '_page.js');
fs.writeFileSync(script, `window.__lb = ${JSON.stringify(cfg)};\n` + fs.readFileSync(path.join(HERE, 'livebussen_beeld.page.js'), 'utf8'));
const args = ['.', '--windowed', '--stil', '--force-device-scale-factor=1', '--window-size=1600x900',
  '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows', '--disable-background-timer-throttling', '--disable-features=CalculateNativeWinOcclusion',
  `--url-flags=livebus=${modus},dynvast`, `--smoke-test=${path.join(out, 'shots.png')}`, `--perf-script=${script}`];
const env = R.electronEnv({ profile: dirs.profile, tmp: dirs.tmp, gameDir, extra: { GDE_NO_THROTTLE: '1' } });
const cwd = process.env.GDE_DESKTOP || path.join(ROOT, 'desktop');
try {
  const r = await R.runElectron({ electron, args, cwd, env, out, log, slot: { label: `livebussen-${modus}`, maxOthers: 2 }, timeoutMin: 20 });
  R.removeProfile(dirs.profile);
  fs.rmSync(opnameDir, { recursive: true, force: true });
  if (r.perfScript) fs.writeFileSync(path.join(out, 'livebussen_beeld.json'), r.perfScript);
  log(`pagina: ${r.perfScript ? r.perfScript.slice(0, 1500) : 'geen resultaat'}; exit ${r.code}`);
  process.exit(r.perfScript ? 0 : 1);
} catch (e) { log('fout: ' + e.message); fs.rmSync(opnameDir, { recursive: true, force: true }); process.exit(1); }
