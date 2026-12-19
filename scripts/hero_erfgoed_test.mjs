// Erfgoed-hero's (docs/LANDMARKS-HERO-ERFGOED.md): de regels per gebouw zonder beeld.
//   per gebouw en niveau (0 hero, 1 massa): driehoeken binnen de grenzen, hoogte binnen 5% van de echte hoogte (3D BAG, of de geschatte
//   waarde in de spec), omhullende binnen de voetafdruk + 3 m (molens: + de lengte van de wieken), gesloten massieven (elke rand
//   precies eenmaal per richting), geen NaN, geen z-fight-paren, langste bouwstap (de plak) <= 8 ms, deterministisch;
//   voetafdruk van het model tegenover de echte omtrek (Jaccard >= 0,9) en de omtrekdekking van de muren (>= 99%);
//   register en plaatsregel (dezelfde naam op een andere plek is een ander gebouw); het geheugen van alle geometrie samen.
//   node scripts/hero_erfgoed_test.mjs [id,id,...] [--tabel]
import './node3d.mjs';
import { createHash } from 'node:crypto';
import { buildModel, manifoldCheck, coplanarPairs, BYTES_PER_TRI } from './lib/herotest_lib.mjs';

const K = await import('../game/js/landmarks/herokit.js');
const R = await import('../game/js/landmarks/heroregistry.js');
const I = await import('../game/js/landmarks/heroerfgoed_index.js');
const D = await import('../game/js/landmarks/heroerfgoed_data.js');
const LOD = await import('../game/js/landmarks/herolod.js');

let n = 0, bad = 0;
const ok = (c, name, info = '') => { n++; if (!c) { bad++; console.log(`FAIL ${name}${info ? ' (' + info + ')' : ''}`); } };
const only = process.argv.slice(2).find((a) => !a.startsWith('--'))?.split(',');
const tabel = process.argv.includes('--tabel');

// 1. register: elk gebouw uit de data heeft een model, een voetafdruk en een plaats
ok(I.ERFGOED_ENTRIES.length >= 40, 'minstens 40 erfgoed-hero\'s', String(I.ERFGOED_ENTRIES.length));
ok(new Set(I.ERFGOED_ENTRIES.map((e) => e.id)).size === I.ERFGOED_ENTRIES.length, 'unieke id\'s');
ok(R.HERO_ENTRIES.every((e) => !I.ERFGOED_ENTRIES.some((x) => x.id === e.id)), 'geen id van de bestaande 17 hero\'s hergebruikt');
for (const e of I.ERFGOED_ENTRIES) {
  const fp = I.ERFGOED_FOOTPRINTS.find((f) => f.entry === e.id);
  ok(!!fp && R.heroEntry(e.id) === e, `${e.id}: in het register`);
  ok(e.realH > 3 && e.realH <= 60, `${e.id}: hoogte aanwezig`, String(e.realH));
  const ox = fp.key ? fp.x : fp.cx, oy = fp.key ? fp.y : fp.cy; // zonder naam telt het gemiddelde van de hoekpunten
  const sd = Math.sqrt(fp.area) / 2, pts = (d) => [[ox - sd + d, oy - sd], [ox + sd + d, oy - sd], [ox + sd + d, oy + sd], [ox - sd + d, oy + sd]];
  ok(R.heroEntryFor({ name: fp.key || undefined, pts: pts(0) })?.id === e.id, `${e.id}: ${fp.key || '(geen naam)'} op zijn plek is deze hero`);
  ok(R.heroEntryFor({ name: fp.key || undefined, pts: pts(2500) }) === null, `${e.id}: dezelfde naam 2,5 km verderop is hem niet`);
  ok(R.heroEntryFor({ name: fp.key || undefined, pts: [[ox - 2, oy - 2], [ox + 2, oy - 2], [ox + 2, oy + 2], [ox - 2, oy + 2]] }) === null, `${e.id}: een bijgebouw met dezelfde naam (kleiner pand) op dezelfde plek is hem niet`);
}
// een gebouw met een (andere) naam op de plek van een hero zonder naam is hem niet; zonder naam elders ook niet
{
  const u = I.ERFGOED_FOOTPRINTS.find((f) => !f.key);
  if (u) { const sd = Math.sqrt(u.area) / 2; const sq = (name, d = 0) => ({ name, pts: [[u.cx - sd + d, u.cy - sd], [u.cx + sd + d, u.cy - sd], [u.cx + sd + d, u.cy + sd], [u.cx - sd + d, u.cy + sd]] });
    ok(R.heroEntryFor(sq('Iets anders'))  === null, 'een benoemd pand op de plek van een hero zonder naam is hem niet'); ok(R.heroEntryFor(sq(undefined, 600)) === null, 'zonder naam, 600 m verderop: geen hero'); }
}
// de bestaande 17 blijven werken
ok(R.heroEntryFor({ name: 'Stadhuis', pts: [[133, 107], [140, 107], [140, 113], [133, 113]] })?.id === 'stadhuis', 'Stadhuis op de Grote Markt: nog steeds hero');
ok(R.heroEntryFor({ landmark: 'Martinitoren', name: 'Martinitoren', pts: [[210, 8], [217, 8], [217, 12], [210, 12]] })?.id === 'martinitoren', 'Martinitoren: nog steeds hero');
// twee kerken met dezelfde naam (Petruskerk in Leens en in Pieterburen) geven elk hun eigen model
{
  const a = I.ERFGOED_FOOTPRINTS.find((f) => f.entry === 'leens'), b = I.ERFGOED_FOOTPRINTS.find((f) => f.entry === 'pieterburen');
  const sq = (f) => { const d = Math.sqrt(f.area) / 2; return [[f.x - d, f.y - d], [f.x + d, f.y - d], [f.x + d, f.y + d], [f.x - d, f.y + d]]; };
  ok(R.heroEntryFor({ name: 'Petruskerk', pts: sq(a) })?.id === 'leens' && R.heroEntryFor({ name: 'Petruskerk', pts: sq(b) })?.id === 'pieterburen', 'Petruskerk Leens en Petruskerk Pieterburen: elk hun eigen hero');
}

