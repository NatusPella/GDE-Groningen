// Bakes every garment of the JavaScript game into godot/data-src/wardrobe/figures.bin.gz: the builders of game/js
// (modularlooks.js, modularwear.js, kledingvolume.js, outfitdetail.js, handprops.js, missionstory.js) run headlessly on
// the two rigs of game/models/mensen and their meshes are written down. Nothing is typed over, so a change in a
// JavaScript garment comes across by baking again.
//
//   GDE_VENDOR_CACHE=<vendor-cache> node godot/tools/wardrobe-bake/bake.mjs
//
// Needs the vendored three.js of the desktop build (scripts/node3d.mjs); downloads nothing.
//
// File: "GDEW", uint32 header length, JSON header, mesh blob (all gzipped). A mesh is int16 positions (bind space,
// header.scale), uint8 bone0, bone1, weight of bone1, one pad byte, uint16 colour group, then uint16 or uint32 indices.
// A colour group is [flag, colour per variant]: flag 0 fixed colour, 1 shade of the skin, 2 shade of the hair
// (128 = unchanged), 3/4 underwear of the upper/lower body (skin when a bikini is worn), 5 held in the hand.
import fs from 'node:fs';
import zlib from 'node:zlib';
import crypto from 'node:crypto';

const root = new URL('../../../', import.meta.url);
await import(new URL('scripts/node3d.mjs', root));
const js = (name) => import(new URL(`game/js/${name}.js`, root));
const THREE = await import('three');
const M = await js('modularpeople');
const ML = await js('modularlooks');
const W = await js('modularwear');
const C = await js('clothing');
const D = await js('clothingdata');
const V = await js('volumedefs');
const Kit = await js('clothingkit');
const Props = await js('handprops');
const Story = await js('missionstory');
const People = await js('models3d_people');
const { HAIR_STYLE_IDS: STYLES } = await js('clothinghair');

for (const name of ['man', 'vrouw']) {
  M.registerModularRig(
    name,
    JSON.parse(fs.readFileSync(new URL(`game/models/mensen/${name}.json`, root))),
    fs.readFileSync(new URL(`game/models/mensen/${name}.bin`, root)),
  );
}
const partIds = M.modularPartIds();
// registerModularRig keeps its own table; the context needs it, so take it from a built person
const rigs = {};
for (const name of ['man', 'vrouw']) {
  rigs[name] = M.buildModularFromAppearance({
    variant: name === 'vrouw' ? 'female' : 'male',
    skin: 0xd9a47a,
    seed: 1,
    noWear: true,
  }).userData.qRig;
}

const SKIN = 0xd9a47a,
  SKIN2 = 0x6e4a32,
  HAIR = 0x8a5a2a,
  HAIR2 = 0x30a0f0;
const VOLUME_LEVELS = [1, -1, -2],
  DETAIL_LEVELS = [1, 0, 0];
const POS_SCALE = 1 / 8192;

const appearance = (worn, rig, extra = {}) => ({
  ...C.outfitToLook(worn),
  variant: rig === 'vrouw' ? 'female' : 'male',
  skin: SKIN,
  hair: HAIR,
  seed: 1,
  ...extra,
});
const lookOf = (app) => ML.lookFromAppearance(app, partIds);
const contextOf = (look) =>
  M.wearContext(rigs[look.rig], look, rigs[look.rig].man.parts.find((q) => q.id === look.parts.hoofd).face);

// --- meshes ------------------------------------------------------------------------------------------
const blobs = [],
  known = new Map(),
  meshes = [];
