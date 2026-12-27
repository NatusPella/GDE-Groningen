// Runs the JavaScript game's own rules for what stands along the roads and water and writes the result for the baker
// (format: Scenery.cs): the shops and their invented names, traffic signs, place name boards, signposts, marinas and
// the decor of the fortress town. Shop names are the invented ones of the game; names in the map data are never read.
//   node scenery_export.mjs <built world directory> <output file> [--city]
// Needs the vendored three.js (desktop/vendor-cache, or GDE_VENDOR_CACHE).
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import '../../../scripts/node3d.mjs';

const [world, output] = process.argv.slice(2).filter((a) => !a.startsWith('--'));
const cityOnly = process.argv.includes('--city');
if (!world || !output) throw new Error('usage: node scenery_export.mjs <built world directory> <output file> [--city]');
process.env.GAME_WORLD = path.resolve(world);
delete process.env.GDE_GAME_DIR;
delete process.env.GDE_PREBUILT_WORLD;

const js = (file) => import(new URL(`../../../game/js/${file}`, import.meta.url).href);
const json = (file) => JSON.parse(fs.readFileSync(new URL(`../../../game/${file}`, import.meta.url), 'utf8'));
const { loadGameWorld } = await import('../../../scripts/worldload.mjs');
const T = await loadGameWorld();
if (!T) throw new Error(`no province world in ${world}`);
const map = T.world.map || T.world;

const { tileIndexOf, tileKey } = await js('gdt.js');
const { gridItems } = await js('spatialgrid.js');
const { initFacilities, initShopPlaces, FAC } = await js('facilities.js');
const { spotsFrom } = await js('shopspots.js');
const { WINKEL, SHOP_KINDS } = await js('winkelkit.js');
const { roadSignsForMapSteps } = await js('roadsigns/placement.js');
const { signById } = await js('roadsigns/catalog.js');
const { decodeWayfinding } = await js('roadsigns/wayfinding.js');
const { placeSignItemsSteps, entryOf } = await js('placesigns.js');
const { worldTownSigns } = await js('worldplaces.js');
const { monumentDecorItems, fitMonumentDecor } = await js('monumentdecor.js');

const drain = (g) => { let r = g.next(); while (!r.done) r = g.next(); return r.value; };
const round = (v) => Math.round(v * 100) / 100;

initFacilities(map, json('facilities.json'));
initShopPlaces(map, json('shopplaces.json'));
const shops = spotsFrom(FAC.all).filter((s) => s.type).map((s) => [round(s.x), round(s.y), s.type, s.name]);

const catalog = {};
const signs = [];
const places = [];
const decor = [];
const towns = worldTownSigns() || [];

// Blocks of tiles, each with a margin loaded round it: the whole province does not fit in memory at once
const BLOCK = 6;
const blocks = new Map();
for (const t of Object.values(T.index.tiles)) {
  if (cityOnly && !(t.flags & 4)) continue;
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

  const inside = (x, y) => { const [i, j] = tileIndexOf(x, y); return Math.floor(i / BLOCK) === bi && Math.floor(j / BLOCK) === bj; };
  for (const s of drain(roadSignsForMapSteps(map))) {
    if (!inside(s.x, s.y)) continue;
    signs.push([round(s.x), round(s.y), round(s.a), round(s.clear), s.id]);
    if (!catalog[s.id]) {
      const c = signById(s.id);
      catalog[s.id] = { shape: c.shape || '', w: c.w, h: c.h, bg: c.bg || '', rim: c.rim || '' };
    }
  }
  const x0 = 330 + 1000 * BLOCK * bi, y0 = 75 + 1000 * BLOCK * bj, size = 1000 * BLOCK;
  const near = towns.filter((t) => { const r = entryOf(t) || 0; return t.x + r > x0 && t.x - r < x0 + size && t.y + r > y0 && t.y - r < y0 + size; });
  if (near.length) {
    const roads = [...gridItems(map.roadGrid)];
    for (const it of drain(placeSignItemsSteps({ roads, towns, boardTowns: near, inTile: inside }))) {
      places.push([round(it.x), round(it.y), round(it.a), it.text[0], it.end ? 1 : 0]);
    }
  }
  if (fort && inside(fort.x, fort.y)) {
    for (const it of fitMonumentDecor(map, monumentDecorItems('bourtange'))) decor.push([it.kind, it.x, it.y, it.a]);
  }
  for (const k of keys) T.store.unpin(k);
  if (++done % 20 === 0) console.error(`scenery export: ${done}/${blocks.size} blocks, ${signs.length} signs`);
}

const boardsFile = path.join(world, 'wegwijzers.json.gz');
const boards = !fs.existsSync(boardsFile) ? [] : decodeWayfinding(JSON.parse(zlib.gunzipSync(fs.readFileSync(boardsFile))))
  .map((b) => [b.x, b.y, b.a, b.panels.map((p) => [p.deg, p.lines.map((l) => [l.n, l.km])])]);

const marinas = json('marinas.json').marinas.map((m) => ({ name: m.name, fingers: m.fingers, berths: m.berths.map((b) => [b.x, b.y, b.a, b.k]) }));

const kinds = SHOP_KINDS.map((k) => ({ kind: k, sign: WINKEL[k].sign, awning: WINKEL[k].awning, outside: WINKEL[k].buiten, names: WINKEL[k].names }));
fs.writeFileSync(output, JSON.stringify({ kinds, shops, catalog, signs, places, boards, marinas, decor }));
console.log(JSON.stringify({ shops: shops.length, signs: signs.length, placeSigns: places.length, signposts: boards.length, marinas: marinas.length, decor: decor.length }));
process.exit(0);
