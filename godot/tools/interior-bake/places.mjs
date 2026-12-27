// The home of Tammo and Tessa (garage, lobby door, plates) and Beppe's house with its garden, drawn by the JavaScript
// game itself and added to halls.bin as entries without rooms: they are seen, not entered, and cut nothing away.
// Each entry: { id, cx, cy, group, boards: [{ x, y, height, width, nx, ny, text }] } in world metres.
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { registerHooks } from 'node:module';
import { pathToFileURL } from 'node:url';

export async function bakePlaces(ROOT, WORLD) {
  const at = (file) => import(pathToFileURL(path.join(ROOT, file)).href);
  const js = (name) => at(`game/js/${name}`);
  // the builders of Beppe's place are private to beppe_garden.js: add an export while loading
  registerHooks({
    load(url, ctx, next) {
      const res = next(url, ctx);
      if (!url.endsWith('/game/js/beppe_garden.js')) return res;
      return {
        ...res,
        source: `${res.source.toString()}\nexport { houseMesh, gardenMesh, benchMesh, kollumSign, placeGroup };\nexport const __site = () => site;\n`,
      };
    },
  });
  globalThis.requestAnimationFrame = (f) => setImmediate(f);
  const THREE = await import('three');
  const places = [await home(js, THREE)];
  try {
    places.push(await beppe(js, THREE, WORLD));
  } catch (e) {
    console.error(`beppe not baked: ${e.message}`);
  }
  return places;
}

async function home(js, THREE) {
  const H = await js('home.js');
  const { buildHomeExterior3D } = await js('home3d.js');
  const stub = {
    buildingsNear: () => [],
    roadsNear: () => [],
    treesNear: () => [],
    dropRoad() {},
    groundHeightAt: () => 0,
    roadGrid: {},
    buildingGrid: {},
  };
  try {
    H.prepareHomeMap(stub);
  } catch {
    /* the layout stands, the rest of the preparation needs a real map */
  }
  const layout = H.getHome();
  if (!layout) throw new Error('no home layout');
  const group = buildHomeExterior3D(layout);
  const L = layout.lobby,
    d = layout.garage.door,
    height = layout.garage.height;
  const lx = Math.cos(L.angle),
    ly = Math.sin(L.angle),
    ax = -ly,
    ay = lx;
  const board = (x, y, up, width, nx, ny, text) => ({ x, y, height: up, width, nx, ny, text });
  return {
    id: 'thuis',
    cx: L.x,
    cy: L.y,
    group,
    boards: [
      board(d.cx + d.nx * 0.22, d.cy + d.ny * 0.22, height + 0.7, 4.2, d.nx, d.ny, 'Privégarage\nTammo & Tessa'),
      board(L.x + lx * 0.3, L.y + ly * 0.3, 3.6, 2.6, lx, ly, 'Voordeur\nLift naar de 11e'),
      board(L.x + lx * 0.24 + ax * 1.7, L.y + ly * 0.24 + ay * 1.7, 1.45, 1.0, lx, ly, '11.03 Tammo & Tessa'),
    ],
  };
}

// the site as the game finds it: on the western road, from the road net and the tiles of the built world
async function beppe(js, THREE, WORLD) {
  if (!fs.existsSync(path.join(WORLD, 'index-provincie.json'))) throw new Error('the world has no province');
  const S = await js('tilestore.js'),
    TW = await js('tileworld.js'),
    PW = await js('provinceworld.js');
  const REG = await js('regions.js'),
    RG = await js('roadgraph.js'),
    BG = await js('beppe_garden.js');
  const files = new Proxy(
    {},
    {
      get: (o, f) => {
        if (typeof f !== 'string') return undefined;
        if (!o[f]) o[f] = new Uint8Array(fs.readFileSync(path.join(WORLD, f)));
        return o[f];
      },
    },
  );
  const T = await TW.loadTileWorld('world/', {
    source: new S.MemorySource(files),
    pool: false,
    extra: ['index-provincie.json'],
  });
  PW.initProvince({ index: T.index, world: T.world });
  const layer = T.index.layers.provincie.global;
  REG.setRegionData(layer, null);
  RG.setRoadNet(
    RG.decodeRoadNet(JSON.parse(zlib.gunzipSync(fs.readFileSync(path.join(WORLD, layer.roadsFile))).toString('utf8'))),
  );
  const world = { map: T.world, time: 1, addMessage() {}, player: { x: 0, y: 0 } };
  BG.initBeppeGarden(world);
  for (let i = 0; i < 600; i++) {
    world.time += 2;
    T.world.tileQueue.run(1e9);
    await new Promise((r) => setTimeout(r, 5));
    BG.beppeSpots();
    const found = BG.__site();
    if (found && !found.provisional) break;
  }
  const site = BG.__site();
  if (!site) throw new Error('no place found');
  const own = [],
    group = new THREE.Group();
  group.add(BG.placeGroup(BG.houseMesh(own), site.house));
  group.add(BG.placeGroup(BG.gardenMesh(own), site.house));
  group.add(BG.placeGroup(BG.benchMesh(null, own), site.gardenBench));
  group.add(BG.placeGroup(BG.benchMesh(null, own), site.bench));
  group.add(BG.placeGroup(BG.kollumSign(own), site.sign));
  // the name plate by the door: local +x of the house faces the road
  const c = Math.cos(site.house.a || 0),
    s = Math.sin(site.house.a || 0);
  const { BEPPE_SIGN, ROAD_SIGN } = await js('beppe_texts.js');
  const boards = [
    {
      x: site.house.x + c * 2.95 - s * 0.95,
      y: site.house.y + s * 2.95 + c * 0.95,
      height: 1.75,
      width: 0.7,
      nx: c,
      ny: s,
      text: BEPPE_SIGN,
    },
  ];
  const sc = Math.cos(site.sign.a || 0),
    ss = Math.sin(site.sign.a || 0);
  for (const side of [1, -1])
    boards.push({
      x: site.sign.x + side * sc * 0.08,
      y: site.sign.y + side * ss * 0.08,
      height: 2.32,
      width: 1.5,
      nx: side * sc,
      ny: side * ss,
      text: ROAD_SIGN,
    });
  console.log(`beppe's house at ${site.house.x.toFixed(1)}, ${site.house.y.toFixed(1)}`);
  return { id: 'beppe', cx: site.house.x, cy: site.house.y, group, boards };
}