let blobSize = 0;
const emptyRaw = () => ({ pos: [], bone: [], bone2: [], w2: [], group: [], idx: [] });
function store(raw) {
  const n = raw.group.length;
  if (!n || !raw.idx.length) return -1;
  const vertex = Buffer.alloc(n * 12);
  for (let i = 0; i < n; i++) {
    for (let k = 0; k < 3; k++) {
      const q = Math.round(raw.pos[i * 3 + k] / POS_SCALE);
      if (Math.abs(q) > 32767) throw new Error(`position out of range: ${raw.pos[i * 3 + k]}`);
      vertex.writeInt16LE(q, i * 12 + k * 2);
    }
    vertex[i * 12 + 6] = raw.bone[i];
    vertex[i * 12 + 7] = raw.bone2[i] >= 0 ? raw.bone2[i] : 0;
    vertex[i * 12 + 8] = raw.bone2[i] >= 0 ? raw.w2[i] : 0;
    vertex.writeUInt16LE(raw.group[i], i * 12 + 10);
  }
  const wide = n > 65535,
    index = Buffer.alloc(raw.idx.length * (wide ? 4 : 2));
  raw.idx.forEach((v, i) => {
    wide ? index.writeUInt32LE(v, i * 4) : index.writeUInt16LE(v, i * 2);
  });
  const data = Buffer.concat([vertex, index]);
  const hash = crypto.createHash('sha1').update(data).digest('hex');
  let at = known.get(hash);
  if (at === undefined) {
    at = meshes.length;
    meshes.push([blobSize, n, raw.idx.length]);
    const pad = (4 - (data.length % 4)) % 4;
    blobs.push(data, Buffer.alloc(pad));
    blobSize += data.length + pad;
    known.set(hash, at);
  }
  return at;
}

// Colour groups: vertices with the same colour (and flag) in every variant share a group.
function grouper() {
  const groups = [],
    at = new Map();
  return {
    groups,
    of(flag, colors) {
      const key = flag + ':' + colors.join(',');
      let g = at.get(key);
      if (g === undefined) {
        g = groups.length;
        groups.push([flag, ...colors]);
        at.set(key, g);
      }
      return g;
    },
  };
}

// The wear pieces of one build appended to one raw mesh; group(part, vertex) gives the colour group.
function append(raw, parts, group) {
  parts.forEach((w, part) => {
    const base = raw.group.length,
      n = w.pos.length / 3;
    for (let k = 0; k < n; k++) {
      raw.pos.push(w.pos[k * 3], w.pos[k * 3 + 1], w.pos[k * 3 + 2]);
      raw.bone.push(w.bone[k]);
      raw.bone2.push(w.bone2 ? w.bone2[k] : -1);
      raw.w2.push(w.w2 ? Math.round(w.w2[k]) : 0);
      raw.group.push(group(part, k));
    }
    for (const ix of w.idx) raw.idx.push(base + ix);
  });
}

const sameShape = (a, b) =>
  a.length === b.length && a.every((w, i) => w.pos.length === b[i].pos.length && w.idx.length === b[i].idx.length);
const channel = (hex) => [(hex >> 16) & 255, (hex >> 8) & 255, hex & 255];
// how much darker or lighter than the colour that went in (128 = the same)
const shadeOf = (out, into) => {
  const a = channel(out),
    b = channel(into);
  return Math.max(0, Math.min(255, Math.round(((a[0] + a[1] + a[2]) / Math.max(1, b[0] + b[1] + b[2])) * 128)));
};

