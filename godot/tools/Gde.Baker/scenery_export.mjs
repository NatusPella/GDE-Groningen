// Runs the JavaScript game's own rules for what stands along the roads and writes the result for the baker (format:
// Scenery.cs): traffic signs, place name boards, the decor of the fortress town and the street furniture. The shops,
// sign faces, signposts and marinas the baker makes itself (SceneryExport.cs).
//   node scenery_export.mjs <built world directory> <output file>
// Needs the vendored three.js (desktop/vendor-cache, or GDE_VENDOR_CACHE).
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import '../../../scripts/node3d.mjs';

const [world, output] = process.argv.slice(2).filter((a) => !a.startsWith('--'));
if (!world || !output) throw new Error('usage: node scenery_export.mjs <built world directory> <output file>');
process.env.GAME_WORLD = path.resolve(world);
delete process.env.GDE_GAME_DIR;
delete process.env.GDE_PREBUILT_WORLD;

const js = (file) => import(new URL(`../../../game/js/${file}`, import.meta.url).href);
const { loadGameWorld } = await import('../../../scripts/worldload.mjs');
const T = await loadGameWorld();
if (!T) throw new Error(`no province world in ${world}`);
const map = T.world.map || T.world;

const { tileIndexOf, tileKey } = await js('gdt.js');
const { initFacilities, initShopPlaces, facilitiesOf } = await js('facilities.js');
const { gridItems } = await js('spatialgrid.js');
const { roadSignsForMapSteps } = await js('roadsigns/placement.js');
const { signById } = await js('roadsigns/catalog.js');
const { placeSignItemsSteps, entryOf } = await js('placesigns.js');
const { worldTownSigns } = await js('worldplaces.js');
const { monumentDecorItems, fitMonumentDecor } = await js('monumentdecor.js');
const { onCarriageway } = await js('roadsigns/placement.js');
const { buildIndex, mergeSignsSteps } = await js('mapillarysigns.js');
const { streetLayout } = await import('./street_export.mjs');
const json = (file) => JSON.parse(fs.readFileSync(new URL(`../../../game/${file}`, import.meta.url), 'utf8'));
// the street furniture looks at the shops and other facilities (containers, bike racks): they have to be loaded
initFacilities(map, json('facilities.json'));
initShopPlaces(map, json('shopplaces.json'));
// the level crossings of the province are in the land file, which the game adds to the map at run time
// (corridorrail.js): without them only the crossings of the city get J10 and the countdown markers (#1714)
const own = map.levelCrossings || [];
const all = own.concat(
  (T.land?.levelCrossings || []).filter((c) => !own.some((o) => Math.hypot(o.x - c.x, o.y - c.y) < 30)),
);
// signs for motor traffic only: a cycle path beside the road would double every post
map.levelCrossings = all.map((c) => ({
  ...c,
  roads: (c.roads || []).filter((r) => r.cat !== 'cycle' && r.cat !== 'foot'),
}));

const drain = (g) => {
  let r = g.next();
  while (!r.done) r = g.next();
  return r.value;
};
const round = (v) => Math.round(v * 100) / 100;

const signs = [];

// E4 (#1714): the sign at the way into a car park, on the right of the nearest street, facing who drives up to it
const PARKING_MIN_AREA = 400;
function parkingSign(lot) {
  const p = lot.poly;
  if (!p || p.length < 3) return null;
  let area = 0;
  for (let i = 0, j = p.length - 1; i < p.length; j = i++) area += p[j][0] * p[i][1] - p[i][0] * p[j][1];
  if (Math.abs(area) / 2 < PARKING_MIN_AREA) return null;
  const cx = p.reduce((s, q) => s + q[0], 0) / p.length,
    cy = p.reduce((s, q) => s + q[1], 0) / p.length;
  let best = null;
  for (const r of map.roadsNear(cx, cy, 50)) {
    if (
      !['major', 'normal', 'minor'].includes(r.cat) ||
      /motorway|trunk|service|track/.test(r.type || '') ||
      r.bridge ||
      r.tunnel
    )
      continue;
    for (let i = 1; i < r.pts.length; i++) {
      const [ax, ay] = r.pts[i - 1],
        [bx, by] = r.pts[i],
        dx = bx - ax,
        dy = by - ay,
        length = Math.hypot(dx, dy);
      if (length < 1) continue;
      const t = Math.max(0, Math.min(1, ((cx - ax) * dx + (cy - ay) * dy) / (length * length)));
      const x = ax + dx * t,
        y = ay + dy * t,
        d = Math.hypot(cx - x, cy - y);
      if (!best || d < best.d) best = { d, x, y, ux: dx / length, uy: dy / length, road: r };
    }
  }
  if (!best || best.d > 50) return null;
  // drive so that the lot lies on the right
  const side = -best.uy * (cx - best.x) + best.ux * (cy - best.y) >= 0 || best.road.oneway ? 1 : -1;
  const ux = best.ux * side,
    uy = best.uy * side,
    off = (best.road.width || 6) / 2 + 0.9;
  const x = best.x - uy * off,
    y = best.y + ux * off;
  return onCarriageway(map, x, y) ? null : { x, y, a: Math.atan2(-uy, -ux) };
}
// Signs and plates that hang on the planned ones (#1714): the end of a mandatory cycle path (G12) at each end with a
// G11, "except cyclists" under a one-way sign where the road data says so, and the bend of a priority road under B1
const LATERAL = 0.6;
function extraSigns(s) {
  const out = [];
  const plate = (id, height) =>
    out.push({ id, x: s.x, y: s.y, a: s.a, clear: Math.max(0.3, (s.clear || 2.2) - height) });
  if (s.id === 'G11' && s.arm?.node) {
    const { ux, uy, node } = s.arm;
    const off = (s.road.width || 2) / 2 + LATERAL;
    const x = node[0] + ux * 3 + uy * off,
      y = node[1] + uy * 3 - ux * off;
    if (!onCarriageway(map, x, y)) out.push({ id: 'G12', x, y, a: Math.atan2(uy, ux), clear: 2.2 });
  }
  if ((s.id === 'C2' || s.id === 'C3') && s.road?.owb) plate('OB-uitgezonderd-fiets', 0.33);
  if (s.id === 'B1' && s.road?.name && s.arm) {
    const bend = priorityBend(s.road, s.arm);
    if (bend) plate(bend > 0 ? 'OB-voorrangsweg-rechts' : 'OB-voorrangsweg-links', 0.53);
  }
  return out;
}

