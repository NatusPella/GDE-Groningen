// Headless-Chrome-harnas voor proefpagina's op de echte spelcode (controllerauditl 29-11): een statische server die game/ van deze
// uitcheck laat voorgaan op een bestaande, al gebouwde stage (wereld, audio, modellen: niets gekopieerd), plus een kleine CDP-client.
// Geen Electron, geen nieuwe stage. Poort >= 9150 (9130 is van de eigenaar).
import http from 'node:http';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const MIME = { '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.html': 'text/html', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.wasm': 'application/wasm', '.glb': 'model/gltf-binary', '.ogg': 'audio/ogg', '.mp3': 'audio/mpeg', '.woff2': 'font/woff2', '.gdt': 'application/octet-stream', '.webmanifest': 'application/manifest+json' };

export function startServer({ port, stageDir, gameDir = path.join(ROOT, 'game') }) {
  const server = http.createServer((req, res) => {
    let p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    if (p === '/') p = '/index.html';
    for (const base of [gameDir, stageDir]) {
      const f = path.join(base, p);
      if (!f.startsWith(base)) continue;
      try { if (fs.statSync(f).isFile()) { res.writeHead(200, { 'Content-Type': MIME[path.extname(f)] || 'application/octet-stream', 'Cache-Control': 'no-store' }); fs.createReadStream(f).pipe(res); return; } } catch { /* volgende basis */ }
    }
    res.writeHead(404); res.end('niet gevonden');
  });
  return new Promise((r) => server.listen(port, () => r(server)));
}

export async function launchChrome({ debugPort, profileDir, url, args = [] }) {
  const exe = process.env.CHROME_EXE || 'C:/Program Files/Google/Chrome/Application/chrome.exe';
  const proc = spawn(exe, ['--headless=new', `--remote-debugging-port=${debugPort}`, `--user-data-dir=${profileDir}`, '--no-first-run', '--disable-gpu-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--window-size=1280,720', '--autoplay-policy=no-user-gesture-required', '--mute-audio', ...args, url], { stdio: 'ignore' });
  let targets;
  for (let i = 0; i < 60; i++) {
    await new Promise((r) => setTimeout(r, 500));
    try { targets = await (await fetch(`http://localhost:${debugPort}/json`)).json(); if (targets.some((t) => t.type === 'page')) break; } catch { /* nog niet */ }
  }
  const page = targets.find((t) => t.type === 'page');
  const ws = new WebSocket(page.webSocketDebuggerUrl);
  await new Promise((r, j) => { ws.onopen = r; ws.onerror = j; });
  let id = 0; const wacht = new Map(); const events = [];
  ws.onmessage = (m) => { const d = JSON.parse(m.data); if (d.id && wacht.has(d.id)) { wacht.get(d.id)(d); wacht.delete(d.id); } else events.push(d); };
  const send = (method, params = {}) => new Promise((r) => { const i = ++id; wacht.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); });
  await send('Runtime.enable'); await send('Page.enable');
  const evalJs = async (expr, timeout = 120000) => {
    const d = await send('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true, timeout });
    if (d.result && d.result.exceptionDetails) throw new Error(d.result.exceptionDetails.exception ? d.result.exceptionDetails.exception.description : d.result.exceptionDetails.text);
    return d.result.result.value;
  };
  const shot = async (file) => { const d = await send('Page.captureScreenshot', { format: 'png' }); fs.writeFileSync(file, Buffer.from(d.result.data, 'base64')); };
  const close = async () => { try { await send('Browser.close'); } catch { /* weg */ } try { ws.close(); } catch { /* weg */ } setTimeout(() => proc.kill(), 1500); };
  return { send, evalJs, shot, close, events, pid: proc.pid };
}
export const tmpProfile = (naam) => fs.mkdtempSync(path.join(os.tmpdir(), naam + '-'));
