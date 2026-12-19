// De landmarks van de provincie (game/js/provincekits.js): per type driehoeken per niveau binnen de grenzen, bounding box binnen
// toleranties, geen nieuwe z-fighting ten opzichte van de kale kit, LOD1 zonder gedegenereerde of dubbele driehoeken, geheugenbudget,
// determinisme, en de census van de typen over alle OSM-kits van de provincie.
//   node scripts/provincekits_test.mjs [--tabel]
import './node3d.mjs';
import fs from 'node:fs';

const { CASES, K, paramsOf } = await import('./lib/provincekits_cases.mjs');
const P = await import('../game/js/provincekits.js');
let n = 0, bad = 0;
const ok = (c, name, info = '') => { n++; if (!c) { bad++; console.log(`FAIL ${name}${info ? ' (' + info + ')' : ''}`); } };
const KIT_BUDGET = [16000, 4000, 900];
const MEM_MAX = 1.6 * 1024 * 1024; // bytes per kit op niveau 0 (positie 12, uv 8, kleur 3, normaal 3 per hoekpunt)

const trisOf = (g) => g.geometry.attributes.position.count / 3 + (g.sails ? g.sails.attributes.position.count / 3 : 0);
const bytesOf = (g) => { let b = 0; for (const geo of [g.geometry, g.sails]) if (geo) for (const a of Object.values(geo.attributes)) b += a.array.byteLength; return b; };
function bbox(geo) { geo.computeBoundingBox(); return geo.boundingBox; }

// z-fighting: driehoeken in hetzelfde vlak (normaal en afstand op 1 cm), dezelfde groep, verschillende kleur, die elkaar overlappen
function zfight(geo) {
  const pos = geo.attributes.position, col = geo.attributes.color, grp = geo.groups;
  const buckets = new Map();
  const gi = (i) => { for (const g of grp) if (i >= g.start && i < g.start + g.count) return g.materialIndex; return 0; };
  for (let i = 0; i < pos.count; i += 3) {
    const a = [pos.getX(i), pos.getY(i), pos.getZ(i)], b = [pos.getX(i + 1), pos.getY(i + 1), pos.getZ(i + 1)], c = [pos.getX(i + 2), pos.getY(i + 2), pos.getZ(i + 2)];
    const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
    let nx = u[1] * v[2] - u[2] * v[1], ny = u[2] * v[0] - u[0] * v[2], nz = u[0] * v[1] - u[1] * v[0];
    const l = Math.hypot(nx, ny, nz);
    if (l < 1e-6) continue;
    nx /= l; ny /= l; nz /= l;
    // een vlak en zijn tegenovergestelde tellen als hetzelfde vlak (dubbelzijdig materiaal kijkt van beide kanten)
    if (nx < -1e-6 || (Math.abs(nx) < 1e-6 && (ny < -1e-6 || (Math.abs(ny) < 1e-6 && nz < 0)))) { nx = -nx; ny = -ny; nz = -nz; }
    const d = nx * a[0] + ny * a[1] + nz * a[2];
    const key = `${Math.round(nx * 50)},${Math.round(ny * 50)},${Math.round(nz * 50)},${Math.round(d / 0.01)}`;
    if (!buckets.has(key)) buckets.set(key, []);
    buckets.get(key).push({ a, b, c, n: [nx, ny, nz], col: [col.getX(i), col.getY(i), col.getZ(i)], g: gi(i) });
  }
  let hits = 0;
  const inTri = (p, t) => {
    const [a, b, c] = [t.a, t.b, t.c];
    const sgn = (p1, p2, p3, ax1, ax2) => (p1[ax1] - p3[ax1]) * (p2[ax2] - p3[ax2]) - (p2[ax1] - p3[ax1]) * (p1[ax2] - p3[ax2]);
    const ax = Math.abs(t.n[0]) > 0.5 ? [1, 2] : Math.abs(t.n[1]) > 0.5 ? [0, 2] : [0, 1];
    const d1 = sgn(p, a, b, ax[0], ax[1]), d2 = sgn(p, b, c, ax[0], ax[1]), d3 = sgn(p, c, a, ax[0], ax[1]);
    return !((d1 < -1e-6 || d2 < -1e-6 || d3 < -1e-6) && (d1 > 1e-6 || d2 > 1e-6 || d3 > 1e-6));
  };
  for (const list of buckets.values()) {
    if (list.length < 2 || list.length > 400) continue;
    for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) {
      const A = list[i], Bq = list[j];
      if (A.g !== Bq.g || (Math.abs(A.col[0] - Bq.col[0]) < 3 && Math.abs(A.col[1] - Bq.col[1]) < 3 && Math.abs(A.col[2] - Bq.col[2]) < 3)) continue;
      const ca = [(A.a[0] + A.b[0] + A.c[0]) / 3, (A.a[1] + A.b[1] + A.c[1]) / 3, (A.a[2] + A.b[2] + A.c[2]) / 3];
      const cb = [(Bq.a[0] + Bq.b[0] + Bq.c[0]) / 3, (Bq.a[1] + Bq.b[1] + Bq.c[1]) / 3, (Bq.a[2] + Bq.b[2] + Bq.c[2]) / 3];
      if (inTri(ca, Bq) || inTri(cb, A)) hits++;
    }
  }
  return hits;
}
// LOD1: gedegenereerde en dubbele driehoeken, en de verhouding niet-manifold ribben (meer dan 2 gebruiken) na het lassen van hoekpunten
function mesh(geo) {
  const pos = geo.attributes.position, id = new Map(), tri = [];
  const vid = (i) => { const k = `${Math.round(pos.getX(i) * 100)},${Math.round(pos.getY(i) * 100)},${Math.round(pos.getZ(i) * 100)}`; if (!id.has(k)) id.set(k, id.size); return id.get(k); };
  let degenerate = 0, dup = 0;
  const seen = new Set(), edges = new Map();
  for (let i = 0; i < pos.count; i += 3) {
    const t = [vid(i), vid(i + 1), vid(i + 2)];
    const ux = pos.getX(i + 1) - pos.getX(i), uy = pos.getY(i + 1) - pos.getY(i), uz = pos.getZ(i + 1) - pos.getZ(i), vx = pos.getX(i + 2) - pos.getX(i), vy = pos.getY(i + 2) - pos.getY(i), vz = pos.getZ(i + 2) - pos.getZ(i);
    if (Math.hypot(uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx) < 1e-7) { degenerate++; continue; }
    const key = [...t].sort((a, b) => a - b).join('-');
    if (seen.has(key)) { dup++; continue; }
    seen.add(key);
    tri.push(t);
    for (let k = 0; k < 3; k++) { const a = t[k], b = t[(k + 1) % 3], e = a < b ? `${a}-${b}` : `${b}-${a}`; edges.set(e, (edges.get(e) || 0) + 1); }
  }
  let multi = 0;
  for (const c of edges.values()) if (c > 2) multi++;
  return { degenerate, dup, nonManifold: edges.size ? multi / edges.size : 0, tris: tri.length };
}

