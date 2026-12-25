// Carriageways narrowed where a facade stands on them (#1460, F4a: 172 facades over the edge of the drawn road).
// A car road without a width tag gets the width of its class (6.5 m for a residential street) or of its lanes;
// in an old village street the footprints from OSM and BAG stand closer than that, on the building line, and the
// house then stands half a metre or more on the asphalt (building_road_overlap_audit.mjs 'rand'). The footprints
// keep their place (building_clearance.mjs already keeps 1.5 m from the centreline); the road gets narrower there:
//   - a footprint counts when more than OVER_M2 m2 or SHARE of it lies on the carriageway, and the centreline does
//     not run into it or come closer than the clearance (a passage or a door: passages.js owns those; narrowed,
//     the road lost its passage and the corner stood on it, Amstelstraat in the city)
//   - the width over its stretch (plus PAD m each side) is twice the free distance to the facade, less MARGIN,
//     never below the floor (MIN_W, or the lanes of a main road at HARD_LANE_W)
//   - the width climbs back by at most STEP m per TAPER_L m (no kerb step above STEP: road_seams.mjs widthJump),
//     also into the next way of a through street (same class and level, end to end)
//   - a way that narrows only in part is cut into pieces at those points (the way OSM splits a way where its
//     width changes); the pieces share their end points exactly and keep every field of the way, and the
//     pieces after the first carry sp, the way's first point: roadsurface.js picks the paving by that point,
//     so a brick street stays brick from end to end
// Width tags, bridges, tunnels, layers, roundabouts, tracks and roads with a height profile stay as they are.
// A way that reaches over the edge of its 8 km pack is in every pack it touches, each time with other footprints
// beside it: cut pack by pack, the two copies lay over each other (road_seams.mjs overlap, #1460 F4h). On its own
// (no share) such a way stays as it is; build_province.mjs runs a pass over all packs first ({ collect }: the spans
// of every footprint of every pack, also the taper from the next way of the street) and then hands each pack the
// same spans ({ shared }): every copy is cut the same way. Keys: wayKey (the OSM way, its ends, points and width).
import { SpatialGrid } from '../../game/js/spatialgrid.js';
import { polygonBounds } from '../../game/js/util.js';
import { ringArea } from '../../game/js/buildingcap.js';
import { tileIndexX, tileIndexY } from '../../game/js/gdt.js';
import { CLEAR } from './building_clearance.mjs';

// a pack is 8 x 8 tiles (extract_province.py PACK); a way is in every pack its box touches (with PACK_MARGIN m to spare:
// the extract boxes the way in lat/lon)
const PACK = 8, PACK_MARGIN = 25;
export function onePack(P) {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const p of P) { x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); y0 = Math.min(y0, p[1]); y1 = Math.max(y1, p[1]); }
  const m = PACK_MARGIN, px = (x) => Math.floor(tileIndexX(x) / PACK), py = (y) => Math.floor(tileIndexY(y) / PACK);
  return px(x0 - m) === px(x1 + m) && py(y0 - m) === py(y1 + m);
}
export const FACADE = { OVER_M2: 8, SHARE: 0.2, MARGIN: 0.1, MIN_W: 3.5, MIN_W_MINOR: 3, HARD_LANE_W: 2.6, PAD: 1, STEP: 1.4, TAPER_L: 4, MIN_PIECE: 0.5, DEEP: 2 };
const CAR = new Set(['major', 'normal', 'minor']);
const SKIP_TYPES = new Set(['roof', 'houseboat']);

const r2 = (v) => Math.round(v * 100) / 100;
const key = (p) => Math.round(p[0] * 100) + ',' + Math.round(p[1] * 100);
const inRing = (x, y, P) => {
  let c = false;
  for (let i = 0, j = P.length - 1; i < P.length; j = i++) if ((P[i][1] > y) !== (P[j][1] > y) && x < ((P[j][0] - P[i][0]) * (y - P[i][1])) / (P[j][1] - P[i][1]) + P[i][0]) c = !c;
  return c;
};
const level = (r) => r.layer ?? (r.tunnel ? -1 : r.bridge ? 1 : 0);
const laneCount = (r) => Math.max(1, (r.lanesFwd || 0) + (r.lanesBwd || 0) + (r.lanesBoth || 0));

// may this road be narrowed? (a width from its class or its lanes, on the ground, not a roundabout or a track)
const narrowBase = (r) => CAR.has(r.cat) && r.widthSrc !== 'tag' && r.type !== 'track' && !r.bridge && !r.tunnel && !r.layer
  && !r.roundabout && !r.z && r.pts && r.pts.length > 1 && r.width > 0;
