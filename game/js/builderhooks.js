// The F1c hooks of the world builder (worldbuilder.js registerHook; run per
// tile by scripts/world/build_corridor.mjs): trees and green (docs 2.15) and
// street furniture (2.14) for tiles the builder makes.
//
// greenery: every tree row of the tile gets a species, height and flags
//   (greenery.js speciesFor from the tile's own water, green and roads), and
//   the wood, forest and cemetery outlines are filled (greenery.js fillPolygon, 9 m; a cemetery 18 m with glades),
//   clear of ways, buildings, water, track and the mapped trees; the new trees
//   go into the tile's tree rows with ids of their own (FILL_GID0 + tile + n).
//   #1460 (docs/BOMEN-REALISME.md): the crowns of the AHN canopy model where the
//   build has it, else the area rules of treeplacement.js (orchard, farmyard belt,
//   scrub, park, garden, back gardens); the city's tiles keep the rules of before.
// furniture: nothing to store. The rule furniture (guardrails, gantries,
//   hectometre posts) is made in the game per tile from the tile's roads
//   (streetfurniture3d.js furnitureForTile), the same items in every build;
//   mapped furniture comes with an OSM extract that has it (furniture.mjs).
//
// rows: the tile's rows by kind plus rows.tile = { i, j, x0, y0, size }.
import { registerHook } from './worldbuilder.js';
import { speciesFor, speciesFromTags, heightFor, fillPolygon, hash2, findRows, TREE_FLAG, SPECIES_INDEX } from './greenery.js';
import * as TP from './treeplacement.js';
import { pointInPolygon as inPoly, segDist as segDistXY } from './util.js';

export const FILL_GID0 = 20_000_000;
const RURAL_MAX = 18;
// build_province.mjs FLAG.OVERLAY: the part of a city tile the city's own data leaves empty
const OVERLAY_FLAG = 64;
// (the glades of a cemetery follow the position, with one salt, so they run on across the edge of a tile)
const FILL_RULES = { forest: { spacing: 9 }, cemetery: { spacing: 18, open: 0.3, salt: 7 } };

const segDist = (x, y, a, b) => segDistXY(x, y, a[0], a[1], b[0], b[1]);
function polyDist(x, y, P) {
  let d = Infinity;
  for (let i = 0, j = P.length - 1; i < P.length; j = i++) d = Math.min(d, segDist(x, y, P[j], P[i]));
  return inPoly(x, y, P) ? 0 : d;
}
const lineDist = (x, y, P) => { let d = Infinity; for (let i = 0; i < P.length - 1; i++) d = Math.min(d, segDist(x, y, P[i], P[i + 1])); return d; };
const tx = (t) => (Array.isArray(t) ? t[0] : t[0] ?? t.x);

// What the build gives the hook besides the tile's rows (#1460, docs/BOMEN-REALISME.md), set once per build by
// build_province.mjs (setGreeneryContext):
//   crownsFor(i, j): the crowns of the AHN canopy model in the tile ([{ x, y, h, r }], scripts/world/canopy_trees.mjs), or
//     null where the build has no model for the tile (then the area rules fill it, as before)
//   coverAt(x, y): true where the city's own tiles cover the spot (an overlay tile leaves it to them: no tree of this
//     build is put there)
//   city: the city layer's build (stad_laag.mjs): the woods and cemeteries are filled as before, the rest keeps its mapped
//     trees (the city's parks hold the minigames, missions and hidden things, laid out round the trees that are there;
//     and a first visit of the web version loads the city's tiles, which should not grow)
//   clearings: { lines, circles } kept clear of new trees (scripts/world/greenery.mjs gameplayClearings)
//   legacy: only what the hook did before #1460 (for the before/after measurement)
let CTX = { crownsFor: null, coverAt: null, city: false, clearings: null, legacy: false };
export function setGreeneryContext(c = {}) {
  CTX = { crownsFor: c.crownsFor || null, coverAt: c.coverAt || null, city: !!c.city, clearings: c.clearings || null, legacy: !!c.legacy };
}
const inClearing = (cl, x, y) => {
  if (!cl) return false;
  for (const [cx, cy, r] of cl.circles || []) if (Math.abs(cx - x) < r && Math.abs(cy - y) < r && Math.hypot(cx - x, cy - y) < r) return true;
  for (const [ax, ay, bx, by, r] of cl.lines || []) if (segDistXY(x, y, ax, ay, bx, by) < r) return true;
  return false;
};

