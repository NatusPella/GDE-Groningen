// Tijdlijn van de eerste minuten van een NIEUW spel (opening-dubbel 29-11): welke cinematics, film-shots, ondertitels en stemmen achter elkaar.
//   node scripts/qa/opening_dubbel.mjs --label=voor [--max=300] [--w=1280]
// Vereist een gestagede game (GDE_GAME_DIR) en een vrij Electron-slot. Uitvoer in .scr/opening-dubbel/<label>/ (result.json, shots, run.log).
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
const require = createRequire(import.meta.url);
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const arg = (k, d = '') => { const a = process.argv.find((v) => v === `--${k}` || v.startsWith(`--${k}=`)); return a ? (a.includes('=') ? a.slice(k.length + 3) : true) : d; };
const label = arg('label', 'voor');
const runner = require('../lib/electronrunner.cjs');
const game = process.env.GDE_GAME_DIR || path.join(ROOT, 'desktop', 'build', 'game');
const out = path.join(ROOT, '.scr', 'opening-dubbel', label);
fs.rmSync(out, { recursive: true, force: true });
const { profile, tmp } = runner.prepareRunDir(out);
const script = path.join(out, '_page.js');
fs.writeFileSync(script, `window.__tb = ${JSON.stringify({ maxS: +arg('max', 300), minS: +arg('min', 200) })};\n` + fs.readFileSync(path.join(ROOT, 'scripts', 'qa', 'tester_opening.page.js'), 'utf8'));
const env = runner.electronEnv({ profile, tmp, gameDir: game, extra: { GDE_NO_THROTTLE: '1', GDE_MENU_TEST: '1' } });
const res = await runner.runElectron({ electron: runner.findElectron(ROOT), cwd: path.join(ROOT, 'desktop'), env, out, slot: { label: 'opening-dubbel', waitMin: 25, maxOthers: 1, pollMs: 2000 }, timeoutMin: 9,
  args: ['.', '--windowed', '--audio-graph', '--force-device-scale-factor=1', `--window-size=${arg('w', 1280)}x720`, `--smoke-test=${path.join(out, 'shots.png')}`, `--perf-script=${script}`] });
runner.removeProfile(profile);
fs.writeFileSync(path.join(out, 'result.json'), res.perfScript || '{}');
console.log('klaar', label, res.code, (res.perfScript || '').length);