// --- one garment: which wear pieces belong to it -----------------------------------------------------
// The volume cap of the JavaScript game hangs its button and two seam strips in the air above the crown (they are
// placed for a taller dome than the cap has). Here they are left off and the button sits on the crown itself.
const BUTTON_BOX = [
  0, 1, 3, 0, 3, 2, 4, 6, 7, 4, 7, 5, 0, 4, 5, 0, 5, 1, 2, 3, 7, 2, 7, 6, 0, 2, 6, 0, 6, 4, 1, 5, 7, 1, 7, 3,
];
const darker = (hex) => (((hex >> 16) * 0.95) << 16) | ((((hex >> 8) & 255) * 0.95) << 8) | ((hex & 255) * 0.95);
function volumeWear(ctx, prm) {
  const loose = (e) => e[0] === 'hoed' && (e[1].knob || e[1].seams);
  const button = prm.pieces.find((e) => e[0] === 'hoed' && e[1].knob);
  const made = W.buildWear('kledingvolume', ctx, {
    ...prm,
    pieces: prm.pieces.map((e) => (loose(e) ? [e[0], { ...e[1], knob: false, seams: false }, e[2]] : e)),
  });
  if (!made || !made.idx.length) return [made];
  const f = ctx.cap,
    head = ctx.bone('Head').i;
  // the last ring of the dome of a cap lies under the one before it, a dent one looks into: lift it over the rim
  if (prm.pieces.some((e) => e[0] === 'hoed' && (e[1].type ?? 'pet') === 'pet')) {
    const over = (v, r) => Math.hypot(made.pos[v * 3] - f.cx, made.pos[v * 3 + 2] - f.zc) < r;
    let crown = -Infinity;
    for (let v = 0; v < made.pos.length / 3; v++) crown = Math.max(crown, made.pos[v * 3 + 1]);
    for (let v = 0; v < made.pos.length / 3; v++)
      if (over(v, 0.035) && made.pos[v * 3 + 1] > crown - 0.03) made.pos[v * 3 + 1] = crown + 0.005;
    // and the whole cap a size tighter and a little lower, so that it sits round the head instead of over it
    for (let v = 0; v < made.pos.length / 3; v++) {
      made.pos[v * 3] = f.cx + (made.pos[v * 3] - f.cx) * 0.94;
      made.pos[v * 3 + 1] -= 0.008;
      made.pos[v * 3 + 2] = f.zc + (made.pos[v * 3 + 2] - f.zc) * 0.94;
    }
  }
  if (!button) return [made];
  // the crown: the highest point over the middle of the head
  let top = -Infinity;
  for (let v = 0; v < made.pos.length / 3; v++)
    if (Math.hypot(made.pos[v * 3] - f.cx, made.pos[v * 3 + 2] - f.zc) < 0.02) top = Math.max(top, made.pos[v * 3 + 1]);
  if (!Number.isFinite(top)) return [made];
  const pos = [];
  for (let k = 0; k < 8; k++)
    pos.push(f.cx + (k & 4 ? 0.009 : -0.009), top + (k & 2 ? 0.007 : -0.004), f.zc + (k & 1 ? 0.009 : -0.009));
  const color = darker(button[1].color ?? 0x2b2f36);
  return [made, { pos, bone: Array(8).fill(head), col: Array(8).fill(color), idx: BUTTON_BOX }];
}

const COVER_MODEL = { top: 'torso', outer: 'torso', bottom: 'broek', shoes: 'schoen' };
function piecesOf(look, item, level, detailLevel) {
  if (!look.wear) return [];
  const ctx = contextOf(look);
  const out = [];
  const volume = (look.wearParams.kledingvolume && look.wearParams.kledingvolume.pieces) || [];
  let own = volume.filter((e) => e[2] === item.id);
  // a garment without its own volume model (a football shirt) wears the piece that covers its slot
  if (!own.length && COVER_MODEL[item.slot])
    own = volume.filter((e) => e[0] === COVER_MODEL[item.slot] || (item.slot === 'bottom' && e[0] === 'rok'));
  if (own.length) out.push(...volumeWear(ctx, { pieces: own, level }));
  for (const id of look.wear) {
    if (id === 'basislaag' || id === 'kledingvolume') continue;
    let prm = id === 'voetbalshirt' ? look.kit : look.wearParams[id];
    if (id === 'outfitdetail') {
      const detail = prm.detail.filter((e) => e[0].split('.')[0] === item.id);
      if (!detail.length) continue;
      const torso = own.filter((e) => e[0] === 'torso');
      prm = {
        detail,
        level: detailLevel,
        ...(torso.length ? { pieces: torso, lift: Math.max(0, ...torso.map((e) => e[1].ease ?? 0.016)) + 0.012 } : {}),
      };
    }
    out.push(W.buildWear(id, ctx, prm));
  }
  return out.filter((w) => w && w.idx.length);
}

// --- the pack head of every hair style -----------------------------------------------------------------
const headOf = {};
for (const rig of ['man', 'vrouw']) {
  headOf[rig] = Object.fromEntries(
    STYLES.map((style) => [style, lookOf(appearance({}, rig, { hairStyle: style })).parts.hoofd]),
  );
}
const headsOf = (rig) => [...new Set(Object.values(headOf[rig]))];
const styleForHead = (rig, head) => Object.keys(headOf[rig]).find((s) => headOf[rig][s] === head);