// 1 when the priority road of this arm turns right at the junction, -1 left, 0 when it (also) goes straight on
function priorityBend(road, arm) {
  const [nx, ny] = road.pts[arm.idx];
  const ix = -arm.ux,
    iy = -arm.uy;
  let best = null;
  for (const r of map.roadsNear(nx, ny, 3)) {
    if (r.name !== road.name) continue;
    for (let k = 0; k < r.pts.length; k++) {
      if (Math.hypot(r.pts[k][0] - nx, r.pts[k][1] - ny) > 0.5) continue;
      for (const d of [-1, 1]) {
        const q = r.pts[k + d];
        if (!q) continue;
        const length = Math.hypot(q[0] - nx, q[1] - ny) || 1;
        const ox = (q[0] - nx) / length,
          oy = (q[1] - ny) / length;
        // the arm itself
        if (ox * arm.ux + oy * arm.uy > 0.95) continue;
        const straight = ix * ox + iy * oy;
        if (!best || straight > best.straight) best = { straight, cross: ix * oy - iy * ox };
      }
    }
  }
  return !best || best.straight > Math.cos((55 * Math.PI) / 180) ? 0 : Math.sign(best.cross);
}

// the data names one road at a crossing up to three times (its ways meet there): one post per sign and direction
const crossingPosts = [];
function doubled(s) {
  if (!/^(J10|SPOOR-baken)/.test(s.id)) return false;
  if (crossingPosts.some((o) => o.id === s.id && Math.hypot(o.x - s.x, o.y - s.y) < 12 && Math.cos(o.a - s.a) > 0.8))
    return true;
  crossingPosts.push(s);
  return false;
}

// A sign stands where street imagery saw it (#1714). The positions are a few metres off, so one that lands on
// the asphalt steps aside to the nearest verge (right of the traffic first) instead of being left out
const VERGE_REACH = 14;
function verge(x, y, a) {
  if (!onCarriageway(map, x, y)) return [x, y];
  // right of the traffic that reads the board: a is where the board faces, so the traffic heads the other way
  const rx = Math.sin(a),
    ry = -Math.cos(a);
  for (let d = 0.5; d <= VERGE_REACH; d += 0.5)
    for (const side of [d, -d])
      if (!onCarriageway(map, x + rx * side, y + ry * side)) return [x + rx * side, y + ry * side];
  // a corner of a wide junction: nothing free beside it, so the nearest free spot in any direction
  for (let d = 2; d <= VERGE_REACH; d += 0.5)
    for (let turn = 0; turn < 16; turn++) {
      const x1 = x + Math.cos((turn * Math.PI) / 8) * d,
        y1 = y + Math.sin((turn * Math.PI) / 8) * d;
      if (!onCarriageway(map, x1, y1)) return [x1, y1];
    }
  return null;
}
const taken = new Map();
function keepReal(it, id, a) {
  const cell = `${Math.floor(it.x / 8)},${Math.floor(it.y / 8)}`;
  for (let dx = -1; dx <= 1; dx++)
    for (let dy = -1; dy <= 1; dy++) {
      const near = taken.get(`${Math.floor(it.x / 8) + dx},${Math.floor(it.y / 8) + dy}`) || [];
      // the same board seen twice: same sign, same way, within two metres
      if (near.some((o) => o.id === id && Math.hypot(o.x - it.x, o.y - it.y) < 2 && Math.cos(o.a - a) > 0.7)) {
        realCount.twice++;
        return null;
      }
    }
  if (!signById(id)) {
    realCount.unknown++;
    return null;
  }
  const at = verge(it.x, it.y, a);
  if (!at) {
    realCount.dropped++;
    return null;
  }
  realCount[at[0] === it.x && at[1] === it.y ? 'placed' : 'aside']++;
  (taken.get(cell) || taken.set(cell, []).get(cell)).push({ id, x: it.x, y: it.y, a });
  return at;
}

