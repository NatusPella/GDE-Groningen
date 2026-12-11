// Contactvellen van alle voertuigen (1920x1080, 4x3 cellen) met headless Chrome: geen Electron, geen spel, nooit poort 9000.
//   node scripts/voertuigen_contactvel.mjs <blad,blad,...> [--out=<map>] [--page=<pagina in scripts/>]   (bladen: zie SHEETS in de pagina;
//   standaard voertuigen_contactvel.page.html, voor voorwerpen in de hand in films: --page=handvoorwerpen_contactvel.page.html)
// De PNG's en het rapport (aantal driehoeken, maat, wielen, mensen per cel) komen in de uitvoermap (standaard .scr/voertuigen-28-11).
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { vindVendorCache } from './lib/vendorcache.mjs';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const outArg = args.find((a) => a.startsWith('--out='));
const pageArg = args.find((a) => a.startsWith('--page='));
const PAGINA = pageArg ? pageArg.slice(7) : 'voertuigen_contactvel.page.html';
const UIT = outArg ? path.resolve(outArg.slice(6)) : path.join(ROOT, '.scr', 'voertuigen-28-11');
const bladen = (args.find((a) => !a.startsWith('--')) || 'auto-schuin').split(',');
const CHROME = ['C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'].find((p) => fs.existsSync(p));
const vendor = vindVendorCache(ROOT).dirs[0];
if (!vendor) throw new Error('geen vendor-cache gevonden (cd desktop && npm run stage)');
const wacht = (ms) => new Promise((r) => setTimeout(r, ms));
fs.mkdirSync(UIT, { recursive: true });

async function run(blad) {
  const port = 9400 + Math.floor(Math.random() * 500);
  const profiel = path.join(ROOT, '.scr', 'chrome-' + process.pid + '-' + blad);
  fs.mkdirSync(profiel, { recursive: true });
  const pagina = pathToFileURL(path.join(ROOT, 'scripts', PAGINA)).href;
  const url = pagina + '?sheet=' + blad + '&root=' + encodeURIComponent(pathToFileURL(ROOT).href + '/') + '&vendor=' + encodeURIComponent(pathToFileURL(path.join(vendor, 'npm')).href + '/');
  const chrome = spawn(CHROME, ['--headless=new', `--remote-debugging-port=${port}`, `--user-data-dir=${profiel}`, '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--hide-scrollbars', '--allow-file-access-from-files', '--no-first-run', '--window-size=1920,1080', url], { stdio: 'ignore' });
  try {
    let ws = null;
    for (let i = 0; i < 60 && !ws; i++) {
      try { const tabs = await (await fetch(`http://127.0.0.1:${port}/json`)).json(); ws = tabs.find((t) => t.type === 'page').webSocketDebuggerUrl; } catch { await wacht(250); }
    }
    if (!ws) throw new Error('Chrome start niet');
    const sock = new WebSocket(ws);
    await new Promise((r) => { sock.onopen = r; });
    let id = 0; const wachtend = new Map();
    sock.onmessage = (m) => { const d = JSON.parse(m.data); if (d.id && wachtend.has(d.id)) { wachtend.get(d.id)(d); wachtend.delete(d.id); } };
    const cdp = (method, params = {}) => new Promise((r) => { const n = ++id; wachtend.set(n, r); sock.send(JSON.stringify({ id: n, method, params })); });
    const ev = async (expr) => (await cdp('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true })).result.result.value;
    let titel = '';
    for (let i = 0; i < 480; i++) { await wacht(250); titel = (await ev('document.title + "|" + (document.querySelector("pre") ? document.querySelector("pre").textContent : "")')) || ''; if (titel.startsWith('klaar') || titel.startsWith('FOUT')) break; }
    if (!titel.startsWith('klaar')) { console.log('MISLUKT', blad, titel.slice(0, 600)); return; }
    const data = await ev('window.neem()');
    fs.writeFileSync(path.join(UIT, blad + '.png'), Buffer.from(data.split(',')[1], 'base64'));
    const rapport = await ev('JSON.stringify(window.rapport)');
    fs.writeFileSync(path.join(UIT, blad + '.json'), rapport);
    const r = JSON.parse(rapport);
    console.log(blad, 'ok', r.length, 'cellen', r.filter((c) => c.fout).length, 'fouten', r.filter((c) => c.waarschuwing).length, 'waarschuwingen');
    for (const c of r) if (c.fout || c.waarschuwing) console.log('  ', c.label, c.fout || c.waarschuwing);
    sock.close();
  } finally {
    chrome.kill();
    await wacht(700);
    try { fs.rmSync(profiel, { recursive: true, force: true, maxRetries: 5, retryDelay: 300 }); } catch { /* blijft hooguit staan in .scr */ }
  }
}
for (const b of bladen) await run(b);
