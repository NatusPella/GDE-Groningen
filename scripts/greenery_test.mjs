// Trees and green (docs/PROVINCIE-PLAN.md 2.15):
//   node scripts/greenery_test.mjs
// - species: OSM tags first, else the rules (water, church, wood, street,
//   a row one species), the Japanese cherry among them in pink;
// - heights: mature street trees 12-20 m, poplars over 20, cherries low;
//   crown shapes that differ (columnar poplar, conical pine, wide plane);
// - filling a wood: deterministic, spaced, nothing on a way;
// - the map: every tree with a species and height, woods filled, none on a
//   way, in a building or in water (scripts/world/greenery.mjs audit), and
//   the tiles carry them; the trunks are props of the right size.
import './node3d.mjs';
import fs from 'node:fs';

globalThis.requestAnimationFrame = (f) => setImmediate(f);
const GR = await import('../game/js/greenery.js');
const GM = await import('./world/greenery.mjs');

let n = 0, fails = 0;
const ok = (cond, name, info = '') => { n++; if (!cond) { fails++; console.log(`FAIL ${name}${info ? ' (' + info + ')' : ''}`); } };
const S = GR.SPECIES_INDEX;

// species
ok(GR.speciesFromTags({ species: 'Tilia cordata' }) === S.linde && GR.speciesFromTags({ genus: 'Platanus' }) === S.plataan, 'species from OSM species and genus');
ok(GR.speciesFromTags({ leaf_type: 'needleleaved' }) === S.den, 'needleleaved: a pine');
ok(GR.speciesFromTags({ 'species:nl': 'Japanse sierkers' }) === -1 && GR.speciesFromTags({ genus: 'Prunus' }) === S.kers, 'Prunus: the ornamental cherry');
ok(GR.speciesFor({ water: 2 }, 0.1) === S.wilg, 'a willow at the water');
ok(GR.speciesFor({ church: true, water: 99 }, 0.2) === S.linde, 'a lime by the church');
const forest = new Set(); for (let i = 0; i < 200; i++) forest.add(GR.speciesFor({ place: 'forest', water: 99 }, i / 200));
ok(forest.has(S.beuk) && forest.has(S.eik) && forest.has(S.den) && !forest.has(S.kers), 'a wood: beech, oak, pine, no cherry', [...forest].map((i) => GR.SPECIES[i].id).join(','));
const street = new Set(); for (let i = 0; i < 400; i++) street.add(GR.speciesFor({ place: 'street', water: 99 }, i / 400));
ok(street.size >= 6 && street.has(S.kers), 'street trees vary, a cherry among them', [...street].map((i) => GR.SPECIES[i].id).join(','));
ok(GR.speciesFor({ water: 99, rowSeed: 0.42 }, 0.1) === GR.speciesFor({ water: 99, rowSeed: 0.42 }, 0.9), 'a row is one species');
// #1333 (constitution 3, always summer): no pink blossom; a mapped cherry is mostly drawn as a lime, a maple or a plane
ok((() => { const c = GR.SPECIES[S.kers].color; return ((c >> 8) & 255) > ((c >> 16) & 255) && ((c >> 8) & 255) > (c & 255); })(), 'the cherry is in summer leaf: green, not pink');
{
  const picks = {}; const col = { r: 0, g: 0, b: 0, setHex(h) { this.r = ((h >> 16) & 255) / 255; this.g = ((h >> 8) & 255) / 255; this.b = (h & 255) / 255; return this; }, multiplyScalar(v) { this.r *= v; this.g *= v; this.b *= v; return this; } };
  let pink = 0;
  for (let i = 0; i < 400; i++) {
    const tr = [i * 3.7 + 0.31, i * 1.9 - 4.2, S.kers, 75, 0];
    const id = GR.SPECIES[GR.treeDims(tr).sp].id; picks[id] = (picks[id] || 0) + 1;
    GR.treeColor(tr, col); if (col.r > col.g) pink++;
  }
  ok(pink === 0, 'no mapped cherry shows a pink crown', pink + ' of 400');
  ok(picks.linde > 80 && picks.esdoorn > 60 && picks.plataan > 40 && (picks.kers || 0) < 80, 'a mapped cherry becomes a lime, maple or plane, a cherry in leaf only now and then', JSON.stringify(picks));
}

