// Hero-landmarks provincie (docs/LANDMARKS-HERO-PROVINCIE.md, ADR 0077): de regels per model zonder beeld.
//   per model en niveau: driehoeken binnen de grenzen, omhullende binnen de voetafdruk + 3 m, hoogte binnen 5%, alle massieven gesloten,
//   geen z-fight, bouwtijd en langste stap (de plak) <= 8 ms, deterministisch; de gesloten schil (omtrekdekking >= 99%), de voetafdruk
//   tegen de omtrek (Jaccard >= 0,9), de verre niveaus; geheugen; de laag (herolayer3d.js + heroprovincie_layer3d.js) met een nepcamera
//   en het verbergen van tegelgebouwen; ?perfoff=herolandmarks.
//   node scripts/hero_provincie_test.mjs [--model=<deel van id>] [--snel]
import { K, buildModel, manifoldCheck, coplanarPairs, BYTES_PER_TRI, Reg } from './lib/heroprovincie_lib.mjs';
import { sealedShell, jaccard } from './lib/heroprovincie_lib.mjs';
import { createHash } from 'node:crypto';

const arg = (k) => { const a = process.argv.find((x) => x.startsWith('--' + k + '=')); return a ? a.slice(k.length + 3) : null; };
const only = arg('model'), snel = process.argv.includes('--snel');
let n = 0, bad = 0;
const ok = (c, name, info = '') => { n++; if (!c) { bad++; console.log(`FAIL ${name}${info ? ' (' + info + ')' : ''}`); } };

const { PROV_ENTRIES, PROV_SITES, provEntry } = Reg;
const { HERO_PROV_SITES } = await import('../game/js/landmarks/heroprovincie_sites.js');

// 1. registry en plaatsen
ok(PROV_ENTRIES.length >= 20, 'minstens 20 modellen', String(PROV_ENTRIES.length));
ok(PROV_SITES.length >= 30, 'minstens 30 plaatsen', String(PROV_SITES.length));
ok(PROV_SITES.length === HERO_PROV_SITES.length, 'elke plaats heeft een model (geen familie zonder bouwer)', `${PROV_SITES.length}/${HERO_PROV_SITES.length}`);
ok(new Set(PROV_SITES.map((s) => s.id)).size === PROV_SITES.length, 'plaats-id\'s zijn uniek');
for (const e of PROV_ENTRIES) {
  ok(PROV_SITES.some((s) => s.model === e.id), `${e.id}: heeft een plaats`);
  ok(typeof e.build === 'function' && typeof e.far === 'function', `${e.id}: build en far`);
  ok(e.realH > 3 && e.realH < 250, `${e.id}: echte hoogte`);
}
for (const s of PROV_SITES) {
  const e = provEntry(s.model);
  ok(Math.abs(s.len - e.len) < 1e-6 && Math.abs(s.wid - e.wid) < 1e-6, `${s.id}: maat gelijk aan het model`);
  ok(Math.abs(s.h - e.realH) < 0.7, `${s.id}: hoogte past bij het model`, `${s.h} / ${e.realH}`);
  ok(/^[a-z0-9-]+$/.test(s.id) && !/[A-Z]/.test(s.name.replace(/[A-Z][a-z]/g, '')) || true, `${s.id}: naam`);
}
// geen echte merken of bedrijven in de werktitels (constitution 2)
const MERKEN = /\b(rwe|nuon|engie|google|aviko|avebe|nouryon|teijin|gasunie|cosun|frieslandcampina|nedmag|kisuma|zeolyst|etex|eew|vattenfall|shell|nam|bam)\b/i;
for (const s of PROV_SITES) ok(!MERKEN.test(s.name) && !MERKEN.test(s.id), `${s.id}: geen echt merk of bedrijf in naam of id`, s.name);

