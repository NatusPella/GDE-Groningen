// Runs the JavaScript game's landmark builders over every building of a built world and writes their triangles to one file for
// the baker (format: Heroes.cs). Which building gets which model follows models3d_buildings.js (buildBuildingMeshRaw) and
// landmarks/herolayer3d.js, so both games show the same buildings on the same spots.
//   node hero_export.mjs <built world directory> <output file>
// Needs the vendored three.js (desktop/vendor-cache, or GDE_VENDOR_CACHE).
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import '../../../scripts/node3d.mjs';
import { loadKits } from './kit_export.mjs';

const js = (file) => import(new URL(`../../../game/js/${file}`, import.meta.url).href);
const { decodeBlob, SECTION } = await js('gdt.js');
const { HeroBuilder } = await js('landmarks/herokit.js');
const { heroEntryFor, stationRowFor } = await js('landmarks/heroregistry.js');
const { stedenCovers } = await js('landmarks/herosteden_registry.js');
const { PROV_SITES_ACTIEF, provEntry } = await js('landmarks/heroprovincie_registry.js');
const { coveredBy } = await js('landmarks/heroprovincie_layer3d.js');
const { siteEntry } = await js('landmarks/herostations_registry.js');
const { STATION_SITES } = await js('landmarks/herostations_sites.js');
const { outlineBox } = await js('landmarkkit.js');
const { capBuilding } = await js('buildingcap.js');
const { reshapeHomeTowerRow } = await js('homefootprint.js');
const { landmarkParams } = await js('landmarkkit.js');
const { sanitizeFootprint, buildBuildingMesh } = await js('models3d_buildings.js');
const { setTop5000, setTop5000Street, top5000For, top5000Depth } = await js('top5000.js');
const { buildLandmarkGeometry, hasLandmarkModel } = await js('landmarks3d.js');
const { marktKind, buildMarktGroup } = await js('marktgebouwen.js');
const { KUNSTWERKEN } = await js('kunst/artworks.js');
const { kunstGeometrie } = await js('kunst/kunstmodels.js');

const [world, output] = process.argv.slice(2).filter((a) => !a.startsWith('--'));
if (!world || !output) throw new Error('usage: node hero_export.mjs <built world directory> <output file>');

// Surface codes of Gde.World.Surface per material group (plain, brick, glass, metal, tile, lit glass)
const GLASS = 15;
const SURFACE = [0, 12, GLASS, 0, 5, GLASS];
const srgb = (c) =>
  Math.max(0, Math.min(255, Math.round((c <= 0.0031308 ? c * 12.92 : 1.055 * c ** (1 / 2.4) - 0.055) * 255)));
const colour = (r, g, b, group) => (srgb(r) | (srgb(g) << 8) | (srgb(b) << 16) | (SURFACE[group] << 24)) >>> 0;

const models = []; // { pos: number[9 per triangle], col: number[] }
const places = []; // { x, y, y0, angle, near, far }
const listed = []; // buildings of the top 5000 by their first point, with what their typology overrides
const skipped = []; // { x, y, mode }: buildings by their first point; 1 = near mesh replaced, 2 = drawn by nothing but collision
const counts = {
  hero: 0,
  landmark: 0,
  covered: 0,
  province: 0,
  station: 0,
  art: 0,
  listed: 0,
  kits: 0,
  underKits: 0,
  failed: 0,
};

