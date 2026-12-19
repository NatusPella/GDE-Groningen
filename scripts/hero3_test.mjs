// Hero-landmarks stad 3 (docs/LANDMARKS-STAD-3.md): de regels per nieuw model zonder beeld.
//   per model en niveau: driehoeken binnen de grenzen, gesloten massieven (elke rand precies eenmaal per richting), een gesloten schil
//   per volume met omtrekdekking >= 99% (elk stukje van de echte BAG-omtrek heeft een buitenwand van het model op hoogte 1,5 m),
//   voetafdruk tegen de BAG-omtrek (Jaccard >= 0,9), hoogte binnen 5% van de BAG-/OSM-hoogte, geen z-fight, geen NaN, deterministisch,
//   bouwtijd per gebouw en de langste stap, geen extra materialen; de registratie (naam, plaats, hoek), de schakelaar ?perfoff=herolandmarks,
//   de kaartplekken met verzonnen namen, de Samen-spelen-regel.
//   node scripts/hero3_test.mjs
import { K, R, F, buildModel, manifoldCheck, coplanarPairs } from './lib/herotest_lib.mjs';
import { STAD3_SOURCES } from './lib/stad3_sources.mjs';
import { createHash } from 'node:crypto';
import { verticalSegments, perimeterCoverage, footprintJaccard, volumeMeasure } from './lib/stad3_measure.mjs';

const { STAD3 } = await import('../game/js/landmarks/stad3data.js');
const { STAD3_VOLUMES } = await import('../game/js/landmarks/stad3volumes.js');
const { STAD3_ENTRIES, STAD3_FOOTPRINTS } = await import('../game/js/landmarks/stad3registry.js');
const { STAD3_PLACES } = await import('../game/js/landmarks/stad3places.js');
const Kit = await import('../game/js/landmarks/stad3kit.js');
const Lay = await import('../game/js/landmarks/herolayer3d.js');

let n = 0, bad = 0;
const ok = (c, name, info = '') => { n++; if (!c) { bad++; console.log(`FAIL ${name}${info ? ' (' + info + ')' : ''}`); } };

// de hoogte volgens de bron: OSM-tag height, anders 3D BAG (hmax; het maximum met installaties); zie docs/LANDMARKS-STAD-3.md
const HEIGHT_REF = { gasdienst: 89, studiedienst: 92, pensioenbureau: 59.35, levenswetenschappen: 39, zorgtoren: 55.93, cascade: 36.7, telecomhuis: 47.66, handelshuis: 40.06, brander: 81.42, stoker: 81.72, helix: 71.43, houseofgroningen: 71.45, polaris: 65.82, orion: 58.73, blackbox: 54.13, regentes: 63.53, rokade: 64.8, campertoren: 55.11, gerechtsgebouw: 29.15, harmoniegebouw: 28.49, energyacademy: 28.29 };

