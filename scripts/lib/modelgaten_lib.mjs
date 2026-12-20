// Modelgaten: de metingen van scripts/world/modelgaten_audit.mjs en scripts/modelgaten_test.mjs (docs/MODELGATEN-19-12.md).
// Puur node, geen GPU: een model is een lijst driehoeken (Float32/Array, 9 getallen per driehoek, x, y = hoogte, z) en, waar het
// model uit gesloten massieven bestaat (herokit.js), de driehoekreeks per massief. Gemeten wordt:
//   - zijkantdekking: langs de omtrek, elke meter, van 0,5 m boven het maaiveld tot de daklijn van die kolom, een horizontale straal van
//     buiten naar binnen; gedekt als hij binnen `D` meter achter de omtrek een vlak raakt (een gat laat de straal door tot de
//     achterwand of de lucht); een kolom zonder dak (een binnenplaats, een stuk omtrek waar het model niet staat) telt niet mee;
//   - ontbrekende gevelvlakken: zijden van 2 m of langer met minder dan de helft dekking;
//   - open randen: randen die maar door een driehoek gebruikt worden (per massief, of over het hele model voor losse vlakken; randen op
//     het maaiveld tellen niet: daar staat het gebouw op de grond);
//   - achterwaarts gerichte normalen: stralen van buiten die als eerste een vlak van achteren raken;
//   - dubbele vlakken: twee driehoeken met dezelfde drie hoekpunten (z-fighting);
//   - zwevende delen: samenhangende delen die de grond niet raken en ook niet (via andere delen) op iets steunen.

const Q = 1000; // 1 mm
const key3 = (x, y, z) => `${Math.round(x * Q)},${Math.round(y * Q)},${Math.round(z * Q)}`;

// --- een eenvoudige BVH voor straal-driehoektests ---------------------------------------------------------------------------
export function makeBVH(P) {
  const n = P.length / 9;
  const idx = new Int32Array(n);
  const cen = new Float32Array(n * 3), bb = new Float32Array(n * 6);
  for (let t = 0; t < n; t++) {
    idx[t] = t;
    const o = t * 9;
    for (let k = 0; k < 3; k++) {
      const a = P[o + k], b = P[o + 3 + k], c = P[o + 6 + k];
      bb[t * 6 + k] = Math.min(a, b, c); bb[t * 6 + 3 + k] = Math.max(a, b, c);
      cen[t * 3 + k] = (a + b + c) / 3;
    }
  }
  const nodes = []; // { b: [6], l, r, s, e }
  const build = (s, e) => {
    const b = [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity];
    for (let i = s; i < e; i++) { const t = idx[i]; for (let k = 0; k < 3; k++) { if (bb[t * 6 + k] < b[k]) b[k] = bb[t * 6 + k]; if (bb[t * 6 + 3 + k] > b[k + 3]) b[k + 3] = bb[t * 6 + 3 + k]; } }
    const node = { b, l: -1, r: -1, s, e };
    const id = nodes.length; nodes.push(node);
    if (e - s <= 8) return id;
    const ax = [b[3] - b[0], b[4] - b[1], b[5] - b[2]];
    const k = ax[0] >= ax[1] && ax[0] >= ax[2] ? 0 : ax[1] >= ax[2] ? 1 : 2;
    const sub = Array.from(idx.subarray(s, e)).sort((p, q) => cen[p * 3 + k] - cen[q * 3 + k]);
    idx.set(sub, s);
    const m = (s + e) >> 1;
    node.l = build(s, m); node.r = build(m, e);
    return id;
  };
  if (n) build(0, n);
  return { P, idx, nodes, n };
}

