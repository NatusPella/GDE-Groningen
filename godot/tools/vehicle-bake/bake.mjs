// Bakes every vehicle of the JavaScript game into godot/data-src/vehicles/models.bin.gz: the builders of game/js run
// headlessly and their meshes are flattened to triangles with what the Godot shader needs (paint, surface, motion).
// Nothing is typed over, so a change in a JavaScript model comes across by baking again.
//
//   GDE_VENDOR_CACHE=<vendor-cache> node godot/tools/vehicle-bake/bake.mjs [--stats]
//
// Needs the vendored three.js of the desktop build (scripts/node3d.mjs); downloads nothing.
import fs from 'node:fs';
import zlib from 'node:zlib';

const root = new URL('../../../', import.meta.url);
await import(new URL('scripts/node3d.mjs', root));
const js = (name) => import(new URL(`game/js/${name}`, root));
const THREE = await import('three');
const { buildVehicleMesh } = await js('models3d_vehicles.js');
const { MODELLEN, catalogusModel } = await js('vehicle_catalog.js');
const { BOAT_KINDS } = await js('boattypes.js');
const { MOTORBIKE_MODELS, GEARED_MOPED_MODEL } = await js('motomodels.js');
const { doorsFor } = await js('vehicledoors.js');
const { TRAIN_TYPES } = await js('railway.js');
const { buildCar } = await js('railway3d.js');

// --- what to build ------------------------------------------------------------

const car = (name, len, wid, extra = {}) => ({ model: { name, len, wid, color: '#c7c9cc', ...extra } });
const bike = (len, wid, extra = {}, id = 1) => ({
  id,
  isBike: true,
  model: { name: 'bike', len, wid, color: '#1c1c1c', rider: '#2f5c8a', ...extra },
});
const scooter = (model) => ({ isScooter: true, model: { color: '#1a1a1a', rider: '#2f5c8a', ...model } });
const truck = (extra = {}, len = 8.5, wid = 2.5) => car('truck', len, wid, { color: '#d9d9d9', ...extra });
const semi = (vorm, len, wid = 2.5) => ({ model: { name: 'aanhanger', vorm, len, wid, color: '#e8e6e0' } });
const cart = (kar, len, wid) => ({ model: { name: 'aanhanger', kar, len, wid, color: '#eeeee8', lading: 'geen' } });

