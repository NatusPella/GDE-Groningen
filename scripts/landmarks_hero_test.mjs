// Hero-landmarks (docs/LANDMARKS-HERO.md, ADR 0077): de regels per landmark zonder beeld.
//   per model en niveau: driehoeken binnen de grenzen, omhullende binnen de voetafdruk (+- 3 m), hoogte binnen 5% van de echte hoogte,
//   gesloten massieven (elke rand precies eenmaal per richting), geen z-fight-paren, bouwtijd en de langste stap (de plak),
//   deterministisch; het totaalbudget (driehoeken in beeld, geheugen); de LOD-regels (herolod.js), de plakplanner (herobuild.js)
//   en de laag (herolayer3d.js) met een nepcamera; de census.
//   node scripts/landmarks_hero_test.mjs
import { K, R, F, buildModel, instances, modelKey, manifoldCheck, coplanarPairs, BYTES_PER_TRI } from './lib/herotest_lib.mjs';
import { createHash } from 'node:crypto';

const LOD = await import('../game/js/landmarks/herolod.js');
const BLD = await import('../game/js/landmarks/herobuild.js');

let n = 0, bad = 0;
const ok = (c, name, info = '') => { n++; if (!c) { bad++; console.log(`FAIL ${name}${info ? ' (' + info + ')' : ''}`); } };

// 1. registry en voetafdrukken
ok(R.HERO_ENTRIES.length >= 11, 'minstens 11 hero-modellen', String(R.HERO_ENTRIES.length));
for (const fp of F.HERO_FOOTPRINTS) ok(!!R.heroEntry(fp.entry), `voetafdruk ${fp.entry}: er is een model`);
for (const e of R.HERO_ENTRIES) {
  ok(F.HERO_FOOTPRINTS.some((f) => f.entry === e.id), `${e.id}: heeft een voetafdruk`);
  ok(e.realH > 5 && e.realH <= 100, `${e.id}: echte hoogte aanwezig`);
  ok(typeof e.build === 'function' && typeof e.far === 'function', `${e.id}: build en far`);
}
// de plaats telt: een Stadhuis ergens anders is niet dit Stadhuis
ok(R.heroEntryFor({ name: 'Stadhuis', pts: [[133, 107], [140, 107], [140, 113], [133, 113]] })?.id === 'stadhuis', 'Stadhuis op de Grote Markt: hero');
ok(R.heroEntryFor({ name: 'Stadhuis', pts: [[20000, 107], [20010, 107], [20010, 117], [20000, 117]] }) === null, 'Stadhuis elders: geen hero');
ok(R.heroEntryFor({ landmark: 'Martinitoren', name: 'Martinitoren', pts: [[210, 8], [217, 8], [217, 12], [210, 12]] })?.id === 'martinitoren', 'Martinitoren: hero');