// eerste treffer van een straal o + t d (t in [0, tMax]): { t, tri, back } of null. back: het vlak wijst van de straal af.
export function rayHit(bvh, o, d, tMax = Infinity) {
  const { P, idx, nodes } = bvh;
  if (!nodes.length) return null;
  let best = null, bt = tMax;
  const inv = [1 / d[0], 1 / d[1], 1 / d[2]];
  const stack = [0];
  while (stack.length) {
    const nd = nodes[stack.pop()];
    const b = nd.b;
    let t0 = 0, t1 = bt;
    for (let k = 0; k < 3; k++) {
      let ta = (b[k] - o[k]) * inv[k], tb = (b[k + 3] - o[k]) * inv[k];
      if (ta > tb) { const x = ta; ta = tb; tb = x; }
      if (ta > t0) t0 = ta; if (tb < t1) t1 = tb;
      if (t0 > t1) break;
    }
    if (t0 > t1) continue;
    if (nd.l >= 0) { stack.push(nd.l, nd.r); continue; }
    for (let i = nd.s; i < nd.e; i++) {
      const t = idx[i], q = t * 9;
      const e1x = P[q + 3] - P[q], e1y = P[q + 4] - P[q + 1], e1z = P[q + 5] - P[q + 2];
      const e2x = P[q + 6] - P[q], e2y = P[q + 7] - P[q + 1], e2z = P[q + 8] - P[q + 2];
      const hx = d[1] * e2z - d[2] * e2y, hy = d[2] * e2x - d[0] * e2z, hz = d[0] * e2y - d[1] * e2x;
      const a = e1x * hx + e1y * hy + e1z * hz;
      if (Math.abs(a) < 1e-12) continue;
      const f = 1 / a, sx = o[0] - P[q], sy = o[1] - P[q + 1], sz = o[2] - P[q + 2];
      const u = f * (sx * hx + sy * hy + sz * hz);
      if (u < -1e-7 || u > 1 + 1e-7) continue;
      const qx = sy * e1z - sz * e1y, qy = sz * e1x - sx * e1z, qz = sx * e1y - sy * e1x;
      const v = f * (d[0] * qx + d[1] * qy + d[2] * qz);
      if (v < -1e-7 || u + v > 1 + 1e-7) continue;
      const tt = f * (e2x * qx + e2y * qy + e2z * qz);
      if (tt > 1e-6 && tt < bt) {
        bt = tt;
        const nx = e1y * e2z - e1z * e2y, ny = e1z * e2x - e1x * e2z, nz = e1x * e2y - e1y * e2x;
        best = { t: tt, tri: t, back: nx * d[0] + ny * d[1] + nz * d[2] > 0 };
      }
    }
  }
  return best;
}

// --- omtrek --------------------------------------------------------------------------------------------------------------------
export const ringArea = (R) => { let s = 0; for (let i = 0; i < R.length; i++) { const a = R[i], b = R[(i + 1) % R.length]; s += a[0] * b[1] - b[0] * a[1]; } return s / 2; };
// convexe omhullende in het grondvlak (x, z) van alle hoekpunten: de omtrek van een model zonder eigen voetafdruk (molens, kits)
export function planHull(P) {
  const pts = [];
  const seen = new Set();
  for (let i = 0; i < P.length; i += 3) { const k = `${Math.round(P[i] * 20)},${Math.round(P[i + 2] * 20)}`; if (!seen.has(k)) { seen.add(k); pts.push([P[i], P[i + 2]]); } }
  pts.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  if (pts.length < 3) return pts;
  const cr = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const lo = [], up = [];
  for (const p of pts) { while (lo.length >= 2 && cr(lo[lo.length - 2], lo[lo.length - 1], p) <= 0) lo.pop(); lo.push(p); }
  for (let i = pts.length - 1; i >= 0; i--) { const p = pts[i]; while (up.length >= 2 && cr(up[up.length - 2], up[up.length - 1], p) <= 0) up.pop(); up.push(p); }
  return lo.slice(0, -1).concat(up.slice(0, -1));
}
export const rectRing = (len, wid) => [[-len / 2, -wid / 2], [len / 2, -wid / 2], [len / 2, wid / 2], [-len / 2, wid / 2]];