// heights and shapes
for (const sp of [S.linde, S.plataan, S.esdoorn, S.eik]) {
  const lo = GR.heightFor(sp, 0) / 10, hi = GR.heightFor(sp, 1) / 10;
  ok(lo >= 12 && hi <= 22, `${GR.SPECIES[sp].id}: mature street tree height`, `${lo}-${hi} m`);
}
ok(GR.heightFor(S.populier, 0.5) / 10 > 20 && GR.heightFor(S.kers, 0.5) / 10 < 10, 'poplars tall, cherries low');
const dims = (sp) => ({ ...GR.treeDims([10.3, 20.7, sp, GR.heightFor(sp, 0.5), 0]) });
const pop = dims(S.populier), pine = dims(S.den), plane = dims(S.plataan), lime = dims(S.linde);
ok(pop.ry > pop.r * 2.5, 'a poplar is columnar', `${pop.r.toFixed(1)} x ${pop.ry.toFixed(1)}`);
ok(pine.cone && !lime.cone, 'a pine is a cone');
ok(plane.r > lime.r * 1.15 && plane.ry < plane.r, 'a plane is wide', `${plane.r.toFixed(1)} vs ${lime.r.toFixed(1)}`);
ok(Math.abs(lime.trunkH + lime.ry * 2 - lime.h) < lime.h * 0.25, 'crown top near the tree height', `${(lime.trunkH + lime.ry * 2).toFixed(1)} of ${lime.h}`);
const bare = GR.treeDims([5, 5]);
ok(bare.sp === S.linde && bare.h >= 14 && bare.h <= 20, 'a bare [x, y] is a lime (older maps)');

// filling
const square = [[0, 0], [200, 0], [200, 200], [0, 200]];
const a = GR.fillPolygon(square, { spacing: 9, keep: (x) => x > 20 });
const b = GR.fillPolygon(square, { spacing: 9, keep: (x) => x > 20 });
ok(a.length > 300 && a.length < 600 && JSON.stringify(a) === JSON.stringify(b), 'a wood filled, the same twice', a.length);
ok(a.every(([x]) => x > 20), 'keep() is honoured');
let close = 0;
for (let i = 0; i < a.length; i++) for (let j = i + 1; j < a.length; j++) if (Math.hypot(a[i][0] - a[j][0], a[i][1] - a[j][1]) < 1.7) close++;
ok(close === 0, 'filled trees not on top of each other', close);
const rows = GR.findRows([[0, 0], [8, 0], [16, 0.2], [24, 0], [32, -0.1], [40, 0], [100, 100], [103, 109]]);
ok(rows[0] >= 0 && rows.slice(0, 6).every((r) => r === rows[0]) && rows[6] === -1, 'a row of six found, a pair is no row');

// the world builder's hook (builderhooks.js): a tile's trees get species, its woods are filled
{
  const BHK = await import('../game/js/builderhooks.js');
  const rows = {
    tile: { i: 3, j: -2, x0: 0, y0: 0, size: 1000 },
    trees: [{ gid: 7, 0: 100, 1: 100 }],
    green: [{ kind: 'forest', pts: [[300, 300], [500, 300], [500, 500], [300, 500]] }],
    water: [{ pts: [[95, 90], [105, 90], [105, 98], [95, 98]] }],
    roads: [{ pts: [[400, 290], [400, 510]], width: 6, cat: 'normal' }], rails: [], buildings: [],
  };
  const extra = BHK.greeneryHook(rows);
  // (#1460: the tile has no buildings, so it is open country: by the water a willow, a pollard willow or an alder)
  ok(extra.length === 0 && [S.wilg, S.knotwilg, S.els, S.populier].includes(rows.trees[0][2]) && rows.trees[0][3] > 0, 'hook: a tree by the water is a willow, pollard willow or alder');
  const fill = rows.trees.filter((t) => t[4] & GR.TREE_FLAG.fill);
  ok(fill.length > 200 && fill.every((t) => Math.abs(t[0] - 400) > 4.5 && Number.isInteger(t.gid) && t.gid >= BHK.FILL_GID0), 'hook: the wood filled, off the road, with ids of their own', fill.length);
  const again = { ...rows, trees: [{ gid: 7, 0: 100, 1: 100 }] };
  BHK.greeneryHook(again);
  ok(JSON.stringify(again.trees.map((t) => [t[0], t[1], t[2], t.gid])) === JSON.stringify(rows.trees.map((t) => [t[0], t[1], t[2], t.gid])), 'hook: the same tile twice, the same trees');
  // a cemetery: 18 m apart with glades, as the old city filled it (#90); the glades do not depend on the tile
  const yard = { tile: { i: 3, j: -2, x0: 0, y0: 0, size: 1000 }, trees: [], green: [{ kind: 'cemetery', pts: [[300, 300], [700, 300], [700, 500], [300, 500]] }], water: [], roads: [], rails: [], buildings: [] };
  BHK.greeneryHook(yard);
  const per = yard.trees.length / (400 * 200 / 1e4);
  ok(per > 10 && per < 35 && yard.trees.every((t) => (t[4] & GR.TREE_FLAG.fill) && t[2] !== S.kers), 'hook: a cemetery filled, about 18 m apart with glades', per.toFixed(1) + '/ha');
  const yard2 = { ...yard, tile: { i: 4, j: -2, x0: 1000, y0: 0, size: 1000 }, trees: [] };
  BHK.greeneryHook(yard2);
  ok(yard2.trees.length === yard.trees.length && yard2.trees.every((t, i) => t[0] === yard.trees[i][0]), 'hook: the cemetery trees do not depend on the tile index');
}

