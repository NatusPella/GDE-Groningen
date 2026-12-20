// Hero-steden (docs/LANDMARKS-HERO-STEDEN.md): de regels per gebouw zonder beeld. Zie de kop van de checks hieronder.
//   node scripts/hero_steden_test.mjs [--alleen=<slug>] [--json=<bestand>]
import './node3d.mjs';
import { manifoldCheck, coplanarPairs } from './lib/herotest_lib.mjs';
const K = await import('../game/js/landmarks/herokit.js');
const REG = await import('../game/js/landmarks/herosteden_registry.js');
const { STEDEN } = await import('../game/js/landmarks/herosteden_data.js');
const tabel = process.argv.includes('--tabel');
const only = (process.argv.find((a) => a.startsWith('--alleen=')) || '').slice(9);
let n = 0, bad = 0;
const ok = (c, name, info = '') => { n++; if (!c) { bad++; console.log(`FAIL ${name}${info ? ' (' + info + ')' : ''}`); } };
const now = () => performance.now();

// raster-Jaccard van de echte omtrek tegen de omtrek van het model (beide in het vlak van de omhullende rechthoek)
const toLocal = (d) => d.ring.map((p) => { const dx = p[0] - d.x, dy = p[1] - d.y, c = Math.cos(d.angle), s = Math.sin(d.angle); return [dx * c + dy * s, -dx * s + dy * c]; });
const inside = (pt, poly) => { let c = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const a = poly[i], b = poly[j]; if ((a[1] > pt[1]) !== (b[1] > pt[1]) && pt[0] < ((b[0] - a[0]) * (pt[1] - a[1])) / (b[1] - a[1]) + a[0]) c = !c; } return c; };
function jaccard(A, Bp) {
  const xs = A.concat(Bp).map((p) => p[0]), zs = A.concat(Bp).map((p) => p[1]);
  const x0 = Math.min(...xs), x1 = Math.max(...xs), z0 = Math.min(...zs), z1 = Math.max(...zs), st = Math.max(0.5, Math.max(x1 - x0, z1 - z0) / 220);
  let i = 0, u = 0;
  for (let x = x0 + st / 2; x < x1; x += st) for (let z = z0 + st / 2; z < z1; z += st) { const a = inside([x, z], A), b = inside([x, z], Bp); if (a && b) i++; if (a || b) u++; }
  return u ? i / u : 0;
}
const build = (e, lod) => {
  const B = new K.HeroBuilder(lod), P = { len: e.steden.len, wid: e.steden.wid, h: e.realH };
  const t0 = now(); let last = t0, maxChunk = 0;
  for (const _ of e.build(B, P)) { const t = now(); maxChunk = Math.max(maxChunk, t - last); last = t; void _; }
  maxChunk = Math.max(maxChunk, now() - last);
  let y0 = Infinity, y1 = -Infinity, x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
  for (const g of B.groups) for (let i = 0; i < g.p.length; i += 3) { const x = g.p[i], y = g.p[i + 1], z = g.p[i + 2]; if (y < y0) y0 = y; if (y > y1) y1 = y; if (x < x0) x0 = x; if (x > x1) x1 = x; if (z < z0) z0 = z; if (z > z1) z1 = z; }
  return { B, tris: B.triangleCount, ms: now() - t0, maxChunk, y0, y1, x0, x1, z0, z1 };
};

