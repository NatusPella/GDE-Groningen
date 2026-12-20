// Hero-landmarks provincie: de zelfstandige galerij docs/hero-provincie.html (docs/LANDMARKS-HERO-PROVINCIE.md).
//   node scripts/hero_provincie_galerij.mjs [--check]
// Eén bestand, zonder foto's: per model de plattegrondcontour (SVG), de cijfers (hoogte, voetafdruk, driehoeken per niveau) en een 3D-weergave
// van het massaniveau (three via de CDN, de geometrie ingebed als gzip + base64), met per gebouw de knoppen Goed / Aanpassen / Weg, een
// tekstveld en bovenaan "Kopieer mijn feedback" (alles als tekst op het klembord). De galerij is gegenereerd uit de modellen: --check
// vergelijkt alleen (de test gebruikt dat). Niets gaat naar een server; de feedback blijft in de browser tot je hem kopieert.
import fs from 'node:fs';
import zlib from 'node:zlib';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildModel, Reg } from './lib/heroprovincie_lib.mjs';
import { sameGzip } from './lib/gzip_norm.mjs';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = path.join(ROOT, 'docs', 'hero-provincie.html');
const { PROV_ENTRIES, PROV_SITES } = Reg;
const { HERO_PROV_SITES } = await import('../game/js/landmarks/heroprovincie_sites.js');
void HERO_PROV_SITES;

const toSrgb = (v) => Math.round(255 * (v <= 0.0031308 ? 12.92 * v : 1.055 * Math.pow(v, 1 / 2.4) - 0.055));
const models = [];
for (const e of PROV_ENTRIES) {
  const m0 = buildModel(e, { len: e.len, wid: e.wid }, 0), m1 = buildModel(e, { len: e.len, wid: e.wid }, 1);
  const far = new (await import('../game/js/landmarks/herokit.js')).HeroBuilder(1);
  for (const _ of e.far(far, { len: e.len, wid: e.wid, h: e.realH })) void _;
  // the mass level as positions (int16) and colours (uint8) over all groups
  let n = 0; for (const g of m1.B.groups) n += g.p.length / 3;
  let mx = 0; for (const g of m1.B.groups) for (const v of g.p) mx = Math.max(mx, Math.abs(v));
  const sc = 32767 / (mx || 1);
  const pos = new Int16Array(n * 3), col = new Uint8Array(n * 3), grp = new Uint8Array(n);
  let o = 0, gi = 0;
  m1.B.groups.forEach((g, gIdx) => { for (let i = 0; i < g.p.length; i += 3) { pos[o] = Math.round(g.p[i] * sc); pos[o + 1] = Math.round(g.p[i + 1] * sc); pos[o + 2] = Math.round(g.p[i + 2] * sc); col[o] = toSrgb(g.c[i]); col[o + 1] = toSrgb(g.c[i + 1]); col[o + 2] = toSrgb(g.c[i + 2]); grp[gi++] = gIdx; o += 3; } });
  const buf = Buffer.concat([Buffer.from(pos.buffer), Buffer.from(col.buffer), Buffer.from(grp.buffer)]);
  const sites = PROV_SITES.filter((s) => s.model === e.id);
  const poly = e.round || !e.poly ? Array.from({ length: 40 }, (_, i) => [Math.cos((i / 40) * Math.PI * 2) * Math.min(e.len, e.wid) / 2, Math.sin((i / 40) * Math.PI * 2) * Math.min(e.len, e.wid) / 2]) : e.poly;
  models.push({ id: e.id, fam: e.fam, h: e.realH, len: e.len, wid: e.wid, tri: [m0.tris, m1.tris, far.triangleCount], sites: sites.map((s) => ({ id: s.id, name: s.name, src: s.osm, hsrc: s.hSrc })), poly, scale: sc, n, data: zlib.gzipSync(buf, { level: 9 }).toString('base64') });
}

