// Gebouwen op de rijbaan, van elke grootte en soort (melding eigenaar 29-11: "een vierkant huis midden op de weg"
// in Stadskanaal). Breidt scripts/world/road_blocks_audit.mjs uit, dat alleen kleine gebouwen (< 40 m2) telt.
//
//   node scripts/world/building_road_overlap_audit.mjs [--world <map>] [--window x0,y0,x1,y1] [--list] [--strict] [--json]
//
// Per gebouw: het oppervlak van de omtrek dat op de rijbaan ligt (autowegen op maaiveld, halve breedte uit de tegel),
// bemonsterd op een raster van 1 m (2 m boven 2000 m2). Gebouwen die het spel zelf laat vallen (misplacedBuilding) tellen
// niet mee: die zijn al weg. Wat overblijft met > 30% of > 15 m2 op de rijbaan is "ernstig". Gebouwen met een naam, een
// landmark of passages (doorgang) staan op een lijst van toegestane gevallen.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import '../node3d.mjs';
import { worldDir } from '../lib/worldlocator.mjs';

const A = await import('./world_audit.mjs');
const PF = await import('../../game/js/propfilter.js');
const { ringArea } = await import('../../game/js/buildingcap.js');

export const SEVERE_SHARE = 0.3;
export const SEVERE_AREA = 15;
// Stadskanaal, Musselkanaal, Mussel en de rand van Ter Apel (wereld-xy in m)
export const STADSKANAAL_WINDOW = [20000, 18000, 38000, 38000];

const inPoly = (x, y, P) => {
  let c = false;
  for (let i = 0, j = P.length - 1; i < P.length; j = i++) if ((P[i][1] > y) !== (P[j][1] > y) && x < ((P[j][0] - P[i][0]) * (y - P[i][1])) / (P[j][1] - P[i][1]) + P[i][0]) c = !c;
  return c;
};

// -> { area, over, share, cx, cy }: oppervlak, oppervlak op de rijbaan, aandeel
export function overlapOf(J, pts) {
  const area = ringArea(pts);
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const p of pts) { x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); y0 = Math.min(y0, p[1]); y1 = Math.max(y1, p[1]); }
  const step = area > 2000 ? 2 : 1;
  let n = 0, hit = 0, sx = 0, sy = 0;
  for (let x = x0 + step / 2; x < x1; x += step) for (let y = y0 + step / 2; y < y1; y += step) {
    if (!inPoly(x, y, pts)) continue;
    n++;
    if (J.onRoad(x, y)) { hit++; sx += x; sy += y; }
  }
  const over = n ? (hit / n) * area : 0;
  return { area, over, share: n ? hit / n : 0, cx: hit ? sx / hit : (x0 + x1) / 2, cy: hit ? sy / hit : (y0 + y1) / 2 };
}

export const allowed = (b) => !!(b.name || b.landmark || (b.passages && b.passages.length));
export const severe = (o) => o.share > SEVERE_SHARE || o.over > SEVERE_AREA;

export function runOverlap(out, { window: w = null, includeAll = false } = {}) {
  const W = A.loadWorld(out), J = A.judgeWorld(W), M = A.mapShim(W);
  const rows = [];
  let total = 0;
  for (const b of W.buildingRows) {
    if (!b.pts || b.pts.length < 3 || b.type === 'roof' || b.type === 'houseboat') continue;
    const x = b.pts[0][0], y = b.pts[0][1];
    if (w && (x < w[0] || x > w[2] || y < w[1] || y > w[3])) continue;
    total++;
    const dropped = PF.misplacedBuilding(M, b);
    if (dropped && !includeAll) continue;
    const o = overlapOf(J, b.pts);
    if (o.over < 1) continue;
    rows.push({ gid: b.gid, osm: b.osm || null, type: b.type, name: b.name || null, hsrc: b.hsrc || null, h: b.h, hm: b.hm, area: Math.round(o.area), over: +o.over.toFixed(1), share: +o.share.toFixed(2), x: Math.round(o.cx), y: Math.round(o.cy), allowed: allowed(b), severe: severe(o) });
  }
  rows.sort((a, b) => b.over - a.over);
  return { total, rows, bad: rows.filter((r) => r.severe && !r.allowed) };
}

async function main() {
  const args = process.argv.slice(2);
  const arg = (k) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : null; };
  const out = arg('--world') ? path.resolve(arg('--world')) : worldDir();
  if (!fs.existsSync(path.join(out, 'index-provincie.json'))) { console.log('SKIP geen game/world met de provinciegegevens'); return; }
  const wa = arg('--window');
  const w = wa === 'stadskanaal' ? STADSKANAAL_WINDOW : wa ? wa.split(',').map(Number) : null;
  const R = runOverlap(out, { window: w });
  if (args.includes('--json')) { console.log(JSON.stringify(R)); return; }
  console.log(`gebouwen ${R.total}, met rijbaanoverlap (na filter) ${R.rows.length}, ernstig en niet toegestaan ${R.bad.length}`);
  const byType = {};
  for (const r of R.bad) byType[r.type] = (byType[r.type] || 0) + 1;
  console.log('ernstig per soort: ' + JSON.stringify(byType));
  if (args.includes('--list')) for (const r of R.bad.slice(0, 80)) console.log('  ' + JSON.stringify(r));
  if (args.includes('--strict') && R.bad.length) { console.log('TE VEEL: ' + R.bad.length); process.exit(1); }
}
if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url))) await main();   // Windows en Linux/macOS: de leidende slash van /home/... mag niet weg
