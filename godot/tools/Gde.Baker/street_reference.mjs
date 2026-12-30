// Feeds game/js/streetdetail.js and streetfurniture.js the rows of real tiles of a built world and writes per tile the input
// and the items, for the comparison with StreetDetail.cs and StreetFurniture.cs (Gde.Baker compare-street-rules). The input is taken straight from the tiles, so
// both sides see exactly the same rows. Goes when game/js goes.
//   node street_reference.mjs <built world directory> <output.jsonl> [every=12]
// Takes the built-up tiles of the city and every <every>th tile of the province.
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import '../../../scripts/node3d.mjs';

const [world, output, every = '12'] = process.argv.slice(2);
if (!world || !output) throw new Error('usage: node street_reference.mjs <built world> <output.jsonl> [every]');
const js = (file) => import(new URL(`../../../game/js/${file}`, import.meta.url).href);
const { decodeBlob, SECTION, tileOrigin } = await js('gdt.js');
const { detailForTile } = await js('streetdetail.js');
const cityprops = await js('cityprops.js');
const clutter = await js('streetclutter.js');
const { GameMap } = await js('mapdata.js');
// front along +Z in the older Godot meshes, along +X in the new ones
const PLUS_Z = new Set(['Bench', 'Bin', 'Shelter', 'ChargePost', 'Playground']);

// prototype geometry -> [kind, variant] (variant undefined: the kind has one look)
function protoTable(clutter, cityprops) {
  clutter.initClutter();
  const P = clutter.clutterProtos();
  const C = cityprops.cityPropProtos();
  const protos = new Map();
  const one = (geo, kind, variant) => protos.set(geo, [kind, variant]);
  // the colour lists of Props.Tints, in the same order
  P.bikes.slice(0, 10).forEach((g, i) => {
    one(g, 'Bike', [0, 0, 0, 1, 2, 3, 4, 5, 6, 7][i]);
  });
  one(P.bikes[10], 'BikeCrate', 0);
  one(P.bikes[11], 'BikeCrate', 1);
  one(P.bikes[12], 'BikeBags', 2);
  one(P.bikes[13], 'BikeBasket', 6);
  one(P.bikes[14], 'BikeCrate', 0);
  one(P.bikes[15], 'BikeBags', 3);
  P.scooters.forEach((g, i) => {
    one(g, 'Scooter', i);
  });
  P.klikos.forEach((g, i) => {
    one(g, 'Kliko', [1, 2, 0, 1][i]);
  });
  P.containers.forEach((g, i) => {
    one(g, 'WasteColumn', i);
  });
  P.bollards.forEach((g, i) => {
    one(g, 'StreetBollard', i);
  });
  one(P.planters[0], 'Planter');
  one(P.planters[1], 'PlanterFlowers');
  one(P.planterTree, 'PlanterTree');
  one(P.zuil, 'AdColumn');
  one(P.abri, 'Shelter');
  P.elecBoxes.forEach((g, i) => {
    one(g, 'Cabinet', i);
  });
  one(P.fietsstraat, 'FietsstraatSign');
  one(P.parkeren, 'ParkingSign');
  one(P.busSign, 'BusSign');
  P.stoepborden.forEach((g, i) => {
    one(g, 'SandwichBoard', i);
  });
  one(P.kiosk, 'Kiosk');
  one(P.nietje, 'BikeHoop');
  one(P.railing, 'Railing');
  P.butts.forEach((g) => {
    one(g, 'Butts');
  });
  P.cans.forEach((g, i) => {
    one(g, 'Can', Math.floor(i / 2));
  });
  one(P.cup, 'Cup');
  P.flyers.forEach((g, i) => {
    one(g, 'Flyer', i);
  });
  one(P.binBag, 'BinBag');
  P.wheels.forEach((g, i) => {
    one(g, 'BikeWheel', i);
  });
  one(P.saddle, 'Saddle');
  P.stickers.forEach((g, i) => {
    one(g, 'Sticker', i);
  });
  one(C.bench, 'Bench');
  one(C.bin, 'Bin');
  C.bikes.forEach((g, i) => {
    one(g, 'Bike', [0, 0, 1, 2, 3, 4][i]);
  });
  C.rails.forEach((g, i) => {
    one(g, 'BikeRack', ((i + 3) * 0.7) / 2);
  });
  one(C.table, 'CafeTable');
  C.chairs.forEach((g, i) => {
    one(g, 'CafeChair', i);
  });
  C.parasols.forEach((g, i) => {
    one(g, 'Parasol', i);
  });
  C.stalls.forEach((g, i) => {
    one(g, 'MarketStall', i);
  });
  one(C.sunkenBike, 'BikeDown', 8);
  return protos;
}