ok(REG.STEDEN_ENTRIES.length >= 1, 'er zijn hero-steden modellen', String(REG.STEDEN_ENTRIES.length));
const rows = [];
for (const e of REG.STEDEN_ENTRIES) {
  const d = e.steden;
  if (only && d.slug !== only) continue;
  const row = { slug: d.slug };
  // 1. voetafdruk: Jaccard van de echte omtrek tegen het model, hoogte, oppervlak tegen BAG
  const J = jaccard(toLocal(d), d.local);
  row.J = J;
  ok(J >= 0.9, `${d.slug}: footprint Jaccard >= 0,9 tegen de BAG-omtrek`, J.toFixed(3));
  if (d.bagArea) ok(Math.abs(d.area - d.bagArea) / d.bagArea < 0.25, `${d.slug}: oppervlak omtrek tegen BAG-pand binnen 25%`, `${d.area} / ${d.bagArea}`);
  ok(e.realH > 4, `${d.slug}: echte hoogte aanwezig`, String(e.realH));
  const t = [];
  for (const lod of [0, 1]) {
    const runs = [0, 1, 2].map(() => build(e, lod)), m = runs[2];
    for (let x = 0; x < 6 && m.maxChunk > 8; x++) m.maxChunk = Math.min(m.maxChunk, build(e, lod).maxChunk);
    m.maxChunk = Math.min(m.maxChunk, ...runs.map((r) => r.maxChunk));
    const tag = `${d.slug} L${lod}`, [lo, hi] = lod === 0 ? e.tri0 : e.tri1;
    ok(m.tris >= lo && m.tris <= hi, `${tag}: driehoeken ${lo}..${hi}`, String(m.tris));
    ok(Math.abs(m.y1 - e.realH) <= e.realH * 0.05 && m.y0 >= -0.01, `${tag}: hoogte binnen 5% van ${e.realH} m`, m.y1.toFixed(2));
    ok(m.maxChunk <= 8, `${tag}: langste stap <= 8 ms`, m.maxChunk.toFixed(1));
    const mf = manifoldCheck(m.B);
    ok(mf.bad.length === 0, `${tag}: gesloten schil per volume (alle massieven gesloten)`, `${mf.bad.length}/${mf.solids} open`);
    ok(!m.B.groups.some((g) => g.p.some((v) => !Number.isFinite(v))), `${tag}: geen NaN`);
    ok(m.B.groups.length === 6, `${tag}: alleen de zes gedeelde materiaalgroepen`);
    const bx = d.local.map((p) => p[0]), bz = d.local.map((p) => p[1]);
    const out = e.look.tents || d.arch === 'ziekenhuis' ? 9 : 3.6; // luifels, foyers, balkons; tenten voor een ziekenhuisingang
    ok(m.x0 >= Math.min(...bx) - out && m.x1 <= Math.max(...bx) + out && m.z0 >= Math.min(...bz) - out && m.z1 <= Math.max(...bz) + out, `${tag}: model binnen de omtrek + luifels`, `${m.x0.toFixed(1)}..${m.x1.toFixed(1)} / ${m.z0.toFixed(1)}..${m.z1.toFixed(1)}`);
    if (lod === 0) {
      const cp = coplanarPairs(m.B);
      ok(cp.worst <= 1.5 && cp.area <= 40, `${tag}: z-fight (elk <= 1,5 m2, samen <= 40 m2)`, `${cp.pairs} paren, ${cp.area.toFixed(1)} m2`);
      // omtrekdekking: langs elke zijde van de rechthoekige omtrek ligt een wand (een driehoek met zijn vlak dicht bij de zijde) over >= 99% van de lengte
      row.cover = coverage(m.B, d);
      ok(row.cover >= 0.99, `${tag}: omtrekdekking >= 99%`, row.cover.toFixed(4));
    }
    t.push(m);
  }
  // dak tegen 3D BAG: vorm, hoogte van goot en nok binnen 1 m, helling (klasse) en het dakvlakaandeel
  if (e.look && d.roofPlan) {
    const rp = d.roofPlan, W = rp.wings, top = Math.max(...W.map((w) => w.H)), slopeOf = (w) => (Math.atan((2 * w.H) / (w.c1 - w.c0)) * 180) / Math.PI;
    const main = W[0];
    ok(Math.abs(d.roof.eave + top - d.roof.ridge) <= 1, `${d.slug}: dak: goot en nok binnen 1 m van 3D BAG`, `${(d.roof.eave + top).toFixed(1)} / ${d.roof.ridge}`);
    ok(d.roof.shape === 'shed' ? W.every((w) => w.shed) : W.some((w) => w.hip[0] || w.hip[1]) === (d.roof.shape === 'hip' || d.roof.shape === 'mansard') || W.length > 1, `${d.slug}: dak: de vorm (${d.roof.shape}) is die van 3D BAG`);
    ok(Math.abs(slopeOf(main) - d.roof.slope) <= 12 || main.H >= (d.roof.ridge - d.roof.eave) - 0.05, `${d.slug}: dak: helling-klasse binnen 12 graden of de gemeten hoogte`, `${slopeOf(main).toFixed(0)} / ${d.roof.slope}`);
    const share = rp.pitchedArea / rp.area, want = Math.max(0.15, 1 - d.roof.flat / 100);
    ok(share >= want * 0.9 - 0.001, `${d.slug}: dak: het hellende dakoppervlak (${(share * 100).toFixed(0)}%) haalt 90% van het gemeten deel (${(want * 100).toFixed(0)}%)`);
    ok(Math.abs(rp.area - d.area) / d.area < 0.2, `${d.slug}: dak: het dakplan dekt de omtrek (${rp.area} / ${d.area} m2)`);
    rows.pitched = (rows.pitched || 0) + 1;
  }
  // 2. LOD 3: ver
  const far = new K.HeroBuilder(1); for (const _ of e.far(far, { len: d.len, wid: d.wid, h: e.realH })) void _;
  ok(far.triangleCount < 200, `${d.slug} L3: minder dan 200 driehoeken`, String(far.triangleCount));
  // 3. determinisme
  const h = (B) => B.groups.map((g) => g.p.length + ':' + g.p.slice(0, 50).join(',')).join('|');
  ok(h(build(e, 0).B) === h(build(e, 0).B), `${d.slug}: deterministisch`);
  row.t0 = t[0].tris; row.t1 = t[1].tris; row.far = far.triangleCount; row.ms = t[0].ms; row.chunk = t[0].maxChunk; row.h = t[0].y1; row.hReal = e.realH;
  row.bron = e.look.bron || 'geschat'; rows.push(row);
  console.log(`${d.slug.padEnd(24)} J ${J.toFixed(3)}  L0 ${String(row.t0).padStart(6)}  L1 ${String(row.t1).padStart(5)}  L3 ${String(row.far).padStart(3)}  h ${row.h.toFixed(1)}/${row.hReal}  bouw ${row.ms.toFixed(0)} ms, stap ${row.chunk.toFixed(1)} ms, dekking ${(row.cover * 100).toFixed(1)}%`);
}

