// Z-fighting in de landmarkkits (#917): bouwt elke kit uit game/landmarkkits.json (volle detail) en zoekt vlakken die in dezelfde
// diepte liggen (6 mm), dezelfde kant op kijken, een andere kleur hebben en van buiten te zien zijn. Vlakken binnen een volume of in een
// kier smaller dan 12 cm tellen niet mee.
//   node scripts/zfight_kits_test.mjs [kit]     (kit: church, church-rects, borg, farm, tower, industry ...)
import './node3d.mjs';
import fs from 'node:fs';
const THREE = await import('three');
const { GeoBuilder } = await import('../game/js/pixelart3d.js');
const LK = await import('../game/js/landmarkkit.js');
const PK = await import('../game/js/provincekits.js');
Error.stackTraceLimit = 14;
const siteNames = [], ids = new Map();
function site() {
  const fr = [];
  for (const l of new Error().stack.split('\n').slice(2)) {
    const m = l.match(/\/(\w+)\.js:(\d+):\d+\)?$/);
    if (!m || m[1] === 'pixelart3d') continue;
    fr.push(m[1] + ':' + m[2]); if (fr.length === 2) break;
  }
  const k = fr.join('<'); let i = ids.get(k); if (i === undefined) { ids.set(k, i = siteNames.length); siteNames.push(k); } return i;
}
const push0 = GeoBuilder.prototype._push, build0 = GeoBuilder.prototype.build;
GeoBuilder.prototype._push = function (g, ...r) { push0.call(this, g, ...r); (this.groups[g].site || (this.groups[g].site = [])).push(site()); };
GeoBuilder.prototype.build = function () { const geo = build0.call(this); geo.userData.sites = this.groups.flatMap((g) => g.site || []); return geo; };
const items = JSON.parse(fs.readFileSync(new URL('../game/landmarkkits.json', import.meta.url))).items;
const all = items.concat(PK.provExtraItems(items, []));
const only = process.argv[2] || '';
function tris(geo) {
  const pos = geo.attributes.position, col = geo.attributes.color, idx = geo.index, S = geo.userData.sites, out = [];
  const n0 = idx ? idx.count : pos.count;
  for (const gr of geo.groups.length ? geo.groups : [{ start: 0, count: n0, materialIndex: 0 }]) for (let k = gr.start; k + 2 < gr.start + gr.count; k += 3) {
    const I = [0, 1, 2].map((j) => idx ? idx.getX(k + j) : k + j);
    const v = I.map((i) => new THREE.Vector3().fromBufferAttribute(pos, i));
    const n = v[1].clone().sub(v[0]).cross(v[2].clone().sub(v[0])); const L = n.length(); if (L < 0.002) continue; n.divideScalar(L);
    const look = gr.materialIndex + ':' + (col ? [col.getX(I[0]), col.getY(I[0]), col.getZ(I[0])].map((x) => Math.round(x * 255 / 6)).join(',') : '');
    out.push({ v, n, d: n.dot(v[0]), look, area: L / 2, site: S && S.length * 3 === n0 ? siteNames[S[I[0] / 3 | 0]] : '?' });
  }
  return out;
}
const inside = (p, t) => { const [a, b, c] = t.v, v0 = c.clone().sub(a), v1 = b.clone().sub(a), v2 = p.clone().sub(a); const d00 = v0.dot(v0), d01 = v0.dot(v1), d11 = v1.dot(v1), d20 = v2.dot(v0), d21 = v2.dot(v1), den = d00 * d11 - d01 * d01; if (Math.abs(den) < 1e-12) return false; const u = (d11 * d20 - d01 * d21) / den, w = (d00 * d21 - d01 * d20) / den; return u > 0.03 && w > 0.03 && u + w < 0.97; };
const pts = (t) => { const [a, b, c] = t.v, m = a.clone().add(b).add(c).divideScalar(3); return [m, ...t.v.map((p) => p.clone().lerp(m, 0.5))]; };
const ray = new THREE.Ray(), hit = new THREE.Vector3();
// verborgen: een straal vanaf het punt langs de normaal raakt eerst de achterkant van een vlak (het punt zit in een volume)
function hidden(p, n, T) {
  ray.origin.copy(p).addScaledVector(n, 0.012);
  const dir = n.clone().add(new THREE.Vector3(0.0137, 0.0071, 0.0093)).normalize(); ray.direction.copy(dir);
  let som = 0;
  for (const t of T) if (ray.intersectTriangle(t.v[0], t.v[1], t.v[2], false, hit)) som += t.n.dot(dir) > 0 ? 1 : -1;
  return som > 0;
}
function dicht(p, n, T) { ray.origin.copy(p).addScaledVector(n, 0.008); ray.direction.copy(n); for (const t of T) if (ray.intersectTriangle(t.v[0], t.v[1], t.v[2], false, hit) && hit.distanceTo(ray.origin) < 0.12) return true; return false; }
const per = new Map(), perKit = new Map();
for (const item of all) {
  const p = LK.landmarkParams(item); if (!p) continue;
  const kit = p.kit + (p.rects ? '-rects' : '');
  if (only && !kit.startsWith(only)) continue;
  const T = tris(LK.landmarkGeometry(p, 0).geometry);
  const E = new Map();
  for (const t of T) { const k = [t.n.x, t.n.y, t.n.z].map((x) => Math.round(x * 20)).join(); (E.get(k) || E.set(k, []).get(k)).push(t); }
  for (const l of E.values()) {
    l.sort((a, b) => a.d - b.d);
    for (let i = 0; i < l.length; i++) for (let j = i + 1; j < l.length && l[j].d - l[i].d <= 0.006; j++) {
      const s = l[i], t = l[j];
      if (s.look === t.look || s.n.dot(t.n) < 0.99 || Math.min(s.area, t.area) < 0.01) continue;
      if (s.n.y < -0.7 && Math.max(...s.v.map((v) => v.y)) < 0.4) continue;
      const pt = pts(s).find((q) => inside(q, t)) || pts(t).find((q) => inside(q, s));
      if (!pt || hidden(pt, s.n, T) || dicht(pt, s.n, T)) continue;
      const k = kit + '  ' + [s.site, t.site].sort().join(' x ');
      const e = per.get(k) || { n: 0, m2: 0, items: new Set(), ex: '' };
      e.n++; e.m2 += Math.min(s.area, t.area); e.items.add(item.n || item.k);
      if (!e.ex) e.ex = `${item.n || item.k} @${Math.round(item.x)},${Math.round(item.y)} p=${pt.toArray().map((x) => x.toFixed(2))} n=${s.n.toArray().map((x) => x.toFixed(1))}`;
      per.set(k, e);
      perKit.set(kit, (perKit.get(kit) || 0) + 1);
    }
  }
}
const total = [...per.values()].reduce((a, e) => a + e.n, 0), m2 = [...per.values()].reduce((a, e) => a + e.m2, 0);
console.log('paren per kit', Object.fromEntries(perKit));
for (const [k, e] of [...per].sort((a, b) => b[1].m2 - a[1].m2).slice(0, 10)) console.log(`${e.m2.toFixed(1)} m2 ${e.n}p ${e.items.size}x ${k}\n     ${e.ex}`);
// de grens mag alleen omlaag: de rest zijn kanten van een paar cm2 (deuren en raamstijlen tegen een latei)
const MAX_PAIRS = 100, MAX_M2 = 3;
const ok = only !== '' || (total <= MAX_PAIRS && m2 <= MAX_M2);
console.log(`zfight_kits: ${total} zichtbare coplanaire paren, ${m2.toFixed(1)} m2 (max ${MAX_PAIRS} paren, ${MAX_M2} m2) ${ok ? 'ok' : 'FAIL'}`);
process.exit(ok ? 0 : 1);
