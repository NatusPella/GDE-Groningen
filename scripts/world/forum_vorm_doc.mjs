// Schrijft docs/FORUM-VORM.html: het Forum-heromodel tegen de BAG-omtrek van pand 0014100022188313 (docs/MODELGATEN-19-12.md).
// Losstaand: een SVG met de omtrek van het model (bovenaanzicht, raster 0,5 m) over de BAG-omtrek, een hoogtekaart van het dak en
// een 3D-weergave van niveau 1 (three.js van een CDN, alleen in dit document; het spel haalt niets op).
//   node scripts/world/forum_vorm_doc.mjs
import '../node3d.mjs';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const L = await import('../lib/modelgaten_lib.mjs');
const H = await import('../lib/herotest_lib.mjs');
const fp = H.F.HERO_FOOTPRINTS.find((f) => f.entry === 'forum');
const entry = H.R.heroEntry('forum');
const bag = JSON.parse(fs.readFileSync(path.join(ROOT, 'scripts/lib/hero_bag_footprints.json'), 'utf8')).footprints.find((b) => b.entry === 'forum');
const ring = L.toLocal(bag.pts, fp);
const T0 = L.fromBuilder(H.buildModel(entry, fp, 0).B).P;
const T1 = L.fromBuilder(H.buildModel(entry, fp, 1).B).P;
const j = L.planJaccard(T0, ring);
const bvh = L.makeBVH(T0);

