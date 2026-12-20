// Forum Groningen op zijn echte vorm (docs/MODELGATEN-19-12.md, docs/FORUM-VORM.html): het heromodel (game/js/landmarks/forum.js) tegen
// de BAG-omtrek van pand 0014100022188313 (scripts/lib/hero_bag_footprints.json) en de 3D BAG-hoogte. Puur node, geen GPU.
//   - bovenaanzicht van het model tegen de BAG-omtrek: Jaccard >= 0,9 (niveau 0, 1 en ver);
//   - de hoogte: de top van het dak binnen 5% van de 3D BAG (hmax - maaiveld = 49,1 m) en van realH;
//   - de overstek: op de begane grond staat het model minstens 3 m binnen de omtrek aan de plein- en westkant;
//   - geen gaten: zijkantdekking 100% (binnen 99%), geen ontbrekend gevelvlak, alle massieven gesloten, niets zwevend;
//   - deterministisch: twee keer bouwen geeft dezelfde punten (Samen spelen: elke speler bouwt hetzelfde).
//   node scripts/forum_vorm_test.mjs
import './node3d.mjs';
import fs from 'node:fs';

const L = await import('./lib/modelgaten_lib.mjs');
const H = await import('./lib/herotest_lib.mjs');
const { forumOutline } = await import('../game/js/landmarks/forum.js');
let n = 0, bad = 0;
const ok = (c, name, info = '') => { n++; if (!c) { bad++; console.log(`FAIL ${name}${info ? ' (' + info + ')' : ''}`); } };

const BAG_TOP = 52.87 - 3.81; // 3D BAG v20250903, pand 0014100022188313: b3_h_max - b3_h_maaiveld (data/world/3dbag.json)
const fp = H.F.HERO_FOOTPRINTS.find((f) => f.entry === 'forum');
const entry = H.R.heroEntry('forum');
const bag = JSON.parse(fs.readFileSync(new URL('./lib/hero_bag_footprints.json', import.meta.url), 'utf8')).footprints.find((b) => b.entry === 'forum');
ok(bag && bag.ref_bag === '0014100022188313', 'de BAG-omtrek is die van pand 0014100022188313', bag && bag.ref_bag);
const ring = L.toLocal(bag.pts, fp);
const P = { len: fp.len, wid: fp.wid, h: entry.realH };

// de omtrek in de module is de BAG-omtrek (in het lokale vlak)
{
  const O = forumOutline(P);
  const T = new Float32Array(O.length * 9);
  // een plat vlak van de omtrek als driehoeken (waaier vanuit het midden) om de Jaccard-meting te hergebruiken
  const c = O.reduce((s, p) => [s[0] + p[0] / O.length, s[1] + p[1] / O.length], [0, 0]);
  O.forEach((p, i) => { const q = O[(i + 1) % O.length]; T.set([c[0], 5, c[1], p[0], 5, p[1], q[0], 5, q[1]], i * 9); });
  const j = L.planJaccard(T, ring);
  ok(j.jaccard >= 0.97, 'de omtrek in forum.js is de BAG-omtrek', j.jaccard.toFixed(3));
}