// Below hero level the game draws a window as one dark slab: its glass shader still reads as a window, plain triangles
// read as black boxes before the wall. Every upright rectangle of glass of window size gets jambs and a head that stand proud
// of the glass (so the pane reads as set back), their shadow along the top, a mullion and a sill.
const FRAME = 0x00cfdfe6; // 0xe6dfcf, stored as blue, green, red
const SILL = 0x009aa3ab;
const REVEAL = 0x002a2420;
function frameWindows(model) {
  const corner = (t, k) => model.pos.slice(9 * t + 3 * k, 9 * t + 3 * k + 3);
  const extra = { pos: [], col: [] };
  for (let t = 0; t + 1 < model.col.length; t++) {
    if (model.col[t] >>> 24 !== GLASS || model.col[t + 1] >>> 24 !== GLASS) continue;
    const points = new Map();
    for (const u of [t, t + 1])
      for (let k = 0; k < 3; k++) {
        const p = corner(u, k);
        points.set(p.map((v) => Math.round(v * 200)).join(), p);
      }
    if (points.size !== 4) continue;
    const [a, b, c] = [corner(t, 0), corner(t, 1), corner(t, 2)];
    const e = b.map((v, i) => v - a[i]),
      f = c.map((v, i) => v - a[i]);
    const nx = e[1] * f[2] - e[2] * f[1],
      ny = e[2] * f[0] - e[0] * f[2],
      nz = e[0] * f[1] - e[1] * f[0];
    const length = Math.hypot(nx, ny, nz);
    if (length < 1e-6 || Math.abs(ny) / length > 0.1) continue;
    const n = [nx / length, 0, nz / length],
      side = [n[2], 0, -n[0]];
    const all = [...points.values()];
    const along = all.map((p) => p[0] * side[0] + p[2] * side[2]);
    const heights = all.map((p) => p[1]);
    const [u0, u1, y0, y1] = [Math.min(...along), Math.max(...along), Math.min(...heights), Math.max(...heights)];
    if (u1 - u0 < 0.5 || u1 - u0 > 4 || y1 - y0 < 0.6 || y1 - y0 > 3.2) continue;
    const depth = all[0][0] * n[0] + all[0][2] * n[2];
    const at = (u, y, out) => [side[0] * u + n[0] * (depth + out), y, side[2] * u + n[2] * (depth + out)];
    const quad = (p, q, r, s, colour) => {
      extra.pos.push(...p, ...q, ...r, ...p, ...r, ...s);
      extra.col.push(colour, colour);
    };
    // counter-clockwise seen from outside: side x up = n
    const rect = (a0, a1, b0, b1, out, colour) =>
      quad(at(a0, b0, out), at(a1, b0, out), at(a1, b1, out), at(a0, b1, out), colour);
    // the sides of the jambs back into the wall, so the slab of the glass does not show beside them
    const [l, r, lo, hi] = [u0 - 0.08, u1 + 0.08, y0 - 0.02, y1 + 0.08];
    quad(at(l, lo, -0.1), at(l, lo, 0.045), at(l, hi, 0.045), at(l, hi, -0.1), FRAME);
    quad(at(r, lo, 0.045), at(r, lo, -0.1), at(r, hi, -0.1), at(r, hi, 0.045), FRAME);
    rect(u0 - 0.08, u0 + 0.025, y0 - 0.02, y1 + 0.08, 0.045, FRAME);
    rect(u1 - 0.025, u1 + 0.08, y0 - 0.02, y1 + 0.08, 0.045, FRAME);
    rect(u0 + 0.025, u1 - 0.025, y1 - 0.025, y1 + 0.08, 0.045, FRAME);
    rect(u0 + 0.025, u1 - 0.025, y1 - 0.11, y1 - 0.025, 0.004, REVEAL);
    if (u1 - u0 > 1.1) rect((u0 + u1) / 2 - 0.025, (u0 + u1) / 2 + 0.025, y0, y1, 0.015, FRAME);
    rect(u0 - 0.1, u1 + 0.1, y0 - 0.1, y0 - 0.02, 0.05, SILL);
    t++;
  }
  for (const v of extra.pos) model.pos.push(v);
  for (const v of extra.col) model.col.push(v);
  return frameDoors(model);
}

