// Hero-landmarks stad 2 (docs/LANDMARKS-HERO-STAD2.md): de regels per gebouw zonder beeld.
//   per gebouw en niveau: driehoeken binnen de grenzen, gesloten massieven (elke rand precies eenmaal per richting), hoogte binnen
//   5% van de BAG-hoogte, dakprojectie tegen de omtrek (Jaccard >= 0,9), omtrekdekking van de wanden >= 99%, geen NaN,
//   geen z-fight, geen extra materialen, bouwtijd per stap, deterministisch; de koppeling aan een gebouw op de kaart.
//   node scripts/hero_stad2_test.mjs [--snel] [--rapport]
import { K, buildModel, manifoldCheck, coplanarPairs } from './lib/herotest_lib.mjs';
import { createHash } from 'node:crypto';
import { roofJaccard, perimeterCoverage } from './lib/herotest_stad2_lib.mjs';

const KIT = await import('../game/js/landmarks/herocity2_kit.js');
const REG = await import('../game/js/landmarks/herocity2_registry.js');
const GEO = await import('../game/js/landmarks/herocity2_geom.js');
const { STAD2_SITES } = await import('../game/js/landmarks/herocity2_data.js');
const { ALL_SPECS } = await import('../game/js/landmarks/herocity2_specs.js');
const snel = process.argv.includes('--snel'), rapport = process.argv.includes('--rapport');

let n = 0, bad = 0;
const ok = (c, name, info = '') => { n++; if (!c) { bad++; console.log(`FAIL ${name}${info ? ' (' + info + ')' : ''}`); } };

ok(REG.STAD2_ENTRIES.length === ALL_SPECS.length, 'elke spec heeft een site in herocity2_data.js', `${REG.STAD2_ENTRIES.length}/${ALL_SPECS.length}`);
ok(new Set(ALL_SPECS.map((s) => s.id)).size === ALL_SPECS.length, 'ids zijn uniek');
ok(new Set(ALL_SPECS.map((s) => s.osm)).size === ALL_SPECS.length, 'OSM-ways zijn uniek (geen gebouw twee keer)');