// --- clothes -------------------------------------------------------------------------------------------
const THICK = 0.03;
const topEase = (id) => {
  const v = V.volumeLook({ top: `${id}.${D.ITEM_BY_ID[id].colors[0]}` });
  return v ? (v[0][1].ease ?? 0) : 0;
};
const thickTops = D.ITEMS.filter((i) => i.slot === 'top' && topEase(i.id) >= THICK).map((i) => i.id);
const wideBottoms = D.ITEMS.filter((i) => {
  if (i.slot !== 'bottom') return false;
  const v = V.volumeLook({ bottom: `${i.id}.${i.colors[0]}`, outer: 'lange_jas.zwart' });
  return !!v && v.some((e) => e[0] === 'torso' && e[1].lowEase > 0.04);
}).map((i) => i.id);
const thickTop = thickTops[thickTops.length - 1],
  wideBottom = wideBottoms[0];

const BY_HEAD = new Set(['hat', 'glasses', 'face']);
const items = {};
const empty = (entry) =>
  !entry.meshes ||
  Object.values(entry.meshes).every((r) => Object.values(r).every((colors) => colors.every((l) => l[0] < 0)));

for (const item of D.ITEMS) {
  const groups = grouper();
  const entry = { slot: item.slot, colors: item.colors, meshes: {} };
  // the hat that pushes the hair of the head in (modularpeople.js squashHair)
  if (item.slot === 'hat') entry.cap = lookOf(appearance({ hat: `${item.id}.${item.colors[0]}` }, 'man')).cap;
  items[item.id] = entry;
  if (item.slot === 'prop') {
    const g = Props.itemGeometry(item.prop, 3, 'R');
    if (!g) continue;
    const pos = g.attributes.position.array,
      col = g.attributes.color.array,
      color = new THREE.Color();
    const raw = emptyRaw();
    for (let i = 0; i < pos.length / 3; i++) {
      const hex = color.setRGB(col[i * 3], col[i * 3 + 1], col[i * 3 + 2]).getHex();
      raw.pos.push(pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]);
      raw.bone.push(0);
      raw.bone2.push(-1);
      raw.w2.push(0);
      raw.group.push(
        groups.of(
          5,
          item.colors.map(() => hex),
        ),
      );
      raw.idx.push(i);
    }
    const at = store(raw);
    entry.hold = item.prop === 'rollator' ? 'ground' : item.prop === 'stok' ? 'stick' : 'hand';
    entry.groups = groups.groups;
    for (const rig of ['man', 'vrouw']) entry.meshes[rig] = { '': item.colors.map(() => [at, at, at]) };
    continue;
  }
  const volume = V.VOLUME_ITEMS[item.id];
  const longOuter = volume && volume[0] === 'torso' && (volume[1].hem ?? 0) < 0.05;
  const variants = item.slot !== 'outer' ? [''] : longOuter ? ['', 't', 'w', 'tw'] : ['', 't'];
  for (const rig of ['man', 'vrouw']) {
    entry.meshes[rig] = {};
    const heads = BY_HEAD.has(item.slot) ? headsOf(rig) : [null];
    for (const variant of variants)
      for (const head of heads) {
        const extra = head ? { hairStyle: styleForHead(rig, head) } : {};
        const lookFor = (color, more = {}) => {
          const worn = { [item.slot]: `${item.id}.${color}` };
          if (item.slot === 'outer') {
            worn.top = variant.includes('t') ? `${thickTop}.${D.ITEM_BY_ID[thickTop].colors[0]}` : 'tshirt.wit';
            if (variant.includes('w')) worn.bottom = `${wideBottom}.${D.ITEM_BY_ID[wideBottom].colors[0]}`;
          }
          return lookOf(appearance(worn, rig, { ...extra, ...more }));
        };
        const key = head ? `${variant}@${head}` : variant;
        VOLUME_LEVELS.forEach((level, l) => {
          const build = (color, more) => piecesOf(lookFor(color, more), item, level, DETAIL_LEVELS[l]);
          const perColor = item.colors.map((c) => build(c));
          // a builder may shape a light colour otherwise (a lace, a sole): colours of one shape share a mesh
          const shapes = [];
          perColor.forEach((parts, c) => {
            const same = shapes.find((s) => sameShape(perColor[s[0]], parts));
            if (same) same.push(c);
            else shapes.push([c]);
          });
          shapes.forEach((members, k) => {
            const first = perColor[members[0]];
            const bySkin = build(item.colors[members[0]], { skin: SKIN2 }),
              byHair = build(item.colors[members[0]], { hair: HAIR2 });
            if (!sameShape(first, bySkin) || !sameShape(first, byHair))
              throw new Error(`${item.id} ${rig}: the shape depends on the skin or the hair`);
            const all = (value) => item.colors.map((_, c) => (members.includes(c) ? value(c) : 0));
            const raw = emptyRaw();
            append(raw, first, (p, v) => {
              const c = first[p].col[v];
              if (bySkin[p].col[v] !== c)
                return groups.of(
                  1,
                  all(() => shadeOf(c, SKIN)),
                );
              if (byHair[p].col[v] !== c)
                return groups.of(
                  2,
                  all(() => shadeOf(c, HAIR)),
                );
              return groups.of(
                0,
                all((m) => perColor[m][p].col[v]),
              );
            });
            entry.meshes[rig][key] ||= item.colors.map(() => [-1, -1, -1]);
            const at = store(raw);
            for (const c of members) entry.meshes[rig][key][c][l] = at;
          });
        });
      }
  }
  entry.groups = groups.groups;
}

