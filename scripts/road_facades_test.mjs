// Carriageways narrowed where a facade stands on them (scripts/world/road_facades.mjs, #1460 F4a):
// the 172 facades over the edge of the drawn road. Pure: made-up streets, no world needed
// (the provincewide count is road_blocks_test.mjs, over the built world).
//   node scripts/road_facades_test.mjs
import { narrowRoadsAtFacades, FACADE, floorOf, wayKey } from './world/road_facades.mjs';
import { deriveFeatures } from './world/derive_tiles.mjs';

let fails = 0, n = 0;
const ok = (c, m, extra = '') => { n++; if (!c) { fails++; console.log('FAIL ' + m + (extra !== '' ? ' (' + extra + ')' : '')); } };

const rect = (x, y, w, h) => [[x, y], [x + w, y], [x + w, y + h], [x, y + h], [x, y]];
const street = (pts, o = {}) => ({ pts, cat: 'normal', type: 'residential', width: 6.5, widthSrc: 'class', bridge: false, lanesFwd: 1, lanesBwd: 1, laneW: 2.75, name: 'Nieuwstad', ...o });
const house = (pts, o = {}) => ({ pts, type: 'house', h: 6, ...o });
const len = (P) => P.reduce((s, p, i) => (i ? s + Math.hypot(p[0] - P[i - 1][0], p[1] - P[i - 1][1]) : 0), 0);
const segD = (x, y, a, b) => { const dx = b[0] - a[0], dy = b[1] - a[1], L2 = dx * dx + dy * dy || 1e-9; const t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (y - a[1]) * dy) / L2)); return Math.hypot(a[0] + dx * t - x, a[1] + dy * t - y); };
// the area of a footprint on the carriageways (1 m raster, as building_road_overlap_audit.mjs)
function overOf(roads, P) {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const p of P) { x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); y0 = Math.min(y0, p[1]); y1 = Math.max(y1, p[1]); }
  let hit = 0;
  for (let x = x0 + 0.5; x < x1; x++) for (let y = y0 + 0.5; y < y1; y++) if (roads.some((r) => r.pts.some((p, i) => i && segD(x, y, r.pts[i - 1], p) < r.width / 2))) hit++;
  return hit;
}
// the chain of pieces from (x0, y) on: widths in order, and no step above STEP
function chain(roads) {
  const rs = roads.slice().sort((a, b) => a.pts[0][0] - b.pts[0][0]);
  for (let i = 1; i < rs.length; i++) {
    const a = rs[i - 1], b = rs[i];
    ok(a.pts[a.pts.length - 1][0] === b.pts[0][0] && a.pts[a.pts.length - 1][1] === b.pts[0][1], 'de stukken sluiten precies op elkaar aan', JSON.stringify([a.pts[a.pts.length - 1], b.pts[0]]));
    ok(Math.abs(a.width - b.width) <= FACADE.STEP + 1e-9, 'geen stap in de stoeprand boven ' + FACADE.STEP + ' m', a.width + ' / ' + b.width);
  }
  return rs;
}