// de herkenning in het spel: op de plek, met dezelfde grootte
{
  const R = await import('../game/js/landmarks/heroregistry.js');
  for (const e of REG.STEDEN_ENTRIES) {
    const d = e.steden;
    ok(R.heroEntryFor({ pts: d.ring })?.id === e.id, `${d.slug}: het spel herkent het gebouw op zijn plek`);
    ok(R.heroEntryFor({ pts: d.ring.map((p) => [p[0] + 60, p[1]]) }) === null, `${d.slug}: een gebouw 60 m verderop is het niet`);
  }
}
// geen merken, bedrijven of personen in namen of uiterlijkdata (constitution 2); namen uniek; ook een gesloten omtrek (laatste punt = eerste) wordt herkend
{
  const MERK = /jumbo|aldi|lidl|philips|shell|albert heijn|\bah\b|c1000|coop|plus supermarkt|action|hema|kruidvat|mcdonald|burger king|esso|bp\b|rabobank|abn|ing\b|nam\b|gasunie|noordlicht|ikea|\bwibra\b|zeeman|vomar|dirk|deen|beresteyn|pfaff|strating|terra\b|kentalis|refaja|treant|ziekenhuis stadskanaal refaja/i;
  const L = await import('../game/js/landmarks/herosteden_look.js');
  const names = new Set();
  for (const e of REG.STEDEN_ENTRIES) {
    const d = e.steden;
    ok(!MERK.test(d.naam), `${d.slug}: de naam bevat geen merk of persoon`, d.naam);
    ok(!MERK.test(Object.values(L.lookOf(d)).filter((v) => typeof v === 'string').join(' ')), `${d.slug}: de uiterlijkdata bevat geen merk`);
    ok(!names.has(d.naam), `${d.slug}: de naam is uniek`, d.naam); names.add(d.naam);
    const R2 = await import('../game/js/landmarks/heroregistry.js');
    ok(R2.heroEntryFor({ pts: [[0, 0], [1, 0], [1, 1]], osm: d.osm })?.id === e.id, `${d.slug}: het tegelgebouw wordt aan zijn OSM-id gekoppeld`);
    ok(R2.heroEntryFor({ pts: d.ring.concat([d.ring[0]]) })?.id === e.id, `${d.slug}: een gesloten omtrek (laatste punt = eerste) wordt ook herkend`);
  }
  const { stedenLandmarks } = await import('../game/js/landmarks/herosteden_markers.js');
  ok(stedenLandmarks().length === 40 && new Set(stedenLandmarks().map((l) => l.name)).size === 40 && stedenLandmarks().every((l) => Number.isFinite(l.x) && Number.isFinite(l.y) && l.name), 'kaartpunten: de opvallende gebouwen als bezienswaardigheid', String(stedenLandmarks().length));
}
{ // de haak in de gebouwenbouw: een naamloos pand op de plek wordt een HeroLOD (zoals de stadshero's), en de laag bouwt het met een nepcamera
  const THREE = await import('three');
  const MB = await import('../game/js/models3d_buildings.js');
  const Lay = await import('../game/js/landmarks/herolayer3d.js');
  const wb = (q) => { const xs = q.pts.map((p) => p[0]), ys = q.pts.map((p) => p[1]); return { ...q, parts: [], bounds: [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)] }; };
  const cam = new THREE.PerspectiveCamera();
  for (const slug of ['maarshorst', 'veenschouwburg', 'ziekenhuisstadskanaal']) {
    const e = REG.STEDEN_ENTRIES.find((x) => x.steden.slug === slug), d = e.steden;
    const b = wb({ type: 'apartments', h: 8, pts: d.ring.concat([d.ring[0]]) });
    ok(MB.ownBuildingModel(b) === true, `${slug}: gebouwenbouw: eigen model (geen fade-patch op de gedeelde materialen)`);
    const g = MB.buildBuildingMesh(b), hero = g && g.children.find((c) => c.type === 'HeroLOD');
    ok(!!hero && hero.entry.id === e.id, `${slug}: gebouwenbouw: een naamloos pand op de plek is een HeroLOD`);
    ok(MB.buildBuildingMesh(b).children.some((c) => c === hero), `${slug}: een herbouw geeft hetzelfde object terug`);
    if (!hero) continue;
    hero.updateMatrixWorld(true);
    const run = async (x, z, n) => { cam.position.set(x, 30, z); cam.updateMatrixWorld(true); for (let i = 0; i < n; i++) { hero.update(cam); await new Promise((r) => setTimeout(r, 6)); } };
    await run(d.x + 6000, d.y, 3); ok(hero.shown === 3, `${slug}: ver weg het verre niveau`, String(hero.shown));
    for (let k = 0; k < 8 && hero.shown !== 1; k++) await run(d.x + 250, d.y, 40); ok(hero.shown === 1, `${slug}: op 250 m het massaniveau`, String(hero.shown));
    for (let k = 0; k < 8 && hero.shown !== 0; k++) await run(d.x + 40, d.y, 60); ok(hero.shown === 0, `${slug}: op 40 m het heroniveau`, String(hero.shown));
    await run(d.x + 6000, d.y, 10); ok(!hero.geo[0], `${slug}: ver weg is het heroniveau losgelaten`);
  }
  console.log('census:', JSON.stringify(Lay.heroCensus()));
}
{ // een kit uit landmarkkits.json op een hero-steden gebouw wordt weggelaten (geen tweede model op dezelfde plek)
  const { stedenCoversKit } = await import('../game/js/landmarks/herosteden_registry.js');
  const kits = JSON.parse((await import('node:fs')).readFileSync(new URL('../game/landmarkkits.json', import.meta.url), 'utf8')).items;
  const on = kits.filter((k) => !['church', 'chapel', 'mill', 'castle'].includes(k.k) && stedenCoversKit(k));
  ok(on.length >= 3, 'kits op een hero-steden gebouw worden weggelaten', String(on.length));
  ok(!stedenCoversKit({ x: 0, y: 0 }) && !stedenCoversKit({ x: REG.STEDEN_ENTRIES[0].steden.x + 80, y: REG.STEDEN_ENTRIES[0].steden.y }), 'een kit 80 m verderop blijft staan');
}
{ // geheugen (ADR 0077: alle heroes samen binnen 40 MB): het aandeel van deze laag in het ergste geval. Resident zijn hooguit vier keer niveau 0 (de dichtstbijzijnde,
  // binnen hun heroafstand), niveau 1 binnen 3 x 400 m (daarna laat de laag het los: herolayer3d.js) en het verre niveau van allemaal. De 17 stadshero's staan
  // > 4,8 km van deze laag: het ergste geval is het grootste van de twee, niet de som.
  const BPT = 78, R0 = 250, R1 = 1200;
  const t = rows.map((r) => ({ ...r, e: REG.STEDEN_ENTRIES.find((e) => e.steden.slug === r.slug) }));
  let worst = 0, at = '';
  for (const c of t) {
    const near = (R) => t.filter((o) => Math.hypot(o.e.steden.x - c.e.steden.x, o.e.steden.y - c.e.steden.y) < R);
    const l0 = near(R0).map((o) => o.t0).sort((a, b) => b - a).slice(0, 4).reduce((s, v) => s + v, 0);
    const l1 = near(R1).reduce((s, o) => s + o.t1, 0);
    const mb = ((l0 + l1 + t.reduce((s, o) => s + o.far, 0)) * BPT) / 1048576;
    if (mb > worst) { worst = mb; at = c.slug; }
  }
  ok(worst <= 25, `geheugen: het aandeel van deze laag in het ergste geval <= 25 MB (ADR 0077: alle heroes samen 40 MB)`, `${worst.toFixed(1)} MB bij ${at}`);
  console.log(`geheugen, ergste geval (vier keer niveau 0 + niveau 1 binnen 1,2 km + alle verre niveaus): ${worst.toFixed(1)} MB bij ${at}`);
}
const jsonOut = (process.argv.find((a) => a.startsWith('--json=')) || '').slice(7);
if (jsonOut) (await import('node:fs')).writeFileSync(jsonOut, JSON.stringify(rows));
console.log(`${n - bad}/${n} gecontroleerd, ${bad} fout`);
process.exit(bad ? 1 : 0);