export function greeneryHook(rows) {
  if (CTX.legacy) return legacyGreeneryHook(rows);
  const tile = rows.tile || { i: 0, j: 0 };
  const water = rows.water || [], green = rows.green || [], roads = rows.roads || [], rails = rows.rails || [], buildings = rows.buildings || [];
  const groves = rows.groves || [];
  const trees = rows.trees || (rows.trees = []);
  // the tile's ways, water and buildings in a grid: the placement asks for them thousands of times per tile
  const W = TP.segmentIndex(water, { closed: true }), R = TP.segmentIndex(roads), RL = TP.segmentIndex(rails), B = TP.segmentIndex(buildings.concat(rows.edgeBuildings || []), { closed: true });
  const roadPad = (n) => (roads[n].width || 4) / 2 + (roads[n].cat === 'foot' ? 1.2 : 2);
  const roadHalf = (n) => (roads[n].width || 4) / 2;
  const roadKerb = (n) => (roads[n].cat === 'foot' ? 0.6 : (roads[n].width || 4) / 2 + 0.8);
  const waterDist = (x, y) => (W.inside(x, y) ? 0 : W.dist(x, y, 40));
  const G = TP.segmentIndex(green.filter((g) => g.kind === 'forest' || g.kind === 'park' || g.kind === 'cemetery' || g.kind === 'garden'), { closed: true });
  const placeAt = (x, y) => { const g = G.which(x, y); return g ? (g.kind === 'garden' ? 'park' : g.kind) : 'street'; };
  const roadAt = (x, y) => { const k = R.nearest(x, y, 12, roadHalf); return k < 0 ? null : roads[k].cat === 'major' ? 'major' : roads[k].cat; };
  // open country: fewer than RURAL_MAX building middles in the 240 x 240 m round the spot (a farm has three to six)
  const bgrid = new Map();
  for (const b of buildings) { const c = b.pts.reduce((a, p) => [a[0] + p[0] / b.pts.length, a[1] + p[1] / b.pts.length], [0, 0]); const k = Math.floor(c[0] / 80) * 100003 + Math.floor(c[1] / 80); bgrid.set(k, (bgrid.get(k) || 0) + 1); }
  const ruralAt = (x, y) => { let n = 0; for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) n += bgrid.get((Math.floor(x / 80) + i) * 100003 + Math.floor(y / 80) + j) || 0; return n < RURAL_MAX; };
  const yards = TP.segmentIndex(groves.filter((g) => g.cls === 'farmyard'), { closed: true });
  const farmAt = (x, y) => yards.inside(x, y) || yards.dist(x, y, 40) < 40;
  const leafy = TP.segmentIndex(groves.filter((g) => g.cls === 'forest' && g.leaf), { closed: true });
  const leafAt = (x, y) => { const g = leafy.which(x, y); return g ? g.leaf : undefined; };
  const ctxAt = (x, y, place = placeAt(x, y)) => ({ water: waterDist(x, y), place, rural: ruralAt(x, y), farm: farmAt(x, y), leaf: leafAt(x, y) });
  // the mapped trees of the tile: a row of five or more in a near straight line is one species
  // (greenery.js findRows, as scripts/world/greenery.mjs gives the city's trees)
  const mapped = trees.filter((t) => !(t[4] & TREE_FLAG.fill));
  const at = mapped.map((t) => [tx(t), t[1]]);
  const inRow = findRows(at);
  const churches = buildings.filter((b) => b.type === 'church' || b.type === 'chapel' || b.type === 'cathedral').map((b) => b.pts.reduce((a, p) => [a[0] + p[0] / b.pts.length, a[1] + p[1] / b.pts.length], [0, 0]));
  // the city's tiles (the city layer's build, or an overlay: the part of a city tile the city's data leaves empty) are what a
  // first visit of the web version loads: they keep the rules of before #1460 for their areas and take from the canopy
  // model only the heights of their mapped trees (the extra data of #1460 only streams)
  const cityTile = CTX.city || ((tile.flags || 0) & OVERLAY_FLAG) !== 0;
  // the AHN canopy model of the tile (null: none)
  const crowns = CTX.crownsFor ? CTX.crownsFor(tile.i, tile.j) : null;
  const merged = crowns ? TP.mergeCrowns(at, crowns) : null;
  mapped.forEach((t, i) => {
    if (t[2] !== undefined && t[2] >= 0) return;
    const x = tx(t), y = t[1];
    const tags = t.tags || {};
    let sp = speciesFromTags(tags);
    if (sp < 0) {
      const ctx = { ...ctxAt(x, y), church: churches.some(([cx, cy]) => Math.hypot(cx - x, cy - y) < 60), road: roadAt(x, y), needle: tags.leaf_type === 'needleleaved' };
      if (t.rowSeed !== undefined) ctx.rowSeed = t.rowSeed;
      else if (inRow[i] >= 0) ctx.rowSeed = hash2(at[inRow[i]][0], at[inRow[i]][1]);
      sp = speciesFor(ctx, hash2(x, y));
    }
    t[2] = sp; t[3] = heightFor(sp, hash2(y * 0.5, x * 0.5)); t[4] = (t[4] || 0) | (inRow[i] >= 0 || t.rowSeed !== undefined ? TREE_FLAG.row : 0);
    // the height: OSM's tag, else the canopy model's measured crown over the tree, else the species'
    const th = parseFloat(String(tags.height || '').replace(',', '.'));
    if (th > 2 && th < 45) t[3] = Math.round(th * 10);
    else if (merged && merged.heightOf.has(i)) { t[3] = TP.crownHeightDm(merged.heightOf.get(i) / 10); t[4] |= TREE_FLAG.ahn; }
  });
  // where a new tree may stand: not in water or on its bank, not on a way, the track or a building, not on another tree,
  // not in a minigame course, not where the city's own tiles draw
  const tgrid = new Map();
  const addT = (x, y) => { const k = Math.floor(x / 8) * 100003 + Math.floor(y / 8); const a = tgrid.get(k); if (a) a.push([x, y]); else tgrid.set(k, [[x, y]]); };
  for (const t of trees) addT(tx(t), t[1]);
  const nearTree = (x, y, r) => { for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const p of tgrid.get((Math.floor(x / 8) + i) * 100003 + Math.floor(y / 8) + j) || []) if (Math.hypot(p[0] - x, p[1] - y) < r) return true; return false; };
  // (gap: to the next tree; measured: a crown of the canopy model may stand closer to a road, like a mapped street tree that
  // treeclear.js puts 0.7 m past the kerb)
  const keep = (x, y, gap = 4, measured = false) => {
    if (W.inside(x, y) || W.dist(x, y, 2) < 1.5) return false;
    if (R.dist(x, y, 12, measured ? roadKerb : roadPad) < 0) return false;
    if (RL.dist(x, y, 5) < 4) return false;
    if (B.inside(x, y) || B.dist(x, y, 3) < 2.5) return false;
    if (CTX.coverAt && CTX.coverAt(x, y)) return false;
    if (inClearing(CTX.clearings, x, y)) return false;
    return !nearTree(x, y, gap);
  };
  let n = 0;
  const base = FILL_GID0 + ((tile.i + 2000) * 4000 + (tile.j + 2000)) * 4096;
  const add = (x, y, sp, hdm, flags) => {
    if (n >= TP.TILE_TREE_CAP) return false;
    const t = [x, y, sp, hdm, flags];
    t.gid = base + n++;
    trees.push(t);
    addT(x, y);
    return true;
  };
  // the canopy model's crowns OSM does not have: real trees at their measured place and height (a crown over a road, a
  // roof or water is the road's tree leaning over it, a roof or a bridge: left out)
  if (merged && !cityTile) {
    for (const c of merged.extra) {
      const x = Math.round(c.x * 10) / 10, y = Math.round(c.y * 10) / 10;
      if (!keep(x, y, 2.5, true)) continue;
      const place = placeAt(x, y);
      const hint = TP.speciesHintFromCrown(c.h, c.r);
      const sp = hint ? SPECIES_INDEX[hint] : speciesFor({ ...ctxAt(x, y, place), road: roadAt(x, y) }, hash2(x * 0.7, y * 1.3));
      if (!add(x, y, sp, TP.crownHeightDm(c.h), TREE_FLAG.ahn | (place !== 'street' ? TREE_FLAG.fill : 0))) break;
    }
    return [];
  }
  // no canopy model: the area rules (treeplacement.js), in the order of how sure the area is of its trees
  const fill = (pts, rule, place, opts = {}) => {
    const pick = opts.points || fillPolygon(pts, { spacing: rule.spacing, open: rule.open || 0, keep: (x, y) => keep(x, y), salt: rule.salt ?? opts.salt ?? 0 });
    for (const [x, y] of pick) {
      if (opts.points && !keep(x, y)) continue;
      const ctx = ctxAt(x, y, place);
      if (opts.ctx) Object.assign(ctx, opts.ctx);
      const sp = speciesFor(ctx, hash2(x * 0.7, y * 1.3));
      const h = TP.ruleHeight(rule, hash2(y, x * 0.9)) ?? heightFor(sp, hash2(y, x * 0.9));
      if (!add(x, y, sp, h, TREE_FLAG.fill)) return;
    }
  };
  // woods and cemeteries (the city's rules, scripts/world/greenery.mjs FILL_RULES: a wood 9 m apart, a cemetery 18 m with glades);
  // the glades of a cemetery follow the position, with one salt, so they run on across the edge of a tile
  green.forEach((g, gi) => { if (g.kind === 'forest' || g.kind === 'cemetery') fill(g.pts, TP.GROVE_RULES[g.kind], g.kind, { salt: gi % 97 }); });
  if (cityTile) return [];
  for (const g of groves) if (g.cls === 'orchard') fill(g.pts, TP.GROVE_RULES.orchard, 'orchard', { points: TP.orchardRows(g.pts, { axis: g.axis, keep: () => true }) });
  // a tile edge cut the yard: no belt along the cut (the yard goes on next door)
  const onEdge = (a, b) => { const x0 = tile.x0 ?? 0, y0 = tile.y0 ?? 0, S = tile.size || 1000; const on = (v, o) => Math.abs(v - o) < 0.05 || Math.abs(v - o - S) < 0.05; return (on(a[0], x0) && on(b[0], x0) && Math.abs(a[0] - b[0]) < 0.05) || (on(a[1], y0) && on(b[1], y0) && Math.abs(a[1] - b[1]) < 0.05); };
  for (const g of groves) if (g.cls === 'farmyard') fill(g.pts, TP.GROVE_RULES.belt, 'belt', { ctx: { farm: true, rural: true }, points: TP.beltAlong(g.pts, { cut: onEdge, skip: (x, y) => R.dist(x, y, 14, roadHalf) < 10 }) });
  green.forEach((g, gi) => { if (g.kind === 'park' || g.kind === 'garden') fill(g.pts, TP.GROVE_RULES[g.kind], g.kind === 'garden' ? 'garden' : 'park', { salt: gi % 97 }); });
  for (const g of groves) if (g.cls === 'scrub') fill(g.pts, TP.GROVE_RULES.scrub, 'scrub');
  for (const g of groves) if (g.cls === 'residential') fill(g.pts, TP.GROVE_RULES.yard, 'yard', { points: TP.yardTrees(g.pts, { roadDist: (x, y) => R.dist(x, y, TP.GROVE_RULES.yard.back + 1, roadHalf) }) });
  return [];
}

