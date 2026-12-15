// What the city's map derives from raw OSM rows, for the province's packs
// (docs/ARCHITECTUUR-STAD-NAAR-TEGELS.md A2): the same code the GameMap
// constructor runs (game/js/derive.js, passages.js) over one pack's features,
// before they are cut into tiles.
//
//   clearance   footprints kept 1.5 m from the centreline of a ground-level
//               car road (building_clearance.mjs, issue #77)
//   derive      doubled footprints merged, platform roofs and building=roof
//               as canopies, bridge machinery and footprints on a ring
//               carriageway dropped, houseboats moored
//   roof steps  a footprint inside another of the same height lifts 0.4 m
//   waterways   a canal or river of unmapped width (a guess of 14 / 10 m) is
//               narrowed, down to 3 m, where a footprint stands on the bank
//               (issue #124: farms in the water)
//   afloat      a footprint 20 % or more in the water (the compact boxes of the
//               Ommeland sit a few metres off the bank, OSM's water areas run
//               under quays) slides at most 25 m to dry land (beyond 12 m clear of roads and rails), as the houseboats
//               slide onto water; what cannot slide and is a small low
//               shed wholly in the water floats on as a houseboat; the rest stays and the audit counts it
//   facades     a car road of guessed width (no width tag) narrowed where a
//               footprint stands on its carriageway, cut into pieces with a
//               stepped taper (road_facades.mjs, #1460 F4a)
//   clipped     footways and cycleways through a solid block end at its
//               facade (passages.js clipWaysInBuildings)
//
// The city path is not touched: pack_tiles.mjs still reads the GameMap.
import { deriveBuildings, liftNestedRoofs } from '../../game/js/derive.js';
import { SpatialGrid } from '../../game/js/spatialgrid.js';
import { clipWaysInBuildings } from '../../game/js/passages.js';
import { polygonBounds } from '../../game/js/util.js';
import { repairRibbonRing } from '../../game/js/waterlevels.js';
import { clearFootprints } from './building_clearance.mjs';
import { narrowRoadsAtFacades } from './road_facades.mjs';
import { fitStreetSpace } from './road_streetspace.mjs';
import { waterIndex, wetFraction, isLandingStage as landingStage, WET_FRAC } from './placement_audit.mjs';

const MIN_HW = 1.5; // a trimmed waterway stays 3 m wide
const BANK = 0.6; // and keeps this far from a footprint

const segDist2 = (x, y, a, b) => {
  const dx = b[0] - a[0], dy = b[1] - a[1], L2 = dx * dx + dy * dy || 1e-9;
  const t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (y - a[1]) * dy) / L2));
  return (a[0] + dx * t - x) ** 2 + (a[1] + dy * t - y) ** 2;
};
const inRing = (x, y, P) => {
  let c = false;
  for (let i = 0, j = P.length - 1; i < P.length; j = i++) {
    if ((P[i][1] > y) !== (P[j][1] > y) && x < ((P[j][0] - P[i][0]) * (y - P[i][1])) / (P[j][1] - P[i][1]) + P[i][0]) c = !c;
  }
  return c;
};

const MAX_SLIDE = 25; // (12 until 2026-10-20: 27 more of the 69 footprints in the water of the built province reach land within 25 m)
const SAFE_SLIDE = 12; // up to here a footprint slides without a look at the ways; further it keeps off roads and rails
const CAR_WAYS = new Set(['major', 'normal', 'minor']);


