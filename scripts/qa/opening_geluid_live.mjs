// De openingsfilm echt gemeten (28-11, bug 'openingsnummer en radio niet tegelijk met TTS'): één Electron via de veilige runner met --audio-graph.
// De film speelt in echte tijd; elke 100 ms: niveau van het openingsnummer, gain van de muziekbus, stem, ondertitel. Dit meet de regeling, niet het geluid.
//   node scripts/qa/opening_geluid_live.mjs --out=<map binnen de worktree> [--game-dir=<stage>]   (voor en na: twee stages, twee uitvoermappen)
// Uitvoer: <out>/opening_geluid.json, run.log, electron.log.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import R from '../lib/electronrunner.cjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..', '..');
const arg = (k, d) => { const a = process.argv.find((v) => v.startsWith(`--${k}=`)); return a ? a.slice(k.length + 3) : d; };
const out = path.resolve(arg('out', path.join(ROOT, '.scr', 'opening-geluid')));
const dirs = R.prepareRunDir(out);
const log = R.makeLog(out, 'run.log');
const gameDir = path.resolve(arg('game-dir', process.env.GDE_GAME_DIR || path.join(ROOT, 'desktop', 'build', 'game')));
if (!fs.existsSync(path.join(gameDir, 'index.html'))) { log(`geen gestagede game in ${gameDir}`); process.exit(2); }
const WACHT = 'for (let i = 0; i < 240 && !(window.__debug && window.__debug.world); i++) await new Promise((r) => setTimeout(r, 500));\n'
  + "for (let i = 0; i < 120; i++) { if (document.body.classList.contains('game-started')) break; const w = window.__debug && window.__debug.world; if (w && w.paused) { for (const t of [window, document]) { t.dispatchEvent(new KeyboardEvent('keydown', { key: ' ', code: 'Space', bubbles: true })); t.dispatchEvent(new KeyboardEvent('keyup', { key: ' ', code: 'Space', bubbles: true })); } } await new Promise((r) => setTimeout(r, 500)); }\n"
  + 'await new Promise((r) => setTimeout(r, 4000));\n';
const script = path.join(out, '_page.js');
fs.writeFileSync(script, WACHT + fs.readFileSync(path.join(HERE, 'opening_geluid_live.page.js'), 'utf8'));
const tap = path.join(HERE, 'audiotap.js');
const args = ['.', '--windowed', '--mute-audio', '--audio-graph', `--bench-eval=${tap}`, '--force-device-scale-factor=1', '--window-size=1280x720',
  '--disable-renderer-backgrounding', '--disable-background-timer-throttling',
  `--smoke-test=${path.join(out, 'shots.png')}`, `--perf-script=${script}`];
const env = R.electronEnv({ profile: dirs.profile, tmp: dirs.tmp, gameDir, extra: { GDE_NO_THROTTLE: '1' } });
try {
  const r = await R.runElectron({ electron: R.findElectron(ROOT), args, cwd: process.env.GDE_DESKTOP || path.join(ROOT, 'desktop'), env, out, log, slot: { label: 'opening-geluid-live', maxOthers: 2 }, timeoutMin: 9 });
  R.removeProfile(dirs.profile);
  if (r.perfScript) fs.writeFileSync(path.join(out, 'opening_geluid.json'), r.perfScript);
  log(`resultaat: ${r.perfScript ? r.perfScript.slice(0, 400) : 'geen [perf-script]-resultaat'}; exit ${r.code}`);
  process.exit(r.perfScript ? 0 : 1);
} catch (e) { log('fout: ' + e.message); process.exit(1); }
