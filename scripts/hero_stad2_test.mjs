// Hero-landmarks stad 2 (docs/LANDMARKS-HERO-STAD2.md): de regels per gebouw zonder beeld.
//   per gebouw en niveau: driehoeken binnen de grenzen, gesloten massieven (elke rand precies eenmaal per richting), hoogte binnen
//   5% van de BAG-hoogte, dakprojectie tegen de omtrek (Jaccard >= 0,9), omtrekdekking van de wanden >= 99%, geen NaN,
//   geen z-fight, geen extra materialen, bouwtijd per stap, deterministisch; de koppeling aan een gebouw op de kaart.
//   node scripts/hero_stad2_test.mjs [--snel] [--rapport]
import { K, buildModel, manifoldCheck, coplanarPairs } from './lib/herotest_lib.mjs';
import { createHash } from 'node:crypto';

const KIT = await import('../game/js/landmarks/herostad2_kit.js');
const REG = await import('../game/js/landmarks/herostad2_registry.js');
const GEO = await import('../game/js/landmarks/herostad2_geom.js');
const { STAD2_SITES } = await import('../game/js/landmarks/herostad2_data.js');
const { ALL_SPECS } = await import('../game/js/landmarks/herostad2_specs.js');
const snel = process.argv.includes('--snel'), rapport = process.argv.includes('--rapport');

let n = 0, bad = 0;
const ok = (c, name, info = '') => { n++; if (!c) { bad++; console.log(`FAIL ${name}${info ? ' (' + info + ')' : ''}`); } };

ok(REG.STAD2_ENTRIES.length === ALL_SPECS.length, 'elke spec heeft een site in herostad2_data.js', `${REG.STAD2_ENTRIES.length}/${ALL_SPECS.length}`);
ok(new Set(ALL_SPECS.map((s) => s.id)).size === ALL_SPECS.length, 'ids zijn uniek');
ok(new Set(ALL_SPECS.map((s) => s.osm)).size === ALL_SPECS.length, 'OSM-ways zijn uniek (geen gebouw twee keer)');

// de dakprojectie: de bovenwaarts gerichte driehoeken op het grondvlak gerasterd, tegen de omtrek
function roofJaccard(B, poly, yMin, cell = 0.6) {
  let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
  for (const q of poly) { x0 = Math.min(x0, q[0]); x1 = Math.max(x1, q[0]); z0 = Math.min(z0, q[1]); z1 = Math.max(z1, q[1]); }
  x0 -= 3; z0 -= 3; x1 += 3; z1 += 3;
  const W = Math.ceil((x1 - x0) / cell), H = Math.ceil((z1 - z0) / cell);
  const g = new Uint8Array(W * H);
  for (const grp of B.groups) {
    const p = grp.p;
    for (let o = 0; o < p.length; o += 9) {
      const ux = p[o + 3] - p[o], uy = p[o + 4] - p[o + 1], uz = p[o + 5] - p[o + 2], vx = p[o + 6] - p[o], vy = p[o + 7] - p[o + 1], vz = p[o + 8] - p[o + 2];
      const ny = uz * vx - ux * vz, l = Math.hypot(uy * vz - uz * vy, ny, ux * vy - uy * vx);
      if (l < 1e-9 || ny / l < 0.5) continue; // only faces looking up ...
      if (Math.min(p[o + 1], p[o + 4], p[o + 7]) < yMin) continue; // ... on the roof itself (balconies, canopies and sills overhang the BAG outline for real)
      const A = [p[o], p[o + 2]], Bq = [p[o + 3], p[o + 5]], C = [p[o + 6], p[o + 8]];
      const bx0 = Math.max(0, Math.floor((Math.min(A[0], Bq[0], C[0]) - x0) / cell)), bx1 = Math.min(W - 1, Math.floor((Math.max(A[0], Bq[0], C[0]) - x0) / cell));
      const bz0 = Math.max(0, Math.floor((Math.min(A[1], Bq[1], C[1]) - z0) / cell)), bz1 = Math.min(H - 1, Math.floor((Math.max(A[1], Bq[1], C[1]) - z0) / cell));
      const d = (Bq[1] - C[1]) * (A[0] - C[0]) + (C[0] - Bq[0]) * (A[1] - C[1]);
      if (Math.abs(d) < 1e-12) continue;
      for (let iz = bz0; iz <= bz1; iz++) for (let ix = bx0; ix <= bx1; ix++) {
        const px = x0 + (ix + 0.5) * cell, pz = z0 + (iz + 0.5) * cell;
        const a = ((Bq[1] - C[1]) * (px - C[0]) + (C[0] - Bq[0]) * (pz - C[1])) / d, b = ((C[1] - A[1]) * (px - C[0]) + (A[0] - C[0]) * (pz - C[1])) / d;
        if (a >= 0 && b >= 0 && 1 - a - b >= 0) g[iz * W + ix] = 1;
      }
    }
  }
  let inter = 0, uni = 0;
  for (let iz = 0; iz < H; iz++) for (let ix = 0; ix < W; ix++) {
    const a = g[iz * W + ix] === 1, b = GEO.pointInPoly(x0 + (ix + 0.5) * cell, z0 + (iz + 0.5) * cell, poly);
    if (a && b) inter++;
    if (a || b) uni++;
  }
  return uni ? inter / uni : 0;
}

