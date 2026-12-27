// Runs the JavaScript game's landmark builders over every building of a built world and writes their triangles to one file for
// the baker (format: Heroes.cs). Which building gets which model follows models3d_buildings.js (buildBuildingMeshRaw) and
// landmarks/herolayer3d.js, so both games show the same buildings on the same spots.
//   node hero_export.mjs <built world directory> <output file>
// Needs the vendored three.js (desktop/vendor-cache, or GDE_VENDOR_CACHE).
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import '../../../scripts/node3d.mjs';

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
const { sanitizeFootprint, buildBuildingMesh } = await js('models3d_buildings.js');
const { setTop5000, setTop5000Street, top5000For, top5000Depth, buildTop5000 } = await js('top5000.js');
const { buildLandmarkGeometry, hasLandmarkModel } = await js('landmarks3d.js');
const { marktKind, buildMarktGroup } = await js('marktgebouwen.js');
const { KUNSTWERKEN } = await js('kunst/artworks.js');
const { kunstGeometrie } = await js('kunst/kunstmodels.js');
const { prepareLandmarks, lonelyKitItem } = await js('ommelandlandmarks.js');
const { landmarkGeometry, kitCoversBuilding, setKitList, COVER_KINDS, LOD_FULL, LOD_SKY } = await js('landmarkkit.js');
const { provExtraItems } = await js('provincekits.js');
const { boxOf } = await js('tileplace.js');
const { HOME_TOWER, HOME_PLINTH, isHomeTowerRow } = await js('homefootprint.js');
const { FLOORS, PENTHOUSE_FLOOR, GROUND_H, floorY, floorTop } = await js('flatbuilding.js');

const [world, output] = process.argv.slice(2);
if (!world || !output) throw new Error('usage: node hero_export.mjs <built world directory> <output file>');

// Surface codes of Gde.World.Surface per material group (plain, brick, glass, metal, tile, lit glass)
const SURFACE = [0, 12, 0, 0, 5, 0];
const srgb = (c) => Math.max(0, Math.min(255, Math.round((c <= 0.0031308 ? c * 12.92 : 1.055 * c ** (1 / 2.4) - 0.055) * 255)));
const colour = (r, g, b, group) => (srgb(r) | (srgb(g) << 8) | (srgb(b) << 16) | (SURFACE[group] << 24)) >>> 0;

const models = [];   // { pos: number[9 per triangle], col: number[] }
const places = [];   // { x, y, y0, angle, near, far }
const listed = [];   // buildings of the top 5000 by their first point, with what their typology overrides
const skipped = [];  // { x, y, mode }: buildings by their first point; 1 = near mesh replaced, 2 = drawn by nothing but collision
const counts = { hero: 0, landmark: 0, covered: 0, kitCovered: 0, kits: 0, province: 0, station: 0, art: 0, listed: 0, failed: 0 };

const add = (model) => {
  if (!model.pos.every(Number.isFinite)) throw new Error('model with a position that is not a number');
  return model.col.length ? models.push(model) - 1 : -1;
};
const fromBuilder = (B) => {
  const pos = [], col = [];
  B.groups.forEach((g, gi) => {
    for (let t = 0; t < g.p.length; t += 9) {
      for (let k = 0; k < 9; k++) pos.push(g.p[t + k]);
      col.push(colour(g.c[t], g.c[t + 1], g.c[t + 2], gi));
    }
  });
  return { pos, col };
};

// the city's own icons get the full detail up close, the rest of the hundreds the mass level
const ICONS = new Set(['martinitoren', 'martinikerk', 'goudkantoor', 'stadhuis', 'hoofdstation', 'euroborg', 'museum', 'groningermuseum', 'forum', 'academiegebouw', 'deraakerk', 'prinsenhof', 'provinciehuis', 'korenbeurs', 'stadsschouwburg']);
const cache = new Map();
function hero(entry, P) {
  const key = `${entry.id}:${Math.round(P.len * 10)}x${Math.round(P.wid * 10)}${P.rk ? ':' + P.rk : ''}`;
  let hit = cache.get(key);
  if (!hit) {
    const make = (builder, level) => {
      const B = new HeroBuilder(level);
      for (const _ of builder(B, P)) void _; // eslint-disable-line no-unused-vars
      return add(fromBuilder(B));
    };
    cache.set(key, hit = { near: make(entry.build, ICONS.has(entry.id) ? 0 : 1), far: make(entry.far, 1) });
  }
  return hit;
}