const html = `<!doctype html>
<html lang="nl">
<head>
<meta charset="utf-8">
<title>Hero-landmarks provincie: haven, industrie, energie en kust</title>
<meta name="viewport" content="width=device-width, initial-scale=1">
<style>
:root{color-scheme:light dark;--bg:#f4f1ea;--fg:#23221f;--card:#fff;--line:#d8d2c4;--acc:#2f6f5e}
@media (prefers-color-scheme:dark){:root{--bg:#1d1f1e;--fg:#ece8dd;--card:#272a28;--line:#3c403d;--acc:#6fbfa8}}
body{margin:0;font:14px/1.45 system-ui,sans-serif;background:var(--bg);color:var(--fg)}
header{position:sticky;top:0;z-index:5;background:var(--bg);border-bottom:1px solid var(--line);padding:10px 16px;display:flex;gap:12px;align-items:center;flex-wrap:wrap}
header h1{font-size:16px;margin:0}header button,.fb button{font:inherit;padding:5px 10px;border:1px solid var(--line);background:var(--card);color:var(--fg);border-radius:6px;cursor:pointer}
header .count{opacity:.7}
main{display:grid;grid-template-columns:minmax(300px,520px) 1fr;gap:16px;padding:16px}
#viewer{position:sticky;top:60px;height:calc(100vh - 80px);background:var(--card);border:1px solid var(--line);border-radius:8px;overflow:hidden}
#viewer canvas{width:100%;height:100%;display:block}
#vlabel{position:absolute;left:10px;top:8px;background:rgba(0,0,0,.55);color:#fff;padding:3px 8px;border-radius:4px;font-size:12px}
.list{display:flex;flex-direction:column;gap:10px}
.card{background:var(--card);border:1px solid var(--line);border-radius:8px;padding:10px;display:grid;grid-template-columns:130px 1fr;gap:10px}
.card.sel{outline:2px solid var(--acc)}
.card h3{margin:0 0 2px;font-size:14px}.card .meta{font-size:12px;opacity:.8}
.card svg{width:130px;height:100px;background:rgba(127,127,127,.08);border-radius:4px}
.fb{grid-column:1/3;display:flex;gap:6px;align-items:flex-start;flex-wrap:wrap}
.fb textarea{flex:1;min-width:180px;height:34px;font:inherit;background:var(--bg);color:var(--fg);border:1px solid var(--line);border-radius:6px;padding:4px}
.fb button.on{background:var(--acc);color:#fff;border-color:var(--acc)}
.src{font-size:12px;opacity:.7;padding:0 16px 20px}
@media(max-width:900px){main{grid-template-columns:1fr}#viewer{position:relative;top:0;height:320px}}
</style>
</head>
<body>
<header>
<h1>Hero-landmarks provincie: haven, industrie, energie en kust</h1>
<span class="count" id="count"></span>
<button id="copy">Kopieer mijn feedback</button>
<span id="copied" class="count"></span>
</header>
<main>
<div id="viewer"><div id="vlabel">Kies een gebouw</div></div>
<div class="list" id="list"></div>
</main>
<p class="src">Alle modellen zijn procedureel gebouwd op de echte omtrek en hoogte (OpenStreetMap, ODbL; hoogtes uit 3D BAG, CC BY). Het uiterlijk is bijgesteld met straatbeeld van Mapillary-bijdragers (CC BY-SA 4.0); er staan geen foto's in dit bestand. De namen zijn verzonnen werktitels. Het 3D-beeld toont het massaniveau (niveau 1); het heroniveau (niveau 0, 6.000 tot 60.000 driehoeken) wordt in het spel getoond binnen 80 tot 180 m.</p>
<script type="module">
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';
import { OrbitControls } from 'https://cdn.jsdelivr.net/npm/three@0.160.0/examples/jsm/controls/OrbitControls.js';
const MODELS = ${JSON.stringify(models)};
const fb = {};
try { Object.assign(fb, JSON.parse(localStorage.getItem('hero-provincie-feedback') || '{}')); } catch (e) { /* geen opslag */ }
const save = () => { try { localStorage.setItem('hero-provincie-feedback', JSON.stringify(fb)); } catch (e) { /* geen opslag */ } };
const list = document.getElementById('list');
document.getElementById('count').textContent = MODELS.length + ' modellen, ' + MODELS.reduce((a, m) => a + m.sites.length, 0) + ' plaatsen';
const svgOf = (m) => {
  const xs = m.poly.map((p) => p[0]), zs = m.poly.map((p) => p[1]);
  const x0 = Math.min(...xs), x1 = Math.max(...xs), z0 = Math.min(...zs), z1 = Math.max(...zs), s = Math.min(120 / (x1 - x0 || 1), 90 / (z1 - z0 || 1));
  const pts = m.poly.map((p) => ((p[0] - (x0 + x1) / 2) * s + 65).toFixed(1) + ',' + ((p[1] - (z0 + z1) / 2) * s + 50).toFixed(1)).join(' ');
  const bw = (x1 - x0) * s, bh = (z1 - z0) * s;
  return '<svg viewBox="0 0 130 100"><rect x="' + (65 - bw / 2) + '" y="' + (50 - bh / 2) + '" width="' + bw + '" height="' + bh + '" fill="none" stroke="currentColor" stroke-opacity=".3" stroke-dasharray="3 3"/><polygon points="' + pts + '" fill="#2f6f5e" fill-opacity=".35" stroke="#2f6f5e"/></svg>';
};
const fmt = (n) => n.toLocaleString('nl-NL');
for (const m of MODELS) {
  const card = document.createElement('div'); card.className = 'card'; card.id = 'c-' + m.id;
  const names = m.sites.map((s) => s.name).join(', ');
  card.innerHTML = svgOf(m) + '<div><h3>' + (m.sites[0] ? m.sites[0].name : m.id) + (m.sites.length > 1 ? ' (en ' + (m.sites.length - 1) + ' gelijke)' : '') + '</h3><div class="meta">' + m.fam + ' &middot; ' + m.len + ' x ' + m.wid + ' m &middot; hoogte ' + m.h + ' m (' + (m.sites[0] ? m.sites[0].hsrc : '') + ')<br>driehoeken: hero ' + fmt(m.tri[0]) + ' &middot; massa ' + fmt(m.tri[1]) + ' &middot; ver ' + m.tri[2] + '<br>' + (m.sites[0] ? m.sites[0].src : '') + '</div></div>' +
    '<div class="fb"><button data-k="Goed">Goed</button><button data-k="Aanpassen">Aanpassen</button><button data-k="Weg">Weg</button><textarea placeholder="Wat moet er anders?"></textarea></div>';
  const st = fb[m.id] || { k: '', t: '' };
  const btns = [...card.querySelectorAll('button')], ta = card.querySelector('textarea');
  const paint = () => btns.forEach((b) => b.classList.toggle('on', b.dataset.k === st.k));
  ta.value = st.t; paint();
  btns.forEach((b) => b.addEventListener('click', (ev) => { ev.stopPropagation(); st.k = st.k === b.dataset.k ? '' : b.dataset.k; fb[m.id] = st; save(); paint(); }));
  ta.addEventListener('input', () => { st.t = ta.value; fb[m.id] = st; save(); });
  ta.addEventListener('click', (ev) => ev.stopPropagation());
  card.title = names;
  card.addEventListener('click', () => show(m));
  list.appendChild(card);
}
document.getElementById('copy').addEventListener('click', async () => {
  const lines = MODELS.filter((m) => fb[m.id] && (fb[m.id].k || fb[m.id].t)).map((m) => '[' + m.id + '] ' + (m.sites[0] ? m.sites[0].name : '') + ': ' + (fb[m.id].k || '-') + (fb[m.id].t ? ' - ' + fb[m.id].t.replace(/\\n/g, ' ') : ''));
  const text = 'Feedback hero-landmarks provincie\\n' + (lines.join('\\n') || '(niets ingevuld)');
  try { await navigator.clipboard.writeText(text); document.getElementById('copied').textContent = 'Gekopieerd (' + lines.length + ' regels)'; }
  catch (e) { const ta = document.createElement('textarea'); ta.value = text; document.body.appendChild(ta); ta.select(); document.execCommand('copy'); ta.remove(); document.getElementById('copied').textContent = 'Gekopieerd (' + lines.length + ' regels)'; }
});
// the 3D view of the mass level
const view = document.getElementById('viewer');
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(2, devicePixelRatio));
view.appendChild(renderer.domElement);
const scene = new THREE.Scene(); scene.background = new THREE.Color(0xcfe3ee);
const cam = new THREE.PerspectiveCamera(40, 1, 0.5, 5000);
const ctl = new OrbitControls(cam, renderer.domElement); ctl.enableDamping = true;
scene.add(new THREE.HemisphereLight(0xffffff, 0x8a8576, 1.1));
const sun = new THREE.DirectionalLight(0xfff2dc, 1.6); sun.position.set(80, 140, 60); scene.add(sun);
const ground = new THREE.Mesh(new THREE.PlaneGeometry(4000, 4000), new THREE.MeshLambertMaterial({ color: 0x8aa06a })); ground.rotation.x = -Math.PI / 2; ground.position.y = -0.05; scene.add(ground);
let cur = null;
const resize = () => { const r = view.getBoundingClientRect(); renderer.setSize(r.width, r.height, false); cam.aspect = r.width / r.height; cam.updateProjectionMatrix(); };
addEventListener('resize', resize);
async function unpack(m) {
  const bin = Uint8Array.from(atob(m.data), (c) => c.charCodeAt(0));
  const ds = new DecompressionStream('gzip');
  const buf = await new Response(new Blob([bin]).stream().pipeThrough(ds)).arrayBuffer();
  const n = m.n, pos = new Int16Array(buf, 0, n * 3), col = new Uint8Array(buf, n * 6, n * 3);
  const g = new THREE.BufferGeometry();
  const p = new Float32Array(n * 3), c = new Float32Array(n * 3);
  for (let i = 0; i < n * 3; i++) { p[i] = pos[i] / m.scale; c[i] = col[i] / 255; }
  g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('color', new THREE.BufferAttribute(c, 3)); g.computeVertexNormals();
  return g;
}
async function show(m) {
  document.querySelectorAll('.card.sel').forEach((e) => e.classList.remove('sel'));
  document.getElementById('c-' + m.id).classList.add('sel');
  if (cur) { scene.remove(cur); cur.geometry.dispose(); }
  const g = await unpack(m);
  cur = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }));
  scene.add(cur);
  const r = Math.max(m.len, m.wid, m.h) * 1.4;
  cam.position.set(r * 0.9, Math.max(m.h * 0.7, r * 0.45), r * 1.1); ctl.target.set(0, m.h * 0.4, 0); ctl.update();
  document.getElementById('vlabel').textContent = (m.sites[0] ? m.sites[0].name : m.id) + ' - massaniveau (' + fmt(m.tri[1]) + ' driehoeken)';
  resize();
}
resize();
(function loop() { requestAnimationFrame(loop); ctl.update(); renderer.render(scene, cam); })();
if (MODELS[0]) show(MODELS[0]);
</script>
</body>
</html>
`;
if (process.argv.includes('--check')) {
  const cur = fs.existsSync(OUT) ? fs.readFileSync(OUT, 'utf8').replace(/\r\n/g, '\n') : '';
  const same = sameGzip(cur, html);
  console.log(same ? 'galerij klopt' : 'galerij wijkt af van de modellen');
  process.exit(same ? 0 : 1);
}
fs.writeFileSync(OUT, html);
console.log(`docs/hero-provincie.html: ${models.length} modellen, ${(html.length / 1048576).toFixed(1)} MB`);