// the map
const root = new URL('../game/', import.meta.url);
const { loadCityData } = await import('./lib/loadworld.mjs');
const data = await loadCityData({ extras: false });
// (#1460: de gemeentedata geeft niet van elke boom een hoogteklasse; 0 = onbekend, treeDims kiest dan de soortregel)
ok(data.trees.every((t) => t.length === 5 && GR.SPECIES[t[2]] && (t[3] === 0 || t[3] > 30)), 'every tree has a species and a height or 0 = unknown');
const filled = data.trees.filter((t) => t[4] & GR.TREE_FLAG.fill).length;
ok(filled > 5000, 'woods filled', filled);
const { GameMap, applyMapExtras } = await import('../game/js/mapdata.js');
applyMapExtras(data, JSON.parse(fs.readFileSync(new URL('mapextras.json', root))));
const map = new GameMap(data);
const rep = GM.audit(map, map.trees);
ok(!rep.onRoad && !rep.inBuilding && !rep.inWater, 'no filled tree on a way, in a building or in water', JSON.stringify(rep));
// (#1460: els, knotwilg and fruitboom are the open country's species, ditch banks, farmyards and orchards: the city need not have them)
const COUNTRY = new Set(['els', 'knotwilg', 'fruitboom']);
ok(GR.SPECIES.filter((s) => !COUNTRY.has(s.id)).every((s) => rep.species[s.id]), 'every species of the city in the city', Object.keys(rep.species).join(','));
const cl = await GM.gameplayClearings(data);
ok(cl.lines.length >= 15 && !map.trees.some((t) => (t[4] & GR.TREE_FLAG.fill) && GM.inClearing(cl, t[0], t[1])), 'the minigame courses and spots stay clear');
// the flight strips get no new trees (the AHN crowns stood in the take-off run at Eelde)
{ const PA = await import('./world/plane_start_audit.mjs'); const starts = await PA.startsOf();
  ok(starts.length >= 6 && starts.every((st) => [0, 100, 200, 300].every((d) => { const p = st.strip.point(30 + d); return GM.inClearing(cl, p.x, p.y); })), 'the take-off runs of the flight strips stay clear of new trees'); }
// the cemeteries of the city are filled as the old city had them (22.6 trees per hectare over 10 yards, measured; now 21.5)
{
  const area = (P) => { let a = 0; for (let i = 0; i < P.length; i++) { const p = P[i], q = P[(i + 1) % P.length]; a += p[0] * q[1] - q[0] * p[1]; } return Math.abs(a / 2); };
  const inP = (x, y, P) => { let c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) if ((P[i][1] > y) !== (P[j][1] > y) && x < ((P[j][0] - P[i][0]) * (y - P[i][1])) / (P[j][1] - P[i][1]) + P[i][0]) c = !c; return c; };
  const yards = map.green.filter((g) => g.kind === 'cemetery');
  const ha = yards.reduce((s, g) => s + area(g.pts) / 1e4, 0);
  const trees = yards.reduce((s, g) => s + map.trees.filter((t) => inP(t[0], t[1], g.pts)).length, 0);
  // #1460: sinds de echte gemeentebomen staan er op de grote begraafplaatsen veel meer (ca. 70/ha); de bovengrens geldt daarom alleen voor de vulbomen
  const fill = yards.reduce((s, g) => s + map.trees.filter((t) => (t[4] & GR.TREE_FLAG.fill) && inP(t[0], t[1], g.pts)).length, 0);
  ok(ha > 20 && trees / ha > 15 && fill / ha < 30, 'the cemeteries have trees (old city 22.6 per ha), the filler does not pile up', (trees / ha).toFixed(1) + '/ha, fill ' + (fill / ha).toFixed(1) + '/ha over ' + ha.toFixed(1) + ' ha');
}
// trunk props
const cherry = map.trees.find((t) => t[2] === S.kers), plane2 = map.trees.find((t) => t[2] === S.plataan && t[3] > 180);
ok(cherry && plane2 && GR.treeDims(cherry).tr < GR.treeDims(plane2).tr, 'a cherry has a thinner trunk than a big plane');
console.log(`city: ${rep.trees} trees, ${rep.fill} filled; ${Object.entries(rep.species).sort((x, y) => y[1] - x[1]).map(([k, v]) => `${k} ${v}`).join(', ')}`);

console.log(`${n - fails}/${n} greenery checks passed`);
process.exit(fails ? 1 : 0);
