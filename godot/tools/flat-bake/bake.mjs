// Bakes the rooms of the JavaScript game for the Godot port: the flat of Tammo and Tessa (game/js/home3d.js buildFlat3D:
// floors, facade, balcony, front door, lift hall and every piece of furniture) into godot/data-src/home/flat.bin.gz, and
// the rooms the films are played in (the kitchens, the offices, the counter hall, the living room) into
// godot/data-src/cutscenes/sets.bin.gz. Nothing is typed over: a change in the JavaScript game comes across by baking
// again. The inner walls of the flat are not in it, the game builds those from the floor plan (a flat of another start
// home has other walls, and they sink when they hide the player).
//
//   GDE_VENDOR_CACHE=<vendor-cache> node godot/tools/flat-bake/bake.mjs
//
// File (gzip): "GDEF", u32 parts, per part u8 name length, name, u32 vertices, per vertex 3 float32 (flat metres,
// y up) and r, g, b, a, flag (0 lit, 1 unlit). Three vertices are a triangle, counter clockwise seen from outside.
// Parts of the flat: "base", "facade", "door" (sinks with the back wall), "replace:<piece>" (bought furniture takes its
// place). Parts of the sets: one per set, named as the films name it.
import fs from 'node:fs';
import zlib from 'node:zlib';

const root = new URL('../../../', import.meta.url);
await import(new URL('scripts/node3d.mjs', root));
// there is no canvas to paint on here: a picture is remembered by the first colour it is painted with, its ground
const element = document.createElement.bind(document);
document.createElement = (...args) => {
  const canvas = element(...args);
  const context = canvas.getContext();
  const paint = {};
  canvas.getContext = () =>
    new Proxy(context, {
      get: (t, k) =>
        k === 'fillRect'
          ? () => {
              canvas.ground ??= paint.fillStyle;
            }
          : k === 'fillStyle'
            ? paint.fillStyle
            : t[k],
      set: (t, k, v) => {
        if (k === 'fillStyle') paint.fillStyle = v;
        else t[k] = v;
        return true;
      },
    });
  return canvas;
};
const js = (name) => import(new URL(`game/js/${name}.js`, root));
const THREE = await import('three');
const { buildFlat3D } = await js('home3d');
const { makeFlatPlan } = await js('flatplan');
const { HOME_TOWER } = await js('homefootprint');
const { FLAT_DRESSING } = await js('akte1sets');
const { interiorProp, registeredProp } = await js('interiorprops3d');

const length = (a, b) => Math.hypot(b[0] - a[0], b[1] - a[1]);
const plan = makeFlatPlan();
const replaced = [...new Set(FLAT_DRESSING.map((e) => e.vervangt).filter(Boolean))];
const flat = buildFlat3D(
  {
    ...plan,
    walls: [],
    ox: 0,
    oy: 0,
    angle: 0,
    floorY: 0,
    tower: { w: length(HOME_TOWER[0], HOME_TOWER[2]), d: length(HOME_TOWER[2], HOME_TOWER[3]) },
  },
  new Set(replaced),
);

let parts = new Map();
const colour = new THREE.Color();
const point = new THREE.Vector3();

