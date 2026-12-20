// De hoogten over het reliëf (#269) als test:
//   node scripts/terrainprofiel_test.mjs
// - het reliëf (relief.mjs): een dijk blijft, een lange helling en een vlakte niet;
// - de basis van een dek in de oplosser is die van het spel (deckterrain.js deckRefs);
// - muren en vangrails in absolute hoogtes (elevation.js buildWalls);
// - de audits (terrainaudit.js): sprongen, voegen, hellingen, water;
// - de grond en het optillen (terrainrelief3d.js, terrainlift.js).
import './node3d.mjs';

const T = await import('../game/js/terrainraster.js');
const D = await import('../game/js/deckterrain.js');
const R = await import('./world/relief.mjs');
const A = await import('../game/js/terrainaudit.js');
const L = await import('../game/js/terrainlift.js');
const RL = await import('../game/js/terrainrelief3d.js');

let n = 0, fails = 0;
const ok = (cond, name, info = '') => { n++; if (!cond) { fails++; console.log(`FAIL ${name}${info ? ' (' + info + ')' : ''}`); } };

// ------------------------------------------------------------------ relief
{
  // 80 x 40 cells of 25 m (2 km x 1 km): a plain at -1 m NAP, a dyke 3 m high and 3 cells wide at x = 1000, and a slope that
  // rises 1 m per 100 m over the east end
  const cell = 25, w = 80, h = 40, x0 = 0, y0 = 0, vals = [];
  const nap = (x) => -1 + (Math.abs(x - 1000) < 40 ? 3 : 0) + (x > 1500 ? (x - 1500) / 100 : 0);
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) vals.push(nap(x0 + (i + 0.5) * cell));
  const rasters = new Map([['k', T.encodeTerrainRaster({ x0, y0, cell, w, h, values: vals })]]);
  const { rasters: rel, datum } = R.reliefRasters(rasters);
  const f = new T.TerrainField();
  for (const [k, r] of rel) f.add(k, r);
  ok(f.at(1000, 500) > 2.4 && f.at(1000, 500) < 3.1, 'a dyke stands out of the plain at its height', f.at(1000, 500));
  ok(f.at(500, 500) === 0, 'the plain is relief 0', f.at(500, 500));
  ok(f.at(1600, 500) < 0.6, 'a long slope is the datum, not relief', f.at(1600, 500));
  ok(R.datumAt(datum, 1000, 500) < 0 && R.datumAt(datum, 1000, 500) > -1.3, 'the datum under the dyke is the plain', R.datumAt(datum, 1000, 500));
  ok(R.reliefOf(1, null) === 0 && R.reliefOf(1, 0.9) === 0 && Math.abs(R.reliefOf(2, 0) - (2 - R.DEADBAND)) < 1e-9, 'relief = terrain - datum - deadband, never below 0');
}

// ------------------------------------------------------------------ deck bases
{
  const pts = [[0, 0], [30, 0], [60, 0], [100, 0]];
  const ter = (x) => (x > 70 ? 6 : x / 10);
  const refs = D.deckRefs(pts, ter);
  const road = { pts, bridge: true };
  const same = pts.every((p, i) => Math.abs(refs[i] - D.deckTerrainAt(road, p[0], p[1], ter, ter(p[0]), 0)) < 1e-9);
  ok(same, 'the solver\'s deck base is the game\'s deckTerrainAt');
}

// ------------------------------------------------------------------ walls in absolute heights (#269: built over the ground beside them)
{
  // an embankment 1.5 m over its base along a cross slope (the ground rises 0.25 m per m to the north): on the north side the ground
  // stands at the road's level (no barrier, nothing to fall off), on the south side it lies 1.5 m lower than the base, 3 m under the road (a barrier); where the ground stands higher still the wall is a cut
  const { GameMap } = await import('../game/js/mapdata.js');
  const cell = 5, nn = 80, values = [];
  const slope = (y) => Math.max(-6, Math.min(6, 0.25 * y)) + 6;
  for (let j = 0; j < nn; j++) for (let i = 0; i < nn; i++) values.push(slope(-200 + (j + 0.5) * cell));
  const field = new T.TerrainField();
  field.add('s', T.encodeTerrainRaster({ x0: -200, y0: -200, cell, w: nn, h: nn, values }));
  const pts = [[-60, 0], [-30, 0], [0, 0], [30, 0], [60, 0]];
  const mkMap = (on) => new GameMap({ meta: { bounds: [-200, -200, 200, 200] }, roads: [{ pts: pts.map((p) => p.slice()), z: pts.map(() => 1.5), cat: 'major', type: 'secondary', width: 8, lanes: 2, name: 'dijkweg' }], buildings: [], water: [], green: [], trees: [], terrain: field, terrainOn: on });
  const on = mkMap(true), off = mkMap(false);
  const side = (m, s) => m.elev.walls.filter((w) => w.kind === 'barrier' && Math.sign(w.ay) === s && w.low).length;
  ok(side(off, 1) > 0 && side(off, -1) > 0, 'flag off: barriers on both sides of a raised road, as before', `${side(off, 1)}/${side(off, -1)}`);
  ok(side(on, 1) === 0, 'over the terrain: no barrier on the side where the ground stands at the road', side(on, 1));
  ok(side(on, -1) > 0, 'and a barrier on the side where the ground drops away', side(on, -1));
  const z = on.groundHeightAt(0, 0, 8);
  ok(Math.abs(z - (slope(0) + 1.5)) < 0.2, 'the embankment reads in absolute metres', z);
  ok(!on.wallContact(0, 6.3, z), 'a car on the embankment can drive off to the high side', JSON.stringify(on.wallContact(0, 6.3, z)));
  ok(!!on.wallContact(0, -6.3, z), 'and is held on the low side', JSON.stringify(on.wallContact(0, -6.3, z)));
  ok(on.elev.walls.every((w) => Number.isFinite(w.z) && (w.g === undefined || Number.isFinite(w.g))), 'no NaN in the walls');
  // a walker on the road deck is not walled in on the high side (the walking cells stay open)
  ok(on.resolveWalls(0, 6.0, z, 0.4) === null && on.resolveWalls(0, -5.8, z, 0.4) !== null, 'a walker steps off on the high side');
}

