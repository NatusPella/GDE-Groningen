// Bouwt docs/animatie-objecten.html (#1460): een zelfstandige pagina (three via CDN, geen server) waarin elke animatie met een voorwerp draait op de echte
// botten van de modulaire mens (de positie van elk bot per beeld, gemeten in node) met de echte, gedeelde voorwerpen (alle vulstanden en dopjes), het
// greeppunt, het lippunt en de boog als overlay, de afwijking-badges uit de audit en feedbackknoppen (Goed / Aanpassen / Weg met tekstveld en 'Kopieer
// mijn feedback'). Het lijf is een lijnfiguur uit de botten (het gekleede lichaam met huid en kleding zit niet in de pagina). Deterministisch.
//   node scripts/animatie_objecten_galerij.mjs          schrijft docs/animatie-objecten.html
//   node scripts/animatie_objecten_galerij.mjs --check  controleert dat het bestand bij de code past (exit 1 zo niet)
import fs from 'node:fs';
import * as L from './lib/animobj_meting.mjs';
import { runAudit } from './animatie_objecten_audit.mjs';
const { G, H, M, THREE } = L;
const FILE = new URL('../docs/animatie-objecten.html', import.meta.url);
const FPS = 8, BODY_IDS = [0, 2];   // man gemiddeld en kind
const b64 = (arr) => Buffer.from(arr.buffer, arr.byteOffset, arr.byteLength).toString('base64');
const q = (v, k) => Math.round(v * k);