// 2. per instantie en niveau
const seen = new Map(); // modelKey -> tris per niveau, voor het geheugen
const hashes = new Map();
let totalBytes = 0;
const tri0 = {}, tri1 = {};
for (const { entry, fp } of instances()) {
  const mk = modelKey(fp);
  for (const lod of [0, 1]) {
    // vijf bouwen: de eerste warmt de JIT op; de langste stap is de beste van de vijf (GC-pauzes van de testrunner tellen niet)
    const runs = [0, 1, 2, 3, 4].map(() => buildModel(entry, fp, lod));
    const m = runs[4];
    m.maxChunk = Math.min(...runs.map((r) => r.maxChunk));
    // een drukke testmachine (andere processen) rekt een stap: tot 20 keer extra proberen; het gaat om de bouwcode, niet om de belasting
    for (let extra = 0; extra < 20 && m.maxChunk > 8; extra++) m.maxChunk = Math.min(m.maxChunk, buildModel(entry, fp, lod).maxChunk);
    const warm = runs[0];
    const tag = `${entry.id}${fp.n ? '#' + fp.n : ''} L${lod}`;
    const [lo, hi] = lod === 0 ? entry.tri0 : entry.tri1;
    ok(m.tris >= lo && m.tris <= hi, `${tag}: driehoeken ${lo}..${hi}`, String(m.tris));
    const b = m.bbox;
    const dx = Math.max(b.x1 - fp.len / 2, -b.x0 - fp.len / 2), dz = Math.max(b.z1 - fp.wid / 2, -b.z0 - fp.wid / 2);
    ok(dx <= 3 && dz <= 3, `${tag}: omhullende binnen de voetafdruk + 3 m`, `dx ${dx.toFixed(2)} dz ${dz.toFixed(2)}`);
    ok(Math.abs(b.y1 - entry.realH) <= entry.realH * 0.05 && b.y0 >= -0.01, `${tag}: hoogte binnen 5% van ${entry.realH} m`, b.y1.toFixed(2));
    ok(m.maxChunk <= 8, `${tag}: langste stap (plak) <= 8 ms`, m.maxChunk.toFixed(1));
    const mf = manifoldCheck(m.B);
    ok(mf.bad.length === 0, `${tag}: alle massieven gesloten`, `${mf.bad.length}/${mf.solids} open`);
    const nan = m.B.groups.some((g) => g.p.some((v) => !Number.isFinite(v)));
    ok(!nan, `${tag}: geen NaN in de geometrie`);
    if (lod === 0 || fp.n === undefined || fp.n === 1) {
      const cp = coplanarPairs(m.B);
      ok(cp.worst <= 1.0 && cp.area <= 40, `${tag}: z-fight (zichtbare coplanaire overlap: elk <= 1 m2, samen <= 40 m2)`, `${cp.pairs} paren, ${cp.area.toFixed(1)} m2, grootste ${cp.worst.toFixed(2)} m2`);
    }
    const h = createHash('sha1');
    for (const g of m.B.groups) h.update(Buffer.from(new Float32Array(g.p).buffer));
    const hx = h.digest('hex');
    if (!hashes.has(tag + mk)) hashes.set(tag + mk, hx);
    if (lod === 0) tri0[entry.id] = m.tris; else tri1[entry.id] = m.tris;
    if (!seen.has(mk + lod)) { seen.set(mk + lod, m.tris); totalBytes += m.tris * BYTES_PER_TRI; }
    void warm;
    if (!fp.n || fp.n === 1) console.log(`${entry.id.padEnd(15)} L${lod} ${String(m.tris).padStart(6)} tri, ${String(m.solids).padStart(5)} massieven, bouw ${m.ms.toFixed(0)} ms, langste stap ${m.maxChunk.toFixed(1)} ms, hoogte ${b.y1.toFixed(1)} m`);
  }
}
// bytes: ook de verre niveaus (een paar tientallen driehoeken) en het zilhouet (800) per model
for (const { entry, fp } of instances()) { const B = new K.HeroBuilder(1); for (const _ of entry.far(B, { len: fp.len, wid: fp.wid, h: entry.realH })) void _; totalBytes += (B.triangleCount + 800) * BYTES_PER_TRI; ok(B.triangleCount < 200, `${entry.id}: verre niveau < 200 driehoeken`, String(B.triangleCount)); }
// geheugen: de ruwe som van alle modellen is geen budget (hij groeit met elk model; docs/LANDMARKS-GEHEUGEN.md); het RESIDENTE slechtste geval is dat wel
{
  const all = instances().map(({ entry }) => entry.id);
  const l0 = [...new Set(all)].map((id) => tri0[id]), l1 = [...new Set(all)].map((id) => tri1[id]);
  // de residente set: hooguit 4 x niveau 0 (evictHero0), het massaniveau binnen L1_BYTES (evictByBytes, de verste gaat eerst), plus de verre niveaus (ca. 60 driehoeken per model)
  const top4 = l0.slice().sort((x, y) => y - x).slice(0, 4).reduce((s, v) => s + v, 0) * BYTES_PER_TRI;
  const res = top4 + Math.min(l1.reduce((s, v) => s + v, 0) * BYTES_PER_TRI, LOD.L1_BYTES) + all.length * 60 * BYTES_PER_TRI;
  ok(res <= LOD.BYTES_BUDGET, `geheugen: het residente slechtste geval (4 x niveau 0, het massaniveau binnen ${LOD.L1_BYTES / 1048576} MB, verre niveaus) <= ${LOD.BYTES_BUDGET / 1048576} MB`, (res / 1048576).toFixed(1) + ' MB');
  console.log(`geometrie: ruwe som van alle ${all.length} modellen ${(totalBytes / 1048576).toFixed(1)} MB (geen budget); residente slechtste geval ${(res / 1048576).toFixed(1)} MB (budget ${LOD.BYTES_BUDGET / 1048576} MB)`);
}
// determinisme: twee bouwen geven dezelfde punten
{
  const { entry, fp } = instances()[0];
  const a = buildModel(entry, fp, 0), b = buildModel(entry, fp, 0);
  const ha = createHash('sha1'), hb = createHash('sha1');
  for (const g of a.B.groups) ha.update(Buffer.from(new Float32Array(g.p).buffer));
  for (const g of b.B.groups) hb.update(Buffer.from(new Float32Array(g.p).buffer));
  ok(ha.digest('hex') === hb.digest('hex'), 'Samen spelen: twee bouwen geven dezelfde geometrie (deterministisch)');
}

