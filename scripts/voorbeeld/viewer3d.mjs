// Draaibare 3D-pagina voor het voorbeeldpakket: de geometrie (uit runners/geo.mjs) staat gedeflate en base64 in de pagina; three.js
// komt via een importmap van de CDN (de enige externe aanvraag). Eén canvas per pagina, een lijst met onderdelen ernaast.
import zlib from 'node:zlib';
import { SCHIL_CSS, balk, feedbackScript, esc, EERLIJK } from './schil.mjs';

export const THREE_URL = 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';
export const ADDONS_URL = 'https://cdn.jsdelivr.net/npm/three@0.160.0/examples/jsm/';

const kop = (g) => {
  // p (Int16), c (Uint8), i (Uint16/32, optioneel) samen deflate-raw; lengtes in bytes erbij
  const p = Buffer.from(g.p, 'base64'), c = Buffer.from(g.c, 'base64'), i = g.i ? Buffer.from(g.i, 'base64') : Buffer.alloc(0);
  const z = zlib.deflateRawSync(Buffer.concat([p, c, i]), { level: 9 }).toString('base64');
  return { z, lp: p.length, lc: c.length, li: i.length, s: g.s, n: g.n, t: g.t || 0, w: g.wide || 0, tris: g.tris, bbox: g.bbox, min: g.min };
};
const fmtNl = (n) => Number(n).toLocaleString('nl-NL');