// key = vehicle id of the Godot register where there is one; otherwise an extra model of the JavaScript game
const specs = {
  escapade: { isHeroCar: true, model: { name: 'escort', len: 4.0, wid: 1.65, color: '#a11f1f' } },
  mug: car('hatch', 3.8, 1.7),
  knakker: car('hatch', 3.8, 1.7),
  pienter: car('hatch', 3.8, 1.7),
  roestbak: car('hatch', 3.7, 1.65, { rusty: true }),
  elektrisch: car('hatch', 4.0, 1.75, { electric: true }),
  tokkie: car('hatch', 3.8, 1.72, { tokkie: true }),
  statig: car('sedan', 4.3, 1.8),
  kanselier: car('sedan', 4.3, 1.8),
  regent: car('sedan', 4.3, 1.8),
  koopman: car('wagon', 4.5, 1.8),
  stationair: car('wagon', 4.5, 1.8),
  landjonker: car('suv', 4.7, 1.95),
  borgheer: car('suv', 4.7, 1.95),
  laadbak: car('pickup', 5.2, 1.95),
  akkerbaas: car('pickup', 5.2, 1.95),
  wervelwind: car('sport', 4.1, 1.85, { qcar: 'sport' }),
  raket: car('sport', 4.1, 1.85, { qcar: 'sport2' }),
  taxi: car('taxi', 4.6, 1.8, { color: '#1b1c1f' }),
  klusbus: car('van', 5.0, 2.0),
  pakezel: car('van', 5.0, 2.0),
  bezorgbus: car('van', 5.0, 2.0, { livery: 'pakket' }),
  nieuwsbus: car('van', 5.0, 2.0, { livery: 'nieuws' }),
  wendbus: car('van', 4.4, 1.85),
  'klusbus-ladders': car('van', 5.0, 2.0, { klus: true }),
  poen: car('cashvan', 5.2, 2.0),
  ambulance: { isAmbulance: true, model: { name: 'ambulance', len: 5.6, wid: 2.0, color: '#f1d21c' } },
  politie: { isPolice: true, model: { name: 'police', len: 4.3, wid: 1.8, color: '#1c1c1c' } },
  quad: car('quad', 2.1, 1.2, { color: '#b8322a' }),
  trekkerlimo: car('trekkerlimo', 5.6, 2.0, { color: '#1b1c1f' }),
  fjordfrituur: car('foodtruck', 5.4, 2.1, { color: '#2f6fb0' }),
  bakwagen: truck({}, 7.2, 2.35),
  sjouwer: truck({}, 7.2, 2.35),
  tankwagen: truck({ tank: true, livery: 'usmemvet', color: '#1d4f9c' }, 7.2, 2.35),
  verhuiswagen: truck({ vorm: 'verhuis' }, 8.8, 2.5),
  'truck-vuilnis': truck({ vorm: 'vuilnis' }, 8.6),
  'truck-brandweer': truck({ vorm: 'brandweer' }, 8.8),
  'truck-container': truck({ vorm: 'container' }, 8.8),
  vrachttrekker: truck({ vorm: 'oplegger', trailer: 9.5 }, 6.4),
  'vrachttrekker-slaap': truck({ vorm: 'oplegger', trailer: 9.5, cab: 1 }, 6.4),
  'vrachttrekker-drieas': truck({ vorm: 'oplegger', trailer: 9.5, cab: 2 }, 6.4),
  oplegger: semi('oplegger', 11.9),
  koeloplegger: semi('koeloplegger', 12.8, 2.55),
  zeiloplegger: semi('zeiloplegger', 13.6, 2.55),
  tankoplegger: semi('tankoplegger', 11.9),
  dieplader: semi('dieploplegger', 11.9),
  bagagekar: cart('bagage', 2.4, 1.4),
  'aanhanger-gesloten': cart('gesloten', 3.2, 1.8),
  caravan: cart('caravan', 4.6, 2.1),
  boottrailer: cart('boot', 4.4, 1.9),
  paardentrailer: cart('paard', 3.6, 1.9),
  trekker: car('tractor', 4.3, 2.3, { color: '#3f7d3a' }),
  'trekker-klein': car('tractor', 3.9, 2.1, { color: '#c8782a' }),
  'trekker-groot': car('tractor', 4.3, 2.3, { color: '#2f6fa8' }),
  maaidorser: car('maaidorser', 7.4, 3.3, { color: '#c43d2b' }),
  laadmachine: car('laadmachine', 3.4, 1.8, { color: '#e0a92b' }),
  bietenrooier: car('bietenrooier', 10.2, 3.0, { color: '#3f7d3a' }),
  stadsbus: {
    isBus: true,
    model: { name: 'bus', len: 11.2, wid: 2.55, trailer: 6.8, color: '#132a44', stripe: '#3fc6d4', accent: '#e8e6de' },
  },
  midibus: { isBus: true, model: { name: 'midibus', len: 8.4, wid: 2.3, color: '#132a44' } },
  streekbus: {
    isBus: true,
    model: { name: 'bus', solo: true, len: 12, wid: 2.55, color: '#1f2a3a', stripe: '#4fd6c4', accent: '#e8e4d8' },
  },
  omafiets: bike(1.75, 0.5),
  stadsfiets: bike(1.75, 0.5, { color: '#2b2b2b' }, 2),
  transportfiets: bike(1.9, 0.55, { color: '#444444' }, 3),
  barrel: bike(1.75, 0.5, { old: true }),
  herenfiets: bike(1.85, 0.5, { stijl: 'heren', color: '#17301f' }),
  racefiets: bike(1.75, 0.5, { stijl: 'race', color: '#a3473f' }),
  mtb: bike(1.8, 0.55, { stijl: 'mtb' }),
  bakfiets: bike(2.55, 0.72, { cargo: true, color: '#2f4a3a' }),
  fatbike: bike(1.95, 0.62, { fat: true, color: '#20221f' }),
  bezorgfiets: bike(1.8, 0.5, { delivery: 'x', bag: '#9bd630', bagTrim: '#2b3a12', color: '#23262a' }),
  brommer: scooter({ name: 'scooter', len: 1.15, wid: 0.42, color: '#c94b3a' }),
  deelstep: scooter({ name: 'scooter', len: 1.1, wid: 0.4 }),
  snorscooter: scooter({ name: 'scooter', moped: true, len: 1.7, wid: 0.62, color: '#e6e1d6' }),
  pruttelaar: scooter({ ...GEARED_MOPED_MODEL }),
  stormvogel: scooter({ ...MOTORBIKE_MODELS.sport }),
  knetter: scooter({ ...MOTORBIKE_MODELS.naked }),
  klassieker: scooter({ ...MOTORBIKE_MODELS.old }),
  dwarsligger: scooter({ ...MOTORBIKE_MODELS.enduro }),
  landloper: scooter({ ...MOTORBIKE_MODELS.toer }),
  politieboot: { isBoat: true, isPolice: true, model: { ...BOAT_KINDS.sloep, color: '#e8e6e0' } },
  kist: { isPlane: true, model: { name: 'plane', len: 8, wid: 10.6, color: '#e9e4d3' } },
  zweefvliegtuig: { isPlane: true, isGlider: true, model: { name: 'glider', len: 7.4, wid: 15, color: '#f3f0e6' } },
  wiekenwubbo: { isHeli: true, model: { name: 'heli', len: 8.8, wid: 2.1, color: '#c94b3a' } },
};
// the boats of the register, then every other boat of the JavaScript game
const boatIds = { bijboot: 'dinghy', rondvaartboot: 'rondvaart' };
const boats = [
  'kano',
  'kajak',
  'waterfiets',
  'bijboot',
  'rubberboot',
  'sloep',
  'roeiboot',
  'zeilboot',
  'watertaxi',
  'kajuitboot',
  'rondvaartboot',
];
for (const id of boats) specs[id] = { isBoat: true, model: { ...BOAT_KINDS[boatIds[id] || id] } };
const used = new Set(boats.map((id) => boatIds[id] || id));
for (const [id, model] of Object.entries(BOAT_KINDS))
  if (!used.has(id)) specs[`boot-${id}`] = { isBoat: true, model: { ...model } };
// the catalogue: new and old generation of every model
for (const m of MODELLEN)
  for (const old of [false, true]) {
    const model = catalogusModel(m.id, { oud: old, bouwjaar: old ? m.bouw[0] - 2 : m.bouw[1] - 2 });
    // two names the Godot register also has: its sjouwer is a lorry, its nachtbraker is this catalogue taxi
    const key = m.id === 'sjouwer' ? 'cat-sjouwer' : m.id;
    specs[old ? `${key}-oud` : key] = { model, isPolice: m.klasse === 'politie' };
  }

// --- flattening ----------------------------------------------------------------