// The records of one clutter cell (cityprops.js cellLayout).
function cellRecords(protos, cell, record) {
  for (const it of cell.items.concat(cell.market)) {
    let to = protos.get(it.geo);
    const e = it.m.elements;
    if (!to) continue;
    let [kind, variant] = to;
    // e[5] is the up axis of the prop: a bike lying flat has it near zero
    if (Math.abs(e[5]) < 0.5 && /^Bike/.test(kind)) kind = 'BikeDown';
    const yaw = Math.atan2(-e[2], e[0]);
    const face = it.prop ? it.prop.face : -yaw;
    if (kind === 'BikeRack') record(kind, e[12], e[14], e[13], -it.prop.axis, variant);
    else if (PLUS_Z.has(kind))
      record(kind, e[12], e[14], e[13], kind === 'Shelter' ? yaw + Math.PI / 2 : Math.PI / 2 - face);
    else record(kind, e[12], e[14], e[13], yaw, variant === undefined ? 1 : 1 + variant);
  }
}

const protos = protoTable(clutter, cityprops);
const { furnitureForTile } = await js('streetfurniture.js');
const { setWorldPlaces, worldSignPlaces } = await js('worldplaces.js');
const province = JSON.parse(fs.readFileSync(path.join(world, 'index-provincie.json'), 'utf8'));
setWorldPlaces(province.global.places);
const places = worldSignPlaces();
// what streetfurniture_export takes of the furniture rules; the rest is in the tile tables already
const TAKEN = new Set(['guardrail', 'noise', 'speedbump', 'gantry', 'hectometer', 'hedge', 'fence']);
const { initParkeerdata, automatenIn, PARK } = await js('parkeerdata.js');
const meters = new URL('../../../game/data/parkeren_groningen.json.gz', import.meta.url);
if (fs.existsSync(meters)) initParkeerdata(JSON.parse(zlib.gunzipSync(fs.readFileSync(meters))), null);

const entries = new Map(),
  city = new Set();
const files = new Map();
const file = (name) => files.get(name) ?? files.set(name, fs.readFileSync(path.join(world, name))).get(name);
for (const name of ['index.json', 'index-provincie.json']) {
  const index = JSON.parse(fs.readFileSync(path.join(world, name), 'utf8'));
  for (const [key, t] of Object.entries(index.tiles)) {
    if (name !== 'index.json' && t.in != null) continue;
    const at = `${t.i},${t.j}`;
    if (name === 'index.json' && index.cityTiles.map(String).includes(key)) city.add(at);
    if (!entries.has(at))
      entries.set(at, { key, i: t.i, j: t.j, pack: index.packs[t.pack].file, off: t.off, len: t.len });
  }
}

// what a map answers to the clutter rules, over the rows of the input: everything whose box touches the question, in the
// order of the rows
const boundsOf = (pts) => {
  const b = [Infinity, Infinity, -Infinity, -Infinity];
  for (const [x, y] of pts) {
    b[0] = Math.min(b[0], x);
    b[1] = Math.min(b[1], y);
    b[2] = Math.max(b[2], x);
    b[3] = Math.max(b[3], y);
  }
  return b;
};
const touching = (rows) => (x, y, r) =>
  rows.filter((o) => o.bounds[2] >= x - r && o.bounds[0] <= x + r && o.bounds[3] >= y - r && o.bounds[1] <= y + r);
