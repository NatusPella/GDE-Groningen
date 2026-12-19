// Lichtere niveaus van een geklede figuur (docs/KLEDING-BASISMODEL.md sectie 9, besluit eigenaar 19-12: vier LOD-niveaus). Puur (geen three.js):
// vertexclustering voor een gehuid net (elk hoekpunt hoort bij een bot en een kleur; een cel voegt alleen hoekpunten samen die hetzelfde bot en
// dezelfde kleur hebben, zodat een jas niet in de huid smelt en een elleboog niet over twee botten wordt uitgesmeerd) en het blokfiguur van niveau 3.
// lodsimplify.js (simplifyClustered) kent geen botten en geen palet; dit is dezelfde methode (Rossignac-Borrel) met die twee sleutels erbij.

// src: { n, pos (Float32Array, 3 per punt), bone (Uint8Array, het hoofdbot per punt), cat (Uint16Array, kleurcategorie per punt), idx (index-array) }
// cellOf(x, y, z) -> celgrootte in meters (mag per plek verschillen: fijn in het gezicht, grof in het haar).
// Geeft { n, pos, rep, idx, tris } terug: rep[k] is het oorspronkelijke punt dat het dichtst bij het midden van cel k ligt (daar komen botten,
// gewichten en kleur vandaan); pos is het gemiddelde van de cel.
export function clusterMesh(src, cellOf) {
  const { n, pos, bone, cat, idx } = src;
  const cellIdx = new Int32Array(n), map = new Map();
  let m = 0;
  const sx = [], sy = [], sz = [], cnt = [], first = [];
  for (let v = 0; v < n; v++) {
    const x = pos[v * 3], y = pos[v * 3 + 1], z = pos[v * 3 + 2], c = cellOf(x, y, z);
    const sid = Math.max(0, Math.min(3, Math.round(Math.log2(c / 0.004) / 1.5)));   // de cel-klasse hoort in de sleutel (twee maten mogen niet botsen)
    const ix = Math.floor(x / c) + 1024, iy = Math.floor(y / c) + 1024, iz = Math.floor(z / c) + 1024;
    const key = ((((ix * 2048 + iy) * 2048 + iz) * 4 + sid) * 32 + (bone[v] & 31)) * 1024 + (cat[v] & 1023);
    let id = map.get(key);
    if (id === undefined) { id = m++; map.set(key, id); sx.push(0); sy.push(0); sz.push(0); cnt.push(0); first.push(v); }
    sx[id] += x; sy[id] += y; sz[id] += z; cnt[id]++;
    cellIdx[v] = id;
  }
  const out = new Float32Array(m * 3), rep = new Int32Array(m), best = new Float32Array(m).fill(Infinity);
  for (let k = 0; k < m; k++) { out[k * 3] = sx[k] / cnt[k]; out[k * 3 + 1] = sy[k] / cnt[k]; out[k * 3 + 2] = sz[k] / cnt[k]; rep[k] = first[k]; }
  for (let v = 0; v < n; v++) {
    const k = cellIdx[v], d = (pos[v * 3] - out[k * 3]) ** 2 + (pos[v * 3 + 1] - out[k * 3 + 1]) ** 2 + (pos[v * 3 + 2] - out[k * 3 + 2]) ** 2;
    if (d < best[k]) { best[k] = d; rep[k] = v; }
  }
  // driehoeken: ingeklapte en dubbele eruit; de draairichting is die van de eerste
  const tri = [], seen = new Set();
  for (let t = 0; t < idx.length; t += 3) {
    const a = cellIdx[idx[t]], b = cellIdx[idx[t + 1]], c = cellIdx[idx[t + 2]];
    if (a === b || b === c || a === c) continue;
    const lo = Math.min(a, b, c), hi = Math.max(a, b, c), mid = a + b + c - lo - hi;
    const key = (lo * 65536 + mid) * 65536 + hi;
    if (seen.has(key)) continue;
    seen.add(key);
    tri.push(a, b, c);
  }
  return { n: m, pos: out, rep, idx: Uint32Array.from(tri), tris: tri.length / 3 };
}

