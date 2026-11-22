// Proefbuild voor de eigenaar (Windows): stage + proefbuild.json + tag + electron-builder --dir.
// Los van de geïnstalleerde app: ander appId/productName en een eigen profiel (main.js leest
// proefbuild.json en zet userData op %LOCALAPPDATA%\GDE-Proefbuild). Geen release, geen push.
//
//   node desktop/scripts/proefbuild.mjs [--skip-stage] [--out=<map>] [--electron-dist=<map>]
import { spawnSync } from 'child_process';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const DESKTOP = path.join(HERE, '..');
const ROOT = path.join(DESKTOP, '..');
const arg = (n) => (process.argv.find((a) => a.startsWith(`--${n}=`)) || '').split('=').slice(1).join('=');
const OUT = path.resolve(arg('out') || path.join(process.env.USERPROFILE || process.env.HOME, 'GDE-Proefbuild'));
const ELECTRON_DIST = path.resolve(arg('electron-dist') || path.join(DESKTOP, 'node_modules', 'electron', 'dist'));
const GAME = path.join(DESKTOP, 'build', 'game');

const run = (cmd, args, opts = {}) => {
  const r = spawnSync(cmd, args, { stdio: 'inherit', cwd: DESKTOP, shell: process.platform === 'win32' && cmd.endsWith('.cmd'), ...opts });
  if (r.status !== 0) throw new Error(`${cmd} ${args.join(' ')} faalde (${r.status})`);
};
const git = (...a) => spawnSync('git', a, { cwd: ROOT, encoding: 'utf8' }).stdout.trim();

const sha = git('rev-parse', '--short', 'HEAD');
const datum = new Date().toISOString().slice(0, 10);
const versie = JSON.parse(fs.readFileSync(path.join(DESKTOP, 'package.json'), 'utf8')).version;

// 1. stage (de wereld komt uit data/cache; GDE_PREBUILT_WORLD mag ook)
if (!process.argv.includes('--skip-stage')) run(process.execPath, ['build.mjs']);

// 2. proefbuild.json + de kleine tag (alleen in deze bouw; de repo-game kent hem niet)
fs.writeFileSync(path.join(GAME, 'proefbuild.json'), JSON.stringify({ naam: 'PROEFBUILD', sha, datum, versie }, null, 2) + '\n');
fs.writeFileSync(path.join(GAME, 'js', 'proefbuild.js'), `// alleen in de proefbuild: kleine tag 'PROEFBUILD <sha> <datum>' (scripts/proefbuild.mjs)
fetch('proefbuild.json').then((r) => (r.ok ? r.json() : null)).then((p) => {
  if (!p) return;
  const el = document.createElement('div');
  el.id = 'proefbuild-tag';
  el.textContent = 'PROEFBUILD ' + p.sha + ' ' + p.datum;
  el.style.cssText = 'position:fixed;left:8px;bottom:6px;z-index:2147483000;pointer-events:none;padding:2px 7px;' +
    'font:700 11px/1.2 var(--ds-font-zeef-kop, "Bebas Neue", sans-serif);letter-spacing:.12em;' +
    'color:var(--ds-c-ink-inkt, #1a1a1a);background:var(--ds-c-ink-geel, #f4d03f);border:1px solid var(--ds-c-ink-bord, #1a1a1a);opacity:.85';
  document.body.appendChild(el);
}).catch(() => {});
`);
const idx = path.join(GAME, 'index.html');
let html = fs.readFileSync(idx, 'utf8');
if (!html.includes('js/proefbuild.js')) {
  html = html.replace('</body>', '<script type="module" src="js/proefbuild.js"></script>\n</body>');
  fs.writeFileSync(idx, html);
}

// 3. electron-builder --dir met eigen appId/productName
const builder = path.join(DESKTOP, 'node_modules', '.bin', process.platform === 'win32' ? 'electron-builder.cmd' : 'electron-builder');
const DIST = path.join(DESKTOP, 'dist-proef');
fs.rmSync(DIST, { recursive: true, force: true });
run(builder, ['--win', 'dir', '--x64', '--publish', 'never',
  '-c.appId=nl.natuspella.gde-proefbuild', '-c.productName=GDE Proefbuild',
  `-c.directories.output=${DIST}`, `-c.electronDist=${ELECTRON_DIST}`, '-c.win.signExecutable=false', '-c.win.legalTrademarks=GDE Proefbuild']);

// 4. naar de doelmap
const APP = path.join(OUT, 'app');
fs.mkdirSync(OUT, { recursive: true });
fs.rmSync(APP, { recursive: true, force: true });
fs.cpSync(path.join(DIST, 'win-unpacked'), APP, { recursive: true });
const exe = fs.readdirSync(APP).find((f) => f.toLowerCase().endsWith('.exe') && !/uninstall|elevate/i.test(f));
const PROFIEL = '%LOCALAPPDATA%\\GDE-Proefbuild';
fs.writeFileSync(path.join(OUT, 'Start proefbuild.cmd'), [
  '@echo off',
  'rem Start de proefbuild met een eigen profiel; raakt de geinstalleerde GDE Groningen niet aan.',
  `set "GDE_PROEF_PROFILE=${PROFIEL}"`,
  `start "" "%~dp0app\\${exe}" "--user-data-dir=${PROFIEL}"`,
  '',
].join('\r\n'));
fs.writeFileSync(path.join(OUT, 'Start proefbuild (dev-paneel F9).cmd'), [
  '@echo off',
  'rem Zelfde proefbuild met het verhaalpaneel op F9 (verhaalsprong, stap voltooien); dev-modus gebruikt eigen opslag (gde-dev:) binnen het proefprofiel.',
  `set "GDE_PROEF_PROFILE=${PROFIEL}"`,
  'set "GDE_DEV=1"',
  `start "" "%~dp0app\\${exe}" "--user-data-dir=${PROFIEL}" --dev`,
  '',
].join('\r\n'));
fs.writeFileSync(path.join(OUT, 'Reset proefprofiel.cmd'), [
  '@echo off',
  'rem Wist ALLEEN het proefprofiel (saves, instellingen en prestaties van de proefbuild).',
  `set "PROFIEL=${PROFIEL}"`,
  'echo Dit wist ALLEEN het proefprofiel: %PROFIEL%',
  'echo De geinstalleerde GDE Groningen blijft ongemoeid.',
  'set /p ANTWOORD=Typ JA om te wissen: ',
  'if /i not "%ANTWOORD%"=="JA" (echo Niets gewist. & pause & exit /b 0)',
  'tasklist /fi "imagename eq ' + exe + '" 2>nul | find /i "' + exe + '" >nul && (echo Sluit eerst de proefbuild. & pause & exit /b 1)',
  'if exist "%PROFIEL%\\" (rmdir /s /q "%PROFIEL%" & echo Proefprofiel gewist.) else (echo Er was geen proefprofiel.)',
  'pause',
  '',
].join('\r\n'));
console.log(`proefbuild klaar: ${OUT} (sha ${sha}, ${datum}, exe ${exe})`);