const places = [];
const decor = [];
const towns = worldTownSigns() || [];
// the real sign positions from street imagery lead over the rules (mapillarysigns.js)
const realFile = new URL('../../../game/data/mapillary_borden.json.gz', import.meta.url);
const real = fs.existsSync(realFile) ? buildIndex(JSON.parse(zlib.gunzipSync(fs.readFileSync(realFile)))) : null;
const realCount = { total: real?.n || 0, placed: 0, aside: 0, dropped: 0, unknown: 0, twice: 0 };
const street = await streetLayout(map);

// Blocks of tiles, each with a margin loaded round it: the whole province does not fit in memory at once
const BLOCK = 6;
const blocks = new Map();
for (const t of Object.values(T.index.tiles)) {
  const key = `${Math.floor(t.i / BLOCK)},${Math.floor(t.j / BLOCK)}`;
  if (!blocks.has(key)) blocks.set(key, [Math.floor(t.i / BLOCK), Math.floor(t.j / BLOCK)]);
}

const [fort] = monumentDecorItems('bourtange');
const fortTile = fort && tileIndexOf(fort.x, fort.y);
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
    return Math.floor(i / BLOCK) === bi && Math.floor(j / BLOCK) === bj;
  };
  const planned = drain(roadSignsForMapSteps(map));
  // the rules give the signs where no picture saw one; every real board stands on its own spot
  const merged = real ? drain(mergeSignsSteps(planned, real, { add: false })).signs : planned;
  const put = (s) => {
    if (doubled(s)) return;
    signs.push([round(s.x), round(s.y), round(s.a), round(s.clear || 2.2), s.id]);
    for (const e of extraSigns(s))
      if (signById(e.id)) signs.push([round(e.x), round(e.y), round(e.a), round(e.clear), e.id]);
  };
  for (const s of merged) if (!s.real && signById(s.id) && inside(s.x, s.y)) put(s);
  if (real) {
    // the rule that matched a real board gives its height and its arm, the picture the sign itself
    const x0 = 330 + 1000 * BLOCK * bi,
      y0 = 75 + 1000 * BLOCK * bj;
    const matched = new Map(merged.filter((s) => s.real).map((s) => [`${s.x},${s.y}`, s]));
    for (const it of real.items) {
      if (it.x < x0 || it.y < y0 || it.x >= x0 + 1000 * BLOCK || it.y >= y0 + 1000 * BLOCK || !inside(it.x, it.y))
        continue;
      const plan = matched.get(`${it.x},${it.y}`);
      const a = it.a ?? plan?.a ?? 0;
      const at = keepReal(it, it.id, a);
      if (at) put({ ...plan, id: it.id, x: at[0], y: at[1], a, clear: plan?.clear || 2.2 });
    }
  }
  for (const lot of facilitiesOf('parking')) {
    if (!inside(lot.x, lot.y)) continue;
    const s = parkingSign(lot);
    if (!s || !inside(s.x, s.y) || merged.some((o) => Math.hypot(o.x - s.x, o.y - s.y) < 2)) continue;
    signs.push([round(s.x), round(s.y), round(s.a), 2.2, 'E4']);
  }
  const x0 = 330 + 1000 * BLOCK * bi,
    y0 = 75 + 1000 * BLOCK * bj,
    size = 1000 * BLOCK;
  const near = towns.filter((t) => {
    const r = entryOf(t) || 0;
    return t.x + r > x0 && t.x - r < x0 + size && t.y + r > y0 && t.y - r < y0 + size;
  });
  if (near.length) {
    const roads = [...gridItems(map.roadGrid)];
    for (const it of drain(placeSignItemsSteps({ roads, towns, boardTowns: near, inTile: inside }))) {
      places.push([round(it.x), round(it.y), round(it.a), it.text[0], it.end ? 1 : 0]);
    }
  }
  if (fort && inside(fort.x, fort.y)) {
    for (const it of fitMonumentDecor(map, monumentDecorItems('bourtange'))) decor.push([it.kind, it.x, it.y, it.a]);
  }
  for (let i = bi * BLOCK; i < (bi + 1) * BLOCK; i++) {
    for (let j = bj * BLOCK; j < (bj + 1) * BLOCK; j++) {
      const key = tileKey(i, j);
      if (T.store.has(key)) street.tile(i, j);
    }
  }
  for (const k of keys) T.store.unpin(k);
  if (++done % 20 === 0) console.error(`scenery export: ${done}/${blocks.size} blocks, ${signs.length} signs`);
}

const laid = street.finish();
// the street records can run into millions: a binary file beside the JSON
fs.writeFileSync(`${output}.street`, laid.data);
fs.writeFileSync(
  output,
  JSON.stringify({
    signs,
    realSigns: realCount,
    places,
    decor,
    streetKinds: laid.kinds,
    works: laid.works,
  }),
);
console.log(
  JSON.stringify({
    signs: signs.length,
    realSigns: realCount,
    placeSigns: places.length,
    decor: decor.length,
    street: laid.counts,
  }),
);
process.exit(0);
