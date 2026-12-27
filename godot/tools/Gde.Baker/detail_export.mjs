// The rest of the JavaScript game's world, built by its own modules headless and written as triangles for the baker
// (format: Details.cs): platforms, rail decks, road barriers, horeca fronts, parking lots, garages,
// landside spots (chimneys, masts, monuments, parks), quay furniture and houseboats, the city atmosphere layer (light
// strings, ships, statue, bike parking, footbridge, bandstand), sluice gates, the shipyard, airfields, ticket machines,
// signals, padel courts, disc golf, skatepark, the Paddepoel roof, football fields, water spots and the sea; farm yards (boerderijwereld.js), the
// carbide field with its Groningen barns (carbidset.js, erfgebouwen3d.js, carbidprops3d.js, countrymodels.js), the weigh bridge of the beet hall
// (bietenhal.js), the cobbled squares (monumentdecor3d.js), billboards, plaque and Peerd (flavour3d.js) and the snack
// machines (snackautomaat.js). Everything here belongs to the world: the same for every player, also in multiplayer.
//   node detail_export.mjs <built world directory> <output file> [--city] [--only=name,name] [--rotors=file.json] [--flats=file.json]
// Needs the vendored three.js (desktop/vendor-cache, or GDE_VENDOR_CACHE).
import fs from 'node:fs';
import path from 'node:path';
import { registerHooks } from 'node:module';
import '../../../scripts/node3d.mjs';

const [world, output] = process.argv.slice(2).filter((a) => !a.startsWith('--'));
const cityOnly = process.argv.includes('--city');
const only = process.argv
  .find((a) => a.startsWith('--only='))
  ?.slice(7)
  .split(',');
const rotorFile = process.argv.find((a) => a.startsWith('--rotors='))?.slice(9);
const flatFile = process.argv.find((a) => a.startsWith('--flats='))?.slice(8);
if (!world || !output) throw new Error('usage: node detail_export.mjs <built world directory> <output file> [--city]');
process.env.GAME_WORLD = path.resolve(world);
delete process.env.GDE_GAME_DIR;
delete process.env.GDE_PREBUILT_WORLD;

// several builders are private to their module: add an export while loading
const OPENED = {
  'garages.js': 'export { placeSite };',
  'padel.js': 'export { placeSite, buildCourt };',
  'railway3d.js': 'export { buildCrossingView };',
  'stationtravel.js': 'export const __machineSpots = () => machineSpots;',
  'discgolf.js': 'export { buildCourse };',
  'skatepark.js': 'export { buildPark };',
  'planeflight.js':
    'export const __fields = (map, rows) => { ensureStrip({ map }); plekken = rows; return veldenVan(); };',
  'quaywalls.js': '',
  'streetsigns.js': 'export { buildSignIndex };',
  'farprops.js':
    'export const __far = (x, y) => ({ lists: gather(x, y), geometries: Object.fromEntries(Object.entries(TYPES).map(([k, t]) => [k, t.geo])) });',
  'boerderijwereld.js': 'export { bouwErf, vindErfPlek };',
  'carbid.js': 'export { FIELD };',
  'flavour3d.js': `export const __static = (m) => { map = m; root = new THREE.Group(); boards.length = 0; buildBoards(); buildPlaque(); buildPeerd();
    return { root, peerd, plaque, boards: boards.map((b) => ({ ...b, text: BILLBOARD_SLOGANS[(b.i * 3) % BILLBOARD_SLOGANS.length], theme: BOARD_THEMES[b.i % BOARD_THEMES.length], anchor: BOARD_ANCHORS[b.i] })) }; };`,
  'snackautomaat.js': 'export { buildMeshes };',
  'shops.js': '',
  // some builders hang their result in the page's scene
  'scene3d.js': 'export const __stubScene = () => { scene = new THREE.Scene(); return scene; };',
};
registerHooks({
  load(url, ctx, next) {
    const res = next(url, ctx);
    const file = url.includes('/game/js/') ? url.slice(url.lastIndexOf('/') + 1) : '';
    if (!(file in OPENED)) return res;
    let source = res.source.toString();
    if (file === 'shops.js') {
      // the shops without their menus: there is no page
      if (!source.includes('initShopUi(world);')) throw new Error('shops.js: initShops changed');
      source = source.replace('initShopUi(world);', '');
    }
    if (file === 'farprops.js') {
      // the whole province at once instead of what is near the camera
      for (const [a, b] of [
        ['const r2 = R_TALL * R_TALL;', 'const r2 = Infinity;'],
        ['if (list.n >= TYPES[type].cap) return;', ''],
        ['if (list.n >= TYPES.wire.cap) return;', ''],
      ]) {
        if (!source.includes(a)) throw new Error('farprops.js: gather changed');
        source = source.replace(a, b);
      }
    }
    if (file === 'quaywalls.js') {
      // reeds become plants of the baker instead of triangles in the quay mesh
      const head = 'function reedTuft(acc, x, y, z, rnd) {';
      if (!source.includes(head)) throw new Error('quaywalls.js: reedTuft changed');
      source = source.replace(
        head,
        `function reedTuft(acc, x, y, z, rnd) {
        if (globalThis.__reeds) { globalThis.__reeds.push([x, y, z]); acc = new Acc(); }
        reedTuftShape(acc, x, y, z, rnd);
      }
      function reedTuftShape(acc, x, y, z, rnd) {`,
      );
    }
    return { ...res, source: `${source}\n${OPENED[file]}\n` };
  },
});

// the modules fetch their data files next to the page
const game = new URL('../../../game/', import.meta.url);
globalThis.location = { href: new URL('index.html', game).href, search: '', hostname: 'localhost', protocol: 'file:' };
globalThis.fetch = async (url) => {
  const file = new URL(url, game);
  const ok = file.protocol === 'file:' && fs.existsSync(file);
  return { ok, status: ok ? 200 : 404, json: async () => JSON.parse(fs.readFileSync(file, 'utf8')) };
};

// the station and horeca modules hang hidden elements on the page
document.body = document.head;
const js = (file) => import(new URL(`js/${file}`, game).href);
const json = (file) => JSON.parse(fs.readFileSync(new URL(file, game), 'utf8'));
const { loadGameWorld } = await import('../../../scripts/worldload.mjs');
const T = await loadGameWorld();
if (!T) throw new Error(`no province world in ${world}`);
const map = T.world.map || T.world;
// as main.js sets the province up: the coast (for the sea) and the trains, stations and level crossings of the layer
const layers = T.index.layers || {};
const layer = (layers.provincie?.global ? layers.provincie : null) || layers.corridor;
const { tileIndexOf, tileKey } = await js('gdt.js');
(await js('regions.js')).setRegionData(layer?.global, (x, y) => !!T.index.tiles[tileKey(...tileIndexOf(x, y))]);
(await js('corridorrail.js')).applyCityRoutes(map, T.land);
// where the countryside begins (scene3d.js); without it everything counts as city
(await js('countryfield.js')).setCountryBounds(map.meta.bounds);

const THREE = await import('https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js');
const { initFacilities, initShopPlaces, facilitiesOf, countryFacilities } = await js('facilities.js');

// everything is built on flat ground; the baker puts it on the terrain
const flat = Object.create(map);
flat.groundHeightAt = () => 0;
flat.spawnZ = () => 0;

