// #1594: levert v8CacheOptions bypassHeatCheck (desktop/main.js) iets op? Per variant een eigen verse profielmap en
// drie starts achter elkaar op dezelfde stage: de 1e schrijft, de 2e en 3e lezen de codecache. Varianten om en om.
//   ELECTRON_EXE=<electron> node scripts/perf/v8cache_ab.mjs --game-dir=<stage> --out=<map in de worktree> [--paren=3]
// Meet de tijd tot het titelscherm (window.__loadMarks.title) en de grootte van 'Code Cache'. Op een drukke machine is
// alleen het verschil binnen een paar bruikbaar; zeg de belasting erbij.
import { spawnSync, execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { electronArgs } from '../lib/electronrunner.cjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const arg = (k, d = '') => { const a = process.argv.find((x) => x.startsWith('--' + k + '=')); return a ? a.slice(k.length + 3) : d; };
const GAME = path.resolve(arg('game-dir', path.join(HERE, '..', '..', 'desktop', 'build', 'game')));
const OUT = path.resolve(arg('out', path.join(HERE, '..', '..', '.scr', 'v8cache')));
const PAREN = +arg('paren', '3');
const desktop = path.join(HERE, '..', '..', 'desktop');
const electron = process.env.ELECTRON_EXE || path.join(desktop, 'node_modules', 'electron', 'dist', process.platform === 'win32' ? 'electron.exe' : 'electron');
const size = (d) => { try { return fs.readdirSync(d, { withFileTypes: true }).reduce((n, e) => n + (e.isDirectory() ? size(path.join(d, e.name)) : fs.statSync(path.join(d, e.name)).size), 0); } catch (e) { return 0; } };
// een Electron tegelijk: het slot in de hoofdmap
const mainRoot = path.dirname(execFileSync('git', ['rev-parse', '--path-format=absolute', '--git-common-dir'], { cwd: HERE, encoding: 'utf8' }).trim());
const LOCK = process.env.GDE_SCR_LOCK || path.join(mainRoot, '.scr-electron.lock');
for (;;) {
  try { fs.writeFileSync(LOCK, `v8cache_ab pid ${process.pid} ${new Date().toISOString()}\n`, { flag: 'wx' }); break; }
  catch (e) { if (e.code !== 'EEXIST') throw e; console.log('wacht op slot', LOCK); await new Promise((r) => setTimeout(r, 500)); }
}
process.on('exit', () => { try { if (fs.readFileSync(LOCK, 'utf8').includes(`pid ${process.pid} `)) fs.rmSync(LOCK); } catch (e) { /* al weg */ } });
process.on('SIGINT', () => process.exit(130));
const uit = [];
fs.mkdirSync(OUT, { recursive: true });
for (let paar = 1; paar <= PAREN; paar++) {
  for (const variant of paar % 2 ? ['standaard', 'bypass'] : ['bypass', 'standaard']) {
    const profile = path.join(OUT, `p-${variant}-${paar}`);
    fs.rmSync(profile, { recursive: true, force: true });
    fs.mkdirSync(profile, { recursive: true });
    for (let start = 1; start <= 3; start++) {
      const env = { ...process.env, GDE_GAME_DIR: GAME, GDE_TEST_PROFILE: profile, TEMP: profile, TMP: profile, GDE_V8_CACHE: variant === 'standaard' ? 'standaard' : '' };
      const t0 = Date.now();
      const r = spawnSync(electron, electronArgs([desktop, '--windowed', '--stil', '--enable-precise-memory-info', '--force-device-scale-factor=1', '--window-size=1280x720',
        `--smoke-test=${path.join(OUT, 'load.png')}`, `--perf-script=${path.join(HERE, 'loadmarks.js')}`]), { env, encoding: 'utf8', timeout: 300000 });
      const line = ((r.stdout || '') + (r.stderr || '')).split(/\r?\n/).find((l) => l.startsWith('[perf-script]'));
      let j = null;
      try { j = JSON.parse(line.replace(/^\[perf-script\]\s*/, '')); } catch (e) { /* geen regel */ }
      const rec = { paar, variant, start, title: j ? j.title : null, dom: j ? j.domContentLoaded : null, wandMs: Date.now() - t0, codeCacheMB: +(size(path.join(profile, 'Code Cache')) / 1048576).toFixed(1), fout: j ? undefined : (r.stderr || '').slice(-200) };
      uit.push(rec);
      console.log(JSON.stringify(rec));
    }
    fs.rmSync(profile, { recursive: true, force: true });
  }
}
fs.writeFileSync(path.join(OUT, 'v8cache.json'), JSON.stringify(uit, null, 1));
for (const start of [1, 2, 3]) {
  const d = [];
  for (let p = 1; p <= PAREN; p++) {
    const g = (v) => uit.find((u) => u.paar === p && u.variant === v && u.start === start);
    if (g('bypass').title != null && g('standaard').title != null) d.push(Math.round(g('bypass').title - g('standaard').title));
  }
  console.log(`start ${start}: titel bypass min standaard per paar (ms): ${d.join(', ')}`);
}
console.log('belasting cpu', os.cpus().length, 'kernen');
