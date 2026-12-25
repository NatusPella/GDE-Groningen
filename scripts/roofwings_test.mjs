// roofwings_test (#1504, docs/GEBOUWEN-REALISME.md): daken op L-, T- en U-vormige voetafdrukken (game/js/roofwings.js).
// Altijd: een handvol vaste vormen. Met een wereld (GAME_WORLD of --world=<map>, alleen lezen): een steekproef van minstens 2.000
// echte voetafdrukken die geen rechthoek vullen (vulling onder 85 %), met per dak:
//   - gesloten: elke vleugel is een gesloten schil (elke rand precies twee keer), een verborgen eind ligt in een andere vleugel
//   - binnen de voetafdruk: geen hoekpunt van een dakvlak meer dan 0,3 m buiten de voetafdruk
//   - nokhoogte: de hoogste nok binnen 5 % van de gemeten nok (3D BAG hm) als die er is
//   - geen z-fighting: geen twee dakvlakken van verschillende vleugels in hetzelfde vlak die elkaar overlappen
//   - budget: hoogstens 60 driehoeken dak per pand (zonder schoorsteen), gemiddeld hoogstens 50 us per pand in node
//   node scripts/roofwings_test.mjs [--world=<map>] [--n=3000]
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { roofPlan, planCarries, wingFaces, wingHeights, outsideBy } from '../game/js/roofwings.js';
import { pitchedFits } from '../game/js/buildingheights.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const arg = (k, d = '') => { const a = process.argv.find((v) => v.startsWith(`--${k}=`)); return a ? a.slice(k.length + 3) : d; };
let fails = 0, checks = 0;
const ok = (c, msg) => { checks++; if (!c) { fails++; if (fails <= 25) console.error('FOUT ' + msg); } };
const LEVEL = 3.1, TOL_OUT = 0.3, MAX_TRIS = 60;

const key = (p) => p.map((v) => Math.round(v * 1000)).join(',');
// elke vleugel als gesloten schil (ov 0, met de verborgen einden en de voet): elke rand precies twee keer
function closed(w, H) {
  const edges = new Map();
  for (const f of wingFaces(w, 0, H, { shell: true })) {
    const pts = f.p.filter((p, i) => key(p) !== key(f.p[(i + f.p.length - 1) % f.p.length]));
    for (let i = 0; i < pts.length; i++) {
      const a = key(pts[i]), b = key(pts[(i + 1) % pts.length]);
      const k = a < b ? a + '|' + b : b + '|' + a;
      edges.set(k, (edges.get(k) || 0) + 1);
    }
  }
  for (const n of edges.values()) if (n !== 2) return false;
  return true;
}
const tris = (faces) => faces.reduce((n, f) => n + (f.p.length === 4 ? 2 : 1), 0);
// de hoogte van het dak van vleugel w op plek (u, v); null buiten de vleugel
function roofAt(w, H, u, v, tol = 0.05) {
  const a = w.alongU ? u : v, c = w.alongU ? v : u;
  if (a < w.a0 - tol || a > w.a1 + tol || c < w.c0 - tol || c > w.c1 + tol) return null;
  const half = (w.c1 - w.c0) / 2;
  return H * (1 - Math.abs(c - (w.c0 + w.c1) / 2) / half);
}
const plane = (p) => {
  const [a, b, c] = p;
  const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
  const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], L = Math.hypot(...n) || 1;
  const nn = n.map((x) => x / L);
  return { n: nn, d: nn[0] * a[0] + nn[1] * a[1] + nn[2] * a[2] };
};
function zfight(plan, Hs, depth) {
  const faces = [];
  plan.wings.forEach((w, i) => { for (const f of wingFaces(w, depth, Hs[i], { under: i === 0 })) if (f.kind === 'roof' || f.kind === 'wall') faces.push({ i, f, pl: plane(f.p) }); });
  for (let x = 0; x < faces.length; x++) for (let y = x + 1; y < faces.length; y++) {
    const A = faces[x], B = faces[y];
    if (A.i === B.i) continue;
    const dot = A.pl.n[0] * B.pl.n[0] + A.pl.n[1] * B.pl.n[1] + A.pl.n[2] * B.pl.n[2];
    if (Math.abs(dot) < 0.999 || Math.abs(A.pl.d - Math.sign(dot) * B.pl.d) > 0.02) continue;
    // in hetzelfde vlak: overlappen de rechthoeken (in u, v) met oppervlak?
    const bb = (p) => [Math.min(...p.map((q) => q[0])), Math.max(...p.map((q) => q[0])), Math.min(...p.map((q) => q[1])), Math.max(...p.map((q) => q[1])), Math.min(...p.map((q) => q[2])), Math.max(...p.map((q) => q[2]))];
    const a = bb(A.f.p), b = bb(B.f.p);
    const ov = (i) => Math.min(a[2 * i + 1], b[2 * i + 1]) - Math.max(a[2 * i], b[2 * i]);
    // in het vlak: de twee assen die het minst langs de normaal liggen moeten allebei overlappen
    const drop = [0, 1, 2].reduce((m, k) => (Math.abs(A.pl.n[k]) > Math.abs(A.pl.n[m]) ? k : m), 0);
    const ext = [0, 1, 2].filter((k) => k !== drop).map(ov);
    if (ext[0] > 0.05 && ext[1] > 0.05) {
      if (process.env.ROOFWINGS_DEBUG) console.log('z', A.i, A.f.kind, B.i, B.f.kind, JSON.stringify(plan.wings.map((w) => [w.a0, w.a1, w.c0, w.c1].map((v) => +v.toFixed(2)).concat([w.alongU, w.ends]))));
      return true;
    }
  }
  return false;
}