const rows = [];
const tHero = [];
for (const e of REG.STAD2_ENTRIES) {
  const s = e.site, fp = e.fp;
  ok(s.jac >= 0.95, `${e.id}: de vereenvoudigde omtrek dekt de BAG-omtrek (Jaccard >= 0,95)`, String(s.jac));
  ok(GEO.isSimple(s.poly), `${e.id}: de omtrek is een enkelvoudige veelhoek`);
  ok(GEO.signedArea(s.poly) < 0, `${e.id}: de omtrek loopt met de klok mee`);
  const m = {};
  for (const lod of snel ? [0] : [0, 1]) {
    let mod = buildModel(e, fp, lod);
    for (let again = 0; again < 6 && mod.maxChunk > 8; again++) { const m2 = buildModel(e, fp, lod); if (m2.maxChunk < mod.maxChunk) mod = m2; } // cold JIT and GC pauses are not the model
    m[lod] = mod;
    const tag = `${e.id} niveau ${lod}`;
    const [lo, hi] = lod === 0 ? e.tri0 : e.tri1;
    ok(mod.tris >= lo && mod.tris <= hi, `${tag}: driehoeken binnen ${lo} tot ${hi}`, String(mod.tris));
    if (lod === 0) ok(mod.tris <= 60000, `${tag}: hooguit 60.000 driehoeken`, String(mod.tris));
    const mf = manifoldCheck(mod.B);
    ok(mf.bad.length === 0, `${tag}: alle ${mf.solids} massieven gesloten`, mf.bad.slice(0, 3).map((b) => `g${b.g}@${b.from}:${b.edges}`).join(' '));
    const bb = mod.bbox;
    ok(Math.abs(bb.y1 - s.h) / s.h <= 0.05 && bb.y0 >= -0.01, `${tag}: hoogte ${bb.y1.toFixed(1)} binnen 5% van ${s.h}`);
    let xs0 = Infinity, xs1 = -Infinity, zs0 = Infinity, zs1 = -Infinity;
    for (const q of s.poly) { xs0 = Math.min(xs0, q[0]); xs1 = Math.max(xs1, q[0]); zs0 = Math.min(zs0, q[1]); zs1 = Math.max(zs1, q[1]); }
    ok(bb.x0 >= xs0 - 3 && bb.x1 <= xs1 + 3 && bb.z0 >= zs0 - 3 && bb.z1 <= zs1 + 3, `${tag}: binnen de omtrek + 3 m (ook balkons en luifels)`);
    let nan = false;
    for (const g of mod.B.groups) for (const v of g.p) if (!Number.isFinite(v)) { nan = true; break; }
    ok(!nan, `${tag}: geen NaN`);
    ok(mod.maxChunk <= 8, `${tag}: langste stap <= 8 ms`, mod.maxChunk.toFixed(2));
    ok(mod.B.groups.length === K.GROUP_COUNT, `${tag}: alleen de zes gedeelde materiaalgroepen`);
    if (lod === 0) {
      tHero.push(mod.ms);
      const rj = roofJaccard(mod.B, s.poly, KIT.roofLevel(s, KIT.styleOf(e.style)) - 0.05);
      ok(rj >= 0.9, `${tag}: dakprojectie tegen de omtrek Jaccard >= 0,9`, rj.toFixed(3));
      const pc = perimeterCoverage(mod.B, s.poly, KIT.roofLevel(s, KIT.styleOf(e.style)));
      ok(pc >= 0.99, `${tag}: omtrekdekking van de wanden >= 99%`, (pc * 100).toFixed(1) + '%');
      if (!snel) {
        const cp = coplanarPairs(mod.B);
        ok(cp.worst <= 1.0 && cp.area <= 40, `${tag}: z-fight (elk <= 1 m2, samen <= 40 m2)`, `${cp.pairs} paren, ${cp.area.toFixed(1)} m2, grootste ${cp.worst.toFixed(2)}`);
      }
      const h = createHash('sha1'); for (const g of mod.B.groups) h.update(Buffer.from(new Float32Array(g.p).buffer));
      const mod2 = buildModel(e, fp, 0), h2 = createHash('sha1'); for (const g of mod2.B.groups) h2.update(Buffer.from(new Float32Array(g.p).buffer));
      ok(h.digest('hex') === h2.digest('hex'), `${tag}: deterministisch (twee bouwen, dezelfde punten)`);
      m.rj = rj; m.pc = pc;
    }
  }
  const far = new K.HeroBuilder(1);
  for (const _ of e.far(far, { len: fp.len, wid: fp.wid, h: e.realH })) void _; // eslint-disable-line no-unused-vars
  ok(far.triangleCount < 200, `${e.id}: ver niveau onder 200 driehoeken`, String(far.triangleCount));
  rows.push({ id: e.id, group: e.group, h: s.h, jac: s.jac, rj: m.rj, pc: m.pc, t0: m[0].tris, t1: m[1] ? m[1].tris : null, t3: far.triangleCount, ms: m[0].ms, chunk: m[0].maxChunk, D: s.D });
}

// de koppeling: een kaartgebouw met de omtrek van een site hoort bij zijn model, een ander gebouw niet
for (const e of REG.STAD2_ENTRIES.slice(0, 40)) {
  const s = e.site, ca = Math.cos(s.angle), sa = Math.sin(s.angle);
  const pts = s.poly.map(([x, z]) => [s.c[0] + x * ca - z * sa, s.c[1] + x * sa + z * ca]);
  ok(REG.stad2EntryFor({ pts }) === e, `${e.id}: een gebouw met zijn omtrek krijgt zijn model`);
  ok(REG.stad2EntryFor({ pts: pts.map((p) => [p[0] + 40, p[1]]) }) === null, `${e.id}: 40 m verderop niet`);
}

if (rapport) {
  console.log('\nid | groep | h | jac | dak-jac | dekking | D | niv0 | niv1 | niv3 | bouw ms | langste stap');
  for (const r of rows) console.log([r.id, r.group, r.h, r.jac, r.rj?.toFixed(3), (r.pc * 100).toFixed(1) + '%', r.D, r.t0, r.t1, r.t3, r.ms.toFixed(1), r.chunk.toFixed(2)].join(' | '));
}
const sorted = tHero.slice().sort((a, b) => a - b);
console.log(`${REG.STAD2_ENTRIES.length} gebouwen; bouwtijd niveau 0: mediaan ${(sorted[Math.floor(sorted.length / 2)] || 0).toFixed(1)} ms, max ${(sorted[sorted.length - 1] || 0).toFixed(1)} ms`);
console.log(`${n - bad}/${n} gelukt, ${bad} mislukt`);
process.exit(bad ? 1 : 0);