function inputMap(input, horeca, neighbourhoods) {
  const boxed = (rows) => rows.map((o) => ({ ...o, bounds: boundsOf(o.pts) }));
  const trees = input.allTrees;
  return {
    meta: { horeca, neighbourhoodPoints: neighbourhoods },
    roadsNear: touching(boxed(input.roads)),
    waterNear: touching(boxed(input.water)),
    buildingsNear: touching(boxed(input.buildings)),
    treesNear: (x, y, r) => trees.filter((t) => t[0] >= x - r && t[0] <= x + r && t[1] >= y - r && t[1] <= y + r),
    onCarriageway: GameMap.prototype.onCarriageway,
    isOnBridge: GameMap.prototype.isOnBridge,
    nearestRoadPoint: GameMap.prototype.nearestRoadPoint,
  };
}

// The city has no places of its meta here: invented ones, so that terraces, doors and neighbourhood profiles all run.
const QUARTERS = ['Binnenstad', 'Paddepoel', 'Oosterpoort', 'Oranjebuurt', 'Hoendiep', 'Vinkhuizen'];
function inventPlaces(input, n) {
  const horeca = input.buildings
    .filter((_, i) => i % 23 === 0)
    .map((b) => ({ x: b.pts[0][0] + 1.5, y: b.pts[0][1] + 1.5 }));
  const neighbourhoods = input.buildings
    .filter((_, i) => i % 911 === 0)
    .map((b, i) => ({ name: QUARTERS[(n + i) % QUARTERS.length], x: b.pts[0][0], y: b.pts[0][1] }));
  return { horeca, neighbourhoods };
}

function clutterOf(map, x0, y0) {
  const out = [];
  const record = (kind, x, y, h, yaw, scale = 1) =>
    out.push([kind, x, y, Math.fround(h), Math.fround(yaw), Math.fround(scale)]);
  const size = cityprops.CLUTTER_CELL;
  for (let cx = Math.floor(x0 / size); cx * size < x0 + 1000; cx++) {
    for (let cy = Math.floor(y0 / size); cy * size < y0 + 1000; cy++) {
      const x = (cx + 0.5) * size,
        y = (cy + 0.5) * size;
      if (x < x0 || x >= x0 + 1000 || y < y0 || y >= y0 + 1000) continue;
      cellRecords(protos, cityprops.cellLayout(map, cx, cy), record);
    }
  }
  return out;
}

const NAMES = new Map([
  [SECTION.ROADS, 'roads'],
  [SECTION.BUILDINGS, 'buildings'],
  [SECTION.WATER, 'water'],
  [SECTION.RAILS, 'rails'],
  [SECTION.TREES, 'trees'],
  [SECTION.FURNITURE, 'mapped'],
  [SECTION.HEIGHTS, 'heights'],
]);
const cache = new Map();
function tile(at) {
  let found = cache.get(at);
  if (found) return found;
  const e = entries.get(at);
  found = {};
  if (e) {
    const blob = decodeBlob(zlib.inflateRawSync(file(e.pack).subarray(e.off, e.off + e.len)), null, [SECTION.NAV]);
    for (const s of blob.sections) if (NAMES.has(s.type)) found[NAMES.get(s.type)] = s.rows;
  }
  if (cache.size > 60) cache.clear();
  cache.set(at, found);
  return found;
}

