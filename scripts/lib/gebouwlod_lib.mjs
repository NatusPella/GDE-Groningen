// Gedeeld door scripts/gebouwlod_test.mjs en scripts/perf/gebouwlod_meet.mjs (docs/LOD-GEBOUWEN.md): de gebouwen van de echte tegels
// ingepakt zoals farlod.js describeBuilding het doet (stijl uit models3d_buildings.js buildingLodStyle), de verre tegel gebouwd met
// workers/farmesh.js, en per gebouw (op zijn lodCenter) de driehoeken per niveau. Vraagt scripts/node3d.mjs vooraf (three in node).
const MB = await import('../../game/js/models3d_buildings.js');
const FM = await import('../../game/js/workers/farmesh.js');

const boundsOf = (pts) => {
  let a = Infinity, b = Infinity, c = -Infinity, d = -Infinity;
  for (const p of pts) { if (p[0] < a) a = p[0]; if (p[0] > c) c = p[0]; if (p[1] < b) b = p[1]; if (p[1] > d) d = p[1]; }
  return [a, b, c, d];
};
const rgb8 = (hex) => [(hex >> 16) & 255, (hex >> 8) & 255, hex & 255];

// rows: gebouwrijen van de tegels (pts, h, rk, hm, ...); landmarks blijven weg (die hebben hun eigen silhouet en soort)
export function packBuildings(rows) {
  const J = { b: [], ring: [], roofs: [] }, list = [];
  for (const b of rows) {
    if (b.landmark || !b.pts || b.pts.length < 3) continue;
    if (!b.bounds) b.bounds = boundsOf(b.pts);
    const s = MB.buildingLodStyle(b);
    const n = s.ring.length;
    if (n < 3) continue;
    const cx = (b.bounds[0] + b.bounds[2]) / 2, cy = (b.bounds[1] + b.bounds[3]) / 2, y0 = s.base || 0;
    const off = J.ring.length;
    for (const q of s.ring) J.ring.push(q[0], q[1]);
    const w = rgb8(s.wallHex), r = rgb8(s.roofHex);
    J.b.push(0, n, off, y0, y0 + s.depth, cx, cy, MB.ownBuildingModel(b) ? 1 : 0, ...w, ...r);
    J.roofs.push(s.roofKind || 0, s.eave || 0, s.ridge || 0);
    list.push({ b, cx, cy, n, style: s });
  }
  return { input: { b: Float64Array.from(J.b), ring: Float64Array.from(J.ring), roofs: Float64Array.from(J.roofs), sp: new Float32Array(0), sc: new Float32Array(0) }, list };
}

export function buildTile(input, { levels = 1, n3Err = 0.64 } = {}) {
  const info = [];
  const t0 = performance.now();
  const out = FM.farTile({ ...input, levels, n3Err, info });
  return { res: out.result, info, ms: performance.now() - t0 };
}

const trisOf = (p) => (p ? p.index.length / 3 : 0);
export const bytesOf = (p) => { if (!p) return 0; let s = p.index.byteLength; for (const k in p.attrs) s += p.attrs[k].array.byteLength; return s; };

// per gebouw (sleutel: lodCenter) de vensters en de driehoeken per niveau 1..3; plus NaN-telling
export function perBuilding(res) {
  const out = new Map();
  let nan = 0;
  for (const name of ['building1', 'building2', 'building3']) {
    const p = res[name];
    if (!p) continue;
    const pos = p.attrs.position.array, ctr = p.attrs.lodCenter.array, lv = p.attrs.lodLvl.array, ix = p.index;
    for (let i = 0; i < pos.length; i++) if (!Number.isFinite(pos[i])) nan++;
    for (let t = 0; t < ix.length; t += 3) {
      const v = ix[t];
      const key = ctr[v * 2].toFixed(3) + ',' + ctr[v * 2 + 1].toFixed(3);
      let e = out.get(key);
      if (!e) out.set(key, (e = { wins: new Set(), tris: [0, 0, 0, 0], box: [[Infinity, -Infinity, Infinity, -Infinity, -Infinity], [Infinity, -Infinity, Infinity, -Infinity, -Infinity], [Infinity, -Infinity, Infinity, -Infinity, -Infinity], [Infinity, -Infinity, Infinity, -Infinity, -Infinity]], col: [[0, 0, 0, 0], [0, 0, 0, 0], [0, 0, 0, 0], [0, 0, 0, 0]] }));
      const f = lv[v * 2], l = lv[v * 2 + 1];
      e.wins.add(f + '-' + l);
      for (let L = f; L <= l; L++) {
        e.tris[L]++;
        for (const k of [ix[t], ix[t + 1], ix[t + 2]]) {
          const bx = e.box[L];
          const x = pos[k * 3], y = pos[k * 3 + 1], z = pos[k * 3 + 2];
          if (x < bx[0]) bx[0] = x; if (x > bx[1]) bx[1] = x; if (z < bx[2]) bx[2] = z; if (z > bx[3]) bx[3] = z; if (y > bx[4]) bx[4] = y;
          const c = p.attrs.color.array;
          e.col[L][0] += c[k * 3]; e.col[L][1] += c[k * 3 + 1]; e.col[L][2] += c[k * 3 + 2]; e.col[L][3]++;
        }
      }
    }
  }
  return { map: out, nan };
}
export const levelTotals = (res) => ({ n1: trisOf(res.building1), n2: trisOf(res.building2), n3: trisOf(res.building3) });
export { trisOf };