// ------------------------------------------------------------------ output

const NEAR = 0,
  DETAIL = 1; // drawn up to 450 and 300 m
const GROUND = 0,
  ABSOLUTE = 1,
  FOLLOW = 2; // on the terrain below it, at its own height, every corner on the terrain
const BUCKET = 100;
const counts = {};
let current = '';
const count = (n = 1) => {
  counts[current] = (counts[current] || 0) + n;
};
const buckets = new Map();
const records = [];

const srgb = (c) =>
  Math.max(0, Math.min(255, Math.round((c <= 0.0031308 ? c * 12.92 : 1.055 * c ** (1 / 2.4) - 0.055) * 255)));
const packed = (r, g, b) => (srgb(r) | (srgb(g) << 8) | (srgb(b) << 16)) >>> 0;
const fromHex = (hex) => (((hex >> 16) & 255) | (hex & 0xff00) | ((hex & 255) << 16)) >>> 0;

function triangle(layer, mode, p, colour) {
  if (!p.every(Number.isFinite)) return;
  const x = (p[0] + p[3] + p[6]) / 3,
    y = (p[2] + p[5] + p[8]) / 3;
  const key = `${layer},${mode},${Math.floor(x / BUCKET)},${Math.floor(y / BUCKET)}`;
  let b = buckets.get(key);
  if (!b) {
    b = {
      layer,
      mode,
      x: (Math.floor(x / BUCKET) + 0.5) * BUCKET,
      y: (Math.floor(y / BUCKET) + 0.5) * BUCKET,
      p: [],
      c: [],
    };
    buckets.set(key, b);
  }
  for (let k = 0; k < 9; k += 3) b.p.push(p[k] - b.x, p[k + 1], p[k + 2] - b.y);
  b.c.push(colour);
  count();
}

const bytes = (size, fill) => {
  const b = Buffer.alloc(size);
  fill(b);
  return b;
};
const text = (s) => {
  const t = Buffer.from(s, 'utf8');
  const len = [];
  for (let n = t.length; ; n >>>= 7) {
    len.push(n > 127 ? (n & 127) | 128 : n);
    if (n <= 127) break;
  }
  return Buffer.concat([Buffer.from(len), t]);
};

// a line of text facing the direction (nx, ny) on the map
function sign(x, y, height, nx, ny, size, width, colour, words) {
  records.push(
    Buffer.concat([
      bytes(41, (b) => {
        b.writeUInt8(3, 0);
        b.writeDoubleLE(x, 1);
        b.writeDoubleLE(y, 9);
        [height, nx, ny, size, width].forEach((v, i) => {
          b.writeFloatLE(v, 17 + 4 * i);
        });
        b.writeUInt32LE(fromHex(colour), 37);
      }),
      text(words),
    ]),
  );
}

function instance(kind, x, y, height, yaw, scale = 1, mode = GROUND) {
  records.push(
    Buffer.concat([
      bytes(30, (b) => {
        b.writeUInt8(2, 0);
        b.writeDoubleLE(x, 1);
        b.writeDoubleLE(y, 9);
        b.writeFloatLE(height, 17);
        b.writeFloatLE(yaw, 21);
        b.writeFloatLE(scale, 25);
        b.writeUInt8(mode, 29);
      }),
      text(kind),
    ]),
  );
}

function sea(level, pts) {
  records.push(
    bytes(9 + 16 * pts.length, (b) => {
      b.writeUInt8(4, 0);
      b.writeFloatLE(level, 1);
      b.writeUInt32LE(pts.length, 5);
      pts.forEach((p, k) => {
        b.writeDoubleLE(p[0], 9 + 16 * k);
        b.writeDoubleLE(p[1], 17 + 16 * k);
      });
    }),
  );
}

// ------------------------------------------------------------------ three.js objects to triangles

const va = new THREE.Vector3(),
  vb = new THREE.Vector3(),
  vc = new THREE.Vector3();
const im = new THREE.Matrix4(),
  mm = new THREE.Matrix4(),
  ic = new THREE.Color();

/** Every visible triangle of the object. opts: layer, mode, colour(mesh, material) for textured materials (null leaves it out). */
function capture(root, opts = {}) {
  if (!root) return;
  const { layer = NEAR, mode = GROUND, colour } = opts;
  root.updateMatrixWorld(true);
  const walk = (o) => {
    if (!o.visible) return;
    if (o.isMesh && !o.isSkinnedMesh) mesh(o);
    for (const child of o.children) walk(child);
  };
  const mesh = (o) => {
    const g = o.geometry,
      pos = g?.attributes.position;
    if (!pos) return;
    const col = g.attributes.color,
      index = g.index;
    const total = index ? index.count : pos.count;
    const materials = Array.isArray(o.material) ? o.material : [o.material];
    const groups =
      Array.isArray(o.material) && g.groups.length ? g.groups : [{ start: 0, count: total, materialIndex: 0 }];
    const copies = o.isInstancedMesh ? o.count : 1;
    for (let n = 0; n < copies; n++) {
      if (o.isInstancedMesh) {
        o.getMatrixAt(n, im);
        mm.multiplyMatrices(o.matrixWorld, im);
      } else mm.copy(o.matrixWorld);
      if (o.isInstancedMesh && o.instanceColor) o.getColorAt(n, ic);
      else ic.setRGB(1, 1, 1);
      const mirrored = mm.determinant() < 0;
      for (const group of groups) {
        const m = materials[group.materialIndex] || materials[0];
        // glows and glass would show as solid slabs
        if (!m || m.visible === false || m.blending === THREE.AdditiveBlending || (m.transparent && m.opacity < 0.6))
          continue;
        let base = m.color || new THREE.Color(1, 1, 1);
        if (m.map) {
          const hex = colour?.(o, m);
          if (hex == null) continue;
          base = new THREE.Color(hex);
        }
        const end = Math.min(total, group.start + group.count);
        for (let i = group.start; i + 2 < end; i += 3) {
          const ids = index ? [index.getX(i), index.getX(i + 1), index.getX(i + 2)] : [i, i + 1, i + 2];
          if (mirrored) ids.reverse();
          va.fromBufferAttribute(pos, ids[0]).applyMatrix4(mm);
          vb.fromBufferAttribute(pos, ids[1]).applyMatrix4(mm);
          vc.fromBufferAttribute(pos, ids[2]).applyMatrix4(mm);
          let r = base.r * ic.r,
            gr = base.g * ic.g,
            bl = base.b * ic.b;
          if (col && m.vertexColors) {
            r *= col.getX(ids[0]);
            gr *= col.getY(ids[0]);
            bl *= col.getZ(ids[0]);
          }
          const c = packed(r, gr, bl);
          triangle(layer, mode, [va.x, va.y, va.z, vb.x, vb.y, vb.z, vc.x, vc.y, vc.z], c);
          if (m.side !== THREE.DoubleSide) continue;
          const ux = vb.x - va.x,
            uy = vb.y - va.y,
            uz = vb.z - va.z,
            wx = vc.x - va.x,
            wy = vc.y - va.y,
            wz = vc.z - va.z;
          const nx = uy * wz - uz * wy,
            ny = uz * wx - ux * wz,
            nz = ux * wy - uy * wx;
          // floors are seen from above only, walls and cloth from both sides
          if (Math.abs(ny) < 0.7 * Math.hypot(nx, ny, nz))
            triangle(layer, mode, [va.x, va.y, va.z, vc.x, vc.y, vc.z, vb.x, vb.y, vb.z], c);
        }
      }
    }
  };
  walk(root);
}