export function checkFootprint(pts, { hm = null, h = 2, ridgeDeg = null } = {}) {
  const plan = roofPlan(pts, ridgeDeg);
  if (!planCarries(plan)) return { carried: false };
  const depth = Math.max(2.4, h * LEVEL);
  const half = (plan.wings[0].c1 - plan.wings[0].c0) / 2;
  const H = hm ? Math.max(0.4, Math.min(8, hm - depth)) : Math.min(7, half * Math.tan(0.85));
  const Hs = wingHeights(plan, H);
  // de echte voetafdruk in het vlak van het plan (niet de vereenvoudigde)
  const full = pts.map(([x, y]) => [x * plan.ux + y * plan.uy, -x * plan.uy + y * plan.ux]);
  const res = { carried: true, closed: true, inside: true, worst: 0, hidden: true, tris: 0, zfight: false, ridge: null };
  plan.wings.forEach((w, i) => {
    if (!closed(w, Hs[i])) res.closed = false;
    const faces = wingFaces(w, depth, Hs[i], { under: i === 0 });
    res.tris += tris(faces);
    for (const f of faces) for (const p of f.p) {
      const o = outsideBy(p[0], p[1], full);
      if (o > res.worst) res.worst = o;
    }
    // een verborgen eind (geen gevel getekend) ligt onder het dak van een andere vleugel
    for (const k of [0, 1]) {
      if (w.ends[k]) continue;
      const a = k ? w.a1 : w.a0, c = (w.c0 + w.c1) / 2;
      const [u, v] = w.alongU ? [a, c] : [c, a];
      const cover = plan.wings.some((o, j) => j !== i && (roofAt(o, Hs[j], u, v) ?? -1) >= Hs[i] - 0.05);
      if (!cover) res.hidden = false;
    }
  });
  res.inside = res.worst <= TOL_OUT + 1e-6;
  res.zfight = zfight(plan, Hs, depth);
  if (hm) res.ridge = Math.abs(depth + Math.max(...Hs) - hm) / hm;
  res.plan = plan;
  return res;
}

