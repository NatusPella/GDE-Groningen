// Schrijft docs/leeftijden.html (#1460): één zelfstandige pagina zonder foto's met de vijf leeftijdsgroepen (kind, tiener, student, volwassen, bejaard) als echte 3D-figuren uit
// de spelmodules (de modulaire mens, de geskinde punten in Idle, ingebed als compacte punten; three.js via CDN), met een liniaal, proporties, waar ze verschijnen (uit leeftijdverdeling.js)
// en feedbackknoppen Goed, Aanpassen en Weg met een tekstveld en 'Kopieer mijn feedback'. Deterministisch.
//   node scripts/leeftijd_pagina.mjs
import './node3d.mjs';
import fs from 'node:fs';
const THREE = await import('three');
const M = await import('../game/js/modularpeople.js');
const L = await import('../game/js/leeftijd.js');
const V = await import('../game/js/leeftijdverdeling.js');
const PL = await import('../game/js/pedlook.js');
for (const r of ['man', 'vrouw']) M.registerModularRig(r, JSON.parse(fs.readFileSync(new URL(`../game/models/mensen/${r}.json`, import.meta.url))), fs.readFileSync(new URL(`../game/models/mensen/${r}.bin`, import.meta.url)));

const GROEPEN = [
  { id: 'kind', naam: 'Kind (ca. 9 jaar)', cat: 'kind', t: 0.25, seed: 11.3 },
  { id: 'tiener', naam: 'Tiener (ca. 15 jaar)', cat: 'kind', t: 0.82, seed: 17.9 },
  { id: 'student', naam: 'Student (18 tot 27)', cat: 'student', t: null, seed: 23.1 },
  { id: 'volwassen', naam: 'Volwassen (28 tot 64)', cat: 'volwassen', t: null, seed: 29.7 },
  { id: 'bejaard', naam: 'Bejaard (65+, met stok)', cat: 'bejaard', t: null, seed: 31.5, hulp: 'stok' },
];
const v = new THREE.Vector3();
const q = (x) => Math.max(0, Math.min(5, Math.round(x * 5)));   // zes niveaus per kanaal: hooguit 216 kleuren
function figuur(g, variant) {
  const female = variant === 'female';
  const p = { _lookSeed: g.seed, ageT: g.t, ageCat: g.cat, hulpmiddel: g.hulp };
  const lf = PL.leeftijdLook(g.cat, p, { look: { top: g.cat === 'bejaard' ? 'sweater' : 'tee', bottom: 'jeans' } }, null, female);
  const m = M.buildModularFromAppearance({ seed: g.seed, skin: 0xd9a47a, variant, vary: true, shirt: g.cat === 'student' ? 0x4a8a6a : 0x6a7a9a, hair: lf.hair, hairStyle: lf.hairStyle, body: lf.body, look: lf.look });
  M.poseModularClip(m, 'Idle', 0); m.updateMatrixWorld(true);
  const geo = m.userData.body.geometry, nv = geo.attributes.position.count, pos = new Float32Array(nv * 3), col = geo.attributes.color.array;
  let lo = Infinity, hi = -Infinity;
  for (let i = 0; i < nv; i++) { v.set(geo.attributes.position.getX(i), geo.attributes.position.getY(i), geo.attributes.position.getZ(i)); m.userData.body.applyBoneTransform(i, v); v.applyMatrix4(m.matrixWorld); pos.set([v.x, v.y, v.z], i * 3); lo = Math.min(lo, v.y); hi = Math.max(hi, v.y); }
  for (let i = 0; i < nv; i++) pos[i * 3 + 1] -= lo;
  const pal = [], key = new Map(), ci = new Uint8Array(nv);
  for (let i = 0; i < nv; i++) {
    const c = new THREE.Color().setRGB(col[i * 3], col[i * 3 + 1], col[i * 3 + 2]), r = q(c.r), gg = q(c.g), b = q(c.b), k = r * 36 + gg * 6 + b;
    if (!key.has(k)) { key.set(k, pal.length); pal.push(new THREE.Color(r / 5, gg / 5, b / 5).getHex()); }
    ci[i] = key.get(k);
  }
  const idx = new Uint16Array(geo.index.array), p16 = new Int16Array(nv * 3);
  for (let i = 0; i < pos.length; i++) p16[i] = Math.round(pos[i] * 1000);
  const pad = nv % 2, buf = Buffer.alloc(p16.byteLength + nv + pad + idx.byteLength);
  Buffer.from(p16.buffer).copy(buf, 0); Buffer.from(ci.buffer).copy(buf, p16.byteLength); Buffer.from(idx.buffer).copy(buf, p16.byteLength + nv + pad);
  return { n: nv, t: idx.length / 3, pal, b: buf.toString('base64'), hoogte: +(hi - lo).toFixed(2), vorm: PL && L.leeftijdsVorm(g.seed, g.cat, female, g.t) };
}
const data = GROEPEN.map((g) => ({ id: g.id, naam: g.naam, man: figuur(g, 'male'), vrouw: figuur(g, 'female') }));
const vorm = (g, f) => L.leeftijdsVorm(g.seed, g.cat, f, g.t);
const rijen = GROEPEN.map((g) => { const a = vorm(g, false), b = vorm(g, true), P = a.proporties; return `<tr><td>${g.naam}</td><td>${a.lengte.toFixed(2)} / ${b.lengte.toFixed(2)} m</td><td>${P.hoofd.toFixed(2)}</td><td>${P.been.toFixed(2)}</td><td>${P.schouder.toFixed(2)}</td><td>${a.tempo.toFixed(2)}</td><td>${a.stoep}</td><td>${a.rimpels ? 'ja' : 'nee'}</td></tr>`; }).join('');
const wd = [['ma', 1], ['za', 6], ['zo', 0]];
const PL_TAB = [['woonwijk', 15], ['school', 15], ['speelplek', 11], ['studentenwijk', 15], ['universiteit', 11], ['binnenstad', 15], ['terras', 16], ['park', 14], ['zorgcentrum', 11], ['markt', 10], ['uitgaan', 23], ['uitgaan', 2], ['industrie', 11]];
const pct = (x) => (x * 100).toFixed(0) + '%';
const spawn = PL_TAB.map(([p, u]) => wd.map(([n, d]) => { const x = V.leeftijdVerdeling(null, u, d, p); return `<tr><td>${p}</td><td>${n} ${u}:00</td><td>${pct(x.kind)}</td><td>${pct(x.student)}</td><td>${pct(x.volwassen)}</td><td>${pct(x.bejaard)}</td></tr>`; }).join('')).join('');
const esc = (s) => s.replace(/</g, '&lt;');
const html = `<!doctype html><html lang="nl"><head><meta charset="utf-8"><title>Leeftijdscategorieën: kind, tiener, student, volwassen, bejaard</title>
<meta name="viewport" content="width=device-width,initial-scale=1">
<style>*{box-sizing:border-box}body{margin:0;font:14px/1.45 system-ui,sans-serif;background:#22262c;color:#e8e6e0;display:grid;grid-template-columns:1fr 430px;min-height:100vh}
header{grid-column:1/3;padding:10px 16px;background:#1a1d22}h1{font-size:17px;margin:0}small,.klein{color:#9aa;font-size:12px}main{position:relative;min-height:62vh}#c{width:100%;height:100%;display:block}
.bar{position:absolute;left:8px;top:8px;display:flex;gap:6px;flex-wrap:wrap}.bar button{padding:5px 9px;border:0;border-radius:6px;background:#3a4049;color:#e8e6e0;cursor:pointer}.bar button.on{background:#3d6f55}
aside{overflow:auto;padding:12px;background:#2c3138;max-height:100vh}h2{font-size:15px;margin:14px 0 4px}table{border-collapse:collapse;width:100%;font-size:12px}td,th{border-bottom:1px solid #3a4049;padding:3px 5px;text-align:left}
.fb button{padding:3px 9px;border:0;border-radius:5px;background:#3a4049;color:#e8e6e0;cursor:pointer;margin-right:4px}.fb button.on.goed{background:#3d8f5a}.fb button.on.aanpassen{background:#b08a2e}.fb button.on.weg{background:#a04545}
textarea{width:100%;background:#1e2227;color:#e8e6e0;border:1px solid #444;border-radius:5px;font:12px system-ui;margin-top:4px;height:48px}#uit{height:110px}#kopieer{padding:7px 12px;border:0;border-radius:6px;background:#3d6f55;color:#fff;cursor:pointer;font-weight:600;margin-top:6px}
.veilig{background:#3a2f2f;border-left:3px solid #c0605a;padding:6px 9px;margin:8px 0;font-size:13px}</style>
<script type="importmap">{"imports":{"three":"https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js","three/addons/":"https://cdn.jsdelivr.net/npm/three@0.160.0/examples/jsm/"}}</script></head><body>
<header><h1>Leeftijdscategorieën: kind, tiener, student, volwassen, bejaard</h1><small>Gegenereerd door scripts/leeftijd_pagina.mjs uit de spelmodules (leeftijd.js, pedlook.js, de modulaire mens). Geen foto's. Sleep om te draaien, scroll om te zoomen. Nog niet in het echte spel (Electron) bekeken.</small></header>
<main><canvas id="c"></canvas><div class="bar" id="bar"></div></main>
<aside>
<h2>Vier categorieën</h2><p class="klein">Kind en tiener zijn één categorie met een leeftijdsmaat (6 tot 17 jaar). De kleur van de lijn naast de figuren is een liniaal: elke streep is 0,5 m, de rode lijn is 1,80 m.</p>
<table><tr><th>Groep</th><th>Lengte man / vrouw</th><th>Hoofd</th><th>Been</th><th>Schouder</th><th>Tempo</th><th>Stoep</th><th>Rimpels</th></tr>${rijen}</table>
<div class="veilig"><b>Veiligheid.</b> Kinderen en tieners, en bejaarden met stok of rollator, zijn nooit slachtoffer: niet te raken, aan te rijden, op te blazen, te beroven of als doelwit te kiezen; het verkeer remt ruim voor ze. Een kind is altijd gekleed (nooit ondergoed; badkleding alleen badshort met UV-shirt of badpak met mouwen, in water), en nooit in een kroeg, club of op een industrieterrein.</div>
<h2>Waar ze verschijnen (zonder buurtprofiel)</h2><p class="klein">Aandeel per categorie op een plek en tijd uit leeftijdverdeling.js. Kinderen: nooit 's nachts en nooit in kroegen, uitgaan of industrie; uit school rond 15:00; schoolvakantie dag 1 tot 3.</p>
<table><tr><th>Plek</th><th>Dag en uur</th><th>Kind</th><th>Student</th><th>Volw.</th><th>Bejaard</th></tr>${spawn}</table>
<h2>Mijn feedback</h2><p class="klein">Kies per groep Goed, Aanpassen of Weg en schrijf eventueel een opmerking. De knop onderaan kopieert alles als tekst.</p>
<div id="fb"></div><button id="kopieer">Kopieer mijn feedback</button><textarea id="uit" readonly></textarea>
</aside>
<script type="application/json" id="data">${JSON.stringify(data.map((d) => ({ id: d.id, naam: d.naam, man: { n: d.man.n, t: d.man.t, pal: d.man.pal, b: d.man.b, h: d.man.hoogte }, vrouw: { n: d.vrouw.n, t: d.vrouw.t, pal: d.vrouw.pal, b: d.vrouw.b, h: d.vrouw.hoogte } })))}</script>
<script type="module">import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
const DATA = JSON.parse(document.getElementById('data').textContent), $ = (id) => document.getElementById(id);
const decode = (g) => { const raw = Uint8Array.from(atob(g.b), (c) => c.charCodeAt(0)), nv = g.n, pad = nv % 2, p16 = new Int16Array(raw.buffer, 0, nv * 3), ci = raw.subarray(nv * 6, nv * 6 + nv), idx = new Uint16Array(raw.buffer.slice(nv * 6 + nv + pad, nv * 6 + nv + pad + g.t * 6));
  const pos = new Float32Array(nv * 3), cols = new Float32Array(nv * 3), pal = g.pal.map((h) => new THREE.Color(h));
  for (let i = 0; i < nv * 3; i++) pos[i] = p16[i] / 1000; for (let i = 0; i < nv; i++) { const c = pal[ci[i]]; cols[i * 3] = c.r; cols[i * 3 + 1] = c.g; cols[i * 3 + 2] = c.b; }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('color', new THREE.BufferAttribute(cols, 3)); geo.setIndex(new THREE.BufferAttribute(idx, 1)); geo.computeVertexNormals(); return geo; };
const renderer = new THREE.WebGLRenderer({ canvas: $('c'), antialias: true }); renderer.setPixelRatio(Math.min(2, devicePixelRatio));
const scene = new THREE.Scene(); scene.background = new THREE.Color(0x2b3037);
const cam = new THREE.PerspectiveCamera(32, 1, 0.05, 80), ctl = new OrbitControls(cam, renderer.domElement); ctl.target.set(0, 0.9, 0); cam.position.set(0, 1.2, 9.5); ctl.update();
scene.add(new THREE.HemisphereLight(0xffffff, 0x556070, 1.6)); const sun = new THREE.DirectionalLight(0xfff2dd, 2.2); sun.position.set(3, 6, 5); scene.add(sun);
const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85 });
const grond = new THREE.Mesh(new THREE.PlaneGeometry(16, 6), new THREE.MeshStandardMaterial({ color: 0x3a4049 })); grond.rotation.x = -Math.PI / 2; scene.add(grond);
const lijn = (y, kleur) => { const l = new THREE.Mesh(new THREE.BoxGeometry(14, 0.006, 0.006), new THREE.MeshBasicMaterial({ color: kleur })); l.position.set(0, y, -0.9); scene.add(l); };
[0.5, 1, 1.5, 2].forEach((y) => lijn(y, 0x667788)); lijn(1.8, 0xc0605a);
let toon = 'alle'; const groep = new THREE.Group(); scene.add(groep);
function bouw() { groep.clear(); const lijst = DATA.filter((d) => toon === 'alle' || d.id === toon); const n = lijst.length;
  lijst.forEach((d, i) => { [['man', -0.38], ['vrouw', 0.38]].forEach(([k, dx]) => { const m = new THREE.Mesh(decode(d[k]), mat); m.position.set((i - (n - 1) / 2) * (n > 1 ? 1.5 : 0) + (n > 1 ? dx : dx * 2), 0, 0); m.rotation.y = -Math.PI / 2 + 0.0; groep.add(m); }); }); }
function knoppen() { const b = $('bar'); b.innerHTML = ''; ['alle', ...DATA.map((d) => d.id)].forEach((id) => { const x = document.createElement('button'); x.textContent = id === 'alle' ? 'Alle groepen' : DATA.find((d) => d.id === id).naam.split(' (')[0]; x.className = id === toon ? 'on' : ''; x.onclick = () => { toon = id; knoppen(); bouw(); }; b.appendChild(x); });
  [['Voor', 0, 1.2, 9.5], ['Zij', 9.5, 1.2, 0.01], ['Achter', 0, 1.2, -9.5]].forEach(([t, x, y, z]) => { const bt = document.createElement('button'); bt.textContent = t; bt.onclick = () => { cam.position.set(x, y, z); ctl.update(); }; b.appendChild(bt); }); }
const S = {}; const fb = $('fb');
DATA.forEach((d) => { const r = document.createElement('div'); r.className = 'fb'; r.innerHTML = '<b>' + d.naam + ' </b><span class="klein">(' + d.man.h.toFixed(2) + ' m man, ' + d.vrouw.h.toFixed(2) + ' m vrouw gemeten)</span><br>'; S[d.id] = { v: '', t: '' };
  ['goed', 'aanpassen', 'weg'].forEach((w) => { const b = document.createElement('button'); b.textContent = w[0].toUpperCase() + w.slice(1); b.className = w; b.onclick = () => { S[d.id].v = S[d.id].v === w ? '' : w; r.querySelectorAll('button').forEach((x) => x.classList.toggle('on', x.className.split(' ')[0] === S[d.id].v)); }; r.appendChild(b); });
  const ta = document.createElement('textarea'); ta.placeholder = 'Opmerking over ' + d.naam.split(' (')[0].toLowerCase(); ta.oninput = () => { S[d.id].t = ta.value; }; r.appendChild(ta); fb.appendChild(r); });
$('kopieer').onclick = () => { const t = 'Feedback leeftijdscategorieen (#1460)\\n' + DATA.map((d) => '- ' + d.naam + ': ' + (S[d.id].v || 'niet beoordeeld') + (S[d.id].t ? ' (' + S[d.id].t + ')' : '')).join('\\n'); $('uit').value = t; navigator.clipboard && navigator.clipboard.writeText(t).catch(() => {}); };
function maat() { const w = $('c').parentElement.clientWidth, h = $('c').parentElement.clientHeight; renderer.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); }
addEventListener('resize', maat); knoppen(); bouw(); maat(); renderer.setAnimationLoop(() => { ctl.update(); renderer.render(scene, cam); });
</script></body></html>`;
fs.writeFileSync(new URL('../docs/leeftijden.html', import.meta.url), html.replace(/\n/g, '\n'));
console.log('docs/leeftijden.html', (html.length / 1024).toFixed(0), 'kB;', data.map((d) => `${d.id} ${d.man.hoogte}/${d.vrouw.hoogte} m ${d.man.t} tri`).join('; '));