import { footprintMetrics } from './lib/hero_erfgoed_check.mjs';

// 3. per gebouw en niveau
const hashes = new Map();
let bytes = 0;
const table = [];
for (const e of I.ERFGOED_ENTRIES) {
  if (only && !only.includes(e.id)) continue;
  const row = e.row, fp = I.ERFGOED_FOOTPRINTS.find((f) => f.entry === e.id);
  const res = [];
  for (const lod of [0, 1]) {
    const runs = [0, 1].map(() => buildModel(e, fp, lod));
    const m = runs[1];
    m.maxChunk = Math.min(...runs.map((r) => r.maxChunk));
    for (let extra = 0; extra < 20 && m.maxChunk > 8; extra++) m.maxChunk = Math.min(m.maxChunk, buildModel(e, fp, lod).maxChunk);
    const tag = `${e.id} L${lod}`;
    const [lo, hi] = lod === 0 ? e.tri0 : e.tri1;
    ok(m.tris >= lo && m.tris <= hi, `${tag}: driehoeken ${lo}..${hi}`, String(m.tris));
    const b = m.bbox, al = e.allow || 0;
    const dx = Math.max(b.x1 - fp.len / 2, -b.x0 - fp.len / 2), dz = Math.max(b.z1 - fp.wid / 2, -b.z0 - fp.wid / 2);
    ok(dx <= 3 + al && dz <= 3 + al, `${tag}: omhullende binnen de voetafdruk + 3 m${al ? ' + wieken ' + al + ' m' : ''}`, `dx ${dx.toFixed(2)} dz ${dz.toFixed(2)}`);
    ok(Math.abs(b.y1 - e.realH) <= e.realH * 0.05 && b.y0 >= -0.01, `${tag}: hoogte binnen 5% van ${e.realH} m`, b.y1.toFixed(2));
    ok(m.maxChunk <= 8, `${tag}: langste stap (plak) <= 8 ms`, m.maxChunk.toFixed(1));
    const mf = manifoldCheck(m.B);
    ok(mf.bad.length === 0, `${tag}: alle massieven gesloten`, `${mf.bad.length}/${mf.solids} open`);
    ok(!m.B.groups.some((g) => g.p.some((v) => !Number.isFinite(v))), `${tag}: geen NaN`);
    if (lod === 0) {
      const cp = coplanarPairs(m.B);
      ok(cp.worst <= 2.0 && cp.area <= 40, `${tag}: z-fight (elk <= 2 m2, samen <= 40 m2)`, `${cp.pairs} paren, ${cp.area.toFixed(1)} m2, grootste ${cp.worst.toFixed(2)} m2`);
    }
    const h = createHash('sha1');
    for (const g of m.B.groups) h.update(Buffer.from(new Float32Array(g.p).buffer));
    hashes.set(tag, h.digest('hex'));
    res.push(m);
    bytes += m.tris * BYTES_PER_TRI;
    // 4. voetafdruk en muren tegenover de echte omtrek (niveau 0)
    if (lod === 0) {
      const fm = footprintMetrics(m.B, row, fp, e);
      ok(fm.jac >= 0.9, `${tag}: voetafdruk tegenover de echte omtrek (Jaccard >= 0,9)`, `${fm.jac.toFixed(3)}; alleen omtrek ${fm.pOnly.toFixed(0)} m2, alleen model ${fm.mOnly.toFixed(0)} m2`);
      m.jaccard = fm.jac;
      m.cover = fm.cover;
      ok(m.cover >= 0.97, `${tag}: omtrekdekking van de muren >= 97%`, (m.cover * 100).toFixed(1) + '%');
    }
  }
  // far
  const fb = new K.HeroBuilder(1);
  for (const _ of e.far(fb, { len: fp.len, wid: fp.wid, h: e.realH })) void _;
  ok(fb.triangleCount > 0 && fb.triangleCount < 200, `${e.id}: verre niveau < 200 driehoeken`, String(fb.triangleCount));
  bytes += (fb.triangleCount + 800) * BYTES_PER_TRI;
  const stats = { id: e.id, name: fp.key, h: e.realH, hSrc: row.hBag ? 'BAG' : 'geschat', t0: res[0].tris, t1: res[1].tris, far: fb.triangleCount, jac: res[0].jaccard, cover: res[0].cover, ms: res[0].ms, step: res[0].maxChunk };
  table.push(stats);
  if (tabel || only) console.log(`${stats.id.padEnd(16)} ${String(stats.t0).padStart(6)} / ${String(stats.t1).padStart(5)} / ${String(stats.far).padStart(3)} tri  hoogte ${stats.h} (${stats.hSrc})  Jaccard ${stats.jac.toFixed(3)}  dekking ${(stats.cover * 100).toFixed(1)}%  bouw ${stats.ms.toFixed(0)} ms, langste stap ${stats.step.toFixed(1)} ms`);
}

