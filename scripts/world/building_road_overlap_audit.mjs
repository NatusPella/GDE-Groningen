// Gebouwen op de rijbaan, van elke grootte en soort (melding eigenaar 29-11: "een vierkant huis midden op de weg"
// in Stadskanaal). Breidt scripts/world/road_blocks_audit.mjs uit, dat alleen kleine gebouwen (< 40 m2) telt.
//
//   node scripts/world/building_road_overlap_audit.mjs [--world <map>] [--window x0,y0,x1,y1] [--list] [--strict] [--json]
//
// Per gebouw: het oppervlak van de omtrek dat op de rijbaan ligt (autowegen op maaiveld, halve breedte uit de tegel),
// bemonsterd op een raster van 1 m (2 m boven 2000 m2). Gebouwen die het spel zelf laat vallen (misplacedBuilding) tellen
// niet mee: die zijn al weg. Wat overblijft met > 30% of > 15 m2 op de rijbaan is "ernstig". Gebouwen met een naam, een
// landmark of passages (doorgang) staan op een lijst van toegestane gevallen.
//
// 10-12 (F3o): de doorgangen en deuren rekent de audit nu zoals het spel (passages.js passagesOf en doorsOf over dezelfde
// kaart): een provinciegebouw draagt in de tegel geen passages (pack_tiles laat ze weg, het spel rekent ze bij het eerste
// contact uit). Een straat door een gebouw (tunnel=building_passage, covered=yes, een galerij op layer 1) is in het spel een
// open doorgang, een inrit die in de gevel eindigt een deur: dat is geen gebouw op de weg. Wat ernstig blijft, valt in twee
// soorten: 'blok' (> 30% op de rijbaan, of het grondvlak komt dichter dan CLEAR = 1,5 m bij de hartlijn, de grens die de
// wereldbouw zelf houdt, building_clearance.mjs) en 'rand' (een gevel over de rand van de rijbaan; de hartlijn blijft vrij,
// meestal een straat zonder breedtetag waarvan de klassebreedte, 6,5 m voor een woonstraat, breder is dan de straat).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import '../node3d.mjs';
import { worldDir } from '../lib/worldlocator.mjs';

const A = await import('./world_audit.mjs');
const PF = await import('../../game/js/propfilter.js');
const PS = await import('../../game/js/passages.js');
const { CLEAR } = await import('./building_clearance.mjs');
const G = await import('../../game/js/gdt.js');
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

const segDist = (x, y, a, b) => { const dx = b[0] - a[0], dy = b[1] - a[1], L2 = dx * dx + dy * dy || 1e-9; const t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (y - a[1]) * dy) / L2)); return Math.hypot(a[0] + dx * t - x, a[1] + dy * t - y); };
const lineDist = (x, y, P) => { let d = Infinity; for (let i = 0; i + 1 < P.length; i++) d = Math.min(d, segDist(x, y, P[i], P[i + 1])); return d; };

// -> { area, over, share, cx, cy, cdist }: oppervlak, oppervlak op de rijbaan, aandeel, kleinste afstand tot de hartlijn van die rijbaan
export function overlapOf(J, pts) {
  const area = ringArea(pts);
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const p of pts) { x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); y0 = Math.min(y0, p[1]); y1 = Math.max(y1, p[1]); }
  const step = area > 2000 ? 2 : 1;
  let n = 0, hit = 0, sx = 0, sy = 0, cdist = Infinity;
  for (let x = x0 + step / 2; x < x1; x += step) for (let y = y0 + step / 2; y < y1; y += step) {
    if (!inPoly(x, y, pts)) continue;
    n++;
    const r = J.onRoad(x, y);
    if (r) { hit++; sx += x; sy += y; cdist = Math.min(cdist, lineDist(x, y, r.pts)); }
  }
  const over = n ? (hit / n) * area : 0;
  return { area, over, share: n ? hit / n : 0, cx: hit ? sx / hit : (x0 + x1) / 2, cy: hit ? sy / hit : (y0 + y1) / 2, cdist };
}