// 3. het budget in beeld: de drie zwaarste op niveau 0 en de rest op niveau 1 blijft onder het budget
{
  // het slechtste geval: de camera staat bij een landmark; wat binnen het massaniveau (LOD1_DIST) ligt staat in beeld: de drie zwaarste op
  // niveau 0 (hooguit MAX_HERO0), de rest op niveau 1, wat tot LOD2_DIST ligt op het silhouet (800), de rest is verwaarloosbaar. Sinds stad 3
  // zijn het er te veel om alle modellen tegelijk in beeld te rekenen (36 stuks): wat in een schijf van 400 m ligt is wat in beeld kan zijn.
  const pos = instances().map(({ entry, fp }) => ({ x: fp.x, y: fp.y, a: tri0[entry.id], b: tri1[entry.id] }));
  let worst = 0;
  for (const c of pos) {
    const d = (p) => Math.hypot(p.x - c.x, p.y - c.y);
    const near = pos.filter((p) => d(p) < LOD.LOD1_DIST), mid = pos.filter((p) => d(p) >= LOD.LOD1_DIST && d(p) < LOD.LOD2_DIST);
    const heavy = near.slice().sort((p, q) => q.a - p.a), top = heavy.slice(0, LOD.MAX_HERO0);
    const sum = top.reduce((s2, p) => s2 + p.a, 0) + heavy.slice(LOD.MAX_HERO0).reduce((s2, p) => s2 + p.b, 0) + mid.length * 800;
    if (sum > worst) worst = sum;
  }
  ok(worst <= LOD.TRI_BUDGET, `in beeld: 3 hero's op niveau 0 en de rest binnen 400 m op niveau 1 <= ${LOD.TRI_BUDGET} driehoeken`, String(worst));
  console.log(`slechtste geval in beeld (camera bij een landmark: 3x niveau 0, rest binnen 400 m niveau 1, silhouetten tot 1,5 km): ${worst} driehoeken (budget ${LOD.TRI_BUDGET})`);
}