// Zijkantdekking op de eigen plattegrond van het model: een raster (cell m) van verticale stralen geeft per cel de hoogste top (bezet
// als die boven minH ligt). Elke bezette cel naast een lege cel is een randcel; vanuit de lege buurcel (open lucht: daar staat niets
// boven minH) gaan horizontale stralen elke `step` m van 0,5 m tot net onder de top van de randcel naar binnen. Gedekt als de straal
// binnen `D` m een vlak raakt; een gat laat hem door tot de achterwand, de binnenplaats of de lucht. Zo tellen binnenplaatsen, U-vormen
// en losse paviljoens vanzelf mee en hoeft het model niet op een omtrek te passen. open: [{ box: [x0, y0, z0, x1, y1, z1], why }]:
// stralen die in zo'n doos beginnen tellen niet (een bewust open arcade, poort, tribune of galmgat met wat erachter staat).
export function sideCoverage(bvh, _ring = null, { cell = 0.5, step = 1, D = null, minH = 1.0, open = [] } = {}) {
  const { P } = bvh;
  let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
  for (let i = 0; i < P.length; i += 3) { if (P[i] < x0) x0 = P[i]; if (P[i] > x1) x1 = P[i]; if (P[i + 2] < z0) z0 = P[i + 2]; if (P[i + 2] > z1) z1 = P[i + 2]; }
  if (!(x1 > x0)) return { rays: 0, hit: 0, coverage: 1, back: 0, openRays: 0, cols: 0, depth: 0, missingFaces: 0, holes: [] };
  x0 -= cell * 1.5; z0 -= cell * 1.5;
  const NX = Math.ceil((x1 - x0) / cell) + 2, NZ = Math.ceil((z1 - z0) / cell) + 2;
  const top = new Float32Array(NX * NZ).fill(-1);
  for (let i = 0; i < NX; i++) for (let j = 0; j < NZ; j++) {
    const r = rayHit(bvh, [x0 + (i + 0.5) * cell, 1e4, z0 + (j + 0.5) * cell], [0, -1, 0]);
    if (r) top[i * NZ + j] = 1e4 - r.t;
  }
  const occ = (i, j) => i >= 0 && j >= 0 && i < NX && j < NZ && top[i * NZ + j] > minH;
  // de diepte: een kwart van de kleinste maat, tussen 1,5 en 6 m
  const depth = D ?? Math.max(1.5, Math.min(6, Math.min(x1 - x0, z1 - z0) * 0.25));
  let rays = 0, hit = 0, back = 0, openRays = 0, cols = 0, passRays = 0;
  const holes = [];
  const badCell = new Uint8Array(NX * NZ);
  const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]];
  for (let i = 0; i < NX; i++) for (let j = 0; j < NZ; j++) {
    if (!occ(i, j)) continue;
    const H = top[i * NZ + j];
    for (const [di, dj] of DIRS) {
      const ei = i - di, ej = j - dj; // de lege buurcel waar de straal begint, richting (di, dj) naar de randcel
      if (occ(ei, ej)) continue;
      cols++;
      const sx = x0 + (ei + 0.5) * cell, sz = z0 + (ej + 0.5) * cell;
      let cr = 0, ch = 0;
      for (let y = 0.5; y < H - 0.3; y += step) {
        if (open.some((o) => sx >= o.box[0] && sx <= o.box[3] && y >= o.box[1] && y <= o.box[4] && sz >= o.box[2] && sz <= o.box[5])) { openRays++; continue; }
        // de straal moet in open lucht beginnen: ligt er in de beginsel iets boven y (de voet van een schuine molenromp, een
        // aarden wal, een bank), dan begint hij in of onder een vlak en loopt hij door het holle binnenste; die telt niet
        if (y <= top[ei * NZ + ej]) { passRays++; continue; }
        const r = rayHit(bvh, [sx, y, sz], [di, 0, dj], cell * 0.5 + depth);
        if (!r) {
          // geen vlak binnen D: staat de straal daar onder het gebouw (er ligt iets boven hem), dan is hij door een gat naar binnen
          // gegaan; ligt daar open lucht, dan ging hij langs een dun of hellend deel (een paal, een mast, een trap) en telt hij niet
          // (ingesloten: er ligt iets boven het punt en links en rechts ervan; een straal die langs een gevel onder een overstek
          // loopt heeft aan een kant open lucht)
          const fx = sx + di * (cell * 0.5 + depth), fz = sz + dj * (cell * 0.5 + depth);
          const enclosed = rayHit(bvh, [fx, y, fz], [0, 1, 0], 200) && rayHit(bvh, [fx, y, fz], [-dj, 0, di], 80) && rayHit(bvh, [fx, y, fz], [dj, 0, -di], 80);
          if (!enclosed) { passRays++; continue; }
        }
        rays++; cr++;
        if (r && r.back) back++;
        if (r) { hit++; ch++; } else if (holes.length < 400) holes.push([+sx.toFixed(2), +y.toFixed(2), +sz.toFixed(2)]);
      }
      if (cr >= 2 && ch / cr < 0.5) badCell[i * NZ + j] = 1;
    }
  }
  // ontbrekende gevelvlakken: aaneengesloten randcellen (8-buren) waar meer dan de helft van de stralen doorgaat, samen 2 m of meer
  let missingFaces = 0;
  const seen = new Uint8Array(NX * NZ);
  for (let k = 0; k < NX * NZ; k++) {
    if (!badCell[k] || seen[k]) continue;
    let n = 0; const st = [k]; seen[k] = 1;
    while (st.length) {
      const c = st.pop(); n++;
      const ci = Math.floor(c / NZ), cj = c % NZ;
      for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) {
        const ni = ci + a, nj = cj + b, q = ni * NZ + nj;
        if (ni >= 0 && nj >= 0 && ni < NX && nj < NZ && badCell[q] && !seen[q]) { seen[q] = 1; st.push(q); }
      }
    }
    if (n * cell >= 2) missingFaces++;
  }
  return { rays, hit, coverage: rays ? hit / rays : 1, back, openRays, passRays, cols, depth, missingFaces, holes };
}