// the order of Surface and Motion in MeshBuilder.cs
const S = {
  paint: 0,
  matte: 1,
  glass: 2,
  head: 3,
  tail: 4,
  left: 5,
  right: 6,
  beaconA: 7,
  beaconB: 8,
  lit: 9,
  nav: 10,
  sign: 11,
  chrome: 12,
};
const M = {
  still: 0,
  wheel: 1,
  steered: 2,
  rotorUp: 3,
  rotorForward: 4,
  leg: 5,
  arm: 6,
  bucket: 7,
  pedalLeft: 8,
  pedalRight: 9,
  bumper: 10,
  crank: 11,
};
const byHex = new Map([
  [0xf2efe4, S.head],
  [0xf2ead2, S.nav],
  [0xff2a1a, S.nav],
  [0x26ff5a, S.nav],
  [0xa3211b, S.tail],
  [0xd8452f, S.tail],
  [0xfa3226, S.tail],
  [0xd74042, S.nav],
  [0x2ed05a, S.nav],
  [0xd9822b, 'indicator'],
  [0x2f6bff, 'beacon'],
  [0x1d55ff, 'beacon'],
  [0xb9bcbf, S.chrome],
  [0x9ea2a6, S.chrome],
]);
const stats = new Map();
const textured = new Set();

const srgb = (x) =>
  Math.max(0, Math.min(255, Math.round(255 * (x <= 0.0031308 ? x * 12.92 : 1.055 * x ** (1 / 2.4) - 0.055))));

// every visible mesh below `group` as triangles { p: [9 numbers, JS axes], c: [r, g, b, a], basic, motion, pivot }
function flatten(group, { far = false, rider = false, key = '' } = {}) {
  group.updateMatrixWorld(true);
  const ud = group.userData;
  const motion = new Map(); // object -> [motion, pivot]
  const tag = (o, kind) => {
    if (o) motion.set(o, [kind, o.getWorldPosition(new THREE.Vector3())]);
  };
  for (const g of [group, ud.busRear].filter(Boolean)) {
    for (const w of g.userData.wheels || []) tag(w, (g.userData.frontWheels || []).includes(w) ? M.steered : M.wheel);
  }
  if (ud.heli) {
    tag(ud.heli.rotor, M.rotorUp);
    tag(ud.heli.tail, M.wheel);
  }
  if (ud.prop) tag(ud.prop, M.rotorForward);
  if (ud.riderLegs) {
    tag(ud.riderLegs.legs[0], M.pedalLeft);
    tag(ud.riderLegs.legs[1], M.pedalRight);
  }
  if (ud.crank) tag(ud.crank, M.crank);
  if (ud.zetArm) {
    ud.zetArm(0, 0);
    group.traverse((o) => {
      // the arm and, inside it, the bucket: the only nested groups of the loader
      if (o.isGroup && o !== group && o.parent.isMesh) {
        tag(o, M.arm);
        for (const c of o.children) if (c.isGroup) tag(c, M.bucket);
      }
    });
  }
  // the parts a crash knocks off, numbered as the bits of LooseParts in the Godot port: the shader drops them
  const partOf = new Map();
  const PART = { grille: 1, spiegels: 2, uitlaat: 4 };
  for (const [id, n] of Object.entries(PART)) if (ud.loose?.[id]) partOf.set(ud.loose[id], n);
  if (ud.loose?.sierdoppen)
    group.traverse((o) => {
      if (o.isMesh && o.geometry.parameters?.height === 0.03 && motion.has(o.parent)) partOf.set(o, 3);
    });
  // the leaves of the bus doors: part 5, with the way each leaf slides as its pivot
  const leaves = new Map(); // object -> pair middles along the bus
  group.traverse((o) => {
    if (o.name !== 'deurenDicht') return;
    const rects = o.parent.parent.userData.gatRects || group.userData.gatRects || {};
    // bus doors only: a car cuts its own doors out too
    if (!Object.keys(rects).every((id) => /^d\d[ab]$/.test(id)) || !Object.keys(rects).length) return;
    const pairs = {};
    for (const [id, r] of Object.entries(rects)) {
      const key = id.slice(0, -1);
      pairs[key] ||= [];
      pairs[key].push((r[0] + r[2]) / 2);
    }
    const middles = Object.values(pairs).map((xs) => xs.reduce((a, b) => a + b, 0) / xs.length);
    partOf.set(o, 5);
    leaves.set(o, middles);
  });
  const simple = new Set();
  if (far)
    group.traverse((o) => {
      if (o.isMesh && (o.name === 'lod1' || /^lod:.*:1$/.test(o.name))) simple.add(o);
    });
  // the central system keeps a whole light version in lod:...:1 meshes; a heavy vehicle in lod1 meshes, wheels included
  const central = [...simple].some((o) => o.name !== 'lod1');
  const tris = [];
  const walk = (o, inherited, within = 0) => {
    if ((o === ud.riderMesh || o.userData.metRijder) && !rider) return;
    const jockey = group.userData.cart && o.isMesh && Math.abs(o.position.x + 0.35) < 1e-6;
    const own =
      motion.get(o) || (o.userData.steunpoot || jockey ? [M.leg, o.getWorldPosition(new THREE.Vector3())] : inherited);
    const lod = o.name.startsWith('lod');
    const part = partOf.get(o) || within;
    let take = o.isMesh && (far && simple.size ? simple.has(o) : !lod && o.visible);
    // rotors and propellers have no light version of their own
    if (far && simple.size && !central && !take && own && own[0] >= M.rotorUp && o.isMesh) take = !lod && o.visible;
    if (take) {
      const from = tris.length;
      emit(o, own, tris, key);
      if (part) for (let i = from; i < tris.length; i++) tris[i].part = part;
      if (leaves.has(o))
        for (let i = from; i < tris.length; i++) {
          const x = (tris[i].p[0] + tris[i].p[3] + tris[i].p[6]) / 3;
          const middle = leaves.get(o).reduce((a, b) => (Math.abs(b - x) < Math.abs(a - x) ? b : a));
          tris[i].pivot = new THREE.Vector3(x < middle ? -1 : 1, 0, 0);
        }
      for (let i = from, a = o; ud.riderMesh && a; a = a.parent)
        if (a === ud.riderMesh || a.userData.metRijder) {
          for (; i < tris.length; i++) tris[i].rider = true;
        }
    }
    for (const c of o.children) {
      if (c.isLOD || (!c.visible && !c.name.startsWith('lod'))) continue;
      walk(c, own, part);
    }
  };
  walk(group, undefined);
  return tris;
}

