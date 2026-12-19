// Hero-landmarks stad 3: de vergelijkingspagina docs/landmarks-stad-3.html (een zelfstandig bestand): per gebouw de plattegrond (de echte
// BAG/OSM-omtrek in rood, de voetafdruk van het model in blauw), een eenvoudige 3D (three via CDN, het massaniveau; voor de drie verplichte
// gebouwen ook het heroniveau), de getallen (hoogte, driehoeken, dekking, Jaccard), wat gemeten en wat geschat is, en per gebouw de knoppen
// Goed / Aanpassen / Weg met een tekstveld en een knop 'Kopieer mijn feedback' die alles als tekst op het klembord zet. Geen foto's.
//   node scripts/landmarks_stad3_gallery.mjs            schrijft docs/landmarks-stad-3.html
//   node scripts/landmarks_stad3_gallery.mjs --check    exit 1 als het bestand niet meer klopt met de modellen
import fs from 'node:fs';
import zlib from 'node:zlib';
import { K, R, F, buildModel } from './lib/herotest_lib.mjs';
import { footprintMask, perimeterCoverage, verticalSegments } from './lib/stad3_measure.mjs';
import { STAD3_NOTES, STAD3_GEVELS } from './lib/stad3_notes.mjs';

const { STAD3 } = await import('../game/js/landmarks/stad3data.js');
const { STAD3_VOLUMES } = await import('../game/js/landmarks/stad3volumes.js');
const UIT = new URL('../docs/landmarks-stad-3.html', import.meta.url);
const HERO_DETAIL = new Set(['gasdienst', 'studiedienst', 'pensioenbureau']);
const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const fmt = (v, d = 1) => Number(v).toFixed(d);

// het mesh: Int16-posities (afgerond op 2 cm) en een kleur per driehoek (sRGB), gzip en base64
function meshOf(B, scale = 50) {
  const pos = [], col = [];
  for (const g of B.groups) {
    for (let i = 0; i < g.p.length; i += 9) {
      for (let k = 0; k < 9; k++) pos.push(Math.round(g.p[i + k] * scale));
      for (let k = 0; k < 3; k++) col.push(Math.round(255 * Math.pow(Math.max(0, Math.min(1, g.c[i + k])), 1 / 2.2)));
    }
  }
  const p = Buffer.from(new Int16Array(pos).buffer), c = Buffer.from(Uint8Array.from(col));
  return { n: col.length / 3, scale, p: zlib.gzipSync(p, { level: 9 }).toString('base64'), c: zlib.gzipSync(c, { level: 9 }).toString('base64') };
}
// de voetafdruk van het model als rechthoeken per rij (een SVG-pad, 1 m per cel)
function maskPath(m) {
  let d = '';
  for (let z = 0; z < m.H; z++) {
    let run = -1;
    for (let x = 0; x <= m.W; x++) {
      const on = x < m.W && m.grid[x + z * m.W] === 1;
      if (on && run < 0) run = x;
      if (!on && run >= 0) { d += `M${m.X0 + run} ${m.Z0 + z}h${x - run}v1h${run - x}z`; run = -1; }
    }
  }
  return d;
}