// open randen: per massief (solids: [{ from, to }] driehoekindexen in P) of over het hele model; randen op het maaiveld (y < yGround) tellen niet
export function openEdges(P, solids = null, { yGround = 0.05 } = {}) {
  const sets = solids && solids.length ? solids : [{ from: 0, to: P.length / 9 }];
  let open = 0, openLen = 0, badSolids = 0;
  const vk = (o) => key3(P[o], P[o + 1], P[o + 2]);
  for (const s of sets) {
    const m = new Map();
    for (let t = s.from; t < s.to; t++) {
      const o = t * 9;
      const k = [vk(o), vk(o + 3), vk(o + 6)];
      if (k[0] === k[1] || k[1] === k[2] || k[0] === k[2]) continue;
      for (let e = 0; e < 3; e++) {
        const a = k[e], b = k[(e + 1) % 3];
        const kk = a < b ? a + '|' + b : b + '|' + a;
        const r = m.get(kk);
        if (r) r.n++; else m.set(kk, { n: 1, o1: o + e * 3, o2: o + ((e + 1) % 3) * 3 });
      }
    }
    let so = 0;
    for (const r of m.values()) {
      if (r.n !== 1) continue;
      if (P[r.o1 + 1] < yGround && P[r.o2 + 1] < yGround) continue;
      so++; openLen += Math.hypot(P[r.o1] - P[r.o2], P[r.o1 + 1] - P[r.o2 + 1], P[r.o1 + 2] - P[r.o2 + 2]);
    }
    open += so;
    if (so) badSolids++;
  }
  return { open, openLen, badSolids, sets: sets.length };
}

// dubbele vlakken: dezelfde drie hoekpunten (in welke volgorde ook)
export function duplicateFaces(P) {
  const seen = new Set();
  let dup = 0;
  for (let o = 0; o < P.length; o += 9) {
    const k = [key3(P[o], P[o + 1], P[o + 2]), key3(P[o + 3], P[o + 4], P[o + 5]), key3(P[o + 6], P[o + 7], P[o + 8])].sort().join('/');
    if (seen.has(k)) dup++; else seen.add(k);
  }
  return dup;
}