function emit(mesh, motion, out, key) {
  const g = mesh.geometry,
    pos = g.attributes.position;
  if (!pos) return;
  if (mesh.isSkinnedMesh) mesh.skeleton.update();
  const materials = [].concat(mesh.material);
  const total = g.index ? g.index.count : pos.count;
  const groups =
    Array.isArray(mesh.material) && g.groups.length ? g.groups : [{ start: 0, count: total, materialIndex: 0 }];
  const col = g.attributes.color;
  const v = new THREE.Vector3();
  const order = mesh.matrixWorld.determinant() < 0 ? [0, 2, 1] : [0, 1, 2];
  for (const gr of groups) {
    const m = materials[gr.materialIndex];
    // the level of detail system hides materials it is not showing, so a light version is taken whatever it says
    if (!m || (!m.visible && !mesh.name.startsWith('lod'))) continue;
    const plate = mesh.name === 'kenteken';
    if (m.map && !plate) {
      textured.add(`${key}:${mesh.name || '?'}`);
      continue;
    }
    const end = Math.min(gr.start + gr.count, total);
    for (let i = gr.start; i + 2 < end; i += 3) {
      const p = [];
      let c = null;
      for (const k of order) {
        const vi = g.index ? g.index.getX(i + k) : i + k;
        v.fromBufferAttribute(pos, vi);
        if (mesh.isSkinnedMesh) mesh.applyBoneTransform(vi, v);
        v.applyMatrix4(mesh.matrixWorld);
        p.push(v.x, v.y, v.z);
        if (c) continue;
        const vc = m.vertexColors && col ? [col.getX(vi), col.getY(vi), col.getZ(vi)] : [1, 1, 1];
        const mc = plate ? { r: 0.77, g: 0.51, b: 0.01 } : m.color || { r: 1, g: 1, b: 1 }; // the plate keeps its yellow
        c = [
          srgb(vc[0] * mc.r),
          srgb(vc[1] * mc.g),
          srgb(vc[2] * mc.b),
          m.transparent ? Math.round(255 * m.opacity) : 255,
        ];
      }
      out.push({
        p,
        c,
        basic: !!m.isMeshBasicMaterial,
        glass: !!m.transparent && !plate,
        motion: motion ? motion[0] : 0,
        pivot: motion ? motion[1] : null,
      });
    }
  }
}

// --- one model ---------------------------------------------------------------

function build(spec, paint) {
  const model = { ...spec.model };
  if (paint) model.color = paint;
  const group = buildVehicleMesh({ speed: 0, angle: 0, x: 0, y: 0, id: 1, ...spec, model });
  // some two wheelers of the JavaScript game do not say which child is the rider (the cargo bicycle, motorbikes,
  // classic mopeds): without that the puppet stays on the plain model, under the figure the Godot game draws
  if ((spec.isBike || spec.isScooter) && !group.userData.riderMesh) {
    group.userData.riderMesh = group.children.find((c) => c.userData.legL || c.userData.qRig);
  }
  if (model.kar) group.userData.cart = true;
  return group;
}

// Triangles of a model in the Godot frame (+Z forward, +X left), with paint found by building it in two paints.
function model(key, spec, options = {}) {
  const make = (paint) => flatten(options.group ? options.group(paint) : build(spec, paint), { ...options, key });
  const own = make(null),
    white = make('#ffffff'),
    black = make('#000000');
  const paintable = white.length === own.length && black.length === own.length;
  if (!paintable) console.warn(`${key}: paint changes the shape, baked in its own colour`);
  const swap = (x, y, z) => [-z, y, x];
  return own.map((t, i) => {
    let surface,
      color = t.c;
    const painted = paintable && !t.glass && white[i].c.some((x, k) => Math.abs(x - black[i].c[k]) > 8);
    if (t.glass) surface = S.glass;
    else if (painted) {
      surface = S.paint;
      color = [...white[i].c.slice(0, 3), 255];
    } else {
      if (t.basic) {
        const hex = (color[0] << 16) | (color[1] << 8) | color[2];
        stats.set(hex, (stats.get(hex) || 0) + 1);
      }
      let s = S.matte;
      for (const [h, kind] of byHex) {
        if (
          Math.abs((h >> 16) - color[0]) + Math.abs(((h >> 8) & 255) - color[1]) + Math.abs((h & 255) - color[2]) <=
          12
        ) {
          s = kind;
          break;
        } // the world palette nudges them
      }
      const right = t.p[2] + t.p[5] + t.p[8] > 0;
      surface =
        s === 'indicator'
          ? right
            ? S.right
            : S.left
          : s === 'beacon'
            ? t.basic
              ? right
                ? S.beaconB
                : S.beaconA
              : S.matte
            : s;
      if (surface === S.nav && !(spec.isBoat || spec.isPlane || spec.isHeli)) surface = S.matte;
    }
    const p = [];
    for (const k of [0, 2, 1]) p.push(...swap(t.p[k * 3], t.p[k * 3 + 1], t.p[k * 3 + 2])); // Godot: clockwise is front
    return {
      p,
      c: color,
      surface,
      rider: t.rider,
      part: t.part || 0,
      motion: t.motion,
      pivot: t.pivot ? swap(t.pivot.x, t.pivot.y, t.pivot.z) : [0, 0, 0],
    };
  });
}

