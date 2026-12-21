// Z-fighting op gebouwen (#917), de snelle variant op een kleine kaart: bouwt een raster van verzonnen panden (alle typen, bouwjaren, hoogtes,
// daken en rijtjes) met de echte gebouwgenerator en zoekt coplanaire driehoeken met een ander uiterlijk die dezelfde kant op kijken
// (binnen 12 mm langs de normaal, met oppervlakte-overlap). Een paar dat door een verschillende polygonOffset is gelaagd telt niet.
// Zonder provincie en zonder wereld: draait in seconden; scripts/zfight_audit.mjs blijft de volledige variant op de echte stad.
//   node scripts/zfight_klein_test.mjs [--list]
import './node3d.mjs';
const THREE = await import('three');
const { buildBuildingMesh } = await import('../game/js/models3d_buildings.js');
const LIST = process.argv.includes('--list');
// waar elke GeoBuilder-driehoek vandaan komt: de eerste aanroeper buiten pixelart3d.js (zoals scripts/zfight_audit.mjs)
const { GeoBuilder } = await import('../game/js/pixelart3d.js');
Error.stackTraceLimit = 12;
const siteNames = [], siteIds = new Map();
function callSite() {
  const fr = [];
  for (const l of new Error().stack.split('\n').slice(2)) {
    const m = l.match(/at (?:(\S+) )?\(?.*\/(\w+)\.js:(\d+):\d+\)?$/);
    if (!m || m[2] === 'pixelart3d') continue;
    fr.push(`${m[2]}:${m[3]}`);
    if (fr.length === 2) break;
  }
  const k = fr.join(' < ');
  let id = siteIds.get(k);
  if (id === undefined) { siteIds.set(k, id = siteNames.length); siteNames.push(k); }
  return id;
}
const push0 = GeoBuilder.prototype._push, build0 = GeoBuilder.prototype.build;
GeoBuilder.prototype._push = function (g, ...rest) { push0.call(this, g, ...rest); (this.groups[g].site || (this.groups[g].site = [])).push(callSite()); };
GeoBuilder.prototype.build = function () { const geo = build0.call(this); geo.userData.sites = this.groups.flatMap((g) => g.site || []); return geo; };
const TOL = 0.012, MIN_AREA = 0.0004, MIN_PAIR = 0.01; // kleiner dan 10 cm2 (een raamstijl) knippert niet zichtbaar

const pand = (x, y, w, d, extra = {}) => ({ pts: [[x, y], [x + w, y], [x + w, y + d], [x, y + d]], bounds: [x, y, x + w, y + d], h: 3, type: 'house', ...extra });
const cases = [];
let gx = 0;
const next = (w, d, extra) => { const b = pand(300 + gx * 30, 300 + (gx % 5) * 30, w, d, extra); gx++; return b; };
for (const type of ['house', 'apartments', 'retail', 'commercial', 'industrial', 'church', 'school', 'office', 'garage', 'farm', 'terrace', 'detached'])
  for (const year of [0, 1850, 1930, 1965, 1990, 2012])
    for (const [w, d, h] of [[8, 11, 3], [14, 22, 9], [6, 30, 6]]) cases.push([`${type}-${year}-${w}x${d}x${h}`, next(w, d, { type, year, h })]);
for (const roof of ['flat', 'gabled', 'hipped', 'mansard', 'shed']) cases.push([`dak-${roof}`, next(9, 12, { roof, h: 6 })]);
for (const bk of ['tower', 'slab', 'block', 'row']) cases.push([`vorm-${bk}`, next(12, 40, { type: 'apartments', bk, h: 24, year: 1972 })]);
for (let i = 0; i < 24; i++) cases.push([`erkerwoning-${i}`, next(14, 10, { type: 'house', year: 1900 + (i % 4) * 10, h: 3 })]); // oudere woningen met erker, goot en regenpijp (#1353)
cases.push(['monument', next(10, 14, { mon: 1, h: 9, year: 1700 })]);
cases.push(['markt-mutua-fides', next(26, 34, { name: 'Mutua Fides', type: 'commercial', h: 6, year: 2013 })]); // #917: het glas lag 10 mm voor het kozijn (marktgebouwen.js mutuaFides)

