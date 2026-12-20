// Erfgoed-hero's: de galerij docs/hero-erfgoed.html. Zelfstandig: de geometrie van elk gebouw (niveau 0 en 1) zit gecomprimeerd in de pagina,
// three.js komt van de CDN (jsdelivr), er staan GEEN foto's in. Per gebouw: de plattegrond (de echte omtrek uit de BAG over de rechthoeken van het
// model), de cijfers (driehoeken per niveau, hoogte, Jaccard, omtrekdekking), een 3D-weergave en drie knoppen (Goed / Aanpassen / Weg) met een
// tekstveld; de knop 'Kopieer mijn feedback' zet alles als tekst op het klembord.
//   node scripts/hero_erfgoed_gallery.mjs            schrijft docs/hero-erfgoed.html
//   node scripts/hero_erfgoed_gallery.mjs --check    exit 1 als het bestand niet meer klopt met de modellen
import './node3d.mjs';
import fs from 'node:fs';
import zlib from 'node:zlib';
import { buildModel } from './lib/herotest_lib.mjs';
import { sameGzip } from './lib/gzip_norm.mjs';

const I = await import('../game/js/landmarks/heroerfgoed_index.js');
const UIT = new URL('../docs/hero-erfgoed.html', import.meta.url);
// niveau 0 zit alleen in de pagina voor de gebouwen met een eigen spec (de rest staat als niveau 1; anders wordt de pagina te zwaar voor git)
const { KERKEN } = await import('../game/js/landmarks/heroerfgoed_churches.js');
const { BORGEN } = await import('../game/js/landmarks/heroerfgoed_manors.js');
const { MOLENS } = await import('../game/js/landmarks/heroerfgoed_mills.js');
const { BOERDERIJEN } = await import('../game/js/landmarks/heroerfgoed_farms.js');
const HAND = new Set([...Object.keys(KERKEN), ...Object.keys(BORGEN), ...Object.keys(MOLENS), ...Object.keys(BOERDERIJEN), 'friesepoort', 'munsterseepoort', 'watertoren']);

const srgb = (v) => Math.round(255 * Math.pow(Math.max(0, Math.min(1, v)), 1 / 2.2));
function pack(B, q) {
  const verts = new Map(), pos = [], col = [], idx = [];
  for (const g of B.groups) {
    for (let i = 0; i < g.p.length; i += 3) {
      const x = Math.round(g.p[i] * q), y = Math.round(g.p[i + 1] * q), z = Math.round(g.p[i + 2] * q);
      const r = srgb(g.c[i]), gg = srgb(g.c[i + 1]), b = srgb(g.c[i + 2]);
      const key = `${x},${y},${z},${r >> 2},${gg >> 2},${b >> 2}`;
      let k = verts.get(key);
      if (k === undefined) { k = verts.size; verts.set(key, k); pos.push(x, y, z); col.push(r, gg, b); }
      idx.push(k);
    }
  }
  const nv = verts.size, wide = nv > 65535;
  const buf = Buffer.concat([Buffer.from(new Int16Array(pos).buffer), Buffer.from(new Uint8Array(col).buffer), Buffer.from((wide ? new Uint32Array(idx) : new Uint16Array(idx)).buffer)]);
  return { nv, ni: idx.length, wide, b64: zlib.gzipSync(buf, { level: 9 }).toString('base64') };
}