// 1. a house on the building line, 1.5 m from the centreline of a 6.5 m street: the street narrows there, and only there
{
  const roads = [street([[0, 0], [60, 0], [120, 0]])];
  const b = house(rect(50, 1.5, 12, 9));
  ok(overOf(roads, b.pts) > 15, 'vooraf staat de gevel ruim op de rijbaan', overOf(roads, b.pts));
  const rep = narrowRoadsAtFacades(roads, [b]);
  ok(rep.narrowed === 1 && rep.pieces > 0, 'de straat is in stukken gesmald', JSON.stringify(rep));
  const rs = chain(roads);
  ok(Math.abs(rs.reduce((s, r) => s + len(r.pts), 0) - 120) < 0.05, 'samen even lang als de straat');
  ok(rs[0].width === 6.5 && rs[rs.length - 1].width === 6.5, 'de uiteinden houden hun breedte', rs[0].width + ' ' + rs[rs.length - 1].width);
  const at = rs.find((r) => r.pts[0][0] <= 56 && r.pts[r.pts.length - 1][0] >= 56);
  ok(at.width === floorOf(roads[0]) && at.width === FACADE.MIN_W, 'naast het huis de smalste woonstraat', at.width);
  ok(at.widthSrc === 'facade' && rs[0].widthSrc === 'class', 'het gesmalde stuk zegt waarom');
  ok(overOf(roads, b.pts) <= 15, 'daarna staat de gevel niet meer op de rijbaan (meer dan 15 m2)', overOf(roads, b.pts));
  ok(rs.every((r) => r.name === 'Nieuwstad' && r.lanesFwd === 1 && r.laneW === 2.75), 'elk stuk houdt de velden van de weg');
  ok(rs.every((r) => (r.sp || r.pts[0])[0] === 0 && (r.sp || r.pts[0])[1] === 0), 'elk stuk kiest het wegdek bij het beginpunt van de straat (geen lappendeken van klinkers en asfalt)', JSON.stringify(rs.map((r) => r.sp || r.pts[0])));
  ok(rs.filter((r) => r.width < 6.5).every((r) => r.pts[0][0] >= 50 - FACADE.PAD - 4 * FACADE.TAPER_L - 1e-6 && r.pts[r.pts.length - 1][0] <= 62 + FACADE.PAD + 4 * FACADE.TAPER_L + 1e-6), 'de versmalling blijft bij het huis');
}
// 1b. one block that touches the street at two ends (a U round a forecourt): the middle keeps its width (#1846)
{
  const roads = [street([[0, 0], [160, 0]])];
  const u = [[10, 1.5], [25, 1.5], [25, 10], [135, 10], [135, 1.5], [150, 1.5], [150, 20], [10, 20], [10, 1.5]];
  narrowRoadsAtFacades(roads, [house(u)]);
  const at = (x) => roads.find((r) => r.pts[0][0] <= x && r.pts[r.pts.length - 1][0] >= x).width;
  ok(at(17) === FACADE.MIN_W && at(142) === FACADE.MIN_W, 'smal bij beide vleugels', at(17) + ' / ' + at(142));
  ok(at(80) === 6.5, 'midden voor het voorplein op breedte', at(80));
  chain(roads);
}
// 1c. a filled street (9 m): a corner 2.5 m into the carriageway narrows it, however small its area (#1846)
{
  const roads = [street([[0, 0], [100, 0]], { width: 9, widthSrc: 'gevels' })];
  narrowRoadsAtFacades(roads, [house(rect(40, 2, 2, 6))]);
  ok(Math.min(...roads.map((r) => r.width)) < 4, 'een diepe hoek smalt de gevulde straat', Math.min(...roads.map((r) => r.width)));
}
// 2. the free distance decides: a facade at 2.5 m gives a street of 4.8 m, a service road never below 3 m
{
  const roads = [street([[0, 0], [100, 0]])];
  narrowRoadsAtFacades(roads, [house(rect(40, 2.5, 20, 8))]);
  const w = Math.min(...roads.map((r) => r.width));
  ok(Math.abs(w - 2 * (2.5 - FACADE.MARGIN)) < 0.01, 'de vrije ruimte min de marge', w);
  const svc = [street([[0, 0], [100, 0]], { cat: 'minor', type: 'service', width: 4 })];
  narrowRoadsAtFacades(svc, [house(rect(30, 1.45, 40, 10), { type: 'greenhouse' })]);
  ok(Math.min(...svc.map((r) => r.width)) === FACADE.MIN_W_MINOR, 'een ventweg wordt niet smaller dan 3 m', Math.min(...svc.map((r) => r.width)));
}
// 3. left alone: a width tag, a bridge, a road that runs into the footprint (a passage), a corner that just touches
{
  for (const [o, m] of [[{ widthSrc: 'tag' }, 'breedtetag'], [{ bridge: true }, 'brug'], [{ roundabout: true }, 'rotonde'], [{ layer: 1 }, 'laag 1']]) {
    const roads = [street([[0, 0], [100, 0]], o)];
    narrowRoadsAtFacades(roads, [house(rect(40, 1.5, 20, 8))]);
    ok(roads.length === 1 && roads[0].width === 6.5, 'blijft staan: ' + m);
  }
  const roads = [street([[0, 0], [100, 0]])];
  narrowRoadsAtFacades(roads, [house(rect(40, -4, 20, 8))]);
  ok(roads.length === 1 && roads[0].width === 6.5, 'een doorgang (de hartlijn loopt erdoor) blijft staan');
  const touch = [street([[0, 0], [100, 0]])];
  narrowRoadsAtFacades(touch, [house(rect(40, 0.5, 20, 8))]);
  ok(touch.length === 1 && touch[0].width === 6.5, 'een gevel dichter bij de hartlijn dan de vrije ruimte (de weg loopt erin, een doorgang) blijft staan');
  const corner = [street([[0, 0], [100, 0]])];
  narrowRoadsAtFacades(corner, [house(rect(40, 3, 3, 3))]);
  ok(corner.length === 1 && corner[0].width === 6.5, 'een hoekje op de rand (onder 8 m2) blijft staan');
  const lm = [street([[0, 0], [100, 0]])];
  narrowRoadsAtFacades(lm, [house(rect(40, 1.5, 20, 8), { landmark: 'kerk' })]);
  ok(lm.length === 1, 'een landmark telt niet mee (die staat met zijn eigen kit)');
}
// 3b. a way over the edge of its 8 km pack (x = 8330 in the world frame) stays whole: the next pack holds it too
{
  const roads = [street([[8280, 0], [8380, 0]])];
  narrowRoadsAtFacades(roads, [house(rect(8290, 1.5, 20, 8))]);
  ok(roads.length === 1 && roads[0].width === 6.5, 'een weg over de rand van zijn pak blijft heel (geen twee verschillend geknipte kopieën)');
  const inside = [street([[8400, 0], [8500, 0]])];
  narrowRoadsAtFacades(inside, [house(rect(8440, 1.5, 20, 8))]);
  ok(inside.length > 1, 'net binnen het volgende pak wel');
}
// 3c. with a share (build_province.mjs, #1460 F4h): pack A holds a house at x 8290, pack B one at x 8350 (each pack
// sees only its own); the pass over all packs gathers both, and both copies come out cut the same, narrow at both houses
{
  const way = () => street([[8280, 0], [8380, 0]], { osm: 77 });
  const packA = () => [house(rect(8290, 1.5, 20, 8))], packB = () => [house(rect(8350, -9.5, 20, 8))];
  const collect = new Map();
  const ca = [way()], cb = [way()];
  narrowRoadsAtFacades(ca, packA(), FACADE, { collect });
  narrowRoadsAtFacades(cb, packB(), FACADE, { collect });
  ok(ca.length === 1 && cb.length === 1 && ca[0].width === 6.5, 'de verzamelronde verandert niets');
  ok(collect.size === 1 && collect.get(wayKey(way())).length === 2, 'de verzamelronde ziet beide gevels', collect.size);
  const shared = collect;
  const a = [way()], b = [way()];
  narrowRoadsAtFacades(a, packA(), FACADE, { shared });
  narrowRoadsAtFacades(b, packB(), FACADE, { shared });
  ok(a.length > 1 && JSON.stringify(a) === JSON.stringify(b), 'beide kopieën precies gelijk geknipt', a.length + ' / ' + b.length);
  chain(a);
  const at = (x) => a.find((r) => r.pts[0][0] <= x && r.pts[r.pts.length - 1][0] >= x).width;
  ok(at(8300) < 6.5 && at(8360) < 6.5, 'smal bij beide gevels, ook die van het andere pak', at(8300) + ' / ' + at(8360));
  ok(overOf(a, rect(8290, 1.5, 20, 8)) <= 15 && overOf(a, rect(8350, -9.5, 20, 8)) <= 15, 'geen gevel meer op de rijbaan');
  // a pack that saw no house of its own still cuts the way by the other pack's (the copy in tiles of pack B)
  const c = [way()];
  narrowRoadsAtFacades(c, [], FACADE, { shared });
  ok(JSON.stringify(c) === JSON.stringify(a), 'ook een pak zonder eigen gevel knipt hem zo');
  // the taper from a way inside pack A runs on into the way over the edge, in the pass over all packs
  const inA = () => street([[8200, 0], [8280, 0]]), col2 = new Map();
  narrowRoadsAtFacades([inA(), way()], [house(rect(8262, 1.5, 16, 8))], FACADE, { collect: col2 });
  const sh = col2.get(wayKey(way()));
  ok(sh && sh.length === 1 && sh[0].s0 === 0 && sh[0].w < 6.5, 'de taps van de straat ervoor komt in de verzamelronde mee', JSON.stringify(sh));
  const two = [inA(), way()];
  narrowRoadsAtFacades(two, [house(rect(8262, 1.5, 16, 8))], FACADE, { shared: col2 });
  chain(two);
}
// 4. a house at the end of a way: the taper runs on into the next way of the street, no step at the joint
{
  const roads = [street([[0, 0], [50, 0]]), street([[50, 0], [120, 0]])];
  narrowRoadsAtFacades(roads, [house(rect(38, 1.5, 12, 8))]);
  const rs = chain(roads);
  const next = rs.find((r) => r.pts[0][0] === 50);
  ok(next && next.width < 6.5, 'de volgende weg van de straat loopt de taps mee', next && next.width);
  ok(rs[rs.length - 1].width === 6.5, 'en is verderop weer op breedte');
}
// 5. a main road keeps room for its lanes
{
  const roads = [street([[0, 0], [100, 0]], { cat: 'major', type: 'secondary', width: 9, lanesFwd: 1, lanesBwd: 1 })];
  narrowRoadsAtFacades(roads, [house(rect(40, 1.5, 20, 8))]);
  ok(Math.min(...roads.map((r) => r.width)) >= 2 * FACADE.HARD_LANE_W + 0.4 - 1e-9, 'een hoofdweg houdt twee stroken', Math.min(...roads.map((r) => r.width)));
}
// 6. in the province's derivation: after the clearance (the house is pushed to 1.5 m) the street narrows; deterministic
{
  const make = () => [
    { kind: 'roads', row: street([[0, 0], [100, 0]]) },
    { kind: 'buildings', row: house(rect(40, 0.8, 14, 8)) },
  ];
  const a = deriveFeatures(make()), b = deriveFeatures(make());
  ok(JSON.stringify(a) === JSON.stringify(b), 'zelfde invoer, zelfde uitvoer');
  const rows = a.feats.filter((f) => f.kind === 'roads').map((f) => f.row);
  ok(a.stats.narrowed === 1 && rows.length === 1 + a.stats.narrowPieces, 'deriveFeatures smalt de straat', JSON.stringify(a.stats));
  const bl = a.feats.find((f) => f.kind === 'buildings').row;
  ok(overOf(rows, bl.pts) <= 15, 'het huis staat niet op de rijbaan', overOf(rows, bl.pts));
  const off = deriveFeatures(make(), { facades: false });
  ok(off.feats.filter((f) => f.kind === 'roads').length === 1, 'zonder facades blijft de straat heel');
}

console.log(`${n - fails}/${n} ok`);
if (fails) process.exit(1);
console.log('road_facades_test: ok');