// Footprints in the water slid the shortest way onto dry land (25 m at most, steps of 0.5 m
// over 16 directions), clear of other footprints, and beyond 12 m also clear of the car roads and rails;
// none is dropped. Houseboats and landmarks stay. -> the number moved
export function slideOutOfWater(feats, maxSlide = MAX_SLIDE, minWet = WET_FRAC) {
  const water = feats.filter((f) => f.kind === 'water').map((f) => f.row);
  const blds = feats.filter((f) => f.kind === 'buildings').map((f) => f.row);
  if (!water.length || !blds.length) return 0;
  const wet = waterIndex(water);
  const grid = new SpatialGrid(60);
  const box = new Map();
  const boundsOf = (b) => box.get(b) || box.set(b, polygonBounds(b.pts)).get(b);
  for (const b of blds) grid.insert(b, boundsOf(b));
  // the car roads at street level and the rails: a footprint that has to slide far does not land on one
  const WAYCELL = 40, segs = new Map();
  for (const f of feats) {
    const r = f.row;
    const rail = f.kind === 'rails', road = f.kind === 'roads' && CAR_WAYS.has(r.cat) && !r.bridge && !r.tunnel && !(r.z && r.z.some((z) => Math.abs(z) > 1));
    if (!rail && !road || !r.pts || r.pts.length < 2) continue;
    const reach = rail ? 3 : (r.width || 6) / 2 + 1.5;
    for (let i = 0; i < r.pts.length - 1; i++) {
      const a = r.pts[i], c = r.pts[i + 1];
      for (let gx = Math.floor((Math.min(a[0], c[0]) - reach) / WAYCELL); gx <= Math.floor((Math.max(a[0], c[0]) + reach) / WAYCELL); gx++) {
        for (let gy = Math.floor((Math.min(a[1], c[1]) - reach) / WAYCELL); gy <= Math.floor((Math.max(a[1], c[1]) + reach) / WAYCELL); gy++) {
          const k = gx + ',' + gy;
          if (!segs.has(k)) segs.set(k, []);
          segs.get(k).push([a, c, reach * reach]);
        }
      }
    }
  }
  const nearWay = (x, y) => (segs.get(Math.floor(x / WAYCELL) + ',' + Math.floor(y / WAYCELL)) || []).some(([a, c, r2]) => segDist2(x, y, a, c) < r2);
  // (the outline every 1.5 m: a way that runs across the middle crosses its edges)
  const onWay = (P) => P.some(([x, y], i) => {
    if (nearWay(x, y)) return true;
    const n = P[i + 1];
    if (!n) return false;
    const k = Math.ceil(Math.hypot(n[0] - x, n[1] - y) / 1.5);
    for (let j = 1; j < k; j++) if (nearWay(x + ((n[0] - x) * j) / k, y + ((n[1] - y) * j) / k)) return true;
    return false;
  });
  let moved = 0;
  for (const b of blds) {
    if (b.type === 'houseboat' || WATER_KEEP_TYPES.has(b.type) || b.landmark || b.landmarkKind || b.landmarkPart || b.helipad || b.parts || landingStage(b.pts)) continue;
    if (wetFraction(b.pts, wet) < minWet) continue;
    const q = boundsOf(b);
    const others = grid.query(q[0] - maxSlide, q[1] - maxSlide, q[2] + maxSlide, q[3] + maxSlide).filter((o) => o !== b);
    const clear = (ox, oy) => !others.some((o) => {
      const ob = boundsOf(o);
      if (ob[0] > q[2] + ox || ob[2] < q[0] + ox || ob[1] > q[3] + oy || ob[3] < q[1] + oy) return false;
      return b.pts.some(([x, y]) => inRing(x + ox, y + oy, o.pts)) || o.pts.some(([x, y]) => inRing(x - ox, y - oy, b.pts));
    });
    let best = null;
    for (let d = 0.5; d <= maxSlide && !best; d += 0.5) {
      for (let a = 0; a < 16 && !best; a++) {
        const ox = Math.cos((a * Math.PI) / 8) * d, oy = Math.sin((a * Math.PI) / 8) * d;
        const P = b.pts.map(([x, y]) => [Math.round((x + ox) * 100) / 100, Math.round((y + oy) * 100) / 100]);
        if (wetFraction(P, wet) < 0.03 && clear(ox, oy) && (d <= SAFE_SLIDE || !onWay(P))) best = P;
      }
    }
    if (!best) continue;
    grid.remove(b, q);
    b.pts = best;
    box.delete(b);
    grid.insert(b, boundsOf(b));
    moved++;
  }
  return moved;
}