function place(entry, fp) {
  const m = hero(entry, { len: fp.len, wid: fp.wid, h: entry.realH, rects: fp.rects, rk: fp.rk });
  places.push({ x: fp.x, y: fp.y, y0: fp.y0 || 0, angle: fp.angle, ...m });
}

// The footprint a hero model stands on (herolayer3d.js heroLodObject)
function footprintOf(entry, b, ring) {
  const bx = outlineBox(ring.flat());
  if (!bx) return null;
  let angle = bx.angle;
  if (entry.angleRef != null && Math.abs(Math.atan2(Math.sin(angle - entry.angleRef), Math.cos(angle - entry.angleRef))) > Math.PI / 2) angle += Math.PI;
  const fp = entry.fp ? { ...entry.fp } : { x: bx.x, y: bx.y, len: bx.len, wid: bx.wid, angle };
  const row = stationRowFor(b);
  if (row && row.y0) fp.y0 = row.y0;
  if (row && row.rects) { fp.rects = row.rects; fp.rk = row.osm; } else if (row && row.mlen) { fp.len = row.mlen; fp.wid = row.mwid; }
  if (row && Math.abs(Math.atan2(Math.sin(row.angle - fp.angle), Math.cos(row.angle - fp.angle))) > Math.PI / 2) fp.angle += Math.PI;
  return fp;
}

// outward edges of a ring (models3d_buildings.js outwardEdges). Party walls are not marked: that needs the neighbours, and the
// extra windows stay hidden inside them.
function edgesOf(ring) {
  let area = 0;
  for (let i = 0; i < ring.length; i++) { const a = ring[i], c = ring[(i + 1) % ring.length]; area += a[0] * c[1] - c[0] * a[1]; }
  const sign = area >= 0 ? 1 : -1;
  const edges = ring.map((a, i) => {
    const c = ring[(i + 1) % ring.length], dx = c[0] - a[0], dy = c[1] - a[1], len = Math.hypot(dx, dy);
    return { ax: a[0], ay: a[1], bx: c[0], by: c[1], len, tx: dx / len, ty: dy / len, nx: sign * dy / len, ny: -sign * dx / len, party: false };
  }).filter((e) => e.len >= 0.05);
  edges.area = Math.abs(area) / 2;
  return edges;
}