/** A flat piece of a pitch, cut small so that every corner can lie on the terrain, a little above it, and wound to look up. */
function drape([a, b, c], colour) {
  const [p, q, r] = [
    [a, b, c],
    [b, c, a],
    [c, a, b],
  ].sort(
    (e, f) => Math.hypot(f[1][0] - f[0][0], f[1][2] - f[0][2]) - Math.hypot(e[1][0] - e[0][0], e[1][2] - e[0][2]),
  )[0];
  if (Math.hypot(q[0] - p[0], q[2] - p[2]) > 8) {
    const m = p.map((v, k) => (v + q[k]) / 2);
    drape([p, m, r], colour);
    drape([m, q, r], colour);
    return;
  }
  const up = (b[2] - a[2]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[2] - a[2]) > 0;
  // the lines stay above the mown stripes
  triangle(
    NEAR,
    FOLLOW,
    (up ? [a, b, c] : [a, c, b]).flatMap(([x, y, z]) => [x, y > 0.06 ? y + 0.05 : y + 0.02, z]),
    colour,
  );
}

/** A flat four-cornered face, seen from the side the corners turn counter-clockwise to. */
function quad(layer, mode, a, b, c, d, hex) {
  triangle(layer, mode, [...a, ...b, ...c], fromHex(hex));
  triangle(layer, mode, [...a, ...c, ...d], fromHex(hex));
}

const part = async (name, run) => {
  if (only && !only.includes(name)) return;
  current = name;
  try {
    await run();
  } catch (e) {
    console.error(`detail export: ${name} failed: ${e.stack || e.message}`);
    process.exitCode = 1;
  }
};

// ------------------------------------------------------------------ setup

initFacilities(map, json('facilities.json'));
initShopPlaces(map, json('shopplaces.json'));
const cityTiles = new Set(JSON.parse(fs.readFileSync(path.join(world, 'index.json'), 'utf8')).cityTiles);
const wanted = (x, y) => !cityOnly || cityTiles.has(tileKey(...tileIndexOf(x, y)));

const rail = await js('railway.js');
try {
  rail.initRailway({ map: flat });
} catch (e) {
  console.error(`detail export: no trains (${e.message})`);
}

const scene3d = (await js('scene3d.js')).__stubScene();

// ------------------------------------------------------------------ whole-map layers

// level crossings are not baked: their lamps and booms move, so the game draws them (CrossingMeshes)

await part('raildecks', async () => {
  const { buildRailDecks } = await js('roadstructures3d.js');
  capture(buildRailDecks(map), { mode: ABSOLUTE });
  counts.cuts = map.elev?.cuts?.length || 0;
});

await part('barriers', async () => {
  const { buildBarrier } = await js('roadclosures3d.js');
  const { closureBars } = await js('roadclosures.js');
  for (const b of closureBars()) {
    if (!wanted(b.x, b.y)) continue;
    const m = buildBarrier(b.w);
    m.position.set(b.x, 0, b.y);
    m.rotation.y = -(b.a + Math.PI / 2);
    capture(m);
    counts.barrierSpots = (counts.barrierSpots || 0) + 1;
  }
});

await part('paddepoel', async () => {
  const { buildPaddepoelRoof } = await js('paddepoel3d.js');
  capture(buildPaddepoelRoof(flat), { colour: (o, m) => m.color.getHex() });
});

await part('shipyard', async () => {
  const { updateWerf3D } = await js('werf3d.js');
  const scene = new THREE.Group();
  updateWerf3D(scene, { zichtbaar: true, u: null, schipWeg: false }, () => 0);
  capture(scene, { mode: ABSOLUTE });
});

await part('machines', async () => {
  const st = await js('stationtravel.js');
  const { buildMachineLayer } = await js('ticketmachines3d.js');
  try {
    st.initStationTravel({ map: flat });
  } catch (e) {
    console.error(`detail export: stations partly (${e.message})`);
  }
  const spots = st.__machineSpots().filter((s) => wanted(s.position.x, s.position.z));
  if (spots.length) capture(buildMachineLayer(spots), { layer: DETAIL });
  counts.machineSpots = spots.length;
});

await part('signals', async () => {
  const { updateSeinpalen3d } = await js('seinpalen3d.js');
  const scene = new THREE.Group();
  const seen = new Set();
  for (const route of rail.getRoutes()) {
    for (const [x, y] of route.pts) {
      if (!wanted(x, y)) continue;
      updateSeinpalen3d(scene, x, y, 10);
      for (const root of scene.children) {
        for (const g of root.children) {
          const key = `${Math.round(g.position.x)},${Math.round(g.position.z)}`;
          if (!g.visible || seen.has(key)) continue;
          seen.add(key);
          capture(g, { layer: DETAIL });
        }
      }
    }
  }
  counts.signalPosts = seen.size;
});

await part('discgolf', async () => {
  const { buildCourse } = await js('discgolf.js');
  const course = buildCourse({ map: flat });
  for (const h of course.holes) h.group.visible = true;
  capture(course.root, { layer: DETAIL, colour: () => 0xf2f0e6 });
});

await part('skatepark', async () => {
  const { buildPark } = await js('skatepark.js');
  // the slab and the sign carry textures
  capture(buildPark().park, { colour: (o) => ((o.geometry.parameters?.width ?? 0) > 8 ? 0x8d9094 : 0x2e5f8a) });
});

await part('airfields', async () => {
  const A = await js('airfield.js');
  const P = await js('planeflight.js');
  const box = new THREE.BoxGeometry(1, 1, 1);
  for (const veld of P.__fields(map, json('vliegplekken.json').velden)) {
    if (!veld.strip || !wanted(veld.x, veld.y)) continue;
    const ind = A.veldInrichting(veld.strip, veld);
    if (!ind) continue;
    const g = new THREE.Group();
    const add = (colour, x, h, y, sx, sy, sz, turn = 0) => {
      const m = new THREE.Mesh(box, new THREE.MeshBasicMaterial({ color: colour }));
      m.position.set(x, h, y);
      m.scale.set(sx, sy, sz);
      m.rotation.y = turn;
      g.add(m);
    };
    const lamp = { wit: 0xfff4d0, groen: 0x3cff6a, rood: 0xff4030, geel: 0xffc020, blauw: 0x4a80ff };
    for (const l of ind.lampen) add(lamp[l.kleur] ?? 0xfff4d0, l.x, 0.35, l.y, 0.45, 0.5, 0.45);
    for (const s of ind.markering?.stukken ?? [])
      add(0xeeeeee, (s.van.x + s.tot.x) / 2, 0.08, (s.van.y + s.tot.y) / 2, 12, 0.04, 0.5, -veld.strip.heading);
    for (const k of ind.papi.kasten) {
      add(0x9a9690, k.x, 0.7, k.y, 1, 0.9, 1.6, -veld.strip.heading);
      add(0x555a60, k.x, 0.35, k.y, 0.2, 0.7, 0.2);
    }
    add(0xd8d8d0, ind.windzak.x, 3, ind.windzak.y, 0.14, 6, 0.14);
    for (let i = 0; i < 4; i++)
      add(
        i % 2 ? 0xf6f4ee : 0xe8541c,
        ind.windzak.x + 0.35 + i * 0.6,
        6 - i * 0.12,
        ind.windzak.y,
        0.62,
        0.7 - i * 0.1,
        0.7 - i * 0.1,
      );
    for (const v of ind.vlaggen) {
      add(0xcfd2d6, v.x, 3.5, v.y, 0.12, 7, 0.12);
      add(
        { rood: 0xc8322b, blauw: 0x2f5fa8, geel: 0xe8c02a, groen: 0x2e8a48 }[v.kleur] ?? 0xc8322b,
        v.x + 1.65,
        6.2,
        v.y,
        3.2,
        1.2,
        0.06,
      );
    }
    capture(g, { layer: DETAIL });
    counts.airfieldSpots = (counts.airfieldSpots || 0) + 1;
  }
});