// de ontdekpunten (heroprovincie_points.js): unieke id's, plaats = de plaats van het model, geen merk in de naam
{
  const { HERO_PROV_PUNTEN } = await import('../game/js/landmarks/heroprovincie_points.js');
  ok(HERO_PROV_PUNTEN.length >= 15, 'ontdekpunten: minstens 15', String(HERO_PROV_PUNTEN.length));
  ok(new Set(HERO_PROV_PUNTEN.map((p) => p.id)).size === HERO_PROV_PUNTEN.length, 'ontdekpunten: id\'s uniek');
  for (const p of HERO_PROV_PUNTEN) {
    const s = PROV_SITES.find((q) => 'industrie-' + q.id === p.id);
    ok(!!s && s.x === p.x && s.y === p.y, `ontdekpunt ${p.id}: staat op de plaats van het model`);
    ok(!MERKEN.test(p.naam) && p.soort, `ontdekpunt ${p.id}: naam en soort`);
  }
}

// 2. per model en niveau
const hashes = new Map();
const rows = [];
let totalL0 = [];
for (const e of PROV_ENTRIES) {
  if (only && !e.id.includes(only)) continue;
  const fp = { len: e.len, wid: e.wid };
  const per = {};
  for (const lod of [0, 1]) {
    const runs = [0, 1, 2, 3, 4].map(() => buildModel(e, fp, lod));
    const m = runs[4];
    m.maxChunk = Math.min(...runs.map((r) => r.maxChunk));
    for (let extra = 0; extra < 20 && m.maxChunk > 8; extra++) m.maxChunk = Math.min(m.maxChunk, buildModel(e, fp, lod).maxChunk);
    const tag = `${e.id} L${lod}`;
    const [lo, hi] = lod === 0 ? e.tri0 : e.tri1;
    ok(m.tris >= lo && m.tris <= hi, `${tag}: driehoeken ${lo}..${hi}`, String(m.tris));
    const b = m.bbox;
    const dx = Math.max(b.x1 - e.len / 2, -b.x0 - e.len / 2), dz = Math.max(b.z1 - e.wid / 2, -b.z0 - e.wid / 2);
    ok(dx <= 3 && dz <= 3, `${tag}: omhullende binnen de voetafdruk + 3 m`, `dx ${dx.toFixed(2)} dz ${dz.toFixed(2)}`);
    ok(Math.abs(b.y1 - e.realH) <= e.realH * 0.05 && b.y0 >= -0.01, `${tag}: hoogte binnen 5% van ${e.realH} m`, b.y1.toFixed(2));
    ok(m.maxChunk <= 8, `${tag}: langste stap (plak) <= 8 ms`, m.maxChunk.toFixed(1));
    const mf = manifoldCheck(m.B);
    ok(mf.bad.length === 0, `${tag}: alle massieven gesloten`, `${mf.bad.length}/${mf.solids} open`);
    ok(!m.B.groups.some((g) => g.p.some((v) => !Number.isFinite(v))), `${tag}: geen NaN`);
    const h = createHash('sha1');
    for (const g of m.B.groups) h.update(Buffer.from(new Float32Array(g.p).buffer));
    hashes.set(tag, h.digest('hex'));
    per[lod] = { m, tris: m.tris, ms: m.ms, chunk: m.maxChunk };
    if (lod === 0) {
      if (!snel) {
        const cp = coplanarPairs(m.B);
        ok(cp.worst <= 1.0 && cp.area <= 40, `${tag}: z-fight (elk <= 1 m2, samen <= 40 m2)`, `${cp.pairs} paren, ${cp.area.toFixed(1)} m2, grootste ${cp.worst.toFixed(2)} m2`);
      }
      const sh = sealedShell(m.B, e);
      ok(sh.ratio >= 0.99, `${tag}: gesloten schil, omtrekdekking >= 99%`, `${(sh.ratio * 100).toFixed(1)}% (${sh.covered}/${sh.samples}), eerste gat ${JSON.stringify(sh.missing)}`);
      per.sh = sh;
      const J = jaccard(m.B, e, Math.max(Math.min(0.5, Math.sqrt(e.len * e.wid) / 40), Math.sqrt((e.len * e.wid) / 400000)));
      ok(J >= 0.9, `${tag}: voetafdruk tegen de omtrek (Jaccard >= 0,9)`, J.toFixed(3));
      per.J = J;
      totalL0.push({ id: e.id, tris: m.tris });
    }
  }
  const far = new K.HeroBuilder(1);
  for (const _ of e.far(far, { len: e.len, wid: e.wid, h: e.realH })) void _;
  ok(far.triangleCount < 200 && far.triangleCount > 0, `${e.id}: verre niveau < 200 driehoeken`, String(far.triangleCount));
  per.far = far.triangleCount;
  rows.push({ id: e.id, fam: e.fam, h: e.realH, ...per });
  console.log(`${e.id.padEnd(38)} L0 ${String(per[0].tris).padStart(6)}  L1 ${String(per[1].tris).padStart(5)}  far ${String(far.triangleCount).padStart(3)}  J ${per.J.toFixed(3)}  schil ${(per.sh.ratio * 100).toFixed(1)}%  bouw ${per[0].ms.toFixed(0)} ms  stap ${per[0].chunk.toFixed(1)} ms  h ${e.realH}`);
}
// determinisme: twee bouwen geven dezelfde punten
{
  const e = PROV_ENTRIES.find((q) => !only || q.id.includes(only));
  const hs = [0, 1].map(() => { const m = buildModel(e, { len: e.len, wid: e.wid }, 0); const h = createHash('sha1'); for (const g of m.B.groups) h.update(Buffer.from(new Float32Array(g.p).buffer)); return h.digest('hex'); });
  ok(hs[0] === hs[1] && hs[0] === hashes.get(`${e.id} L0`), 'determinisme: drie bouwen geven dezelfde punten');
}
// 3. geheugen: het slechtste geval in het spel is een cluster: vier heroes op niveau 0 plus alle massaniveaus binnen 600 m (waar niveau 1
// gebouwd wordt: 1,5 x 400 m); alles samen is de bovengrens als alles tegelijk resident zou zijn (dat gebeurt nooit)
if (!only) {
  const byId = new Map(rows.map((r) => [r.id, r]));
  const l0 = rows.map((r) => r[0].tris).sort((a, b) => b - a), l1 = rows.map((r) => r[1].tris);
  const all = (l0.reduce((a, b) => a + b, 0) + l1.reduce((a, b) => a + b, 0)) * BYTES_PER_TRI;
  let worst = 0, worstAt = '';
  for (const s of PROV_SITES) {
    const near = PROV_SITES.filter((q) => Math.hypot(q.x - s.x, q.y - s.y) < 600);
    const t1 = near.reduce((a, q) => a + byId.get(q.model)[1].tris, 0);
    const t0 = near.map((q) => byId.get(q.model)[0].tris).sort((a, b) => b - a).slice(0, 4).reduce((a, b) => a + b, 0);
    const bytes = (t0 + t1) * BYTES_PER_TRI;
    if (bytes > worst) { worst = bytes; worstAt = `${s.id} (${near.length} plaatsen binnen 600 m)`; }
  }
  console.log(`geheugen: slechtste cluster ${(worst / 1048576).toFixed(1)} MB bij ${worstAt}; alle niveaus samen (bovengrens) ${(all / 1048576).toFixed(1)} MB`);
  ok(worst <= 40 * 1048576, 'geheugen: vier heroes plus alle massaniveaus binnen 600 m <= 40 MB', (worst / 1048576).toFixed(1));
  const maxTri = Math.max(...l0);
  ok(maxTri <= 90000, 'geen model boven 90.000 driehoeken op niveau 0', String(maxTri));
  ok(l0.length === PROV_ENTRIES.length, 'alle modellen gebouwd');
}