// The triangles of a geometry of the game, moved by (-x, 0, -y)
function triangles(geometry, x, y, model = { pos: [], col: [] }) {
  const p = geometry.attributes.position.array, c = geometry.attributes.color.array;
  const groups = geometry.groups.length ? geometry.groups : [{ start: 0, count: geometry.attributes.position.count, materialIndex: 0 }];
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

// A facade of the two market squares (marktgebouwen.js), or an older landmark model or everyday kit (landmarks3d.js):
// their triangles are already on the map
function landmark(b, ring) {
  let geometries;
  if (marktKind(b)) geometries = buildMarktGroup(b, {}, ring, edgesOf(ring))?.children.map((mesh) => mesh.geometry);
  else if (hasLandmarkModel(b)) geometries = [buildLandmarkGeometry(b, ring, edgesOf(ring), 0)].filter(Boolean);
  if (!geometries?.length) return false;
  const x = ring.reduce((s, q) => s + q[0], 0) / ring.length, y = ring.reduce((s, q) => s + q[1], 0) / ring.length;
  const model = { pos: [], col: [] };
  for (const geometry of geometries) triangles(geometry, x, y, model);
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
const TOP5000_ARCH = { winkel: 'retail', horeca: 'retail', boerderij: 'house', villa: 'house', parkeergarage: 'industrial' };
const ROOF = [null, 'flat', 'gable', 'hip', 'mansard', 'shed', 'sawtooth'];

// A building of the list keeps its footprint; its wall, rhythm, levels and height come from the list, and its silhouette
// (towers, projections, chimneys) is a model on top (models3d_buildings.js, top5000For and buildTop5000).
function top5000(b, ring) {
  if (b.landmark || b.model || b.type === 'houseboat') return;
  const x = (b.bounds[0] + b.bounds[2]) / 2, y = (b.bounds[1] + b.bounds[3]) / 2;
  const top = top5000For(b, x, y);
  if (!top) return;
  const measured = top.spec.dak !== 'flat' && top.nok > 0 && top.goot > 0 && top.nok - top.goot > 1.5;
  const roof = measured ? (['gable', 'hip', 'mansard'].includes(b.rk) ? b.rk : top.spec.dak === 'hip' ? 'hip' : 'gable') : b.rk || top.spec.dak || null;
  const arch = top.type === 'fabriek' ? (top.spec.key === 'silo' || top.spec.key === 'hal-modern' ? 'industrial' : 'apartments') : TOP5000_ARCH[top.type] || 'apartments';
  const depth = top5000Depth(top, ['gable', 'hip', 'mansard'].includes(roof));
  listed.push({
    x: b.pts[0][0], y: b.pts[0][1], wall: top.wallHex ?? -1, frame: top.frameHex ?? -1, levels: top.lv || 0, depth: depth || 0, ridge: top.nok || 0,
    flags: (top.spec.hal ? 1 : 0) | (top.type !== 'winkel' && top.type !== 'horeca' ? 2 : 0), arch: ARCHETYPE[arch], roof: Math.max(0, ROOF.indexOf(roof)),
    rhythm: [top.rhythm.w, top.rhythm.bay, top.rhythm.hRatio],
  });
  counts.listed++;
  const group = buildBuildingMesh(b);
  const basis = group.children.find((mesh) => mesh.userData.top5000Basis);
  if (!basis) return;
  const near = add(triangles(basis.geometry.clone(), x, y));
  if (near >= 0) places.push({ x, y, y0: 0, angle: 0, near, far: -1 });
  detail(b, top, x, y);
}

// The near detail of a building of the list (top5000near.js): window frames, doorways and the small parts of its typology,
// capped per building so that the tiles stay small. far -2: the baker draws it only close by.
const DETAIL_CAP = 1200;
function detail(b, top, x, y) {
  const parts = b._geo3dParts;
  if (!parts?.top5000Rec || !parts.top5000In) return;
  const { geo } = buildTop5000(parts.top5000Rec, top, parts.top5000In, { layer: 'extra', cap: DETAIL_CAP, trace: null });
  if (!geo) return;
  const model = { pos: [], col: [] };
  const p = geo.attributes.position.array, c = geo.attributes.color.array, scale = c instanceof Uint8Array ? 1 / 255 : 1;
  for (let v = 0; v < geo.attributes.position.count; v++) {
    model.pos.push(p[3 * v] - x, p[3 * v + 1], p[3 * v + 2] - y);
    if (v % 3 === 0) model.col.push(colour(c[3 * v] * scale, c[3 * v + 1] * scale, c[3 * v + 2] * scale, 0));
  }
  geo.dispose();
  const near = add(model);
  if (near >= 0) { places.push({ x, y, y0: 0, angle: 0, near, far: -2 }); counts.detail = (counts.detail || 0) + 1; }
}

// Thirteen floors of flatbuilding.js over the footprint of homefootprint.js: a glazed lobby, per floor a band of windows
// between pale slab edges with balconies on the long sides, a set back penthouse and the garage plinth with its door.
// Colours are sRGB here.
function houseOfGroningen() {
  const pos = [], col = [];
  const rgb = (hex) => (((hex >> 16) & 255) | (hex & 0xff00) | ((hex & 255) << 16)) >>> 0;
  const [cx, cy] = [0, 1].map((k) => HOME_TOWER.reduce((s, p) => s + p[k], 0) / HOME_TOWER.length);
  const tri = (a, b, c, color) => { pos.push(...a, ...b, ...c); col.push(rgb(color)); };
  // one face of a ring from y0 to y1 between the shares t0..t1 of an edge, pushed out by d; wound to face outward
  const faces = (ring) => ring.map((a, i) => {
    const b = ring[(i + 1) % ring.length], len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    let nx = (b[1] - a[1]) / len, ny = -(b[0] - a[0]) / len;
    const mid = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
    const centre = [0, 1].map((k) => ring.reduce((s, p) => s + p[k], 0) / ring.length);
    if ((mid[0] - centre[0]) * nx + (mid[1] - centre[1]) * ny < 0) { nx = -nx; ny = -ny; }
    return { a, b, len, nx, ny };
  });
  const at = (f, t, y, d) => [f.a[0] + (f.b[0] - f.a[0]) * t + f.nx * d - cx, y, f.a[1] + (f.b[1] - f.a[1]) * t + f.ny * d - cy];
  const quad = (a, b, c, d, color, out) => {
    const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
    const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
    if (n[0] * out[0] + n[1] * out[1] + n[2] * out[2] >= 0) { tri(a, b, c, color); tri(a, c, d, color); } else { tri(a, c, b, color); tri(a, d, c, color); }
  };
  const panel = (f, t0, t1, y0, y1, d, color) => quad(at(f, t0, y0, d), at(f, t1, y0, d), at(f, t1, y1, d), at(f, t0, y1, d), color, [f.nx, 0, f.ny]);
  const cap = (ring, y, color) => {
    const c = [ring.reduce((s, p) => s + p[0], 0) / ring.length - cx, y, ring.reduce((s, p) => s + p[1], 0) / ring.length - cy];
    ring.forEach((a, i) => { const b = ring[(i + 1) % ring.length]; quad(c, [a[0] - cx, y, a[1] - cy], [b[0] - cx, y, b[1] - cy], c, color, [0, 1, 0]); });
  };
  const WALL = 0xd9d4c8, SLAB = 0xefece4, GLASS = 0x35485a, FRAME = 0x3a3f44, RAIL = 0x8c9aa4, BRICK = 0x8d5a46;
  const top = floorTop(FLOORS - 1);
  const tower = faces(HOME_TOWER);
  const longest = Math.max(...tower.map((f) => f.len));
  for (const f of tower) {
    panel(f, 0, 1, 0, top, 0, WALL);
    const bays = Math.max(1, Math.round(f.len / 3.4));
    for (let n = 0; n < FLOORS; n++) {
      const y = floorY(n), ceiling = n === 0 ? GROUND_H : floorTop(n);
      panel(f, 0, 1, y - 0.12, y + 0.18, 0.12, SLAB);
      for (let k = 0; k < bays; k++) {
        const t0 = (k + 0.14) / bays, t1 = (k + 0.86) / bays;
        const sill = n === 0 ? 0.25 : n === PENTHOUSE_FLOOR ? 0.35 : 0.85;
        panel(f, t0, t1, y + sill, ceiling - 0.45, 0.04, GLASS);
        panel(f, (t0 + t1) / 2 - 0.004, (t0 + t1) / 2 + 0.004, y + sill, ceiling - 0.45, 0.06, FRAME);
        // a balcony under every other window of the long sides
        if (n > 0 && n < PENTHOUSE_FLOOR && f.len > longest * 0.6 && (k + n) % 2 === 0) {
          panel(f, t0, t1, y + 0.18, y + 1.05, 0.95, RAIL);
          quad(at(f, t0, y + 0.18, 0), at(f, t1, y + 0.18, 0), at(f, t1, y + 0.18, 0.95), at(f, t0, y + 0.18, 0.95), SLAB, [0, 1, 0]);
          quad(at(f, t0, y + 0.02, 0), at(f, t1, y + 0.02, 0), at(f, t1, y + 0.02, 0.95), at(f, t0, y + 0.02, 0.95), FRAME, [0, -1, 0]);
        }
      }
    }
    panel(f, 0, 1, top, top + 0.9, 0.12, SLAB);
    panel(f, 0, 1, top, top + 0.9, -0.1, WALL);
  }
  cap(HOME_TOWER, top, 0x55585c);
  // the lift house on the roof
  const hut = HOME_TOWER.map(([x, y]) => [cx + (x - cx) * 0.35, cy + (y - cy) * 0.35]);
  for (const f of faces(hut)) panel(f, 0, 1, top, top + 2.8, 0, FRAME);
  cap(hut, top + 2.8, 0x55585c);
  const plinth = faces(HOME_PLINTH);
  const wide = plinth.reduce((a, b) => (b.len > a.len ? b : a));
  for (const f of plinth) {
    panel(f, 0, 1, 0, GROUND_H, 0, BRICK);
    panel(f, 0, 1, GROUND_H - 0.3, GROUND_H, 0.08, SLAB);
    if (f === wide) { const half = Math.min(0.4, 2.6 / f.len); panel(f, 0.5 - half, 0.5 + half, 0, 2.6, 0.06, 0x1e9e56); }
  }
  cap(HOME_PLINTH, GROUND_H, 0x6a6d68);
  const near = add({ pos, col });
  if (near >= 0) places.push({ x: cx, y: cy, y0: 0, angle: 0, near, far: near });
  counts.home = (counts.home || 0) + 1;
}

const siteList = PROV_SITES_ACTIEF.map((site) => ({ site, entry: provEntry(site.model) })).filter((s) => s.entry);
let nearSites = [];

function building(b) {
  const first = b.pts[0];
  const xs = b.pts.map((p) => p[0]), ys = b.pts.map((p) => p[1]);
  b.bounds = [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
  capBuilding(b);
  const skip = (mode) => skipped.push({ x: first[0], y: first[1], mode });
  // the House of Groningen: the tower of flats on its garage, in place of the one block of the map
  if (isHomeTowerRow(b)) { houseOfGroningen(); skip(2); return; }
  if (stedenCovers(b) || nearSites.some((s) => coveredBy(s.site, s.entry, b))) { counts.covered++; skip(2); return; }
  // the church, mill or borg kit of the Ommeland is the building there (#338)
  if (kitsNear(b.pts[0][0], b.pts[0][1]).some((p) => kitCoversBuilding(p, b))) { counts.kitCovered++; skip(2); return; }
  const ring = sanitizeFootprint(b.pts).pts;
  if (ring.length < 3) return;
  // a building with its own older model keeps it; a hero matched only by place and size gives way (landmarks3d.js heroOf)
  const entry = heroEntryFor(b);
  if (entry && !(entry.site && (b.model || b.landmark) && hasLandmarkModel(b))) {
    const fp = footprintOf(entry, b, ring);
    if (fp) { place(entry, fp); counts.hero++; skip(2); return; }
  }
  if (landmark(b, ring)) { counts.landmark++; skip(1); return; }
  top5000(b, ring);
}

// Every building (or road) row of one tile of a world index
function tileRows(index, handles, tile, type) {
  const pack = index.packs[tile.pack].file;
  if (!handles.has(pack)) handles.set(pack, fs.openSync(path.join(world, pack), 'r'));
  const bytes = Buffer.alloc(tile.len);
  fs.readSync(handles.get(pack), bytes, 0, tile.len, tile.off);
  const blob = decodeBlob(new Uint8Array(zlib.inflateRawSync(bytes)));
  return { blob, rows: blob.sections.find((s) => s.type === type)?.rows ?? [] };
}

// --- the landmark kits of the Ommeland (ommelandlandmarks.js): churches, mills, borgen, farms, towers, the forts of
// Bourtange and the bank buildings at the locks. A church without an outline is fitted to the church of the tiles there.
const game = (name) => JSON.parse(fs.readFileSync(new URL(`../../../game/${name}`, import.meta.url), 'utf8'));
const kitItems = game('landmarkkits.json').items;
const kits = [];
const kitGrid = new Map();
const KIT_CELL = 200;
function kitsNear(x, y) {
  const out = [];
  for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) out.push(...(kitGrid.get(`${Math.floor(x / KIT_CELL) + i},${Math.floor(y / KIT_CELL) + j}`) || []));
  return out;
}
{
  const churches = [];
  const lone = kitItems.filter(lonelyKitItem);
  for (const file of ['index.json', 'index-provincie.json']) {
    const index = JSON.parse(fs.readFileSync(path.join(world, file), 'utf8'));
    const handles = new Map();
    for (const tile of Object.values(index.tiles)) {
      const ox = 330 + 1000 * tile.i, oy = 75 + 1000 * tile.j;
      if (!lone.some((it) => it.x > ox - 50 && it.x < ox + 1050 && it.y > oy - 50 && it.y < oy + 1050)) continue;
      for (const b of tileRows(index, handles, tile, SECTION.BUILDINGS).rows) {
        if ((b.type !== 'church' && b.type !== 'chapel') || !b.pts?.length) continue;
        const xs = b.pts.map((p) => p[0]), ys = b.pts.map((p) => p[1]);
        b.bounds = [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
        churches.push(b);
      }
    }
    for (const h of handles.values()) fs.closeSync(h);
  }
  const map = {
    buildingsNear: (x, y, r) => churches.filter((b) => { const q = boxOf(b); return Math.abs(q.x - x) < r && Math.abs(q.y - y) < r; }),
    // without the roads a wierde is kept; a station without an outline keeps the building of the tiles
    roadsNear: () => [],
  };
  const items = kitItems.filter((it) => !(it.k === 'station' && !it.o));
  const list = [...prepareLandmarks(items, map), ...prepareLandmarks(provExtraItems(kitItems, game('sluizen.json').sluizen), map)];
  // where a province hero or a station stands, the kit gives way
  const sites = [...PROV_SITES_ACTIEF, ...STATION_SITES];
  for (const p of list) {
    if (sites.some((s) => Math.hypot(s.x - p.x, s.y - p.y) < 15)) continue;
    kits.push(p);
    const key = `${Math.floor(p.x / KIT_CELL)},${Math.floor(p.y / KIT_CELL)}`;
    if (COVER_KINDS.has(p.kind)) (kitGrid.get(key) || kitGrid.set(key, []).get(key)).push(p);
  }
  setKitList(kits); // the tiles' own church kits leave these churches alone (#406)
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
    const ox = 330 + 1000 * blob.i, oy = 75 + 1000 * blob.j;
    nearSites = siteList.filter((s) => s.site.x > ox - 500 && s.site.x < ox + 1500 && s.site.y > oy - 500 && s.site.y < oy + 1500);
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

for (const { site, entry } of siteList) { place(entry, { x: site.x, y: site.y, len: site.len, wid: site.wid, angle: site.angle }); counts.province++; }
for (const s of STATION_SITES) { place(siteEntry(s.type, s.style || {}, s.h), s); counts.station++; }

// the art route: on its real spot; the game's nudge off roads and its turn to the nearest road need the live map
for (const work of KUNSTWERKEN) {
  const near = add(triangles(kunstGeometrie(work, 0, !!work.hero).geo, 0, 0));
  if (near < 0) continue;
  places.push({ x: work.x, y: work.y, y0: 0, angle: 0, near, far: -1 });
  counts.art++;
}

// a kit at full detail near by and as its skyline far away; the sails of a mill stand still
for (const p of kits) {
  const model = (lod) => {
    const g = landmarkGeometry(p, lod);
    const out = { pos: [], col: [] };
    const take = (geometry, dx, dy, dz) => {
      if (!geometry?.attributes.position) return;
      const at = geometry.attributes.position.array, c = geometry.attributes.color.array;
      for (let v = 0; v < at.length; v += 3) {
        out.pos.push(at[v] + dx, at[v + 1] + dy, at[v + 2] + dz);
        if (v % 9 === 0) out.col.push(colour(c[v] / 255, c[v + 1] / 255, c[v + 2] / 255, 0));
      }
      geometry.dispose();
    };
    take(g.geometry, 0, 0, 0);
    if (g.sails) take(g.sails, ...g.sailsAt);
    return add(out);
  };
  const near = model(LOD_FULL);
  if (near < 0) continue;
  places.push({ x: p.x, y: p.y, y0: -0.05, angle: p.angle, near, far: model(LOD_SKY) });
  counts.kits++;
}

// --- write
const out = fs.openSync(output, 'w');
const record = (size, fill) => { const b = Buffer.alloc(size); fill(b); fs.writeSync(out, b); };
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
for (const p of places) record(32, (b) => { b.writeDoubleLE(p.x, 0); b.writeDoubleLE(p.y, 8); b.writeFloatLE(p.y0, 16); b.writeFloatLE(p.angle, 20); b.writeInt32LE(p.near, 24); b.writeInt32LE(p.far, 28); });
writeInt(skipped.length);
for (const s of skipped) record(17, (b) => { b.writeDoubleLE(s.x, 0); b.writeDoubleLE(s.y, 8); b.writeUInt8(s.mode, 16); });
writeInt(listed.length);
for (const l of listed) {
  record(51, (b) => {
    b.writeDoubleLE(l.x, 0); b.writeDoubleLE(l.y, 8); b.writeInt32LE(l.wall, 16); b.writeInt32LE(l.frame, 20); b.writeInt32LE(l.levels, 24);
    b.writeFloatLE(l.depth, 28); b.writeFloatLE(l.ridge, 32); b.writeUInt8(l.flags, 36); b.writeUInt8(l.arch, 37); b.writeUInt8(l.roof, 38);
    l.rhythm.forEach((v, i) => b.writeFloatLE(v, 39 + 4 * i));
  });
}
fs.closeSync(out);
for (const [message, n] of failures) console.error(`hero export: ${n}x ${message}`);
console.log(JSON.stringify({ ...counts, models: models.length, modelTriangles: total, places: places.length, buildings: seen.size }));