// zwevende delen: componenten (massieven, of samenhangende driehoeken) die de grond niet raken en niet via andere delen steunen
export function floatingParts(P, solids = null, { yGround = 0.15, tol = 0.1 } = {}) {
  let comps;
  if (solids && solids.length) comps = solids.map((s) => [s.from, s.to]);
  else {
    const n = P.length / 9, parent = new Int32Array(n).map((_, i) => i);
    const find = (x) => { while (parent[x] !== x) { parent[x] = parent[parent[x]]; x = parent[x]; } return x; };
    const owner = new Map();
    for (let t = 0; t < n; t++) for (let k = 0; k < 3; k++) {
      const o = t * 9 + k * 3, kk = key3(P[o], P[o + 1], P[o + 2]);
      const w = owner.get(kk);
      if (w === undefined) owner.set(kk, t); else { const a = find(w), b = find(t); if (a !== b) parent[a] = b; }
    }
    const by = new Map();
    for (let t = 0; t < n; t++) { const r = find(t); if (!by.has(r)) by.set(r, []); by.get(r).push(t); }
    comps = [...by.values()].map((list) => list);
  }
  const boxes = comps.map((c) => {
    const b = [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity];
    const each = (t) => { for (let k = 0; k < 9; k++) { const v = P[t * 9 + k], a = k % 3; if (v < b[a]) b[a] = v; if (v > b[a + 3]) b[a + 3] = v; } };
    if (typeof c[0] === 'number' && c.length === 2 && solids && solids.length) for (let t = c[0]; t < c[1]; t++) each(t); else for (const t of c) each(t);
    return b;
  });
  const N = boxes.length, anchored = new Uint8Array(N);
  const cell = 4, grid = new Map();
  boxes.forEach((b, i) => {
    for (let x = Math.floor((b[0] - tol) / cell); x <= Math.floor((b[3] + tol) / cell); x++) for (let z = Math.floor((b[2] - tol) / cell); z <= Math.floor((b[5] + tol) / cell); z++) {
      const k = x + ',' + z; if (!grid.has(k)) grid.set(k, []); grid.get(k).push(i);
    }
  });
  const queue = [];
  boxes.forEach((b, i) => { if (b[1] < yGround) { anchored[i] = 1; queue.push(i); } });
  const touch = (a, b) => a[0] <= b[3] + tol && b[0] <= a[3] + tol && a[1] <= b[4] + tol && b[1] <= a[4] + tol && a[2] <= b[5] + tol && b[2] <= a[5] + tol;
  while (queue.length) {
    const i = queue.pop(), b = boxes[i];
    for (let x = Math.floor((b[0] - tol) / cell); x <= Math.floor((b[3] + tol) / cell); x++) for (let z = Math.floor((b[2] - tol) / cell); z <= Math.floor((b[5] + tol) / cell); z++) {
      for (const j of grid.get(x + ',' + z) || []) if (!anchored[j] && touch(b, boxes[j])) { anchored[j] = 1; queue.push(j); }
    }
  }
  const floating = [];
  // alleen wat je ziet: een los deel van minstens 0,3 m in zijn grootste maat (een kram of een splinter van een paar centimeter niet)
  for (let i = 0; i < N; i++) { const b = boxes[i]; if (!anchored[i] && Math.max(b[3] - b[0], b[4] - b[1], b[5] - b[2]) >= 0.3) floating.push(b.map((v) => +v.toFixed(2))); }
  return { parts: N, floating: floating.length, examples: floating.slice(0, 5) };
}

// alle metingen van een model in een keer. P: driehoeken (lokaal of wereld), ring: de omtrek in hetzelfde vlak (x, z)
export function measureModel(P, ring, { solids = null, open = [], D = null } = {}) {
  const bvh = makeBVH(P);
  const cov = sideCoverage(bvh, ring, { open, D });
  void ring;
  const oe = openEdges(P, solids);
  return {
    tris: P.length / 9,
    coverage: cov.coverage, rays: cov.rays, holes: cov.rays - cov.hit, missingFaces: cov.missingFaces, back: cov.back, openRays: cov.openRays, depth: cov.depth,
    holeSample: cov.holes.slice(0, 6),
    openEdges: oe.open, openEdgeLen: oe.openLen, openSolids: oe.badSolids,
    duplicates: duplicateFaces(P),
    floating: floatingParts(P, solids).floating,
  };
}

// --- bronnen omzetten naar een driehoekenlijst ----------------------------------------------------------------------------------
// GeoBuilder/HeroBuilder: groups[g].p (9 per driehoek); solids (alleen HeroBuilder) worden omgezet naar indexen in de platte lijst
export function fromBuilder(B) {
  const offs = [];
  let n = 0;
  for (const g of B.groups) { offs.push(n); n += g.p.length / 9; }
  const P = new Float32Array(n * 9);
  B.groups.forEach((g, i) => P.set(g.p, offs[i] * 9));
  const solids = (B.solids || []).map((s) => ({ from: offs[s.g] + s.from, to: offs[s.g] + s.to }));
  return { P, solids };
}
// een THREE.BufferGeometry (met of zonder index), optioneel met een matrix (Matrix4.elements)
export function fromGeometry(g, m = null) {
  const pos = g.attributes.position, ix = g.index;
  const n = ix ? ix.count : pos.count;
  const P = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    const v = ix ? ix.getX(i) : i;
    let x = pos.getX(v), y = pos.getY(v), z = pos.getZ(v);
    if (m) { const e = m; const X = e[0] * x + e[4] * y + e[8] * z + e[12], Y = e[1] * x + e[5] * y + e[9] * z + e[13], Z = e[2] * x + e[6] * y + e[10] * z + e[14]; x = X; y = Y; z = Z; }
    P[i * 3] = x; P[i * 3 + 1] = y; P[i * 3 + 2] = z;
  }
  return P;
}
export function concat(list) {
  const n = list.reduce((s, p) => s + p.length, 0);
  const out = new Float32Array(n);
  let o = 0;
  for (const p of list) { out.set(p, o); o += p.length; }
  return out;
}