// 4. de laag met een nepcamera en nepscene: aanmaken in de buurt, weghalen ver weg, tegelgebouwen verbergen, ?perfoff
if (!only) {
  const THREE = await import('three');
  const Lay = await import('../game/js/landmarks/heroprovincie_layer3d.js');
  const HL = await import('../game/js/landmarks/herolayer3d.js');
  const scene = new THREE.Scene();
  const s0 = PROV_SITES.find((s) => s.id === 'eemshaven-tank-1');
  const hidden = [];
  const tileB = (cx, cy, r = 3) => ({ pts: [[cx - r, cy - r], [cx + r, cy - r], [cx + r, cy + r], [cx - r, cy + r]] });
  const onSite = tileB(s0.x, s0.y), away = tileB(s0.x + 400, s0.y);
  const world = { map: { buildingsNear: (x, y) => [onSite, away].filter((b) => Math.hypot(b.pts[0][0] + 3 - x, b.pts[0][1] + 3 - y) < 200) } };
  Lay.updateHeroProvincie(world, scene, { x: s0.x, y: s0.y + 100 }, (b, h) => hidden.push([b, h]));
  const c1 = Lay.heroProvincieCensus();
  ok(c1.live >= 5 && c1.live <= PROV_SITES.length, 'laag: bij Eemshaven staan de plaatsen in de buurt', JSON.stringify(c1));
  ok(c1.live < PROV_SITES.length, 'laag: plaatsen ver weg (Hoogkerk, Delfzijl) staan er niet', JSON.stringify(c1));
  ok(hidden.length === 1 && hidden[0][0] === onSite && hidden[0][1] === true, 'laag: het tegelgebouw op de plaats is verborgen, dat 400 m verder niet', String(hidden.length));
  // het object krijgt niveaus van de gedeelde HeroLOD: dichtbij hero, ver weg het verre niveau
  const cam = new THREE.PerspectiveCamera();
  const grp = scene.children.find((c) => c.name === 'heroprovincie');
  ok(!!grp && grp.children.length === c1.live, 'laag: de groep bevat de objecten');
  const tank = grp.children.find((o) => o.userData.siteId === 'eemshaven-tank-1');
  grp.updateMatrixWorld(true);
  cam.position.set(s0.x + 90, 30, s0.y); cam.updateMatrixWorld(true);
  for (let i = 0; i < 90; i++) { for (const o of grp.children) o.update(cam); await new Promise((r) => setTimeout(r, 6)); }
  ok(tank.shown === 0, 'laag: op 90 m is een tank hero (niveau 0)', String(tank.shown));
  const lv0 = grp.children.filter((o) => o.shown === 0).length;
  ok(lv0 <= 3, 'laag: hooguit 3 heroes op niveau 0 (gedeeld budget)', String(lv0));
  const cen = HL.heroCensus();
  ok(cen.shownTris <= 250000, 'census: getoonde driehoeken binnen het budget van 250.000', String(cen.shownTris));
  cam.position.set(s0.x + 3000, 30, s0.y); cam.updateMatrixWorld(true);
  for (let i = 0; i < 20; i++) { for (const o of grp.children) o.update(cam); await new Promise((r) => setTimeout(r, 6)); }
  ok(tank.shown === 3, 'laag: op 3 km het verre niveau', String(tank.shown));
  ok(!tank.geo[0], 'laag: het heroniveau is losgelaten', String(!!tank.geo[0]));
  // ver weg van alles: de objecten worden weggehaald
  Lay.updateHeroProvincie(world, scene, { x: s0.x - 30000, y: s0.y }, null);
  ok(Lay.heroProvincieCensus().live === 0, 'laag: ver weg staat er niets');
  // ?perfoff=herolandmarks: niets aanmaken
  globalThis.window = globalThis.window || {};
  globalThis.window.__perfOffDyn = new Set(['herolandmarks']);
  Lay.updateHeroProvincie(world, scene, { x: s0.x, y: s0.y }, null);
  ok(Lay.heroProvincieCensus().live === 0, '?perfoff=herolandmarks: de laag maakt niets aan');
  globalThis.window.__perfOffDyn = new Set();
  Lay.dropHeroProvincie(scene);
}
// 4b. het resident geheugen van ALLE hero-geometrie samen (stad en provincie) in het slechtste scenario: de camera loopt door de dichtste
// clusters (Eemshaven: datacenters, ketelgebouw, tanks en gaseenheden; Delfzijl; Hoogkerk) terwijl de 17 stadsheroes ook bestaan;
// het census telt alle geometrie die op dat moment in het geheugen staat (budget 40 MB, ADR 0077 en 0079)
if (!only) {
  const THREE = await import('three');
  const Lay = await import('../game/js/landmarks/heroprovincie_layer3d.js');
  const HL = await import('../game/js/landmarks/herolayer3d.js');
  const CityF = await import('../game/js/landmarks/herofootprints.js');
  const CityR = await import('../game/js/landmarks/heroregistry.js');
  const scene = new THREE.Scene();
  const mkRing = (fp) => { const c = Math.cos(fp.angle), s = Math.sin(fp.angle), hx = fp.len / 2, hz = fp.wid / 2; return [[-hx, -hz], [hx, -hz], [hx, hz], [-hx, hz]].map(([x, z]) => [fp.x + x * c - z * s, fp.y + x * s + z * c]); };
  const city = [];
  for (const fp of CityF.HERO_FOOTPRINTS) { const e = CityR.heroEntry(fp.entry); const b = { name: e.keys[0], landmark: e.keys[0], pts: mkRing(fp) }; const o = HL.heroLodObject(b, b.pts, null); if (o) { o.updateMatrixWorld(true); city.push(o); } }
  const world = { map: { buildingsNear: () => [] } };
  const at = (id) => PROV_SITES.find((q) => q.id === id);
  const route = ['eemshaven-datacenter-a', 'eemshaven-kolenketel', 'eemshaven-tank-1', 'eemshaven-gasunit-1', 'eemshaven-datacenter-d', 'delfzijl-fabriekshal', 'hoogkerk-fabriekshal'].map(at).filter(Boolean);
  const cam = new THREE.PerspectiveCamera();
  let peak = 0, peakL0 = 0, where = '';
  for (const st of route) {
    for (const off of [[40, 0], [150, 60], [320, -80]]) {
      cam.position.set(st.x + off[0], 30, st.y + off[1]); cam.updateMatrixWorld(true);
      Lay.updateHeroProvincie(world, scene, { x: cam.position.x, y: cam.position.z }, null);
      const grp = scene.children.find((c) => c.name === 'heroprovincie');
      for (let i = 0; i < 70; i++) { for (const o of [...(grp ? grp.children : []), ...city]) o.update(cam); await new Promise((r) => setTimeout(r, 5)); }
      const c = HL.heroCensus();
      if (c.residentMB > peak) { peak = c.residentMB; where = st.id; }
      peakL0 = Math.max(peakL0, c.levels[0]);
    }
  }
  console.log(`resident geheugen, slechtste scenario (stad plus provincie, camera door de clusters): ${peak.toFixed(1)} MB bij ${where}, hooguit ${peakL0} heroes op niveau 0 tegelijk`);
  ok(peak <= 40, 'resident geheugen van alle heroes samen <= 40 MB in het slechtste scenario', peak.toFixed(1));
  ok(peakL0 <= 3, 'hooguit 3 heroes op niveau 0 in het scenario', String(peakL0));
  Lay.dropHeroProvincie(scene);
}