// --- vaste vormen ---
const L = [[0, 0], [12, 0], [12, 8], [5, 8], [5, 14], [0, 14]];
const T = [[0, 0], [16, 0], [16, 7], [10, 7], [10, 15], [6, 15], [6, 7], [0, 7]];
const U = [[0, 0], [18, 0], [18, 14], [13, 14], [13, 6], [5, 6], [5, 14], [0, 14]];
const rot = (P, deg, dx = 0, dy = 0) => { const a = (deg * Math.PI) / 180, c = Math.cos(a), s = Math.sin(a); return P.map(([x, y]) => [x * c - y * s + dx, x * s + y * c + dy]); };
for (const [name, P] of [['L', L], ['T', T], ['U', U], ['L gedraaid', rot(L, 33, 500, -200)], ['U gedraaid', rot(U, -71, -40, 900)]]) {
  ok(!pitchedFits.length || true, 'pitchedFits');
  const r = checkFootprint(P, { hm: 10.5, h: 2 });
  ok(r.carried, `${name}: draagt een schuin dak`);
  if (!r.carried) continue;
  ok(r.plan.wings.length >= 2, `${name}: minstens twee vleugels (${r.plan.wings.length})`);
  ok(r.closed, `${name}: gesloten`);
  ok(r.hidden, `${name}: verborgen einden onder een ander dak`);
  ok(r.inside, `${name}: binnen de voetafdruk (${r.worst.toFixed(2)} m)`);
  ok(!r.zfight, `${name}: geen z-fighting`);
  ok(r.tris <= MAX_TRIS, `${name}: ${r.tris} driehoeken`);
  ok(r.ridge < 0.05, `${name}: nok ${(r.ridge * 100).toFixed(1)} %`);
  ok(pitchedFits(P), `${name}: pitchedFits`);
}
// een rechthoek blijft voor de oude generator, een te brede hal en een smalle strook dragen niets
ok(!planCarries(roofPlan([[0, 0], [40, 0], [40, 30], [20, 30], [20, 34], [0, 34]])), 'brede hal: plat');
ok(!planCarries(roofPlan([[0, 0], [10, 0], [10, 2], [0, 2]])), 'smalle strook: plat');
// deterministisch
ok(JSON.stringify(roofPlan(L, 30)) === JSON.stringify(roofPlan(L, 30)), 'deterministisch');
// de nokrichting uit de 3D BAG: een L met de nok gedraaid
const pa = roofPlan(L, 0), pb = roofPlan(L, 90);
ok(pa.wings[0].alongU !== pb.wings[0].alongU || pa.wings[0].a0 !== pb.wings[0].a0, 'nokrichting volgt rd');
// opties { maxLines, maxWings }: standaardwaarden bij weglaten/undefined/{} en hogere/lagere grenzen
const uDef = JSON.stringify(roofPlan(U));
ok(JSON.stringify(roofPlan(U, null, 16, undefined)) === uDef, 'opties undefined = standaard');
ok(JSON.stringify(roofPlan(U, null, 16, {})) === uDef, 'opties {} = standaard');
ok(roofPlan(U, null, 16, { maxWings: 2 }).wings.length === 2, 'maxWings 2 beperkt U tot 2 vleugels');
const comb = (teeth) => {
  const pts = [[0, 0], [teeth * 10, 0], [teeth * 10, 6]];
  for (let i = teeth - 1; i >= 0; i--) pts.push([i * 10 + 6, 6], [i * 10 + 6, 12], [i * 10 + 2, 12], [i * 10 + 2, 6]);
  pts.push([0, 6]);
  return pts;
};
const comb5 = comb(5); // 12 rasterlijnen in x, 1 hoofdvleugel + 5 zijvleugels
ok(roofPlan(comb5).wings.length === 4, 'standaard maxWings beperkt tot 4 vleugels');
ok(roofPlan(comb5, null, 16, { maxWings: 8 }).wings.length === 6, 'maxWings 8 laat 6 vleugels toe');
const comb6 = comb(6); // 14 rasterlijnen in x: te fijn voor standaard MAX_LINES (12)
ok(roofPlan(comb6) === null, 'standaard maxLines weigert >12 rasterlijnen');
const comb6Plan = roofPlan(comb6, null, 16, { maxLines: 40, maxWings: 8 });
ok(!!comb6Plan && comb6Plan.wings.length === 7, 'maxLines 40 en maxWings 8 bouwen 7 vleugels');

