// Z-fighting op gebouwen (#917): de oorzaken die de audit op de echte tegels vond (scripts/zfight_audit.mjs --wereld), elk op een
// verzonnen pand zonder wereld nagebouwd. Zoekt vlakken van een andere kleur die in dezelfde diepte liggen (12 mm) en dezelfde kant op
// kijken: de roldeur van een hal over de loopdeur, de plint voor een deur, de latten op de luiken, de garagedeur over de ramen, de
// trappenhuiskolom tegen de kozijnen; daarnaast de onderkant van een erker tegen zijn dorpel en de randen van twee luifels.
//   node scripts/zfight_gevel_test.mjs
import './node3d.mjs';
import assert from 'node:assert/strict';
const THREE = await import('three');
const { buildBuildingMesh } = await import('../game/js/models3d_buildings.js');
const { buildCanopies } = await import('../game/js/canopies3d.js');

const TOL = 0.012;
function driehoeken(grp) {
  const out = [];
  grp.updateMatrixWorld(true);
  grp.traverse((o) => {
    if (!o.isMesh || o.isInstancedMesh) return;
    if (o.parent && o.parent.isLOD && o.parent.levels.findIndex((l) => l.object === o) > 0) return;
    const g = o.geometry, pos = g.attributes.position, col = g.attributes.color, idx = g.index;
    for (const gr of g.groups.length ? g.groups : [{ start: 0, count: idx ? idx.count : pos.count, materialIndex: 0 }]) {
      const m = Array.isArray(o.material) ? o.material[gr.materialIndex] : o.material;
      for (let k = gr.start; k + 2 < Math.min(gr.start + gr.count, idx ? idx.count : pos.count); k += 3) {
        const I = [0, 1, 2].map((j) => (idx ? idx.getX(k + j) : k + j));
        const v = I.map((i) => new THREE.Vector3().fromBufferAttribute(pos, i).applyMatrix4(o.matrixWorld));
        const n = v[1].clone().sub(v[0]).cross(v[2].clone().sub(v[0]));
        const L = n.length();
        if (L < 0.0008) continue;
        n.divideScalar(L);
        const look = m.id + (m.vertexColors && col ? ':' + [col.getX(I[0]), col.getY(I[0]), col.getZ(I[0])].map((x) => Math.round(x * 255 / 6)).join(',') : '');
        out.push({ v, n, d: n.dot(v[0]), look, poff: m.polygonOffset ? m.polygonOffsetUnits : 0, area: L / 2 });
      }
    }
  });
  return out;
}
function binnen(p, t) {
  const [a, b, c] = t.v, v0 = c.clone().sub(a), v1 = b.clone().sub(a), v2 = p.clone().sub(a);
  const d00 = v0.dot(v0), d01 = v0.dot(v1), d11 = v1.dot(v1), d20 = v2.dot(v0), d21 = v2.dot(v1), den = d00 * d11 - d01 * d01;
  if (Math.abs(den) < 1e-12) return false;
  const u = (d11 * d20 - d01 * d21) / den, w = (d00 * d21 - d01 * d20) / den;
  return u > 0.03 && w > 0.03 && u + w < 0.97;
}
const punten = (t) => { const m = t.v[0].clone().add(t.v[1]).add(t.v[2]).divideScalar(3); return [m, ...t.v.map((p) => p.clone().lerp(m, 0.3))]; };
// paren in dezelfde diepte; `beide` telt ook rug aan rug (dubbelzijdige materialen), `zelfdeLaag` slaat een polygonOffset-laag over
function paren(tris, { beide = false, keur = () => true } = {}) {
  const uit = [];
  for (let i = 0; i < tris.length; i++) for (let j = i + 1; j < tris.length; j++) {
    const s = tris[i], t = tris[j], dot = s.n.dot(t.n);
    if (s.look === t.look || s.poff !== t.poff || (beide ? Math.abs(dot) : dot) < 0.999 || Math.min(s.area, t.area) < 0.01) continue;
    if (Math.abs(s.n.dot(t.v[0]) - s.d) > TOL || !keur(s, t)) continue;
    if (punten(s).some((p) => binnen(p, t)) || punten(t).some((p) => binnen(p, s))) uit.push([s, t]);
  }
  return uit;
}
const pand = (x, y, w, d, extra) => ({ pts: [[x, y], [x + w, y], [x + w, y + d], [x, y + d]], bounds: [x, y, x + w, y + d], h: 1, type: 'house', ...extra });
let n = 0;
const geen = (naam, cases, opts) => {
  let fout = 0, eerste = '';
  for (const [k, b] of cases) {
    const p = paren(driehoeken(buildBuildingMesh(b)), opts);
    if (p.length && !eerste) eerste = `${k}: hoogte ${p[0][0].v[0].y.toFixed(2)}, n ${p[0][0].n.toArray().map((x) => x.toFixed(0))}`;
    fout += p.length;
  }
  assert.equal(fout, 0, `${naam}: ${fout} paren in hetzelfde vlak (${eerste})`);
  n++;
};
// alleen gevelvlakken (verticaal) onder de eerste verdieping: daar zitten deuren, plint en luiken
const gevel = (s) => Math.abs(s.n.y) < 0.1 && s.v.every((v) => v.y < 3.6);

