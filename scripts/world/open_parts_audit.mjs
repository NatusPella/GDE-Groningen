// Audit (28-11, museum bug "delen zijn binnen die buiten zijn"): which buildings with `parts` (building:part pieces)
// hold open air inside their footprint, i.e. footprint ground that no part covers (a court, a pond, a slot between pavilions)?
//   node scripts/world/open_parts_audit.mjs            (loads the city: minutes; needs data/cache/province or GDE_PROVINCE_SRC)
// Output per building: name, parts, open components (area m2, bbox). Pure reading, writes nothing.
import '../node3d.mjs';
const { loadStadData } = await import('../lib/loadworld.mjs');
const { pointInPolygon } = await import('../../game/js/util.js');
const city = await loadStadData();
const S = 0.5, MIN = 15;
let withParts = 0;
for (const b of city.buildings) {
  if (!b.parts || !b.parts.length) continue;
  withParts++;
  const xs = b.pts.map((p) => p[0]), ys = b.pts.map((p) => p[1]);
  const x0 = Math.min(...xs), y0 = Math.min(...ys), NX = Math.ceil((Math.max(...xs) - x0) / S) + 1, NY = Math.ceil((Math.max(...ys) - y0) / S) + 1;
  const cell = new Uint8Array(NX * NY);
  for (let i = 0; i < NX; i++) for (let j = 0; j < NY; j++) {
    const x = x0 + (i + 0.5) * S, y = y0 + (j + 0.5) * S;
    if (pointInPolygon(x, y, b.pts) && !b.parts.some((p) => pointInPolygon(x, y, p.pts))) cell[i * NY + j] = 1;
  }
  const seen = new Uint8Array(NX * NY), comps = [];
  for (let s = 0; s < cell.length; s++) {
    if (!cell[s] || seen[s]) continue;
    const q = [s]; seen[s] = 1; let n = 0, a = 1e9, c = -1e9, d = 1e9, e = -1e9;
    while (q.length) {
      const k = q.pop(); n++; const i = Math.floor(k / NY), j = k % NY;
      a = Math.min(a, i); c = Math.max(c, i); d = Math.min(d, j); e = Math.max(e, j);
      for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const ni = i + di, nj = j + dj; if (ni < 0 || nj < 0 || ni >= NX || nj >= NY) continue; const t = ni * NY + nj; if (cell[t] && !seen[t]) { seen[t] = 1; q.push(t); } }
    }
    if (n * S * S >= MIN) comps.push({ area: +(n * S * S).toFixed(1), bbox: [x0 + a * S, y0 + d * S, x0 + (c + 1) * S, y0 + (e + 1) * S].map((v) => +v.toFixed(1)) });
  }
  console.log(`${b.name || b.type || '(naamloos)'}: ${b.parts.length} delen, ${comps.length} open stukken`, JSON.stringify(comps));
}
console.log(`${withParts} gebouwen met delen`);
