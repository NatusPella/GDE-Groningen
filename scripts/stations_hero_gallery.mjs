// Stations-hero: de zelfstandige galerij docs/stations-hero.html (ingebed: plattegrondcontour en 3D met three via CDN, geen foto's).
//   node scripts/stations_hero_gallery.mjs          schrijft de galerij
//   node scripts/stations_hero_gallery.mjs --check  keurt of de galerij bij de tabel en de modellen past (voor de test)
// Per stationsstuk: plattegrond (rechthoek van het model, de spoorkant, de luifelreikwijdte), gegevens (type, hoogte, driehoeken per niveau,
// Jaccard, geschat of getagd) en een 3D-weergave (massaniveau voor elk stuk, heroniveau voor een stuk per type en stijl). Per stuk de knoppen
// Goed, Aanpassen en Weg met een tekstveld en een knop 'Kopieer mijn feedback'. Geen foto's: alleen de eigen geometrie.
import './node3d.mjs';
import fs from 'node:fs';

const K = await import('../game/js/landmarks/herokit.js');
const S = await import('../game/js/landmarks/herostations_registry.js');
const { STATION_FOOTPRINTS: rows } = await import('../game/js/landmarks/herostationfootprints.js');
const OUT = new URL('../docs/stations-hero.html', import.meta.url);

function build(entry, r, lod) {
  const B = new K.HeroBuilder(lod);
  for (const _ of entry.build(B, { len: r.mlen, wid: r.mwid, h: entry.realH })) void _;
  const g = B.build();
  return { g, tris: B.triangleCount };
}
// quantised geometry: positions in centimetres (int16), colours linear u8 -> base64 of one buffer: [int16 pos x n*3][u8 col x n*3]
function pack(g) {
  const pos = g.attributes.position, col = g.attributes.color;
  const n = pos.count;
  const pb = Buffer.alloc(n * 6), cb = Buffer.alloc(n * 3);
  for (let i = 0; i < n; i++) {
    pb.writeInt16LE(Math.round(pos.getX(i) * 100), i * 6); pb.writeInt16LE(Math.round(pos.getY(i) * 100), i * 6 + 2); pb.writeInt16LE(Math.round(pos.getZ(i) * 100), i * 6 + 4);
    cb[i * 3] = Math.round(col.getX(i) * 255); cb[i * 3 + 1] = Math.round(col.getY(i) * 255); cb[i * 3 + 2] = Math.round(col.getZ(i) * 255);
  }
  return { n, b64: Buffer.concat([pb, cb]).toString('base64') };
}
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const TYPE_NL = { streekstation: 'streekstation', stationsgebouw: 'stationsgebouw', halte: 'perronhalte (glazen kap)', perrondak: 'perrondak', busoverkapping: 'busoverkapping', fietsenstalling: 'fietsenstalling' };

function plan(r) {
  const sc = Math.min(260 / r.mlen, 130 / r.mwid, 14);
  const w = r.mlen * sc, h = r.mwid * sc, ox = 20, oy = 30;
  const over = (r.style && r.style.over) || 0;
  let rect = `<rect x="${ox}" y="${oy}" width="${w.toFixed(1)}" height="${h.toFixed(1)}" fill="#cdb58a" stroke="#533" stroke-width="1.5"/>`;
  if (r.rects) { // voor: de omhullende rechthoek (gestippeld); na: de echte omtrek als rechthoeken
    const P = (lx, lz) => `${(ox + (lx + r.len / 2) * sc).toFixed(1)},${(oy + (lz + r.wid / 2) * sc).toFixed(1)}`;
    rect = `<rect x="${ox}" y="${oy}" width="${w.toFixed(1)}" height="${h.toFixed(1)}" fill="none" stroke="#a33" stroke-dasharray="4 3"/>` + r.rects.map(([cx, cz, l, wd, yaw]) => { const c = Math.cos(yaw), sn = Math.sin(yaw); const pts = [[-l / 2, -wd / 2], [l / 2, -wd / 2], [l / 2, wd / 2], [-l / 2, wd / 2]].map(([a, b]) => P(cx + a * c - b * sn, cz + a * sn + b * c)); return `<polygon points="${pts.join(' ')}" fill="#cdb58a" fill-opacity=".85" stroke="#533" stroke-width="1.2"/>`; }).join('');
  }
  const reach = over > 0 ? `<rect x="${ox}" y="${(oy + h).toFixed(1)}" width="${w.toFixed(1)}" height="${(over * sc).toFixed(1)}" fill="#7fae98" opacity=".6"/>` : '';
  const rail = `<line x1="${ox - 10}" x2="${(ox + w + 10).toFixed(1)}" y1="${(oy + h + (Math.max(over, 0.5) + 2.2) * sc).toFixed(1)}" y2="${(oy + h + (Math.max(over, 0.5) + 2.2) * sc).toFixed(1)}" stroke="#333" stroke-width="3" stroke-dasharray="6 3"/>`;
  return `<svg viewBox="0 0 ${(w + 40).toFixed(0)} ${(h + (Math.max(over, 0.5) + 2.2) * sc + 50).toFixed(0)}" width="${(w + 40).toFixed(0)}">${rect}${reach}${rail}<text x="${ox}" y="18" font-size="11" fill="#222">straatkant (-z) boven, spoor (+z) onder</text><text x="${ox}" y="${(oy + h + (Math.max(over, 0.5) + 2.2) * sc + 22).toFixed(1)}" font-size="11" fill="#222">${r.mlen} x ${r.mwid} m</text></svg>`;
}

