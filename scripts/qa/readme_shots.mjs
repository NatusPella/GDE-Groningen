// Beelden voor de README (docs/screenshots/): één Electron-run op 1920x1080 met vaste camerastanden, een vaste
// tijd van de dag en het weer, het voorinstelling Hoog, en geen HUD waar die het beeld zou storen.
//   node scripts/qa/readme_shots.mjs [--out=<map>] [--only=a,b] [--settle=7000] [--slot] [--lijst] [--scout=<json>] [--winkels=kleding,kapper] [--stap=M06 --waits=ms,ms]
// --scout=<bestand> --only=scout: probeert camerastanden uit ([{ name, cam: [x, y, hoogte], look: [x, y, hoogte], clock, hold, settle }]); elk wordt een beeld.
//   node scripts/qa/readme_shots.mjs --optimaliseer [--out=<map met PNG's>] [--naar=docs/screenshots] [--als=naam=bron.png,...] [--breedte=1280] [--max-kb=120]
// Eerst `--lijst` voor de namen. Een Electron-slot (<gde-locks>/README.txt) en een wegwerpprofiel; Electron en een
// gestagede wereld: `GDE_GAME_DIR=<gestagede game-map>` en `ELECTRON_EXE=<pad>` als de worktree er geen heeft.
// Uitvoer: <out>/shots-<naam>.png, readme_shots.json (per beeld wat er gemeten is), run.log. Met --optimaliseer worden de
// PNG's met ffmpeg verkleind (1600 px breed, webp) naar docs/screenshots/. Niemand heeft de beelden gezien tot een mens
// ze bekeken heeft; kies er alleen die er goed uitzien. Netwerk wordt niet gebruikt (de wachtkamer is een nagebootste staat).
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { profileDirFor, verwijderProfiel } from '../lib/testprofile.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..', '..');
const arg = (k, d) => { const a = process.argv.find((v) => v.startsWith(`--${k}=`)); return a ? a.slice(k.length + 3) : d; };
const flag = (k) => process.argv.includes(`--${k}`);
const OUT = path.resolve(arg('out', path.join(os.tmpdir(), 'gde-readme-shots')));
const ONLY = arg('only', '');

if (flag('optimaliseer')) {
  // --breedte=1280 px breed, webp, richtbedrag --max-kb=120 KB per beeld; kwaliteit 80, zakt tot het past
  // --als=<naam>=<bron>[,<naam>=<bron>]: kies de bron-PNG zelf en geef het een eigen bestandsnaam (zonder shots-voorvoegsel)
  const naar = path.resolve(arg('naar', path.join(ROOT, 'docs', 'screenshots')));
  fs.mkdirSync(naar, { recursive: true });
  const breedte = Number(arg('breedte', 1280)), maxKb = Number(arg('max-kb', 120));
  const als = arg('als', '') ? arg('als', '').split(',').map((x) => x.split('=')) : null;
  const bronnen = als ? als.map(([n, b]) => ({ naam: n, bron: path.resolve(b) }))
    : fs.readdirSync(OUT).filter((f) => /^shots-.*\.png$/.test(f) && (!ONLY || ONLY.split(',').includes(f.replace(/^shots-|\.png$/g, '')))).map((f) => ({ naam: f.replace(/^shots-/, '').replace(/\.png$/, ''), bron: path.join(OUT, f) }));
  for (const { naam, bron } of bronnen) {
    const f = path.basename(bron);
    const doel = path.join(naar, `${naam}.webp`);
    let q = 80;
    for (; q >= 40; q -= 5) {
      const r = spawnSync('ffmpeg', ['-y', '-v', 'error', '-i', bron, '-vf', `scale=${breedte}:-2:flags=lanczos`, '-c:v', 'libwebp', '-quality', String(q), doel], { encoding: 'utf8' });
      if (r.status !== 0) { console.error('ffmpeg faalde voor', f, r.stderr); process.exit(1); }
      if (fs.statSync(doel).size <= maxKb * 1024) break;
    }
    console.log(`${naam}.webp ${Math.round(fs.statSync(doel).size / 1024)} KB (kwaliteit ${q})`);
  }
  process.exit(0);
}

try { os.setPriority(0, os.constants.priority.PRIORITY_BELOW_NORMAL); } catch { /* geen recht: gewone prioriteit; Electron erft dit */ }
const LOCKS = process.env.GDE_LOCKS || path.join(os.homedir(), 'gde-locks');
let slot = null;
if (flag('slot')) {
  // een Electron-slot nemen (mkdir faalt als het bezet is), wachten tot er een vrij is; altijd vrijgeven
  fs.mkdirSync(LOCKS, { recursive: true });
  for (let i = 0; i < 40000 && !slot; i++) {
    for (const n of [1, 2, 3]) { try { fs.mkdirSync(path.join(LOCKS, `electron-${n}`)); slot = path.join(LOCKS, `electron-${n}`); break; } catch { /* bezet */ } }
    if (!slot) { if (i === 0) console.log('alle Electron-slots bezet; wacht'); Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 400); }
  }
  if (!slot) { console.error('geen slot gekregen'); process.exit(3); }
  const geef = () => { try { fs.rmdirSync(slot); } catch { /* al weg */ } };
  process.on('exit', geef);
  process.on('SIGINT', () => { geef(); process.exit(130); });
}