const all = [...entries.keys()].sort();
const chosen = all.filter((at, n) => city.has(at) || n % Number(every) === 0);
const out = fs.openSync(output, 'w');
for (const at of chosen) {
  const e = entries.get(at);
  const [x0, y0] = tileOrigin(e.i, e.j);
  // what lies within 120 m of the tile
  const near = (pts) => {
    let ax = Infinity,
      ay = Infinity,
      bx = -Infinity,
      by = -Infinity;
    for (const [x, y] of pts) {
      ax = Math.min(ax, x);
      ay = Math.min(ay, y);
      bx = Math.max(bx, x);
      by = Math.max(by, y);
    }
    return bx >= x0 - 120 && ax <= x0 + 1120 && by >= y0 - 120 && ay <= y0 + 1120;
  };
  const input = { roads: [], buildings: [], water: [], rails: [], trees: [], mapped: [], allTrees: [] };
  // the height profiles of the roads, by id (tileworld.js attaches them)
  const heights = new Map();
  for (let i = e.i - 1; i <= e.i + 1; i++)
    for (let j = e.j - 1; j <= e.j + 1; j++)
      for (const h of tile(`${i},${j}`).heights ?? []) if (!heights.has(h.gid)) heights.set(h.gid, h.z);
  for (let i = e.i - 1; i <= e.i + 1; i++) {
    for (let j = e.j - 1; j <= e.j + 1; j++) {
      const t = tile(`${i},${j}`);
      for (const r of t.roads ?? [])
        if (r.pts && near(r.pts))
          input.roads.push({
            pts: r.pts,
            z: heights.get(r.gid),
            cat: r.cat,
            type: r.type,
            width: r.width,
            ref: r.ref,
            oneway: r.oneway,
            bridge: r.bridge,
            tunnel: r.tunnel,
            movable: r.movable,
            bus: !!(r.busOnly || r.busLane),
            busOnly: r.busOnly,
            busLane: r.busLane,
          });
      for (const m of t.mapped ?? [])
        if (m.pts?.length && near(m.pts)) input.mapped.push({ k: m.k, pts: m.pts, h: m.h });
      for (const b of t.buildings ?? [])
        if (b.pts && near(b.pts)) input.buildings.push({ pts: b.pts, h: b.h, kind: b.kind, type: b.type });
      for (const w of t.water ?? []) if (w.pts && near(w.pts)) input.water.push({ pts: w.pts, kind: w.kind });
      for (const r of t.rails ?? []) if (r.pts && near(r.pts)) input.rails.push({ pts: r.pts });
      for (const r of t.trees ?? []) if (r.p && i === e.i && j === e.j) input.trees.push(...r.p);
      for (const r of t.trees ?? []) if (r.p && near(r.p)) input.allTrees.push(...r.p);
    }
  }
  // the functions get what the other side reads back from the JSON
  const text = JSON.stringify(input);
  const items = detailForTile({ x0, y0, size: 1000, ...JSON.parse(text) });
  const furniture = furnitureForTile({
    x0,
    y0,
    size: 1000,
    ...JSON.parse(text),
    places,
    opts: { lamps: false, bollards: false, livingBumps: false },
  }).items.filter((it) => TAKEN.has(it.k));
  const meta = inventPlaces(input, chosen.indexOf(at));
  const rest = JSON.stringify({
    horeca: meta.horeca,
    neighbourhoods: meta.neighbourhoods,
    clutter: clutterOf(inputMap(JSON.parse(text), meta.horeca, meta.neighbourhoods), x0, y0),
    key: e.key,
    x0,
    y0,
    meters: automatenIn(x0, y0, x0 + 1000, y0 + 1000).map((m) => [m.x, m.y]),
    realMeters: PARK.automaten.length > 0,
    items: items.map(({ k, x, y, a, s, h }) => ({ k, x, y, a, s, h })),
    places,
    furniture: furniture.map(({ k, x, y, a, s, h, z, text, src }) => ({ k, x, y, a, s, h, z, text, src })),
  });
  fs.writeSync(out, `${rest.slice(0, -1)},${text.slice(1)}\n`);
}
fs.closeSync(out);
console.log(`street reference: ${chosen.length} tiles`);