// ... within one pack (on its own), or over a pack edge (with a share: the same spans in every pack)
export const narrowable = (r) => narrowBase(r) && onePack(r.pts);
export const acrossPacks = (r) => narrowBase(r) && r.osm !== undefined && !onePack(r.pts);
// the same way in every pack that holds it
export const wayKey = (r) => { const P = r.pts, a = P[0], b = P[P.length - 1]; return `${r.osm}|${a[0]},${a[1]}|${b[0]},${b[1]}|${P.length}|${r.width}`; };
// the narrowest a road gets: MIN_W, or the lanes of a main road
export const floorOf = (r, F = FACADE) => Math.min(r.width, r.cat === 'major' ? Math.max(F.MIN_W, laneCount(r) * F.HARD_LANE_W + 0.4) : r.cat === 'minor' ? F.MIN_W_MINOR : F.MIN_W);

// the centreline with its arc length: { P, S (cumulative), L }
function arc(P) {
  const S = [0];
  for (let i = 1; i < P.length; i++) S.push(S[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]));
  return { P, S, L: S[S.length - 1] };
}
// the nearest point of the centreline to (x, y): { d, s }
function project(A, x, y) {
  let best = Infinity, bs = 0;
  const P = A.P;
  for (let i = 0; i + 1 < P.length; i++) {
    const a = P[i], b = P[i + 1], dx = b[0] - a[0], dy = b[1] - a[1], L2 = dx * dx + dy * dy || 1e-9;
    const t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (y - a[1]) * dy) / L2));
    const d = Math.hypot(a[0] + dx * t - x, a[1] + dy * t - y);
    if (d < best) { best = d; bs = A.S[i] + t * Math.sqrt(L2); }
  }
  return { d: best, s: bs };
}
// the point at arc length s
function pointAt(A, s) {
  const { P, S } = A;
  if (s <= 0) return P[0];
  if (s >= A.L) return P[P.length - 1];
  let i = 1;
  while (i < S.length - 1 && S[i] < s) i++;
  const t = (s - S[i - 1]) / ((S[i] - S[i - 1]) || 1e-9);
  return [r2(P[i - 1][0] + (P[i][0] - P[i - 1][0]) * t), r2(P[i - 1][1] + (P[i][1] - P[i - 1][1]) * t)];
}
// the centreline from s0 to s1, with its own vertices in between
function slice(A, s0, s1) {
  const out = [pointAt(A, s0)];
  for (let i = 1; i < A.P.length - 1; i++) if (A.S[i] > s0 + 1e-6 && A.S[i] < s1 - 1e-6) out.push(A.P[i]);
  out.push(pointAt(A, s1));
  return out;
}

// One footprint against one road: null, or [{ s0, s1, d }] (each stretch of the centreline it stands on, with the free
// distance there). More than one stretch: a long block or a U-shaped one touches the street at two ends and leaves the
// middle free; taken as one stretch the whole street between was narrowed to the worst of the two (#1846)
export function intrusion(A, hw, b, F = FACADE) {
  const P = b.pts;
  // the boundary every half metre
  let dmin = Infinity;
  const on = []; // [s, d] of the samples on the carriageway
  for (let i = 0; i + 1 < P.length; i++) {
    const a = P[i], c = P[i + 1], n = Math.max(1, Math.ceil(Math.hypot(c[0] - a[0], c[1] - a[1]) / 0.5));
    for (let k = 0; k < n; k++) {
      const x = a[0] + ((c[0] - a[0]) * k) / n, y = a[1] + ((c[1] - a[1]) * k) / n;
      const q = project(A, x, y);
      if (q.d >= hw) continue;
      dmin = Math.min(dmin, q.d); on.push([q.s, q.d]);
    }
  }
  if (!(dmin < hw)) return null;
  // closer to the centreline than the clearance keeps (building_clearance.mjs left it alone: the road runs into it):
  // a passage or a door that passages.js cuts open in the game, not a facade on the building line
  if (dmin < CLEAR - 0.1) return null;
  // a centreline that runs into the footprint: a passage or a door, not a facade on the road
  const bb = b._fb;
  for (let i = 0; i + 1 < A.P.length; i++) {
    const a = A.P[i], c = A.P[i + 1];
    if (Math.max(a[0], c[0]) < bb[0] || Math.min(a[0], c[0]) > bb[2] || Math.max(a[1], c[1]) < bb[1] || Math.min(a[1], c[1]) > bb[3]) continue;
    const n = Math.max(1, Math.ceil(Math.hypot(c[0] - a[0], c[1] - a[1]) / 0.5));
    for (let k = 0; k <= n; k++) if (inRing(a[0] + ((c[0] - a[0]) * k) / n, a[1] + ((c[1] - a[1]) * k) / n, P)) return null;
  }
  // the area on the carriageway, on the raster of building_road_overlap_audit.mjs overlapOf (1 m, 2 m above 2000 m2)
  const area = ringArea(P);
  const step = area > 2000 ? 2 : 1;
  let n = 0, hit = 0;
  for (let x = bb[0] + step / 2; x < bb[2]; x += step) for (let y = bb[1] + step / 2; y < bb[3]; y += step) {
    if (!inRing(x, y, P)) continue;
    n++;
    if (project(A, x, y).d < hw) hit++;
  }
  const over = n ? (hit / n) * area : 0, share = n ? hit / n : 0;
  // (a corner DEEP m or more into a street that fills the gap, 9 m wide, is small in area but in the way all the same: #1846)
  if (over <= F.OVER_M2 && share <= F.SHARE && hw - dmin < F.DEEP) return null;
  const runs = [];
  for (const [s, d] of on.sort((p, q) => p[0] - q[0])) {
    const r = runs[runs.length - 1];
    if (r && s - r.s1 <= F.TAPER_L) { r.s1 = s; r.d = Math.min(r.d, d); } else runs.push({ s0: s, s1: s, d });
  }
  return runs;
}