// --- lettering ------------------------------------------------------------------

// The signs of the JavaScript game are canvas textures, which the pack leaves out. Here they are pixel letters laid on
// the body, part of the same mesh. Only invented names (game/js/models3d_vehicles.js).
const GLYPHS = {
  A: '01110 10001 10001 11111 10001 10001 10001',
  B: '11110 10001 11110 10001 10001 10001 11110',
  C: '01111 10000 10000 10000 10000 10000 01111',
  E: '11111 10000 11110 10000 10000 10000 11111',
  L: '10000 10000 10000 10000 10000 10000 11111',
  M: '10001 11011 10101 10101 10001 10001 10001',
  N: '10001 11001 10101 10011 10001 10001 10001',
  S: '01111 10000 01110 00001 00001 00001 11110',
  T: '11111 00100 00100 00100 00100 00100 00100',
  U: '10001 10001 10001 10001 10001 10001 01110',
  V: '10001 10001 10001 10001 10001 01010 00100',
  '&': '01100 10010 01100 01000 10101 10010 01101',
  1: '00100 01100 00100 00100 00100 00100 01110',
  2: '01110 10001 00001 00010 00100 01000 11111',
  ' ': '000 000 000 000 000 000 000',
};

// the outermost surface seen along an axis (0: sideways, 2: from behind), or null past the body
function reach(tris, axis, sign, u, v) {
  const across = axis === 0 ? 2 : 0;
  let best = null;
  for (const t of tris) {
    if (t.motion) continue;
    const at = (i, k) => t.p[i * 3 + k];
    const [au, av, bu, bv, cu, cv] = [at(0, across), at(0, 1), at(1, across), at(1, 1), at(2, across), at(2, 1)];
    const d = (bv - cv) * (au - cu) + (cu - bu) * (av - cv);
    if (Math.abs(d) < 1e-9) continue;
    const a = ((bv - cv) * (u - cu) + (cu - bu) * (v - cv)) / d,
      b = ((cv - av) * (u - cu) + (au - cu) * (v - cv)) / d;
    if (a < 0 || b < 0 || a + b > 1) continue;
    const depth = a * at(0, axis) + b * at(1, axis) + (1 - a - b) * at(2, axis);
    if (best === null || depth * sign > best * sign) best = depth;
  }
  return best;
}

// text centred on (mid, height) of a face; side 'left', 'right' or 'back' (+X is left, +Z forward)
function letters(tris, text, side, mid, height, width, colour) {
  const rows = [...text].map((c) => GLYPHS[c].split(' '));
  const columns = rows.reduce((n, g) => n + g[0].length + 1, -1);
  const px = width / columns;
  const [axis, sign, step] = side === 'left' ? [0, 1, -1] : side === 'right' ? [0, -1, 1] : [2, -1, -1];
  const out = [];
  let column = 0;
  for (const glyph of rows) {
    glyph.forEach((row, r) => {
      for (let from = 0; from < row.length; from++) {
        if (row[from] !== '1') continue;
        let to = from;
        while (row[to + 1] === '1') to++;
        const u = (c) => mid + step * (c * px - width / 2);
        const [u0, u1] = [u(column + from), u(column + to + 1)];
        const [v1, v0] = [height + (3.5 - r) * px, height + (2.5 - r) * px];
        const corner = (uu, vv) => {
          const hit = reach(tris, axis, sign, uu, vv);
          if (hit === null) return null;
          return axis === 0 ? [hit + sign * 0.015, vv, uu] : [uu, vv, hit + sign * 0.015];
        };
        const q = [corner(u0, v0), corner(u1, v0), corner(u1, v1), corner(u0, v1)];
        from = to;
        if (q.some((c) => !c)) continue;
        for (const [a, b, c] of [
          [q[0], q[1], q[2]],
          [q[0], q[2], q[3]],
        ]) {
          // front is where (c - a) x (b - a) points
          const e = c.map((x, i) => x - a[i]),
            f = b.map((x, i) => x - a[i]);
          const n = axis === 0 ? e[1] * f[2] - e[2] * f[1] : e[0] * f[1] - e[1] * f[0];
          out.push({
            p: n * sign > 0 ? [...a, ...b, ...c] : [...a, ...c, ...b],
            c: [...colour, 255],
            surface: S.matte,
            motion: 0,
            pivot: [0, 0, 0],
          });
        }
      }
    });
    column += glyph[0].length + 1;
  }
  return out;
}

const SIGNS = {
  ambulance: (t) => [
    ...['left', 'right'].flatMap((s) => letters(t, 'AMBULANCE', s, -0.95, 1.68, 2.4, [200, 16, 46])),
    ...letters(t, '112', 'back', 0, 1.62, 0.6, [200, 16, 46]),
    ...letters(t, 'AMBULANCE', 'back', 0, 1.3, 1.3, [200, 16, 46]),
  ],
  tankwagen: (t) => ['left', 'right'].flatMap((s) => letters(t, 'US MEM VET', s, -1.2, 1.75, 3.0, [244, 242, 236])),
  fjordfrituur: (t) => ['left', 'right'].flatMap((s) => letters(t, 'TAM & TES', s, -0.5, 2.0, 2.2, [31, 79, 143])),
};

// The front bumper of a road vehicle, so it can hang loose when the front is badly dented (the shader).
function markBumper(tris) {
  let front = -1e9;
  for (const t of tris) front = Math.max(front, t.p[2], t.p[5], t.p[8]);
  for (const t of tris) {
    const low = [1, 4, 7].every((i) => t.p[i] > 0.25 && t.p[i] < 0.8),
      ahead = [2, 5, 8].every((i) => t.p[i] > front - 0.22);
    if (low && ahead && !t.motion && t.surface !== S.glass) t.motion = M.bumper;
  }
}