// --- hats the modular people have no model for: the shapes of the older person builder -----------------
const OLD_HEAD_Y = 1.655;
for (const item of D.ITEMS.filter((i) => i.slot === 'hat' && empty(items[i.id]))) {
  const groups = grouper();
  const perColor = item.colors.map((color) => {
    People.personProbe.layers = true;
    const g = People.buildPersonMesh(0x3f6ea8, SKIN, {
      procedural: true,
      seed: 5,
      look: { hat: item.kind, hatColor: D.colorHex(color), hairStyle: 'short' },
    });
    People.personProbe.layers = false;
    const geo = g.userData.body.geometry;
    const flat = geo.index ? geo.toNonIndexed() : geo;
    const layers = geo.userData.layers;
    const out = { pos: [], col: [] },
      tmp = new THREE.Color();
    for (let i = 0; i + 1 < layers.length; i++) {
      if (!String(layers[i][1]).startsWith('hat')) continue;
      for (let v = layers[i][0] * 3; v < layers[i + 1][0] * 3; v++) {
        out.pos.push(
          flat.attributes.position.getX(v),
          flat.attributes.position.getY(v),
          flat.attributes.position.getZ(v),
        );
        out.col.push(
          tmp
            .setRGB(flat.attributes.color.getX(v), flat.attributes.color.getY(v), flat.attributes.color.getZ(v))
            .getHex(),
        );
      }
    }
    return out;
  });
  const entry = items[item.id];
  for (const rig of ['man', 'vrouw']) {
    entry.meshes[rig] = {};
    for (const head of headsOf(rig)) {
      const ctx = contextOf(lookOf(appearance({}, rig, { hairStyle: styleForHead(rig, head) })));
      const f = ctx.cap,
        bone = ctx.bone('Head').i,
        sx = f.rx / 0.108,
        sz = f.rz / 0.098;
      const raw = emptyRaw();
      for (let i = 0; i < perColor[0].pos.length / 3; i++) {
        const [x, y, z] = perColor[0].pos.slice(i * 3, i * 3 + 3);
        raw.pos.push(f.cx + x * sx, f.cy + (y - OLD_HEAD_Y - 0.04), f.zc + z * sz);
        raw.bone.push(bone);
        raw.bone2.push(-1);
        raw.w2.push(0);
        raw.group.push(
          groups.of(
            0,
            perColor.map((p) => p.col[i]),
          ),
        );
        raw.idx.push(i);
      }
      const at = store(raw);
      entry.meshes[rig][`@${head}`] = item.colors.map(() => [at, at, at]);
    }
  }
  entry.groups = groups.groups;
}