// --- vorm: Jaccard van het bovenaanzicht van een model tegen een omtrek -------------------------------------------------------------
const inPoly = (R, x, y) => { let c = false; for (let i = 0, j = R.length - 1; i < R.length; j = i++) { const a = R[i], b = R[j]; if ((a[1] > y) !== (b[1] > y) && x < ((b[0] - a[0]) * (y - a[1])) / (b[1] - a[1]) + a[0]) c = !c; } return c; };
// het bovenaanzicht: elke cel (cell m) waarboven een vlak ligt hoger dan minH (een straal van boven raakt iets boven minH)
// ring: een omtrek, of een lijst omtrekken (een complex van panden: de vereniging telt)
export function planJaccard(P, ring, { cell = 0.5, minH = 1.0 } = {}) {
  const bvh = makeBVH(P);
  const rings = Array.isArray(ring[0][0]) ? ring : [ring];
  let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
  for (const r of rings) for (const p of r) { x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); z0 = Math.min(z0, p[1]); z1 = Math.max(z1, p[1]); }
  for (let i = 0; i < P.length; i += 3) { x0 = Math.min(x0, P[i]); x1 = Math.max(x1, P[i]); z0 = Math.min(z0, P[i + 2]); z1 = Math.max(z1, P[i + 2]); }
  let inter = 0, uni = 0, onlyModel = 0, onlyRing = 0;
  for (let x = x0 + cell / 2; x < x1; x += cell) for (let z = z0 + cell / 2; z < z1; z += cell) {
    const r = rayHit(bvh, [x, 1e4, z], [0, -1, 0]);
    const m = !!(r && 1e4 - r.t > minH), f = rings.some((q) => inPoly(q, x, z));
    if (m && f) inter++;
    if (m || f) uni++;
    if (m && !f) onlyModel++;
    if (f && !m) onlyRing++;
  }
  const a = cell * cell;
  return { jaccard: uni ? inter / uni : 1, modelOnly: onlyModel * a, ringOnly: onlyRing * a, both: inter * a };
}
// de hoogste top van een model
export function topOf(P) { let y = -Infinity; for (let i = 1; i < P.length; i += 3) if (P[i] > y) y = P[i]; return y; }
// een kaartomtrek naar het lokale vlak van een heromodel (x langs de lange as, z dwars): de draaiing van herolayer3d.js omgekeerd
export function toLocal(pts, fp) {
  const c = Math.cos(fp.angle), s = Math.sin(fp.angle);
  return pts.map(([x, y]) => { const dx = x - fp.x, dz = y - fp.y; return [dx * c + dz * s, -dx * s + dz * c]; });
}

// --- bewust open (docs/MODELGATEN-19-12.md) ---------------------------------------------------------------------------------------
// Kitmodellen met een deel dat in het echt ook open is: wie erdoor kijkt ziet erachter een gesloten muur, het maaiveld of het water.
// De dekking mag daar onder de norm, tot `min`; meer gaten dan dat is wel een fout. De heromodellen geven hun open delen zelf op
// (entry.open, nu alleen de Euroborg: de tribune is open naar het veld).
export const KIT_OPEN = {
  'church:klokkenstoel L0': { min: 0.9, reason: 'een vrijstaande klokkenstoel: vier palen met schoren en een open klokkenkamer; erachter staat de gesloten kerk' },
  'church:klokkenstoel L1': { min: 0.97, reason: 'de klokkenstoel op niveau 1: vier palen onder het klokkenhuis' },
  'fort:bolwerk L0': { min: 0.93, reason: 'de wachttoren staat op vier palen; onder de kast door zie je het bolwerk' },
  'fort:bolwerk L1': { min: 0.86, faces: 1, reason: 'de wachttoren op vier palen (niveau 1 zonder schoren en ladder): de ruimte onder de kast is een open vlak van 2 m' },
  'pub:dorpshuis L0': { min: 0.97, reason: 'het terras: parasols op een paal en banken, open onder de schermen; erachter de gesloten gevel' },
  'opvang:zeehond L0': { min: 0.98, reason: 'de vlonder op palen langs de gevel en het open bassin; erachter de gesloten gevel en de bassinrand' },
};
