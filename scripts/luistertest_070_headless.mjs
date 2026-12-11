// Headless proef van de luistertestpagina 0.70 (#1460): opent docs/kwaliteit-0.70/luistertest.html in een headless Chrome met een
// wegwerpprofiel in .scr/ van deze worktree, laat de pagina elk audiobestand laden (luistertestControle), telt mislukte verzoeken
// (geen 404 / ERR_FILE_NOT_FOUND), scriptfouten, en of een oordeel alleen onder gde-luistertest-070 belandt. Sluit alleen de eigen
// Chrome (eigen PID). Niet het spel: dit is een losse docs-pagina.
//   node scripts/luistertest_070_headless.mjs [--chrome=pad]
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const PAGE = path.join(ROOT, 'docs', 'kwaliteit-0.70', 'luistertest.html');
const arg = (k) => { const a = process.argv.find((x) => x.startsWith(`--${k}=`)); return a ? a.slice(k.length + 3) : null; };
const CHROME = arg('chrome') || process.env.GDE_CHROME || ['C:/Program Files/Google/Chrome/Application/chrome.exe', '/usr/bin/google-chrome', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'].find((p) => fs.existsSync(p));
if (!CHROME) { console.log('luistertest_070_headless: geen Chrome gevonden (zet GDE_CHROME), overgeslagen'); process.exit(0); }

const prof = path.join(ROOT, '.scr', `luistertest-chrome-${process.pid}`);
fs.mkdirSync(prof, { recursive: true });
const chrome = spawn(CHROME, ['--headless=new', '--remote-debugging-port=0', `--user-data-dir=${prof}`, '--no-first-run', '--no-default-browser-check', '--autoplay-policy=no-user-gesture-required', 'about:blank'], { stdio: 'ignore' });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let ws, id = 0;
const wachtend = new Map(), events = [];
function send(method, params = {}) { const i = ++id; ws.send(JSON.stringify({ id: i, method, params })); return new Promise((res, rej) => wachtend.set(i, { res, rej })); }

let fouten = 0;
const check = (cond, msg) => { console.log(`${cond ? 'goed' : 'FOUT'}: ${msg}`); if (!cond) fouten++; };
try {
  let port = null;
  for (let i = 0; i < 100 && !port; i++) { await sleep(100); try { port = fs.readFileSync(path.join(prof, 'DevToolsActivePort'), 'utf8').split('\n')[0]; } catch {} }
  if (!port) throw new Error('Chrome gaf geen debugpoort');
  const targets = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json();
  const page = targets.find((t) => t.type === 'page');
  ws = new WebSocket(page.webSocketDebuggerUrl);
  await new Promise((r, j) => { ws.onopen = r; ws.onerror = j; });
  ws.onmessage = (e) => { const m = JSON.parse(e.data); if (m.id && wachtend.has(m.id)) { const w = wachtend.get(m.id); wachtend.delete(m.id); m.error ? w.rej(new Error(m.error.message)) : w.res(m.result); } else if (m.method) events.push(m); };
  await send('Network.enable'); await send('Runtime.enable'); await send('Page.enable'); await send('Log.enable');
  await send('Page.navigate', { url: pathToFileURL(PAGE).href });
  for (let i = 0; i < 100 && !events.some((e) => e.method === 'Page.loadEventFired'); i++) await sleep(100);
  check(events.some((e) => e.method === 'Page.loadEventFired'), 'de pagina laadt');
  const ev = async (expr) => (await send('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true })).result.value;
  const titel = await ev('document.title');
  check(/Luistertest 0\.70/.test(titel), `titel: ${titel}`);
  const n = await ev('document.querySelectorAll(".item").length');
  check(n > 100, `${n} items op de pagina`);
  const t0 = Date.now();
  const res = await ev('window.luistertestControle()');
  check(res && res.fout.length === 0, `alle ${res && res.totaal} audiobestanden laden (${((Date.now() - t0) / 1000).toFixed(0)} s)${res && res.fout.length ? ': niet ' + res.fout.slice(0, 10).join(', ') : ''}`);
  const mislukt = events.filter((e) => e.method === 'Network.loadingFailed' && !e.params.canceled);
  const vier04 = events.filter((e) => e.method === 'Network.responseReceived' && e.params.response.status >= 400);
  check(!mislukt.length && !vier04.length, `geen mislukte verzoeken of 404 (${mislukt.length} mislukt, ${vier04.length} met status >= 400)${mislukt.length ? ': ' + mislukt.slice(0, 5).map((e) => e.params.errorText).join(', ') : ''}`);
  // een oordeel: Goed bij het eerste item, Fout met opmerking bij het tweede
  await ev(`(function(){var it=document.querySelectorAll('.item');it[0].querySelector('button.g').click();var i=it[1].querySelector('input');i.value='test';i.dispatchEvent(new Event('input'));return 1})()`);
  const keys = await ev('Object.keys(localStorage)');
  const st = await ev('JSON.parse(localStorage.getItem("gde-luistertest-070")||"{}")');
  check(keys.length === 1 && keys[0] === 'gde-luistertest-070', `localStorage alleen onder gde-luistertest-070 (${keys.join(', ')})`);
  check(Object.values(st).some((o) => o.o === 'goed') && Object.values(st).some((o) => o.o === 'fout' && o.m === 'test'), 'goed en fout met opmerking worden bewaard');
  const stand = await ev('document.getElementById("stand").textContent');
  check(/^2 van \d+ beoordeeld \(1 goed, 1 fout\)$/.test(stand), `stand bovenaan: ${stand}`);
  const tekst = await ev('window.luistertestTekst()');
  check(/Totaal: 1 goed, 1 fout/.test(tekst) && /FOUT .* :: test/.test(tekst), 'Kopieer oordelen geeft een tekstblok met de fout en de opmerking');
  const scriptfout = events.filter((e) => e.method === 'Runtime.exceptionThrown' || (e.method === 'Log.entryAdded' && e.params.entry.level === 'error' && !/ERR_FILE_NOT_FOUND/.test(e.params.entry.text)));
  check(!scriptfout.length, `geen scriptfouten${scriptfout.length ? ': ' + JSON.stringify(scriptfout[0].params).slice(0, 300) : ''}`);
  await ev('localStorage.removeItem("gde-luistertest-070")');
} catch (e) {
  fouten++; console.log('FOUT: ' + e.message);
} finally {
  try { ws && ws.close(); } catch {}
  // netjes afsluiten via de browser zelf (dan stoppen ook de kindprocessen), daarna pas de eigen PID
  const exited = new Promise((r) => chrome.once('exit', r));
  try {
    const port = fs.readFileSync(path.join(prof, 'DevToolsActivePort'), 'utf8').split('\n')[0];
    const ver = await (await fetch(`http://127.0.0.1:${port}/json/version`)).json();
    const bws = new WebSocket(ver.webSocketDebuggerUrl);
    await new Promise((r, j) => { bws.onopen = r; bws.onerror = j; });
    bws.send(JSON.stringify({ id: 1, method: 'Browser.close' }));
  } catch {}
  await Promise.race([exited, sleep(5000)]);
  if (chrome.exitCode === null) chrome.kill();
  let weg = false;
  for (let i = 0; i < 20 && !weg; i++) { try { fs.rmSync(prof, { recursive: true, force: true }); weg = true; } catch { await sleep(500); } }
  if (!weg) console.log(`let op: profielmap ${prof} kon niet weg (Chrome draait nog?)`);
}
console.log(`luistertest_070_headless: ${fouten ? fouten + ' fout' : 'alles goed'}`);
process.exit(fouten ? 1 : 0);