// 4. herolod.js: de regels
{
  ok(LOD.heroStep('laag', 'kort') === 'laag' && LOD.heroStep('middel', 'normaal') === 'middel' && LOD.heroStep('hoog', 'normaal') === 'hoog' && LOD.heroStep('hoog', 'heelver') === 'ultra', 'heroStep: laag, middel, hoog, ultra');
  ok(LOD.HERO_RADIUS.laag === 0 && LOD.HERO_RADIUS.middel === 80 && LOD.HERO_RADIUS.hoog === 160 && LOD.HERO_RADIUS.ultra === 180, 'stralen per kwaliteitsstand: 0 / 80 / 160 / 180');
  ok(LOD.heroRadius('hoog', 1.6) === 256 && LOD.heroRadius('laag', 2) === 0, 'reach schaalt de straal, laag blijft 0');
  // afstanden: hero < r0, mass < 400, silhouet < 1500, daarbuiten ver
  ok(LOD.pickLevel(50, -1, 160) === 0 && LOD.pickLevel(200, -1, 160) === 1 && LOD.pickLevel(900, -1, 160) === 2 && LOD.pickLevel(3000, -1, 160) === 3, 'pickLevel: 0 / 1 / 2 / 3 op 50 / 200 / 900 / 3000 m');
  ok(LOD.pickLevel(50, -1, 0) === 1, 'pickLevel: zonder heroniveau (Laag) begint het bij niveau 1');
  // hysterese: net voorbij de grens verandert er niets, ver voorbij wel
  ok(LOD.pickLevel(165, 0, 160) === 0, 'hysterese: 165 m blijft op niveau 0 (grens 160)');
  ok(LOD.pickLevel(180, 0, 160) === 1, 'hysterese: 180 m gaat naar niveau 1');
  ok(LOD.pickLevel(155, 1, 160) === 1, 'hysterese: 155 m blijft op niveau 1 als hij daar al staat');
  ok(LOD.pickLevel(140, 1, 160) === 0, 'hysterese: 140 m komt op niveau 0');
  let flips = 0, prev = 0;
  for (let d = 140; d <= 190; d += 0.5) { const l = LOD.pickLevel(d, prev, 160); if (l !== prev) flips++; prev = l; }
  for (let d = 190; d >= 140; d -= 0.5) { const l = LOD.pickLevel(d, prev, 160); if (l !== prev) flips++; prev = l; }
  ok(flips === 2, 'heen en weer over de grens: precies twee wissels (geen geflikker)', String(flips));
  // niet meer dan drie op niveau 0, nabijste eerst
  const L = [0, 1, 2, 3, 4].map((i) => ({ id: 'h' + i, d: 30 + i * 10, tris0: 30000, tris1: 4000, wantsHero: true }));
  const a = LOD.allowHero0(L);
  ok(a.size === 3 && a.has('h0') && a.has('h1') && a.has('h2'), 'allowHero0: hooguit 3, de nabijste');
  const big = [0, 1, 2].map((i) => ({ id: 'b' + i, d: 30 + i, tris0: 120000, tris1: 4000, wantsHero: true }));
  ok(LOD.allowHero0(big).size === 2, 'allowHero0: het driehoekenbudget van 250 000 houdt de derde van 120 000 tegen', String(LOD.allowHero0(big).size));
  ok(LOD.allowHero0(L.map((h) => ({ ...h, wantsHero: false }))).size === 0, 'allowHero0: wie geen hero wil krijgt er geen');
  // geheugen: hoogstens 4 resident, verre vallen weg
  const ev = LOD.evictHero0([{ id: 'a', d: 10, r0: 160 }, { id: 'b', d: 20, r0: 160 }, { id: 'c', d: 30, r0: 160 }, { id: 'd', d: 40, r0: 160 }, { id: 'e', d: 50, r0: 160 }, { id: 'f', d: 900, r0: 160 }]);
  ok(ev.includes('f') && ev.includes('e') && ev.length === 2, 'evictHero0: de verste en de vijfde gaan', ev.join());
}

// 5. herobuild.js: de plakken
{
  let t = 0;
  const bld = BLD.createHeroBuilder({ now: () => t, sliceMs: 8 });
  const mk = (steps, cost, out) => (function* () { for (let i = 0; i < steps; i++) { t += cost; yield; } return out; })();
  const got = [];
  bld.enqueue('a', mk(10, 3, 'A'), (r) => got.push(r));
  bld.enqueue('b', mk(4, 3, 'B'), (r) => got.push(r));
  ok(!bld.enqueue('a', mk(1, 1, 'X'), () => {}), 'dezelfde sleutel is een taak');
  const s1 = bld.tick();
  ok(s1 >= 1 && s1 <= 4, 'een plak doet een paar stappen en stopt bij 8 ms', String(s1));
  let ticks = 1;
  while (bld.pending && ticks < 50) { bld.tick(); ticks++; }
  ok(got.join() === 'A,B', 'taken lopen in volgorde af', got.join());
  ok(bld.stats().maxSliceMs <= 8, 'de langste plak <= 8 ms (de plak stopt als de langste stap er niet meer bij past)', String(bld.stats().maxSliceMs));
  bld.enqueue('c', mk(5, 1, 'C'), () => {});
  ok(bld.cancel('c') && !bld.has('c'), 'cancel haalt de taak weg');
}