// What the hook did before #1460: species for the mapped trees, the woods and cemeteries filled (the before/after
// measurement of docs/BOMEN-REALISME.md compares the two on the same tiles)
function legacyGreeneryHook(rows) {
  const tile = rows.tile || { i: 0, j: 0 };
  const water = rows.water || [], green = rows.green || [], roads = rows.roads || [], rails = rows.rails || [], buildings = rows.buildings || [];
  const trees = rows.trees || (rows.trees = []);
  const waterDist = (x, y) => water.reduce((d, w) => Math.min(d, polyDist(x, y, w.pts)), Infinity);
  const placeAt = (x, y) => { for (const g of green) if ((g.kind === 'forest' || g.kind === 'park' || g.kind === 'cemetery') && inPoly(x, y, g.pts)) return g.kind; return 'street'; };
  const roadAt = (x, y) => { let best = null, bd = 12; for (const r of roads) { const d = lineDist(x, y, r.pts) - (r.width || 4) / 2; if (d < bd) { bd = d; best = r; } } return best ? (best.cat === 'major' ? 'major' : best.cat) : null; };
  const mapped = trees.filter((t) => !(t[4] & TREE_FLAG.fill));
  const at = mapped.map((t) => [tx(t), t[1]]);
  const inRow = findRows(at);
  const churches = buildings.filter((b) => b.type === 'church' || b.type === 'chapel' || b.type === 'cathedral').map((b) => b.pts.reduce((a, p) => [a[0] + p[0] / b.pts.length, a[1] + p[1] / b.pts.length], [0, 0]));
  mapped.forEach((t, i) => {
    if (t[2] !== undefined && t[2] >= 0) return;
    const x = tx(t), y = t[1];
    const tags = t.tags || {};
    let sp = speciesFromTags(tags);
    if (sp < 0) {
      const ctx = { water: waterDist(x, y), church: churches.some(([cx, cy]) => Math.hypot(cx - x, cy - y) < 60), place: placeAt(x, y), road: roadAt(x, y), needle: tags.leaf_type === 'needleleaved' };
      if (t.rowSeed !== undefined) ctx.rowSeed = t.rowSeed;
      else if (inRow[i] >= 0) ctx.rowSeed = hash2(at[inRow[i]][0], at[inRow[i]][1]);
      sp = speciesFor(ctx, hash2(x, y));
    }
    t[2] = sp; t[3] = heightFor(sp, hash2(y * 0.5, x * 0.5)); t[4] = (t[4] || 0) | (inRow[i] >= 0 || t.rowSeed !== undefined ? TREE_FLAG.row : 0);
    const th = parseFloat(String(tags.height || '').replace(',', '.'));
    if (th > 2 && th < 45) t[3] = Math.round(th * 10);
  });
  const keep = (x, y) => {
    if (water.some((w) => polyDist(x, y, w.pts) < 1.5)) return false;
    if (roads.some((r) => lineDist(x, y, r.pts) < (r.width || 4) / 2 + (r.cat === 'foot' ? 1.2 : 2))) return false;
    if (rails.some((r) => lineDist(x, y, r.pts) < 4)) return false;
    if (buildings.some((b) => polyDist(x, y, b.pts) < 2.5)) return false;
    return !trees.some((t) => Math.hypot(tx(t) - x, t[1] - y) < 4);
  };
  let n = 0;
  const base = FILL_GID0 + ((tile.i + 2000) * 4000 + (tile.j + 2000)) * 4096;
  green.forEach((g, gi) => {
    const rule = FILL_RULES[g.kind];
    if (!rule) return;
    for (const [x, y] of fillPolygon(g.pts, { spacing: rule.spacing, open: rule.open || 0, keep, salt: rule.salt ?? gi % 97 })) {
      if (n >= 4095) return;
      const sp = speciesFor({ place: g.kind, water: waterDist(x, y) }, hash2(x * 0.7, y * 1.3));
      const t = [x, y, sp, heightFor(sp, hash2(y, x * 0.9)), TREE_FLAG.fill];
      t.gid = base + n++;
      trees.push(t);
    }
  });
  return [];
}

export function furnitureHook() {
  return [];
}

let registered = false;
export function registerBuilderHooks() {
  if (registered) return;
  registered = true;
  registerHook('greenery', greeneryHook);
  registerHook('furniture', furnitureHook);
}