// A door of the landmark kits and older models is one near-black box (0x3a2a22): in the shade a black block. Its upright
// faces of door size get a lighter wood colour, a frame, a lintel, leaves with a pane and a handle, and a stone step.
const DOOR = [0x3a, 0x2a, 0x22];
const WOOD = 0x00304c6e; // 0x6e4c30, stored as blue, green, red
const SPLIT = 0x00182433;
const PANE = 0x56483a + GLASS * 0x1000000;
const BRASS = 0x0058a8d0;
function frameDoors(model) {
  const corner = (t, k) => model.pos.slice(9 * t + 3 * k, 9 * t + 3 * k + 3);
  const door = (c) => c >>> 24 === 0 && DOOR.every((v, i) => Math.abs(((c >>> (8 * i)) & 255) - v) <= 3);
  const extra = { pos: [], col: [] };
  for (let t = 0; t + 1 < model.col.length; t++) {
    if (!door(model.col[t]) || !door(model.col[t + 1])) continue;
    const points = new Map();
    for (const u of [t, t + 1])
      for (let k = 0; k < 3; k++) {
        const p = corner(u, k);
        points.set(p.map((v) => Math.round(v * 200)).join(), p);
      }
    if (points.size !== 4) continue;
    const [a, b, c] = [corner(t, 0), corner(t, 1), corner(t, 2)];
    const e = b.map((v, i) => v - a[i]),
      f = c.map((v, i) => v - a[i]);
    const nx = e[1] * f[2] - e[2] * f[1],
      ny = e[2] * f[0] - e[0] * f[2],
      nz = e[0] * f[1] - e[1] * f[0];
    const length = Math.hypot(nx, ny, nz);
    if (length < 1e-6 || Math.abs(ny) / length > 0.1) continue;
    const n = [nx / length, 0, nz / length],
      side = [n[2], 0, -n[0]];
    const all = [...points.values()];
    const along = all.map((p) => p[0] * side[0] + p[2] * side[2]);
    const heights = all.map((p) => p[1]);
    const [u0, u1, y0, y1] = [Math.min(...along), Math.max(...along), Math.min(...heights), Math.max(...heights)];
    if (u1 - u0 < 0.8 || u1 - u0 > 5.2 || y1 - y0 < 1.6 || y1 - y0 > 4.6) continue;
    // a hair more: the sill of a window the kit hangs behind its door stays inside
    const depth = all[0][0] * n[0] + all[0][2] * n[2] + 0.03;
    const at = (u, y, out) => [side[0] * u + n[0] * (depth + out), y, side[2] * u + n[2] * (depth + out)];
    const quad = (p, q, r, s, colour) => {
      extra.pos.push(...p, ...q, ...r, ...p, ...r, ...s);
      extra.col.push(colour, colour);
    };
    const rect = (a0, a1, b0, b1, out, colour) =>
      quad(at(a0, b0, out), at(a1, b0, out), at(a1, b1, out), at(a0, b1, out), colour);
    // a block that stands proud of the door: front, both sides, top and bottom
    const block = (a0, a1, b0, b1, out, colour) => {
      rect(a0, a1, b0, b1, out, colour);
      quad(at(a0, b0, -0.02), at(a0, b0, out), at(a0, b1, out), at(a0, b1, -0.02), colour);
      quad(at(a1, b0, out), at(a1, b0, -0.02), at(a1, b1, -0.02), at(a1, b1, out), colour);
      quad(at(a0, b1, out), at(a1, b1, out), at(a1, b1, -0.02), at(a0, b1, -0.02), colour);
      quad(at(a0, b0, -0.02), at(a1, b0, -0.02), at(a1, b0, out), at(a0, b0, out), colour);
    };
    model.col[t] = model.col[t + 1] = WOOD;
    rect(u0, u1, y0, y1, 0, WOOD);
    block(u0 - 0.12, u0 + 0.02, y0, y1 + 0.12, 0.06, FRAME);
    block(u1 - 0.02, u1 + 0.12, y0, y1 + 0.12, 0.06, FRAME);
    block(u0 + 0.02, u1 - 0.02, y1 - 0.02, y1 + 0.12, 0.06, FRAME);
    block(u0 - 0.25, u1 + 0.25, y1 + 0.16, y1 + 0.28, 0.35, SILL);
    const leaves = u1 - u0 > 1.5 ? 2 : 1;
    const leaf = (u1 - u0) / leaves;
    const high = y1 - y0;
    for (let i = 0; i < leaves; i++) {
      const [l, r] = [u0 + i * leaf, u0 + (i + 1) * leaf];
      rect(l + 0.16, r - 0.16, y0 + high * 0.48, y1 - 0.18, 0.012, PANE);
      rect(l + 0.16, r - 0.16, y0 + 0.2, y0 + high * 0.36, 0.008, SPLIT);
      const grip = i === 0 ? r - 0.15 : l + 0.09;
      block(grip, grip + 0.06, y0 + 0.95, y0 + 1.15, 0.05, BRASS);
    }
    if (leaves === 2) rect(u0 + leaf - 0.025, u0 + leaf + 0.025, y0, y1, 0.016, SPLIT);
    if (y0 < 0.4) block(u0 - 0.3, u1 + 0.3, y0, y0 + 0.14, 0.45, SILL);
    t++;
  }
  for (const v of extra.pos) model.pos.push(v);
  for (const v of extra.col) model.col.push(v);
  return model;
}