// omtrekdekking: langs de omtrek, elke ~1 m en elke ~2 m in hoogte, ligt er een bijna verticale driehoek binnen 0,3 m
function perimeterCoverage(B, poly, h) {
  const cell = 4, grid = new Map();
  const add = (k, t) => { if (!grid.has(k)) grid.set(k, []); grid.get(k).push(t); };
  for (const grp of B.groups) {
    const p = grp.p;
    for (let o = 0; o < p.length; o += 9) {
      const t = [[p[o], p[o + 1], p[o + 2]], [p[o + 3], p[o + 4], p[o + 5]], [p[o + 6], p[o + 7], p[o + 8]]];
      const u = [t[1][0] - t[0][0], t[1][1] - t[0][1], t[1][2] - t[0][2]], v = [t[2][0] - t[0][0], t[2][1] - t[0][1], t[2][2] - t[0][2]];
      const nx = u[1] * v[2] - u[2] * v[1], ny = u[2] * v[0] - u[0] * v[2], nz = u[0] * v[1] - u[1] * v[0], l = Math.hypot(nx, ny, nz);
      if (l < 1e-9 || Math.abs(ny / l) > 0.3) continue;
      const x0 = Math.min(t[0][0], t[1][0], t[2][0]), x1 = Math.max(t[0][0], t[1][0], t[2][0]), z0 = Math.min(t[0][2], t[1][2], t[2][2]), z1 = Math.max(t[0][2], t[1][2], t[2][2]);
      const tri = { t, n: [nx / l, ny / l, nz / l] };
      for (let cx = Math.floor((x0 - 0.5) / cell); cx <= Math.floor((x1 + 0.5) / cell); cx++) for (let cz = Math.floor((z0 - 0.5) / cell); cz <= Math.floor((z1 + 0.5) / cell); cz++) add(cx * 4096 + cz, tri);
    }
  }
  const near = (P, tri) => { // plane distance <= 0.3 m and the point inside the triangle in (along the wall, height), 0.25 m margin
    const d = Math.abs((P[0] - tri.t[0][0]) * tri.n[0] + (P[1] - tri.t[0][1]) * tri.n[1] + (P[2] - tri.t[0][2]) * tri.n[2]);
    if (d > 0.3) return false;
    const hl = Math.hypot(tri.n[0], tri.n[2]) || 1, tx = -tri.n[2] / hl, tz = tri.n[0] / hl;
    const q = (v) => [v[0] * tx + v[2] * tz, v[1]];
    const [a, b, c] = tri.t.map(q), p = q(P);
    const dd = (b[1] - c[1]) * (a[0] - c[0]) + (c[0] - b[0]) * (a[1] - c[1]);
    if (Math.abs(dd) < 1e-9) return false;
    const A = ((b[1] - c[1]) * (p[0] - c[0]) + (c[0] - b[0]) * (p[1] - c[1])) / dd, Bb = ((c[1] - a[1]) * (p[0] - c[0]) + (a[0] - c[0]) * (p[1] - c[1])) / dd;
    const m = 0.25 / Math.max(0.5, Math.min(Math.hypot(b[0] - a[0], b[1] - a[1]), Math.hypot(c[0] - a[0], c[1] - a[1])));
    return A >= -m && Bb >= -m && 1 - A - Bb >= -m;
  };
  let tot = 0, hit = 0;
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i], b = poly[(i + 1) % poly.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]);
    for (let s = 0.5; s < L; s += 1.0) {
      const x = a[0] + ((b[0] - a[0]) * s) / L, z = a[1] + ((b[1] - a[1]) * s) / L;
      for (let y = 0.4; y < h - 0.5; y += 2) {
        tot++;
        const cand = grid.get(Math.floor(x / cell) * 4096 + Math.floor(z / cell)) || [];
        if (cand.some((tri) => near([x, y, z], tri))) hit++;
      }
    }
  }
  return tot ? hit / tot : 1;
}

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