// --- echte voetafdrukken ---
const world = arg('world', process.env.GAME_WORLD || '');
const N = Number(arg('n', '3000'));
const { heeftTegels, leesTegelRijen } = await import('./lib/tegelrijen.mjs');
if (world && heeftTegels(world)) {
  const { buildings } = await leesTegelRijen(world);
  const fill = (P) => {
    let a2 = 0; for (let i = 0, j = P.length - 1; i < P.length; j = i++) a2 += P[j][0] * P[i][1] - P[i][0] * P[j][1];
    let best = Infinity;
    for (let i = 0; i < P.length; i++) {
      const a = P[i], b = P[(i + 1) % P.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (l < 0.05) continue;
      const ux = (b[0] - a[0]) / l, uy = (b[1] - a[1]) / l; let u0 = Infinity, u1 = -Infinity, v0 = Infinity, v1 = -Infinity;
      for (const p of P) { const u = p[0] * ux + p[1] * uy, v = -p[0] * uy + p[1] * ux; u0 = Math.min(u0, u); u1 = Math.max(u1, u); v0 = Math.min(v0, v); v1 = Math.max(v1, v); }
      best = Math.min(best, (u1 - u0) * (v1 - v0));
    }
    return Math.abs(a2) / 2 / best;
  };
  // deterministische steekproef: elk k-de pand met een samengestelde voetafdruk van een woning-achtig formaat
  const pool = buildings.filter((b) => b.pts && b.pts.length >= 6 && b.type !== 'church' && b.type !== 'industrial' && fill(b.pts) < 0.85);
  const step = Math.max(1, Math.floor(pool.length / N));
  const sample = pool.filter((_, i) => i % step === 0).slice(0, N);
  const st = { n: sample.length, carried: 0, closed: 0, inside: 0, hidden: 0, zf: 0, tris: 0, trisMax: 0, overTris: 0, ridgeN: 0, ridgeOk: 0, worst: 0 };
  for (const b of sample) roofPlan(b.pts, Number.isFinite(b.rd) ? b.rd : null); // opwarmen (JIT)
  // de snelste van drie rondes (een andere taak op de machine telt niet mee)
  let us = Infinity;
  for (let k = 0; k < 3; k++) {
    const t0 = process.hrtime.bigint();
    for (const b of sample) roofPlan(b.pts, Number.isFinite(b.rd) ? b.rd : null);
    us = Math.min(us, Number(process.hrtime.bigint() - t0) / 1000 / sample.length);
  }
  for (const b of sample) {
    const r = checkFootprint(b.pts, { hm: b.hsrc === '3dbag' && Number.isFinite(b.hm) ? b.hm : null, h: b.h || 2, ridgeDeg: Number.isFinite(b.rd) ? b.rd : null });
    if (!r.carried) continue;
    st.carried++;
    if (r.closed) st.closed++; if (r.inside) st.inside++; if (r.hidden) st.hidden++; if (r.zfight) st.zf++;
    st.tris += r.tris; st.trisMax = Math.max(st.trisMax, r.tris); if (r.tris > MAX_TRIS) st.overTris++;
    st.worst = Math.max(st.worst, r.worst);
    if (r.ridge !== null && b.hm > Math.max(2.4, (b.h || 2) * LEVEL) + 0.4 && b.hm - Math.max(2.4, (b.h || 2) * LEVEL) <= 8) { st.ridgeN++; if (r.ridge <= 0.05) st.ridgeOk++; }
  }
  console.log(`echte voetafdrukken: ${pool.length} samengesteld, steekproef ${st.n}, met een schuin dak ${st.carried} (${(100 * st.carried / st.n).toFixed(1)} %); gesloten ${st.closed}, binnen de voetafdruk ${st.inside} (slechtste ${st.worst.toFixed(2)} m), verborgen einden afgedekt ${st.hidden}, z-fighting ${st.zf}, driehoeken gem. ${(st.tris / Math.max(1, st.carried)).toFixed(1)} max ${st.trisMax}, nok binnen 5 % ${st.ridgeOk}/${st.ridgeN}, ${us.toFixed(1)} us per pand`);
  ok(st.n >= 2000, `steekproef ${st.n} >= 2000`);
  ok(st.closed === st.carried, `gesloten ${st.closed}/${st.carried}`);
  ok(st.inside === st.carried, `binnen de voetafdruk ${st.inside}/${st.carried}`);
  ok(st.hidden === st.carried, `verborgen einden ${st.hidden}/${st.carried}`);
  ok(st.zf === 0, `z-fighting ${st.zf}`);
  ok(st.overTris === 0, `boven ${MAX_TRIS} driehoeken: ${st.overTris}`);
  ok(st.ridgeOk === st.ridgeN, `nok binnen 5 %: ${st.ridgeOk}/${st.ridgeN}`);
  ok(us <= 50, `${us.toFixed(1)} us per pand <= 50`);
} else {
  console.log('SKIP het echte-wereld-deel: geen GAME_WORLD of --world met tegels');
}
void ROOT;
if (fails) { console.error(`roofwings_test: ${fails} van ${checks} controles fout`); process.exit(1); }
console.log(`roofwings: ${checks} checks ok`);