const add = (model) => {
  if (!model.pos.every(Number.isFinite)) throw new Error('model with a position that is not a number');
  return model.col.length ? models.push(model) - 1 : -1;
};
const fromBuilder = (B) => {
  const pos = [],
    col = [];
  B.groups.forEach((g, gi) => {
    for (let t = 0; t < g.p.length; t += 9) {
      for (let k = 0; k < 9; k++) pos.push(g.p[t + k]);
      col.push(colour(g.c[t], g.c[t + 1], g.c[t + 2], gi));
    }
  });
  return { pos, col };
};

// the city's own icons get the full detail up close, the rest of the hundreds the mass level
const ICONS = new Set([
  'martinitoren',
  'martinikerk',
  'goudkantoor',
  'stadhuis',
  'hoofdstation',
  'euroborg',
  'museum',
  'groningermuseum',
  'forum',
  'academiegebouw',
  'deraakerk',
  'prinsenhof',
  'provinciehuis',
  'korenbeurs',
  'stadsschouwburg',
]);
const cache = new Map();
function hero(entry, P) {
  const key = `${entry.id}:${Math.round(P.len * 10)}x${Math.round(P.wid * 10)}${P.rk ? ':' + P.rk : ''}`;
  let hit = cache.get(key);
  if (!hit) {
    const make = (builder, level, framed) => {
      const B = new HeroBuilder(level);
      for (const _ of builder(B, P)) void _; // eslint-disable-line no-unused-vars
      const model = fromBuilder(B);
      return add(framed ? frameWindows(model) : model);
    };
    hit = { near: make(entry.build, ICONS.has(entry.id) ? 0 : 1, !ICONS.has(entry.id)), far: make(entry.far, 1) };
    cache.set(key, hit);
  }
  return hit;
}

function place(entry, fp) {
  const P = { len: fp.len, wid: fp.wid, h: entry.realH, rects: fp.rects, rk: fp.rk };
  // the open cycle bridge through the Groninger Museum: the way itself is LandmarkWays (Gde.World), here its hole in the model
  if (entry.id === 'museum') P.passage = { x0: -19.4, x1: -12, h: 4.2 };
  const m = hero(entry, P);
  places.push({ x: fp.x, y: fp.y, y0: fp.y0 || 0, angle: fp.angle, ...m });
}

// The footprint a hero model stands on (herolayer3d.js heroLodObject)
function footprintOf(entry, b, ring) {
  const bx = outlineBox(ring.flat());
  if (!bx) return null;
  let angle = bx.angle;
  if (
    entry.angleRef != null &&
    Math.abs(Math.atan2(Math.sin(angle - entry.angleRef), Math.cos(angle - entry.angleRef))) > Math.PI / 2
  )
    angle += Math.PI;
  const fp = entry.fp ? { ...entry.fp } : { x: bx.x, y: bx.y, len: bx.len, wid: bx.wid, angle };
  const row = stationRowFor(b);
  if (row && row.y0) fp.y0 = row.y0;
  if (row && row.rects) {
    fp.rects = row.rects;
    fp.rk = row.osm;
  } else if (row && row.mlen) {
    fp.len = row.mlen;
    fp.wid = row.mwid;
  }
  if (row && Math.abs(Math.atan2(Math.sin(row.angle - fp.angle), Math.cos(row.angle - fp.angle))) > Math.PI / 2)
    fp.angle += Math.PI;
  return fp;
}