// What cannot slide to land and is small, low and wholly in the water is a floating cabin, a boat shed or a mooring
// platform mapped as building=yes (the marina at 9900,8770 has 38 of 31-40 m2 and 0.8 m; the Reitdiep marina has
// 2 m boathouses of 4-23 m2): it becomes a houseboat, which floats on purpose (derive.js mooredHouseboats, the audits).
// A named or tall or large footprint stays as it is and the audit counts it. A mapped house/office is never floated.
// -> the number turned into houseboats
export const FLOAT_MIN_WET = 0.75, FLOAT_MAX_AREA = 120, FLOAT_MAX_H = 2.2;
export function floatStuckSheds(feats) {
  const water = feats.filter((f) => f.kind === 'water').map((f) => f.row);
  const blds = feats.filter((f) => f.kind === 'buildings').map((f) => f.row);
  if (!water.length || !blds.length) return 0;
  const wet = waterIndex(water);
  let n = 0;
  for (const b of blds) {
    if (b.type === 'houseboat' || b.name || b.landmark || b.landmarkKind || b.landmarkPart || b.helipad || b.parts || !b.pts || b.pts.length < 3) continue;
    // (een gemapt huis of kantoor is geen schuurtje; dat schuift of valt in de harde opruiming)
    // BAG (ADR 0070, gebouwsoort uit gebruiksdoel) typeert de hokjes van de jachthaven op 9900,8770 (logiesfunctie) als 'hotel': ook dat is een drijvend hokje
    if (b.type && b.type !== 'yes' && b.type !== 'hotel' && b.type !== 'garage') continue; // (garage: een bootschuur of hokje dat BAG als garage typeert, klein, laag en geheel nat)
    if ((b.h || 3) > FLOAT_MAX_H) continue;
    let A = 0;
    for (let i = 0, j = b.pts.length - 1; i < b.pts.length; j = i++) A += (b.pts[j][0] + b.pts[i][0]) * (b.pts[j][1] - b.pts[i][1]);
    if (Math.abs(A / 2) > FLOAT_MAX_AREA || wetFraction(b.pts, wet) < FLOAT_MIN_WET) continue;
    b.type = 'houseboat';
    n++;
  }
  return n;
}

// #878: wat na het schuiven (25 m) en het houseboat-maken nog steeds grotendeels
// in het water staat, is geen huis op de kant maar een fout in de bron (een flat
// in het Woldmeer, een flat in de Eems, een hal in een vaart). Zo'n voet schuift
// eerst nog één keer, tot 60 m; lukt dat niet, dan komt het gebouw niet in de
// wereldbouw. De drempel is dezelfde 20 % als de audit (#878: de provincie heeft
// geen marge meer), dus ook een voet die maar met een hoek in een sloot hangt
// wordt rechtgezet of weggehaald. Woonboten, moorings en landing stages blijven:
// die horen te drijven.
// -> { rescued: verschoven in de tweede poging, dropped: weggelaten }
export const HARD_WET = WET_FRAC, RESCUE_SLIDE = 60;
const WATER_KEEP_TYPES = new Set(['houseboat', 'mooring', 'pier', 'steiger']);
export function rescueStuckWaterBuildings(feats, { maxWet = HARD_WET, maxSlide = RESCUE_SLIDE } = {}) {
  const water = feats.filter((f) => f.kind === 'water').map((f) => f.row);
  const bFeats = feats.filter((f) => f.kind === 'buildings');
  if (!water.length || !bFeats.length) return { rescued: 0, dropped: 0 };
  const wet = waterIndex(water);
  const rescued = slideOutOfWater(feats, maxSlide, maxWet);
  const drop = new Set();
  for (const f of bFeats) {
    const b = f.row;
    if (!b.pts || b.pts.length < 3) continue;
    if (WATER_KEEP_TYPES.has(b.type) || b.landmark || b.landmarkKind || b.landmarkPart || b.helipad || b.parts || landingStage(b.pts)) continue;
    if (wetFraction(b.pts, wet) >= maxWet) drop.add(f);
  }
  if (drop.size) {
    const out = [];
    for (const f of feats) if (!drop.has(f)) out.push(f);
    feats.length = 0;
    for (const f of out) feats.push(f);
  }
  return { rescued, dropped: drop.size };
}