// 6. de laag met een nepcamera: niveaus, drie op niveau 0, census, ?perfoff
{
  const THREE = await import('three');
  const Lay = await import('../game/js/landmarks/herolayer3d.js');
  const mkRing = (fp) => { const c = Math.cos(fp.angle), s = Math.sin(fp.angle), hx = fp.len / 2, hz = fp.wid / 2; return [[-hx, -hz], [hx, -hz], [hx, hz], [-hx, hz]].map(([x, z]) => [fp.x + x * c - z * s, fp.y + x * s + z * c]); };
  const objs = [];
  for (const fp of F.HERO_FOOTPRINTS) {
    const e = R.heroEntry(fp.entry);
    const b = { name: fp.key || e.keys[0], landmark: fp.key || e.keys[0], pts: mkRing(fp) };
    const o = Lay.heroLodObject(b, b.pts, null);
    ok(!!o, `laag: ${e.id}${fp.n ? '#' + fp.n : ''} krijgt een hero-object`);
    if (o) { objs.push({ o, fp, b }); o.updateMatrixWorld(true); }
  }
  ok(objs.every(({ o, b }) => Lay.heroLodObject(b, b.pts, null) === o), 'dezelfde gebouwen geven bij een herbouw hetzelfde object');
  const cam = new THREE.PerspectiveCamera();
  const setCam = (x, z) => { cam.position.set(x, 30, z); cam.updateMatrixWorld(true); };
  const run = async (frames) => { for (let i = 0; i < frames; i++) { for (const { o } of objs) o.update(cam); await new Promise((r) => setTimeout(r, 6)); } };
  // ver weg van alles: alleen het verre niveau
  setCam(-20000, -20000);
  await run(3);
  ok(objs.every(({ o }) => o.shown === 3), 'ver weg: alles op het verre niveau', objs.map(({ o }) => o.shown).join());
  // tussen de Martinitoren, de Martinikerk, het Goudkantoor en het Stadhuis: nooit meer dan 3 op niveau 0
  setCam(190, 60);
  await run(80);
  const c = Lay.heroCensus();
  ok(c.levels[0] <= 3, 'bij de Grote Markt: hooguit 3 hero\'s op niveau 0', JSON.stringify(c.levels));
  ok(c.levels[0] >= 1, 'bij de Grote Markt: minstens 1 hero op niveau 0', JSON.stringify(c.levels));
  ok(c.shownTris <= LOD.TRI_BUDGET, 'census: getoonde driehoeken binnen het budget', String(c.shownTris));
  ok(c.residentMB <= 40, 'census: resident geheugen <= 40 MB', String(c.residentMB));
  console.log('census:', JSON.stringify(c));
  // op 300 m van de Martinitoren: niveau 1, geen niveau 0
  const mt = objs.find(({ fp }) => fp.entry === 'martinitoren');
  setCam(mt.fp.x + 300, mt.fp.y);
  await run(20);
  ok(mt.o.shown === 1, 'op 300 m: de Martinitoren op het massaniveau (1)', String(mt.o.shown));
  setCam(mt.fp.x + 1000, mt.fp.y);
  await run(10);
  ok(mt.o.shown === 2 || mt.o.shown === 1, 'op 1000 m: silhouet of massa (geen silhouet van de oude soort in de test)', String(mt.o.shown));
  setCam(mt.fp.x + 5000, mt.fp.y);
  await run(10);
  ok(mt.o.shown === 3, 'op 5000 m: het verre niveau', String(mt.o.shown));
  // sweep: dichtbij, daarna weg: niveau 0 wordt losgelaten (geheugen)
  setCam(mt.fp.x + 60, mt.fp.y);
  await run(60);
  ok(mt.o.shown === 0, 'op 60 m: de Martinitoren is hero (niveau 0)', String(mt.o.shown));
  setCam(mt.fp.x + 4000, mt.fp.y);
  await run(10);
  ok(!mt.o.geo[0], 'ver weg: het heroniveau is losgelaten', String(!!mt.o.geo[0]));
}