function add(part, mesh) {
  const geometry = mesh.geometry;
  const materials = [].concat(mesh.material);
  const position = geometry.attributes.position;
  const colours = geometry.attributes.color;
  const index = geometry.index;
  const count = index ? index.count : position.count;
  const groups = materials.length > 1 ? geometry.groups : [{ start: 0, count, materialIndex: 0 }];
  const out = parts.get(part) ?? parts.set(part, []).get(part);
  for (const group of groups) {
    const material = materials[group.materialIndex];
    const ground = material.map?.image?.ground;
    const unlit = material.isMeshBasicMaterial || material.emissiveIntensity === 0.9 ? 1 : 0;
    const alpha = material.transparent ? material.opacity : 1;
    for (let k = group.start; k < Math.min(count, group.start + group.count); k++) {
      const v = index ? index.getX(k) : k;
      point.fromBufferAttribute(position, v).applyMatrix4(mesh.matrixWorld);
      colour.copy(material.color);
      if (typeof ground === 'string') colour.multiply(new THREE.Color(ground));
      if (material.vertexColors && colours) colour.multiply(new THREE.Color().fromBufferAttribute(colours, v));
      const hex = colour.getHex(THREE.SRGBColorSpace);
      out.push([point.x, point.y, point.z, hex >> 16, (hex >> 8) & 255, hex & 255, Math.round(alpha * 255), unlit]);
    }
    // a face seen from inside (the walls of a room) or from both sides
    if (material.side === THREE.BackSide) turn(out, out.length - triangles(group, count), out.length);
    else if (material.side === THREE.DoubleSide) {
      const from = out.length - triangles(group, count);
      const copy = out.slice(from).map((v) => [...v]);
      out.push(...copy);
      turn(out, out.length - copy.length, out.length);
    }
  }
}

const triangles = (group, count) => Math.min(count, group.start + group.count) - group.start;
function turn(vertices, from, to) {
  for (let i = from; i + 2 < to; i += 3) [vertices[i + 1], vertices[i + 2]] = [vertices[i + 2], vertices[i + 1]];
}

function walk(object, part) {
  if (!object.visible) return;
  if (object === flat.userData.facade) part = 'facade';
  if (object.name === 'voordeur') part = 'door';
  if (object.isMesh) add(part, object);
  for (const child of object.children) walk(child, part);
}

flat.updateMatrixWorld(true);
walk(flat, 'base');
for (const e of FLAT_DRESSING.filter((x) => x.vervangt)) {
  const piece = e.prop
    ? registeredProp(e.id, { x: e.u, y: e.h, z: e.v, rot: e.rot, scale: e.scale || 1 })
    : interiorProp(e.id, { x: e.u, y: e.h, z: e.v, rot: e.rot, fit: e.fit, scale: e.scale, kleuren: e.kleuren });
  piece.updateMatrixWorld(true);
  walk(piece, `replace:${e.vervangt}`);
}

function write(file) {
  const chunks = [Buffer.from('GDEF')];
  const u32 = (v) => {
    const b = Buffer.alloc(4);
    b.writeUInt32LE(v);
    return b;
  };
  chunks.push(u32(parts.size));
  for (const [name, vertices] of parts) {
    chunks.push(Buffer.from([name.length]), Buffer.from(name), u32(vertices.length));
    const b = Buffer.alloc(vertices.length * 17);
    vertices.forEach((v, i) => {
      for (let n = 0; n < 3; n++) b.writeFloatLE(v[n], i * 17 + n * 4);
      for (let n = 3; n < 8; n++) b.writeUInt8(v[n], i * 17 + 12 + (n - 3));
    });
    chunks.push(b);
  }
  const data = zlib.gzipSync(Buffer.concat(chunks), { level: 9 });
  fs.writeFileSync(new URL(file, root), data);
  console.log(file, [...parts].map(([n, v]) => `${n}: ${v.length / 3}`).join(', '), `${Math.round(data.length / 1024)} kB`);
}

write('godot/data-src/home/flat.bin.gz');

const { buildKitchen } = await js('introkitchen3d');
const { buildOmaKitchen } = await js('omakeuken3d');
const { buildOffice, buildServerRoom } = await js('office3d');
const { buildLoket } = await js('loket3d');
const { buildRoom } = await js('rooms3d');
parts = new Map();
const sets = {
  keuken: buildKitchen,
  omakeuken: buildOmaKitchen,
  kantoor: buildOffice,
  serverkamer: buildServerRoom,
  loket: buildLoket,
  woonkamer: (x, y, z) => buildRoom('woonkamer', x, y, z),
};
for (const [name, build] of Object.entries(sets)) {
  const { group, reset } = build(0, 0, 0);
  // how a scene starts: the kitchen door open, no cups on the table
  reset?.();
  group.updateMatrixWorld(true);
  walk(group, name);
}
write('godot/data-src/cutscenes/sets.bin.gz');
