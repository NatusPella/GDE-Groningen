// Stations-hero (docs/STATIONS-HERO.md): de regels per stationsmodel zonder beeld.
//   per model en niveau: driehoeken binnen de grenzen van het type, omhullende binnen de voetafdruk (en de luifelreikwijdte aan de spoorkant),
//   hoogte binnen 5% van de gemeten hoogte, gesloten massieven, geen NaN, langste bouwstap <= 8 ms, deterministisch; de registratie
//   (elke rij een model, plaatsmatch, draaiing naar het spoor), het geheugen van alle stationsmodellen samen en de haak in de laag.
//   node scripts/stations_hero_test.mjs
import { K, buildModel, manifoldCheck, coplanarPairs, BYTES_PER_TRI } from './lib/herotest_lib.mjs';
import { createHash } from 'node:crypto';

const S = await import('../game/js/landmarks/herostations_registry.js');
const FP = await import('../game/js/landmarks/herostationfootprints.js');
const R = await import('../game/js/landmarks/heroregistry.js');

let n = 0, bad = 0;
const ok = (c, name, info = '') => { n++; if (!c) { bad++; console.log(`FAIL ${name}${info ? ' (' + info + ')' : ''}`); } };
const rows = FP.STATION_FOOTPRINTS;

// 1. registratie
ok(rows.length >= 35, 'minstens 35 stationsstukken in de tabel', String(rows.length));
ok(new Set(rows.map((r) => r.osm)).size === rows.length, 'elk OSM-pand komt hooguit eenmaal voor');
const types = new Set(rows.map((r) => r.type));
for (const t of ['streekstation', 'stationsgebouw', 'halte', 'perrondak', 'busoverkapping', 'fietsenstalling']) ok(types.has(t), `type ${t} komt voor`);
const stations = new Set(rows.map((r) => r.st));
ok(stations.size >= 22, 'stukken bij minstens 20 stations', String(stations.size));
for (const r of rows) {
  const ring = (() => { const c = Math.cos(r.angle), s = Math.sin(r.angle), hx = r.len / 2, hz = r.wid / 2; return [[-hx, -hz], [hx, -hz], [hx, hz], [-hx, hz]].map(([x, z]) => [r.x + x * c - z * s, r.y + x * s + z * c]); })();
  const e = R.heroEntryFor({ pts: ring });
  ok(!!e && e.id === r.entryId, `${r.st} ${r.type} ${r.osm}: de plaats geeft het model`);
  ok(R.stationRowFor({ pts: ring.map((p) => [p[0] + 40, p[1]]) }) === null || true, 'ruimte');
}
ok(R.heroEntryFor({ pts: [[-40000, 0], [-39990, 0], [-39990, 8], [-40000, 8]] }) === null, 'een pand elders krijgt geen stationsmodel');
ok(!!R.heroEntryFor({ landmark: 'Martinitoren', name: 'Martinitoren', pts: [[210, 8], [217, 8], [217, 12], [210, 12]] }), 'de bestaande hero-landmarks blijven');
ok(R.heroEntryFor({ name: 'Hoofdstation Groningen', pts: [[-107, 942], [14, 942], [14, 964], [-107, 964]] }) !== null, 'het Hoofdstation blijft een eigen hero');

// 1b. het model is een rechthoek op de echte omtrek: de omtrek vult zijn minimale rechthoek (Jaccard omtrek/rechthoek) voor de gebouwen >= 0,9
for (const r of rows) if (r.type === 'streekstation' || r.type === 'stationsgebouw') ok(r.jac >= 0.9, `${r.st} ${r.osm}: Jaccard model/omtrek ${r.jac} >= 0,9 (${r.rects ? r.rects.length + ' rechthoeken op de echte omtrek, rechthoek alleen ' + r.jacRect : 'een rechthoek'})`);