function geoData(item, st) {
  const g = H.itemGeometry(item, st, 'R'), P = g.attributes.position.array, C = g.attributes.color.array;
  const pos = new Int16Array(P.length), col = new Uint8Array(C.length);
  for (let i = 0; i < P.length; i++) pos[i] = q(P[i], 10000);
  for (let i = 0; i < C.length; i++) col[i] = q(C[i], 255);
  return { p: b64(pos), c: b64(col) };
}
function frames(item, bodyIdx) {
  const spec = G.SPECS[item], act = spec.act, b = L.BODIES[bodyIdx], m = L.makeFigure(b, false);
  m.userData.qUpVariant = G.variantOf(act, item);
  const aid = act === 'stok' || act === 'rollator', per = act === 'phone' ? 8 : act === 'bag' ? 5 : aid ? 6 : G.periodOf(spec), nF = Math.round(per * FPS), nb = m.userData.qBones.length, stride = nb * 3 + 3 + 4 + 3 + 3 + 3;
  const out = new Int16Array(nF * stride), v = new THREE.Vector3(), pq = new THREE.Quaternion(), ps = new THREE.Vector3(), pp = new THREE.Vector3();
  for (let f = 0; f < nF; f++) {
    const t = f / FPS + (act === 'phone' || act === 'bag' ? 0 : 0.0001);
    L.poseAt(m, act, t, aid ? 1.0 : 0);
    const o = f * stride;
    m.userData.qBones.forEach((bn, i) => { bn.getWorldPosition(v); out[o + i * 3] = q(v.x, 1000); out[o + i * 3 + 1] = q(v.y, 1000); out[o + i * 3 + 2] = q(v.z, 1000); });
    const prop = m.userData.qProps['up-' + act]; prop.updateWorldMatrix(true, false);
    prop.matrixWorld.decompose(pp, pq, ps);
    let k = nb * 3;
    out[o + k++] = q(pp.x, 1000); out[o + k++] = q(pp.y, 1000); out[o + k++] = q(pp.z, 1000);
    out[o + k++] = q(pq.x, 10000); out[o + k++] = q(pq.y, 10000); out[o + k++] = q(pq.z, 10000); out[o + k++] = q(pq.w, 10000);
    const mo = new THREE.Vector3(); m.userData.mouth.getWorldPosition(mo);
    out[o + k++] = q(mo.x, 1000); out[o + k++] = q(mo.y, 1000); out[o + k++] = q(mo.z, 1000);
    const r = L.measureSample(m, act, item, 'R', t, null);
    const lw = r.lipW || pp;
    out[o + k++] = q(lw.x, 1000); out[o + k++] = q(lw.y, 1000); out[o + k++] = q(lw.z, 1000);
    out[o + k++] = prop.userData.hpStage ?? 3; out[o + k++] = prop.visible ? 1 : 0; out[o + k++] = Math.round(m.userData.mouth.scale.y * 100);
  }
  return { f: b64(out), n: nF, stride, scale: m.scale.y };
}
export function build() {
  const audit = runAudit(), data = { fps: FPS, bodies: BODY_IDS.map((i) => L.BODIES[i].id), bones: [], items: {}, geos: {}, audit: {} };
  const probe = L.makeFigure(L.BODIES[0], false);
  data.bones = probe.userData.qBones.map((bn) => probe.userData.qBones.indexOf(bn.parent));
  for (const r of audit.items) {
    const spec = G.SPECS[r.item];
    data.audit[r.item] = { flags: r.flags, grip: r.grip, axis: r.axis, lip: r.lip, headPen: r.headPen, torsoPen: r.torsoPen, wide: r.wide, n: r.n || 1 };
    data.items[r.item] = { act: spec.act, label: spec.label, G: spec.G, lip: spec.lip, h: spec.h, grip: spec.grip, tilt: spec.tilt, bodies: BODY_IDS.map((b) => frames(r.item, b)) };
    data.geos[r.item] = {};
    const stages = r.item === 'rollator' ? [3, 2, 9] : ['bidon', 'herbruikfles', 'thermos'].includes(r.item) ? [3, 9] : r.item === 'stok' ? [3] : spec.act === 'phone' || spec.act === 'bag' || r.item === 'fles' || r.item === 'blikje' ? [3] : [0, 1, 2, 3];
    for (const st of stages) data.geos[r.item][st] = geoData(r.item, st);
  }
  return html(data, audit);
}
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');
function html(data, audit) {
  return `<!doctype html>
<html lang="nl"><head><meta charset="utf-8"><title>Animaties met voorwerpen: galerij</title>
<meta name="viewport" content="width=device-width,initial-scale=1">
<style>
body{margin:0;font:14px/1.4 system-ui,sans-serif;background:#1c2128;color:#e6edf3;display:flex;height:100vh}
#side{width:340px;overflow:auto;padding:12px;background:#161b22;box-sizing:border-box}
#view{flex:1;position:relative}#cv{width:100%;height:100%;display:block}
h1{font-size:16px;margin:0 0 6px}select,button,textarea{font:inherit;background:#0d1117;color:#e6edf3;border:1px solid #30363d;border-radius:4px;padding:4px 6px;margin:2px 0}
button{cursor:pointer}button.on{background:#238636}button.bad.on{background:#da3633}button.mid.on{background:#9e6a03}
label{display:block}.badge{display:inline-block;border-radius:10px;padding:1px 8px;margin:2px 2px 2px 0;font-size:12px}.ok{background:#238636}.warn{background:#9e6a03}.bad{background:#da3633}
#info{position:absolute;left:10px;top:10px;font-size:13px;background:#0008;padding:6px 10px;border-radius:6px}
input[type=range]{width:100%}textarea{width:100%;height:70px;box-sizing:border-box}small{color:#8b949e}
</style></head><body>
<div id="side"><h1>Animaties met voorwerpen</h1>
<small>Lijnfiguur uit de echte botten van de modulaire mens; de voorwerpen zijn de echte, gedeelde geometrie. Niet bekeken in Electron.</small>
<label>Animatie <select id="act"></select></label>
<label>Voorwerp <select id="item"></select></label>
<label>Lichaam <select id="body"></select></label>
<div id="badges"></div><div id="nums"></div>
<div><button id="play">Pauze</button> <button id="back">&lt; stap</button> <button id="fwd">stap &gt;</button> <select id="speed"><option>1</option><option>0.5</option><option>0.25</option></select>x</div>
<input type="range" id="t" min="0" max="1" value="0" step="1">
<label><input type="checkbox" id="oGrip" checked> greeppunt</label>
<label><input type="checkbox" id="oLip" checked> lippunt en mond</label>
<label><input type="checkbox" id="oArc" checked> boog van het lippunt</label>
<h1 style="margin-top:10px">Mijn oordeel</h1>
<div><button id="fG">Goed</button> <button id="fA" class="mid">Aanpassen</button> <button id="fW" class="bad">Weg</button></div>
<textarea id="note" placeholder="Wat moet anders?"></textarea>
<div><button id="copy">Kopieer mijn feedback</button> <small id="copied"></small></div>
</div><div id="view"><canvas id="cv"></canvas><div id="info"></div></div>
<script type="importmap">{"imports":{"three":"https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js","three/addons/":"https://cdn.jsdelivr.net/npm/three@0.160.0/examples/jsm/"}}</script>
<script type="module">
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
const D = ${JSON.stringify(data)};
const un = (s, T) => { const b = Uint8Array.from(atob(s), (c) => c.charCodeAt(0)); return new T(b.buffer); };
const $ = (id) => document.getElementById(id);
const scene = new THREE.Scene(); scene.background = new THREE.Color(0x1c2128);
const cam = new THREE.PerspectiveCamera(40, 1, 0.05, 50); cam.position.set(1.2, 1.5, 1.2);
const rend = new THREE.WebGLRenderer({ canvas: $('cv'), antialias: true });
const ctl = new OrbitControls(cam, $('cv')); ctl.target.set(0.1, 1.45, 0);
scene.add(new THREE.HemisphereLight(0xffffff, 0x445566, 1.1)); const dl = new THREE.DirectionalLight(0xffffff, 1.2); dl.position.set(2, 3, 1); scene.add(dl);
scene.add(new THREE.GridHelper(4, 16, 0x30363d, 0x30363d));
const lines = new THREE.LineSegments(new THREE.BufferGeometry(), new THREE.LineBasicMaterial({ color: 0xc9d1d9 })); scene.add(lines);
const head = new THREE.Mesh(new THREE.SphereGeometry(0.1, 12, 8), new THREE.MeshStandardMaterial({ color: 0xd9a47a, transparent: true, opacity: 0.55 })); scene.add(head);
const mat = new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.7 });
const prop = new THREE.Mesh(new THREE.BufferGeometry(), mat); scene.add(prop);
const mk = (c, r) => { const m = new THREE.Mesh(new THREE.SphereGeometry(r, 8, 6), new THREE.MeshBasicMaterial({ color: c })); scene.add(m); return m; };
const gripM = mk(0x58a6ff, 0.009), lipM = mk(0xf85149, 0.009), mouthM = mk(0xffa657, 0.008);
const arc = new THREE.Line(new THREE.BufferGeometry(), new THREE.LineBasicMaterial({ color: 0xf85149 })); scene.add(arc);
const geoCache = {};
function geo(item, st) {
  const k = item + st; if (geoCache[k]) return geoCache[k];
  const set = D.geos[item], g0 = set[st] || set[3], g = new THREE.BufferGeometry();
  const p = un(g0.p, Int16Array), c = un(g0.c, Uint8Array), P = new Float32Array(p.length), C = new Float32Array(c.length);
  for (let i = 0; i < p.length; i++) P[i] = p[i] / 10000; for (let i = 0; i < c.length; i++) C[i] = c[i] / 255;
  g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('color', new THREE.BufferAttribute(C, 3)); g.computeVertexNormals();
  return (geoCache[k] = g);
}
const acts = [...new Set(Object.values(D.items).map((i) => i.act))], NL = { drink: 'drinken', eat: 'eten', phone: 'bellen', bag: 'tas dragen', stok: 'wandelstok', rollator: 'rollator' };
$('act').innerHTML = acts.map((a) => '<option value="' + a + '">' + NL[a] + '</option>').join('');
$('body').innerHTML = D.bodies.map((b, i) => '<option value="' + i + '">' + b + '</option>').join('');
let cur = null, fr = null, F = 0, playing = true, acc = 0, fb = {};
function fillItems() { $('item').innerHTML = Object.entries(D.items).filter(([, v]) => v.act === $('act').value).map(([k, v]) => '<option value="' + k + '">' + v.label + '</option>').join(''); load(); }
function load() {
  cur = D.items[$('item').value]; const key = $('item').value, b = +$('body').value, d = cur.bodies[b];
  fr = { d: un(d.f, Int16Array), n: d.n, stride: d.stride };
  $('t').max = fr.n - 1; F = 0;
  const a = D.audit[key], bd = [];
  if (!a.flags.length) bd.push('<span class="badge ok">binnen alle grenzen</span>'); else for (const f of a.flags) bd.push('<span class="badge bad">' + f + '</span>');
  if ((a.wide.lip > 2) || (a.wide.axis > 8)) bd.push('<span class="badge warn">brede bouw wijkt af (lip ' + a.wide.lip + ' cm, as ' + a.wide.axis + ' gr)</span>');
  $('badges').innerHTML = bd.join('');
  $('nums').innerHTML = '<small>greep ' + a.grip + ' cm, hand-as ' + (a.axis ?? '-') + ' gr, lip-mond ' + (a.lip ?? '-') + ' cm, hoofd ' + (a.headPen ?? '-') + ' cm, romp ' + (a.torsoPen ?? '-') + ' cm</small>';
  const f0 = fb[key] || {}; $('note').value = f0.note || ''; ['fG', 'fA', 'fW'].forEach((id) => $(id).classList.toggle('on', f0.v === id));
  show(0);
}
const v = new THREE.Vector3(), q4 = new THREE.Quaternion(), pts = [];
function frameVals(f) {
  const o = f * fr.stride, d = fr.d, nb = D.bones.length, g = (i) => d[o + i];
  return { bones: Array.from({ length: nb }, (_, i) => [g(i * 3) / 1000, g(i * 3 + 1) / 1000, g(i * 3 + 2) / 1000]), pp: [g(nb * 3) / 1000, g(nb * 3 + 1) / 1000, g(nb * 3 + 2) / 1000], pq: [g(nb * 3 + 3) / 10000, g(nb * 3 + 4) / 10000, g(nb * 3 + 5) / 10000, g(nb * 3 + 6) / 10000], mouth: [g(nb * 3 + 7) / 1000, g(nb * 3 + 8) / 1000, g(nb * 3 + 9) / 1000], lip: [g(nb * 3 + 10) / 1000, g(nb * 3 + 11) / 1000, g(nb * 3 + 12) / 1000], stage: g(nb * 3 + 13), vis: g(nb * 3 + 14), jaw: g(nb * 3 + 15) };
}
function show(f) {
  F = ((f % fr.n) + fr.n) % fr.n; $('t').value = F;
  const s = frameVals(F), seg = [];
  D.bones.forEach((p, i) => { if (p >= 0) seg.push(...s.bones[p], ...s.bones[i]); });
  lines.geometry.setAttribute('position', new THREE.Float32BufferAttribute(seg, 3));
  const hb = s.bones[7]; head.position.set(hb[0] + 0.0, hb[1] + 0.12, hb[2]);
  prop.visible = !!s.vis; prop.geometry = geo($('item').value, s.stage); prop.position.set(...s.pp); prop.quaternion.set(...s.pq);
  mouthM.position.set(...s.mouth); lipM.visible = mouthM.visible = $('oLip').checked; lipM.position.set(...s.lip);
  gripM.visible = $('oGrip').checked && !!s.vis; v.set(cur.G[0], cur.G[1], cur.G[2]).applyQuaternion(prop.quaternion).add(prop.position); gripM.position.copy(v);
  pts.length = 0; const up = cur.act === 'phone' || cur.act === 'bag' ? fr.n : Math.round(0.9 * D.fps * 8);
  for (let k = 0; k <= Math.min(F, fr.n - 1); k++) { const w = frameVals(k); if (w.vis) pts.push(...w.lip); }
  arc.visible = $('oArc').checked; arc.geometry.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
  $('info').textContent = $('item').selectedOptions[0].textContent + ' | t ' + (F / D.fps).toFixed(2) + ' s | stand ' + s.stage + ' | mond ' + s.jaw + '%' + (s.vis ? '' : ' | voorwerp weg');
}
$('act').onchange = fillItems; $('item').onchange = load; $('body').onchange = load;
$('t').oninput = () => { playing = false; $('play').textContent = 'Speel'; show(+$('t').value); };
$('play').onclick = () => { playing = !playing; $('play').textContent = playing ? 'Pauze' : 'Speel'; };
$('back').onclick = () => { playing = false; $('play').textContent = 'Speel'; show(F - 1); }; $('fwd').onclick = () => { playing = false; $('play').textContent = 'Speel'; show(F + 1); };
for (const id of ['oGrip', 'oLip', 'oArc']) $(id).onchange = () => show(F);
for (const id of ['fG', 'fA', 'fW']) $(id).onclick = () => { const k = $('item').value; fb[k] = { ...(fb[k] || {}), v: id }; ['fG', 'fA', 'fW'].forEach((i2) => $(i2).classList.toggle('on', i2 === id)); };
$('note').oninput = () => { const k = $('item').value; fb[k] = { ...(fb[k] || {}), note: $('note').value }; };
$('copy').onclick = async () => {
  const NLV = { fG: 'Goed', fA: 'Aanpassen', fW: 'Weg' };
  const txt = 'Feedback animaties met voorwerpen (galerij docs/animatie-objecten.html)\\n' + Object.entries(fb).filter(([, x]) => x.v || x.note).map(([k, x]) => '- ' + D.items[k].label + ': ' + (NLV[x.v] || 'geen oordeel') + (x.note ? ' | ' + x.note : '')).join('\\n');
  try { await navigator.clipboard.writeText(txt); $('copied').textContent = 'gekopieerd'; } catch (e) { $('copied').textContent = 'kopieer zelf:'; $('note').value = txt; }
};
function resize() { const r = $('view').getBoundingClientRect(); rend.setSize(r.width, r.height, false); cam.aspect = r.width / r.height; cam.updateProjectionMatrix(); }
addEventListener('resize', resize); resize();
let last = performance.now();
rend.setAnimationLoop((now) => {
  const dt = (now - last) / 1000; last = now;
  if (playing && fr) { acc += dt * +$('speed').value * D.fps; while (acc >= 1) { acc -= 1; show(F + 1); } }
  ctl.update(); rend.render(scene, cam);
});
fillItems();
</script></body></html>
`;
}
if (process.argv[1] && process.argv[1].endsWith('animatie_objecten_galerij.mjs')) {
  const out = build();
  if (process.argv.includes('--check')) {
    const cur = fs.existsSync(FILE) ? fs.readFileSync(FILE, 'utf8') : '';
    if (cur.replace(/\r\n/g, '\n') !== out) { console.error('docs/animatie-objecten.html past niet bij de code: draai node scripts/animatie_objecten_galerij.mjs'); process.exit(1); }
    console.log('animatie-objecten.html: actueel');
  } else { fs.writeFileSync(FILE, out); console.log(`docs/animatie-objecten.html geschreven (${(out.length / 1024 / 1024).toFixed(2)} MB)`); }
}
