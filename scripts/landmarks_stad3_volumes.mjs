// Hero-landmarks stad 3: de volumes van een gebouw uit gemeten hoogtes: AHN (CC0, PDOK) nDSM = dsm - maaiveld op een raster van 2 m in het
// lokale kader van het model (x langs de lange as), binnen de BAG/OSM-omtrek (stad3data.js). Per gebouw: het maaiveld (de mediaan van het
// terrein rond het pand), de dakniveaus (pieken van het histogram), en per niveau de rechthoeken van de cellen. Het model (stad3volumes.js,
// gegenereerd) bouwt per rechthoek een volume op de omtrek. Dit script heeft data/cache/ahn nodig (GDE_AHN_SRC); zonder: SKIP.
//   node scripts/landmarks_stad3_volumes.mjs [id ...] [--print]   schrijft game/js/landmarks/stad3volumes.js (alle gebouwen; of toont alleen een kaart)
import '../scripts/node3d.mjs';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const { ndsmAt } = await import('./lib/ahn_ndsm.mjs');
const { STAD3 } = await import('../game/js/landmarks/stad3data.js');
const Kit = await import('../game/js/landmarks/stad3kit.js');
const args = process.argv.slice(2), print = args.includes('--print'), only = args.filter((a) => !a.startsWith('--'));
if (!fs.existsSync(process.env.GDE_AHN_SRC || 'C:/Users/abuis/GIT/GDE-Groningen/.claude/worktrees/integratie-0.74/data/cache/ahn')) { console.log('SKIP landmarks_stad3_volumes: geen data/cache/ahn (GDE_AHN_SRC)'); process.exit(0); }
const CELL = 2;
const inRing = (ring, x, z) => { let c = false; for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) { const a = ring[i], b = ring[j]; if ((a[1] > z) !== (b[1] > z) && x < ((b[0] - a[0]) * (z - a[1])) / (b[1] - a[1]) + a[0]) c = !c; } return c; };
const distRing = (ring, x, z) => { let m = 1e9; for (let i = 0; i < ring.length; i++) { const a = ring[i], b = ring[(i + 1) % ring.length], dx = b[0] - a[0], dz = b[1] - a[1], t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz || 1))); m = Math.min(m, Math.hypot(x - a[0] - t * dx, z - a[1] - t * dz)); } return m; };

