// Beeldgelijkheid zonder GPU (v077, #1460): een samengevoegde of geïnstancede laag moet dezelfde driehoeken op dezelfde plek met
// hetzelfde materiaal tekenen als de losse meshes die hij vervangt. flattenDraws() pakt een boom uit tot "tekenrecords": één per mesh
// (per materiaalgroep bij een materiaallijst) en één per instantie van een InstancedMesh, met de wereldpunten van de driehoeken, het
// aantal punten en indices, de wereldbox en een materiaalhandtekening (soort, kleur, emissie, doorzichtigheid, map, zijde, schaduw).
// compareDraws() koppelt de records van voor en na en zegt wat er afwijkt. Geen WebGL, geen tijd: deterministisch in Node.
//   import { flattenDraws, compareDraws, drawStats } from './perf/drawequal.mjs';
import * as THREE from 'three';

const _m = new THREE.Matrix4(), _i = new THREE.Matrix4(), _v = new THREE.Vector3();
const hex = (c) => (c && c.isColor ? c.getHexString() : '');
// De handtekening van een materiaal: wat het beeld bepaalt, zonder uuid (een gedeeld materiaal en een kopie met dezelfde waarden zijn gelijk).
export function materialSig(m) {
  const map = m.map ? (m.map.userData && m.map.userData.sigId) || (m.map.image && m.map.image.width ? `${m.map.image.width}x${m.map.image.height}` : 'map') : '';
  return [m.type, hex(m.color), hex(m.emissive), m.emissiveIntensity ?? '', m.opacity, m.transparent ? 't' : '', m.side, m.vertexColors ? 'vc' : '', m.depthWrite ? '' : 'nodw',
    m.fog === false ? 'nofog' : '', m.flatShading ? 'flat' : '', map, m.alphaTest || ''].join('|');
}
function visibleChain(o) {
  for (let a = o; a; a = a.parent) if (a.visible === false) return false;
  return true;
}
// De wereldpunten van één tekenbeurt (start/count in de index of de punten), met matrix `mw`.
function worldPoints(geo, start, count, mw) {
  const p = geo.attributes.position, idx = geo.index, out = new Float64Array(count * 3);
  for (let k = 0; k < count; k++) {
    const i = idx ? idx.getX(start + k) : start + k;
    _v.fromBufferAttribute(p, i).applyMatrix4(mw);
    out[k * 3] = _v.x; out[k * 3 + 1] = _v.y; out[k * 3 + 2] = _v.z;
  }
  return out;
}
function record(o, geo, mat, start, count, mw, inst) {
  const pts = worldPoints(geo, start, count, mw);
  const box = [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity];
  let cx = 0, cy = 0, cz = 0;
  for (let k = 0; k < pts.length; k += 3) {
    for (let a = 0; a < 3; a++) { box[a] = Math.min(box[a], pts[k + a]); box[3 + a] = Math.max(box[3 + a], pts[k + a]); }
    cx += pts[k]; cy += pts[k + 1]; cz += pts[k + 2];
  }
  const n = Math.max(1, count);
  return { sig: materialSig(mat), count, verts: geo.attributes.position.count, pts, box, c: [cx / n, cy / n, cz / n],
    cast: !!o.castShadow, receive: !!o.receiveShadow, inst, name: o.name || '' };
}
// Pakt een boom uit tot tekenrecords. Alleen zichtbare meshes op laag 0 tellen (zoals de camera van het spel); sprites tellen apart
// (sprites: wereldpositie en schaal). Geeft { records, sprites, draws, nodes, meshes }: draws is het aantal tekenaanroepen van de hoofdpas.
export function flattenDraws(root) {
  root.updateMatrixWorld(true);
  const records = [], sprites = [];
  let draws = 0, nodes = 0, meshes = 0;
  root.traverse((o) => {
    nodes++;
    if (o.isSprite) { if (visibleChain(o)) { const p = new THREE.Vector3().setFromMatrixPosition(o.matrixWorld); const s = new THREE.Vector3().setFromMatrixScale(o.matrixWorld); sprites.push({ sig: materialSig(o.material), p: [p.x, p.y, p.z], s: [s.x, s.y] }); draws++; } return; }
    if (!o.isMesh) return;
    meshes++;
    if (!visibleChain(o) || !o.layers.test(new THREE.Layers())) return;
    const geo = o.geometry, mats = Array.isArray(o.material) ? o.material : [o.material];
    const groups = Array.isArray(o.material) && geo.groups.length ? geo.groups : [{ start: 0, count: geo.index ? geo.index.count : geo.attributes.position.count, materialIndex: 0 }];
    const total = geo.index ? geo.index.count : geo.attributes.position.count;
    const n = o.isInstancedMesh ? o.count : 1;
    for (const g of groups) {
      const mat = mats[g.materialIndex];
      if (!mat || !mat.visible) continue;
      draws++;
      const count = Math.min(g.count, total - g.start);
      for (let i = 0; i < n; i++) {
        if (o.isInstancedMesh) { o.getMatrixAt(i, _i); _m.multiplyMatrices(o.matrixWorld, _i); } else _m.copy(o.matrixWorld);
        records.push(record(o, geo, mat, g.start, count, _m, o.isInstancedMesh ? i : -1));
      }
    }
  });
  return { records, sprites, draws, nodes, meshes };
}
// Koppelt de records van a (voor) en b (na): zelfde materiaalhandtekening, zelfde aantal punten, middelpunt binnen tol; daarna punt voor
// punt binnen tol (de volgorde van de punten blijft bij een verplaatste of geïnstancede geometrie gelijk). Geeft een lijst afwijkingen.
export function compareDraws(a, b, tol = 1e-4) {
  const bad = [], used = new Uint8Array(b.records.length);
  const bySig = new Map();
  b.records.forEach((r, j) => { const k = r.sig + '#' + r.count; (bySig.get(k) || bySig.set(k, []).get(k)).push(j); });
  for (const r of a.records) {
    const cand = bySig.get(r.sig + '#' + r.count) || [];
    let best = -1, bd = Infinity;
    for (const j of cand) {
      if (used[j]) continue;
      const q = b.records[j], d = Math.hypot(q.c[0] - r.c[0], q.c[1] - r.c[1], q.c[2] - r.c[2]);
      if (d < bd) { bd = d; best = j; }
    }
    if (best < 0 || bd > tol * 10) { if (bad.length < 20) bad.push(`geen tegenhanger voor ${r.name || '?'} ${r.sig} (${r.count} punten) bij ${r.c.map((x) => x.toFixed(2)).join(',')}`); else bad.length === 20 && bad.push('...'); continue; }
    used[best] = 1;
    const q = b.records[best];
    let md = 0;
    for (let k = 0; k < r.pts.length; k++) md = Math.max(md, Math.abs(r.pts[k] - q.pts[k]));
    if (md > tol && bad.length < 20) bad.push(`punten wijken af (${md.toExponential(2)} m) bij ${r.c.map((x) => x.toFixed(2)).join(',')} ${r.sig}`);
    if ((r.cast !== q.cast || r.receive !== q.receive) && bad.length < 20) bad.push(`schaduwvlaggen wijken af bij ${r.c.map((x) => x.toFixed(2)).join(',')} ${r.sig}: ${r.cast}/${r.receive} -> ${q.cast}/${q.receive}`);
  }
  const extra = used.reduce((s, u) => s + (u ? 0 : 1), 0);
  if (extra) bad.push(`${extra} records na zonder tegenhanger voor`);
  return bad;
}
// Kort overzicht voor een rapport of een grens: knopen, meshes, tekenaanroepen, records (driehoeksets) en punten.
export function drawStats(f) {
  return { nodes: f.nodes, meshes: f.meshes, draws: f.draws, records: f.records.length, sprites: f.sprites.length, points: f.records.reduce((s, r) => s + r.count, 0) };
}
// Een hash van de instantie-transformaties (afgerond op 0,1 mm): verandert als een instantie verschuift, draait of verdwijnt.
export function instanceHash(mesh) {
  let h = 2166136261 >>> 0;
  const a = mesh.instanceMatrix.array;
  for (let k = 0; k < mesh.count * 16; k++) { h ^= Math.round(a[k] * 1e4) & 0xffffffff; h = Math.imul(h, 16777619) >>> 0; }
  return h.toString(16);
}