// wind turbines and the high voltage line of the province (farprops.js); the game turns the rotors (rotors.json)
await part('farprops', async () => {
  if (cityOnly || !T.land) return;
  const far = await js('farprops.js');
  far.setFarProps(T.land);
  const { lists, geometries } = far.__far(0, 0);
  for (const [kind, list] of Object.entries(lists)) {
    if (kind === 'light') continue; // the red glow of the nacelle at night
    if (kind === 'rotor' && rotorFile) continue; // turned by the game
    const geometry = geometries[kind]();
    const material = new THREE.MeshBasicMaterial({ vertexColors: !!geometry.attributes.color });
    const matrix = new THREE.Matrix4();
    for (let n = 0; n < list.n; n++) {
      const m = new THREE.Mesh(geometry, material);
      matrix.fromArray(list.m, n * 16).decompose(m.position, m.quaternion, m.scale);
      capture(m);
    }
    counts[kind === 'turbine' ? 'turbines' : kind === 'pylon' ? 'pylons' : `farprop_${kind}`] = list.n;
  }
  // the rotor once as triangles and where the rotors are, for the game to turn: x and y on the map, height of the hub
  // above the ground, yaw as three.js (rotation.y), the rotor turns about its x axis.
  if (rotorFile) {
    const rotors = [],
      matrix = new THREE.Matrix4(),
      at = new THREE.Vector3(),
      turn = new THREE.Quaternion(),
      size = new THREE.Vector3();
    const list = lists.rotor ?? { n: 0 };
    const round = (v) => Math.round(v * 1000) / 1000;
    for (let n = 0; n < list.n; n++) {
      matrix.fromArray(list.m, n * 16).decompose(at, turn, size);
      rotors.push({
        x: round(at.x),
        y: round(at.z),
        height: round(at.y),
        yaw: round(new THREE.Euler().setFromQuaternion(turn, 'YXZ').y),
        scale: round(size.x),
      });
    }
    const geometry = geometries.rotor();
    const pos = geometry.attributes.position,
      col = geometry.attributes.color,
      index = geometry.index;
    const mesh = { p: [], c: [] };
    for (let i = 0; i < (index ? index.count : pos.count); i += 3) {
      const ids = [0, 1, 2].map((k) => (index ? index.getX(i + k) : i + k));
      for (const id of ids) mesh.p.push(round(pos.getX(id)), round(pos.getY(id)), round(pos.getZ(id)));
      mesh.c.push(col ? packed(col.getX(ids[0]), col.getY(ids[0]), col.getZ(ids[0])) : packed(0.8, 0.8, 0.8));
    }
    fs.writeFileSync(rotorFile, `${JSON.stringify({ mesh, rotors })}\n`);
  }
});

// ------------------------------------------------------------------ layers that look at the map round a spot: block by block

const { bouwHorecaLagen } = await js('eaterymesh.js');
const { NAMEN } = await js('horecanamen.js');
const { zetHorecazaken } = await js('horecazaken.js');
const { isOnRoad } = await js('pedgeom.js');
const { pointInPolygon, WATER_Y } = await js('util.js');
const businesses = json('horecazaken.json').zaken;
zetHorecazaken(businesses);
const parking = await js('parkinglots.js');
const { edgeDistance } = await js('countryfield.js');
const streek = await js('streekplekken.js');
const { dropStreekParts, perronKitDubbel } = await js('propfilter.js');
const streekSpots = json('streekplekken.json').plekken;
const garages = await js('garages.js');
const padel = await js('padel.js');
const { padelDefs } = await js('echteplekken.js');
const padelSpots = [...(map.meta?.padel || [])];
for (const d of padelDefs(json('echteplekken.json')))
  if (!padelSpots.some((s) => Math.hypot(s.x - d.x, s.y - d.y) < 250)) padelSpots.push(d);
const sluices = await js('sluizen.js');
sluices.buildSluizen(json('sluizen.json').sluizen);
const sluiceViews = await js('sluizen3d.js');
const sluiceScene = new THREE.Group();
const ambience = await js('ambience3d.js');
const { ZONES } = await js('ambiencedata.js');
const seatiles = await js('seatiles.js');
const { regionEdgeLayer, seaRing, seaIslandRings } = await js('regions.js');
const wad = await js('wadplaten.js');
const { zeeOpstuwing } = await js('getij.js');
const flats = []; // [x, y, radius, top]
const quays = await js('quaywalls.js');
const { buildSignIndex } = await js('streetsigns.js');
const platesDone = new Set(),
  platformsDone = new Set();
const { buildPerrons3D } = await js('perrons3d.js');
const { bouwVeldLagen } = await js('soccerfieldmesh.js');
const pitches = json('voetbalvelden.json').velden;
const waterplek = await js('waterplekken.js');
const { dropWaterParts } = await js('propfilter.js');
const waterSpots = json('waterplekken.json').plekken;

// yards, the carbide field, the beet hall, squares and street decor
const PC = await js('percelen.js');
const { wgsToWorld } = await js('rdnew.js');
const boer = await js('boerderijwereld.js');
const { HERITAGE_AREAS } = await js('heritagearea.js');
const flavour = await js('flavour3d.js');
const snacks = await js('snackautomaat.js');
const shops = await js('shops.js');
// the snack bars of the city; what the shops do for the page besides placing themselves may fail here
try {
  shops.initShops({ map });
} catch (e) {
  console.error(`detail export: no snack bars (${e.message})`);
}
try {
  snacks.initSnackMachines({ map });
} catch (e) {
  console.error(`detail export: no snack machines (${e.message})`);
}
// the machines are put in the page's scene, all at once
const machineScene = new THREE.Group();
try {
  const before = scene3d.children.length;
  snacks.buildMeshes();
  for (const c of scene3d.children.slice(before)) machineScene.add(c);
} catch (e) {
  console.error(`detail export: snack machines not built (${e.message})`);
}
const onTexture = (o, m) => m.userData.bake ?? m.color.getHex();

const BOXES = {
  box: new THREE.BoxGeometry(1, 1, 1),
  cyl: new THREE.CylinderGeometry(1, 1, 1, 8),
  cone: new THREE.ConeGeometry(1, 1, 8),
};
const seaEdges = [];
if (seaRing())
  for (const ring of [seaRing(), ...seaIslandRings()])
    for (let i = 0; i < ring.length; i++) seaEdges.push([ring[i], ring[(i + 1) % ring.length]]);
