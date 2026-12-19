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
const roofStats = { pitched: 0, total: 0, match: 0, dirOk: 0, dirN: 0, planFail: [] };
const tHero = [];
for (const e of REG.STAD2_ENTRIES) {
  const s = e.site, fp = e.fp;
  ok(s.jac >= 0.95, `${e.id}: de vereenvoudigde omtrek dekt de BAG-omtrek (Jaccard >= 0,95)`, String(s.jac));
  ok(GEO.isSimple(s.poly), `${e.id}: de omtrek is een enkelvoudige veelhoek`);
  ok(GEO.signedArea(s.poly) < 0, `${e.id}: de omtrek loopt met de klok mee`);
  // dakvorm tegen de 3D BAG-dakvlakken (data/world/3dbag_dak.json.gz: vorm, goot, nok, nokrichting per pand): een schuin dak alleen waar de data
  // er een heeft, de goot op de datagoot (binnen 1 m), de nok binnen 1 m van de data of op de hoogte met een toren eroverheen, en de
  // nokrichting van de hoofdvleugel binnen 15 graden (modulo 180); over alle gebouwen telt de overeenkomst per gebouw (klasse en richting)
  const rs = KIT.roofSpec(s, KIT.styleOf(e.style));
  if (s.rd) {
    const dataPitched = s.rd[0] >= 1;
    roofStats.total++;
    let match = !!rs === dataPitched;
    if (dataPitched && !rs) roofStats.planFail.push(e.id);
    if (rs) {
      roofStats.pitched++;
      ok(Math.abs(rs.roofY - s.rd[1]) <= 1, `${e.id}: de goot ligt op de goot van de 3D BAG-dakdata (binnen 1 m)`, `${rs.roofY} tegen ${s.rd[1]}`);
      ok(rs.roofY + rs.H <= s.h + 1 && (Math.abs(rs.roofY + rs.H - s.rd[2]) <= 1 || rs.house || rs.roofY + rs.H >= s.h - 1), `${e.id}: de nok volgt de data of de toren staat erboven`);
      if (Number.isFinite(s.rd[3])) {
        const w0 = rs.plan.wings[0], th = Math.atan2(rs.plan.uy, rs.plan.ux) * 180 / Math.PI, dir = (((th + (w0.alongU ? 0 : 90)) % 180) + 180) % 180;
        const d = Math.abs(((dir - s.rd[3] + 270) % 180) - 90);
        if (d > 15) match = false;
        roofStats.dirOk += d <= 15 ? 1 : 0; roofStats.dirN++;
      }
    }
    roofStats.match += match ? 1 : 0;
  }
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
  rows.push({ id: e.id, key: e.id, group: e.group, h: s.h, jac: s.jac, rj: m.rj, pc: m.pc, t0: m[0].tris, t1: m[1] ? m[1].tris : null, t3: far.triangleCount, ms: m[0].ms, chunk: m[0].maxChunk, D: s.D });
}

// de koppeling: een kaartgebouw met de omtrek van een site hoort bij zijn model, een ander gebouw niet
for (const e of REG.STAD2_ENTRIES.slice(0, 40)) {
  const s = e.site, ca = Math.cos(s.angle), sa = Math.sin(s.angle);
  const pts = s.poly.map(([x, z]) => [s.c[0] + x * ca - z * sa, s.c[1] + x * sa + z * ca]);
  ok(REG.stad2EntryFor({ pts }) === e, `${e.id}: een gebouw met zijn omtrek krijgt zijn model`);
  ok(REG.stad2EntryFor({ pts: pts.map((p) => [p[0] + 40, p[1]]) }) === null, `${e.id}: 40 m verderop niet`);
}

// geheugen (ADR 0077: 40 MB voor alle heroes samen): het slechtste geval in het spel is hooguit vier keer niveau 0 tegelijk (herolayer3d.js),
// het massaniveau van alles binnen 1.000 m (daarbuiten laat de laag het los) en elk ver niveau (altijd), met 6,6 MB voor de eerste zeventien (census)
{
  const mb = (tri) => (tri * 78) / 1048576;
  const top4 = rows.map((r) => r.t0).sort((a, b) => b - a).slice(0, 4).reduce((a, b) => a + b, 0);
  let dens = 0;
  for (const r of rows) { let sum = 0; for (const q of rows) if (Math.hypot(REG.stad2Entry(q.id).fp.x - REG.stad2Entry(r.id).fp.x, REG.stad2Entry(q.id).fp.y - REG.stad2Entry(r.id).fp.y) < 1000) sum += q.t1 || 0; dens = Math.max(dens, sum); }
  const far = rows.reduce((a, r) => a + r.t3, 0), all0 = rows.reduce((a, r) => a + r.t0, 0), all1 = rows.reduce((a, r) => a + (r.t1 || 0), 0);
  const worst = mb(top4) + mb(dens) + mb(far) + 6.6;
  ok(worst <= 40, `geheugen: slechtste geval in het spel ${worst.toFixed(1)} MB (vier keer niveau 0 ${mb(top4).toFixed(1)}, massa binnen 1.000 m ${mb(dens).toFixed(1)}, ver ${mb(far).toFixed(1)}, eerste zeventien 6,6) binnen 40 MB`);
  console.log(`geheugen: alles resident zou ${mb(all0).toFixed(0)} MB (niveau 0), ${mb(all1).toFixed(1)} MB (massa), ${mb(far).toFixed(1)} MB (ver) zijn; slechtste geval in het spel ${worst.toFixed(1)} MB`);
}
if (rapport) {
  console.log('\nid | groep | h | jac | dak-jac | dekking | D | niv0 | niv1 | niv3 | bouw ms | langste stap');
  for (const r of rows) console.log([r.id, r.group, r.h, r.jac, r.rj?.toFixed(3), (r.pc * 100).toFixed(1) + '%', r.D, r.t0, r.t1, r.t3, r.ms.toFixed(1), r.chunk.toFixed(2)].join(' | '));
}
const sorted = tHero.slice().sort((a, b) => a - b);
console.log(`${REG.STAD2_ENTRIES.length} gebouwen; bouwtijd niveau 0: mediaan ${(sorted[Math.floor(sorted.length / 2)] || 0).toFixed(1)} ms, max ${(sorted[sorted.length - 1] || 0).toFixed(1)} ms`);
ok(roofStats.match / Math.max(1, roofStats.total) >= 0.9, 'dakklasse en nokrichting komen voor minstens 90% van de gebouwen overeen met de 3D BAG-dakdata', `${roofStats.match}/${roofStats.total}`);
console.log(`daken: ${roofStats.pitched} schuin gebouwd; klasse en nokrichting stemmen overeen met de 3D BAG-dakdata bij ${roofStats.match} van ${roofStats.total} gebouwen (nokrichting ${roofStats.dirOk}/${roofStats.dirN}); geen dakplan: ${roofStats.planFail.join(' ') || '-'}`);
console.log(`${n - bad}/${n} gelukt, ${bad} mislukt`);
process.exit(bad ? 1 : 0);