const items = [];
for (const e of I.ERFGOED_ENTRIES) {
  const fp = I.ERFGOED_FOOTPRINTS.find((f) => f.entry === e.id), row = e.row;
  const q = 100; // 1 cm
  const m0 = buildModel(e, fp, 0), m1 = buildModel(e, fp, 1);
  items.push({
    id: e.id, name: row.key || `Zonder naam (${row.kind === 'kerk' ? 'kerk' : 'boerderij'}${row.start ? ', ' + row.start : ''})`, kind: row.kind, osm: row.osm, bag: row.bag, start: row.start, len: row.len, wid: row.wid, area: row.area, h: e.realH, hSrc: row.hBag ? '3D BAG' : 'geschat', angle: row.angle,
    t0: m0.tris, t1: m1.tris, poly: row.poly, rects: row.rects.filter((r) => Math.min(r[1] - r[0], r[3] - r[2]) >= 0.9),
    spec: e.waarneming || '', q, l0: HAND.has(e.id) ? pack(m0.B, q) : null, l1: pack(m1.B, q),
  });
}
const data = JSON.stringify(items);
const html = `<!DOCTYPE html>
<html lang="nl"><head><meta charset="utf-8"><title>Hero-landmarks erfgoed: galerij</title>
<meta name="viewport" content="width=device-width,initial-scale=1">
<style>
body{font:14px/1.45 system-ui,sans-serif;margin:0;background:#f4f1ea;color:#222}
header{padding:14px 20px;background:#2b3a42;color:#fff}header h1{margin:0;font-size:20px}header p{margin:4px 0 0;opacity:.85;max-width:980px}
#bar{position:sticky;top:0;z-index:5;background:#fff;border-bottom:1px solid #ccc;padding:8px 20px;display:flex;gap:10px;align-items:center;flex-wrap:wrap}
button{font:inherit;padding:4px 10px;border:1px solid #888;border-radius:4px;background:#fff;cursor:pointer}button.on{background:#2b3a42;color:#fff}
#viewer{height:420px;background:linear-gradient(#cfe0ea,#9cbddc);position:relative}#viewer canvas{display:block;width:100%;height:100%}
#vinfo{position:absolute;left:12px;top:10px;background:rgba(255,255,255,.85);padding:6px 10px;border-radius:4px;font-size:13px}
#grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(330px,1fr));gap:12px;padding:14px 20px}
.card{background:#fff;border:1px solid #ccc;border-radius:6px;padding:10px}.card h3{margin:0 0 2px;font-size:15px}.card .sub{color:#555;font-size:12px}
.card svg{width:100%;height:160px;background:#faf8f3;border:1px solid #ddd;margin:6px 0}
.card table{font-size:12px;border-collapse:collapse;width:100%}.card td{padding:1px 4px;border-bottom:1px solid #eee}
.fb button.g.on{background:#2e7d32;color:#fff}.fb button.a.on{background:#e6a100}.fb button.w.on{background:#b3261e;color:#fff}
textarea{width:100%;box-sizing:border-box;height:44px;margin-top:6px;font:inherit}footer{padding:14px 20px;color:#555;font-size:12px}
</style></head><body>
<header><h1>Hero-landmarks: erfgoed in de provincie Groningen</h1>
<p>${items.length} gebouwen (kerken, borgen, molens, boerderijen, poorten, een watertoren), elk op de echte omtrek (BAG) en hoogte. Niveau 0 = hero (veel driehoeken, dichtbij), niveau 1 = massa. Slepen draait, scrollen zoomt. Geen foto's: de vorm is gegenereerd. Geef per gebouw Goed, Aanpassen of Weg en klik bovenaan op "Kopieer mijn feedback".</p></header>
<div id="bar"><span>Kijk naar:</span><button id="b0" class="on">Niveau 0 (hero)</button><button id="b1">Niveau 1 (massa)</button>
<button id="copy" style="margin-left:auto;background:#2b3a42;color:#fff">Kopieer mijn feedback</button><span id="msg"></span></div>
<div id="viewer"><div id="vinfo">Kies een gebouw met "Toon in 3D"</div></div>
<div id="grid"></div>
<footer>Bronnen: gebouwomtrek en namen uit OpenStreetMap (ODbL, afgeleid van de BAG), hoogte uit 3D BAG (CC BY 4.0) waar vermeld, anders geschat. Het uiterlijk (kleur, ritme, torenvorm) is deels afgeleid van straatbeeld van Mapillary-bijdragers (CC BY-SA 4.0), alleen als beschrijving; er zijn geen beelden in deze pagina of in de repo.</footer>
<script type="importmap">{"imports":{"three":"https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js","three/addons/":"https://cdn.jsdelivr.net/npm/three@0.160.0/examples/jsm/"}}</script>
<script type="module">
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
const DATA = ${data};
const fb = {}; let level = 0, cur = null;
const grid = document.getElementById('grid');
const svgPlan = (d) => {
  const pad = 2, w = d.len + 2 * pad, h = d.wid + 2 * pad;
  const rects = d.rects.map((r) => '<rect x="' + r[0] + '" y="' + r[2] + '" width="' + (r[1] - r[0]) + '" height="' + (r[3] - r[2]) + '" fill="#9ab" fill-opacity=".45" stroke="#567" stroke-width=".08"/>').join('');
  const poly = '<polygon points="' + d.poly.map((p) => p[0] + ',' + p[1]).join(' ') + '" fill="none" stroke="#c0392b" stroke-width=".18"/>';
  return '<svg viewBox="' + (-w / 2) + ' ' + (-h / 2) + ' ' + w + ' ' + h + '" preserveAspectRatio="xMidYMid meet">' + rects + poly + '</svg>';
};
for (const d of DATA) {
  const c = document.createElement('div'); c.className = 'card'; c.id = 'c-' + d.id;
  c.innerHTML = '<h3>' + d.name + '</h3><div class="sub">' + d.kind + (d.start ? ', ca. ' + d.start : '') + ' · ' + d.id + '</div>' + svgPlan(d) +
    '<table><tr><td>Voetafdruk</td><td>' + d.len + ' x ' + d.wid + ' m (BAG ' + d.area + ' m2)</td></tr><tr><td>Hoogte</td><td>' + d.h + ' m (' + d.hSrc + ')</td></tr>' +
    '<tr><td>Driehoeken</td><td>niveau 0: ' + d.t0 + ' · niveau 1: ' + d.t1 + '</td></tr><tr><td>Bron</td><td>OSM way ' + d.osm + (d.bag ? ', BAG ' + d.bag : '') + '</td></tr></table>' +
    (d.spec ? '<div class="sub">Waarneming: ' + d.spec + '</div>' : '') +
    '<div style="margin-top:6px"><button data-show="' + d.id + '">Toon in 3D</button></div>' +
    '<div class="fb" style="margin-top:6px"><button class="g" data-v="Goed">Goed</button> <button class="a" data-v="Aanpassen">Aanpassen</button> <button class="w" data-v="Weg">Weg</button><textarea placeholder="Wat moet er anders? (vrij tekstveld)"></textarea></div>';
  grid.appendChild(c);
  const ta = c.querySelector('textarea'), btns = c.querySelectorAll('.fb button');
  btns.forEach((b) => b.onclick = () => { fb[d.id] = fb[d.id] || {}; fb[d.id].v = b.dataset.v; btns.forEach((x) => x.classList.toggle('on', x === b)); });
  ta.oninput = () => { fb[d.id] = fb[d.id] || {}; fb[d.id].t = ta.value; };
  c.querySelector('[data-show]').onclick = () => show(d);
}
document.getElementById('copy').onclick = async () => {
  const lines = DATA.filter((d) => fb[d.id] && (fb[d.id].v || fb[d.id].t)).map((d) => d.id + ' (' + d.name + '): ' + (fb[d.id].v || '-') + (fb[d.id].t ? ' - ' + fb[d.id].t.replace(/\\s+/g, ' ') : ''));
  const text = 'Feedback hero-landmarks erfgoed (' + lines.length + ' van ' + DATA.length + ')\\n' + lines.join('\\n');
  try { await navigator.clipboard.writeText(text); document.getElementById('msg').textContent = 'Gekopieerd (' + lines.length + ' regels)'; } catch (e) { const t = document.createElement('textarea'); t.value = text; document.body.appendChild(t); t.select(); document.execCommand('copy'); t.remove(); document.getElementById('msg').textContent = 'Gekopieerd (' + lines.length + ' regels)'; }
};
const b0 = document.getElementById('b0'), b1 = document.getElementById('b1');
b0.onclick = () => { level = 0; b0.classList.add('on'); b1.classList.remove('on'); if (cur) show(cur); };
b1.onclick = () => { level = 1; b1.classList.add('on'); b0.classList.remove('on'); if (cur) show(cur); };
// 3D
const view = document.getElementById('viewer');
const renderer = new THREE.WebGLRenderer({ antialias: true }); renderer.setPixelRatio(Math.min(2, devicePixelRatio)); view.appendChild(renderer.domElement);
const scene = new THREE.Scene(); scene.background = null; renderer.setClearColor(0x000000, 0);
const camera = new THREE.PerspectiveCamera(40, 1, 0.5, 2000);
scene.add(new THREE.HemisphereLight(0xffffff, 0x8a8a7a, 1.05)); const sun = new THREE.DirectionalLight(0xfff2d8, 1.6); sun.position.set(40, 70, 30); scene.add(sun);
const ground = new THREE.Mesh(new THREE.PlaneGeometry(400, 400), new THREE.MeshLambertMaterial({ color: 0x8fae7a })); ground.rotation.x = -Math.PI / 2; ground.position.y = -0.02; scene.add(ground);
const controls = new OrbitControls(camera, renderer.domElement); controls.enableDamping = true;
let mesh = null;
async function unpack(L, q) {
  const bin = Uint8Array.from(atob(L.b64), (c) => c.charCodeAt(0));
  const ds = new Response(new Blob([bin]).stream().pipeThrough(new DecompressionStream('gzip')));
  const buf = new Uint8Array(await ds.arrayBuffer()).buffer;
  const pos = new Int16Array(buf, 0, L.nv * 3), col = new Uint8Array(buf, L.nv * 6, L.nv * 3);
  const iOff = L.nv * 9, pad = iOff % 4;
  const idx = L.wide ? new Uint32Array(buf.slice(iOff), 0, L.ni) : new Uint16Array(buf.slice(iOff), 0, L.ni);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(Float32Array.from(pos, (v) => v / q), 3));
  g.setAttribute('color', new THREE.BufferAttribute(Float32Array.from(col, (v) => Math.pow(v / 255, 2.2)), 3));
  g.setIndex(new THREE.BufferAttribute(idx, 1)); g.computeVertexNormals(); void pad;
  return g;
}
async function show(d) {
  cur = d;
  const lv = level && d.l1 ? 1 : (d.l0 ? 0 : 1);
  const g = await unpack(lv ? d.l1 : d.l0, d.q);
  if (mesh) { scene.remove(mesh); mesh.geometry.dispose(); }
  mesh = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ vertexColors: true })); scene.add(mesh);
  const R = Math.max(d.len, d.wid, d.h) * 1.1;
  camera.position.set(R * 0.9, R * 0.7, R * 1.2); controls.target.set(0, d.h * 0.4, 0); controls.update();
  document.getElementById('vinfo').textContent = d.name + ' · niveau ' + lv + (lv !== level ? ' (niveau 0 zit niet in deze pagina: zie de cijfers)' : '') + ' · ' + (lv ? d.t1 : d.t0) + ' driehoeken · ' + d.h + ' m';
  view.scrollIntoView({ block: 'nearest' });
}
function fit() { const w = view.clientWidth, h = view.clientHeight; renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); }
addEventListener('resize', fit); fit();
(function loop() { requestAnimationFrame(loop); controls.update(); renderer.render(scene, camera); })();
</script></body></html>`;
if (process.argv.includes('--check')) { const cur = fs.existsSync(UIT) ? fs.readFileSync(UIT, 'utf8').replace(/\r\n/g, '\n') : ''; process.exit(sameGzip(cur, html) ? 0 : 1); }
fs.writeFileSync(UIT, html);
console.log(`docs/hero-erfgoed.html geschreven: ${items.length} gebouwen, ${(html.length / 1048576).toFixed(1)} MB`);