// the width along a road: the lowest cone over the spans [{ s0, s1, w }], never above W
function widthAt(spans, W, s, F) {
  let w = W;
  for (const sp of spans) {
    const dist = s < sp.s0 ? sp.s0 - s : s > sp.s1 ? s - sp.s1 : 0;
    w = Math.min(w, sp.w + F.STEP * Math.ceil(dist / F.TAPER_L - 1e-9));
  }
  return r2(w);
}
// the pieces [{ s0, s1, w }] of a road of length L and width W
function piecesOf(spans, W, L, F) {
  const cuts = new Set([0, L]);
  for (const sp of spans) {
    const K = Math.ceil((W - sp.w) / F.STEP) + 1;
    for (let k = 0; k <= K; k++) for (const s of [sp.s0 - k * F.TAPER_L, sp.s1 + k * F.TAPER_L]) if (s > 0 && s < L) cuts.add(s);
  }
  const all = [...cuts].sort((a, b) => a - b);
  // (cuts closer than MIN_PIECE fall together; the piece takes the lowest width it covers)
  const kept = [0];
  for (const s of all) if (s - kept[kept.length - 1] >= F.MIN_PIECE) kept.push(s);
  if (L - kept[kept.length - 1] < F.MIN_PIECE && kept.length > 1) kept[kept.length - 1] = L; else if (kept[kept.length - 1] !== L) kept.push(L);
  const out = [];
  for (let i = 0; i + 1 < kept.length; i++) {
    const a = kept[i], b = kept[i + 1];
    let w = widthAt(spans, W, (a + b) / 2, F);
    for (const s of all) if (s >= a && s <= b) w = Math.min(w, widthAt(spans, W, Math.min(b, Math.max(a, s + 1e-6)), F), widthAt(spans, W, Math.min(b, Math.max(a, s - 1e-6)), F));
    const last = out[out.length - 1];
    if (last && Math.abs(last.w - w) < 0.005) last.s1 = b; else out.push({ s0: a, s1: b, w });
  }
  return out;
}