// --- door cards ------------------------------------------------------------------

// What you see of a door through the window across: a card with an armrest and a handle just inside the skin. The rest
// of the inside (pillars, roof, floor) is the back of the shell itself (vehicle_lined.gdshader). Buses have none:
// their doors are glass leaves.
function doorCards(tris, spec) {
  const v = { ...spec, model: { ...spec.model } };
  if (v.isBus) return [];
  const out = [];
  // a box from its two extreme corners, faces outwards, clockwise as in front
  const box = (a, b, colour, surface = S.matte) => {
    const lo = a.map((x, i) => Math.min(x, b[i])),
      hi = a.map((x, i) => Math.max(x, b[i]));
    for (let axis = 0; axis < 3; axis++)
      for (const [at, sign] of [
        [lo[axis], -1],
        [hi[axis], 1],
      ]) {
        const [u, w] = [(axis + 1) % 3, (axis + 2) % 3];
        const q = [
          [lo[u], lo[w]],
          [hi[u], lo[w]],
          [hi[u], hi[w]],
          [lo[u], hi[w]],
        ].map(([x, y]) => {
          const p = [0, 0, 0];
          p[axis] = at;
          p[u] = x;
          p[w] = y;
          return p;
        });
        for (const [i, j, k] of [
          [0, 1, 2],
          [0, 2, 3],
        ]) {
          const [c0, c1, c2] = sign < 0 ? [q[i], q[j], q[k]] : [q[i], q[k], q[j]];
          out.push({ p: [...c0, ...c1, ...c2], c: [...colour, 255], surface, motion: 0, pivot: [0, 0, 0] });
        }
      }
  };
  for (const d of doorsFor(v)) {
    if (!d.side || !d.seat) continue;
    const side = -d.side, // +X is left here
      mid = d.x * v.model.len,
      half = d.w * 0.43;
    // the window line: the lowest glass of this door on this side
    let belt = d.y0 + d.h;
    for (const t of tris) {
      if (t.surface !== S.glass) continue;
      const z = (t.p[2] + t.p[5] + t.p[8]) / 3;
      if ((t.p[0] + t.p[3] + t.p[6]) * side < 0.9 || Math.abs(z - mid) > half) continue;
      belt = Math.min(belt, t.p[1], t.p[4], t.p[7]);
    }
    const top = belt - 0.02,
      bottom = d.y0 + 0.05;
    if (top - bottom < 0.2) continue;
    // the innermost of the skin where the card comes, so it never shows outside
    let skin = null;
    for (const z of [-0.8, 0, 0.8])
      for (const y of [bottom + 0.1, (bottom + top) / 2, top - 0.03]) {
        const hit = reach(tris, 0, side, mid + z * half, y);
        if (hit !== null && hit * side > 0.3 && (skin === null || hit * side < skin)) skin = hit * side;
      }
    if (skin === null) continue;
    const x = (inset) => side * (skin - inset);
    box([x(0.07), bottom, mid - half], [x(0.1), top, mid + half], [92, 98, 108]);
    // armrest and handle; the handle sits at the front, behind the hinge
    const arm = bottom + (top - bottom) * 0.62;
    box([x(0.1), arm - 0.03, mid - half * 0.55], [x(0.17), arm + 0.03, mid + half * 0.55], [36, 39, 44]);
    box([x(0.1), arm + 0.08, mid + half * 0.4], [x(0.125), arm + 0.11, mid + half * 0.72], [185, 188, 191], S.chrome);
  }
  return out;
}

// Road vehicles are drawn from both sides up close, so two faces on the same spot facing each other (decals, thin
// parts) would flicker: each moves a hair to its own front. Only those, so the skin keeps its shared corners.
function partPairs(tris) {
  const corners = (t) =>
    [0, 1, 2].map((i) =>
      t.p
        .slice(i * 3, i * 3 + 3)
        .map((x) => Math.round(x / SCALE))
        .join(','),
    );
  const sides = new Map();
  for (const t of tris) {
    if (t.surface === S.glass) continue;
    const c = corners(t),
      first = c.indexOf([...c].sort()[0]),
      way = [0, 1, 2].map((i) => c[(first + i) % 3]).join(';'),
      key = [...c].sort().join(';');
    (sides.get(key) || sides.set(key, []).get(key)).push([way, t]);
  }
  const apart = new Set(
    [...sides.values()]
      .filter((v) => v.some(([way]) => way !== v[0][0]))
      .flat()
      .map(([, t]) => t),
  );
  return tris.map((t) => {
    if (!apart.has(t)) return t;
    const [a, b, c] = [0, 1, 2].map((i) => t.p.slice(i * 3, i * 3 + 3));
    const e = c.map((x, i) => x - a[i]),
      f = b.map((x, i) => x - a[i]);
    const n = [e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]];
    const long = Math.hypot(...n) || 1;
    return { ...t, p: t.p.map((x, i) => x + (n[i % 3] / long) * SCALE * 1.5) };
  });
}

// --- a light version -------------------------------------------------------------