// --- the body under the clothes: underwear, hands and neck, and what each garment hides ----------------
function baseOf(rig, level, more = {}, hide = null) {
  const look = lookOf(appearance({}, rig, more));
  return W.buildWear('basislaag', contextOf(look), { ...look.wearParams.basislaag, hide, level, child: false });
}
const triangleKeys = (w) => {
  const keys = [];
  for (let t = 0; t < w.idx.length; t += 3) {
    const corner = (k) => [0, 1, 2].map((c) => Math.round(w.pos[w.idx[t + k] * 3 + c] * 2000)).join(' ');
    keys.push([corner(0), corner(1), corner(2)].sort().join('|'));
  }
  return keys;
};
// the hands (and wrists) of the pack body, which the JavaScript game keeps as skin
function handsOf(name) {
  const rig = rigs[name],
    look = lookOf(appearance({ top: 'tshirt.wit' }, name));
  const part = rig.man.parts.find((q) => q.id === look.parts.romp);
  const names = rig.man.bones.map((b) => b.name);
  const raw = emptyRaw(),
    seen = new Map();
  const dominant = (v) => {
    let b = rig.si[v * 4],
      w = rig.sw[v * 4];
    for (let j = 1; j < 4; j++)
      if (rig.sw[v * 4 + j] > w) {
        w = rig.sw[v * 4 + j];
        b = rig.si[v * 4 + j];
      }
    return b;
  };
  const kept = (v) =>
    /^Skin/i.test(rig.man.palette[rig.col[v]].mat) && ['WristL', 'WristR'].includes(names[dominant(v)]);
  for (let t = 0; t < part.iCount; t += 3) {
    const tri = [0, 1, 2].map((k) => part.vStart + rig.idx[part.iStart + t + k]);
    if (!tri.every(kept)) continue;
    for (const v of tri) {
      let at = seen.get(v);
      if (at === undefined) {
        at = raw.bone.length;
        seen.set(v, at);
        raw.pos.push(rig.pos[v * 3], rig.pos[v * 3 + 1], rig.pos[v * 3 + 2]);
        raw.bone.push(dominant(v));
        raw.bone2.push(-1);
        raw.w2.push(0);
      }
      raw.idx.push(at);
    }
  }
  return raw;
}
function addHands(raw, name, skin) {
  const hands = handsOf(name),
    base = raw.group.length;
  raw.pos.push(...hands.pos);
  raw.bone.push(...hands.bone);
  raw.bone2.push(...hands.bone2);
  raw.w2.push(...hands.w2);
  raw.group.push(...hands.bone.map(() => skin));
  raw.idx.push(...hands.idx.map((i) => i + base));
}

const bodyGroups = grouper();
const bodies = {};
const hideOf = (item) => V.hideSpec(V.volumeLook({ [item.slot]: `${item.id}.${item.colors[0]}` }));
for (const rig of ['man', 'vrouw']) {
  const levels = [],
    covers = {};
  VOLUME_LEVELS.forEach((level, l) => {
    const full = baseOf(rig, level);
    const bySkin = baseOf(rig, level, { skin: SKIN2 });
    const bareTop = baseOf(rig, level, {}, { k: [], bareTop: true }),
      bareLow = baseOf(rig, level, {}, { k: [], bareLow: true });
    const raw = emptyRaw();
    append(raw, [full], (p, k) => {
      const c = full.col[k];
      if (bySkin.col[k] !== c) return bodyGroups.of(1, [shadeOf(c, SKIN)]);
      if (bareTop.col[k] !== c) return bodyGroups.of(3, [c]);
      if (bareLow.col[k] !== c) return bodyGroups.of(4, [c]);
      return bodyGroups.of(0, [c]);
    });
    addHands(raw, rig, bodyGroups.of(1, [128]));
    levels.push(store(raw));

    const keys = triangleKeys(full),
      done = new Map();
    for (const item of D.ITEMS) {
      const hide = hideOf(item);
      if (!hide) continue;
      const spec = JSON.stringify(hide);
      if (!done.has(spec)) {
        const left = new Set(triangleKeys(baseOf(rig, level, {}, hide)));
        const bits = Buffer.alloc(Math.ceil(keys.length / 8));
        let any = false;
        keys.forEach((key, t) => {
          if (!left.has(key)) {
            bits[t >> 3] |= 1 << (t & 7);
            any = true;
          }
        });
        done.set(spec, any ? bits.toString('base64') : null);
      }
      if (done.get(spec)) {
        covers[item.id] ||= [null, null, null];
        covers[item.id][l] = done.get(spec);
      }
    }
  });
  bodies[rig] = { meshes: levels, covers };
}
const bareTop = D.ITEMS.filter((i) => hideOf(i)?.bareTop).map((i) => i.id);
const bareLow = D.ITEMS.filter((i) => hideOf(i)?.bareLow).map((i) => i.id);