// de dekking van de omtrek door wanden: per zijde van de ring de lengte waarlangs een verticale driehoek met de buitennormaal van de zijde
// binnen 0,6 m van de zijde ligt (het buitenvlak van een wand of een raam of een pier), gedeeld door de omtrek
function coverage(B, d) {
  const ring = d.local, segs = [];
  for (let i = 0; i < ring.length; i++) { const a = ring[i], b = ring[(i + 1) % ring.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L > 0.5) segs.push({ a, b, L, cov: new Uint8Array(Math.ceil(L * 2)) }); }
  for (const g of B.groups) {
    const p = g.p;
    for (let t = 0; t < p.length; t += 9) {
      const ys = [p[t + 1], p[t + 4], p[t + 7]];
      if (Math.max(...ys) - Math.min(...ys) < 0.5 || Math.min(...ys) > 3) continue; // vertical, near the ground: the lowest floor of the wall
      for (const s of segs) {
        const dx = (s.b[0] - s.a[0]) / s.L, dz = (s.b[1] - s.a[1]) / s.L;
        const dist = [0, 3, 6].map((o) => Math.abs((p[t + o] - s.a[0]) * -dz + (p[t + o + 2] - s.a[1]) * dx));
        if (Math.max(...dist) > 0.6) continue;
        const along = [0, 3, 6].map((o) => (p[t + o] - s.a[0]) * dx + (p[t + o + 2] - s.a[1]) * dz);
        const lo = Math.max(0, Math.floor(Math.min(...along) * 2)), hi = Math.min(s.cov.length - 1, Math.ceil(Math.max(...along) * 2));
        for (let k = lo; k <= hi; k++) s.cov[k] = 1;
      }
    }
  }
  let tot = 0, cov = 0;
  for (const s of segs) { tot += s.cov.length; for (const c of s.cov) cov += c; }
  return tot ? cov / tot : 1;
}