// For the models the JavaScript game has no light version of: corners in the same cell become one, and what collapses goes.
function simplify(tris, cell) {
  const points = new Map(),
    keys = [];
  for (const t of tris) {
    keys.push(
      [0, 1, 2].map((i) => {
        const p = t.p.slice(i * 3, i * 3 + 3),
          k = `${p.map((x) => Math.round(x / cell))}|${t.motion}|${t.part || 0}|${t.pivot}`;
        const sum = points.get(k) || points.set(k, [0, 0, 0, 0]).get(k);
        for (let j = 0; j < 3; j++) sum[j] += p[j];
        sum[3]++;
        return k;
      }),
    );
  }
  const seen = new Set();
  return tris.flatMap((t, i) => {
    const [a, b, c] = keys[i];
    if (a === b || b === c || a === c) return [];
    // the same three corners facing the same way once
    const turned = [
      [a, b, c],
      [b, c, a],
      [c, a, b],
    ]
      .map((x) => x.join(';'))
      .sort()[0];
    if (seen.has(turned)) return [];
    seen.add(turned);
    return [
      {
        ...t,
        p: keys[i].flatMap((k) => {
          const s = points.get(k);
          return [s[0] / s[3], s[1] / s[3], s[2] / s[3]];
        }),
      },
    ];
  });
}

// --- output --------------------------------------------------------------------

const SCALE = 0.004; // m per unit of the 16 bit positions: 131 m either way, longer than any ship
const STRIDE = 26;
const blobs = [],
  seen = new Map(),
  pivots = [[0, 0, 0]],
  pivotIds = new Map([['0,0,0', 0]]);
const pivotId = (p) => {
  const q = p.map((x) => Math.round(x * 1000) / 1000 + 0),
    k = q.join(',');
  if (!pivotIds.has(k)) {
    pivotIds.set(k, pivots.length);
    pivots.push(q);
  }
  return pivotIds.get(k);
};
function blob(tris) {
  const b = Buffer.alloc(tris.length * STRIDE);
  let o = 0;
  for (const t of tris) {
    for (const x of t.p) {
      b.writeInt16LE(Math.round(x / SCALE), o);
      o += 2;
    }
    for (const x of t.c) b[o++] = x;
    b[o++] = t.surface;
    b[o++] = t.motion + 16 * (t.part || 0);
    b.writeUInt16LE(pivotId(t.pivot), o);
    o += 2;
  }
  const k = b.toString('base64');
  if (!seen.has(k)) {
    seen.set(k, blobs.length);
    blobs.push(b);
  }
  return seen.get(k);
}
const shift = (tris, dz) =>
  tris.map((t) => ({
    ...t,
    p: t.p.map((x, i) => (i % 3 === 2 ? x + dz : x)),
    pivot: [t.pivot[0], t.pivot[1], t.pivot[2] + dz],
  }));

const models = {};
const failed = [];
function add(key, spec, options = {}, extra = {}) {
  try {
    const two = !!(spec.isBike || spec.isScooter);
    let near = model(key, spec, options),
      far = model(key, spec, { ...options, far: true });
    const rider = two ? model(key, spec, { ...options, rider: true }) : null;
    if (SIGNS[key]) {
      const sign = SIGNS[key](near);
      near = near.concat(sign);
      if (far !== near) far = far.concat(sign);
    }
    if (
      !spec.isBike &&
      !spec.isScooter &&
      !spec.isBoat &&
      !spec.isPlane &&
      !spec.isHeli &&
      !options.group &&
      !spec.model.kar &&
      spec.model.name !== 'aanhanger'
    ) {
      markBumper(near);
      markBumper(far);
    }
    // The inside of a truck cab is a box whose side walls stand between the side window and the driver: the shell is
    // lined by the shader (vehicle_lined), so those two walls go and whoever sits there is seen.
    if (spec.model.name === 'truck') {
      const wall = spec.model.wid / 2 - 0.17;
      const open = (t) =>
        !(
          t.surface !== S.glass &&
          [t.p[0], t.p[3], t.p[6]].every((x) => Math.abs(Math.abs(x) - wall) < 0.02 && Math.abs(x - t.p[0]) < 0.001) &&
          Math.max(t.p[1], t.p[4], t.p[7]) > 2.2 &&
          Math.max(t.p[1], t.p[4], t.p[7]) - Math.min(t.p[1], t.p[4], t.p[7]) > 1
        );
      near = near.filter(open);
      far = far.filter(open);
    }
    // motorbikes, trailers and trains have no light version of their own
    const cell = two ? 0.09 : 0.28;
    const plain = near.length > 500 && far.length > near.length * 0.8;
    if (plain) far = simplify(near, cell);
    if (!two && !spec.isBoat && !spec.isPlane && !spec.isHeli && !spec.model.kar && spec.model.name !== 'aanhanger')
      near = partPairs(near.concat(doorCards(near, spec)));
    if (spec.model.kar) {
      // a cart's origin is its (first) axle, as the simulation has it
      const dz = -Math.max(...near.filter((t) => t.motion === M.wheel).map((t) => t.pivot[2]));
      near = shift(near, dz);
      far = shift(far, dz);
    }
    const wheel = options.group ? 0.45 : build(spec, null).userData.wheelRadius || 0.32;
    models[key] = { near: blob(near), far: blob(far), wheel, ...extra };
    if (rider) {
      models[key].rider = blob(rider);
      const person = rider.filter((t) => t.rider);
      models[key].riderFar = blob(far.concat(person.length > 500 ? simplify(person, cell) : person));
    }
  } catch (e) {
    failed.push(`${key}: ${e.stack.split('\n').slice(0, 3).join(' ')}`);
  }
}

// the tractor unit is the lorry without its trailer
const tractorUnit = (spec) => ({
  group: (paint) => {
    const g = build(spec, paint),
      rear = g.userData.busRear;
    rear.parent.remove(rear);
    g.userData.wheels = g.userData.wheels.filter((w) => !rear.userData.wheels.includes(w));
    delete g.userData.busRear;
    return g;
  },
});
// the articulated city bus in its two units; the rear one with its origin in its own middle, the joint at its front
const rearUnit = (spec) => ({
  group: (paint) => {
    const g = build(spec, paint),
      rear = g.userData.busRear;
    rear.parent.remove(rear);
    rear.position.set(spec.model.trailer / 2, 0, 0);
    rear.rotation.set(0, 0, 0);
    rear.userData.wheels ||= [];
    return rear;
  },
});
for (const [key, spec] of Object.entries(specs))
  add(key, spec, key.startsWith('vrachttrekker') || key === 'stadsbus' ? tractorUnit(spec) : {});