// --- hair the pack has no head for: shells and tails per style, bare and under a hat ------------------
const hairGroups = grouper();
const hair = {};
const TAILS = ['ponytail', 'braid', 'pigtails', 'bun', 'long'];
for (const rig of ['man', 'vrouw']) {
  hair[rig] = {};
  for (const style of STYLES) {
    const variants = [false, true].map((capped) => {
      // the same head with and without the style: what comes after the shared vertices is the hair
      const make = (s, color) => {
        const look = lookOf(appearance({}, rig, { hairStyle: s ?? undefined, noWear: true, hair: color }));
        look.parts = { ...look.parts, hoofd: headOf[rig][style] };
        look.hairStyle = s;
        look.tail = TAILS.includes(s) ? s : null;
        look.mood = 'neutraal';
        look.warm = false;
        look.cap = capped ? 'cap' : null;
        look.capVolume = capped;
        let mesh = null;
        M.buildModularPerson(1, { look }).traverse((o) => {
          if (o.isSkinnedMesh) mesh = o;
        });
        return mesh.geometry;
      };
      const bare = make(null, HAIR),
        styled = make(style, HAIR),
        other = make(style, HAIR2);
      const from = bare.attributes.position.count,
        to = styled.attributes.position.count;
      const col = styled.attributes.color.array,
        col2 = other.attributes.color.array,
        color = new THREE.Color();
      const si = styled.attributes.skinIndex,
        sw = styled.attributes.skinWeight;
      const raw = emptyRaw();
      for (let v = from; v < to; v++) {
        for (let k = 0; k < 3; k++) raw.pos.push(styled.attributes.position.array[v * 3 + k]);
        raw.bone.push(si.getX(v));
        const w2 = Math.round(sw.getY(v) * 255);
        raw.bone2.push(w2 > 0 ? si.getY(v) : -1);
        raw.w2.push(w2);
        const a = color.setRGB(col[v * 3], col[v * 3 + 1], col[v * 3 + 2]).getHex(),
          b = color.setRGB(col2[v * 3], col2[v * 3 + 1], col2[v * 3 + 2]).getHex();
        raw.group.push(a === b ? hairGroups.of(1, [128]) : hairGroups.of(2, [shadeOf(a, HAIR)]));
      }
      const index = styled.index.array;
      for (let t = 0; t < index.length; t += 3) {
        if (index[t] >= from && index[t + 1] >= from && index[t + 2] >= from)
          raw.idx.push(index[t] - from, index[t + 1] - from, index[t + 2] - from);
      }
      return store(raw);
    });
    hair[rig][style] = { head: headOf[rig][style], meshes: variants };
  }
}

