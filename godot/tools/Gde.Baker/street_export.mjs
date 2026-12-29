// The street furniture, street detail and street clutter of the JavaScript game, laid out once for the baker: the same
// rules (streetfurniture.js, streetdetail.js, cityprops.js, streetclutter.js), so the same counts and places.
// A record is kind, x, y (world metres), height above the ground, yaw (Godot: rotation about up) and scale.
// Kinds with colour variants carry 1 + the variant index in scale. Kinds the baker builds as geometry (guard rail,
// noise screen, speed table, gantry, a crossing seen in a street picture) come apart in `works`, with the world angle
// and length.
import fs from 'node:fs';
import zlib from 'node:zlib';

const js = (file) => import(new URL(`../../../game/js/${file}`, import.meta.url).href);
const drain = (g) => {
  let r = g.next();
  while (!r.done) r = g.next();
  return r.value;
};
const round = (v) => Math.round(v * 100) / 100;
// Real furniture and crossings seen in street pictures (game/data/mapillary_meubilair.json.gz): Mapillary class ->
// [instance kind, scale, the kind of the mapped furniture of the same thing]. Lamps and road paint with a direction stay
// with the rules: the positions are a few metres off and would double what is there.
const REAL = {
  bank: ['Bench', 1, 'bench'],
  afvalbak: ['Bin', 1, 'bin'],
  brievenbus: ['PostBox', 1, 'postbox'],
  verdeelkast: ['Cabinet', 1, null],
  fietsenrek: ['BikeRack', 1.4, 'bikerack'],
  parkeerautomaat: ['ParkMeter', 1, null],
};
// within this many metres a thing of the same kind is the same thing
const SAME = 5;

async function realItems() {
  const file = new URL('../../../game/data/mapillary_meubilair.json.gz', import.meta.url);
  if (!fs.existsSync(file)) return null;
  const { buildIndex } = await js('mapillarysigns.js');
  return buildIndex(JSON.parse(zlib.gunzipSync(fs.readFileSync(file))));
}
const TILE = 1000,
  GRID_X0 = 330,
  GRID_Y0 = 75;
// front along +Z in the older Godot meshes, along +X in the new ones
const PLUS_Z = new Set(['Bench', 'Bin', 'Shelter', 'ChargePost', 'Playground']);