// Alleen opruimen (geen nieuwe schuifronde): na het schuiven van de
// duidelijkheidspoort (clearFootprints) kan een voet net in het water zijn
// geduwd; die valt hier alsnog weg. -> aantal weggelaten
export function dropStillWetBuildings(feats, { maxWet = HARD_WET } = {}) {
  const water = feats.filter((f) => f.kind === 'water').map((f) => f.row);
  const bFeats = feats.filter((f) => f.kind === 'buildings');
  if (!water.length || !bFeats.length) return 0;
  const wet = waterIndex(water);
  const drop = new Set();
  for (const f of bFeats) {
    const b = f.row;
    if (!b.pts || b.pts.length < 3) continue;
    if (WATER_KEEP_TYPES.has(b.type) || b.landmark || b.landmarkKind || b.landmarkPart || b.helipad || b.parts || landingStage(b.pts)) continue;
    if (wetFraction(b.pts, wet) >= maxWet) drop.add(f);
  }
  if (drop.size) {
    const out = [];
    for (const f of feats) if (!drop.has(f)) out.push(f);
    feats.length = 0;
    for (const f of out) feats.push(f);
  }
  return drop.size;
}

// The old Ommeland data (build_province.mjs fillOldExtent, 27 tiles) has buildings as compact boxes, older than its
// streets: on the former sugar-factory site a box of 22.700 m2 lay over De Losplaats and the
// new streets, and the game cut a passage for the street through the old factory (building_road_overlap_audit, 10-12). A box
// without name or landmark that a ground-level car road runs through (its centreline inside the box over THROUGH_M or more) or that
// has more than STALE_AREA m2 on the carriageway is stale and is left out of the build. Only for the old boxes: an OSM footprint
// keeps its passage (passages.js). In place on feats; -> the number dropped
export const STALE_BOX = { THROUGH_M: 2, STALE_AREA: 15 };
export function dropStaleBoxes(feats, { throughM = STALE_BOX.THROUGH_M, staleArea = STALE_BOX.STALE_AREA } = {}) {
  const roads = feats.filter((f) => f.kind === 'roads' && CAR_WAYS.has(f.row.cat) && !f.row.bridge && !f.row.tunnel && !(f.row.layer < 0) && f.row.pts && f.row.pts.length > 1).map((f) => f.row);
  const bFeats = feats.filter((f) => f.kind === 'buildings');
  if (!roads.length || !bFeats.length) return 0;
  const grid = new SpatialGrid(80);
  for (const r of roads) grid.insert(r, polygonBounds(r.pts));
  const drop = new Set();
  for (const f of bFeats) {
    const b = f.row, P = b.pts;
    if (!P || P.length < 4 || b.name || b.landmark || b.landmarkKind || b.landmarkPart) continue;
    const [x0, y0, x1, y1] = polygonBounds(P);
    const near = grid.query(x0 - 8, y0 - 8, x1 + 8, y1 + 8);
    if (!near.length) continue;
    // the centreline inside the box, sampled every 0.5 m
    let inside = 0;
    for (const r of near) {
      const Q = r.pts;
      for (let i = 0; i + 1 < Q.length; i++) {
        const L = Math.hypot(Q[i + 1][0] - Q[i][0], Q[i + 1][1] - Q[i][1]);
        for (let t = 0.25; t < L; t += 0.5) {
          const x = Q[i][0] + ((Q[i + 1][0] - Q[i][0]) * t) / L, y = Q[i][1] + ((Q[i + 1][1] - Q[i][1]) * t) / L;
          if (x > x0 && x < x1 && y > y0 && y < y1 && inRing(x, y, P)) inside += 0.5;
        }
      }
    }
    if (inside >= throughM) { drop.add(f); continue; }
    // the area on the carriageway (half width of the road row), sampled on a 1 m grid
    let on = 0;
    for (let x = x0 + 0.5; x < x1 && on <= staleArea; x += 1) for (let y = y0 + 0.5; y < y1; y += 1) {
      if (!inRing(x, y, P)) continue;
      if (near.some((r) => { const hw = (r.width || 4) / 2; for (let i = 0; i + 1 < r.pts.length; i++) if (segDist2(x, y, r.pts[i], r.pts[i + 1]) < hw * hw) return true; return false; })) on++;
    }
    if (on > staleArea) drop.add(f);
  }
  if (drop.size) {
    const out = feats.filter((f) => !drop.has(f));
    feats.length = 0;
    for (const f of out) feats.push(f);
  }
  return drop.size;
}