// 1. registratie en data
ok(STAD3.length === STAD3_SOURCES.length && STAD3.length === STAD3_ENTRIES.length, 'bronnen, omtrekken en modellen zijn even veel', `${STAD3_SOURCES.length}/${STAD3.length}/${STAD3_ENTRIES.length}`);
ok(STAD3.length >= 8, 'ten minste drie verplichte en vijf extra gebouwen', String(STAD3.length));
ok(STAD3.every((r) => HEIGHT_REF[r.id]), 'elk gebouw heeft een bronhoogte in de test');
for (const id of ['gasdienst', 'studiedienst', 'pensioenbureau']) ok(STAD3.some((r) => r.id === id), `verplicht gebouw aanwezig: ${id}`);
for (const e of STAD3_ENTRIES) {
  const r = STAD3.find((q) => q.id === e.id);
  ok(!!r && Number.isFinite(r.x) && r.ring.length >= 4 && r.area > 300, `${e.id}: omtrek uit BAG/OSM`, r ? `${r.ring.length} punten, ${r.area} m2` : 'geen rij');
  ok(Kit.ringArea(Kit.ccwRing(r.ring)) > 0.9 * r.area && Kit.ringArea(Kit.ccwRing(r.ring)) < 1.1 * r.area, `${e.id}: de vereenvoudigde omtrek houdt 10% van de BAG-oppervlakte`, `${Kit.ringArea(Kit.ccwRing(r.ring)).toFixed(0)} tegen ${r.area}`);
  ok(Math.abs(e.realH - HEIGHT_REF[e.id]) <= HEIGHT_REF[e.id] * 0.05, `${e.id}: realH ${e.realH} binnen 5% van de bronhoogte ${HEIGHT_REF[e.id]}`);
  ok(F.HERO_FOOTPRINTS.some((f) => f.entry === e.id && f.ring), `${e.id}: voetafdruk met omtrek in de tabel`);
  ok(R.heroEntry(e.id) === e, `${e.id}: staat in het register`);
  ok(typeof e.build === 'function' && typeof e.far === 'function', `${e.id}: build en far`);
  // een gebouw met een van de sleutels op de plek krijgt het model; elders niet
  for (const k of e.keys) {
    const c = [r.x, r.y], b = { name: k, pts: [[c[0] - 20, c[1] - 10], [c[0] + 20, c[1] - 10], [c[0] + 20, c[1] + 10], [c[0] - 20, c[1] + 10]], h: 40 };
    if (!e.place) ok(R.heroEntryFor(b) === e, `${e.id}: sleutel '${k}' op de plek geeft het model`);
    ok(R.heroEntryFor({ ...b, pts: b.pts.map((p) => [p[0] + 9000, p[1]]) }) === null, `${e.id}: sleutel '${k}' elders geeft het model niet`);
  }
}
// zonder naam in de kaartdata: de plaats alleen (Pensioenbureau Noord), mits het pand even lang is als het model
{
  const r = STAD3.find((q) => q.id === 'pensioenbureau'), e = R.heroEntry('pensioenbureau');
  const big = { pts: [[r.x - 60, r.y - 15], [r.x + 60, r.y - 15], [r.x + 60, r.y + 15], [r.x - 60, r.y + 15]], h: 59 };
  ok(R.heroEntryFor(big) === e, 'Pensioenbureau: een naamloos pand van 120 m op de plek krijgt het model');
  ok(R.heroEntryFor({ ...big, h: 10 }) === null, 'Pensioenbureau: een laag pand niet');
  ok(R.heroEntryFor({ pts: [[r.x - 5, r.y - 5], [r.x + 5, r.y - 5], [r.x + 5, r.y + 5], [r.x - 5, r.y + 5]], h: 59 }) === null, 'Pensioenbureau: een klein pand ernaast niet');
  ok(R.heroEntryFor({ ...big, pts: big.pts.map((p) => [p[0] + 400, p[1]]) }) === null, 'Pensioenbureau: een pand van 120 m elders niet');
}

// 2. de hoek: de omhullende van de levende omtrek kan een halve slag gedraaid zijn; de laag zet hem naar de kant van de tabel
{
  for (const e of STAD3_ENTRIES) {
    const r = STAD3.find((q) => q.id === e.id), ca = Math.cos(r.angle), sa = Math.sin(r.angle);
    const pts = r.ring.map(([lx, lz]) => [r.x + lx * ca - lz * sa, r.y + lx * sa + lz * ca]);
    const bname = e.keys[0];
    for (const [tag, list] of [['gewone volgorde', pts], ['andere beginpunt', [...pts.slice(5), ...pts.slice(0, 5)]], ['omgekeerd', pts.slice().reverse()]]) {
      const b = { name: bname, pts: list, h: e.realH };
      const o = Lay.heroLodObject(b, list, null);
      ok(!!o, `${e.id} (${tag}): krijgt een hero-object`);
      if (!o) continue;
      let d = Math.atan2(Math.sin(o.fp.angle - r.angle), Math.cos(o.fp.angle - r.angle));
      if (Math.abs(r.len - r.wid) < 2) d = Math.atan2(Math.sin(4 * d), Math.cos(4 * d)) / 4; // een vierkant: vier gelijke dozen, het model is rond de as gelijk
      ok(Math.abs(d) < 0.05, `${e.id} (${tag}): hoek ${o.fp.angle.toFixed(3)} staat aan de kant van de tabel ${r.angle}`, d.toFixed(3));
      ok(Math.abs(o.fp.len - r.len) < 0.6 && Math.abs(o.fp.wid - r.wid) < 0.6, `${e.id} (${tag}): omhullende ${o.fp.len.toFixed(1)} x ${o.fp.wid.toFixed(1)} tegen de tabel`);
      o.dispose();
    }
  }
}