fs.mkdirSync(OUT, { recursive: true });
const page = fs.readFileSync(path.join(HERE, 'readme_shots.page.js'), 'utf8');
if (flag('lijst')) {
  const namen = [...page.matchAll(/^\s*shot\('([a-z0-9-]+)'/gm)].map((m) => m[1]);
  console.log(namen.join('\n'));
  process.exit(0);
}
// #581: een testrun start als de speler (boot → wereld); geen startscherm of menu-aanroep meer.
const WACHT = 'for (let i = 0; i < 240 && !(window.__debug && window.__debug.world); i++) await new Promise((r) => setTimeout(r, 500));\n'
  + `for (let i = 0; i < 120; i++) { if (document.body.classList.contains('game-started')) break; const w = window.__debug && window.__debug.world; if (w && w.paused) { for (const t of [window, document]) { t.dispatchEvent(new KeyboardEvent('keydown', { key: ' ', code: 'Space', bubbles: true })); t.dispatchEvent(new KeyboardEvent('keyup', { key: ' ', code: 'Space', bubbles: true })); } } await new Promise((r) => setTimeout(r, 500)); }
await new Promise((r) => setTimeout(r, 4000));\n`;
const profDir = profileDirFor(`gde-test-readme-${process.pid}`, OUT);
const script = path.join(OUT, '_page.js');
fs.writeFileSync(script, WACHT + `window.__rs = ${JSON.stringify({ only: ONLY.split(',').filter(Boolean), settle: Number(arg('settle', 7000)), stap: arg('stap', ''), winkels: arg('winkels', '') ? arg('winkels', '').split(',') : null, waits: arg('waits', '') ? arg('waits', '').split(',').map(Number) : null, scout: arg('scout', '') ? JSON.parse(fs.readFileSync(path.resolve(arg('scout')), 'utf8')) : [] })};\n` + page);
const electron = process.env.ELECTRON_EXE || path.join(ROOT, 'desktop', 'node_modules', 'electron', 'dist', process.platform === 'win32' ? 'electron.exe' : 'Electron');
const env = { ...process.env, GDE_TEST_PROFILE: profDir, GDE_NIEUW_VERHAAL: '1' };
delete env.ELECTRON_RUN_AS_NODE;
// Windows houdt een venster binnen het werkgebied (hier 1904x993 in plaats van 1920x1080): de pagina legt zich daarom uit
// op 1920x1080 (--emulate-view) in een venster van 0,9 keer die grootte, een beeld van 1728x972 (16:9)
// --in-process-gpu: op deze machine start Electron sinds 10-12 alleen zo (anders exit 0x80000003; zie scripts/kwaliteit/beeldregressie.mjs)
const r = spawnSync(electron, ['.', '--windowed', '--stil', '--no-sandbox', '--in-process-gpu', '--force-device-scale-factor=1', '--window-size=1728x972', '--emulate-view=1920x1080@0.9',
  `--smoke-test=${path.join(OUT, 'shots.png')}`, `--perf-script=${script}`],
  { cwd: path.join(ROOT, 'desktop'), env, encoding: 'utf8', maxBuffer: 1 << 28, timeout: 60 * 60 * 1000, killSignal: 'SIGKILL' });
if (r.error) console.error('Electron starten mislukt (zet ELECTRON_EXE):', r.error.message);
fs.writeFileSync(path.join(OUT, 'run.log'), `${r.stdout || ''}\n${r.stderr || ''}`);
// het eindbeeld van de smoke-test is geen opname (alles is dan al gesloten, een leeg vlak); met _ ervoor slaat de beeldgate
// het over, net als ui_shots (releasegate-proef 10-12, #1460)
if (fs.existsSync(path.join(OUT, 'shots.png'))) fs.renameSync(path.join(OUT, 'shots.png'), path.join(OUT, '_smoke.png'));
verwijderProfiel(profDir);
let full = {};
for (const l of (r.stdout || '').split('\n')) { const m = l.match(/^\[perf-script\] (.*)$/); if (m) try { full = JSON.parse(m[1]); } catch { /* laatste regel telt */ } }
fs.writeFileSync(path.join(OUT, 'readme_shots.json'), JSON.stringify(full, null, 1));
for (const j of full.shots || []) console.log(j.name, j.fout ? 'FOUT ' + j.fout.slice(0, 160) : 'ok');
const nan = (r.stdout || '').split('\n').filter((l) => /NaN/i.test(l));
console.log(`uitvoer: ${OUT}, exit ${r.status}${r.signal ? ' ' + r.signal : ''}, NaN-regels: ${nan.length}`);
process.exit(r.status === 0 && (full.shots || []).length ? 0 : 1);