// Water features that came from a waterway line (f.line) without a mapped width
// get their ribbon again with the half width cut to the nearest footprint
// (houseboats are meant to float and do not count). -> the number trimmed
export function trimWaterways(feats) {
  const lines = feats.filter((f) => f.kind === 'water' && f.line && !f.line.fixed);
  const blds = feats.filter((f) => f.kind === 'buildings' && f.row.type !== 'houseboat');
  if (!lines.length || !blds.length) return 0;
  const grid = new SpatialGrid(60);
  for (const f of blds) { f.row._wb = polygonBounds(f.row.pts); grid.insert(f.row, f.row._wb); }
  let trimmed = 0;
  for (const f of lines) {
    const hw = f.line.hw;
    // the centreline in pieces of at most 4 m
    const P = [];
    for (let i = 0; i < f.line.pts.length; i++) {
      const a = f.line.pts[i];
      P.push(a);
      const c = f.line.pts[i + 1];
      if (!c) break;
      const n = Math.ceil(Math.hypot(c[0] - a[0], c[1] - a[1]) / 4);
      for (let k = 1; k < n; k++) P.push([a[0] + ((c[0] - a[0]) * k) / n, a[1] + ((c[1] - a[1]) * k) / n]);
    }
    const hws = P.map(() => hw);
    let any = false;
    P.forEach((p, i) => {
      let best = hw + BANK;
      for (const b of grid.query(p[0] - hw - 1, p[1] - hw - 1, p[0] + hw + 1, p[1] + hw + 1)) {
        const q = b._wb;
        if (p[0] < q[0] - hw - 1 || p[0] > q[2] + hw + 1 || p[1] < q[1] - hw - 1 || p[1] > q[3] + hw + 1) continue;
        if (inRing(p[0], p[1], b.pts)) { best = 0; break; }
        for (let k = 0; k < b.pts.length - 1; k++) best = Math.min(best, Math.sqrt(segDist2(p[0], p[1], b.pts[k], b.pts[k + 1])));
      }
      if (best < hw + BANK) { hws[i] = Math.max(MIN_HW, best - BANK); any = true; }
    });
    if (!any) continue;
    // (a narrowing is eased over the neighbouring pieces: no sawtooth of the bank)
    const eased = hws.map((h, i) => Math.min(h, (hws[i - 1] ?? h) + 2, (hws[i + 1] ?? h) + 2));
    const L = [], R = [];
    for (let i = 0; i < P.length; i++) {
      const a = P[Math.max(0, i - 1)], b = P[Math.min(P.length - 1, i + 1)];
      const dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1;
      const nx = -dy / l, ny = dx / l, h = eased[i];
      L.push([Math.round((P[i][0] + nx * h) * 100) / 100, Math.round((P[i][1] + ny * h) * 100) / 100]);
      R.push([Math.round((P[i][0] - nx * h) * 100) / 100, Math.round((P[i][1] - ny * h) * 100) / 100]);
    }
    const ring = [...L, ...R.reverse()];
    f.row.pts = [...ring, ring[0]];
    trimmed++;
  }
  for (const f of blds) delete f.row._wb;
  return trimmed;
}

// a waterway line as a polygon strip of half width hw
const r2 = (v) => Math.round(v * 100) / 100;
export function ribbon(P, hw) {
  const L = [], R = [];
  for (let i = 0; i < P.length; i++) {
    const a = P[Math.max(0, i - 1)], b = P[Math.min(P.length - 1, i + 1)];
    const dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1;
    const nx = -dy / l, ny = dx / l;
    L.push([r2(P[i][0] + nx * hw), r2(P[i][1] + ny * hw)]);
    R.push([r2(P[i][0] - nx * hw), r2(P[i][1] - ny * hw)]);
  }
  const ring = [...L, ...R.reverse()];
  // (de binnenkant van een scherpe bocht maakt een strik: die lus eruit, waterlevels.js repairRibbonRing)
  return repairRibbonRing([...ring, ring[0]]);
}