// items: [{ naam, info (html), gens: [{ naam, maat, tris, geo }] }]
export function pagina3d({ titel, pagina, intro, items, bronTekst, extra = '' }) {
  const data = items.map((it) => ({ naam: it.naam, gens: it.gens.map((g) => ({ naam: g.naam, tris: g.tris ?? g.geo.tris, ...kop(g.geo) })) }));
  const kaarten = items.map((it, k) => `<article class="vb-item" data-naam="${esc(it.naam)}" data-k="${k}"><h3>${esc(it.naam)}</h3>${it.info ? `<p class="vb-m">${it.info}</p>` : ''}<div class="vb-gens">${it.gens.map((g, q) => `<button type="button" class="vb-gen" data-k="${k}" data-q="${q}">${esc(g.naam)}: ${fmtNl(g.tris ?? g.geo.tris)} driehoeken${g.maat ? ', ' + esc(g.maat) : ''}</button>`).join('')}</div></article>`).join('\n');
  const css = `${SCHIL_CSS}
body{margin:0;background:var(--ds-c-papier);color:var(--ds-c-inkt);font:15px/1.5 Arial,sans-serif}
.vb-wrap{display:grid;grid-template-columns:minmax(320px,3fr) minmax(300px,2fr);gap:16px;max-width:1300px;margin:12px auto;padding:0 12px}
@media(max-width:800px){.vb-wrap{grid-template-columns:1fr}}
.vb-kijker{position:sticky;top:56px;align-self:start;background:var(--ds-c-wit);border:2px solid var(--ds-c-inkt);border-radius:var(--ds-r);padding:8px}
.vb-kijker canvas{width:100%;height:56vh;min-height:280px;display:block;border-radius:6px;background:#dfe7ea;touch-action:none}
.vb-bed{display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin-top:6px;font-size:14px}
#vb-titel{font-weight:700}
.vb-item{background:var(--ds-c-wit);border:1px solid var(--ds-c-inkt);border-radius:var(--ds-r);padding:8px 12px;margin:0 0 10px}
.vb-item.vb-actief{border:3px solid var(--ds-c-bord)}
.vb-item h3{margin:0;font-size:16px}.vb-m{margin:2px 0;color:var(--ds-c-inkt-zacht);font-size:13px}
.vb-gen{font:13px Arial,sans-serif;background:var(--ds-c-papier-2);border:1px solid var(--ds-c-inkt);border-radius:var(--ds-r);padding:4px 8px;margin:2px 4px 2px 0;cursor:pointer;min-height:30px}
.vb-gen[aria-pressed=true]{background:var(--ds-c-geel);font-weight:700}
#vb-3d-fout{background:var(--ds-c-rood-vlak);border:2px solid var(--ds-c-rood);border-radius:var(--ds-r);padding:8px;margin:8px 0;font-size:14px}`;
  const js = `
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
const D = JSON.parse(document.getElementById('vb-data').textContent);
const doek = document.getElementById('vb-doek');
const renderer = new THREE.WebGLRenderer({ canvas: doek, antialias: true });
renderer.setPixelRatio(Math.min(2, devicePixelRatio));
const scene = new THREE.Scene(); scene.background = new THREE.Color(0xdfe7ea);
scene.add(new THREE.HemisphereLight(0xffffff, 0x8a8f78, 1.1));
const zon = new THREE.DirectionalLight(0xfff2d8, 2.2); zon.position.set(0.6, 1, 0.8); scene.add(zon);
const cam = new THREE.PerspectiveCamera(40, 1, 0.05, 4000);
const bed = new OrbitControls(cam, doek); bed.enableDamping = true; bed.autoRotate = true; bed.autoRotateSpeed = 1.2;
const grond = new THREE.Mesh(new THREE.CircleGeometry(1, 48).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ color: 0x9bb089 })); scene.add(grond);
let mesh = null, draad = false;
const lin = new Float32Array(256); for (let i = 0; i < 256; i++) { const c = i / 255; lin[i] = c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); }
async function uitpak(m) {
  const bin = Uint8Array.from(atob(m.z), (c) => c.charCodeAt(0));
  const ds = new DecompressionStream('deflate-raw');
  const buf = await new Response(new Blob([bin]).stream().pipeThrough(ds)).arrayBuffer();
  const p = new Int16Array(buf.slice(0, m.lp)), c = new Uint8Array(buf.slice(m.lp, m.lp + m.lc));
  const i = m.li ? (m.w ? new Uint32Array(buf.slice(m.lp + m.lc)) : new Uint16Array(buf.slice(m.lp + m.lc))) : null;
  return { p, c, i };
}
async function toon(k, q) {
  const m = D[k].gens[q]; const { p, c, i } = await uitpak(m);
  const pos = new Float32Array(p.length), col = new Float32Array(p.length);
  for (let a = 0; a < p.length; a++) pos[a] = p[a] * m.s;
  if (m.t) { for (let t = 0; t < p.length / 9; t++) for (let v = 0; v < 3; v++) for (let ch = 0; ch < 3; ch++) col[t * 9 + v * 3 + ch] = lin[c[t * 3 + ch]]; }
  else for (let a = 0; a < c.length; a++) col[a] = lin[c[a]];
  let g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  if (i) g.setIndex(new THREE.BufferAttribute(i, 1));
  g.computeBoundingBox();
  if (mesh) { scene.remove(mesh); mesh.geometry.dispose(); }
  mesh = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true, side: THREE.DoubleSide, wireframe: draad }));
  const b = g.boundingBox, mid = b.getCenter(new THREE.Vector3()), size = b.getSize(new THREE.Vector3());
  mesh.position.set(-mid.x, -b.min.y, -mid.z); scene.add(mesh);
  const r = Math.max(size.x, size.y, size.z);
  grond.scale.setScalar(r * 1.1); grond.position.y = -0.01;
  cam.near = r / 200; cam.far = r * 60; cam.updateProjectionMatrix();
  bed.target.set(0, size.y / 2, 0); cam.position.set(r * 1.1, size.y * 0.8 + r * 0.25, r * 1.5); bed.update();
  document.getElementById('vb-titel').textContent = D[k].naam + ' - ' + m.naam + ': ' + m.tris.toLocaleString('nl-NL') + ' driehoeken, ' + size.x.toFixed(1) + ' x ' + size.y.toFixed(1) + ' x ' + size.z.toFixed(1) + ' m';
  document.querySelectorAll('.vb-item').forEach((e) => e.classList.toggle('vb-actief', +e.dataset.k === k));
  document.querySelectorAll('.vb-gen').forEach((e) => e.setAttribute('aria-pressed', (+e.dataset.k === k && +e.dataset.q === q) ? 'true' : 'false'));
}
document.querySelectorAll('.vb-gen').forEach((e) => { e.onclick = () => toon(+e.dataset.k, +e.dataset.q); });
document.getElementById('vb-draai').onclick = (ev) => { bed.autoRotate = !bed.autoRotate; ev.target.setAttribute('aria-pressed', String(bed.autoRotate)); };
document.getElementById('vb-draad').onclick = (ev) => { draad = !draad; if (mesh) mesh.material.wireframe = draad; ev.target.setAttribute('aria-pressed', String(draad)); };
function maat() { const w = doek.clientWidth, h = doek.clientHeight; renderer.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); }
addEventListener('resize', maat); maat();
(function lus() { requestAnimationFrame(lus); bed.update(); renderer.render(scene, cam); })();
await toon(0, 0);
document.getElementById('vb-3d-fout')?.remove();
`;
  return `<!DOCTYPE html>
<html lang="nl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(titel)}</title>
<style>${css}</style>
<script type="importmap">{"imports":{"three":"${THREE_URL}","three/addons/":"${ADDONS_URL}"}}</script>
</head><body>
${balk(titel)}
<div class="vb-uitleg"><h2>${esc(titel)}</h2><p>${intro}</p><p>Bron: ${esc(bronTekst)}. Sleep om te draaien, scroll om te zoomen. De driehoekenaantallen zijn die van het model zelf.</p></div>
<div id="vb-3d-fout">De 3D-weergave laadt three.js van het internet (cdn.jsdelivr.net). Zonder verbinding blijft hieronder alleen de lijst met feedbackknoppen over.</div>
<div class="vb-wrap"><div class="vb-kijker"><canvas id="vb-doek" aria-label="3D-model"></canvas><div class="vb-bed"><span id="vb-titel"></span><button type="button" class="vb-gen" id="vb-draai" aria-pressed="true">Draaien</button><button type="button" class="vb-gen" id="vb-draad" aria-pressed="false">Draadmodel</button></div></div>
<div class="vb-lijst">${kaarten}</div></div>
${extra}
<script type="application/json" id="vb-data">${JSON.stringify(data)}</script>
<script type="module">${js}</script>
<script>${feedbackScript({ pagina, item: '.vb-item', naam: 'h3' })}</script>
</body></html>
`;
}
export { EERLIJK };
