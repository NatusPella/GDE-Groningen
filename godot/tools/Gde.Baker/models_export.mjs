// The fixed shapes of models/ (ADR 0112): triangles the builders of the JavaScript game make for one thing, frozen once so the
// bake itself needs no Node. Run this again only when such a builder changes:
//   node models_export.mjs <built world directory> [output directory, default models/]
// Needs the vendored three.js (desktop/vendor-cache, or GDE_VENDOR_CACHE). Where a piece stands is decided in C# (Detail*.cs).
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';
import { registerHooks } from 'node:module';
import '../../../scripts/node3d.mjs';

const [world, output = fileURLToPath(new URL('models', import.meta.url))] = process.argv.slice(2);
if (!world) throw new Error('usage: node models_export.mjs <built world directory> [output directory]');
process.env.GAME_WORLD = path.resolve(world);
delete process.env.GDE_GAME_DIR;
delete process.env.GDE_PREBUILT_WORLD;
fs.mkdirSync(output, { recursive: true });

// several builders are private to their module: add an export while loading; optional pieces are built apart
const PATCH = {
  'paddepoel3d.js': [
    ['function globeLamp(B, x, y) {', "function globeLamp(B, x, y) { B = globalThis.__own('lamp', x, y);"],
    [
      'function planterTree(B, x, y, big) {',
      "function planterTree(B, x, y, big) { B = globalThis.__own(big ? 'tree' : 'tub', x, y);",
    ],
    ['obox(B, cx, cz, 0, 0.4, 0.4,', "obox(globalThis.__own('column', cx, cz), cx, cz, 0, 0.4, 0.4,"],
  ],
  'discgolf.js': [
    ['if (!p || !lieOk(map, p.x, p.y)) continue;', 'if (!p) continue;'],
    [
      'm.rotation.y = (t.x * 13.7) % 6.28;\n    root.add(m);',
      'm.rotation.y = (t.x * 13.7) % 6.28;\n    globalThis.__trees.push([t, m]);',
    ],
  ],
};
const OPENED = {
  'paddepoel3d.js': '',
  'discgolf.js': 'export { buildCourse };',
  'padel.js': 'export { placeSite, buildCourt };',
  'boerderijwereld.js': 'export { bouwErf, vindErfPlek };',
  'carbid.js': 'export { FIELD };',
  'skatepark.js': 'export { buildPark };',
  'flavour3d.js': `export const __static = (m) => { map = m; root = new THREE.Group(); boards.length = 0; buildPeerd(); return { peerd }; };`,
  'scene3d.js': 'export const __stubScene = () => { scene = new THREE.Scene(); return scene; };',
};
registerHooks({
  load(url, ctx, next) {
    const res = next(url, ctx);
    const file = url.includes('/game/js/') ? url.slice(url.lastIndexOf('/') + 1) : '';
    if (!(file in OPENED)) return res;
    let source = res.source.toString().replaceAll('\r\n', '\n');
    for (const [a, b] of PATCH[file] || []) {
      if (!source.includes(a)) throw new Error(`${file}: ${a}`);
      source = source.replace(a, b);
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
const { initFacilities, initShopPlaces } = await js('facilities.js');
initFacilities(map, json('../godot/data-src/places/facilities.json'));
initShopPlaces(map, json('../godot/data-src/places/shopplaces.json'));
// built on flat ground; the baker puts it on the terrain
const flat = Object.create(map);
flat.groundHeightAt = () => 0;
flat.spawnZ = () => 0;

// ------------------------------------------------------------------ named pieces

const NEAR = 0,
  DETAIL = 1;
const GROUND = 0,
  ABSOLUTE = 1,
  FOLLOW = 2;
const srgb = (c) =>
  Math.max(0, Math.min(255, Math.round((c <= 0.0031308 ? c * 12.92 : 1.055 * c ** (1 / 2.4) - 0.055) * 255)));
const packed = (r, g, b) => (srgb(r) | (srgb(g) << 8) | (srgb(b) << 16)) >>> 0;
let cur = [];
function triangle(layer, mode, p, colour) {
  if (p.every(Number.isFinite)) cur.push([layer, mode, ...p, colour]);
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

const items = new Map();
const take = (name, run) => {
  cur = [];
  run();
  if (items.has(name)) throw new Error(`twice ${name}`);
  items.set(name, cur);
};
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
const save = (file, buffers) => {
  fs.writeFileSync(path.join(output, file), zlib.gzipSync(Buffer.concat(buffers), { level: 9 }));
};
// named pieces with their corners as doubles (DetailFixed.cs)
const writePieces = (part) => {
  const out = [Buffer.from('GDM1')];
  for (const [name, list] of items) {
    out.push(
      text(name),
      bytes(4, (h) => h.writeUInt32LE(list.length)),
    );
    for (const t of list)
      out.push(
        bytes(78, (h) => {
          h.writeUInt8(t[0], 0);
          h.writeUInt8(t[1], 1);
          for (let k = 0; k < 9; k++) h.writeDoubleLE(t[2 + k], 2 + 8 * k);
          h.writeUInt32LE(t[11], 74);
        }),
      );
  }
  save(`${part}.gdm.gz`, out);
  console.log(part, [...items].map(([n, l]) => `${n}:${l.length}`).join(' '));
  items.clear();
};
// a whole thing that does not look at the map, as a small detail file of 100 m buckets (DetailModels.cs)
const writeFixed = (part, run) => {
  cur = [];
  run();
  const buckets = new Map();
  for (const [layer, mode, ...rest] of cur) {
    const p = rest.slice(0, 9),
      x = Math.floor((p[0] + p[3] + p[6]) / 300),
      y = Math.floor((p[2] + p[5] + p[8]) / 300);
    const key = `${layer},${mode},${x},${y}`;
    let b = buckets.get(key);
    if (!b) {
      b = { layer, mode, x: (x + 0.5) * 100, y: (y + 0.5) * 100, p: [], c: [] };
      buckets.set(key, b);
    }
    for (let k = 0; k < 9; k += 3) b.p.push(p[k] - b.x, p[k + 1], p[k + 2] - b.y);
    b.c.push(rest[9]);
  }
  const out = [Buffer.from('GDC1')];
  for (const b of buckets.values())
    out.push(
      bytes(23, (h) => {
        h.writeUInt8(1, 0);
        h.writeUInt8(b.layer, 1);
        h.writeUInt8(b.mode, 2);
        h.writeDoubleLE(b.x, 3);
        h.writeDoubleLE(b.y, 11);
        h.writeUInt32LE(b.c.length, 19);
      }),
      Buffer.from(new Float32Array(b.p).buffer),
      Buffer.from(new Uint32Array(b.c).buffer),
    );
  save(`${part}.gdc.gz`, out);
  console.log(part, cur.length);
};

const { wgsToWorld } = await js('rdnew.js');
const onTexture = (o, m) => m.userData.bake ?? m.color.getHex();
const stub = async () => (await js('scene3d.js')).__stubScene();
await stub();

// ------------------------------------------------ the ship yard and the skate park
{
  const { updateWerf3D } = await js('werf3d.js');
  writeFixed('shipyard', () => {
    const scene = new THREE.Group();
    updateWerf3D(scene, { zichtbaar: true, u: null, schipWeg: false }, () => 0);
    capture(scene, { mode: ABSOLUTE });
  });
  const { buildPark } = await js('skatepark.js');
  // the slab and the sign carry textures
  writeFixed('skatepark', () =>
    capture(buildPark().park, { colour: (o) => ((o.geometry.parameters?.width ?? 0) > 8 ? 0x8d9094 : 0x2e5f8a) }),
  );
}

// ------------------------------------------------ the shopping mall
{
  const { GeoBuilder } = await js('pixelart3d.js');
  const { LANDMARK_MATERIALS } = await js('landmarkmaterials.js');
  const own = [];
  globalThis.__own = (kind, x, y) => {
    const B = new GeoBuilder(5);
    own.push([`${kind} ${x} ${y}`, B]);
    return B;
  };
  const empty = Object.create(flat);
  empty.roadsNear = () => [];
  empty.buildingsNear = () => [];
  const { buildPaddepoelRoof } = await js('paddepoel3d.js');
  const colour = (o, m) => m.color.getHex();
  take('base', () => capture(buildPaddepoelRoof(empty), { colour }));
  for (const [name, B] of own) take(name, () => capture(new THREE.Mesh(B.build(), LANDMARK_MATERIALS), { colour }));
  writePieces('paddepoel');
}

// ------------------------------------------------ farm yards, round the origin: the spot is found by the baker
{
  const PC = await js('percelen.js');
  const boer = await js('boerderijwereld.js');
  await stub();
  for (const def of [...PC.ERVEN, ...PC.SCHENK_ERVEN]) {
    const [x, y] = wgsToWorld(def.lat, def.lon);
    const yard = boer.bouwErf({ map: flat }, def.id, { x: 0, y: 0 });
    const floor = yard.children.find((c) => c.geometry.type === 'PlaneGeometry');
    floor.geometry = new THREE.PlaneGeometry(56, 62, 14, 16);
    yard.remove(floor);
    const ground = new THREE.Group();
    ground.position.copy(yard.position);
    ground.add(floor);
    take(`yard ${x} ${y}`, () => {
      capture(ground, { mode: FOLLOW });
      capture(yard);
    });
    yard.removeFromParent();
  }
  writePieces('farmyards');
}

// ------------------------------------------------ the weigh bridge and the trailer, at every place weegPlan can give them
{
  const scene = await stub();
  const hall = await js('bietenhal.js');
  const [x, y] = wgsToWorld(53.2336, 6.4977);
  const h = Math.PI / 2;
  for (const [kind, side] of [
    ['weegbrug', 1],
    ['oplegger', -1],
  ])
    [0, 0.35, -0.35, 0.7, -0.7].forEach((turn, n) => {
      const r = h + side * (Math.PI / 2) + turn;
      const p = { x: x + Math.cos(r) * hall.WEEG_AFSTAND, y: y + Math.sin(r) * hall.WEEG_AFSTAND, a: h };
      const before = scene.children.length;
      hall.buildBietenhal({ map: flat }, { [kind]: p });
      take(`${kind} ${n} ${p.x} ${p.y}`, () => {
        for (const built of scene.children.slice(before)) {
          built.traverse((o) => {
            if (o.material?.map) o.material.userData.bake = 0xf0ede4;
          });
          capture(built, { colour: onTexture });
          built.removeFromParent();
        }
      });
    });
  writePieces('beethall');
}

// ------------------------------------------------ the carbide field: the base and every piece that may have to stay away
{
  const { FIELD } = await js('carbid.js');
  const C = await js('carbidset.js');
  const build = (vrij) => {
    const root = new THREE.Group();
    root.position.set(FIELD.x, 0, FIELD.y);
    root.rotation.y = -FIELD.rot;
    const set = C.buildCarbidSet(root, { vrij });
    for (const p of set.publiek) p.mesh.visible = false;
    cur = [];
    capture(root, { colour: onTexture });
    return cur;
  };
  const asked = [];
  build((u, v, r) => {
    asked.push([u, v, r]);
    return false;
  });
  const base = build(() => false);
  const counted = new Map();
  for (const t of base) counted.set(String(t), (counted.get(String(t)) || 0) + 1);
  items.set(`base ${FIELD.x} ${FIELD.y} ${FIELD.rot}`, base);
  const extra = (vrij) => {
    const left = new Map(counted);
    return build(vrij).filter((t) => {
      const n = left.get(String(t)) || 0;
      if (n) left.set(String(t), n - 1);
      return !n;
    });
  };
  // the farmhouse asks fifteen spots, the first of them is in the list
  const house = [10, 37, Math.PI];
  for (const [u, v, r] of asked) {
    const isHouse = r === 2 && Math.abs(u - (house[0] + 22)) < 1e-6;
    const list = extra(
      isHouse
        ? (a, b, c) => (c === 2 && !(a === -9 || a === -5 || a === -1 || a === 3)) || (c === 2 && b !== 6.6)
        : (a, b, c) => a === u && b === v && c === r,
    );
    if (list.length) items.set(isHouse ? 'house' : `${u} ${v} ${r}`, list);
  }
  writePieces('carbid');
}

// ------------------------------------------------ one padel court at the origin, along the x axis
{
  const padel = await js('padel.js');
  await stub();
  take('court', () =>
    capture(padel.buildCourt({ cx: 0, cy: 0, rot: Math.PI / 2 }).group, { layer: DETAIL, colour: () => 0x2f6fb8 }),
  );
  writePieces('padel');
}

// ------------------------------------------------ disc golf: the holes, and each guard tree on its own
{
  const { buildCourse } = await js('discgolf.js');
  await stub();
  globalThis.__trees = [];
  const course = buildCourse({ map: flat });
  for (const h of course.holes) h.group.visible = true;
  const opts = { layer: DETAIL, colour: () => 0xf2f0e6 };
  take('holes', () => capture(course.root, opts));
  for (const [p, m] of globalThis.__trees) take(`tree ${p.x} ${p.y}`, () => capture(m, opts));
  writePieces('discgolf');
}

// ------------------------------------------------ the fixed things of the atmosphere layer, at the origin
{
  const A = await js('ambiencemodels.js');
  const { vcMaterial } = await js('pixelart3d.js');
  const { propGeometry } = await js('propmodels3d.js');
  const mesh = (g) => new THREE.Mesh(g, vcMaterial());
  take('statue', () => capture(mesh(A.witteHaardGeometrie()), { layer: NEAR }));
  take('bandstand', () => capture(mesh(A.muziektentGeometrie()), { layer: NEAR }));
  take('mast', () => capture(mesh(A.hogeMast(11)), { layer: DETAIL }));
  take('bollard', () => capture(mesh(propGeometry('bolder')), { layer: NEAR }));
  writePieces('atmosphere');
}

// ------------------------------------------------ the statue of the Peerd (flavour3d.js), at the origin
{
  const flavour = await js('flavour3d.js');
  const open = Object.create(flat);
  open.treesNear = () => [];
  const built = flavour.__static(open);
  built.peerd.visible = true;
  built.peerd.position.set(0, 0, 0);
  built.peerd.rotation.y = 0;
  take('peerd', () => capture(built.peerd, { layer: DETAIL }));
  writePieces('peerd');
}
process.exit(0);