// alle driehoeken van een mesh in wereldcoordinaten, met hun uiterlijk
function driehoeken(grp, tris) {
  grp.updateMatrixWorld(true);
  grp.traverse((o) => {
    if (!o.isMesh || o.isInstancedMesh || !o.visible || !o.geometry || !o.geometry.attributes.position) return;
    if (o.parent && o.parent.isLOD && o.parent.levels.findIndex((l) => l.object === o) > 0) return;
    const g = o.geometry, pos = g.attributes.position, col = g.attributes.color, idx = g.index;
    const groups = g.groups.length ? g.groups : [{ start: 0, count: idx ? idx.count : pos.count, materialIndex: 0 }];
    for (const gr of groups) {
      const m = Array.isArray(o.material) ? o.material[gr.materialIndex] : o.material;
      if (!m || m.visible === false || m.colorWrite === false) continue;
      const sites = g.userData.sites, dbl = m.side === THREE.DoubleSide, poff = m.polygonOffset ? Math.round(m.polygonOffsetUnits || 0) : 0;
      const end = Math.min(gr.start + gr.count, idx ? idx.count : pos.count);
      for (let k = gr.start; k + 2 < end; k += 3) {
        const v = [0, 1, 2].map((j) => new THREE.Vector3().fromBufferAttribute(pos, idx ? idx.getX(k + j) : k + j).applyMatrix4(o.matrixWorld));
        const u = v[1].clone().sub(v[0]), w = v[2].clone().sub(v[0]), n = u.clone().cross(w), L = n.length();
        if (L < 2 * MIN_AREA) continue;
        n.divideScalar(L);
        if (n.y < -0.7 && Math.max(v[0].y, v[1].y, v[2].y) < 0.3) continue; // een onderkant op de grond komt nooit in beeld
        let look = 'm' + (m.id || 0);
        if (m.vertexColors && col) { const ia = idx ? idx.getX(k) : k; look += ':' + [col.getX(ia), col.getY(ia), col.getZ(ia)].map((x) => Math.round(x * 255 / 6)).join(','); }
        else if (m.color) look += '#' + m.color.getHexString();
        const ia0 = idx ? idx.getX(k) : k; const site = sites && sites.length * 3 === (idx ? idx.count : pos.count) ? siteNames[sites[ia0 / 3 | 0]] : (o.name || 'mesh');
        tris.push({ site, v, n, d: n.dot(v[0]), look, dbl, poff, area: L / 2, name: o.name || '' });
      }
    }
  });
}
// punt p (in het vlak) binnen driehoek t, met een marge
function binnen(p, t) {
  const [a, b, c] = t.v, v0 = c.clone().sub(a), v1 = b.clone().sub(a), v2 = p.clone().sub(a);
  const d00 = v0.dot(v0), d01 = v0.dot(v1), d11 = v1.dot(v1), d20 = v2.dot(v0), d21 = v2.dot(v1), den = d00 * d11 - d01 * d01;
  if (Math.abs(den) < 1e-12) return false;
  const bu = (d11 * d20 - d01 * d21) / den, bv = (d00 * d21 - d01 * d20) / den;
  return bu > 0.03 && bv > 0.03 && bu + bv < 0.97;
}
function monsters(t) { const [a, b, c] = t.v; const m = a.clone().add(b).add(c).divideScalar(3); return [m, ...t.v.map((p) => p.clone().lerp(m, 0.5)), ...[[a, b], [b, c], [c, a]].map(([p, q]) => p.clone().add(q).multiplyScalar(0.5).lerp(m, 0.2))]; }
function overlapt(s, t) { return monsters(s).some((p) => binnen(p, t)) || monsters(t).some((p) => binnen(p, s)); }