// outward edges of a ring (models3d_buildings.js outwardEdges). Party walls are not marked: that needs the neighbours, and the
// extra windows stay hidden inside them.
function edgesOf(ring) {
  let area = 0;
  for (let i = 0; i < ring.length; i++) {
    const a = ring[i],
      c = ring[(i + 1) % ring.length];
    area += a[0] * c[1] - c[0] * a[1];
  }
  const sign = area >= 0 ? 1 : -1;
  const edges = ring
    .map((a, i) => {
      const c = ring[(i + 1) % ring.length],
        dx = c[0] - a[0],
        dy = c[1] - a[1],
        len = Math.hypot(dx, dy);
      return {
        ax: a[0],
        ay: a[1],
        bx: c[0],
        by: c[1],
        len,
        tx: dx / len,
        ty: dy / len,
        nx: (sign * dy) / len,
        ny: (-sign * dx) / len,
        party: false,
      };
    })
    .filter((e) => e.len >= 0.05);
  edges.area = Math.abs(area) / 2;
  return edges;
}

// The triangles of a geometry of the game, moved by (-x, 0, -y)
function triangles(geometry, x, y, model = { pos: [], col: [] }) {
  const p = geometry.attributes.position.array,
    c = geometry.attributes.color.array;
  const groups = geometry.groups.length
    ? geometry.groups
    : [{ start: 0, count: geometry.attributes.position.count, materialIndex: 0 }];
  for (const group of groups) {
    for (let v = group.start; v + 2 < group.start + group.count; v += 3) {
      for (let k = v; k < v + 3; k++) model.pos.push(p[3 * k] - x, p[3 * k + 1], p[3 * k + 2] - y);
      model.col.push(colour(c[3 * v] / 255, c[3 * v + 1] / 255, c[3 * v + 2] / 255, group.materialIndex));
    }
  }
  geometry.dispose();
  return model;
}

// These models are drawn two-sided in the game (landmarkmaterials.js) and many of their roofs and walls are wound either way;
// the bake culls back faces, so every triangle gets its reverse
function twoSided(model) {
  for (let t = 0, n = model.col.length; t < n; t++) {
    const p = model.pos.slice(9 * t, 9 * t + 9);
    model.pos.push(p[0], p[1], p[2], p[6], p[7], p[8], p[3], p[4], p[5]);
    model.col.push(model.col[t]);
  }
}

// The flat kit has windows on its long sides only, and the story starts in front of an end wall of its tower: that wall
// (and the other end) gets the same windows, from the first floor up (below them are the lobby door and its canopy).
function endWindows(model, p, x, y) {
  const ca = Math.cos(p.angle),
    sa = Math.sin(p.angle);
  const face = (p.len / 2 + 0.09) * (1 - 0.1 / p.len);
  const at = (lx, h, lz) => [p.x + lx * ca - lz * sa - x, h - 0.05, p.y + lx * sa + lz * ca - y];
  const bays = Math.max(2, Math.floor(p.wid / 3.2));
  for (const s of [-1, 1])
    for (let f = 1; f < p.levels; f++)
      for (let i = 0; i < bays; i++) {
        const middle = -p.wid / 2 + (p.wid * (i + 0.5)) / bays;
        const corner = (u, h) => at(s * face, h, middle - s * u);
        const [a, b, c, d] = [
          corner(-0.7, f * 3 + 1.05),
          corner(0.7, f * 3 + 1.05),
          corner(0.7, f * 3 + 2.55),
          corner(-0.7, f * 3 + 2.55),
        ];
        model.pos.push(...a, ...b, ...c, ...a, ...c, ...d);
        const glass = 0x28221c + GLASS * 0x1000000;
        model.col.push(glass, glass);
      }
}

// A facade of the two market squares (marktgebouwen.js), or an older landmark model or everyday kit (landmarks3d.js):
// their triangles are already on the map
function landmark(b, ring) {
  let geometries;
  if (marktKind(b)) geometries = buildMarktGroup(b, {}, ring, edgesOf(ring))?.children.map((mesh) => mesh.geometry);
  else if (hasLandmarkModel(b)) geometries = [buildLandmarkGeometry(b, ring, edgesOf(ring), 0)].filter(Boolean);
  if (!geometries?.length) return false;
  const x = ring.reduce((s, q) => s + q[0], 0) / ring.length,
    y = ring.reduce((s, q) => s + q[1], 0) / ring.length;
  const model = { pos: [], col: [] };
  for (const geometry of geometries) triangles(geometry, x, y, model);
  if (b._homeTower && b._kitItem) endWindows(model, landmarkParams(b._kitItem), x, y);
  frameWindows(model);
  twoSided(model);
  const near = add(model);
  if (near < 0) return false;
  places.push({ x, y, y0: 0, angle: 0, near, far: -1 });
  return true;
}