export const allowed = (b) => !!(b.name || b.landmark || (b.passages && b.passages.length));
export const severe = (o) => o.share > SEVERE_SHARE || o.over > SEVERE_AREA;
const CAR = new Set(['major', 'normal', 'minor']);
// de opening die het spel in het gebouw maakt voor een autoweg: 'doorgang' (passages.js), 'deur' (een inrit die in de gevel eindigt), of null
export function openingOf(M, b) {
  if (!b.bounds) { let a = Infinity, c = Infinity, d = -Infinity, e = -Infinity; for (const p of b.pts) { a = Math.min(a, p[0]); d = Math.max(d, p[0]); c = Math.min(c, p[1]); e = Math.max(e, p[1]); } b.bounds = [a, c, d, e]; }
  if (PS.passagesOf(M, b).some((p) => CAR.has(p.cat))) return 'doorgang';
  if (PS.doorsOf(M, b).some((d) => CAR.has(d.cat))) return 'deur';
  return null;
}
// blok: meer dan 30% op de rijbaan, of dichter dan CLEAR bij de hartlijn; anders een gevel over de rand van de rijbaan.
// CLEAR_TOL: de wereldbouw zet een hoekpunt op precies CLEAR; het raster van 1 m meet daar 1,49 m
export const CLEAR_TOL = 0.1;
export const kindOf = (o) => (o.share > SEVERE_SHARE || o.cdist < CLEAR - CLEAR_TOL ? 'blok' : 'rand');

export function runOverlap(out, { window: w = null, includeAll = false } = {}) {
  const W = A.loadWorld(out), J = A.judgeWorld(W), M = A.mapShim(W);
  // de tegels uit de oude Ommeland-data (build_province.mjs fillOldExtent): hun gebouwen zijn dozen (derive_tiles.mjs dropStaleBoxes)
  const ix = JSON.parse(fs.readFileSync(path.join(out, 'index-provincie.json'), 'utf8'));
  const oldTile = (x, y) => { const t = ix.tiles[G.tileKey(...G.tileIndexOf(x, y))]; return !!t && t.src === 'ommeland'; };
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
    // de opening zoals het spel hem maakt (alleen waar het ertoe doet: ernstig en zonder naam of landmark)
    const opening = severe(o) && !allowed(b) ? openingOf(M, b) : null;
    rows.push({ gid: b.gid, osm: b.osm || null, type: b.type, name: b.name || null, hsrc: b.hsrc || null, h: b.h, hm: b.hm, area: Math.round(o.area), over: +o.over.toFixed(1), share: +o.share.toFixed(2), cdist: Number.isFinite(o.cdist) ? +o.cdist.toFixed(2) : null, x: Math.round(o.cx), y: Math.round(o.cy), allowed: allowed(b) || !!opening, opening, severe: severe(o), kind: kindOf(o), old: oldTile(x, y) });
  }
  rows.sort((a, b) => b.over - a.over);
  const bad = rows.filter((r) => r.severe && !r.allowed);
  // staleBoxes: een doos van de oude data die ernstig op een autoweg ligt (ook met een doorgang erin): de bouw laat die weg
  return { total, rows, bad, blocks: bad.filter((r) => r.kind === 'blok'), edges: bad.filter((r) => r.kind === 'rand'), staleBoxes: rows.filter((r) => r.old && r.severe && !r.name) };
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
  console.log(`gebouwen ${R.total}, met rijbaanoverlap (na filter) ${R.rows.length}, ernstig en niet toegestaan ${R.bad.length} (blok ${R.blocks.length}, rand ${R.edges.length}); met een doorgang of deur zoals in het spel ${R.rows.filter((r) => r.opening).length}`);
  const byType = {};
  for (const r of R.bad) byType[r.type] = (byType[r.type] || 0) + 1;
  console.log('ernstig per soort: ' + JSON.stringify(byType));
  if (args.includes('--list')) for (const r of R.bad.slice(0, 80)) console.log('  ' + JSON.stringify(r));
  if (args.includes('--strict') && R.bad.length) { console.log('TE VEEL: ' + R.bad.length); process.exit(1); }
}
if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url))) await main();   // Windows en Linux/macOS: de leidende slash van /home/... mag niet weg