// Het hoofdbot per punt uit de skinning (de grootste van de vier gewichten).
export function dominantBones(si, sw, n) {
  const out = new Uint8Array(n);
  for (let v = 0; v < n; v++) {
    let b = si[v * 4], w = sw[v * 4];
    for (let j = 1; j < 4; j++) if (sw[v * 4 + j] > w) { w = sw[v * 4 + j]; b = si[v * 4 + j]; }
    out[v] = b;
  }
  return out;
}

// ---- niveau 3: het blokfiguur ------------------------------------------------------------------------------------------------------
// Een figuur op 80 tot 200 m is een silhouet van een paar pixels. Dit maakt er een van acht blokken (kop, romp, twee armen, vier beenstukken) met
// 68 driehoeken, in de kleuren van de figuur zelf: elk blok hangt aan de botten van zijn lichaamsdeel (dus het loopt mee met het skelet) en krijgt
// het gemiddelde van de vertexkleuren van dat deel uit de fijnere geometrie (kop: haar boven, huid onder; been: broek boven, schoen onder).
// geo: { pos, col (r,g,b 0..1 per punt), bone (hoofdbot per punt), n }; names: de botnamen van de rig; rest: de rustplek [x,y,z] van elk bot.
// Geeft { pos, col, si, sw, idx, tris } terug (si en sw: vier per punt, alleen het eerste gewicht telt).
export const BLOCK_PARTS = {
  head: ['Head', 'Neck'], torso: ['Hips', 'Abdomen', 'Torso', 'Chest', 'Body', 'ShoulderL', 'ShoulderR'],
  armL: ['UpperArmL', 'LowerArmL', 'WristL'], armR: ['UpperArmR', 'LowerArmR', 'WristR'],
  uLegL: ['UpperLegL'], lLegL: ['LowerLegL'], footL: ['FootL'], uLegR: ['UpperLegR'], lLegR: ['LowerLegR'], footR: ['FootR'],
};
export function blockFigure(geo, names, rest) {
  const { pos, col, bone, n } = geo, nb = names.length;
  const groupOf = new Int16Array(nb).fill(-1), keys = Object.keys(BLOCK_PARTS);
  keys.forEach((k, gi) => BLOCK_PARTS[k].forEach((nm) => { const b = names.indexOf(nm); if (b >= 0) groupOf[b] = gi; }));
  const gHead = keys.indexOf('head');
  const G = keys.map(() => ({ n: 0, r: 0, g: 0, b: 0, lo: [Infinity, Infinity, Infinity], hi: [-Infinity, -Infinity, -Infinity], v: [] }));
  for (let v = 0; v < n; v++) {
    const gi = bone[v] < nb ? (groupOf[bone[v]] >= 0 ? groupOf[bone[v]] : -1) : gHead;   // de extra mond- en ooglidbotten horen bij de kop
    if (gi < 0) continue;
    const g = G[gi];
    g.n++; g.r += col[v * 3]; g.g += col[v * 3 + 1]; g.b += col[v * 3 + 2]; g.v.push(v);
    for (let a = 0; a < 3; a++) { const x = pos[v * 3 + a]; if (x < g.lo[a]) g.lo[a] = x; if (x > g.hi[a]) g.hi[a] = x; }
  }
  const mean = (gi) => (G[gi].n ? [G[gi].r / G[gi].n, G[gi].g / G[gi].n, G[gi].b / G[gi].n] : [0.5, 0.5, 0.5]);
  const meanOf = (gi, pred) => { let r = 0, g = 0, b = 0, c = 0; for (const v of G[gi].v) if (pred(v)) { r += col[v * 3]; g += col[v * 3 + 1]; b += col[v * 3 + 2]; c++; } return c ? [r / c, g / c, b / c] : mean(gi); };
  const out = { pos: [], col: [], bone: [], idx: [] };
  const vert = (p, c, b) => { out.pos.push(p[0], p[1], p[2]); out.col.push(c[0], c[1], c[2]); out.bone.push(b); return out.pos.length / 3 - 1; };
  const bi = (nm) => Math.max(0, names.indexOf(nm));
  // een vlak (twee driehoeken) met de normaal naar buiten: `ctr` is het midden van het blok
  const quad = (a, b, c, d, ctr) => {
    const P = (i) => [out.pos[i * 3], out.pos[i * 3 + 1], out.pos[i * 3 + 2]];
    const A = P(a), B = P(b), C = P(c), D = P(d);
    const e1 = [B[0] - A[0], B[1] - A[1], B[2] - A[2]], e2 = [C[0] - A[0], C[1] - A[1], C[2] - A[2]];
    const nrm = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]];
    const mid = [(A[0] + B[0] + C[0] + D[0]) / 4 - ctr[0], (A[1] + B[1] + C[1] + D[1]) / 4 - ctr[1], (A[2] + B[2] + C[2] + D[2]) / 4 - ctr[2]];
    if (nrm[0] * mid[0] + nrm[1] * mid[1] + nrm[2] * mid[2] >= 0) out.idx.push(a, b, c, a, c, d); else out.idx.push(a, c, b, a, d, c);
  };
  // een blok met vier zijden tussen twee ringen van vier punten (zonder boven- en onderkant), `capTop` sluit de bovenkant
  const prism = (ringA, ringB, capTop) => {
    const ctr = [0, 1, 2].map((a) => [...ringA, ...ringB].reduce((s, p) => s + p.p[a], 0) / 8);
    const A = ringA.map((r) => vert(r.p, r.c, r.b)), B = ringB.map((r) => vert(r.p, r.c, r.b));
    for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; quad(A[i], A[j], B[j], B[i], ctr); }
    if (capTop) quad(A[0], A[1], A[2], A[3], ctr);
  };
  const box = (lo, hi, cTop, cBot, bTop, bBot, capTop) => {
    const xs = [lo[0], hi[0]], zs = [lo[2], hi[2]], corners = [[0, 0], [1, 0], [1, 1], [0, 1]];
    prism(corners.map(([i, j]) => ({ p: [xs[i], hi[1], zs[j]], c: cTop, b: bTop })), corners.map(([i, j]) => ({ p: [xs[i], lo[1], zs[j]], c: cBot, b: bBot })), capTop);
  };
  // een schuine koker van punt a naar punt b met halve zijde r, in de kleuren cA en cB en aan de botten bA en bB
  const tube = (a, b, rA, rB, cA, cB, bA, bB) => {
    const ax = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], len = Math.hypot(...ax) || 1;
    const t = [ax[0] / len, ax[1] / len, ax[2] / len];
    let u = [t[1] * 0 - t[2] * 0, t[2] * 1 - t[0] * 0, 0];   // t x (0,0,1)
    u = [t[1], -t[0], 0]; let ul = Math.hypot(...u); if (ul < 1e-4) { u = [1, 0, 0]; ul = 1; }
    u = [u[0] / ul, u[1] / ul, u[2] / ul];
    const w = [t[1] * u[2] - t[2] * u[1], t[2] * u[0] - t[0] * u[2], t[0] * u[1] - t[1] * u[0]];
    const ring = (c, r, col, bn) => [[1, 1], [-1, 1], [-1, -1], [1, -1]].map(([s, q]) => ({ p: [c[0] + (u[0] * s + w[0] * q) * r, c[1] + (u[1] * s + w[1] * q) * r, c[2] + (u[2] * s + w[2] * q) * r], c: col, b: bn }));
    prism(ring(a, rA, cA, bA), ring(b, rB, cB, bB), false);
  };
  // de straal van een lichaamsdeel: het 80e percentiel van de afstand van zijn punten tot de as a-b
  const radius = (gi, a, b, min) => {
    const ax = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], len = Math.hypot(...ax) || 1, t = ax.map((x) => x / len), ds = [];
    for (const v of G[gi].v) {
      const d = [pos[v * 3] - a[0], pos[v * 3 + 1] - a[1], pos[v * 3 + 2] - a[2]], k = d[0] * t[0] + d[1] * t[1] + d[2] * t[2];
      ds.push(Math.hypot(d[0] - t[0] * k, d[1] - t[1] * k, d[2] - t[2] * k));
    }
    ds.sort((x, y) => x - y);
    return Math.max(min, ds.length ? ds[Math.floor(ds.length * 0.8)] : min);
  };
  const gi = (k) => keys.indexOf(k);
  // kop
  { const g = G[gHead]; if (g.n) { const split = g.lo[1] + (g.hi[1] - g.lo[1]) * 0.6;
    box(g.lo, g.hi, meanOf(gHead, (v) => pos[v * 3 + 1] >= split), meanOf(gHead, (v) => pos[v * 3 + 1] < split), bi('Head'), bi('Head'), true); } }
  // romp
  { const g = G[gi('torso')]; if (g.n) box(g.lo, g.hi, mean(gi('torso')), mean(gi('torso')), bi('Chest'), bi('Hips'), true); }
  for (const s of ['L', 'R']) {
    const shoulder = rest[bi('UpperArm' + s)], wrist = rest[bi('Wrist' + s)], knee = rest[bi('LowerLeg' + s)], hip = rest[bi('UpperLeg' + s)], ankle = rest[bi('Foot' + s)];
    // arm: van de schouder tot net voorbij de pols (de hand); boven de kleur van de mouw, onder die van de hand
    const dir = [wrist[0] - shoulder[0], wrist[1] - shoulder[1], wrist[2] - shoulder[2]], dl = Math.hypot(...dir) || 1;
    const tip = [wrist[0] + dir[0] / dl * 0.1, wrist[1] + dir[1] / dl * 0.1, wrist[2] + dir[2] / dl * 0.1];
    if (G[gi('arm' + s)].n) { const r = radius(gi('arm' + s), shoulder, tip, 0.03); tube(shoulder, tip, r, r * 0.8, meanOf(gi('arm' + s), (v) => bone[v] === bi('UpperArm' + s)), meanOf(gi('arm' + s), (v) => bone[v] !== bi('UpperArm' + s)), bi('UpperArm' + s), bi('Wrist' + s)); }
    // been: bovenbeen van heup tot knie, onderbeen van knie tot de grond
    const floorY = G[gi('foot' + s)].n ? G[gi('foot' + s)].lo[1] : 0;
    const foot = [ankle[0] + 0.03, floorY, ankle[2]];
    if (G[gi('uLeg' + s)].n) { const r = radius(gi('uLeg' + s), hip, knee, 0.05), c = mean(gi('uLeg' + s)); tube(hip, knee, r, r * 0.85, c, c, bi('UpperLeg' + s), bi('LowerLeg' + s)); }
    if (G[gi('lLeg' + s)].n) { const r = radius(gi('lLeg' + s), knee, foot, 0.04), c = mean(gi('lLeg' + s)); tube(knee, foot, r * 0.9, r * 0.9, c, G[gi('foot' + s)].n ? mean(gi('foot' + s)) : c, bi('LowerLeg' + s), bi('Foot' + s)); }
  }
  const m = out.bone.length, si = new Uint8Array(m * 4), sw = new Uint8Array(m * 4);
  for (let v = 0; v < m; v++) { si[v * 4] = out.bone[v]; sw[v * 4] = 255; }
  return { n: m, pos: Float32Array.from(out.pos), col: Float32Array.from(out.col), si, sw, idx: Uint16Array.from(out.idx), tris: out.idx.length / 3 };
}
