// Contactvel van de interieurs (#1554): alle soorten in één beeld, deurbeeld (oog op 1,6 m in de deur) per soort, zodat de eigenaar de look
// in één keer kan beoordelen. Zelfde headless-Chrome-opzet als interior_mock_render.mjs (swiftshader, geen Electron, geen wereld, synthetische
// panden uit interior_fixtures.mjs), maar één canvas met een raster en een label per cel.
//   node scripts/interior_contactvel.mjs [--uit=<map>] [--zonder-licht] [--cols=5] [--only=winkel/bakker,woning]
// Standaard naar docs/kwaliteit-0.70/fase2/gebouwen/interieurs_contactvel.png. --zonder-licht zet het ingebakken warme licht uit (om te vergelijken).
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { vindVendorCache } from './lib/vendorcache.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const arg = (k) => { const a = process.argv.find((x) => x.startsWith(`--${k}=`)); return a ? a.slice(k.length + 3) : null; };
const OUT = path.resolve(arg('uit') || path.join(ROOT, 'docs/kwaliteit-0.70/fase2/gebouwen'));
const cache = vindVendorCache(ROOT).dirs;
const THREE_FILE = cache.map((d) => path.join(d, 'npm/three@0.160.0/build/three.module.js')).find((f) => fs.existsSync(f));
const CHROME = arg('chrome') || ['C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe', '/usr/bin/google-chrome', '/usr/bin/chromium'].find((p) => fs.existsSync(p));
if (!CHROME) { console.log('SKIP geen Chrome gevonden'); process.exit(0); }
if (!THREE_FILE) { console.log('SKIP three.js ontbreekt in de vendor-cache (cd desktop && npm run stage)'); process.exit(0); }
fs.mkdirSync(OUT, { recursive: true });
const CASES = (arg('only') || 'winkel/supermarkt,winkel/bakker,winkel/slager,winkel/kleding,winkel/kapper,winkel/bloemist,horeca/cafe,horeca/kroeg,horeca/restaurant,woning,woning/appartement,woning/studentenkamer,kantoor,kerk,bibliotheek,garage/werkplaats,publiek/politie,publiek/apotheek,publiek/hotel,station').split(',');
const WARM = process.argv.includes('--zonder-licht') ? 0 : 1;
const COLS = Number(arg('cols') || 5);
const NAME = WARM ? 'interieurs_contactvel.png' : 'interieurs_contactvel_zonder_licht.png';

const PAGE = `<!doctype html><meta charset="utf-8"><title>interieur contactvel</title>
<script type="importmap">{"imports":{"https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js":"/__three.js"}}</script>
<body style="margin:0;background:#222">
<script type="module">
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';
import { planInterior } from '/game/js/interiorrules.js';
import { buildInteriorGeometry, solidMaterial, lampMaterial, glassMaterial } from '/game/js/interiorbuild3d.js';
import { building } from '/scripts/interior_fixtures.mjs';
import { mulberry32 } from '/game/js/rng.js';
const cases = ${JSON.stringify(CASES)}, WARM = ${WARM}, COLS = ${COLS};
const SIZES = { winkel: [8, 11], horeca: [9, 12], kantoor: [10, 14], woning: [7, 11], kerk: [11, 26], station: [14, 14], bibliotheek: [13, 14], garage: [9, 12], publiek: [10, 12] };
const CW = 384, CH = 240;
const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
renderer.setSize(CW, CH); document.body.appendChild(renderer.domElement);
const rows = Math.ceil(cases.length / COLS);
const out = document.createElement('canvas'); out.width = CW * COLS; out.height = CH * rows;
const g = out.getContext('2d'); g.fillStyle = '#222'; g.fillRect(0, 0, out.width, out.height);
let i = 0;
for (const spec of cases) {
  const [kind, sub = null] = spec.split('/');
  const [w, d] = SIZES[kind] || [9, 12];
  const { b, spot } = building(kind, sub, w, d, mulberry32(5));
  const plan = planInterior(b, { spot });
  const cx = (i % COLS) * CW, cy = Math.floor(i / COLS) * CH; i++;
  if (!plan.ok) { g.fillStyle = '#fff'; g.fillText(spec + ': ' + plan.why, cx + 8, cy + 20); continue; }
  const { geometry } = buildInteriorGeometry(plan, 0, { x: 0, y: 0 }, { warm: WARM });
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x9ec3e0);
  scene.add(new THREE.AmbientLight(0xffffff, 0.9));
  const sun = new THREE.DirectionalLight(0xfff2dd, 1.2); sun.position.set(-3, 8, 4); scene.add(sun);
  scene.add(new THREE.Mesh(geometry, [solidMaterial, lampMaterial, glassMaterial]));
  const hall = plan.hall, fr = plan.frame;
  const toW = (u, v) => [fr.ox + fr.tx * u - fr.nx * v, fr.oy + fr.ty * u - fr.ny * v];
  const cam = new THREE.PerspectiveCamera(72, CW / CH, 0.05, 80);
  const [ex, ey] = toW(0, 0.9), [lx, ly] = toW(0, hall.v1 * 0.8);
  cam.position.set(ex, 1.6, ey); cam.lookAt(lx, 1.2, ly);
  renderer.render(scene, cam);
  g.drawImage(renderer.domElement, cx, cy);
  g.fillStyle = 'rgba(0,0,0,0.55)'; g.fillRect(cx, cy, CW, 20);
  g.fillStyle = '#fff'; g.font = '13px sans-serif'; g.fillText(spec + '  ' + plan.label, cx + 6, cy + 14);
  geometry.dispose();
}
await fetch('/png', { method: 'POST', body: out.toDataURL('image/png').split(',')[1] });
await fetch('/done', { method: 'POST', body: 'ok' });
</script>`;

let chrome = null;
const srv = http.createServer((req, res) => {
  const u = new URL(req.url, 'http://x');
  if (req.method === 'POST') {
    const chunks = [];
    req.on('data', (c) => chunks.push(c));
    req.on('end', () => {
      if (u.pathname === '/png') { fs.writeFileSync(path.join(OUT, NAME), Buffer.from(Buffer.concat(chunks).toString(), 'base64')); res.end('ok'); }
      else if (u.pathname === '/done') { res.end('ok'); console.log('geschreven: ' + path.join(OUT, NAME)); setTimeout(() => { try { chrome.kill(); } catch (e) { /* al weg */ } srv.close(); process.exit(0); }, 300); }
      else res.end('?');
    });
    return;
  }
  if (u.pathname === '/') { res.setHeader('content-type', 'text/html'); res.end(PAGE); return; }
  const file = u.pathname === '/__three.js' ? THREE_FILE : path.join(ROOT, u.pathname);
  if ((!file.startsWith(ROOT) && file !== THREE_FILE) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) { res.statusCode = 404; res.end('404'); return; }
  res.setHeader('content-type', 'text/javascript');
  res.end(fs.readFileSync(file));
});
srv.listen(0, '127.0.0.1', () => {
  const port = srv.address().port;
  const profile = fs.mkdtempSync(path.join(process.env.TEMP || '/tmp', 'gde-contactvel-'));
  chrome = spawn(CHROME, ['--headless=new', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-first-run', '--disable-extensions', `--user-data-dir=${profile}`, '--window-size=1200,800', `http://127.0.0.1:${port}/`], { stdio: 'ignore' });
  setTimeout(() => { console.log('TIMEOUT: het contactvel werd niet klaar'); try { chrome.kill(); } catch (e) { /* al weg */ } process.exit(1); }, 150000);
});