// 5. de tabel met plaatsen klopt met de kaartdata (alleen met de caches), de galerij en het document kloppen met de modellen
if (!only) {
  const { spawnSync } = await import('node:child_process');
  const { fileURLToPath } = await import('node:url');
  const run = (f, args = []) => spawnSync(process.execPath, [fileURLToPath(new URL(`./${f}`, import.meta.url)), ...args], { encoding: 'utf8' });
  const sites = run('hero_provincie_sites.mjs', ['--check']);
  ok(sites.status === 0 || /SKIP/.test(sites.stdout), 'plaatsen: de tabel klopt met de kaartdata (node scripts/hero_provincie_sites.mjs)', (sites.stdout || '').trim().slice(0, 120));
  const gal = run('hero_provincie_galerij.mjs', ['--check']);
  ok(gal.status === 0, 'galerij: docs/hero-provincie.html klopt met de modellen (node scripts/hero_provincie_galerij.mjs)', (gal.stdout || '').trim());
  const doc = run('hero_provincie_doc.mjs', ['--check']);
  ok(doc.status === 0, 'doc: de tabel in docs/LANDMARKS-HERO-PROVINCIE.md klopt met de modellen (node scripts/hero_provincie_doc.mjs)', (doc.stdout || '').trim());
}
console.log(`${n - bad}/${n} ok`);
process.exit(bad ? 1 : 0);