function analyse(r) {
  const ca = Math.cos(r.angle), sa = Math.sin(r.angle), ring = r.ring;
  const sample = (x, z) => ndsmAt(r.x + x * ca - z * sa, r.y + x * sa + z * ca);
  const xs = ring.map((p) => p[0]), zs = ring.map((p) => p[1]);
  const X0 = Math.floor(Math.min(...xs) / CELL) * CELL, Z0 = Math.floor(Math.min(...zs) / CELL) * CELL;
  const NX = Math.ceil((Math.max(...xs) - X0) / CELL) + 1, NZ = Math.ceil((Math.max(...zs) - Z0) / CELL) + 1;
  // maaiveld: de mediaan van het terrein 5 tot 14 m buiten de omtrek
  const g = [];
  for (let x = X0 - 16; x < X0 + (NX + 8) * CELL; x += 2) for (let z = Z0 - 16; z < Z0 + (NZ + 8) * CELL; z += 2) {
    if (inRing(ring, x, z)) continue;
    const d = distRing(ring, x, z);
    if (d < 5 || d > 14) continue;
    const q = sample(x, z);
    if (Number.isFinite(q.dtm)) g.push(q.dtm);
  }
  g.sort((a, b) => a - b);
  const ground = g.length ? g[Math.floor(g.length / 2)] : NaN;
  const val = new Float32Array(NX * NZ).fill(NaN), inside = new Uint8Array(NX * NZ);
  let nodata = 0, cells = 0;
  for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) {
    const cx = X0 + (i + 0.5) * CELL, cz = Z0 + (j + 0.5) * CELL;
    let any = inRing(ring, cx, cz);
    if (!any) any = Kit.sliceBox(Kit.ccwRing(ring), cx - CELL / 2, cx + CELL / 2, cz - CELL / 2, cz + CELL / 2).length > 0; // the cell touches the outline anywhere
    if (!any) continue;
    inside[j * NX + i] = 1;
    if (inRing(ring, cx, cz)) { cells++; const q = sample(cx, cz); if (Number.isFinite(q.dsm)) val[j * NX + i] = q.dsm - ground; else nodata++; }
  }
  // gaten vullen met de dichtstbijzijnde geldige cel (breedte-eerst), ook de randcellen waarvan het hart buiten de omtrek valt
  const fill = () => {
    const out = val.slice();
    for (let pass = 0; pass < 30; pass++) {
      let changed = false;
      const cur = out.slice();
      for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) {
        const k = j * NX + i;
        if (!inside[k] || Number.isFinite(cur[k])) continue;
        let s = 0, c = 0;
        for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const a = i + di, b = j + dj; if (a < 0 || b < 0 || a >= NX || b >= NZ) continue; const v = cur[b * NX + a]; if (Number.isFinite(v)) { s += v; c++; } }
        if (c) { out[k] = s / c; changed = true; }
      }
      if (!changed) break;
    }
    return out;
  };
  const noData = new Uint8Array(NX * NZ);
  for (let k = 0; k < val.length; k++) if (inside[k] && !Number.isFinite(val[k])) noData[k] = 1;
  const v = fill();
  // glasdaken: de AHN meet geen terugkaatsing op glas; een samenhangend stuk van ten minste 6 cellen zonder meting is een glazen dak (de plek bewezen, de vorm niet)
  const glass = [];
  {
    const seen = new Uint8Array(NX * NZ);
    for (let k0 = 0; k0 < noData.length; k0++) {
      if (!noData[k0] || seen[k0]) continue;
      const st = [k0], comp = []; seen[k0] = 1;
      while (st.length) { const k = st.pop(); comp.push(k); const i = k % NX, j = Math.floor(k / NX); for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) { const a = i + di, b = j + dj; if (a < 0 || b < 0 || a >= NX || b >= NZ) continue; const q = b * NX + a; if (noData[q] && !seen[q]) { seen[q] = 1; st.push(q); } } }
      if (comp.length < 6) continue;
      let i0 = 1e9, i1 = -1, j0 = 1e9, j1 = -1;
      for (const k of comp) { const i = k % NX, j = Math.floor(k / NX); i0 = Math.min(i0, i); i1 = Math.max(i1, i); j0 = Math.min(j0, j); j1 = Math.max(j1, j); }
      if (comp.length < 0.5 * (i1 - i0 + 1) * (j1 - j0 + 1)) continue; // geen compact stuk: geen glasdak (een rechthoek eromheen zou het dak van het gebouw bedekken)
      // het dak eromheen: de mediane gevulde waarde van de ring van cellen rond het stuk
      const ring = [];
      for (let j = j0 - 1; j <= j1 + 1; j++) for (let i = i0 - 1; i <= i1 + 1; i++) { if (i < 0 || j < 0 || i >= NX || j >= NZ) continue; const q = j * NX + i; if (inside[q] && !noData[q] && Number.isFinite(v[q])) ring.push(v[q]); }
      ring.sort((a, b) => a - b);
      glass.push({ rect: [X0 + i0 * CELL, X0 + (i1 + 1) * CELL, Z0 + j0 * CELL, Z0 + (j1 + 1) * CELL], n: comp.length, around: ring.length ? Math.round(ring[Math.floor(ring.length / 2)] * 2) / 2 : 0 });
    }
  }
  // dakniveaus: de pieken van het histogram (bakken van 1 m)
  const bins = new Map();
  for (let k = 0; k < v.length; k++) if (inside[k] && Number.isFinite(v[k])) { const b = Math.round(v[k]); bins.set(b, (bins.get(b) || 0) + 1); }
  const sm = (b) => (bins.get(b - 1) || 0) + (bins.get(b) || 0) * 2 + (bins.get(b + 1) || 0);
  const cand = [...bins.keys()].sort((a, b) => sm(b) - sm(a));
  const peaks = [];
  const minCount = Math.max(5, Math.round(cells * 0.012));
  for (const b of cand) { if (sm(b) / 4 < minCount && peaks.length) break; if (peaks.every((p) => Math.abs(p - b) >= 5)) peaks.push(b); }
  peaks.sort((a, b) => a - b);
  let lv = new Int16Array(NX * NZ).fill(-1);
  const assign = () => { for (let k = 0; k < v.length; k++) if (inside[k] && Number.isFinite(v[k])) { let bi = 0; for (let q = 1; q < peaks.length; q++) if (Math.abs(peaks[q] - v[k]) < Math.abs(peaks[bi] - v[k])) bi = q; lv[k] = bi; } };
  assign();
  // twee keer een meerderheidsfilter (3 x 3): kleine bobbels en gerafelde randen weg
  for (let pass = 0; pass < 2; pass++) {
    const nx = lv.slice();
    for (let j = 1; j < NZ - 1; j++) for (let i = 1; i < NX - 1; i++) {
      const k = j * NX + i; if (!inside[k]) continue;
      const cnt = new Map();
      for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) { const q = lv[(j + dj) * NX + i + di]; if (q >= 0) cnt.set(q, (cnt.get(q) || 0) + 1); }
      let best = lv[k], bc = cnt.get(lv[k]) || 0;
      for (const [q, c] of cnt) if (c > bc + 1) { best = q; bc = c; }
      nx[k] = best;
    }
    lv = nx;
  }
  // niveaus die te klein blijven (minder dan 6 cellen) gaan naar hun grootste buur
  const levelCells = peaks.map((_, q) => { let n = 0; for (let k = 0; k < lv.length; k++) if (lv[k] === q) n++; return n; });
  // cellen van te kleine niveaus gaan naar het niveau met de dichtstbijzijnde hoogte
  const alive = peaks.map((_, q) => q).filter((q) => levelCells[q] >= 6);
  for (let k = 0; k < lv.length; k++) if (lv[k] >= 0 && levelCells[lv[k]] < 6) { let bq = alive[0]; for (const q of alive) if (Math.abs(peaks[q] - v[k]) < Math.abs(peaks[bq] - v[k])) bq = q; lv[k] = bq; }
  for (let q = 0; q < peaks.length; q++) levelCells[q] = alive.includes(q) ? levelCells.length && (() => { let n = 0; for (let k = 0; k < lv.length; k++) if (lv[k] === q) n++; return n; })() : 0;
  // per niveau: de mediaan van de ruwe waarden en de rechthoeken (rij-runs, verticaal samengevoegd)
  const levels = [];
  for (let q = 0; q < peaks.length; q++) {
    if (levelCells[q] < 6) continue;
    const vals = [];
    const mask = new Uint8Array(NX * NZ);
    for (let k = 0; k < lv.length; k++) if (lv[k] === q) { mask[k] = 1; if (Number.isFinite(v[k])) vals.push(v[k]); }
    // de rechthoeken: telkens de grootste rechthoek van de overgebleven cellen (histogrammethode), tot er niets of een enkele cel over is
    const rects = [];
    for (let guard = 0; guard < 400; guard++) {
      const hgt = new Int32Array(NX);
      let best = null;
      for (let j = 0; j < NZ; j++) {
        for (let i = 0; i < NX; i++) hgt[i] = mask[j * NX + i] ? hgt[i] + 1 : 0;
        const st = [];
        for (let i = 0; i <= NX; i++) {
          const cur = i < NX ? hgt[i] : 0;
          let start = i;
          while (st.length && st[st.length - 1].h >= cur) { const t = st.pop(); const area = t.h * (i - t.i); if (!best || area > best.area) best = { area, i0: t.i, i1: i, j0: j - t.h + 1, j1: j + 1 }; start = t.i; }
          st.push({ i: start, h: cur });
        }
      }
      if (!best || best.area < 2) break;
      rects.push({ i0: best.i0, i1: best.i1, j0: best.j0, j1: best.j1 });
      for (let j = best.j0; j < best.j1; j++) for (let i = best.i0; i < best.i1; i++) mask[j * NX + i] = 0;
    }
    // wat over is (losse cellen): als eigen rechthoek van een cel, zodat het gebouw dicht blijft
    for (let k = 0; k < mask.length; k++) if (mask[k]) { const j = Math.floor(k / NX), i = k % NX; rects.push({ i0: i, i1: i + 1, j0: j, j1: j + 1 }); }
    if (vals.length < 3) continue;
    vals.sort((a, b) => a - b);
    const h = Math.round(vals[Math.floor(vals.length / 2)] * 2) / 2;
    levels.push({ h, open: h < 2.5, n: levelCells[q], p10: +vals[Math.floor(vals.length * 0.1)].toFixed(1), p90: +vals[Math.floor(vals.length * 0.9)].toFixed(1), rects: rects.map((o) => [X0 + o.i0 * CELL, X0 + o.i1 * CELL, Z0 + o.j0 * CELL, Z0 + o.j1 * CELL]) });
  }
  levels.sort((a, b) => a.h - b.h);
  // een niveau lager dan 2,5 m is open terrein binnen de omtrek (een binnenplaats, een poort): geen volume
  const all = [...v].filter((x, k) => inside[k] && Number.isFinite(x)).sort((a, b) => a - b);
  if (all.length < 20 || !Number.isFinite(ground)) return null;
  return { id: r.id, ground: +ground.toFixed(2), cell: CELL, cells, nodata, hmax: +all[all.length - 1].toFixed(1), hmedian: +all[Math.floor(all.length / 2)].toFixed(1), levels, glass, map: { X0, Z0, NX, NZ, lv, inside, peaks } };
}