const builds = {};
for (const lod of [0, 1, 3]) {
  let B;
  if (lod === 3) { B = new H.K.HeroBuilder(1); for (const _ of entry.far(B, P)) void _; } else B = H.buildModel(entry, fp, lod).B;
  const { P: T, solids } = L.fromBuilder(B);
  builds[lod] = T;
  const j = L.planJaccard(T, ring);
  ok(j.jaccard >= 0.9, `niveau ${lod}: bovenaanzicht ~ BAG-omtrek (Jaccard >= 0,9)`, `${j.jaccard.toFixed(3)}, alleen model ${j.modelOnly.toFixed(0)} m2, alleen BAG ${j.ringOnly.toFixed(0)} m2`);
  const top = L.topOf(T);
  // het dak zelf (zonder de glazen borstwering van het dakterras): het hoogste punt van de dakrand
  ok(Math.abs(top - BAG_TOP) / BAG_TOP <= 0.05, `niveau ${lod}: hoogte binnen 5% van de 3D BAG (${BAG_TOP.toFixed(1)} m)`, top.toFixed(1));
  ok(Math.abs(top - entry.realH) / entry.realH <= 0.05, `niveau ${lod}: hoogte binnen 5% van realH`, top.toFixed(1));
  const m = L.measureModel(T, ring, { solids });
  ok(m.coverage >= 0.99 && m.missingFaces === 0, `niveau ${lod}: geen open zijkanten`, `dekking ${(m.coverage * 100).toFixed(2)}%, ${m.missingFaces} ontbrekende vlakken`);
  ok(m.openSolids === 0 && m.openEdges === 0, `niveau ${lod}: alle massieven gesloten`, `${m.openSolids} open`);
  ok(m.floating === 0, `niveau ${lod}: niets zwevend`, m.floating);
  ok(m.duplicates === 0, `niveau ${lod}: geen dubbele vlakken`, m.duplicates);
  if (lod !== 3) ok(H.manifoldCheck(B).bad.length === 0, `niveau ${lod}: manifold (herotest)`);
  if (lod === 0) {
    // de overstek: op 2 m hoogte ligt de gevel aan de zuid- (+z) en westkant minstens 3 m binnen de omtrek, op 20 m niet
    const bvh = L.makeBVH(T);
    const depthAt = (x, y, z, d) => { const r = L.rayHit(bvh, [x - d[0] * 20, y, z - d[2] * 20], d, 60); return r ? r.t - 20 : null; };
    let zMax = -Infinity, xMin = Infinity;
    for (const p of ring) { zMax = Math.max(zMax, p[1]); xMin = Math.min(xMin, p[0]); }
    const south2 = depthAt(10, 2, zMax, [0, 0, -1]), south20 = depthAt(10, 20, zMax, [0, 0, -1]);
    ok(south2 !== null && south20 !== null && south2 - south20 >= 3, 'overstek boven het plein (zuidkant): de begane grond ligt >= 3 m terug', `${south2 && south2.toFixed(1)} tegen ${south20 && south20.toFixed(1)}`);
    const west2 = depthAt(xMin, 2, -2, [1, 0, 0]), west20 = depthAt(xMin, 20, -2, [1, 0, 0]);
    ok(west2 !== null && west20 !== null && west2 - west20 >= 3, 'overstek aan de westkant (naar de Martinitoren)', `${west2 && west2.toFixed(1)} tegen ${west20 && west20.toFixed(1)}`);
    // het dak loopt op van west naar oost (de hellende kroon) en het dakterras ligt aan de hoge kant
    const roofW = L.rayHit(bvh, [xMin + 12, 1e4, 0], [0, -1, 0]), roofE = L.rayHit(bvh, [-xMin - 14, 1e4, 4], [0, -1, 0]);
    ok(roofW && roofE && 1e4 - roofE.t > 1e4 - roofW.t + 1.5, 'het dak loopt op naar het oosten', roofW && roofE && `${(1e4 - roofW.t).toFixed(1)} -> ${(1e4 - roofE.t).toFixed(1)}`);
    // driehoeken binnen de begrenzing van ADR 0077
    ok(T.length / 9 >= entry.tri0[0] && T.length / 9 <= entry.tri0[1], 'niveau 0 binnen de begrenzing van ADR 0077', T.length / 9);
  }
  if (lod === 1) ok(T.length / 9 >= entry.tri1[0] && T.length / 9 <= entry.tri1[1], 'niveau 1 binnen de begrenzing', T.length / 9);
  if (lod === 3) ok(T.length / 9 < 200, 'verre niveau < 200 driehoeken', T.length / 9);
  console.log(`niveau ${lod}: ${T.length / 9} driehoeken, Jaccard ${j.jaccard.toFixed(3)}, top ${top.toFixed(1)} m, dekking ${(m.coverage * 100).toFixed(2)}%`);
}
// deterministisch
{
  const again = L.fromBuilder(H.buildModel(entry, fp, 0).B).P;
  ok(again.length === builds[0].length && again.every((v, i) => v === builds[0][i]), 'deterministisch (twee keer bouwen, dezelfde punten)');
}
console.log(`${n - bad}/${n} ok`);
process.exit(bad ? 1 : 0);