// prototype geometry -> [kind, variant] (variant undefined: the kind has one look)
export function protoTable(clutter, cityprops) {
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
export function cellRecords(protos, cell, record) {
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

export async function streetLayout(map) {
  const { furnitureForTileSteps, spotFreeOnMap, LAMP_AWNING, DESTINATIONS } = await js('streetfurniture.js');
  const { detailForTileSteps } = await js('streetdetail.js');
  const cityprops = await js('cityprops.js');
  const clutter = await js('streetclutter.js');
  const { gridItems } = await js('spatialgrid.js');
  // the parking meters stand on their real places (data of the municipality), not on invented ones
  const { initParkeerdata } = await js('parkeerdata.js');
  const meters = new URL('../../../game/data/parkeren_groningen.json.gz', import.meta.url);
  if (fs.existsSync(meters)) initParkeerdata(JSON.parse(zlib.gunzipSync(fs.readFileSync(meters))), null);
  const { worldSignPlaces, worldTownSigns } = await js('worldplaces.js');

  const real = await realItems();
  const protos = protoTable(clutter, cityprops);

  const kinds = [];
  const kindIds = new Map();
  const counts = {};
  const chunks = [];
  let chunk = Buffer.alloc(1 << 20),
    used = 0;
  const works = [];
  // what this tile already holds of the kinds that street pictures also show
  const taken = new Map(Object.values(REAL).map(([kind]) => [kind, []]));
  const record = (kind, x, y, h, yaw, scale = 1) => {
    taken.get(kind)?.push([x, y]);
    let id = kindIds.get(kind);
    if (id === undefined) {
      // biome-ignore lint/suspicious/noAssignInExpressions: bewust in dit exportscript; herschrijven verandert niets aan de uitvoer
      kindIds.set(kind, (id = kinds.length));
      kinds.push(kind);
    }
    counts[kind] = (counts[kind] || 0) + 1;
    if (used + 29 > chunk.length) {
      chunks.push(chunk.subarray(0, used));
      chunk = Buffer.alloc(1 << 20);
      used = 0;
    }
    chunk.writeUInt8(id, used);
    chunk.writeDoubleLE(x, used + 1);
    chunk.writeDoubleLE(y, used + 9);
    chunk.writeFloatLE(h, used + 17);
    chunk.writeFloatLE(yaw, used + 21);
    chunk.writeFloatLE(scale, used + 25);
    used += 29;
  };
  const work = (kind, it, height = 0, text) => {
    counts[kind] = (counts[kind] || 0) + 1;
    works.push([
      kind,
      round(it.x),
      round(it.y),
      Math.round(it.a * 1000) / 1000,
      round(it.s),
      round(height),
      ...(text ? [text] : []),
    ]);
  };
  // walking direction a -> yaw of a mesh with its front (or length) along +X
  const facing = (kind, x, y, a, h = 0, scale = 1) =>
    record(kind, x, y, h, PLUS_Z.has(kind) ? Math.PI / 2 - a : -a, scale);

  const DETAIL = {
    hedge: 'GardenHedge',
    tuinhaag: 'GardenHedge',
    lattenhek: 'PicketFence',
    schutting: 'PlankFence',
    tuinpad: 'GardenPath',
    fence: 'IndustrialFence',
    bouwhek: 'SiteFence',
    klikogrijs: ['Kliko', 0],
    klikogroen: ['Kliko', 1],
    klikoblauw: ['Kliko', 2],
    fietszwart: ['BikeBasket', 0],
    fietsrood: ['Bike', 8],
    fietsblauw: ['Bike', 1],
    plantenbak: 'PlanterFlowers',
    kabelkast: ['Cabinet', 0],
    afvalzuil: 'LitterPillar',
    bord30: 'Zone30Sign',
    voorrangsbord: 'PrioritySign',
    bermpaal: 'VergePost',
    rietpol: 'Reed',
    hooibaal: 'HayBale',
    boomspiegel: 'TreeBed',
    brievenbus: 'MailBox',
    carport: 'Carport',
    pallets: 'Pallets',
    speeltoestel: 'Playground',
    huisnummer: 'HouseNumber',
    laadpaal: 'ChargePost',
    parkeerautomaat: 'ParkMeter',
    wegwijzer: 'Signpost',
    gevelplant: 'FacadePlant',
    deurbankje: 'DoorBench',
    afvalcontainer: 'Skip',
  };

  // towards the nearest road, so that a bench looks at the street
  const towardsRoad = (roads, x, y) => {
    let best = Infinity,
      angle = 0;
    for (const r of roads) {
      const pts = r.pts || [];
      for (let k = 1; k < pts.length; k++) {
        const [ax, ay] = pts[k - 1],
          dx = pts[k][0] - ax,
          dy = pts[k][1] - ay;
        const t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1)));
        const qx = ax + dx * t - x,
          qy = ay + dy * t - y;
        const d = qx * qx + qy * qy;
        if (d < best) [best, angle] = [d, Math.atan2(qy, qx)];
      }
    }
    return angle;
  };

  function addReal(x0, y0, roads, mapped) {
    const near = (list, x, y) => list.some(([ax, ay]) => Math.hypot(ax - x, ay - y) <= SAME);
    const found = real.near(x0 + TILE / 2, y0 + TILE / 2, TILE * 0.71).map((n) => n.it);
    // the order of the file, not of the distance to the tile centre, so the result does not depend on the search
    found.sort((a, b) => a.x - b.x || a.y - b.y || a.id.localeCompare(b.id));
    for (const it of found) {
      if (it.x < x0 || it.x >= x0 + TILE || it.y < y0 || it.y >= y0 + TILE) continue;
      if (it.id === 'markering-zebra') {
        work('zebra', { x: it.x, y: it.y, a: 0, s: 0 });
        continue;
      }
      const to = REAL[it.id];
      if (!to) continue;
      const [kind, scale, own] = to;
      if (near(taken.get(kind), it.x, it.y) || !spotFreeOnMap(map, it.x, it.y)) continue;
      if (own && mapped.some((m) => m.k === own && near(m.pts || [[m.x, m.y]], it.x, it.y))) continue;
      facing(kind, it.x, it.y, towardsRoad(roads, it.x, it.y), 0, scale);
    }
  }

  function tile(i, j) {
    const x0 = GRID_X0 + i * TILE,
      y0 = GRID_Y0 + j * TILE,
      wx = x0 + TILE / 2,
      wy = y0 + TILE / 2;
    const inTile = (x, y) => x >= x0 && x < x0 + TILE && y >= y0 && y < y0 + TILE;
    for (const list of taken.values()) list.length = 0;
    const roads = map.roadsNear(wx, wy, TILE * 0.71 + 220);
    const wr = TILE * 0.71 + 60;
    const water = map.waterNear(wx, wy, wr).concat(map.flatWaterNear ? map.flatWaterNear(wx, wy, wr) : []);
    const rails = map.railNear ? map.railNear(wx, wy, wr) : gridItems(map.railGrid);
    const buildings = map.buildingsNear ? map.buildingsNear(wx, wy, wr) : [];
    const trees = map.treesNear ? map.treesNear(wx, wy, wr) : [];
    const mapped = (
      map.furnitureGrid ? map.furnitureGrid.query(x0 - 50, y0 - 50, x0 + TILE + 50, y0 + TILE + 50) : []
    ).filter((m) =>
      (m.pts || [[m.x, m.y]]).some(
        (q) => q[0] >= x0 - 50 && q[0] < x0 + TILE + 50 && q[1] >= y0 - 50 && q[1] < y0 + TILE + 50,
      ),
    );
    const res = drain(
      furnitureForTileSteps({
        x0,
        y0,
        size: TILE,
        roads,
        mapped,
        water,
        rails,
        buildings,
        places: worldSignPlaces() || DESTINATIONS,
        opts: { lamps: false, bollards: false, livingBumps: false, towns: worldTownSigns() || [] },
      }),
    );
    // the mapped hedges, fences, benches and posts are in the tile tables already: only what the rules add, and what the
    // baker does not read from the tables (noise screens, speed tables)
    for (const it of res.items) {
      if (it.k === 'guardrail' && it.src === 'rule') work('guardrail', it, it.z || 0);
      else if (it.k === 'noise') work('noise', it, it.h || 4);
      else if (it.k === 'speedbump') work('speedbump', it);
      else if (it.k === 'gantry') work('gantry', it, it.h, it.text);
      else if (it.k === 'hectometer' && spotFreeOnMap(map, it.x, it.y))
        work('hectometer', { ...it, s: 0 }, 0, [it.text]);
    }
    const det = drain(detailForTileSteps({ x0, y0, size: TILE, roads, buildings, water, rails, trees }));
    const lin = res.items.filter((it) => it.k === 'hedge' || it.k === 'fence');
    const real = mapped.filter((m) => m.gem && (m.k === 'speeltoestel' || m.k === 'laadpaal') && m.pts);
    for (const it of det) {
      if (
        (it.k === 'tuinhaag' || it.k === 'fence' || it.k === 'lattenhek' || it.k === 'bouwhek') &&
        lin.some((o) => Math.abs(o.x - it.x) < 3 && Math.abs(o.y - it.y) < 3)
      )
        continue;
      if (real.some((m) => m.k === it.k && Math.abs(m.pts[0][0] - it.x) < 2 && Math.abs(m.pts[0][1] - it.y) < 2))
        continue;
      const to = DETAIL[it.k];
      if (!to) continue;
      const [kind, variant] = Array.isArray(to) ? to : [to];
      let scale = variant === undefined ? 1 : 1 + variant;
      if (kind === 'GardenHedge') scale = (it.s || 1) * (it.k === 'tuinhaag' ? 2 : 1);
      else if (kind === 'PicketFence' || kind === 'SiteFence' || kind === 'IndustrialFence') scale = it.s || 1;
      facing(kind, it.x, it.y, it.a || 0, 0, scale);
    }

    // street clutter, in cells of 60 m: the cells whose centre lies in this tile
    const size = cityprops.CLUTTER_CELL;
    for (let cx = Math.floor(x0 / size); cx * size < x0 + TILE; cx++) {
      for (let cy = Math.floor(y0 / size); cy * size < y0 + TILE; cy++) {
        if (!inTile((cx + 0.5) * size, (cy + 0.5) * size)) continue;
        const cell = cityprops.cellLayout(map, cx, cy);
        if (!cell) continue;
        cellRecords(protos, cell, record);
      }
    }
    if (real) addReal(x0, y0, roads, mapped);
  }

  function finish() {
    chunks.push(chunk.subarray(0, used));
    return { kinds, counts, works, data: Buffer.concat(chunks) };
  }
  return { tile, finish };
}