const data = (name) => fs.readFileSync(new URL(`../../../game/data/${name}`, import.meta.url));
setTop5000(JSON.parse(zlib.gunzipSync(data('top5000.json.gz'))));
setTop5000Street(JSON.parse(data('top5000_straatbeeld.json')));

// The archetypes of the baker (Archetype in BuildingRules.cs) and the roof shapes of Heroes.cs
const ARCHETYPE = { house: 1, apartments: 2, retail: 3, industrial: 4 };
const TOP5000_ARCH = {
  winkel: 'retail',
  horeca: 'retail',
  boerderij: 'house',
  villa: 'house',
  parkeergarage: 'industrial',
};
const ROOF = [null, 'flat', 'gable', 'hip', 'mansard', 'shed', 'sawtooth'];

// A building of the list keeps its footprint; its wall, rhythm, levels and height come from the list, and its silhouette
// (towers, projections, chimneys) is a model on top (models3d_buildings.js, top5000For and buildTop5000).
function top5000(b, ring) {
  if (b.landmark || b.model || b.type === 'houseboat') return;
  const x = (b.bounds[0] + b.bounds[2]) / 2,
    y = (b.bounds[1] + b.bounds[3]) / 2;
  const top = top5000For(b, x, y);
  if (!top) return;
  const measured = top.spec.dak !== 'flat' && top.nok > 0 && top.goot > 0 && top.nok - top.goot > 1.5;
  const roof = measured
    ? ['gable', 'hip', 'mansard'].includes(b.rk)
      ? b.rk
      : top.spec.dak === 'hip'
        ? 'hip'
        : 'gable'
    : b.rk || top.spec.dak || null;
  const arch =
    top.type === 'fabriek'
      ? top.spec.key === 'silo' || top.spec.key === 'hal-modern'
        ? 'industrial'
        : 'apartments'
      : TOP5000_ARCH[top.type] || 'apartments';
  const depth = top5000Depth(top, ['gable', 'hip', 'mansard'].includes(roof));
  listed.push({
    x: b.pts[0][0],
    y: b.pts[0][1],
    wall: top.wallHex ?? -1,
    frame: top.frameHex ?? -1,
    levels: top.lv || 0,
    depth: depth || 0,
    ridge: top.nok || 0,
    flags: (top.spec.hal ? 1 : 0) | (top.type !== 'winkel' && top.type !== 'horeca' ? 2 : 0),
    arch: ARCHETYPE[arch],
    roof: Math.max(0, ROOF.indexOf(roof)),
    rhythm: [top.rhythm.w, top.rhythm.bay, top.rhythm.hRatio],
  });
  counts.listed++;
  const group = buildBuildingMesh(b);
  const basis = group.children.find((mesh) => mesh.userData.top5000Basis);
  if (!basis) return;
  const near = add(frameWindows(triangles(basis.geometry.clone(), x, y)));
  if (near >= 0) places.push({ x, y, y0: 0, angle: 0, near, far: -1 });
}

const siteList = PROV_SITES_ACTIEF.map((site) => ({ site, entry: provEntry(site.model) })).filter((s) => s.entry);
let nearSites = [];

// the ids of the landmark models the game draws itself now, only on their own spot round the two markets
const OWN_MARKT = ['martinitoren', 'martinikerk', 'stadhuis', 'goudkantoor', 'korenbeurs', 'deraakerk'];
function ownMarkt(b, entry) {
  const [x, y] = b.pts[0];
  if (Math.hypot(x, y - 180) > 500) return false;
  return OWN_MARKT.includes(entry?.id) || b.name === 'Korenbeurs' || OWN_MARKT.includes(b.landmark?.toLowerCase());
}