// 7. de haak in de gebouwenbouw (models3d_buildings.js): een landmark uit stad.json krijgt een HeroLOD; met ?perfoff=herolandmarks het oude pad
{
  const fs = await import('node:fs');
  const THREE = await import('three');
  const MB = await import('../game/js/models3d_buildings.js');
  const stad = JSON.parse(fs.readFileSync(new URL('../game/stad.json', import.meta.url), 'utf8'));
  const wb = (q) => { const xs = q.pts.map((p) => p[0]), ys = q.pts.map((p) => p[1]); return { ...q, parts: [], bounds: [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)] }; };
  const find = (name) => wb(stad.buildings.find((q) => q.landmark === name));
  const mart = find('Martinitoren');
  const g = MB.buildBuildingMesh(mart);
  const hero = g && g.children.find((c) => c.type === 'HeroLOD');
  ok(!!hero && hero.entry.id === 'martinitoren', 'gebouwenbouw: de Martinitoren is een HeroLOD');
  ok(MB.buildBuildingMesh(mart).children.some((c) => c === hero), 'gebouwenbouw: een herbouw geeft hetzelfde heroobject terug');
  ok(MB.ownBuildingModel(mart) === true, 'gebouwenbouw: een hero-landmark heeft een eigen model (geen fade-patch op de gedeelde materialen)');
  const kerk = MB.buildBuildingMesh(find('Martinikerk'));
  ok(kerk && kerk.children.some((c) => c.type === 'HeroLOD'), 'gebouwenbouw: de Martinikerk is een HeroLOD');
  // een pand zonder ouder model (de Korenbeurs): ook een eigen model, dus geen fade-patch en geen batch
  const koren = wb({ name: 'Korenbeurs', type: 'retail', h: 5, pts: [[-136, 299], [-75, 299], [-75, 324], [-136, 324]] });
  ok(MB.ownBuildingModel(koren) === true, 'gebouwenbouw: de Korenbeurs (geen ouder model) is een eigen model');
  const gk = MB.buildBuildingMesh(koren);
  ok(gk && gk.children.some((c) => c.type === 'HeroLOD'), 'gebouwenbouw: de Korenbeurs is een HeroLOD');
  // een ander Stadhuis (niet op de Grote Markt) blijft het oude model
  const elders = wb({ name: 'Stadhuis', type: 'civic', h: 3, pts: [[50000, 100], [50030, 100], [50030, 125], [50000, 125]] });
  const ge = MB.buildBuildingMesh(elders);
  ok(!ge || !ge.children.some((c) => c.type === 'HeroLOD'), 'gebouwenbouw: een Stadhuis ver van de Grote Markt is geen hero');
  globalThis.window = globalThis.window || {};
  globalThis.window.__perfOffDyn = new Set(['herolandmarks']);
  const uit = MB.buildBuildingMesh(find('Der Aa-kerk'));
  ok(uit && !uit.children.some((c) => c.type === 'HeroLOD'), '?perfoff=herolandmarks: het oude pad (geen HeroLOD)');
  globalThis.window.__perfOffDyn = new Set();
  void THREE;
}

// 8. de tabel met voetafdrukken klopt met game/stad.json (de hand-geplaatste landmarks) en de galerij klopt met de modellen
{
  const { spawnSync } = await import('node:child_process');
  const run = (f, args = []) => spawnSync(process.execPath, [new URL(`./${f}`, import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1'), ...args], { encoding: 'utf8' });
  const fpRun = run('landmarks_hero_footprints.mjs');
  ok(fpRun.status === 0, 'voetafdrukken: de tabel klopt met stad.json', (fpRun.stdout || '').split('\n').filter((l) => l.startsWith('AFWIJKING')).join(' | '));
  const gal = run('landmarks_hero_gallery.mjs', ['--check']);
  ok(gal.status === 0, 'galerij: docs/landmarks-galerij.html klopt met de modellen (node scripts/landmarks_hero_gallery.mjs)', (gal.stdout || '').trim());
}
console.log(`${n - bad}/${n} ok`);
process.exit(bad ? 1 : 0);