// 5. de haak in de gebouwenbouw en de laag met een nepcamera, op echte erfgoed-omtrekken (zoals het spel ze aanlevert: naam en omtrek)
if (!only) {
  const THREE = await import('three');
  const MB = await import('../game/js/models3d_buildings.js');
  const Lay = await import('../game/js/landmarks/herolayer3d.js');
  const toMap = (row) => { const c = Math.cos(row.angle), s = Math.sin(row.angle); return row.poly.map(([u, v]) => [row.x + u * c - v * s, row.y + u * s + v * c]); };
  const wb = (q) => { const xs = q.pts.map((p) => p[0]), ys = q.pts.map((p) => p[1]); return { ...q, parts: [], bounds: [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)] }; };
  const mk = (id) => { const e = I.ERFGOED_ENTRIES.find((x) => x.id === id); return wb({ name: e.row.key, type: e.row.kind === 'kerk' ? 'church' : 'yes', h: Math.ceil(e.realH / 3), pts: toMap(e.row) }); };
  for (const id of ['menkemaborg', 'nieuwekerk', 'molenberg', 'friesepoort', 'almaheert']) {
    const b = mk(id);
    ok(MB.ownBuildingModel(b) === true, `gebouwenbouw: ${id} heeft een eigen model (geen fade-patch op de gedeelde materialen)`);
    const g = MB.buildBuildingMesh(b);
    const hero = g && g.children.find((c) => c.type === 'HeroLOD');
    ok(!!hero && hero.entry.id === id, `gebouwenbouw: ${id} is een HeroLOD`);
    ok(!!hero && Math.abs(hero.fp.len - I.ERFGOED_FOOTPRINTS.find((f) => f.entry === id).len) < 0.6, `gebouwenbouw: ${id}: de voetafdruk uit de levende omtrek komt met de tabel overeen`);
    ok(MB.buildBuildingMesh(b).children.some((c) => c === hero), `gebouwenbouw: ${id}: een herbouw geeft hetzelfde object terug`);
  }
  // een bijgebouw met dezelfde naam in een ander pand en dezelfde naam elders: geen hero
  const mm = mk('menkemaborg');
  const klein = wb({ ...mm, pts: mm.pts.map(([x, y]) => [mm.pts[0][0] + (x - mm.pts[0][0]) * 0.3, mm.pts[0][1] + (y - mm.pts[0][1]) * 0.3]) });
  const gk = MB.buildBuildingMesh(klein);
  ok(!gk || !gk.children.some((c) => c.type === 'HeroLOD'), 'gebouwenbouw: een klein pand met de naam Menkemaborg is geen hero');
  globalThis.window = globalThis.window || {};
  globalThis.window.__perfOffDyn = new Set(['herolandmarks']);
  const uit = MB.buildBuildingMesh(mk('zeerijp'));
  ok(uit && !uit.children.some((c) => c.type === 'HeroLOD'), '?perfoff=herolandmarks: ook de erfgoed-hero\'s staan uit');
  globalThis.window.__perfOffDyn = new Set();
  // de laag: dichtbij niveau 0 (hooguit drie), ver weg het verre niveau, daarna wordt niveau 0 losgelaten
  const ids = ['menkemaborg', 'nieuwekerk', 'molenberg', 'friesepoort', 'almaheert'];
  const objs = ids.map((id) => { const b = mk(id); const o = Lay.heroLodObject(b, b.pts, null); o.updateMatrixWorld(true); return { id, o }; });
  const cam = new THREE.PerspectiveCamera();
  const setCam = (x, z) => { cam.position.set(x, 30, z); cam.updateMatrixWorld(true); };
  const run = async (frames) => { for (let i = 0; i < frames; i++) { for (const { o } of objs) o.update(cam); await new Promise((r) => setTimeout(r, 6)); } };
  const mb = objs[0].o;
  setCam(mb.position.x + 20000, mb.position.z);
  await run(3);
  ok(objs.every(({ o }) => o.shown === 3), 'laag: ver weg staat alles op het verre niveau', objs.map(({ o }) => o.shown).join());
  setCam(mb.position.x + 50, mb.position.z);
  await run(80);
  ok(mb.shown === 0, 'laag: op 50 m is Menkemaborg hero (niveau 0)', String(mb.shown));
  ok(Lay.heroCensus().levels[0] <= LOD.MAX_HERO0, 'laag: hooguit drie hero\'s tegelijk op niveau 0');
  setCam(mb.position.x + 6000, mb.position.z);
  await run(12);
  ok(!mb.geo[0], 'laag: ver weg is het heroniveau losgelaten (geheugen)');
}
// determinisme
if (!only) {
  const e = I.ERFGOED_ENTRIES[0], fp = I.ERFGOED_FOOTPRINTS[0];
  const a = buildModel(e, fp, 0), b = buildModel(e, fp, 0);
  const ha = createHash('sha1'), hb = createHash('sha1');
  for (const g of a.B.groups) ha.update(Buffer.from(new Float32Array(g.p).buffer));
  for (const g of b.B.groups) hb.update(Buffer.from(new Float32Array(g.p).buffer));
  ok(ha.digest('hex') === hb.digest('hex'), 'Samen spelen: twee bouwen geven dezelfde geometrie (deterministisch)');
  // geheugen: het slechtste geval in het spel = de vier zwaarste niveau-0-modellen (hooguit vier tegelijk resident, herolayer3d.js) plus de twaalf zwaarste massamodellen
  const w0 = table.map((t) => t.t0).sort((x, y) => y - x).slice(0, 4).reduce((a, v) => a + v, 0), w1 = table.map((t) => t.t1).sort((x, y) => y - x).slice(0, 12).reduce((a, v) => a + v, 0);
  const worstMB = ((w0 + w1) * BYTES_PER_TRI) / 1048576;
  ok(worstMB <= 40, 'geheugen: vier zware niveau-0-modellen en twaalf massamodellen tegelijk <= 40 MB', worstMB.toFixed(1) + ' MB');
  const worst = table.map((t) => t.t0).sort((x, y) => y - x).slice(0, LOD.MAX_HERO0).reduce((s, v) => s + v, 0);
  ok(worst <= LOD.TRI_BUDGET, `drie zwaarste op niveau 0 <= ${LOD.TRI_BUDGET} driehoeken`, String(worst));
  console.log(`erfgoed: ${table.length} gebouwen, geometrie van alles samen ${(bytes / 1048576).toFixed(0)} MB (alleen ter info), slechtste geval in het spel ${worstMB.toFixed(1)} MB, de drie zwaarste samen ${worst} driehoeken`);
  void D;
}
// 6. de documenten kloppen met de modellen
if (!only) {
  const { spawnSync } = await import('node:child_process');
  const run = (f, args = []) => spawnSync(process.execPath, [new URL(`./${f}`, import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1'), ...args], { encoding: 'utf8' });
  ok(run('hero_erfgoed_doc.mjs', ['--check']).status === 0, 'docs/LANDMARKS-HERO-ERFGOED.md klopt met de modellen (node scripts/hero_erfgoed_doc.mjs)');
  ok(run('hero_erfgoed_gallery.mjs', ['--check']).status === 0, 'docs/hero-erfgoed.html klopt met de modellen (node scripts/hero_erfgoed_gallery.mjs)');
}
console.log(`${n - bad}/${n} gecontroleerd${bad ? ', ' + bad + ' MISLUKT' : ''}`);
process.exit(bad ? 1 : 0);