function building(b) {
  const first = b.pts[0];
  const xs = b.pts.map((p) => p[0]),
    ys = b.pts.map((p) => p[1]);
  b.bounds = [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
  capBuilding(b);
  // the flat of the story is its tower alone, as the game has it: the plinth (garage, lobby door) is drawn by the home
  // itself, and a model over the whole row buries that door. The baker knows the row by its first point, so that stays.
  reshapeHomeTowerRow(b);
  const skip = (mode) => skipped.push({ x: first[0], y: first[1], mode });
  if (kits?.covers(b)) {
    counts.underKits++;
    skip(2);
    return;
  }
  if (stedenCovers(b) || nearSites.some((s) => coveredBy(s.site, s.entry, b))) {
    counts.covered++;
    skip(2);
    return;
  }
  const ring = sanitizeFootprint(b.pts).pts;
  if (ring.length < 3) return;
  // a building with its own older model keeps it; a hero matched only by place and size gives way (landmarks3d.js heroOf)
  const entry = heroEntryFor(b);
  // the landmarks round the Grote Markt and the Vismarkt are built by the game itself (Gde.Markt), as the Forum
  if (ownMarkt(b, entry)) {
    skip(2);
    return;
  }
  // the Forum is built by the game itself (Gde.Forum): only its walls to bump into stay
  if (entry?.id === 'forum') {
    skip(2);
    return;
  }
  if (entry && !(entry.site && (b.model || b.landmark) && hasLandmarkModel(b))) {
    const fp = footprintOf(entry, b, ring);
    if (fp) {
      place(entry, fp);
      counts.hero++;
      skip(2);
      return;
    }
  }
  if (landmark(b, ring)) {
    counts.landmark++;
    skip(1);
    return;
  }
  top5000(b, ring);
}

// without the province layer there is no countryside to put them in
let kits = null;
try {
  kits = await loadKits(world);
} catch (e) {
  console.error(`hero export: no landmark kits (${e.message})`);
}

const seen = new Set();
const failures = new Map();
for (const file of ['index.json', 'index-provincie.json']) {
  const index = JSON.parse(fs.readFileSync(path.join(world, file), 'utf8'));
  const handles = new Map();
  for (const tile of Object.values(index.tiles)) {
    const pack = index.packs[tile.pack].file;
    if (!handles.has(pack)) handles.set(pack, fs.openSync(path.join(world, pack), 'r'));
    const bytes = Buffer.alloc(tile.len);
    fs.readSync(handles.get(pack), bytes, 0, tile.len, tile.off);
    const blob = decodeBlob(new Uint8Array(zlib.inflateRawSync(bytes)));
    const section = blob.sections.find((s) => s.type === SECTION.BUILDINGS);
    if (!section) continue;
    const ox = 330 + 1000 * blob.i,
      oy = 75 + 1000 * blob.j;
    nearSites = siteList.filter(
      (s) => s.site.x > ox - 500 && s.site.x < ox + 1500 && s.site.y > oy - 500 && s.site.y < oy + 1500,
    );
    for (const b of section.rows) {
      const p = b.pts?.[0];
      // a shape is written into every tile it touches; only the tile of its first point draws it
      if (!p || p[0] < ox || p[0] >= ox + 1000 || p[1] < oy || p[1] >= oy + 1000) continue;
      const key = `${p[0]},${p[1]},${b.pts.length}`;
      if (seen.has(key)) continue;
      seen.add(key);
      try {
        building(b);
      } catch (e) {
        counts.failed++;
        failures.set(e.message, (failures.get(e.message) || 0) + 1);
      }
    }
  }
  for (const h of handles.values()) fs.closeSync(h);
}

for (const { site, entry } of siteList) {
  place(entry, { x: site.x, y: site.y, len: site.len, wid: site.wid, angle: site.angle });
  counts.province++;
}
for (const s of STATION_SITES) {
  place(siteEntry(s.type, s.style || {}, s.h), s);
  counts.station++;
}

// the art route: on its real spot; the game's nudge off roads and its turn to the nearest road need the live map
for (const work of KUNSTWERKEN) {
  const near = add(triangles(kunstGeometrie(work, 0, !!work.hero).geo, 0, 0));
  if (near < 0) continue;
  places.push({ x: work.x, y: work.y, y0: 0, angle: 0, near, far: -1 });
  counts.art++;
}

// the kits are built in their own frame: x along the building, rotation.y = -angle (landmarklayer3d.js placeMatrix)
function kitModel(p, far) {
  const g = kits.geometry(p, far);
  const model = { pos: [], col: [] };
  const take = (geometry, offset) => {
    if (!geometry) return;
    const pos = geometry.attributes.position,
      col = geometry.attributes.color.array;
    const count = geometry.index ? geometry.index.count : pos.count;
    // the glass of a kit is its own material group (landmarkkit.js G_GLASS); the rest stays plain
    const glassy = (v) => geometry.groups.some((q) => q.materialIndex === 2 && v >= q.start && v < q.start + q.count);
    for (let v = 0; v + 2 < count; v += 3) {
      const ids = geometry.index ? [0, 1, 2].map((k) => geometry.index.getX(v + k)) : [v, v + 1, v + 2];
      for (const i of ids) model.pos.push(pos.getX(i) + offset[0], pos.getY(i) + offset[1], pos.getZ(i) + offset[2]);
      const group = glassy(v) ? 2 : 0;
      model.col.push(colour(col[3 * ids[0]] / 255, col[3 * ids[0] + 1] / 255, col[3 * ids[0] + 2] / 255, group));
    }
    geometry.dispose();
  };
  take(g.geometry, [0, 0, 0]);
  take(g.sails, g.sailsAt ?? [0, 0, 0]); // the sails stand still in the bake
  return add(far ? model : frameWindows(model));
}
for (const p of kits?.list ?? []) {
  try {
    const near = kitModel(p, false);
    if (near < 0) continue;
    places.push({ x: p.x, y: p.y, y0: -0.05, angle: p.angle, near, far: kitModel(p, true) });
    counts.kits++;
  } catch (e) {
    counts.failed++;
    failures.set(e.message, (failures.get(e.message) || 0) + 1);
  }
}

// --- write
const out = fs.openSync(output, 'w');
const record = (size, fill) => {
  const b = Buffer.alloc(size);
  fill(b);
  fs.writeSync(out, b);
};
const writeInt = (v) => record(4, (b) => b.writeInt32LE(v));
fs.writeSync(out, 'GHR2');
writeInt(models.length);
let total = 0;
for (const m of models) {
  writeInt(m.col.length);
  total += m.col.length;
  fs.writeSync(out, new Uint8Array(new Float32Array(m.pos).buffer));
  fs.writeSync(out, new Uint8Array(new Uint32Array(m.col).buffer));
}
writeInt(places.length);
for (const p of places)
  record(32, (b) => {
    b.writeDoubleLE(p.x, 0);
    b.writeDoubleLE(p.y, 8);
    b.writeFloatLE(p.y0, 16);
    b.writeFloatLE(p.angle, 20);
    b.writeInt32LE(p.near, 24);
    b.writeInt32LE(p.far, 28);
  });
writeInt(skipped.length);
for (const s of skipped)
  record(17, (b) => {
    b.writeDoubleLE(s.x, 0);
    b.writeDoubleLE(s.y, 8);
    b.writeUInt8(s.mode, 16);
  });
writeInt(listed.length);
for (const l of listed) {
  record(51, (b) => {
    b.writeDoubleLE(l.x, 0);
    b.writeDoubleLE(l.y, 8);
    b.writeInt32LE(l.wall, 16);
    b.writeInt32LE(l.frame, 20);
    b.writeInt32LE(l.levels, 24);
    b.writeFloatLE(l.depth, 28);
    b.writeFloatLE(l.ridge, 32);
    b.writeUInt8(l.flags, 36);
    b.writeUInt8(l.arch, 37);
    b.writeUInt8(l.roof, 38);
    l.rhythm.forEach((v, i) => {
      b.writeFloatLE(v, 39 + 4 * i);
    });
  });
}
fs.closeSync(out);
for (const [message, n] of failures) console.error(`hero export: ${n}x ${message}`);
const totals = {
  ...counts,
  models: models.length,
  modelTriangles: total,
  places: places.length,
  buildings: seen.size,
  kitsWanted: kits?.list.length ?? 0,
};
fs.writeFileSync(
  process.argv.find((a) => a.startsWith('--counts='))?.slice(9) ?? `${output}.counts.json`,
  `${JSON.stringify(totals, null, 1)}\n`,
);
console.log(JSON.stringify(totals));
process.exit(0);