add('stadsbus-achter', specs.stadsbus, rearUnit(specs.stadsbus));

// the jets and gliders high over the city are the plane without its propeller (ambientaircraft3d.js)
add('overvlieger', specs.kist, {
  group: (paint) => {
    const g = build(specs.kist, paint);
    g.userData.prop.parent.remove(g.userData.prop);
    delete g.userData.prop;
    return g;
  },
});

// the police horse with its rider, in every coat the force rides (policemounts.js)
const { buildHorseMesh } = await js('countryside.js');
(await js('models3d_vehicles.js')).setHorseMeshBuilder(buildHorseMesh);
for (const coat of [0, 3, 1]) {
  add(
    coat ? `politiepaard-${coat}` : 'politiepaard',
    {
      isBike: true,
      _mount: 'horse',
      model: { name: 'horse', len: 2.4, wid: 0.75, color: '#6b3f22', rider: '#1c3fae', coat },
    },
    {
      group: (paint) => {
        const g = build(
          {
            _mount: 'horse',
            model: { name: 'horse', len: 2.4, wid: 0.75, color: paint || '#6b3f22', rider: '#1c3fae', coat },
          },
          paint,
        );
        // the officer (added last) is a rider like any other: the plain model is the horse alone
        g.userData.riderMesh = g.children[g.children.length - 1];
        return g;
      },
    },
  );
}
// the hot air balloon (skyprops3d.js), without the flame: that only shows while the burner is on
const { buildBalloonWarmup } = await js('skyprops3d.js');
for (const [i, seed] of [7, 11, 23].entries()) {
  add(
    `luchtballon-${i}`,
    { model: { name: 'balloon' } },
    {
      group: () => {
        const g = buildBalloonWarmup(seed);
        g.traverse((o) => {
          if (o.isMesh && o.material.opacity === 0) o.visible = false;
        });
        return g;
      },
    },
  );
}

// rail carriages: every segment of every train type, long side along Z. The goods train and the museum steam train of
// the story are not exported by railway.js, so their table is read from its source.
const railSource = fs.readFileSync(new URL('game/js/railway.js', root), 'utf8');
const literal = (name) => railSource.match(new RegExp(`const ${name} = ([\\[{][\\s\\S]*?\\n[\\]}]);`))[1];
const gtw = Function(`return (${literal('GTW_SEGMENTS')})`)();
const missionTrains = Function('GTW_SEGMENTS', `return (${literal('MISSION_TRAIN_TYPES')})`)(gtw);
for (const [type, cfg] of Object.entries({ ...TRAIN_TYPES, ...missionTrains })) {
  for (const seg of cfg.segments) {
    const key = `trein-${type}-${seg.kind}${seg.cab === 1 ? '-kop' : seg.cab === -1 ? '-staart' : ''}`;
    // the windscreen of a cab is opaque in the JavaScript game; here it is glass, with the driver behind it
    const carriage = () => {
      const g = buildCar(cfg, seg);
      if (seg.cab)
        g.traverse((o) => {
          if (!o.isMesh || o.material.transparent || o.material.emissive?.getHex() !== 0xffe2a8) return;
          o.material = o.material.clone();
          Object.assign(o.material, { transparent: true, opacity: 0.4 });
        });
      return g;
    };
    if (!models[key]) add(key, { model: { name: 'train' } }, { group: carriage }, { length: seg.len });
  }
}

const header = Buffer.from(
  JSON.stringify({ scale: SCALE, pivots, blobs: blobs.map((b) => b.length / STRIDE), models }),
);
const size = Buffer.alloc(4);
size.writeUInt32LE(header.length);
const all = Buffer.concat([size, header, ...blobs]);
const out = new URL('godot/data-src/vehicles/models.bin.gz', root);
fs.writeFileSync(out, zlib.gzipSync(all, { level: 9 }));

console.log(
  `${Object.keys(models).length} models, ${blobs.length} unique meshes, ${(all.length / 1e6).toFixed(1)} MB, ${(fs.statSync(out).size / 1e6).toFixed(2)} MB packed`,
);
if (failed.length) console.log('FAILED\n  ' + failed.join('\n  '));
if (process.argv.includes('--stats')) {
  console.log('textured meshes left out:', [...textured].join(' '));
  console.log(
    'lamp colours:',
    [...stats]
      .sort((a, b) => b[1] - a[1])
      .map(([h, n]) => `${h.toString(16).padStart(6, '0')}:${n}`)
      .join(' '),
  );
  console.log(
    Object.entries(models)
      .map(([k, m]) => {
        const lo = [1e9, 1e9, 1e9],
          hi = [-1e9, -1e9, -1e9];
        const b = blobs[m.near];
        for (let o = 0; o < b.length; o += STRIDE)
          for (let i = 0; i < 9; i++) {
            const x = b.readInt16LE(o + i * 2) * SCALE;
            lo[i % 3] = Math.min(lo[i % 3], x);
            hi[i % 3] = Math.max(hi[i % 3], x);
          }
        return `${k} ${b.length / STRIDE}/${blobs[m.far].length / STRIDE} ${[0, 1, 2].map((i) => `${lo[i].toFixed(1)}..${hi[i].toFixed(1)}`).join(' ')}`;
      })
      .join('\n'),
  );
}
process.exit(0);