// The real ditches, drains and brooks (worldbuilder.js: line.ditch) against the ways they meet (#124):
//  - a ditch that crosses the track is interrupted there (a culvert: the rails run on dry ground, 3 m each side of the line);
//  - a ditch that crosses a road at ground level is interrupted too (the road stays whole, its width and 1 m each side);
//  - the end of a ditch that lies within CONNECT m of other water but does not touch it is carried on to that water's bank;
//  - a piece left under MIN_DITCH m is dropped.
// A bridge or a tunnel over the ditch is no obstacle: the ditch runs under it. -> { cut, joined, dropped }
export const DITCH = { CONNECT: 12, RAIL_GAP: 3, ROAD_GAP: 1, MIN: 6 };
const segCross = (a, b, c, d) => {
  const rx = b[0] - a[0], ry = b[1] - a[1], sx = d[0] - c[0], sy = d[1] - c[1], den = rx * sy - ry * sx;
  if (Math.abs(den) < 1e-9) return null;
  const t = ((c[0] - a[0]) * sy - (c[1] - a[1]) * sx) / den, u = ((c[0] - a[0]) * ry - (c[1] - a[1]) * rx) / den;
  return t >= 0 && t <= 1 && u >= 0 && u <= 1 ? t : null;
};
const lenOf = (P) => { let s = 0; for (let i = 1; i < P.length; i++) s += Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]); return s; };
// the part of a polyline between the arclengths s0 and s1
function sub(P, s0, s1) {
  const out = [];
  let s = 0;
  for (let i = 0; i + 1 < P.length; i++) {
    const L = Math.hypot(P[i + 1][0] - P[i][0], P[i + 1][1] - P[i][1]);
    const a = Math.max(s0, s), b = Math.min(s1, s + L);
    if (b > a + 1e-9 && L > 0) {
      const pt = (q) => [r2(P[i][0] + ((P[i + 1][0] - P[i][0]) * (q - s)) / L), r2(P[i][1] + ((P[i + 1][1] - P[i][1]) * (q - s)) / L)];
      if (!out.length) out.push(pt(a));
      out.push(pt(b));
    }
    s += L;
  }
  return out;
}
export function cutDitches(feats) {
  const ditches = feats.filter((f) => f.kind === 'water' && f.line && f.line.ditch);
  const stats = { cut: 0, joined: 0, dropped: 0 };
  if (!ditches.length) return stats;
  const ways = [];
  for (const f of feats) {
    if (f.kind === 'rails') ways.push({ P: f.row.pts, gap: DITCH.RAIL_GAP });
    else if (f.kind === 'roads' && !f.row.bridge && !f.row.tunnel && !(f.row.layer > 0) && f.row.cat !== 'foot') ways.push({ P: f.row.pts, gap: (f.row.width || 4) / 2 + DITCH.ROAD_GAP });
  }
  const wb = ways.map((w) => polygonBounds(w.P));
  // 1. carry an end on to the bank of other water within CONNECT m
  const others = feats.filter((f) => f.kind === 'water' && !(f.line && f.line.ditch));
  const ob = others.map((f) => polygonBounds(f.row.pts));
  for (const f of ditches) {
    const P = f.line.pts;
    for (const end of [0, P.length - 1]) {
      const p = P[end];
      let best = null, bd = DITCH.CONNECT;
      others.forEach((o, k) => {
        const q = ob[k];
        if (p[0] < q[0] - bd || p[0] > q[2] + bd || p[1] < q[1] - bd || p[1] > q[3] + bd) return;
        if (inRing(p[0], p[1], o.row.pts)) { bd = -1; best = null; return; } // already in the water
        for (let i = 0; i < o.row.pts.length - 1; i++) {
          const a = o.row.pts[i], b = o.row.pts[i + 1], dx = b[0] - a[0], dy = b[1] - a[1], L2 = dx * dx + dy * dy || 1e-9;
          const t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / L2)), d = Math.hypot(a[0] + dx * t - p[0], a[1] + dy * t - p[1]);
          if (bd >= 0 && d < bd && d > 0.3) { bd = d; best = [r2(a[0] + dx * t), r2(a[1] + dy * t)]; }
        }
      });
      if (best && bd > 0) { if (end === 0) P.unshift(best); else P.push(best); stats.joined++; }
    }
  }
  // 2. cut at the track and the roads
  const out = [];
  for (const f of feats) {
    if (!(f.kind === 'water' && f.line && f.line.ditch)) { out.push(f); continue; }
    const P = f.line.pts, cuts = [];
    let s = 0;
    for (let i = 0; i + 1 < P.length; i++) {
      const L = Math.hypot(P[i + 1][0] - P[i][0], P[i + 1][1] - P[i][1]);
      const bx0 = Math.min(P[i][0], P[i + 1][0]), bx1 = Math.max(P[i][0], P[i + 1][0]), by0 = Math.min(P[i][1], P[i + 1][1]), by1 = Math.max(P[i][1], P[i + 1][1]);
      ways.forEach((w, k) => {
        const q = wb[k];
        if (q[2] < bx0 - w.gap || q[0] > bx1 + w.gap || q[3] < by0 - w.gap || q[1] > by1 + w.gap) return;
        for (let j = 0; j + 1 < w.P.length; j++) {
          const t = segCross(P[i], P[i + 1], w.P[j], w.P[j + 1]);
          if (t !== null) cuts.push([s + t * L - w.gap, s + t * L + w.gap]);
        }
      });
      s += L;
    }
    if (!cuts.length) { out.push(f); continue; }
    cuts.sort((a, b) => a[0] - b[0]);
    const merged = [];
    for (const c of cuts) { const l = merged[merged.length - 1]; if (l && c[0] <= l[1]) l[1] = Math.max(l[1], c[1]); else merged.push([...c]); }
    const total = lenOf(P);
    let from = 0;
    const pieces = [];
    for (const [a, b] of [...merged, [total, total]]) { if (a - from >= 0.5) pieces.push([from, a]); from = Math.max(from, b); }
    stats.cut += merged.length;
    for (const [a, b] of pieces) {
      const pts = sub(P, a, b);
      if (pts.length < 2 || b - a < DITCH.MIN) { stats.dropped++; continue; }
      out.push({ ...f, line: { ...f.line, pts }, row: { ...f.row, pts: ribbon(pts, f.line.hw) } });
    }
  }
  feats.length = 0;
  feats.push(...out);
  return stats;
}