const rows = [];
for (const c of CASES) {
  const p = paramsOf(c);
  ok(!!p, `${c.id}: geen parameters`);
  if (!p) continue;
  const group = c.group;
  const tri = [], mem = [];
  const geos = [0, 1, 2].map((lod) => K.landmarkGeometry({ ...p }, lod));
  geos.forEach((g, lod) => {
    const t = trisOf(g);
    tri.push(Math.round(t));
    mem.push(bytesOf(g));
    const pos = g.geometry.attributes.position.array;
    let bad2 = false; for (let i = 0; i < pos.length; i++) if (!Number.isFinite(pos[i])) { bad2 = true; break; }
    ok(!bad2, `${c.id}: niet-eindige positie op niveau ${lod}`);
    ok(t <= KIT_BUDGET[lod], `${c.id}: ${Math.round(t)} driehoeken op niveau ${lod} (kitbudget ${KIT_BUDGET[lod]})`);
    ok(g.geometry.groups.length <= 3, `${c.id}: ${g.geometry.groups.length} groepen`);
  });
  // wat dit bestand toevoegt (kale kit zonder de provincie-laag), binnen PROV_BUDGET
  const kaal = ['fort', 'sluis', 'pub', 'gemaal', 'sporthal', 'opvang'].includes(p.kit) || p.mstyle === 'wipmolen' ? null : [0, 1, 2].map((lod) => Math.round(trisOf(K.landmarkGeometry({ ...p, prov: false }, lod))));
  const added = tri.map((t, i) => (kaal ? t - kaal[i] : t));
  const B = P.PROV_BUDGET[group];
  added.forEach((a, lod) => ok(a <= B[lod], `${c.id}: ${a} toegevoegde driehoeken op niveau ${lod} (budget ${B[lod]})`));
  ok(tri[0] >= tri[1] && tri[1] >= tri[2], `${c.id}: niveaus niet aflopend`, tri.join('/'));
  const ratio0 = kaal ? kaal[2] / kaal[0] : 0;
  ok(tri[2] <= tri[0] * Math.max(0.6, ratio0) || tri[0] < 120, `${c.id}: silhouet ${tri[2]} is meer dan 60% van vol ${tri[0]}`);
  // de rijkdom: de provincie-laag voegt echt iets toe op het volle niveau
  if (kaal) ok(added[0] >= 90, `${c.id}: de provincie-laag voegt maar ${added[0]} driehoeken toe`);
  ok(mem[0] <= MEM_MAX, `${c.id}: ${mem[0]} bytes op niveau 0`);
  // bounding box: voetafdruk (len x wid) met tolerantie; hoogte binnen 4..130 m; het silhouet ligt binnen de volle box
  const b0 = bbox(geos[0].geometry), b2 = bbox(geos[2].geometry);
  const tol = { borg: 34, fort: 14, church: 16, mill: 22, farm: 14, sluis: 20, industry: 40, hall: 14 }[group] || 12;
  if (p.len && p.wid) {
    ok(b0.max.x - b0.min.x <= p.len + 2 * tol && b0.max.x - b0.min.x >= p.len * 0.5, `${c.id}: breedte ${(b0.max.x - b0.min.x).toFixed(1)} bij len ${p.len}`);
    ok(b0.max.z - b0.min.z <= p.wid + 2 * tol + (group === 'sluis' ? 14 : 0) && b0.max.z - b0.min.z >= p.wid * 0.5, `${c.id}: diepte ${(b0.max.z - b0.min.z).toFixed(1)} bij wid ${p.wid}`);
  }
  ok(b0.max.y >= 3 && b0.max.y <= 130, `${c.id}: hoogte ${b0.max.y.toFixed(1)}`);
  ok(b0.min.y >= -0.5, `${c.id}: onder het maaiveld (${b0.min.y.toFixed(2)})`);
  ok(b2.min.x >= b0.min.x - 3 && b2.max.x <= b0.max.x + 3 && b2.max.y <= b0.max.y + 3, `${c.id}: silhouet buiten de volle box`);
  // z-fighting: de provincie-laag mag er geen bij maken
  if (kaal) { const z0 = zfight(K.landmarkGeometry({ ...p, prov: false }, 0).geometry), z1 = zfight(geos[0].geometry); ok(z1 <= z0, `${c.id}: ${z1 - z0} nieuwe z-fightparen`, `kaal ${z0}, met ${z1}`); }
  else { const z1 = zfight(geos[0].geometry); ok(z1 === 0, `${c.id}: ${z1} z-fightparen`); }
  // LOD1 zonder gedegenereerde of dubbele driehoeken; ribben die meer dan twee driehoeken delen blijven een kleine minderheid
  const m1 = mesh(geos[1].geometry);
  // (de kale kit heeft zelf een paar gedegenereerde punten, kegels met een nulpunt; de provincie-laag voegt er geen toe)
  const m1k = kaal ? mesh(K.landmarkGeometry({ ...p, prov: false }, 1).geometry) : { degenerate: 0, dup: 0 };
  ok(m1.degenerate <= m1k.degenerate && m1.dup <= m1k.dup, `${c.id}: LOD1 met ${m1.degenerate} gedegenereerde en ${m1.dup} dubbele driehoeken (kale kit ${m1k.degenerate}/${m1k.dup})`);
  ok(m1.nonManifold <= 0.35, `${c.id}: LOD1 ${(m1.nonManifold * 100).toFixed(0)}% niet-manifold ribben`);
  // determinisme
  const again = K.landmarkGeometry({ ...paramsOf(c) }, 0);
  const A = geos[0].geometry.attributes.position.array, A2 = again.geometry.attributes.position.array;
  let same = A.length === A2.length; for (let i = 0; same && i < A.length; i += 7) if (A[i] !== A2[i]) same = false;
  ok(same, `${c.id}: twee bouwbeurten geven niet dezelfde geometrie`);
  rows.push({ id: c.id, kit: p.kit, tri: tri.join(' / '), toegevoegd: added.join(' / '), kb: Math.round(mem[0] / 1024), hoogte: +b0.max.y.toFixed(1) });
}