// hoogteraster (1 m) van niveau 0
const C = 1;
let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
for (const [x, z] of ring) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); }
x0 = Math.floor(x0) - 3; z0 = Math.floor(z0) - 3; x1 = Math.ceil(x1) + 3; z1 = Math.ceil(z1) + 3;
const cells = [];
let hMax = 0;
for (let x = x0; x < x1; x += C) for (let z = z0; z < z1; z += C) {
  const r = L.rayHit(bvh, [x + C / 2, 1e4, z + C / 2], [0, -1, 0]);
  const h = r ? 1e4 - r.t : 0;
  if (h > 1) { cells.push([x, z, +h.toFixed(1)]); hMax = Math.max(hMax, h); }
}
// de begane grond: wat staat er op 2 m (de plint onder de overstek)
const ground = [];
for (let x = x0; x < x1; x += C) for (let z = z0; z < z1; z += C) {
  const cx = x + C / 2, cz = z + C / 2;
  const up = L.rayHit(bvh, [cx, 2, cz], [0, 1, 0], 1e4), dn = L.rayHit(bvh, [cx, 2, cz], [0, -1, 0], 3);
  // binnen de plint: een straal omhoog raakt een plafond binnen 7 m en omlaag de vloer (de plint zelf is een gesloten massief)
  if (up && dn && up.t < 7) ground.push([x, z]);
}
const S = 8; // px per m
const W = (x1 - x0) * S, Hh = (z1 - z0) * S;
// de rasters worden in de pagina zelf getekend (compact: x, z, hoogte per cel)
const svg = (id) => `<svg id="${id}" viewBox="0 0 ${W} ${Hh}" width="${W}" height="${Hh}" xmlns="http://www.w3.org/2000/svg"></svg>`;
const svgShape = svg('omtrek'), svgHeight = svg('hoogte');
const mesh = Array.from(T1, (v) => Math.round(v * 10) / 10);
const html = `<!DOCTYPE html>
<html lang="nl"><head><meta charset="utf-8"><title>Forum Groningen: model tegen de BAG</title>
<style>body{font:15px/1.5 system-ui,sans-serif;margin:24px;max-width:1100px;color:#222;background:#fbfaf7}h1{font-size:22px}h2{font-size:17px;margin-top:28px}
.k{display:inline-block;width:14px;height:14px;vertical-align:-2px;margin:0 6px 0 14px}#v{width:100%;height:520px;background:#dfe7ec;border:1px solid #ccc}
table{border-collapse:collapse}td,th{border:1px solid #ccc;padding:3px 8px;text-align:left}</style></head><body>
<h1>Forum Groningen: het heromodel tegen de BAG</h1>
<p>Pand <b>${bag.ref_bag}</b> (OSM way ${bag.osm_way}). Gemaakt door <code>node scripts/world/forum_vorm_doc.mjs</code>; zie docs/MODELGATEN-19-12.md.
Het lokale vlak van de voetafdruk: x langs de lange as (west naar oost), z dwars (onder in beeld is de pleinkant).</p>
<table><tr><th>Jaccard bovenaanzicht (niveau 0)</th><td>${j.jaccard.toFixed(3)}</td></tr>
<tr><th>Alleen model / alleen BAG</th><td>${j.modelOnly.toFixed(0)} m² / ${j.ringOnly.toFixed(0)} m²</td></tr>
<tr><th>Top model / 3D BAG (hmax - maaiveld)</th><td>${L.topOf(T0).toFixed(1)} m / 49,1 m</td></tr>
<tr><th>Driehoeken niveau 0 / 1</th><td>${T0.length / 9} / ${T1.length / 9}</td></tr></table>
<h2>Omtrek</h2>
<p><span class="k" style="background:#6e5c4c;opacity:.55"></span>bovenaanzicht van het model (raster 1 m)
<span class="k" style="background:#2a6f8f;opacity:.45"></span>de glazen plint op 2 m hoogte (de rest is overstek)
<span class="k" style="border:2px solid #c0392b"></span>BAG-omtrek</p>
${svgShape}
<h2>Hoogtekaart van het dak</h2>
<p>Van 8 m (blauw) tot ${hMax.toFixed(1)} m (geel); beweeg over een cel voor de hoogte. Het dak loopt op van west naar oost, met het dakterras aan de hoge kant.</p>
${svgHeight}
<h2>3D (niveau 1)</h2>
<p>Slepen om te draaien. three.js komt van een CDN, alleen in dit document.</p>
<div id="v"></div>
<script>
const RASTER = { x0: ${x0}, z0: ${z0}, S: ${S}, hMax: ${hMax.toFixed(1)}, cells: ${JSON.stringify(cells.flat())}, ground: ${JSON.stringify(ground.flat())}, ring: ${JSON.stringify(ring.map(([x, z]) => [+x.toFixed(2), +z.toFixed(2)]))} };
(function () {
  const { x0, z0, S, hMax, cells, ground, ring } = RASTER, NS = 'http://www.w3.org/2000/svg';
  const add = (svg, tag, at, title) => { const e = document.createElementNS(NS, tag); for (const k in at) e.setAttribute(k, at[k]); if (title) { const t = document.createElementNS(NS, 'title'); t.textContent = title; e.appendChild(t); } svg.appendChild(e); };
  const col = (h) => { const t = Math.max(0, Math.min(1, (h - 8) / (hMax - 8))); const a = [40, 70, 120], b = [240, 200, 90]; return 'rgb(' + a.map((v, i) => Math.round(v + (b[i] - v) * t)).join(',') + ')'; };
  const pts = ring.map(([x, z]) => ((x - x0) * S).toFixed(1) + ',' + ((z - z0) * S).toFixed(1)).join(' ');
  const o = document.getElementById('omtrek'), h = document.getElementById('hoogte');
  add(o, 'rect', { width: '100%', height: '100%', fill: '#f4f1ea' }); add(h, 'rect', { width: '100%', height: '100%', fill: '#f4f1ea' });
  for (let i = 0; i < cells.length; i += 3) {
    const at = { x: (cells[i] - x0) * S, y: (cells[i + 1] - z0) * S, width: S, height: S };
    add(o, 'rect', { ...at, fill: '#6e5c4c', opacity: 0.55 });
    add(h, 'rect', { ...at, fill: col(cells[i + 2]) }, cells[i + 2] + ' m');
  }
  for (let i = 0; i < ground.length; i += 2) add(o, 'rect', { x: (ground[i] - x0) * S, y: (ground[i + 1] - z0) * S, width: S, height: S, fill: '#2a6f8f', opacity: 0.45 });
  add(o, 'polygon', { points: pts, fill: 'none', stroke: '#c0392b', 'stroke-width': 2.5 }); add(h, 'polygon', { points: pts, fill: 'none', stroke: '#c0392b', 'stroke-width': 1.5 });
})();
</script>
<script type="module">
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';
import { OrbitControls } from 'https://cdn.jsdelivr.net/npm/three@0.160.0/examples/jsm/controls/OrbitControls.js';
const P = new Float32Array(${JSON.stringify(mesh)});
const el = document.getElementById('v');
const r = new THREE.WebGLRenderer({ antialias: true }); r.setSize(el.clientWidth, el.clientHeight); el.appendChild(r.domElement);
const sc = new THREE.Scene(); sc.background = new THREE.Color(0xdfe7ec);
const cam = new THREE.PerspectiveCamera(40, el.clientWidth / el.clientHeight, 1, 2000); cam.position.set(70, 60, 110);
const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.computeVertexNormals();
sc.add(new THREE.Mesh(g, new THREE.MeshLambertMaterial({ color: 0x8a7462, side: THREE.DoubleSide, flatShading: true })));
const ring = RASTER.ring;
const lg = new THREE.BufferGeometry().setFromPoints([...ring, ring[0]].map(([x, z]) => new THREE.Vector3(x, 0.05, z)));
sc.add(new THREE.Line(lg, new THREE.LineBasicMaterial({ color: 0xc0392b })));
const gr = new THREE.Mesh(new THREE.PlaneGeometry(300, 300), new THREE.MeshLambertMaterial({ color: 0xbfc3b8 })); gr.rotation.x = -Math.PI / 2; sc.add(gr);
sc.add(new THREE.HemisphereLight(0xffffff, 0x777766, 1.2)); const d = new THREE.DirectionalLight(0xffffff, 1.5); d.position.set(60, 120, 80); sc.add(d);
const oc = new OrbitControls(cam, r.domElement); oc.target.set(0, 20, 0); oc.update();
(function loop() { requestAnimationFrame(loop); r.render(sc, cam); })();
</script>
</body></html>
`;
fs.writeFileSync(path.join(ROOT, 'docs/FORUM-VORM.html'), html);
console.log(`docs/FORUM-VORM.html: Jaccard ${j.jaccard.toFixed(3)}, ${cells.length} dakcellen, ${ground.length} plintcellen, ${(html.length / 1024).toFixed(0)} kB`);