const coast = (x, y, max) => {
  let best = max;
  for (const [a, b] of seaEdges) {
    const dx = b[0] - a[0],
      dy = b[1] - a[1],
      t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (y - a[1]) * dy) / (dx * dx + dy * dy || 1)));
    const d = Math.hypot(x - a[0] - dx * t, y - a[1] - dy * t);
    if (d < best) best = d;
  }
  return best;
};

const free = (x, y) =>
  !(isOnRoad(map, x, y, 0.4) || map.buildingsNear(x, y, 1).some((b) => b.pts && pointInPolygon(x, y, b.pts)));
const AWNING = [0x3b1d14, 0x17352a, 0xf0c020, 0xe87aa0],
  LETTERS = [0xf2d9a0, 0xf0ead2, 0x2a1608, 0xfffaf0];

const BLOCK = 6;
const blocks = new Map();
for (const t of Object.values(T.index.tiles)) {
  if (cityOnly && !cityTiles.has(tileKey(t.i, t.j))) continue;
  const key = `${Math.floor(t.i / BLOCK)},${Math.floor(t.j / BLOCK)}`;
  if (!blocks.has(key)) blocks.set(key, [Math.floor(t.i / BLOCK), Math.floor(t.j / BLOCK)]);
}
const waterDone = new Set(),
  sluiceDone = new Set(),
  garagesDone = new Set(),
  lotsDone = new Set();