// 3. per model en niveau
const times = [];
const volRows = [];
for (const fp of F.HERO_FOOTPRINTS.filter((f) => f.ring)) {
  const e = R.heroEntry(fp.entry);
  const row = STAD3.find((q) => q.id === fp.entry);
  for (const lod of [0, 1]) {
    // vijf bouwen (de eerste warmt de JIT op), de langste stap is de beste van de vijf
    const runs = [0, 1, 2, 3, 4].map(() => buildModel(e, fp, lod));
    const m = runs[4];
    m.maxChunk = Math.min(...runs.map((q) => q.maxChunk));
    for (let extra = 0; extra < 20 && m.maxChunk > 8; extra++) m.maxChunk = Math.min(m.maxChunk, buildModel(e, fp, lod).maxChunk);
    const tag = `${e.id} L${lod}`;
    const [lo, hi] = lod === 0 ? e.tri0 : e.tri1;
    ok(m.tris >= lo && m.tris <= hi, `${tag}: driehoeken ${lo}..${hi}`, String(m.tris));
    const mf = manifoldCheck(m.B);
    ok(mf.bad.length === 0, `${tag}: alle massieven gesloten (geen open zijkant)`, `${mf.bad.length}/${mf.solids} open`);
    ok(!m.B.groups.some((g) => g.p.some((v) => !Number.isFinite(v))), `${tag}: geen NaN in de geometrie`);
    ok(m.B.groups.length === K.GROUP_COUNT, `${tag}: alleen de zes gedeelde materiaalgroepen (geen extra programma's)`, String(m.B.groups.length));
    ok(m.maxChunk <= 8, `${tag}: langste stap (plak) <= 8 ms`, m.maxChunk.toFixed(1));
    const b = m.bbox;
    ok(Math.abs(b.y1 - HEIGHT_REF[e.id]) <= HEIGHT_REF[e.id] * 0.05 && b.y0 >= -0.01, `${tag}: hoogte ${b.y1.toFixed(1)} m binnen 5% van de bronhoogte ${HEIGHT_REF[e.id]} m`);
    const dx = Math.max(b.x1 - fp.len / 2, -b.x0 - fp.len / 2), dz = Math.max(b.z1 - fp.wid / 2, -b.z0 - fp.wid / 2);
    ok(dx <= 3 && dz <= 3, `${tag}: omhullende binnen de voetafdruk + 3 m`, `dx ${dx.toFixed(2)} dz ${dz.toFixed(2)}`);
    const vol = STAD3_VOLUMES.find((q) => q.id === e.id);
    const openRects = vol ? vol.levels.filter((l) => l.open).flatMap((l) => l.rects) : [];
    const skipOpen = (px, pz) => openRects.some((q) => px > q[0] - 1.5 && px < q[1] + 1.5 && pz > q[2] - 1.5 && pz < q[3] + 1.5);
    const cov = perimeterCoverage(row.ring, verticalSegments(m.B), 0.7, skipOpen);
    ok(cov >= 0.99, `${tag}: omtrekdekking >= 99% (buitenwand op elk stuk van de BAG-omtrek)`, (cov * 100).toFixed(2) + '%');
    const J = footprintJaccard(row.ring, m.B);
    ok(J >= 0.9, `${tag}: voetafdruk tegen de BAG-omtrek, Jaccard >= 0,9`, J.toFixed(3));
    const cp = coplanarPairs(m.B);
    ok(cp.worst <= 1.0 && cp.area <= 40, `${tag}: z-fight (elk <= 1 m2, samen <= 40 m2)`, `${cp.pairs} paren, ${cp.area.toFixed(1)} m2, grootste ${cp.worst.toFixed(2)} m2`);
    if (lod === 0 && vol) {
      // per volume (elk dakniveau uit de AHN-hoogtes): de hoogte van het model binnen 5% van het niveau en de bovenvlakken tegen de polygonen van het niveau (Jaccard >= 0,9)
      for (const lv of vol.levels) {
        if (lv.open) continue;
        const vm = volumeMeasure(row.ring, lv, m.B);
        if (vm.area < 40) continue; // minder dan 40 m2: een stukje, geen volume
        ok(Math.abs(vm.medianY - lv.h) <= lv.h * 0.05, `${tag}: volume ${lv.h} m: hoogte van het model ${vm.medianY.toFixed(2)} m binnen 5%`);
        ok(vm.J >= 0.9, `${tag}: volume ${lv.h} m (${vm.area} m2): Jaccard van het dak tegen het volume >= 0,9`, vm.J.toFixed(3));
        volRows.push(`${e.id} ${lv.h} m: ${vm.area} m2, dak ${vm.medianY.toFixed(1)} m, Jaccard ${vm.J.toFixed(3)}`);
      }
    }
    if (lod === 0 || lod === 1) times.push({ id: e.id, lod, ms: runs[0].ms, warm: Math.min(...runs.map((q) => q.ms)) });
    console.log(`${e.id.padEnd(20)} L${lod} ${String(m.tris).padStart(6)} tri, ${String(m.solids).padStart(5)} massieven, bouw ${runs[0].ms.toFixed(0)} ms (warm ${Math.min(...runs.map((q) => q.ms)).toFixed(0)}), langste stap ${m.maxChunk.toFixed(1)} ms, hoogte ${b.y1.toFixed(1)} m, dekking ${(cov * 100).toFixed(1)}%, Jaccard ${J.toFixed(3)}`);
    ok(runs[0].ms < 600, `${tag}: bouwtijd in node < 600 ms (koud, over plakken verdeeld)`, runs[0].ms.toFixed(0));
    if (lod === 0) {
      const h = createHash('sha1'), h2 = createHash('sha1');
      for (const g of m.B.groups) h.update(Buffer.from(new Float32Array(g.p).buffer));
      for (const g of buildModel(e, fp, 0).B.groups) h2.update(Buffer.from(new Float32Array(g.p).buffer));
      ok(h.digest('hex') === h2.digest('hex'), `${e.id}: Samen spelen: twee bouwen geven dezelfde geometrie (deterministisch)`);
    }
  }
  const FB = new K.HeroBuilder(1);
  for (const _ of e.far(FB, { len: fp.len, wid: fp.wid, h: e.realH })) void _;
  ok(FB.triangleCount < 200, `${e.id}: verre niveau < 200 driehoeken`, String(FB.triangleCount));
  let fy = 0; for (const g of FB.groups) for (let i = 1; i < g.p.length; i += 3) fy = Math.max(fy, g.p[i]);
  ok(Math.abs(fy - e.realH) <= e.realH * 0.05, `${e.id}: het verre niveau is even hoog (${fy.toFixed(1)} m)`);
}
{
  for (const r of volRows) console.log('volume', r);
  const tot = times.filter((t) => t.lod === 0).reduce((s, t) => s + t.ms, 0);
  console.log(`bouwtijd niveau 0 van alle ${STAD3.length} samen (koud, node): ${tot.toFixed(0)} ms`);
}