// 1. hallen van een laag, breed en smal: loopdeur en roldeur
const hallen = [];
for (let i = 0; i < 40; i++) hallen.push([`hal-${i}`, pand(2000 + i * 40, 2000, 3.6 + (i % 8) * 1.7, 5 + (i % 5) * 2, { type: 'industrial', h: 1, year: 1960 + i })]);
geen('roldeur en loopdeur', hallen, { keur: gevel });
// 2. oude huizen en rijtjes: plint bij de deur, latten op de luiken, garagedeur, erker
const huizen = [];
for (let i = 0; i < 60; i++) huizen.push([`huis-${i}`, pand(2000 + i * 40, 2100, 8 + (i % 5), 9 + (i % 3) * 2, { type: ['house', 'detached', 'terrace'][i % 3], h: 2, year: [1900, 1925, 1975, 1995, 2012][i % 5] })]);
geen('plint, luiken en garagedeur', huizen, { keur: (s, t) => gevel(s) && s.area + t.area > 0.03 });
// 3. de erker: ook rug aan rug (de onderkant van de erker lag in het bovenvlak van de dorpel)
geen('erker', huizen, { beide: true, keur: (s) => Math.abs(s.n.y) > 0.9 && s.v[0].y > 0.4 && s.v[0].y < 1.0 && s.area > 0.02 });
// 4. wederopbouwflats: de trappenhuiskolom tegen de kozijnen
const flats = [];
for (let i = 0; i < 8; i++) flats.push([`flat-${i}`, pand(2000 + i * 80, 2300, 30 + i * 4, 11, { type: 'apartments', h: 5, year: 1948 + i * 2 })]);
geen('trappenhuiskolom', flats, { keur: (s, t) => Math.abs(s.n.y) < 0.1 && s.area + t.area > 0.2 });

// 5. twee luifels met een gedeelde rand: hun zijkanten liggen niet in hetzelfde vlak
const kap = (pts) => ({ pts, h: 1, type: 'roof' });
const kappen = buildCanopies({ canopies: [kap([[0, 0], [20, 0], [20, 8], [0, 8]]), kap([[0, 0], [12, 0], [12, 5], [0, 5]])], roadsNear: () => [], railNear: () => [], railGrid: new Map(), perrons: [] });
const platen = kappen.children.filter((m) => m.name === 'kap-plaat').map((m) => driehoeken(m));
assert.equal(platen.length, 2, 'twee luifelplaten');
const zij = paren([...platen[0].map((t) => ({ ...t, look: 'a' })), ...platen[1].map((t) => ({ ...t, look: 'b' }))], { keur: (s) => Math.abs(s.n.y) < 0.1 });
assert.equal(zij.length, 0, `luifels: ${zij.length} zijvlakken in hetzelfde vlak`);
n++;
console.log(`zfight_gevel_test: ${n} controles groen`);
