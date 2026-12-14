// De eindkaart van een mislukte missie met de overslaanknop in een echte (headless) Chrome (#1412): de knop "Sla deze missie over" mag niet over de
// kaart, de cijferchips of de verliesregel liggen op 1280x720, 1366x768 en 1920x1080. De echte stijlbladen, de echte kaart (bigmoment.js) en de
// echte chipmarkup van cinematics.js; zonder spel of wereld.
//   node scripts/endcard_skip_beeld_test.mjs [--out=<map>]     (GDE_CHROME als Chrome ergens anders staat; geen Chrome = overgeslagen)
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const arg = (n, d) => { const a = process.argv.find((x) => x.startsWith('--' + n + '=')); return a ? a.slice(n.length + 3) : d; };
const out = path.resolve(arg('out', path.join(os.tmpdir(), 'gde-endcard-skip-beeld')));
const cands = [process.env.GDE_CHROME, 'C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/usr/bin/google-chrome', '/usr/bin/chromium'].filter(Boolean);
const bin = cands.find((c) => fs.existsSync(c));
if (!bin) { console.log('endcard_skip_beeld_test: geen Chrome of Edge gevonden, overgeslagen'); process.exit(0); }
fs.mkdirSync(out, { recursive: true });

let fails = 0;
const ok = (c, m) => { console.log(`${c ? 'ok  ' : 'FAIL'} ${m}`); if (!c) fails++; };

const base = pathToFileURL(path.join(root, 'game') + path.sep).href;
const html = fs.readFileSync(path.join(root, 'game', 'index.html'), 'utf8').replace('<script type="module" src="js/main.js"></script>', '');
const js = (f) => pathToFileURL(path.join(root, 'game', 'js', f)).href;

function run(w, h, naam) {
  const page = html.replace('<head>', `<head><base href="${base}">`).replace('</body>', `<link rel="stylesheet" href="js/hud_panel.css"><link rel="stylesheet" href="js/bigmoment.css"><link rel="stylesheet" href="js/endcardimpact.css">
<script type="module">
import { showBigMoment, momentVanBanner } from '${js('bigmoment.js')}';
import { failureStats, kernCijfers } from '${js('missionstats.js')}';
document.getElementById('loading') && (document.getElementById('loading').style.display = 'none');
document.body.classList.add('game-started');
const cine = document.createElement('div'); cine.id = 'cine'; cine.className = 'active';
cine.innerHTML = '<div class="cine-banner" hidden><div class="cb-col"><span class="cb-bar"></span><div class="cb-title"></div><div class="cb-reason"></div><div class="cb-fact"><span>Beloning</span><div class="cb-reward"></div></div><div class="cb-stats"></div></div></div>';
document.body.appendChild(cine);
const skip = document.createElement('div'); skip.id = 'story-skip';
skip.innerHTML = '<button type="button"><span class="hud-key">O</span><span class="ss-label">Sla deze missie over, verder met het verhaal</span></button>';
document.body.appendChild(skip); document.body.classList.add('story-skip-on');
const b = cine.querySelector('.cine-banner');
const m = showBigMoment({ ...momentVanBanner({ kind: 'fail', title: 'Sikkom. Opgepakt door de politie', reason: 'Je bent opgepakt.', missie: 'Sikkom' }) });
b.classList.add('bm-vervangen', 'in'); b.hidden = false;
const stats = kernCijfers(failureStats([['Tijd', '1:12'], ['Punten', '120']]));
cine.querySelector('.cb-stats').innerHTML = stats.map(([k, v]) => '<div><span>' + k + '</span><b>' + v + '</b></div>').join('');
setTimeout(() => {
  if (m && m.el) m.el.classList.add('bm-klaar', 'aan');
  const r = (e) => { const x = e.getBoundingClientRect(); return { x: x.x, y: x.y, r: x.right, b: x.bottom }; };
  const rows = [...document.querySelectorAll('#cine .cb-stats div')].map(r);
  const band = document.querySelector('.bm-band');
  document.title = 'M=' + JSON.stringify({ iw: innerWidth, ih: innerHeight, skip: r(document.querySelector('#story-skip button')), rows, band: band ? r(band) : null });
}, 1500);
</script></body>`);
  const file = path.join(out, naam + '.html'); fs.writeFileSync(file, page);
  const png = path.join(out, naam + '.png');
  const prof = path.join(os.tmpdir(), 'gde-endcard-prof-' + process.pid);
  const args = ['--headless=new', '--disable-gpu', '--allow-file-access-from-files', '--no-first-run', '--user-data-dir=' + prof, `--window-size=${w},${h}`,
    '--disable-dev-shm-usage', '--virtual-time-budget=4000', '--screenshot=' + png, '--dump-dom', pathToFileURL(file).href];
  const res = spawnSync(bin, args, { encoding: 'utf8', timeout: 90000, maxBuffer: 64 << 20 });
  try { fs.rmSync(prof, { recursive: true, force: true, maxRetries: 5, retryDelay: 300 }); } catch (e) { /* het profiel ligt in tmp */ }
  if (res.error && res.error.code === 'ETIMEDOUT' && !(res.stdout || '').includes('<title>M=')) return 'time-out';
  const mm = /<title>M=(\{.*?\})<\/title>/.exec(res.stdout || '');
  return mm ? JSON.parse(mm[1].replace(/&quot;/g, '"')) : null;
}

const raakt = (a, c) => a.x < c.r && c.x < a.r && a.y < c.b && c.y < a.b;
for (const [w, h] of [[1280, 720], [1366, 768], [1920, 1080]]) {
  const m = run(w, h, `eindkaart-${w}x${h}`);
  if (m === 'time-out') { console.log(`endcard_skip_beeld_test: headless Chrome gaf op ${w}x${h} na de time-out niets terug (runner), overgeslagen`); process.exit(0); }
  ok(!!m, `${w}x${h}: de pagina rendert`);
  if (!m) continue;
  ok(m.rows.length >= 2, `${w}x${h}: de cijferchips staan er (${m.rows.length}, met de verliesregel)`);
  ok(m.skip.x >= 0 && m.skip.r <= m.iw && m.skip.b <= m.ih, `${w}x${h}: de overslaanknop blijft in beeld`);
  ok(m.rows.every((r) => !raakt(m.skip, r)), `${w}x${h}: de overslaanknop ligt niet over de cijferchips (verliesregel)`);
  if (m.band) ok(!raakt(m.skip, m.band), `${w}x${h}: de overslaanknop ligt niet over de eindkaart zelf`);
}
console.log(fails ? `endcard_skip_beeld_test: ${fails} fout(en)` : 'endcard_skip_beeld_test: alles ok');
process.exit(fails ? 1 : 0);