// --- whole figures of the story and the police: fixed clothes -----------------------------------------
const figureGroups = grouper();
const figures = {};
function figure(app) {
  const look = lookOf(app);
  if (!look) return null;
  const ctx = contextOf(look);
  const volume = look.wearParams.kledingvolume?.pieces;
  const paramsOf = (id, l, skin) => {
    let prm = id === 'voetbalshirt' ? look.kit : look.wearParams[id];
    if (prm && prm.level != null) prm = { ...prm, level: id === 'outfitdetail' ? DETAIL_LEVELS[l] : VOLUME_LEVELS[l] };
    if (id === 'basislaag') prm = { ...prm, child: false, hide: V.hideSpec(volume), ...(skin ? { skin } : {}) };
    if (id === 'kledingvolume' && skin)
      prm = { ...prm, pieces: prm.pieces.map((e) => (e[0] === 'schoen' ? [e[0], { ...e[1], skin }, e[2]] : e)) };
    return prm;
  };
  const levels = VOLUME_LEVELS.map((level, l) => {
    const parts = [],
      bySkin = [];
    for (const id of look.wear || []) {
      const build = (prm) => (id === 'kledingvolume' ? volumeWear(ctx, prm) : [W.buildWear(id, ctx, prm)]);
      const made = build(paramsOf(id, l));
      if (!made[0] || !made[0].idx.length) continue;
      parts.push(...made);
      bySkin.push(...build(paramsOf(id, l, SKIN2)));
    }
    const raw = emptyRaw();
    append(raw, parts, (p, k) => {
      const c = parts[p].col[k];
      return bySkin[p].col[k] !== c ? figureGroups.of(1, [shadeOf(c, app.skin)]) : figureGroups.of(0, [c]);
    });
    addHands(raw, look.rig, figureGroups.of(1, [128]));
    return store(raw);
  });
  return {
    female: look.rig === 'vrouw',
    head: look.parts.hoofd,
    hairStyle: look.hairStyle || 'short',
    hair: look.hair,
    skin: app.skin,
    capped: look.capVolume,
    cap: look.cap,
    height: (app.look && app.look.heightScale) || 1,
    meshes: levels,
  };
}
const slug = (name) =>
  name
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
for (const [key, npc] of Object.entries(Story.NPC)) {
  const made = figure({
    shirt: npc.shirt,
    skin: npc.skin ?? SKIN,
    hair: npc.hair,
    variant: npc.variant,
    pants: npc.pants,
    shoes: npc.shoes,
    hairStyle: npc.hairStyle,
    look: npc.look || {},
    cap: npc.cap,
    seed: npc.seed ?? 1,
  });
  // the speaker key of the story (tools/story/convert.mjs) that shows this figure
  if (made) figures[key] = { ...made, speaker: slug(npc.name) };
}
figures.politie = figure({ cop: true, skin: SKIN, variant: 'male', seed: 31 });
figures.politie_vrouw = figure({ cop: true, skin: SKIN, variant: 'female', seed: 32 });

// --- numbers and sponsor panels of the club kit -------------------------------------------------------
const kitGroups = grouper();
const kit = {};
for (const rig of ['man', 'vrouw']) {
  const ctx = contextOf(lookOf(appearance({ top: 'voetbalshirt_effen.groen' }, rig)));
  const build = (spec) => {
    const w = W.buildWear('voetbalshirt', ctx, spec);
    const raw = emptyRaw();
    append(raw, [w], (p, k) => kitGroups.of(0, [w.col[k]]));
    return store(raw);
  };
  const numbers = [];
  for (let n = 1; n <= 30; n++)
    numbers.push([0xe8e6e0, 0x1c1c1e].map((color) => build({ number: n, numberStyle: 'rug', color })));
  kit[rig] = { numbers, sponsors: Kit.SPONSOR_COLORS.map((color) => build({ sponsor: { color, size: 'normaal' } })) };
}

// --- where the cap of each head sits, for squashing and shaving its hair ------------------------------
const frames = {};
for (const rig of ['man', 'vrouw']) {
  frames[rig] = {};
  for (const part of rigs[rig].man.parts.filter((q) => q.slot === 'hoofd' && q.face)) {
    const f = contextOf({
      ...lookOf(appearance({}, rig)),
      parts: { ...lookOf(appearance({}, rig)).parts, hoofd: part.id },
    }).cap;
    frames[rig][part.id] = [f.cx, f.cy, f.zc];
  }
}

const header = Buffer.from(
  JSON.stringify({
    scale: POS_SCALE,
    meshes,
    frames,
    items,
    thickTops,
    wideBottoms,
    bareTop,
    bareLow,
    body: { groups: bodyGroups.groups, rigs: bodies },
    hair: { groups: hairGroups.groups, rigs: hair },
    figures: { groups: figureGroups.groups, list: figures },
    kit: { groups: kitGroups.groups, rigs: kit },
  }),
);
const length = Buffer.alloc(4);
length.writeUInt32LE(header.length);
const file = new URL('godot/data-src/wardrobe/figures.bin.gz', root);
fs.writeFileSync(file, zlib.gzipSync(Buffer.concat([Buffer.from('GDEW'), length, header, ...blobs]), { level: 9 }));
const shapeless = Object.keys(items).filter((id) => empty(items[id]));
console.log(
  `items ${Object.keys(items).length}, without a shape: ${shapeless.join(' ') || 'none'}; figures ${Object.keys(figures).length}; meshes ${meshes.length}, ${(fs.statSync(file).size / 1e6).toFixed(1)} MB`,
);
process.exit(0);
