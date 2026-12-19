// Compiles the water mesh shader (all three quality profiles) and the terrain
// shader (with its far water) in headless Chrome with a software GL and reports
// any shader error (#181). A short-lived headless instance on a temporary
// profile; nothing is written to the game's storage. Skips without Chrome.
//   node scripts/shader_check.mjs
import http from 'node:http';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const CHROME = ['C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe', '/usr/bin/google-chrome', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'].find((p) => fs.existsSync(p));
// (een worktree zonder eigen build: de three.js naast de wereld van GAME_WORLD of GDE_PREBUILT_WORLD)
const THREE = [path.join(ROOT, 'desktop/build/game/vendor/npm/three@0.160.0/build/three.module.js'), path.join(ROOT, '../../../desktop/build/game/vendor/npm/three@0.160.0/build/three.module.js'),
  ...[process.env.GAME_WORLD, process.env.GDE_PREBUILT_WORLD].filter(Boolean).map((w) => path.join(w, '../vendor/npm/three@0.160.0/build/three.module.js'))].find((p) => fs.existsSync(p));
if (!CHROME || !THREE) { console.log('SKIP no Chrome or no vendored three.js'); process.exit(0); }

const PAGE = `<!doctype html><meta charset="utf-8"><script type="importmap">{"imports":{"https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js":"/vendor/three.module.js","three":"/vendor/three.module.js","three/addons/":"/vendorjsm/","https://cdn.jsdelivr.net/npm/three@0.160.0/examples/jsm/":"/vendorjsm/"}}</script>
<pre id="out">running</pre>
<script type="module">
const out = { errors: [], programs: 0, ok: false };
const origErr = console.error;
console.error = (...a) => { out.errors.push(a.join(' ').slice(0, 1500)); };
window.addEventListener('error', (e) => out.errors.push('window: ' + e.message));
try {
  const THREE = await import('https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js');
  const { createWaterMaterial } = await import('/js/water3d.js');
  const { createTerrainMaterial } = await import('/js/terrain3d.js');
  const r = new THREE.WebGLRenderer();
  r.setSize(64, 64);
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(60, 1, 0.1, 1000);
  cam.position.set(0, 20, 20); cam.lookAt(0, 0, 0);
  scene.add(new THREE.DirectionalLight(0xffffff, 1), new THREE.AmbientLight(0xffffff, 0.5));
  const geo = new THREE.PlaneGeometry(40, 40, 4, 4); geo.rotateX(-Math.PI / 2);
  const n = geo.getAttribute('position').count;
  geo.setAttribute('aEdge', new THREE.Float32BufferAttribute(new Float32Array(n).fill(3), 1));
  geo.setAttribute('aFlow', new THREE.Float32BufferAttribute(new Float32Array(n * 2), 2));
  for (const q of [0, 1, 2]) {
    const m = createWaterMaterial();
    m.defines.WATER_Q = q; m.needsUpdate = true;
    const mesh = new THREE.Mesh(geo, m); mesh.position.y = 0.1; scene.add(mesh);
    r.render(scene, cam);
    scene.remove(mesh);
    out['water' + q] = true;
  }
  const t = new THREE.Mesh(new THREE.PlaneGeometry(40, 40).rotateX(-Math.PI / 2), createTerrainMaterial());
  scene.add(t);
  for (const q of [0, 1, 2]) {
    t.material.defines = { ...(t.material.defines || {}), WATER_Q: q }; t.material.needsUpdate = true;
    r.render(scene, cam);
    out['terrain' + q] = true;
  }
  // de verre gebouwlaag met de vier niveaus (docs/LOD-GEBOUWEN.md): een gestroomde tegel met gebouwen in N1 (met dak), N2 en N3 (rij
  // met gedeelde muren, een doos), echt gebouwd door farlod.js en getekend via de multidraw-pool
  const { createFarLOD, lodShared } = await import('/js/farlod.js');
  const { drawHub } = await import('/js/multidraw3d.js');
  scene.add(drawHub.root);
  const map = { geoVer: 0, geoLog: [], resident: new Set(), buildingGrid: null, roadGrid: null, greenGrid: null, terrainOn: false };
  const far = createFarLOD(scene, map, { flatGeometry: () => null, colors: { roads: { normal: 0x777777 }, sidewalk: 0x999999, green: 0x55aa55 }, sidewalkExtra: 0 });
  const box = (x, y, w, d, h, rk) => { const pts = [[x, y], [x + w, y], [x + w, y + d], [x, y + d]]; return { pts, h, rk, bounds: [x, y, x + w, y + d] }; };
  const bs = [box(190, 0, 6, 10, 2, 'gable'), box(196, 0, 6, 10, 2, 'hip'), box(400, 0, 6, 10, 2), box(406, 0, 6, 10, 2), box(700, 0, 6, 10, 3), box(706, 0, 6, 10, 3), box(720, 0, 12, 9, 4)];
  far.addStreamTile('proef', 0, -400, 1200, { buildings: bs });
  lodShared().uLodBand.value = 12;
  out.dbg = [];
  for (let i = 0; i < 40 && !(far.stats.tiles > 0); i++) { far.update(0, 0, 900, 900, 170, { budgetMs: 50 }); out.dbg.push(JSON.stringify(far.stats)); await new Promise((q) => setTimeout(q, 100)); } // de werker (geojobs.js) bouwt de tegel
  out.farTiles = far.stats.tiles; out.farTris = far.stats.triangles;
  cam.position.set(-20, 30, 5); cam.lookAt(400, 0, 5); cam.far = 2000; cam.updateProjectionMatrix();
  drawHub.syncMaterials && drawHub.syncMaterials();
  r.render(scene, cam);
  out.farlod = far.stats.triangles > 0;
  out.programs = r.info.programs.length;
  out.ok = true;
} catch (e) { out.errors.push('exception: ' + (e && e.stack || e)); }
document.getElementById('out').textContent = JSON.stringify(out);
</script>`;

const server = http.createServer((req, res) => {
  const u = decodeURIComponent(req.url.split('?')[0]);
  if (u === '/check.html') { res.setHeader('content-type', 'text/html'); res.end(PAGE); return; }
  const JSM = path.resolve(path.dirname(THREE), '../examples/jsm');
  const f = path.resolve(u === '/vendor/three.module.js' ? THREE : u.startsWith('/vendorjsm/') ? path.join(JSM, u.slice(11)) : path.join(ROOT, 'game', u));
  if (!f.startsWith(path.resolve(ROOT, 'game') + path.sep) && !f.startsWith(JSM + path.sep) && f !== path.resolve(THREE)) { res.statusCode = 403; res.end(); return; }
  fs.readFile(f, (e, b) => { if (e) { res.statusCode = 404; res.end(); } else { res.setHeader('content-type', f.endsWith('.js') ? 'text/javascript' : 'application/octet-stream'); res.end(b); } });
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const port = server.address().port;
const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'gde-shader-'));
const child = spawn(CHROME, ['--headless=new', '--no-first-run', '--no-default-browser-check', `--user-data-dir=${profile}`, '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--virtual-time-budget=20000', '--dump-dom', `http://127.0.0.1:${port}/check.html?perfoff=werkerbouw`], { stdio: ['ignore', 'pipe', 'ignore'] });
let dom = '';
child.stdout.on('data', (d) => { dom += d; });
const killer = setTimeout(() => child.kill(), 90000);
await new Promise((r) => child.on('close', r));
clearTimeout(killer);
server.close();
try { fs.rmSync(profile, { recursive: true, force: true }); } catch { /* a locked file in the temp profile */ }
const m = dom.match(/<pre id="out">([\s\S]*?)<\/pre>/);
let out;
try { out = JSON.parse(m[1].replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&')); } catch { console.log('FAIL no result from the page:', (m && m[1] || dom).slice(0, 300)); process.exit(1); }
if (process.env.SHADER_DEBUG) console.log(out.errors, out.dbg);
const bad = out.errors.filter((e) => /Shader Error|Program Info Log|exception|window:/i.test(e));
console.log(`programs ${out.programs}; water ${[0, 1, 2].map((q) => out['water' + q] ? 'ok' : 'x').join('')}, terrain ${[0, 1, 2].map((q) => out['terrain' + q] ? 'ok' : 'x').join('')}, verre gebouwlaag ${out.farlod ? 'ok' : 'x'} (${out.farTiles} tegel, ${out.farTris} driehoeken)`);
for (const e of bad) console.log('FAIL ' + e.slice(0, 800));
console.log(out.ok && out.farlod && !bad.length ? 'shaders compile' : 'SHADER CHECK FAILED');
process.exit(out.ok && out.farlod && !bad.length ? 0 : 1);