function render() {
  const cards = [], data = [];
  const rows = [];
  for (const r of STAD3) {
    const entry = R.heroEntry(r.entry), fp = F.HERO_FOOTPRINTS.find((f) => f.entry === r.entry);
    const m0 = buildModel(entry, fp, 0), m1 = buildModel(entry, fp, 1);
    const far = new K.HeroBuilder(1); for (const _ of entry.far(far, { len: fp.len, wid: fp.wid, h: entry.realH })) void _;
    const mask = footprintMask(r.ring, m1.B);
    const cov = perimeterCoverage(r.ring, verticalSegments(m0.B), 0.7);
    const note = STAD3_NOTES[r.id];
    const xs = r.ring.map((p) => p[0]), zs = r.ring.map((p) => p[1]);
    const pad = 6, vb = [Math.min(...xs) - pad, Math.min(...zs) - pad, Math.max(...xs) - Math.min(...xs) + 2 * pad, Math.max(...zs) - Math.min(...zs) + 2 * pad];
    const poly = r.ring.map((p) => p.join(',')).join(' ');
    const vol = STAD3_VOLUMES.find((q) => q.id === r.id);
    const hue = (h, hmax) => `hsl(${Math.round(210 - 190 * Math.min(1, h / hmax))} 70% ${Math.round(72 - 30 * Math.min(1, h / hmax))}%)`;
    const hmaxV = vol ? Math.max(...vol.levels.map((l) => l.h)) : 1;
    const planBody = vol
      ? `<defs><clipPath id="c-${r.id}"><polygon points="${poly}"/></clipPath></defs><g clip-path="url(#c-${r.id})">${vol.levels.map((l) => `<path d="${l.rects.map((q) => `M${q[0]} ${q[2]}h${q[1] - q[0]}v${q[3] - q[2]}h${q[0] - q[1]}z`).join('')}" fill="${l.open ? '#ddd' : hue(l.h, hmaxV)}" stroke="none"/>`).join('')}</g><polygon points="${poly}" fill="none" stroke="#d33" stroke-width="0.5" vector-effect="non-scaling-stroke"/>`
      : `<path d="${maskPath(mask)}" fill="rgba(30,90,200,.38)"/><polygon points="${poly}" fill="rgba(220,40,40,.10)" stroke="#d33" stroke-width="0.5" vector-effect="non-scaling-stroke"/>`;
    const legend = vol ? vol.levels.map((l) => `<span class="lv" style="background:${l.open ? '#ddd' : hue(l.h, hmaxV)}"></span> ${l.open ? 'open terrein' : l.h + ' m'}`).join(' &nbsp; ') : '<span class="bl"></span> voetafdruk van het model (1 m raster)';
    const volTable = vol ? `<table class="cijfers"><tr><th>volume (dakniveau)</th><th>cellen van 2 x 2 m</th><th>spreiding p10 tot p90</th><th>rechthoeken</th><th>bron</th></tr>${vol.levels.map((l) => `<tr><td>${l.open ? 'open terrein (geen volume)' : l.h + ' m'}</td><td>${l.n} (ca. ${l.n * 4} m2)</td><td>${l.p10} tot ${l.p90} m</td><td>${l.rects.length}</td><td>AHN nDSM (gemeten)</td></tr>`).join('')}<tr><td colspan="5">maaiveld ${vol.ground} m NAP (mediaan rond het pand); ${vol.cells} cellen binnen de omtrek, ${vol.nodata} zonder meting (opgevuld); hoogste punt ${vol.hmax} m; mediaan ${vol.hmedian} m</td></tr></table>` : '<p class="leg">Geen AHN-tegel in de cache voor dit gebouw: de hoogte per deel is GESCHAT (strooken).</p>';
    const gevels = STAD3_GEVELS[r.id] ? `<h3>Gevels (Mapillary-straatbeeld, CC BY-SA 4.0: alleen beschrijving)</h3><table class="cijfers"><tr><th>kant</th><th>wat te zien was</th><th>status</th></tr>${STAD3_GEVELS[r.id].map((g) => `<tr><td>${esc(g.kant)}</td><td>${esc(g.zag)}</td><td class="${/geschat|geen beeld|niet bewezen/.test(g.status) ? 'gs' : 'bw'}">${esc(g.status)}</td></tr>`).join('')}</table>` : '';
    data.push({ id: r.id, label: entry.label, ring: r.ring, mesh1: meshOf(m1.B), mesh0: HERO_DETAIL.has(r.id) ? meshOf(m0.B) : null, h: entry.realH });
    rows.push(`<tr><td>${esc(entry.label)}</td><td>${m0.tris}</td><td>${m1.tris}</td><td>${far.triangleCount}</td><td>${fmt(m0.bbox.y1)} / ${entry.realH}</td><td>${fmt(cov * 100)}%</td><td>${fmt(mask.J, 3)}</td></tr>`);
    cards.push(`<section class="kaart" id="k-${r.id}" data-id="${r.id}">
<h2>${esc(entry.label)} <small>${note.prio === 1 ? 'verplicht' : 'extra'} &middot; ${esc(note.real)}</small></h2>
<div class="rij">
<div class="plan"><svg viewBox="${vb.map((v) => fmt(v, 1)).join(' ')}" preserveAspectRatio="xMidYMid meet">${planBody}</svg><p class="leg"><span class="rd"></span> BAG/OSM-omtrek &nbsp; ${legend}</p></div>
<div class="drie"><canvas data-id="${r.id}" width="560" height="360"></canvas><p class="leg">${HERO_DETAIL.has(r.id) ? '<label><input type="checkbox" class="hero"> heroniveau (detail; zwaarder)</label> &middot; ' : ''}sleep = draaien, wiel = zoomen</p></div>
</div>
<table class="cijfers"><tr><th>hoogte model / bron</th><td>${fmt(m0.bbox.y1)} m / ${entry.realH} m</td><th>driehoeken 0 / 1 / ver</th><td>${m0.tris} / ${m1.tris} / ${far.triangleCount}</td></tr>
<tr><th>omtrekdekking</th><td>${fmt(cov * 100)}%</td><th>Jaccard (voetafdruk)</th><td>${fmt(mask.J, 3)}</td></tr>
<tr><th>voetafdruk (omhullende)</th><td>${fmt(r.len)} x ${fmt(r.wid)} m, hoek ${fmt((r.angle * 180) / Math.PI, 0)} graden</td><th>plek (x, y)</th><td>${fmt(r.x, 0)}, ${fmt(r.y, 0)}</td></tr></table>
${volTable}${gevels}
<p><b>Gemeten (uit data):</b> ${esc(note.gemeten)}.</p>
<p><b class="gs">Geschat (geen bewijs):</b> ${esc(note.geschat)}.</p>
<div class="fb" data-id="${r.id}"><button type="button" data-v="Goed">Goed</button><button type="button" data-v="Aanpassen">Aanpassen</button><button type="button" data-v="Weg">Weg</button><textarea placeholder="Wat moet er anders? (optioneel)"></textarea></div>
</section>`);
  }
  return { cards: cards.join('\n'), rows: rows.join('\n'), data };
}

