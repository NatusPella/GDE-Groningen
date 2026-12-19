// TileWorld met een door de worker voorbereide tegel (workers/tileprep.js) geeft dezelfde wereld als zonder: dezelfde gebouwen, wegen,
// water (de tweeling valt weg), dezelfde dozen en dezelfde raster-uitkomsten.
//   node scripts/tileprep_world_test.mjs
import './node3d.mjs';
const G = await import('../game/js/gdt.js');
const { TileWorld } = await import('../game/js/tileworld.js');
const { prepareTile } = await import('../game/js/workers/tileprep.js');

let n = 0, fails = 0;
const ok = (c, name, info = '') => { n++; if (!c) { fails++; console.log(`FAIL ${name}${info ? ' (' + info + ')' : ''}`); } };
const sq = (x, y, s) => [[x, y], [x + s, y], [x + s, y + s], [x, y + s], [x, y]];
const ring = (cx, cy, r, k = 24) => Array.from({ length: k }, (_, i) => [cx + Math.cos((i / k) * 6.2832) * r, cy + Math.sin((i / k) * 6.2832) * r]);
const global = { sections: [{ type: G.SECTION.META, json: { counts: { buildings: 1 }, meta: {} } }] };
const make = () => ({ i: 1, j: 1, sections: [
  { type: G.SECTION.BUILDINGS, rows: [0, 1, 2, 3, 4, 5].map((k) => ({ pts: sq(1100 + k * 40, 1100, 12), type: 'house', h: 7 })), gids: [10, 11, 12, 13, 14, 15] },
  { type: G.SECTION.ROADS, rows: [{ pts: [[1050, 1060], [1400, 1060]], width: 6, cat: 'minor', type: 'residential' }], gids: [30] },
  { type: G.SECTION.WATER, rows: [
    { pts: ring(1500, 1500, 90), kind: 'meer', lv: 0, nav: 0 }, { pts: ring(1500, 1500, 88), kind: 'meer', lv: 0, nav: 0 }, { pts: ring(1800, 1200, 20), kind: 'vijver', lv: 0, nav: 0 },
  ], gids: [40, 41, 42] },
] });
const world = (prep) => {
  const tw = TileWorld.fromTiles(global, [{ i: 0, j: 0, sections: [{ type: G.SECTION.BUILDINGS, rows: [{ gid: 0, pts: sq(500, 500, 10), type: 'house' }] }] }]);
  const t = make();
  if (prep) prepareTile(t);
  tw.addTile(t, '1000_1000');
  return tw;
};
const a = world(false), b = world(true);
const sig = (tw) => ({
  b: tw.buildingsNear(1200, 1100, 400).map((o) => [o.pts[0][0], o.bounds]).sort((p, q) => p[0] - q[0]),
  r: tw.roadsNear(1200, 1060, 400).length,
  w: [1500, 1800].map((x) => tw.waterNear ? tw.waterNear(x, x === 1500 ? 1500 : 1200, 150).length : 0),
  wres: [...tw._res.water.values()].map((e) => [e.obj.kind, e.obj.bounds]),
});
const sa = sig(a), sb = sig(b);
ok(sa.b.length === 6, 'zes gebouwen', String(sa.b.length));
ok(JSON.stringify(sa) === JSON.stringify(sb), 'zelfde uitkomst met en zonder voorbereiding');
ok(sa.wres.length === 2, 'de dubbele meer is weggelaten (twee waterrijen over)', String(sa.wres.length));
ok(sb.wres.every(([, bb]) => Array.isArray(bb) && bb.length === 4), 'alle waterrijen hebben een doos');
console.log(`${n - fails}/${n} checks passed`);
process.exit(fails ? 1 : 0);