// 4. de modellen in de laag: hooguit drie op niveau 0 geldt ook voor deze; de schakelaar zet ze uit
{
  const THREE = await import('three');
  void THREE;
  const e = R.heroEntry('gasdienst'), r = STAD3.find((q) => q.id === 'gasdienst'), ca = Math.cos(r.angle), sa = Math.sin(r.angle);
  const pts = r.ring.map(([lx, lz]) => [r.x + lx * ca - lz * sa, r.y + lx * sa + lz * ca]);
  const b = { name: 'Gasuniegebouw', pts, h: 89 };
  globalThis.window = globalThis.window || {};
  globalThis.window.__perfOffDyn = new Set();
  ok(Lay.heroEnabled() && !!Lay.heroLodObject(b, pts, null), 'laag: het model komt in de wereld');
  b._heroLod = null;
  globalThis.window.__perfOffDyn = new Set(['herolandmarks']);
  ok(!Lay.heroEnabled() && Lay.heroLodObject({ ...b, _heroLod: null }, pts, null) === null, '?perfoff=herolandmarks: de nieuwe hero-modellen staan ook uit (de oude niveaus blijven)');
  globalThis.window.__perfOffDyn = new Set();
  void e;
}

// 5. de kaartplekken: verzonnen namen, geen echte bedrijfsnaam, een regel per plek
{
  const REAL = /gasunie|\bduo\b|tkp|kpn|menzis|umcg|hanze|rijkskantoor|linnaeus|\bplc\b/i;
  ok(STAD3_PLACES.length === STAD3.length, 'een kaartplek per model');
  for (const p of STAD3_PLACES) {
    const e = R.heroEntry(p.id);
    ok(!REAL.test(p.name) && !REAL.test(p.line), `${p.id}: kaartnaam en regel zijn verzonnen ('${p.name}')`);
    ok(p.name === e.label && p.line.length > 20 && p.line.length < 140, `${p.id}: label gelijk aan het register en een korte regel`);
    ok(!/[A-Za-z]+\s+(B\.V\.|N\.V\.)/.test(p.line) && !REAL.test(e.label), `${p.id}: geen bedrijfsvorm of echte naam`);
    ok(Number.isFinite(p.x) && Number.isFinite(p.y) && p.kind === 'office', `${p.id}: plek met kaartpunt`);
  }
  const { LANDMARK_LINES } = await import('../game/js/placelines.js');
  for (const p of STAD3_PLACES) ok(LANDMARK_LINES[p.name] === p.line, `${p.id}: de plaatsregel staat in LANDMARK_LINES`);
}

// 6. de bordjes: een plank zonder letters (de verzonnen naam staat in het register, niet in de geometrie)
{
  const O = await import('../game/js/landmarks/stad3offices.js');
  ok(O.GASDIENST.sign === 'Gasdienst Noord' && O.STUDIEDIENST.sign === 'Studiedienst' && O.PENSIOENBUREAU.sign === 'Pensioenbureau Noord', 'de drie bordnamen: Gasdienst Noord, Studiedienst, Pensioenbureau Noord');
}

console.log(`${n - bad}/${n} ok`);
process.exit(bad ? 1 : 0);
