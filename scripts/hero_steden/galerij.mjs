// Maakt docs/hero-steden.html: een zelfstandige galerij van de hero-steden gebouwen (plattegrondcontour over de echte omtrek, 3D met three via CDN,
// per gebouw knoppen Goed / Aanpassen / Weg met een tekstveld en een knop die alle feedback als tekst op het klembord zet). GEEN foto's erin.
//   node scripts/hero_steden/galerij.mjs
import '../node3d.mjs';
import fs from 'node:fs';
import zlib from 'node:zlib';
const K = await import('../../game/js/landmarks/herokit.js');
const REG = await import('../../game/js/landmarks/herosteden_registry.js');
const { jaccard } = await import('../../game/js/landmarks/herosteden_ortho.js');

const toLocal = (d) => d.ring.map((p) => { const dx = p[0] - d.x, dy = p[1] - d.y, c = Math.cos(d.angle), s = Math.sin(d.angle); return [dx * c + dy * s, -dx * s + dy * c]; });
const build = (e, lod) => { const B = new K.HeroBuilder(lod); for (const _ of e.build(B, { len: e.steden.len, wid: e.steden.wid, h: e.realH })) void _; return B; };
const lin2s = (v) => Math.round(255 * (v <= 0.0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055));
// level geometry: per group the vertex count, int16 positions (cm) and uint8 sRGB colours, deflated and base64
function pack(B) {
  const parts = [];
  for (const g of B.groups) {
    const n = g.p.length / 3, head = Buffer.alloc(4); head.writeUInt32LE(n);
    const pos = Buffer.alloc(n * 6), col = Buffer.alloc(n * 3);
    for (let i = 0; i < n * 3; i++) pos.writeInt16LE(Math.max(-32767, Math.min(32767, Math.round(g.p[i] * 100))), i * 2);
    for (let i = 0; i < n * 3; i++) col[i] = lin2s(g.c[i]);
    parts.push(head, pos, col);
  }
  return zlib.deflateSync(Buffer.concat(parts), { level: 9 }).toString('base64');
}
const data = [];
for (const e of REG.STEDEN_ENTRIES) {
  const d = e.steden, B1 = build(e, 1), featured = (e.look.bron || '').startsWith('mapillary') && !e.look.bron.startsWith('mapillary-palet') || (e.look.roofPlan === undefined && false);
  const B0 = featured ? build(e, 0) : null, Bc = build(e, 0);
  const far = new K.HeroBuilder(1); for (const _ of e.far(far, { len: d.len, wid: d.wid, h: e.realH })) void _;
  data.push({ slug: d.slug, naam: d.naam, plaats: d.plaats, cat: d.cat, arch: d.arch, h: e.realH, len: d.len, wid: d.wid, area: d.area, bagArea: d.bagArea, jac: +jaccard(toLocal(d), d.local).toFixed(3), shape: d.shape,
    tri: [Bc.triangleCount, B1.triangleCount, far.triangleCount], bron: e.look.bron || 'geschat', osm: d.osm, ring: toLocal(d).map((p) => [+p[0].toFixed(1), +p[1].toFixed(1)]), model: d.local, geo1: pack(B1), geo0: B0 ? pack(B0) : null });
}
const html = `<!doctype html>
<html lang="nl"><head><meta charset="utf-8"><title>Hero-steden: grote gebouwen buiten de stad Groningen</title>
<meta name="viewport" content="width=device-width, initial-scale=1">
<style>
:root{--bg:#10151a;--card:#1a222a;--ink:#e8edf1;--dim:#93a1ad;--acc:#f0b84e}
*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--ink);font:14px/1.4 system-ui,sans-serif;display:grid;grid-template-columns:minmax(380px,520px) 1fr;height:100vh}
#list{overflow:auto;padding:12px}#view{position:relative;background:#0b0f13}
h1{font-size:18px;margin:0 0 4px}p.sub{color:var(--dim);margin:0 0 10px;font-size:12px}
.card{background:var(--card);border:1px solid #2a3540;border-radius:8px;padding:8px;margin-bottom:8px;cursor:pointer}.card.sel{border-color:var(--acc)}
.row{display:flex;gap:8px;align-items:flex-start}.card svg{background:#0f151b;border-radius:4px;flex:none}
.meta{font-size:12px;color:var(--dim)}.meta b{color:var(--ink)}
.btns{display:flex;gap:4px;margin:6px 0 4px}.btns button{flex:1;padding:4px 6px;border-radius:4px;border:1px solid #3a4856;background:#222c36;color:var(--ink);cursor:pointer}
.btns button.on.g{background:#2f6b3a}.btns button.on.a{background:#8a6a1d}.btns button.on.w{background:#7a2a2a}
textarea{width:100%;height:34px;background:#0f151b;color:var(--ink);border:1px solid #2a3540;border-radius:4px;font:12px system-ui}
#bar{position:sticky;bottom:0;background:var(--bg);padding:8px 0}#bar button{padding:8px 12px;border-radius:6px;border:1px solid var(--acc);background:#2a2314;color:var(--acc);cursor:pointer;font-weight:600}
#ok{color:#7ad08a;margin-left:8px}
#c{width:100%;height:100%;display:block}#hud{position:absolute;left:12px;top:10px;font-size:13px;text-shadow:0 1px 2px #000}
#lv{position:absolute;right:12px;top:10px}#lv button{padding:4px 8px;margin-left:4px;border-radius:4px;border:1px solid #3a4856;background:#222c36;color:var(--ink);cursor:pointer}#lv button.on{border-color:var(--acc)}
.tag{display:inline-block;padding:0 5px;border-radius:3px;background:#27323d;margin-right:3px;font-size:11px}
</style></head><body>
<div id="list"><h1>Hero-steden: grote gebouwen buiten de stad Groningen</h1>
<p class="sub">${data.length} gebouwen op hun echte omtrek en hoogte. Links de plattegrond (grijs: de echte BAG-omtrek, geel: de omtrek van het model); klik een gebouw voor 3D. Geen foto's. Het uiterlijk is alleen bij de gemarkeerde 'straatbeeld' gebouwen uit beelden afgeleid; 'geschat' is een stijl uit bouwjaar, hoogte en soort. Alle namen en borden zijn verzonnen.</p>
<div id="cards"></div><div id="bar"><button id="copy">Kopieer mijn feedback</button><span id="ok"></span></div></div>
<div id="view"><canvas id="c"></canvas><div id="hud"></div><div id="lv"></div></div>
<script type="module">
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';
import { OrbitControls } from 'https://cdn.jsdelivr.net/npm/three@0.160.0/examples/jsm/controls/OrbitControls.js';
const DATA = ${JSON.stringify(data)};
const fb = JSON.parse(localStorage.getItem('hero-steden-feedback') || '{}');
const save = () => localStorage.setItem('hero-steden-feedback', JSON.stringify(fb));
const cards = document.getElementById('cards');
function contour(d) {
  const pts = d.ring.concat(d.model), xs = pts.map((p) => p[0]), zs = pts.map((p) => p[1]);
  const x0 = Math.min(...xs), x1 = Math.max(...xs), z0 = Math.min(...zs), z1 = Math.max(...zs), W = 150, H = 100, s = Math.min((W - 8) / (x1 - x0), (H - 8) / (z1 - z0));
  const P = (q) => ((q[0] - x0) * s + 4 + (W - 8 - (x1 - x0) * s) / 2).toFixed(1) + ',' + ((q[1] - z0) * s + 4 + (H - 8 - (z1 - z0) * s) / 2).toFixed(1);
  return '<svg width="' + W + '" height="' + H + '"><polygon points="' + d.ring.map(P).join(' ') + '" fill="#59636d" fill-opacity=".8"/><polygon points="' + d.model.map(P).join(' ') + '" fill="none" stroke="#f0b84e" stroke-width="1.4"/></svg>';
}
for (const d of DATA) {
  const c = document.createElement('div'); c.className = 'card'; c.id = 'k-' + d.slug;
  c.innerHTML = '<div class="row">' + contour(d) + '<div><b>' + d.naam + '</b><div class="meta">' + d.plaats + ' \\u00b7 <span class="tag">' + d.cat + '</span><span class="tag">' + (d.bron.startsWith('mapillary') ? 'straatbeeld' : 'geschat') + '</span><br>'
    + 'hoogte <b>' + d.h + ' m</b> \\u00b7 ' + d.len + ' x ' + d.wid + ' m<br>footprint Jaccard <b>' + d.jac + '</b> \\u00b7 oppervlak ' + d.area + ' / BAG ' + (d.bagArea || '?') + ' m2<br>driehoeken niveau 0 / 1 / 3: <b>' + d.tri.join(' / ') + '</b></div></div></div>'
    + '<div class="btns"><button class="g">Goed</button><button class="a">Aanpassen</button><button class="w">Weg</button></div><textarea placeholder="Opmerking (wat moet anders?)"></textarea>';
  const btns = c.querySelectorAll('button'), ta = c.querySelector('textarea');
  const paint = () => { btns.forEach((b) => b.classList.toggle('on', (fb[d.slug] || {}).v === b.className.split(' ')[0])); ta.value = (fb[d.slug] || {}).t || ''; };
  btns.forEach((b) => b.addEventListener('click', (ev) => { ev.stopPropagation(); const v = b.className.split(' ')[0]; fb[d.slug] = { ...(fb[d.slug] || {}), v: (fb[d.slug] || {}).v === v ? null : v }; save(); paint(); }));
  ta.addEventListener('click', (ev) => ev.stopPropagation());
  ta.addEventListener('input', () => { fb[d.slug] = { ...(fb[d.slug] || {}), t: ta.value }; save(); });
  c.addEventListener('click', () => show(d)); paint(); cards.appendChild(c);
}
const NAME = { g: 'Goed', a: 'Aanpassen', w: 'Weg' };
document.getElementById('copy').addEventListener('click', async () => {
  const lines = ['Feedback hero-steden (' + new Date().toISOString().slice(0, 10) + ')'];
  for (const d of DATA) { const f = fb[d.slug]; if (f && (f.v || (f.t || '').trim())) lines.push(d.slug + ' | ' + d.naam + ' (' + d.plaats + ') | ' + (NAME[f.v] || 'geen keuze') + ((f.t || '').trim() ? ' | ' + f.t.trim().replace(/\\s+/g, ' ') : '')); }
  const txt = lines.join('\\n');
  try { await navigator.clipboard.writeText(txt); } catch (e) { const t = document.createElement('textarea'); t.value = txt; document.body.appendChild(t); t.select(); document.execCommand('copy'); t.remove(); }
  document.getElementById('ok').textContent = 'Gekopieerd (' + (lines.length - 1) + ' gebouwen)'; setTimeout(() => (document.getElementById('ok').textContent = ''), 3000);
});
// 3D
const canvas = document.getElementById('c'), renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(2, devicePixelRatio)); renderer.outputColorSpace = THREE.SRGBColorSpace;
const scene = new THREE.Scene(); scene.background = new THREE.Color(0xbcd4e6);
const cam = new THREE.PerspectiveCamera(45, 1, 0.5, 3000), ctl = new OrbitControls(cam, canvas); ctl.enableDamping = true;
scene.add(new THREE.HemisphereLight(0xffffff, 0x778899, 1.5)); const sun = new THREE.DirectionalLight(0xfff2d8, 2.2); sun.position.set(80, 140, 60); scene.add(sun);
const ground = new THREE.Mesh(new THREE.PlaneGeometry(1200, 1200), new THREE.MeshLambertMaterial({ color: 0x6c8a58 })); ground.rotation.x = -Math.PI / 2; ground.position.y = -0.05; scene.add(ground);
const MATS = [0xd8d2c4, 0xffffff, 0x4d6573, 0x8b9196, 0xffffff, 0xf3d98a].map((c, i) => new THREE.MeshLambertMaterial({ vertexColors: true, ...(i === 2 ? { color: 0x9fb8c8 } : i === 5 ? { emissive: 0x6a5a28 } : {}) }));
let cur = null, curLv = 1, curD = null;
async function inflate(b64) { const bin = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0)); const ds = new DecompressionStream('deflate'); const w = ds.writable.getWriter(); w.write(bin); w.close(); return new Uint8Array(await new Response(ds.readable).arrayBuffer()); }
async function load(b64) {
  const u8 = await inflate(b64), dv = new DataView(u8.buffer), grp = new THREE.Group(); let o = 0;
  for (let g = 0; g < 6; g++) {
    const n = dv.getUint32(o, true); o += 4; const pos = new Float32Array(n * 3), col = new Float32Array(n * 3);
    for (let i = 0; i < n * 3; i++) pos[i] = dv.getInt16(o + i * 2, true) / 100; o += n * 6;
    for (let i = 0; i < n * 3; i++) col[i] = Math.pow(u8[o + i] / 255, 2.2); o += n * 3;
    if (!n) continue; const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('color', new THREE.BufferAttribute(col, 3)); geo.computeVertexNormals();
    grp.add(new THREE.Mesh(geo, MATS[g]));
  }
  return grp;
}
async function show(d, lv) {
  curD = d; curLv = lv ?? (d.geo0 ? 0 : 1);
  document.querySelectorAll('.card').forEach((c) => c.classList.toggle('sel', c.id === 'k-' + d.slug));
  if (cur) scene.remove(cur);
  cur = await load(curLv === 0 && d.geo0 ? d.geo0 : d.geo1); scene.add(cur);
  const r = Math.max(d.len, d.wid, d.h) * 0.9 + 12; cam.position.set(r * 0.9, r * 0.55 + d.h * 0.3, r * 1.1); ctl.target.set(0, d.h * 0.35, 0); ctl.update();
  document.getElementById('hud').innerHTML = '<b>' + d.naam + '</b> (' + d.plaats + ')<br>' + d.h + ' m \\u00b7 niveau ' + (curLv === 0 && d.geo0 ? '0 (hero)' : '1 (massa)') + ' \\u00b7 ' + d.tri[curLv === 0 && d.geo0 ? 0 : 1] + ' driehoeken';
  document.getElementById('lv').innerHTML = (d.geo0 ? '<button class="' + (curLv === 0 ? 'on' : '') + '">Niveau 0</button>' : '') + '<button class="' + (curLv === 1 || !d.geo0 ? 'on' : '') + '">Niveau 1</button>';
  const bs = document.querySelectorAll('#lv button'); bs.forEach((b, i) => b.addEventListener('click', () => show(d, d.geo0 ? i : 1)));
}
function resize() { const v = document.getElementById('view'); renderer.setSize(v.clientWidth, v.clientHeight, false); cam.aspect = v.clientWidth / v.clientHeight; cam.updateProjectionMatrix(); }
addEventListener('resize', resize); resize();
(function loop() { requestAnimationFrame(loop); ctl.update(); renderer.render(scene, cam); })();
show(DATA[0]);
</script></body></html>`;
fs.writeFileSync(new URL('../../docs/hero-steden.html', import.meta.url), html);
console.log('docs/hero-steden.html', (html.length / 1048576).toFixed(1), 'MB,', data.length, 'gebouwen, hero-niveau voor', data.filter((d) => d.geo0).length);