// roads: the rows of a pack (changed in place: a cut way is replaced by its first piece, the others are appended);
// buildings: the footprints as they will be drawn. -> { narrowed (ways), pieces (added), spans (footprints) }
// share: { collect: Map } adds the spans of the ways over a pack edge to collect (wayKey -> spans) and changes
// nothing; { shared: Map } gives those ways the spans of all packs (and none of this pack's own)
export function narrowRoadsAtFacades(roads, buildings, F = FACADE, { collect = null, shared = null } = {}) {
  const rep = { narrowed: 0, pieces: 0, spans: 0 };
  const across = collect || shared ? acrossPacks : () => false;
  const may = (r) => narrowable(r) || across(r);
  const grid = new SpatialGrid(60);
  for (const b of buildings) {
    if (!b.pts || b.pts.length < 4 || SKIP_TYPES.has(b.type) || b.landmark || b.landmarkKind || b.landmarkPart || b.helipad) continue;
    b._fb = polygonBounds(b.pts);
    grid.insert(b, b._fb);
  }
  const spansOf = new Map(); // road -> [{ s0, s1, w }]
  const arcs = new Map();
  const arcOf = (r) => arcs.get(r) || arcs.set(r, arc(r.pts)).get(r);
  for (const r of roads) {
    if (!may(r)) continue;
    if (shared && across(r)) {
      const got = shared.get(wayKey(r));
      if (got && got.length) { spansOf.set(r, got.map((q) => ({ ...q }))); rep.spans += got.length; }
      continue;
    }
    const hw = r.width / 2, A = arcOf(r);
    const near = new Set();
    for (let i = 0; i + 1 < r.pts.length; i++) {
      const a = r.pts[i], c = r.pts[i + 1];
      for (const b of grid.query(Math.min(a[0], c[0]) - hw, Math.min(a[1], c[1]) - hw, Math.max(a[0], c[0]) + hw, Math.max(a[1], c[1]) + hw)) near.add(b);
    }
    const floor = floorOf(r, F);
    for (const b of near) {
      let counted = false;
      for (const it of intrusion(A, hw, b, F) || []) {
        const w = Math.max(floor, r2(2 * (it.d - F.MARGIN)));
        if (w > r.width - 0.05) continue;
        (spansOf.get(r) || spansOf.set(r, []).get(r)).push({ s0: Math.max(0, it.s0 - F.PAD), s1: Math.min(A.L, it.s1 + F.PAD), w });
        counted = true;
      }
      if (counted) rep.spans++;
    }
  }
  for (const b of buildings) delete b._fb;
  if (!spansOf.size) return rep;
  // the through streets: two ways end to end at a node nothing else touches (same class and level, opposite headings)
  const nodes = new Map();
  for (const r of roads) if (r.pts && r.pts.length > 1) r.pts.forEach((p, i) => { const k = key(p); (nodes.get(k) || nodes.set(k, []).get(k)).push([r, i]); });
  const away = (r, atStart) => { const P = r.pts, a = atStart ? P[0] : P[P.length - 1], b = atStart ? P[1] : P[P.length - 2], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [(b[0] - a[0]) / l, (b[1] - a[1]) / l]; };
  const nextOf = (r, atStart) => {
    const list = nodes.get(key(atStart ? r.pts[0] : r.pts[r.pts.length - 1]));
    if (!list || list.length !== 2) return null;
    const [o, i] = list[0][0] === r ? list[1] : list[0];
    if (o === r || (i !== 0 && i !== o.pts.length - 1) || !may(o) || (shared && across(o)) || o.cat !== r.cat || level(o) !== level(r)) return null;
    const da = away(r, atStart), db = away(o, i === 0);
    if (da[0] * db[0] + da[1] * db[1] > -0.8) return null;
    return [o, i === 0];
  };
  // the cone runs on into the next way of the street (until it is back at full width)
  const work = [...spansOf.keys()];
  const seenEnd = new Map();
  while (work.length) {
    const r = work.pop(), A = arcOf(r), spans = spansOf.get(r);
    for (const atStart of [true, false]) {
      const w = widthAt(spans, r.width, atStart ? 0 : A.L, F);
      if (w >= r.width - 0.005) continue;
      const nx = nextOf(r, atStart);
      if (!nx) continue;
      const [o, oStart] = nx, B = arcOf(o), s = oStart ? 0 : B.L;
      const tag = (oStart ? 's' : 'e');
      const was = (seenEnd.get(o) || {})[tag];
      if (was !== undefined && was <= w) continue;
      (seenEnd.get(o) || seenEnd.set(o, {}).get(o))[tag] = w;
      (spansOf.get(o) || spansOf.set(o, []).get(o)).push({ s0: s, s1: s, w: Math.max(floorOf(o, F), w) });
      work.push(o);
    }
  }
  // (the pass over all packs: only the spans of the ways over an edge, the same in every pack they lie in)
  if (collect) {
    for (const [r, spans] of spansOf) if (across(r)) { const k = wayKey(r); (collect.get(k) || collect.set(k, []).get(k)).push(...spans.map((q) => ({ ...q }))); }
    return rep;
  }
  // the pieces
  const add = [];
  for (const [r, spans] of spansOf) {
    const A = arcOf(r), parts = piecesOf(spans, r.width, A.L, F);
    if (parts.length === 1 && parts[0].w >= r.width - 0.005) continue;
    rep.narrowed++;
    const rows = parts.map((q) => {
      const row = { ...r, pts: parts.length === 1 ? r.pts : slice(A, q.s0, q.s1), width: q.w };
      if (q.w < r.width - 0.005) row.widthSrc = 'facade';
      if (parts.length > 1 && q.s0 > 0) row.sp = r.sp || r.pts[0];
      if (r._tags) Object.defineProperty(row, '_tags', { value: r._tags, enumerable: false, writable: true });
      return row;
    });
    roads[roads.indexOf(r)] = rows[0];
    for (let i = 1; i < rows.length; i++) add.push(rows[i]);
    rep.pieces += rows.length - 1;
  }
  for (const r of add) roads.push(r);
  return rep;
}