// ------------------------------------------------------------------ audits
{
  const ter = () => 0;
  const a = { pts: [[0, 0], [10, 0], [20, 0]], z: [0, 0, 2], cat: 'normal', type: 'x', name: 'a' };
  const b = { pts: [[20, 0], [60, 0]], z: [0.3, 0.3], cat: 'normal', type: 'x', name: 'b' };
  const c = { pts: [[0, 20], [50, 20]], z: [0, 9], cat: 'normal', type: 'x', name: 'c' };
  const s = A.auditSurface([a, b, c], ter);
  ok(s.jumps.length === 0 || s.jumps[0].dz >= A.SURFACE.jump, 'jumps are listed from the jump size up');
  ok(s.joints.length === 1 && Math.abs(s.joints[0].d - 1.7) < 1e-9, 'a joint where two pieces meet 1.7 m apart', JSON.stringify(s.joints));
  ok(s.steep.some((q) => q.road === 'c' && Math.abs(q.grade - 0.18) < 0.01), 'the steepest 8 m of a car road', JSON.stringify(s.steep));
  const bridge = { pts: [[0, 40], [40, 40]], z: [0, 0], cat: 'major', type: 'x', name: 'brug', bridge: true };
  const ford = { pts: [[0, 60], [40, 60]], z: null, cat: 'normal', type: 'x', name: 'doorvaart' };
  const wetAt = (x, y) => (x > 10 && x < 30 && (y === 40 || y === 60) ? { nav: 4 } : (x > 10 && x < 30 && y > 39 && y < 61 ? { nav: 4 } : null));
  const w = A.auditWaterLevels([bridge, ford], ter, (x, y) => ((x >= 10 && x <= 30) ? { nav: 4 } : null), { shippingMin: 5 });
  ok(w.decks === 1 && w.low.length === 1 && w.dry.length === 1, 'a fixed bridge under the shipping height and a road through water without a deck', JSON.stringify(w));
  void wetAt;
}

// ------------------------------------------------------------------ the ground and the lifting
{
  // a raster of 10 x 10 cells of 10 m with a mound in the middle
  const cell = 10, w = 10, h = 10, vals = [];
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) vals.push(Math.max(0, 3 - Math.hypot(i - 4.5, j - 4.5)));
  const field = new T.TerrainField();
  field.add('t', T.encodeTerrainRaster({ x0: 0, y0: 0, cell, w, h, values: vals }));
  const Rr = field.rasters.get('t');
  const A1 = RL.reliefPatchArrays(field, Rr);
  ok(A1 && A1.indices.length % 3 === 0 && A1.indices.length > 30, 'a mound gives a patch of triangles', A1 && A1.indices.length);
  ok(A1 && [...A1.indices].every((i) => i < A1.positions.length / 3), 'the indices are in range');
  let max = 0; for (let i = 1; i < A1.positions.length; i += 3) max = Math.max(max, A1.positions[i]);
  ok(Math.abs(max - field.at(45, 45)) < 0.6 || max > 2, 'the top of the patch is the top of the mound', max);
  ok(A1 && A1.normals.every((v) => Number.isFinite(v)) && Math.abs(A1.normals[1]) > 0.5, 'normals point up');
  { // the generator gives the same patch, in more than one slice
    const it = RL.reliefPatchSteps(field, Rr); let slices = 0, r = it.next();
    while (!r.done) { slices++; r = it.next(); }
    ok(slices >= 2 && r.value && r.value.indices.length === A1.indices.length && r.value.positions.every((v, i) => v === A1.positions[i]), 'the steps give the same patch in slices', slices);
  }
  const wet = RL.reliefPatchArrays(field, Rr, { wet: () => true });
  ok(wet === null, 'no ground where the water is');
  const flatField = new T.TerrainField();
  flatField.add('t', T.encodeTerrainRaster({ x0: 0, y0: 0, cell, w, h, values: vals.map(() => 0) }));
  ok(RL.reliefPatchArrays(flatField, flatField.rasters.get('t')) === null, 'a flat raster gives no patch');
  // lifting
  const geo = { attributes: { position: { count: 2, getX: (i) => i * 10, getY: () => 1, getZ: () => 5, ys: [1, 1], setY(i, v) { this.ys[i] = v; }, needsUpdate: false } }, userData: {} };
  ok(L.liftGeometry(geo, (x, z) => x + z) && geo.attributes.position.ys[0] === 6 && geo.attributes.position.ys[1] === 16, 'a geometry is lifted by the base under each vertex');
  ok(L.liftGeometry(geo, () => 100) === false && geo.attributes.position.ys[0] === 6, 'and only once');
  const map = { terrainAt: (x, y) => x / 10 + y / 100 };
  const lift = L.buildingLift(map, { pts: [[0, 0], [20, 0], [20, 20], [0, 20], [0, 0]] });
  ok(Math.abs(lift - 0) < 1e-9, 'a building stands at the lowest ground under its footprint', lift);
}

console.log(`${n - fails}/${n} terrain profile checks passed`);
process.exit(fails ? 1 : 0);