const rows = [];
for (const r of STAD3) {
  if (only.length && !only.includes(r.id)) continue;
  const a = analyse(r);
  if (!a) { console.log(`${r.id}: geen AHN-tegel in data/cache/ahn voor dit gebouw: geen volumes (het model houdt de strooken)`); continue; }
  if (print || only.length) {
    console.log(`${a.id}: maaiveld ${a.ground} m NAP, ${a.cells} cellen (${a.nodata} zonder meting), max ${a.hmax} m, mediaan ${a.hmedian} m, niveaus ${a.levels.map((l) => `${l.h} m (${l.n} cellen, ${l.rects.length} rechthoeken)`).join('; ')}`);
    if (print) for (let j = 0; j < a.map.NZ; j++) { let s = ''; for (let i = 0; i < a.map.NX; i++) { const k = j * a.map.NX + i; s += !a.map.inside[k] ? ' ' : a.map.lv[k] < 0 ? '?' : String.fromCharCode(97 + a.map.lv[k]); } console.log(s); }
  }
  rows.push({ id: a.id, ground: a.ground, cell: CELL, cells: a.cells, nodata: a.nodata, hmax: a.hmax, hmedian: a.hmedian, levels: a.levels, glass: a.glass });
}
if (args.includes('--check')) {
  // de tabel tegen de AHN: elk niveau van de tabel heeft een niveau in de data binnen 0,5 m (zonder AHN-tegels: SKIP)
  const { STAD3_VOLUMES } = await import('../game/js/landmarks/stad3volumes.js');
  let bad = 0;
  for (const r of rows) { const c = STAD3_VOLUMES.find((q) => q.id === r.id); if (!c) { bad++; console.log(`ONTBREEKT ${r.id}`); continue; } for (const l of c.levels) if (!r.levels.some((q) => Math.abs(q.h - l.h) <= 0.5)) { bad++; console.log(`AFWIJKING ${r.id}: ${l.h} m niet in de AHN`); } }
  console.log(`${rows.length} gebouwen gecontroleerd tegen de AHN, ${bad} afwijkingen`);
  process.exit(bad ? 1 : 0);
}
if (!only.length) {
  const body = rows.map((r) => `  { id: '${r.id}', ground: ${r.ground}, cells: ${r.cells}, nodata: ${r.nodata}, hmax: ${r.hmax}, hmedian: ${r.hmedian},\n    levels: [\n${r.levels.map((l) => `      { h: ${l.h}, open: ${l.open}, n: ${l.n}, p10: ${l.p10}, p90: ${l.p90}, rects: ${JSON.stringify(l.rects)} },`).join('\n')}\n    ],\n    glass: ${JSON.stringify(r.glass)} },`).join('\n');
  fs.writeFileSync(path.join(ROOT, 'game/js/landmarks/stad3volumes.js'), `// Hero-landmarks stad 3: de volumes per gebouw uit gemeten hoogtes (AHN, CC0): maaiveld, dakniveaus en de rechthoeken van de cellen van 2 m in het
// lokale kader van het model. GEGENEREERD door scripts/landmarks_stad3_volumes.mjs (niet met de hand bewerken). h: de mediaan van de nDSM in dat niveau (m),
// p10/p90: de spreiding, n: aantal cellen. Zie docs/LANDMARKS-STAD-3.md.
export const STAD3_VOLUMES = [\n${body}\n];\n`);
  console.log(`${rows.length} gebouwen geschreven`);
}