const cards = [], models = {}, seen0 = new Set(), data = [];
rows.forEach((r, i) => {
  const e = S.stationEntry(r.entryId);
  const m1 = build(e, r, 1);
  const key0 = `${r.type}:${JSON.stringify(r.style)}`;
  const want0 = !seen0.has(key0);
  seen0.add(key0);
  const m0 = want0 ? build(e, r, 0) : null;
  const t0 = m0 ? m0.tris : (() => { const b = build(e, r, 0); return b.tris; })();
  models[i] = { l1: pack(m1.g), l0: m0 ? pack(m0.g) : null, tris: [t0, m1.tris] };
  data.push({ i, st: r.st, type: r.type, osm: r.osm });
  cards.push(`<section class="card" id="c${i}" data-i="${i}"><h3>${esc(r.st)}: ${TYPE_NL[r.type]}</h3>
<div class="meta">OSM ${r.osm}${r.bag ? ' / BAG ' + r.bag : ''} | hoogte ${r.h} m (${r.hSrc === '3dbag' ? '3D BAG' : 'type'}) | driehoeken L0 ${t0}, L1 ${m1.tris} | Jaccard model/omtrek ${r.jac}${r.rects ? ' (voor: rechthoek ' + r.jacRect + ', na: ' + r.rects.length + ' rechthoeken op de echte omtrek)' : ''}${r.y0 ? ' | op perronvloer ' + r.y0 + ' m' : ''} | ${r.est ? 'geschat gebouw' : r.type === 'streekstation' || r.type === 'stationsgebouw' ? 'getagd gebouw' : 'OSM-dak'} | spoorkant ${r.side > 0 ? '+' : '-'}, vrij ${r.clear} m</div>
<div class="row"><div class="plan">${plan(r)}</div><div class="v3" data-i="${i}"><canvas></canvas><div class="lv"><button data-l="1">massa (L1)</button>${m0 ? '<button data-l="0">hero (L0)</button>' : ''}</div></div></div>
<div class="fb"><button data-v="Goed">Goed</button><button data-v="Aanpassen">Aanpassen</button><button data-v="Weg">Weg</button><input type="text" placeholder="opmerking"></div></section>`);
});
const SI = await import('../game/js/landmarks/herostations_sites.js');
const PL = await import('../game/js/landmarks/herostations_platform.js');
const extraRows = [];
const rep = new Map();
for (const q of SI.STATION_SITES) if (!rep.has(q.type)) rep.set(q.type, q);
const exSet = { type: 'perronset', style: { cast: false }, st: 'elk perron', osm: '-', len: 12, wid: 3, h: PL.SET_H, mlen: 12, mwid: 3, jac: '-', hSrc: 'type', side: 1, clear: 0, bag: null, y0: 0, est: false };
for (const q of [exSet, ...rep.values()]) {
  const r = q.mlen ? q : { ...q, osm: q.osm || '-', mlen: q.len, mwid: q.wid, jac: '-', hSrc: 'type', side: 1, clear: 0, bag: null, est: false, y0: 0 };
  const e = S.siteEntry(r.type, r.style || {}, r.h);
  const i = rows.length + extraRows.length;
  const m1 = build(e, r, 1), m0 = build(e, r, 0);
  models[i] = { l1: pack(m1.g), l0: pack(m0.g), tris: [m0.tris, m1.tris] };
  data.push({ i, st: r.st, type: r.type, osm: r.osm });
  extraRows.push(i);
  cards.push(`<section class="card" id="c${i}" data-i="${i}"><h3>${esc(r.st)}: ${r.type === 'perronset' ? 'perronset (dak, klok, bank, lamp, bord; op elke perronstrook)' : r.type === 'kiosk' ? 'OV-kiosk' : TYPE_NL[r.type] || r.type} (vrijstaand)</h3>
<div class="meta">${r.type === 'perronset' ? 'staat op de hoogte van de perronvloer (Groningen Noord 6,6 m, een halte 1,0 m)' : 'op vrije grond, uit de OSM-haltepunten, wegen en gebouwen'} | hoogte ${r.h} m | driehoeken L0 ${m0.tris}, L1 ${m1.tris}</div>
<div class="row"><div class="v3" data-i="${i}"><canvas></canvas><div class="lv"><button data-l="1">massa (L1)</button><button data-l="0">hero (L0)</button></div></div></div>
<div class="fb"><button data-v="Goed">Goed</button><button data-v="Aanpassen">Aanpassen</button><button data-v="Weg">Weg</button><input type="text" placeholder="opmerking"></div></section>`);
}
const html = `<!doctype html><html lang="nl"><head><meta charset="utf-8"><title>Stations als hero (galerij)</title>
<style>body{font:14px system-ui,sans-serif;margin:16px;background:#f4f1ea;color:#222}h1{font-size:20px}.card{background:#fff;border:1px solid #ccc;border-radius:6px;padding:10px;margin:12px 0}h3{margin:0 0 4px;font-size:15px}.meta{font-size:12px;color:#555;margin-bottom:6px}.row{display:flex;gap:16px;flex-wrap:wrap}.v3 canvas{width:420px;height:260px;background:#cfe3ee;border-radius:4px;display:block}.lv button,.fb button,#kopie{margin:4px 4px 0 0;padding:4px 10px;cursor:pointer}.fb input{width:300px;padding:4px}.sel{background:#2d6a4f;color:#fff}#kopie{position:sticky;top:6px;background:#1f6f78;color:#fff;border:0;padding:8px 14px;font-size:14px;z-index:5}#uit{width:100%;height:90px}</style></head><body>
<h1>Stations als hero: ${rows.length} stukken bij ${new Set(rows.map((r) => r.st)).size} stations, ${SI.STATION_SITES.length} vrijstaande plekken en een perronset op elke perronstrook</h1>
<p>Plattegrond: de rechthoek van het model op de omtrek uit de kaartdata (groen: hoever de luifel over het perron reikt; stippellijn: het spoor). 3D: sleep om te draaien, scroll om te zoomen. Geen foto's; bron van het uiterlijk: Mapillary-straatbeeld (CC BY-SA 4.0, bijdragers), alleen bekeken, niet ingebed. Operator op de borden: verzonnen (Noordrail), zonder tekst.</p>
<button id="kopie">Kopieer mijn feedback</button><textarea id="uit" placeholder="hier komt je feedback"></textarea>
${cards.join('\n')}
<script type="importmap">{"imports":{"three":"https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js","three/addons/":"https://cdn.jsdelivr.net/npm/three@0.160.0/examples/jsm/"}}</script>
<script type="module">
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
const MODELS = ${JSON.stringify(models)};
const INFO = ${JSON.stringify(data)};
function geo(m) {
  const raw = Uint8Array.from(atob(m.b64), (c) => c.charCodeAt(0));
  const n = m.n, pos = new Float32Array(n * 3), col = new Float32Array(n * 3), dv = new DataView(raw.buffer);
  for (let i = 0; i < n * 3; i++) pos[i] = dv.getInt16(i * 2, true) / 100;
  for (let i = 0; i < n * 3; i++) col[i] = raw[n * 6 + i] / 255;
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.computeVertexNormals();
  return g;
}
const live = new Map();
function start(el) {
  const i = el.dataset.i, M = MODELS[i];
  const canvas = el.querySelector('canvas');
  const r = new THREE.WebGLRenderer({ canvas, antialias: true });
  r.setSize(420, 260, false);
  const scene = new THREE.Scene();
  scene.add(new THREE.HemisphereLight(0xffffff, 0x778877, 1.6));
  const sun = new THREE.DirectionalLight(0xffffff, 2.2); sun.position.set(-8, 14, 10); scene.add(sun);
  const cam = new THREE.PerspectiveCamera(40, 420 / 260, 0.1, 800);
  const mat = new THREE.MeshLambertMaterial({ vertexColors: true });
  let mesh = null;
  const show = (lv) => {
    if (mesh) { scene.remove(mesh); mesh.geometry.dispose(); }
    const m = lv === 0 && M.l0 ? M.l0 : M.l1;
    mesh = new THREE.Mesh(geo(m), mat); scene.add(mesh);
    mesh.geometry.computeBoundingSphere();
    const bs = mesh.geometry.boundingSphere;
    cam.position.set(bs.center.x + bs.radius * 1.2, bs.center.y + bs.radius * 0.9, bs.center.z + bs.radius * 2.0);
    ctl.target.copy(bs.center); ctl.update();
  };
  const ctl = new OrbitControls(cam, canvas);
  el.querySelectorAll('.lv button').forEach((b) => b.addEventListener('click', () => show(+b.dataset.l)));
  show(M.l0 ? 0 : 1);
  let on = true;
  (function loop() { if (!on) return; ctl.update(); r.render(scene, cam); requestAnimationFrame(loop); })();
  live.set(el, { stop() { on = false; r.dispose(); r.forceContextLoss(); } });
}
const io = new IntersectionObserver((es) => { for (const e of es) { if (e.isIntersecting && !live.has(e.target)) start(e.target); else if (!e.isIntersecting && live.has(e.target)) { live.get(e.target).stop(); live.delete(e.target); } } }, { rootMargin: '100px' });
document.querySelectorAll('.v3').forEach((el) => io.observe(el));
const fb = {};
try { Object.assign(fb, JSON.parse(localStorage.getItem('stations-hero-feedback') || '{}')); } catch (e) { /* geen opslag */ }
document.querySelectorAll('.card').forEach((c) => {
  const i = c.dataset.i, st = fb[i] || {};
  const btns = c.querySelectorAll('.fb button'), inp = c.querySelector('.fb input');
  inp.value = st.t || '';
  const paint = () => btns.forEach((b) => b.classList.toggle('sel', (fb[i] || {}).v === b.dataset.v));
  btns.forEach((b) => b.addEventListener('click', () => { fb[i] = { ...(fb[i] || {}), v: b.dataset.v }; save(); paint(); }));
  inp.addEventListener('input', () => { fb[i] = { ...(fb[i] || {}), t: inp.value }; save(); });
  paint();
});
function save() { try { localStorage.setItem('stations-hero-feedback', JSON.stringify(fb)); } catch (e) { /* geen opslag */ } }
document.getElementById('kopie').addEventListener('click', async () => {
  const lines = Object.entries(fb).filter(([, v]) => v.v || v.t).map(([i, v]) => INFO[i].st + ' ' + INFO[i].type + ' (OSM ' + INFO[i].osm + '): ' + (v.v || '-') + (v.t ? ' - ' + v.t : ''));
  const text = lines.length ? lines.join('\\n') : 'geen feedback ingevuld';
  document.getElementById('uit').value = text;
  try { await navigator.clipboard.writeText(text); } catch (e) { document.getElementById('uit').select(); }
});
</script></body></html>`;
if (process.argv.includes('--check')) {
  const cur = fs.existsSync(OUT) ? fs.readFileSync(OUT, 'utf8') : '';
  const okc = cur.length > 1000 && cur.includes(`${rows.length} stukken`);
  console.log(okc ? 'galerij: ok' : 'galerij: verouderd, draai node scripts/stations_hero_gallery.mjs');
  process.exit(okc ? 0 : 1);
}
fs.writeFileSync(OUT, html);
console.log(`docs/stations-hero.html: ${(html.length / 1048576).toFixed(1)} MB, ${rows.length} stukken`);