// de census over de hele provincie: alle typen komen voor, elk onderdeel is geldig, geen kit valt weg
const data = JSON.parse(fs.readFileSync(new URL('../game/landmarkkits.json', import.meta.url)));
const census = {};
let total = 0;
for (const it of data.items) {
  const p = K.landmarkParams(it);
  if (!p) continue;
  total++;
  const key = p.kit + ':' + (p.ctype || p.mstyle || p.bstyle || p.fstyle || p.istyle || p.stype || '-');
  census[key] = (census[key] || 0) + 1;
  if (p.ctype) ok(P.CHURCH_TYPES.includes(p.ctype), `${it.n}: kerktype ${p.ctype}`);
  if (p.mstyle) ok(P.MILL_STYLES.includes(p.mstyle), `${it.n}: molenontwerp ${p.mstyle}`);
}
for (const t of P.CHURCH_TYPES) ok((census['church:' + t] || 0) >= 3, `census: kerktype ${t} komt te weinig voor`, String(census['church:' + t] || 0));
for (const t of ['stellingmolen', 'grondzeiler']) ok((census['mill:' + t] || 0) >= 10, `census: molen ${t}`);
ok(census['borg:menkema'] === 1 && census['borg:fraeylema'] === 1 && census['borg:verhildersum'] === 1, 'census: de benoemde borgen hebben elk hun eigen ontwerp');
ok(census['industry:centrale'] === 1, 'census: de Eemshaven-centrale heeft het centrale-silhouet');
// de extra items (fort, sluizen) en de tegelregels
const locks = JSON.parse(fs.readFileSync(new URL('../game/sluizen.json', import.meta.url))).sluizen;
const extra = P.provExtraItems(data.items, locks);
ok(extra.filter((i) => i.k === 'fort').length === 3, 'extra: drie bolwerken van Bourtange');
ok(extra.filter((i) => i.k === 'sluis').length >= 20, `extra: ${extra.filter((i) => i.k === 'sluis').length} sluisgebouwen`);
for (const it of extra) { const p = K.landmarkParams(it); ok(!!p && Number.isFinite(p.x), `extra ${it.k}: geen parameters`); }
const tile = (type, name, w = 12, h = 8) => K.kitItemFromBuilding({ type, name, pts: [[0, 0], [w, 0], [w, h], [0, h]], hm: 6 });
ok(tile('yes', 'Dorpshuis De Proef') && tile('yes', 'Dorpshuis De Proef').k === 'pub', 'tegelrij met dorpshuis wordt pub');
ok(tile('industrial', 'Gemaal Proefzijl', 9, 6) && tile('industrial', 'Gemaal Proefzijl', 9, 6).k === 'gemaal', 'tegelrij met gemaal wordt gemaal');
ok(tile('yes', 'Zwembad Proef', 40, 30) && tile('yes', 'Zwembad Proef', 40, 30).k === 'sporthal', 'tegelrij met zwembad wordt sporthal');
ok(tile('yes', 'Zeehondenopvang', 20, 12) && tile('yes', 'Zeehondenopvang', 20, 12).k === 'opvang', 'tegelrij met zeehonden wordt opvang');
ok(tile('yes', 'Nienoord', 30, 14) && tile('yes', 'Nienoord', 30, 14).k === 'castle', 'tegelrij Nienoord wordt een borg');
ok(!tile('yes', 'Huis van Jansen'), 'een gewoon huis blijft een gewoon huis');
// de schakelaar ?perfoff=provincekits: geen detaillaag, geen nieuwe kits
globalThis.window = globalThis.window || globalThis;
globalThis.window.__perfOffDyn = new Set(['provincekits']);
{
  const it = { k: 'church', n: 'Schakelaarkerk', x: 1, y: 2, o: [-10, -4, 10, -4, 10, 4, -10, 4], t: { start_date: '1150' } };
  const q = K.landmarkParams(it);
  ok(q && !q.prov && !q.ctype, 'uit: een kerk krijgt geen provincietype');
  ok(K.landmarkParams({ k: 'gemaal', n: 'G', x: 1, y: 2, t: {} }) === null, 'uit: geen nieuwe kits');
}
globalThis.window.__perfOffDyn = new Set();
console.log('census:', JSON.stringify(census));
if (process.argv.includes('--tabel')) console.table(rows);
console.log(`provincekits_test: ${n - bad}/${n} ok (${CASES.length} typen, ${total} kits in de provincie)`);
process.exit(bad ? 1 : 0);