// feats: [{ kind, row }] of a pack (build_corridor.mjs features()) ->
// { feats, stats }: the buildings are the derived ones, canopies come as
// { kind: 'canopies', row }, cut footways replace the way they came from.
// share: the ways over a pack edge (road_facades.mjs): { collect } gathers their spans and returns right after
// (the pass over all packs: nothing after the narrowing is needed), { shared } cuts them by the spans of all packs
export function deriveFeatures(feats, { clear = true, clip = true, facades = true, share = null } = {}) {
  const of = (kind) => feats.filter((f) => f.kind === kind);
  const bFeats = of('buildings'), rFeats = of('roads');
  const buildings = bFeats.map((f) => f.row);
  const roads = rFeats.map((f) => f.row);
  const stats = { buildings: buildings.length, moved: 0, merged: 0, canopies: 0, lifted: 0, clipped: 0, trimmed: 0, afloat: 0, floated: 0, wetRescued: 0, wetDropped: 0, narrowed: 0, narrowPieces: 0 };
  // (before the clearance: the footprints settle on dry land first, then keep off the roads)
  stats.trimmed = trimWaterways(feats);
  Object.assign(stats, { ditchCut: 0, ditchJoined: 0, ditchDropped: 0 });
  { const c = cutDitches(feats); stats.ditchCut = c.cut; stats.ditchJoined = c.joined; stats.ditchDropped = c.dropped; }
  stats.afloat = slideOutOfWater(feats);
  stats.floated = floatStuckSheds(feats);
  // #878: wat hierna nog ≥20 % nat is en geen woonboot/mooring/landing stage is,
  // schuift nog één keer (tot 60 m) of valt uit de wereldbouw. Zo komt een flat in
  // het Woldmeer of de Eems niet meer in de tegels.
  {
    const r = rescueStuckWaterBuildings(feats);
    stats.wetRescued = r.rescued;
    stats.wetDropped = r.dropped;
    if (r.dropped) {
      bFeats.length = 0;
      for (const f of feats) if (f.kind === 'buildings') bFeats.push(f);
      buildings.length = 0;
      for (const f of bFeats) buildings.push(f.row);
    }
  }
  if (clear && buildings.length && roads.length) {
    const was = buildings.map((b) => b.pts);
    clearFootprints({ roads, buildings });
    stats.moved = buildings.reduce((n, b, i) => n + (b.pts !== was[i] ? 1 : 0), 0);
    // #878: de duidelijkheidspoort kan een voet net in het water hebben geduwd; die valt hier alsnog weg
    const extra = dropStillWetBuildings(feats);
    if (extra) {
      stats.wetDropped += extra;
      bFeats.length = 0;
      for (const f of feats) if (f.kind === 'buildings') bFeats.push(f);
      buildings.length = 0;
      for (const f of bFeats) buildings.push(f.row);
    }
  }
  const rowFeat = new Map(bFeats.map((f) => [f.row, f]));
  // (no height profiles yet: a bridge or tunnel carriageway does not run on the footprints under it)
  const ringRoads = roads.filter((r) => !r.bridge && !r.tunnel && !(r.layer > 0));
  const d = deriveBuildings({ buildings, roads, ringRoads, water: of('water').map((f) => f.row), rails: of('rails').map((f) => f.row) });
  const kept = d.buildings;
  stats.canopies = d.canopies.length;
  stats.merged = buildings.length - kept.length - d.canopies.length;
  // roof steps: the grid holds the solid footprints only (as the GameMap does)
  const grid = new SpatialGrid(80);
  for (const b of kept) { b.bounds = polygonBounds(b.pts); grid.insert(b, b.bounds); }
  liftNestedRoofs(kept, grid);
  stats.lifted = kept.filter((b) => b.lift).length;
  // carriageways of guessed width narrowed where a facade stands on them (the footprints as they will be drawn)
  let baseFeats = rFeats;
  if (facades && kept.length && roads.length) {
    // #1460: stegen, woonerven en voetgangersstraten zonder trottoir vullen eerst de ruimte tussen de gevels (road_streetspace.mjs)
    // (in beide passen van de gedeelde smalling gelijk: de sleutels van road_facades.mjs zien dezelfde punten en breedtes)
    { const f = fitStreetSpace(roads, kept); stats.streetSpace = f.fitted; stats.streetWidened = f.widened; stats.streetMoved = f.moved; }
    const n = narrowRoadsAtFacades(roads, kept, undefined, share || undefined);
    stats.narrowed = n.narrowed;
    stats.narrowPieces = n.pieces;
    if (n.narrowed) {
      const featOf = new Map(rFeats.map((f) => [f.row, f]));
      baseFeats = roads.map((r) => featOf.get(r) || { kind: 'roads', row: r });
    }
  }
  if (share && share.collect) return { feats, stats };
  // ways through a solid block
  let roadFeats = baseFeats;
  if (clip && kept.length && roads.length) {
    const roadGrid = new SpatialGrid(80);
    for (const r of roads) { r.bounds = polygonBounds(r.pts); roadGrid.insert(r, r.bounds); }
    const map = {
      roads: roads.slice(), buildings: kept, buildingGrid: grid, passageWays: [],
      roadsNear: (x, y, r) => roadGrid.query(x - r, y - r, x + r, y + r),
    };
    const cut = clipWaysInBuildings(map, map);
    stats.clipped = cut.length;
    if (cut.length) {
      const was = new Map(baseFeats.map((f) => [f.row, f]));
      roadFeats = map.roads.map((r) => was.get(r) || { kind: 'roads', row: r });
    }
    for (const r of roadFeats) delete r.row.bounds;
  }
  for (const b of kept) { delete b.bounds; b.passages = null; b._doors = null; }
  const out = [];
  for (const f of feats) if (f.kind !== 'buildings' && f.kind !== 'roads') out.push(f);
  for (const b of kept) out.push(rowFeat.get(b));
  for (const c of d.canopies) { delete c.bounds; out.push({ kind: 'canopies', row: c }); }
  for (const f of roadFeats) out.push(f);
  return { feats: out, stats };
}

// the counts of one pack's derivation added to the build's: only the keys the build counts that deriveFeatures
// gives (drowned, treesMoved and the like are counted by the build itself; summed blindly they became NaN)
export function addDerived(into, from) {
  for (const k of Object.keys(into)) if (typeof from[k] === 'number' && Number.isFinite(from[k])) into[k] += from[k];
  return into;
}