let done = 0;
for (const [bi, bj] of blocks.values()) {
  const keys = [];
  for (let i = bi * BLOCK - 1; i <= (bi + 1) * BLOCK; i++) {
    for (let j = bj * BLOCK - 1; j <= (bj + 1) * BLOCK; j++) if (T.store.has(tileKey(i, j))) keys.push(tileKey(i, j));
  }
  for (const k of keys) T.store.pin(k);
  await Promise.all(keys.map((k) => T.store.request(k, { priority: -1 })));
  T.world.tileQueue.run(1e9);
  const inside = (x, y) => {
    const [i, j] = tileIndexOf(x, y);
    return Math.floor(i / BLOCK) === bi && Math.floor(j / BLOCK) === bj && wanted(x, y);
  };
  const size = 1000 * BLOCK,
    cx = 330 + size * bi + size / 2,
    cy = 75 + size * bj + size / 2;

  await part('horeca', () => {
    for (const z of businesses) {
      if (!inside(z[0], z[1])) continue;
      const L = bouwHorecaLagen([z], () => 0, free, { x: z[0], y: z[1] });
      for (const layer of [L.props, L.glow, L.sign]) {
        const g = new THREE.BufferGeometry();
        g.setAttribute('position', new THREE.Float32BufferAttribute(layer.pos, 3));
        g.setAttribute('color', new THREE.Float32BufferAttribute(layer.col, 3));
        g.setIndex(layer.idx);
        const material = new THREE.MeshBasicMaterial(
          layer === L.sign ? { color: AWNING[z[4]] ?? 0x2a2a2a } : { vertexColors: true },
        );
        capture(new THREE.Mesh(g, material), { layer: DETAIL });
      }
      const nx = Math.cos(z[2]),
        ny = Math.sin(z[2]),
        width = Math.min(4.6, Math.max(2.6, z[3] * 0.7)),
        height = (z[6] === 1 ? 3.15 : 2.9) + width / 8;
      sign(
        z[0] + nx * 0.14,
        z[1] + ny * 0.14,
        height,
        nx,
        ny,
        width / 9,
        width * 0.92,
        LETTERS[z[4]] ?? 0xffffff,
        NAMEN[z[5]] ?? '',
      );
      counts.businesses = (counts.businesses || 0) + 1;
    }
  });

  await part('parking', () => {
    for (const f of parking.lotsNear(cx, cy, size / 2)) {
      if (!f.poly || lotsDone.has(f) || !inside((f._box[0] + f._box[2]) / 2, (f._box[1] + f._box[3]) / 2)) continue;
      lotsDone.add(f);
      const bays = parking.lotBays(flat, f);
      if (bays.length < 2) continue;
      counts.lots = (counts.lots || 0) + 1;
      counts.bays = (counts.bays || 0) + bays.length;
      const n = f.poly.length;
      const mx = f.poly.reduce((a, p) => a + p[0], 0) / n,
        my = f.poly.reduce((a, p) => a + p[1], 0) / n;
      if (edgeDistance(mx, my) > 0) {
        const closed = f.poly[0][0] === f.poly[n - 1][0] && f.poly[0][1] === f.poly[n - 1][1];
        const pts = f.poly.slice(0, closed ? n - 1 : n).map(([x, y]) => new THREE.Vector2(x, y));
        for (const t of THREE.ShapeUtils.triangulateShape(pts, [])) {
          const [a, b, c] = t.map((k) => pts[k]);
          const up = (b.y - a.y) * (c.x - a.x) - (b.x - a.x) * (c.y - a.y) > 0;
          triangle(
            NEAR,
            FOLLOW,
            (up ? [a, b, c] : [a, c, b]).flatMap((p) => [p.x, 0.04, p.y]),
            fromHex(0x4a4c4f),
          );
        }
      }
      for (const b of bays) {
        const c = Math.cos(b.angle),
          s = Math.sin(b.angle),
          hx = (c * b.len) / 2,
          hy = (s * b.len) / 2,
          wx = -s * 0.06,
          wy = c * 0.06;
        for (const side of [-1, 1]) {
          const x = b.x - s * side * (b.wid / 2),
            y = b.y + c * side * (b.wid / 2);
          quad(
            DETAIL,
            FOLLOW,
            [x - hx - wx, 0.07, y - hy - wy],
            [x - hx + wx, 0.07, y - hy + wy],
            [x + hx + wx, 0.07, y + hy + wy],
            [x + hx - wx, 0.07, y + hy - wy],
            0xe8e6de,
          );
        }
      }
    }
  });

  await part('landspots', () => {
    for (const p of streekSpots) {
      if (!inside(p.x, p.y)) continue;
      // the city has its own parks (streekplekken3d.js PARK_IN_STAD)
      if (p.t === 'park' && edgeDistance(p.x, p.y) < -30) continue;
      const parts =
        p.t === 'park'
          ? streek.dropOnRoad(streek.partsToWorld(p), (x, y) => streek.roadOnMap(map, x, y, 1.2))
          : streek.partsToWorld(p);
      if (p.t === 'perron' && perronKitDubbel(map, parts)) continue;
      counts.landSpotPlaces = (counts.landSpotPlaces || 0) + 1;
      for (const q of dropStreekParts(parts, map, p.t)) {
        const m = new THREE.Mesh(BOXES[q.s], new THREE.MeshBasicMaterial({ color: q.c }));
        m.position.set(q.x, q.y + q.h / 2, q.z);
        m.rotation.y = q.ry;
        m.scale.set(q.w, q.h, q.d);
        capture(m, { layer: q.h > 4 ? NEAR : DETAIL });
      }
    }
  });

  await part('garages', () => {
    const chains = [
      ['fuel', 'pomp'],
      ['car_repair', 'garage'],
      ['car', 'garage'],
      ['tyres', 'garage'],
    ];
    const pois = chains.flatMap(([facility, kind]) =>
      [...facilitiesOf(facility).filter((f) => f.city), ...countryFacilities([facility])].map((f) => ({
        x: f.x,
        y: f.y,
        poly: f.poly,
        kind,
      })),
    );
    for (const poi of pois) {
      const key = `${Math.round(poi.x)},${Math.round(poi.y)}`;
      if (!inside(poi.x, poi.y) || garagesDone.has(key)) continue;
      garagesDone.add(key);
      const spot = garages.placeSite(flat, poi);
      if (!spot) continue;
      const mesh = garages.buildGarageMesh3D({ ...spot, kind: poi.kind, name: '' });
      // the door stands open: the car drives in
      mesh.userData.door.visible = false;
      mesh.position.set(spot.x, 0, spot.y);
      mesh.rotation.y = -spot.angle;
      capture(mesh);
      const nx = Math.cos(spot.angle),
        ny = Math.sin(spot.angle),
        half = garages.GARAGE_BAY_DEPTH / 2 + 0.2;
      sign(
        spot.x + nx * half,
        spot.y + ny * half,
        3.9,
        nx,
        ny,
        0.42,
        4.6,
        0xf2e6b0,
        poi.kind === 'pomp' ? 'TANKEN' : 'WERKPLAATS',
      );
      counts.garageSheds = (counts.garageSheds || 0) + 1;
    }
  });

  await part('padel', () => {
    for (const d of padelSpots) {
      if (!inside(d.x, d.y)) continue;
      const site = padel.placeSite(flat, d, 0);
      if (!site) continue;
      for (const c of site.courts) capture(padel.buildCourt(c.f).group, { layer: DETAIL, colour: () => 0x2f6fb8 });
      counts.padelSites = (counts.padelSites || 0) + 1;
    }
  });

  await part('sluices', () => {
    for (const k of sluices.getSluizen()) {
      if (sluiceDone.has(k) || !inside(k.x, k.y)) continue;
      sluiceDone.add(k);
      sluiceViews.updateSluizen3D(sluiceScene, k.x, k.y);
      const view = sluiceViews._sluizenViewsForTest().get(k);
      if (!view) continue;
      if (view.water) view.water.visible = false;
      capture(view.group, { mode: ABSOLUTE });
      counts.sluiceSpots = (counts.sluiceSpots || 0) + 1;
    }
  });

  await part('quays', () => {
    for (let i = bi * BLOCK; i < (bi + 1) * BLOCK; i++) {
      for (let j = bj * BLOCK; j < (bj + 1) * BLOCK; j++) {
        if (!cityTiles.has(tileKey(i, j))) continue;
        for (const poly of map.waterNear(330 + 1000 * i + 500, 75 + 1000 * j + 500, 700)) {
          if (waterDone.has(poly) || poly.kind === 'zee' || map.duplicateWater?.has(poly)) continue;
          waterDone.add(poly);
          // ditches get their growth from the baker
          if (quays.isDitch(poly)) continue;
          const reeds = [];
          globalThis.__reeds = reeds;
          const { parts, hulls } = quays.shoreParts(poly, flat, poly.lv ?? WATER_Y, false);
          globalThis.__reeds = null;
          // every third tuft: the baked one is fuller than a tuft of the game
          for (let n = 0; n < reeds.length; n += 3)
            instance('Reed', reeds[n][0], reeds[n][2], reeds[n][1], (n % 63) / 10, 0.8 + (n % 5) / 10, ABSOLUTE);
          counts.reedTufts = (counts.reedTufts || 0) + Math.ceil(reeds.length / 3);
          counts.houseboats = (counts.houseboats || 0) + hulls.length;
          for (const p of parts) {
            if (p.kind === 'extras')
              capture(new THREE.Mesh(p.geo, new THREE.MeshBasicMaterial({ vertexColors: true })), {
                layer: DETAIL,
                mode: ABSOLUTE,
              });
          }
        }
      }
    }
  });

  await part('atmosphere', () => {
    for (const zone of ZONES) {
      if (!inside(zone.x, zone.y)) continue;
      const scene = new THREE.Group();
      ambience.initAmbience(scene);
      const w = { map: flat, players: [{ x: zone.x, y: zone.y }], clock: 12 };
      // one build step per frame
      for (let k = 0; k < 80; k++) ambience.updateAmbience(0.01, w, { x: zone.x, y: zone.y }, 0);
      const group = scene.children.find((c) => c.name === 'sfeer')?.children.find((c) => c.name === `sfeer-${zone.id}`);
      for (const mesh of group?.children ?? []) {
        const what = mesh.userData.onderdeel;
        // neon hangs at the doors already; lights and pigeons are no geometry of the world
        if (['neon', 'uplight', 'duiven'].includes(what) || mesh.userData.nacht === 'gloed') continue;
        if (what === 'fietsen') {
          for (let n = 0; n < mesh.count; n++) {
            mesh.getMatrixAt(n, im);
            const e = im.elements;
            instance('Bike', e[12], e[14], 0, Math.atan2(-e[2], e[0]), 1 + (n % 8));
          }
          counts.parkedBikes = (counts.parkedBikes || 0) + mesh.count;
          continue;
        }
        mesh.visible = true;
        const big = ['schepen', 'beeld', 'muziektent', 'loopbrug'].includes(what);
        capture(mesh, {
          layer: big ? NEAR : DETAIL,
          mode: what === 'schepen' && !mesh.isInstancedMesh ? ABSOLUTE : GROUND,
        });
      }
      counts.zones = (counts.zones || 0) + 1;
    }
  });

  // every football field (soccerfield3d.js): mown stripes and lines, goals, flags, dugouts and fence; the nets stay out.
  // The turf lies on the terrain: the game lays a field flat and lifts its players, here the walkers stay on the ground.
  await part('pitches', () => {
    for (const v of pitches) {
      if (!inside(v.x, v.y)) continue;
      const layers = bouwVeldLagen([v], () => 0, { x: v.x, y: v.y });
      for (const name of ['turf', 'props']) {
        const { pos, col, idx } = layers[name];
        for (let i = 0; i + 2 < idx.length; i += 3) {
          const c = 3 * idx[i];
          const colour = packed(col[c], col[c + 1], col[c + 2]);
          const [p, q, r] = [0, 1, 2].map((k) => [
            pos[3 * idx[i + k]],
            pos[3 * idx[i + k] + 1],
            pos[3 * idx[i + k] + 2],
          ]);
          if (name === 'turf') drape([p, q, r], colour);
          else {
            // the game draws both sides
            triangle(DETAIL, GROUND, [...p, ...q, ...r], colour);
            triangle(DETAIL, GROUND, [...p, ...r, ...q], colour);
          }
        }
      }
      counts.soccerFields = (counts.soccerFields || 0) + 1;
    }
  });

  // harbours, sluices, bridge towers, lighthouses and sea works (waterplekken3d.js), standing at the water's height
  await part('waterspots', () => {
    for (const p of waterSpots) {
      if (!inside(p.x, p.y)) continue;
      counts.waterSpotPlaces = (counts.waterSpotPlaces || 0) + 1;
      for (const q of dropWaterParts(waterplek.partsToWorld(p), map, p)) {
        const m = new THREE.Mesh(BOXES[q.s], new THREE.MeshBasicMaterial({ color: q.c }));
        m.position.set(q.x, WATER_Y + q.y + q.h / 2, q.z);
        m.rotation.y = q.ry;
        m.scale.set(q.w, q.h, q.d);
        capture(m, { layer: q.h > 4 ? NEAR : DETAIL, mode: ABSOLUTE });
      }
    }
  });

  // street name plates on the corner facades; the names painted on the road where no facade stands are not exported
  await part('streetnames', () => {
    for (const s of buildSignIndex(map)) {
      if (s.kind !== 'facade' || !inside(s.x, s.y)) continue;
      const key = `${s.name}|${Math.round(s.x / 5)}|${Math.round(s.y / 5)}`;
      if (platesDone.has(key)) continue;
      platesDone.add(key);
      const width = Math.min(4.5, 0.21 * s.name.length + 0.35),
        tx = -s.ny,
        ty = s.nx;
      const at = (side, z) => [
        s.x + s.nx * 0.05 + tx * side * (width / 2),
        z,
        s.y + s.ny * 0.05 + ty * side * (width / 2),
      ];
      // wound so that the face looks away from the wall
      quad(DETAIL, GROUND, at(1, 2.65), at(-1, 2.65), at(-1, 3.15), at(1, 3.15), 0x1f3f8f);
      sign(s.x + s.nx * 0.07, s.y + s.ny * 0.07, 2.9, s.nx, s.ny, 0.3, width - 0.15, 0xffffff, s.name);
      counts.streetPlates = (counts.streetPlates || 0) + 1;
    }
  });

  // the platforms of a station come with its tile
  await part('platforms', () => {
    const colours = { 'perron-top': 0x9c9a94 };
    const rows = (map.perrons || []).filter((r) => !platformsDone.has(r) && inside(r.p[0][0], r.p[0][1]));
    for (const r of rows) platformsDone.add(r);
    if (!rows.length) return;
    capture(buildPerrons3D({ perrons: rows }), { colour: (o) => colours[o.name] ?? null });
    counts.platformRows = (counts.platformRows || 0) + rows.length;
    for (const row of rows) {
      for (const r of row.r || []) {
        const [ax, ay] = r.a,
          [bx, by] = r.b,
          len = Math.hypot(bx - ax, by - ay) || 1,
          ux = (bx - ax) / len,
          uy = (by - ay) / len,
          nx = -uy,
          ny = ux;
        // the board over the foot of the stair, blue with the name of the platform
        for (const s of [1, -1]) {
          const half = r.hw + 0.3;
          const at = (o, z) => [bx + nx * o + ux * 0.02 * s, z, by + ny * o + uy * 0.02 * s];
          quad(
            NEAR,
            GROUND,
            at(half * s, 2.65),
            at(-half * s, 2.65),
            at(-half * s, 3.35),
            at(half * s, 3.35),
            0x1f4e9a,
          );
          sign(
            bx + ux * 0.05 * s,
            by + uy * 0.05 * s,
            3,
            ux * s,
            uy * s,
            0.3,
            half * 1.9,
            0xffffff,
            `Naar ${(row.nm || 'Perron').toLowerCase()}`,
          );
        }
      }
    }
  });

  await part('farmyards', () => {
    for (const def of [...PC.ERVEN, ...PC.SCHENK_ERVEN]) {
      const [x, y] = wgsToWorld(def.lat, def.lon);
      if (!inside(x, y)) continue;
      const spot = boer.vindErfPlek({ map }, x, y);
      const yard = boer.bouwErf({ map: flat }, def.id, spot);
      // the gravel floor is one big face: cut up so that it follows the ground
      const floor = yard.children.find((c) => c.geometry.type === 'PlaneGeometry');
      floor.geometry = new THREE.PlaneGeometry(56, 62, 14, 16);
      yard.remove(floor);
      const ground = new THREE.Group();
      ground.position.copy(yard.position);
      ground.add(floor);
      capture(ground, { mode: FOLLOW });
      capture(yard);
      yard.removeFromParent();
      counts.farmYards = (counts.farmYards || 0) + 1;
    }
  });

  await part('carbid', async () => {
    const { FIELD } = await js('carbid.js');
    if (!inside(FIELD.x, FIELD.y)) return;
    const C = await js('carbidset.js');
    const c = Math.cos(FIELD.rot),
      s = Math.sin(FIELD.rot);
    const toW = (u, v) => ({ x: FIELD.x + c * u - s * v, y: FIELD.y + s * u + c * v });
    const root = new THREE.Group();
    root.position.set(FIELD.x, 0, FIELD.y);
    root.rotation.y = -FIELD.rot;
    const set = C.buildCarbidSet(root, { vrij: C.vrijOpKaart(map, toW) });
    // the onlookers are people, not scenery: they come with the game being played
    for (const p of set.publiek) p.mesh.visible = false;
    capture(root, { colour: onTexture });
    counts.carbidYard = 1;
    counts.carbidFarmhouse = set.boerderij ? 1 : 0;
  });

  // the weigh bridge and the tipping trailer at the beet heap of Suikerhal Hoogkerk (sidejob_bieten.js)
  await part('beethall', async () => {
    const [x, y] = wgsToWorld(53.2336, 6.4977);
    if (!inside(x, y)) return;
    const hall = await js('bietenhal.js');
    // tractors come from the south
    const plan = hall.weegPlan({ x, y }, Math.PI / 2, hall.vrijOpKaart(map));
    if (!plan) return;
    const before = scene3d.children.length;
    hall.buildBietenhal({ map: flat }, plan);
    for (const built of scene3d.children.slice(before)) {
      // the sign carries a texture: its colour here, the words as text below
      built.traverse((o) => {
        if (o.material?.map) o.material.userData.bake = 0xf0ede4;
      });
      capture(built, { colour: onTexture });
      built.removeFromParent();
      counts.beetHall = (counts.beetHall || 0) + 1;
    }
    const w = plan.weegbrug;
    if (w) {
      const cos = Math.cos(w.a),
        sin = Math.sin(w.a),
        px = w.x + cos * 2.2 - sin * 2.2,
        py = w.y + sin * 2.2 + cos * 2.2;
      for (const side of [1, -1])
        sign(
          px - sin * 0.02 * side,
          py + cos * 0.02 * side,
          2.38,
          -sin * side,
          cos * side,
          0.3,
          1.8,
          0x2f6a3a,
          'WEEGBRUG',
        );
    }
  });

  // the cobbles of the squares of the monument areas, in rings so that they follow the ground
  await part('squares', () => {
    const bricks = [0x857b72, 0x817870, 0x89807a, 0x857068, 0x7f6a63]; // close tones: at 2 m a tile a strong contrast reads as patchwork
    for (const area of HERITAGE_AREAS) {
      const p = area.plein;
      if (!p || !inside(p.at[0], p.at[1])) continue;
      const rings = Math.ceil(p.radius / 2);
      for (let r = 0; r < rings; r++) {
        const r0 = (p.radius * r) / rings,
          r1 = (p.radius * (r + 1)) / rings,
          n = Math.max(8, Math.round((Math.PI * 2 * r1) / 2));
        for (let k = 0; k < n; k++) {
          const at = (rad, i) => [
            p.at[0] + Math.cos((i / n) * Math.PI * 2) * rad,
            0.04,
            p.at[1] + Math.sin((i / n) * Math.PI * 2) * rad,
          ];
          quad(
            NEAR,
            FOLLOW,
            at(r0, k),
            at(r0, k + 1),
            at(r1, k + 1),
            at(r1, k),
            bricks[(r * 3 + k * 7) % bricks.length],
          );
        }
      }
      counts.squareFloors = (counts.squareFloors || 0) + 1;
    }
  });

  await part('flavour', async () => {
    const { OOSTERPARK } = await js('flavour.js');
    const { PEERD_SPOT } = await js('flavour.js');
    const { OOSTERPARK_PLAQUE } = await js('flavourlines.js');
    // treesNear gives every tree of the grid cells around: a board would hardly ever find a place
    const open = Object.create(flat);
    open.treesNear = (x, y, r) =>
      map.treesNear(x, y, r).filter((t) => Math.hypot((t.x ?? t[0]) - x, (t.y ?? t[1]) - y) <= r);
    const built = flavour.__static(open);
    const hex = (css) => parseInt(css.slice(1), 16);
    for (const b of built.boards) {
      if (!inside(b.anchor[0], b.anchor[1])) continue;
      b.g.visible = true;
      b.mat.userData.bake = hex(b.theme[0]);
      capture(b.g, { colour: onTexture });
      const nx = Math.cos(b.face),
        ny = Math.sin(b.face),
        x = b.x + nx * 0.06,
        y = b.y + ny * 0.06;
      sign(x, y, 6.7, nx, ny, 0.55, 7.4, hex(b.theme[1]), b.text[0]);
      sign(x, y, 5.6, nx, ny, 0.3, 7, hex(b.theme[1]), b.text[1]);
      counts.billboards = (counts.billboards || 0) + 1;
    }
    if (built.peerd && inside(PEERD_SPOT.x, PEERD_SPOT.y)) {
      built.peerd.visible = true;
      built.peerd.position.set(PEERD_SPOT.x, 0, PEERD_SPOT.y);
      built.peerd.rotation.y = PEERD_SPOT.angle;
      capture(built.peerd, { layer: DETAIL });
      counts.peerd = 1;
    }
    const q = built.plaque;
    if (q && inside(OOSTERPARK.x, OOSTERPARK.y)) {
      q.visible = true;
      q.traverse((o) => {
        if (o.material?.map) o.material.userData.bake = 0x1f4a2e;
      });
      capture(q, { layer: DETAIL, colour: onTexture });
      const nx = Math.sin(q.rotation.y),
        ny = Math.cos(q.rotation.y);
      OOSTERPARK_PLAQUE.forEach((line, k) => {
        sign(
          q.position.x + nx * 0.2,
          q.position.z + ny * 0.2,
          1.0 - k * 0.24,
          nx,
          ny,
          k ? 0.11 : 0.15,
          1.45,
          0xf3efe2,
          line,
        );
      });
      counts.plaque = 1;
    }
  });

  await part('snacks', () => {
    for (const g of machineScene.children) {
      if (!inside(g.position.x, g.position.z)) continue;
      g.traverse((o) => {
        if (o.material?.map) o.material.userData.bake = 0xb3261e;
      });
      capture(g, { layer: DETAIL, colour: onTexture });
      sign(g.position.x, g.position.z + 0.33, 1.66, 0, 1, 0.14, 0.82, 0xf6e7b8, 'MUURKROKET');
      counts.snackMachines = (counts.snackMachines || 0) + 1;
    }
  });

  await part('sea', () => {
    if (!regionEdgeLayer()) return;
    for (let i = bi * BLOCK; i < (bi + 1) * BLOCK; i++) {
      for (let j = bj * BLOCK; j < (bj + 1) * BLOCK; j++) {
        if (!T.store.has(tileKey(i, j)) || (cityOnly && !cityTiles.has(tileKey(i, j)))) continue;
        const row = seatiles.seaTileRow(i, j);
        if (!row) continue;
        sea(row.lv, row.pts);
        counts.seaTiles = (counts.seaTiles || 0) + 1;
        // the sand flats of the Wadden, each at its own height (wadplaten3d.js): the tide of the game covers and bares them
        for (const p of wad.wadplatenVoor(row, (x, y) => coast(x, y, 3000))) {
          const n = 10,
            ry = p.r * (0.7 + 0.5 * (Math.abs(Math.sin(p.x * 12.9898 + p.y * 78.233) * 43758.5453) % 1));
          const top = row.lv + zeeOpstuwing(p.h) - 0.05;
          const rim = (k) => [
            p.x + Math.cos((k / n) * Math.PI * 2) * p.r,
            top - 0.45,
            p.y + Math.sin((k / n) * Math.PI * 2) * ry,
          ];
          for (let k = 0; k < n; k++)
            triangle(NEAR, ABSOLUTE, [p.x, top, p.y, ...rim(k + 1), ...rim(k)], fromHex(0xc9b78a));
          const cm = (v) => Math.round(v * 100) / 100;
          flats.push([cm(p.x), cm(p.y), cm(p.r), cm(top)]);
          counts.sandFlats = (counts.sandFlats || 0) + 1;
        }
      }
    }
  });

  for (const k of keys) T.store.unpin(k);
  if (++done % 20 === 0) console.error(`detail export: ${done}/${blocks.size} blocks`);
}