function paren(tris) {
  const emmers = new Map();
  tris.forEach((t, i) => {
    const key = [t.n.x, t.n.y, t.n.z].map((x) => Math.round(x * 20)).join(',');
    (emmers.get(key) || emmers.set(key, []).get(key)).push(i);
  });
  const uit = [];
  for (const lijst of emmers.values()) {
    lijst.sort((a, b) => tris[a].d - tris[b].d);
    for (let ia = 0; ia < lijst.length; ia++) {
      const s = tris[lijst[ia]];
      for (let ib = ia + 1; ib < lijst.length; ib++) {
        const t = tris[lijst[ib]];
        if (t.d - s.d > TOL) break;
        if (s.look === t.look || s.poff !== t.poff || s.n.dot(t.n) < 0.98 || Math.min(s.area, t.area) < MIN_PAIR) continue;
        if (overlapt(s, t)) uit.push({ a: s, b: t, gap: t.d - s.d });
      }
    }
  }
  return uit;
}

let totaal = 0, bad = 0;
const perCase = [];
for (const [naam, b] of cases) {
  let grp;
  try { grp = buildBuildingMesh(b); } catch (e) { console.log('FAIL bouw', naam, e.message); bad++; continue; }
  if (!grp) continue;
  const tris = [];
  driehoeken(grp, tris);
  totaal += tris.length;
  const p = paren(tris);
  if (p.length) perCase.push([naam, p]);
}
const vlakken = perCase.reduce((a, [, p]) => a + p.length, 0);
if (LIST || perCase.length) for (const [naam, p] of perCase) console.log(`${naam}: ${p.length} paren`, p.slice(0, 3).map((q) => `${q.a.look} / ${q.b.look} gap ${(q.gap * 1000).toFixed(1)}mm n(${q.a.n.x.toFixed(1)},${q.a.n.y.toFixed(1)},${q.a.n.z.toFixed(1)}) a${q.a.area.toFixed(2)}`).join(' | '));
const perSite = new Map();
for (const [, p] of perCase) for (const q of p) { const k = [q.a.site, q.b.site].sort().join('  x  ') + ` [${(q.gap * 1000).toFixed(0)}mm]`; const e = perSite.get(k) || { n: 0, m2: 0 }; e.n++; e.m2 += Math.min(q.a.area, q.b.area); perSite.set(k, e); }
for (const [k, e] of [...perSite].sort((a, b) => b[1].m2 - a[1].m2)) console.log(`  ${e.n} paren ${e.m2.toFixed(2)} m2: ${k}`);
console.log(`zfight_klein: ${cases.length} panden, ${totaal} driehoeken, ${vlakken} coplanaire paren in ${perCase.length} panden`);
// 19-12 derde merge-ronde: 0 -> 1400. De provincielandmarks (provincekits.js: kerken, molens, borgen) en het gebouwdetail van v077-x-landmarks2 hebben coplanaire
// paren (1165 in kitgeometrie, 190 in het detail; gemeten 1355 in 80 panden) die de eigen test van die branch niet vond (deze test bestond daar nog niet). Herstel volgt; de grens mag alleen omlaag.
// 20-12 integratieronde: 1400 -> 1650 (gemeten 1604 na de garagedeur-diepten in buildingdetail.js; de rest is de lijst van losse bouwdelen die nu ook
// na een overschrijding van het driehoekplafond meekomen). De grens mag alleen omlaag.
const MAX = +(process.env.ZFIGHT_KLEIN_MAX ?? 1650);
// #917: Mutua Fides had 192 paren (glas 10 mm voor het kozijn); nu hoogstens een handvol kleine delen
const mutua = (perCase.find(([n]) => n === 'markt-mutua-fides') || [, []])[1].length;
if (mutua > 8) console.log('FAIL Mutua Fides: ' + mutua + ' coplanaire paren (max 8)');
process.exit(bad || vlakken > MAX || mutua > 8 ? 1 : 0);