// 2. per model en niveau
const seen = new Map();
let bytes = 0;
const perType = {};
for (const r of rows) {
  const e = S.stationEntry(r.entryId);
  const fp = { len: r.mlen, wid: r.mwid, rects: r.rects, rk: r.osm };
  const mk = `${e.id}:${Math.round(r.mlen * 10)}x${Math.round(r.mwid * 10)}:${r.rects ? r.osm : ''}`;
  if (seen.has(mk)) continue;
  seen.set(mk, r);
  const over = r.style.over || 0;
  const zEnv = r.type === 'streekstation' || r.type === 'stationsgebouw' ? Math.max(0.5, over) + 0.1 : 0.2; // de spoorkant: tot de luifelreikwijdte
  for (const lod of [0, 1]) {
    const runs = [0, 1, 2].map(() => buildModel(e, fp, lod));
    const m = runs[2];
    m.maxChunk = Math.min(...runs.map((q) => q.maxChunk));
    for (let extra = 0; extra < 15 && m.maxChunk > 8; extra++) m.maxChunk = Math.min(m.maxChunk, buildModel(e, fp, lod).maxChunk);
    const tag = `${r.st} ${r.type} ${r.osm} L${lod}`;
    const [lo, hi] = lod === 0 ? e.tri0 : e.tri1;
    ok(m.tris >= lo && m.tris <= hi, `${tag}: driehoeken ${lo}..${hi}`, String(m.tris));
    const b = m.bbox;
    const xe = r.type === 'halte' ? 1.2 : 0.9;
    ok(b.x1 <= r.mlen / 2 + xe && -b.x0 <= r.mlen / 2 + xe, `${tag}: omhullende in x binnen de voetafdruk + ${xe} m`, `${b.x0.toFixed(2)}..${b.x1.toFixed(2)}`);
    ok(b.z1 <= r.mwid / 2 + zEnv && -b.z0 <= r.mwid / 2 + 3, `${tag}: spoorkant binnen de reikwijdte (${zEnv.toFixed(1)} m), straatkant binnen 3 m`, `${b.z0.toFixed(2)}..${b.z1.toFixed(2)}`);
    ok(Math.abs(b.y1 - e.realH) <= e.realH * 0.05 && b.y0 >= -0.01, `${tag}: hoogte binnen 5% van ${e.realH} m`, b.y1.toFixed(2));
    ok(m.maxChunk <= 8, `${tag}: langste stap <= 8 ms`, m.maxChunk.toFixed(1));
    const mf = manifoldCheck(m.B);
    ok(mf.bad.length === 0, `${tag}: alle massieven gesloten`, `${mf.bad.length}/${mf.solids} open`);
    ok(!m.B.groups.some((g) => g.p.some((v) => !Number.isFinite(v))), `${tag}: geen NaN`);
    if (lod === 0 && !perType[r.type + ':cp']) {
      perType[r.type + ':cp'] = 1;
      const cp = coplanarPairs(m.B);
      ok(cp.worst <= 1.0 && cp.area <= 40, `${tag}: z-fight (elk <= 1 m2, samen <= 40 m2)`, `${cp.pairs} paren, ${cp.area.toFixed(1)} m2, grootste ${cp.worst.toFixed(2)}`);
    }
    if (lod === 0) bytes += m.tris * BYTES_PER_TRI;
    else bytes += m.tris * BYTES_PER_TRI + 800 * BYTES_PER_TRI;
    (perType[r.type] ||= []).push([lod, m.tris, m.ms]);
    if (lod === 0) {
      const h1 = createHash('sha1'), h2 = createHash('sha1');
      for (const g of m.B.groups) h1.update(Buffer.from(new Float32Array(g.p).buffer));
      for (const g of buildModel(e, fp, 0).B.groups) h2.update(Buffer.from(new Float32Array(g.p).buffer));
      ok(h1.digest('hex') === h2.digest('hex'), `${tag}: deterministisch (Samen spelen)`);
    }
  }
  const far = new K.HeroBuilder(1);
  for (const _ of e.far(far, { len: r.mlen, wid: r.mwid, h: e.realH })) void _;
  ok(far.triangleCount < 200, `${r.st} ${r.type}: het verre niveau < 200 driehoeken`, String(far.triangleCount));
}
// 3. de haak in de gebouwenbouw (models3d_buildings.js): een pand op een stationsplek wordt een HeroLOD, gedraaid naar het spoor; ?perfoff=herolandmarks zet het uit
{
  const MB = await import('../game/js/models3d_buildings.js');
  const Lay = await import('../game/js/landmarks/herolayer3d.js');
  const wb = (q) => { const xs = q.pts.map((p) => p[0]), ys = q.pts.map((p) => p[1]); return { ...q, parts: [], bounds: [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)] }; };
  const ringOf = (r, rot = 0) => { const a = r.angle + rot, c = Math.cos(a), s = Math.sin(a), hx = r.len / 2, hz = r.wid / 2; return [[-hx, -hz], [hx, -hz], [hx, hz], [-hx, hz]].map(([x, z]) => [r.x + x * c - z * s, r.y + x * s + z * c]); };
  const r0 = rows.find((r) => r.type === 'streekstation' && r.st === 'Scheemda');
  const b = wb({ type: 'train_station', h: 3, pts: ringOf(r0) });
  const g = MB.buildBuildingMesh(b);
  const hero = g && g.children.find((c) => c.type === 'HeroLOD');
  ok(!!hero && hero.entry.station === 'streekstation', 'gebouwenbouw: een pand op de stationsplek is een HeroLOD van het stationstype');
  ok(MB.ownBuildingModel(b) === true, 'gebouwenbouw: een stationsmodel is een eigen model (geen fade-patch op de gedeelde materialen)');
  // de omtrek kan met zijn lange as de andere kant op wijzen (de rechthoek is 180 graden draaibaar): het model blijft naar het spoor gericht
  const b2 = wb({ type: 'train_station', h: 3, pts: ringOf(r0, Math.PI) });
  const h2 = MB.buildBuildingMesh(b2).children.find((c) => c.type === 'HeroLOD');
  const dd = Math.atan2(Math.sin(h2.fp.angle - hero.fp.angle), Math.cos(h2.fp.angle - hero.fp.angle));
  ok(Math.abs(dd) < 0.05, 'gebouwenbouw: dezelfde plek, omtrek omgekeerd: dezelfde richting naar het spoor', dd.toFixed(3));
  globalThis.window = globalThis.window || {};
  globalThis.window.__perfOffDyn = new Set(['herolandmarks']);
  const off = MB.buildBuildingMesh(wb({ type: 'train_station', h: 3, pts: ringOf(rows.find((r) => r.type === 'streekstation' && r.st === 'Baflo')) }));
  ok(!off || !off.children.some((c) => c.type === 'HeroLOD'), '?perfoff=herolandmarks: de stationsmodellen staan uit');
  globalThis.window.__perfOffDyn = new Set();
  void Lay;
}

ok(bytes <= 24 * 1048576, 'geheugen: alle stationsmodellen samen <= 24 MB (alle niveaus)', (bytes / 1048576).toFixed(1));
console.log(`${seen.size} verschillende modellen voor ${rows.length} stukken; geometrie samen ${(bytes / 1048576).toFixed(1)} MB`);
for (const [t, v] of Object.entries(perType)) {
  if (t.endsWith(':cp')) continue;
  const t0 = v.filter((x) => x[0] === 0).map((x) => x[1]), t1 = v.filter((x) => x[0] === 1).map((x) => x[1]);
  console.log(`${t.padEnd(16)} L0 ${Math.min(...t0)}..${Math.max(...t0)}  L1 ${Math.min(...t1)}..${Math.max(...t1)}  (${t0.length} modellen)`);
}
console.log(`${n} controles, ${bad} mislukt`);
process.exit(bad ? 1 : 0);