const { cards, rows, data } = render();
const html = `<!DOCTYPE html>
<html lang="nl"><head><meta charset="utf-8"><title>Hero-landmarks stad 3: vergelijking met de echte omtrek</title>
<meta name="viewport" content="width=device-width, initial-scale=1">
<style>
body{font:15px/1.45 system-ui,Segoe UI,sans-serif;margin:0;background:#f4f2ec;color:#222}
header{padding:18px 24px;background:#23303a;color:#fff}header h1{margin:0 0 6px;font-size:22px}header p{margin:4px 0;max-width:980px}
main{max-width:1120px;margin:0 auto;padding:12px 18px 90px}
.kaart{background:#fff;border:1px solid #ddd;border-radius:10px;padding:14px 18px;margin:18px 0}.kaart h2{margin:0 0 8px;font-size:18px}.kaart h2 small{font-weight:400;color:#666;font-size:13px}
.rij{display:flex;gap:14px;flex-wrap:wrap}.plan,.drie{flex:1 1 420px}.plan svg{width:100%;height:340px;background:#fafafa;border:1px solid #ddd}
canvas{width:100%;height:auto;max-height:380px;background:#cfd8de;border:1px solid #ddd;border-radius:6px;touch-action:none}
.leg{font-size:12px;color:#555;margin:4px 0}.rd,.bl{display:inline-block;width:14px;height:10px;vertical-align:middle}.rd{border:1.5px solid #d33;background:rgba(220,40,40,.15)}.bl{background:rgba(30,90,200,.4)}
table{border-collapse:collapse;width:100%;margin:8px 0;font-size:13px}th,td{border:1px solid #e0e0e0;padding:4px 8px;text-align:left}th{background:#f5f5f5;font-weight:600;width:20%}
.fb{display:flex;gap:8px;align-items:flex-start;flex-wrap:wrap;margin-top:6px}.fb button{padding:6px 16px;border:1px solid #888;border-radius:6px;background:#fff;cursor:pointer;font-size:14px}
.fb button.on[data-v=Goed]{background:#2e9e4f;color:#fff;border-color:#2e9e4f}.fb button.on[data-v=Aanpassen]{background:#e0a020;color:#fff;border-color:#e0a020}.fb button.on[data-v=Weg]{background:#c0392b;color:#fff;border-color:#c0392b}
.fb textarea{flex:1 1 320px;min-height:46px;font:inherit;padding:6px}
#balk{position:fixed;left:0;right:0;bottom:0;background:#23303a;color:#fff;padding:10px 24px;display:flex;gap:14px;align-items:center;z-index:5}#balk button{padding:8px 18px;border:0;border-radius:6px;background:#e0a020;color:#222;font-weight:600;cursor:pointer}#balk span{font-size:13px;opacity:.85}
.lv{display:inline-block;width:14px;height:10px;vertical-align:middle}td.gs,b.gs{color:#b3541e;font-weight:600}td.bw{color:#2e7d32;font-weight:600}.kaart h3{font-size:14px;margin:10px 0 4px}
.bron{font-size:12px;color:#555;margin-top:20px}
</style></head><body>
<header><h1>Hero-landmarks stad 3: vergelijking met de echte omtrek</h1>
<p>Rood is de echte omtrek (BAG en OpenStreetMap), blauw is wat het model van elk gebouw inneemt. De 3D is het massaniveau (voor de eerste drie ook het heroniveau); in het spel komen ramen, kozijnen en nachtverlichting erbij. Dit is gemaakt zonder het spel te draaien: wat hier staat is gemeten in getallen, niet in het spel bekeken.</p>
<p>Zeg per gebouw Goed, Aanpassen of Weg, schrijf eventueel wat anders moet, en druk onderaan op "Kopieer mijn feedback".</p></header>
<main>
<h2>Overzicht</h2>
<table><tr><th>gebouw</th><th>driehoeken 0</th><th>driehoeken 1</th><th>ver</th><th>hoogte model / bron (m)</th><th>omtrekdekking</th><th>Jaccard</th></tr>
${rows}</table>
${cards}
<p class="bron">Bronnen: OpenStreetMap-bijdragers (ODbL), BAG (CC0) en 3D BAG (TU Delft en 3DGI, CC BY 4.0) voor omtrek en hoogte; kleuren en gevelritme uit straatbeeld van Mapillary-bijdragers (CC BY-SA 4.0), alleen afgeleid (kleurcodes en beschrijving, geen foto's). Alle namen op borden en kaart zijn verzonnen.</p>
</main>
<div id="balk"><button id="kopieer" type="button">Kopieer mijn feedback</button><span id="status">Nog niets ingevuld.</span></div>
<script type="application/json" id="data">${JSON.stringify(data)}</script>
<script type="importmap">{"imports":{"three":"https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js","three/addons/":"https://cdn.jsdelivr.net/npm/three@0.160.0/examples/jsm/"}}</script>
<script type="module">
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
const DATA = JSON.parse(document.getElementById('data').textContent);
const byId = new Map(DATA.map((d) => [d.id, d]));
// feedback
const state = new Map();
const status = document.getElementById('status');
function refresh() { const n = [...state.values()].filter((s) => s.v || s.t).length; status.textContent = n ? n + ' van ' + DATA.length + ' ingevuld.' : 'Nog niets ingevuld.'; }
for (const fb of document.querySelectorAll('.fb')) {
  const id = fb.dataset.id; state.set(id, { v: '', t: '' });
  for (const b of fb.querySelectorAll('button')) b.addEventListener('click', () => { const s = state.get(id); s.v = s.v === b.dataset.v ? '' : b.dataset.v; for (const o of fb.querySelectorAll('button')) o.classList.toggle('on', o.dataset.v === s.v); refresh(); });
  fb.querySelector('textarea').addEventListener('input', (e) => { state.get(id).t = e.target.value; refresh(); });
}
document.getElementById('kopieer').addEventListener('click', async () => {
  const lines = ['Feedback hero-landmarks stad 3'];
  for (const d of DATA) { const s = state.get(d.id); if (!s.v && !s.t.trim()) continue; lines.push('- ' + d.label + ' (' + d.id + '): ' + (s.v || 'geen oordeel') + (s.t.trim() ? ' - ' + s.t.trim().replace(/\\s+/g, ' ') : '')); }
  if (lines.length === 1) lines.push('(niets ingevuld)');
  const text = lines.join('\\n');
  try { await navigator.clipboard.writeText(text); status.textContent = 'Gekopieerd (' + (lines.length - 1) + ' regels).'; }
  catch (e) { const t = document.createElement('textarea'); t.value = text; document.body.appendChild(t); t.select(); try { document.execCommand('copy'); status.textContent = 'Gekopieerd (' + (lines.length - 1) + ' regels).'; } catch (e2) { status.textContent = 'Kopieren mislukt: selecteer de tekst zelf.'; window.prompt('Kopieer deze tekst', text); } t.remove(); }
});
// 3D
async function unzip(b64) { const bin = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0)); const buf = await new Response(new Blob([bin]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer(); return buf; }
async function meshGeometry(m) {
  const p = new Int16Array(await unzip(m.p)), c = new Uint8Array(await unzip(m.c));
  const pos = new Float32Array(p.length), col = new Float32Array(p.length);
  for (let i = 0; i < p.length; i++) pos[i] = p[i] / m.scale;
  for (let t = 0; t < m.n; t++) for (let v = 0; v < 3; v++) { col[t * 9 + v * 3] = c[t * 3] / 255; col[t * 9 + v * 3 + 1] = c[t * 3 + 1] / 255; col[t * 9 + v * 3 + 2] = c[t * 3 + 2] / 255; }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.computeVertexNormals(); g.computeBoundingSphere();
  return g;
}
const views = new Map();
async function start(canvas) {
  const d = byId.get(canvas.dataset.id);
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  renderer.setSize(canvas.width, canvas.height, false);
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0xcfd8de);
  scene.add(new THREE.HemisphereLight(0xffffff, 0x8a8f94, 1.0)); const sun = new THREE.DirectionalLight(0xffffff, 1.4); sun.position.set(-60, 120, 80); scene.add(sun);
  const mat = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(600, 600), new THREE.MeshBasicMaterial({ color: 0xb8c2a8 })); ground.rotation.x = -Math.PI / 2; ground.position.y = -0.05; scene.add(ground);
  const line = new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(d.ring.map((q) => new THREE.Vector3(q[0], 0.1, q[1]))), new THREE.LineBasicMaterial({ color: 0xdd3333 })); scene.add(line);
  const g1 = await meshGeometry(d.mesh1); const mesh = new THREE.Mesh(g1, mat); scene.add(mesh);
  let g0 = null;
  const cam = new THREE.PerspectiveCamera(40, canvas.width / canvas.height, 1, 2000);
  const r = g1.boundingSphere.radius; cam.position.set(r * 1.2, Math.max(r * 0.8, d.h * 1.1), r * 1.8);
  const ctl = new OrbitControls(cam, canvas); ctl.target.set(0, d.h * 0.4, 0); ctl.update();
  const box = canvas.parentElement.querySelector('.hero');
  if (box) box.addEventListener('change', async () => { if (box.checked && !g0) g0 = await meshGeometry(d.mesh0); mesh.geometry = box.checked ? g0 : g1; });
  let alive = true;
  const tick = () => { if (!alive) return; ctl.update(); renderer.render(scene, cam); requestAnimationFrame(tick); };
  tick();
  views.set(canvas, () => { alive = false; renderer.dispose(); renderer.forceContextLoss(); });
}
const io = new IntersectionObserver((es) => { for (const e of es) { const c = e.target; if (e.isIntersecting && !views.has(c)) start(c); else if (!e.isIntersecting && views.has(c)) { views.get(c)(); views.delete(c); } } }, { rootMargin: '200px' });
for (const c of document.querySelectorAll('canvas')) io.observe(c);
</script>
</body></html>
`;
if (process.argv.includes('--check')) {
  const cur = fs.existsSync(UIT) ? fs.readFileSync(UIT, 'utf8') : '';
  if (cur.replace(/\r\n/g, '\n') !== html) { console.log('docs/landmarks-stad-3.html klopt niet meer met de modellen: draai node scripts/landmarks_stad3_gallery.mjs'); process.exit(1); }
  console.log('docs/landmarks-stad-3.html klopt'); process.exit(0);
}
fs.writeFileSync(UIT, html);
console.log(`docs/landmarks-stad-3.html geschreven: ${STAD3.length} gebouwen, ${(html.length / 1048576).toFixed(2)} MB`);
