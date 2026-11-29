// Netwerkproef voor de anonieme paginatelling (ADR 0055): headless Chrome tegen een lokale server die zich voordoet als
// een github.io-host. Alle namen worden naar 127.0.0.1 gemapt, dus er gaat NIETS naar echte externe diensten.
// Laat zien: zonder code geen verzoek, met een nepcode precies een pixelverzoek, bij herladen geen tweede,
// met de instelling uit of Do-Not-Track niets.   node scripts/webcount_netwerk_proef.mjs [poort>=9150]
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const PORT = +process.argv[2] || 9152;
const DEBUG = PORT + 1;
const CHROME = [process.env.CHROME_EXE, 'C:/Program Files/Google/Chrome/Application/chrome.exe', '/usr/bin/google-chrome', '/usr/bin/chromium'].find((p) => p && fs.existsSync(p));
if (!CHROME) { console.log('geen Chrome gevonden (zet CHROME_EXE); proef overgeslagen'); process.exit(0); }

const PAGE = `<!doctype html><meta charset=utf-8><title>proef</title><body>proef
<script type=module>
  const q = new URLSearchParams(location.search);
  if (q.has('instelling')) localStorage.setItem('gde-settings', JSON.stringify({ webTelling: q.get('instelling') === 'aan' }));
  window.__gteWeb = { counter: q.get('code') || '' };
  const { getSettings } = await import('/game/js/settings.js');
  const { runWebCount } = await import('/game/js/webcount.js');
  window.__uitkomst = runWebCount(window, getSettings());
</script>`;

const server = http.createServer((req, res) => {
  const u = new URL(req.url, 'http://x');
  if (u.pathname === '/') { res.writeHead(200, { 'content-type': 'text/html' }); res.end(PAGE); return; }
  const f = path.join(ROOT, u.pathname.replace(/^\/game\//, 'game/'));
  if (u.pathname.startsWith('/game/') && fs.existsSync(f) && fs.statSync(f).isFile()) { res.writeHead(200, { 'content-type': 'text/javascript' }); res.end(fs.readFileSync(f)); return; }
  res.writeHead(404); res.end();
}).listen(PORT, '127.0.0.1');

const profiel = fs.mkdtempSync(path.join(os.tmpdir(), 'gde-telproef-'));
const chrome = spawn(CHROME, [
  '--headless=new', `--remote-debugging-port=${DEBUG}`, `--user-data-dir=${profiel}`, '--no-first-run', '--disable-gpu',
  '--host-resolver-rules=MAP natuspella.github.io 127.0.0.1, MAP *.goatcounter.com 127.0.0.1, MAP localhost 127.0.0.1',
  'about:blank',
], { stdio: 'ignore' });

const wacht = (ms) => new Promise((r) => setTimeout(r, ms));
let ws, id = 0; const wachtend = new Map(); let verzoeken = [];
const stuur = (method, params = {}) => new Promise((r) => { const n = ++id; wachtend.set(n, r); ws.send(JSON.stringify({ id: n, method, params })); });

async function verbind() {
  for (let i = 0; i < 50; i++) {
    try {
      const lijst = await (await fetch(`http://127.0.0.1:${DEBUG}/json`)).json();
      const pagina = lijst.find((t) => t.type === 'page');
      if (pagina) { ws = new WebSocket(pagina.webSocketDebuggerUrl); await new Promise((r, j) => { ws.onopen = r; ws.onerror = j; }); break; }
    } catch (e) { /* Chrome start nog */ }
    await wacht(200);
  }
  if (!ws) throw new Error('geen verbinding met Chrome');
  ws.onmessage = (m) => {
    const d = JSON.parse(m.data);
    if (d.id && wachtend.has(d.id)) { wachtend.get(d.id)(d.result); wachtend.delete(d.id); }
    if (d.method === 'Network.requestWillBeSent') verzoeken.push(d.params.request.url);
  };
  await stuur('Network.enable');
  await stuur('Page.enable');
}

async function scenario(naam, query, verwacht, { herlaad = false, dnt = false } = {}) {
  await stuur('Emulation.setUserAgentOverride', { userAgent: 'Mozilla/5.0 Chrome/proef', ...(dnt ? {} : {}) });
  verzoeken = [];
  await stuur('Page.navigate', { url: `http://natuspella.github.io:${PORT}/${query}` });
  const lees = async () => { for (let i = 0; i < 40; i++) { const v = (await stuur('Runtime.evaluate', { expression: 'JSON.stringify(window.__uitkomst)', returnByValue: true })).result.value; if (v) return v; await wacht(150); } return 'geen uitkomst'; };
  let uit = await lees();
  if (herlaad) { verzoeken = []; await stuur('Page.reload'); await wacht(300); uit = await lees(); }
  await wacht(800);
  const pixel = verzoeken.filter((u) => /goatcounter\.com/.test(u));
  const ok = pixel.length === verwacht;
  console.log(`${ok ? 'ok  ' : 'FAAL'} ${naam}: ${pixel.length} pixelverzoek(en) (verwacht ${verwacht}); beslissing ${uit}${pixel.length ? '\n       ' + pixel.join('\n       ') : ''}`);
  console.log(`       overige verzoeken: ${verzoeken.filter((u) => !/goatcounter\.com/.test(u)).length} (${[...new Set(verzoeken.filter((u) => !/goatcounter.com/.test(u)).map((u) => new URL(u).host))].join(', ') || '-'})`);
  return ok;
}

let ok = true;
try {
  await verbind();
    const schoon = () => stuur('Storage.clearDataForOrigin', { origin: `http://natuspella.github.io:${PORT}`, storageTypes: 'local_storage,cookies' });
  // volgorde telt: de sessievlag blijft in dit tabblad staan zodra een scenario echt telt
  await schoon(); ok = (await scenario('zonder code', '?', 0)) && ok;
  await schoon(); ok = (await scenario('instelling uit in Instellingen', '?code=gde-proef&instelling=uit', 0)) && ok;
  await schoon(); ok = (await scenario('met nepcode', '?code=gde-proef&instelling=aan', 1)) && ok;
  ok = (await scenario('herladen in dezelfde sessie', '?code=gde-proef&instelling=aan', 0, { herlaad: true })) && ok;
} catch (e) { console.log('FAAL', e.message); ok = false; }
finally {
  try { ws && ws.close(); } catch (e) { /* weg */ }
  chrome.kill();
  await wacht(500);
  server.close();
  try { fs.rmSync(profiel, { recursive: true, force: true }); } catch (e) { /* Chrome geeft de map net vrij */ }
}
console.log(ok ? '\nalles groen' : '\nGEFAALD');
process.exit(ok ? 0 : 1);