// ------------------------------------------------------------------ write

const out = fs.openSync(output, 'w');
fs.writeSync(out, Buffer.from('GDC1'));
let triangles = 0;
for (const b of buckets.values()) {
  const n = b.c.length;
  triangles += n;
  fs.writeSync(
    out,
    bytes(23, (h) => {
      h.writeUInt8(1, 0);
      h.writeUInt8(b.layer, 1);
      h.writeUInt8(b.mode, 2);
      h.writeDoubleLE(b.x, 3);
      h.writeDoubleLE(b.y, 11);
      h.writeUInt32LE(n, 19);
    }),
  );
  fs.writeSync(out, Buffer.from(new Float32Array(b.p).buffer));
  fs.writeSync(out, Buffer.from(new Uint32Array(b.c).buffer));
}
for (const r of records) fs.writeSync(out, r);
fs.closeSync(out);
if (flatFile) fs.writeFileSync(flatFile, `${JSON.stringify(flats)}\n`);
const totals = { ...counts, triangles, records: records.length, bytes: fs.statSync(output).size };
// what the JavaScript game has, so the tests of the port can compare
const places = (list, xy) =>
  list.filter((q) => wanted(...xy(q)) && T.store.has(tileKey(...tileIndexOf(...xy(q))))).length;
totals.source = {
  businesses: places(businesses, (z) => [z[0], z[1]]),
  platformRows: places(map.perrons || [], (r) => r.p[0]),
  barriers: places((await js('roadclosures.js')).closureBars(), (b) => [b.x, b.y]),
  sluices: places(sluices.getSluizen(), (k) => [k.x, k.y]),
  streekPlaces: places(streekSpots, (p) => [p.x, p.y]),
  soccerFields: places(pitches, (v) => [v.x, v.y]),
  waterSpots: places(waterSpots, (p) => [p.x, p.y]),
  turbines: cityOnly ? 0 : (T.land?.turbines || []).length,
  pylons: cityOnly ? 0 : (T.land?.pylons || []).length,
};
fs.writeFileSync(
  process.argv.find((a) => a.startsWith('--counts='))?.slice(9) ?? `${output}.counts.json`,
  `${JSON.stringify(totals, null, 1)}\n`,
);
console.log(JSON.stringify(totals));
process.exit(process.exitCode || 0);
