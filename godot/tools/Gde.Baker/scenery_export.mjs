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
const { onCarriageway } = await js('roadsigns/placement.js');
const { buildIndex, mergeSignsSteps } = await js('mapillarysigns.js');
const { streetLayout } = await import('./street_export.mjs');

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
// the real sign positions from street imagery lead over the rules (mapillarysigns.js)
const realFile = new URL('../../../game/data/mapillary_borden.json.gz', import.meta.url);
const real = fs.existsSync(realFile) ? buildIndex(JSON.parse(zlib.gunzipSync(fs.readFileSync(realFile)))) : null;
let realSigns = 0;
const street = await streetLayout(map);

// Blocks of tiles, each with a margin loaded round it: the whole province does not fit in memory at once
const BLOCK = 6;
// the tiles the baker bakes: the city tiles of index.json, or with the province every tile
const cityTiles = new Set(JSON.parse(fs.readFileSync(path.join(world, 'index.json'), 'utf8')).cityTiles);
const wanted = (key) => !cityOnly || cityTiles.has(key);
const blocks = new Map();
for (const t of Object.values(T.index.tiles)) {
  if (!wanted(tileKey(t.i, t.j))) continue;
  const key = `${Math.floor(t.i / BLOCK)},${Math.floor(t.j / BLOCK)}`;
  if (!blocks.has(key)) blocks.set(key, [Math.floor(t.i / BLOCK), Math.floor(t.j / BLOCK)]);
}

const { partsToWorld } = await js('waterplekken.js');
const { dropWaterParts } = await js('propfilter.js');
const { WATER_Y } = await js('util.js');
const waterSpots = json('waterplekken.json').plekken;
const water = []; // [shape, x, y, height of the underside, width, height, depth, yaw, colour]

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
  const planned = drain(roadSignsForMapSteps(map));
  const merged = real ? drain(mergeSignsSteps(planned, real, { blocked: (x, y) => onCarriageway(map, x, y) })).signs : planned;
  for (const s of merged) {
    if (!inside(s.x, s.y)) continue;
    const c = signById(s.id);
    if (!c) continue;
    if (s.real) realSigns++;
    signs.push([round(s.x), round(s.y), round(s.a), round(s.clear || 2.2), s.id]);
    if (!catalog[s.id]) {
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
  for (const p of waterSpots) {
    if (!inside(p.x, p.y)) continue;
    for (const q of dropWaterParts(partsToWorld(p), map, p)) water.push([q.s, round(q.x), round(q.z), round(WATER_Y + q.y), round(q.w), round(q.h), round(q.d), round(q.ry), q.c]);
  }
  for (let i = bi * BLOCK; i < (bi + 1) * BLOCK; i++) {
    for (let j = bj * BLOCK; j < (bj + 1) * BLOCK; j++) {
      const key = tileKey(i, j);
      if (T.store.has(key) && wanted(key)) street.tile(i, j);
    }
  }
  for (const k of keys) T.store.unpin(k);
  if (++done % 20 === 0) console.error(`scenery export: ${done}/${blocks.size} blocks, ${signs.length} signs`);
}

const boardsFile = path.join(world, 'wegwijzers.json.gz');
const boards = !fs.existsSync(boardsFile) ? [] : decodeWayfinding(JSON.parse(zlib.gunzipSync(fs.readFileSync(boardsFile))))
  .map((b) => [b.x, b.y, b.a, b.panels.map((p) => [p.deg, p.lines.map((l) => [l.n, l.km])])]);

const marinas = json('marinas.json').marinas.map((m) => ({ name: m.name, fingers: m.fingers, berths: m.berths.map((b) => [b.x, b.y, b.a, b.k]) }));

const kinds = SHOP_KINDS.map((k) => ({ kind: k, sign: WINKEL[k].sign, awning: WINKEL[k].awning, outside: WINKEL[k].buiten, names: WINKEL[k].names }));
const laid = street.finish();
// the street records can run into millions: a binary file beside the JSON
// neon signs at cafés and snack bars (ambienceplan.js planNeon), but for every one of them and not only in the city centre;
// [door x, door y, outward angle, side step along the wall, height, width, text, colour]
const { NEON, NEON_TEKSTEN, zaad, maakRnd } = await js('ambiencedata.js');
const neon = [];
const taken = new Map();
for (const z of json('horecazaken.json').zaken) {
  if (!NEON.soorten.includes(z[4]) || z[6] !== 1) continue;
  const [cx, cy] = [Math.floor(z[0] / 14), Math.floor(z[1] / 14)];
  let near = false;
  for (let i = cx - 1; i <= cx + 1; i++) for (let j = cy - 1; j <= cy + 1; j++) near ||= (taken.get(`${i},${j}`) || []).some((u) => Math.hypot(u[0] - z[0], u[1] - z[1]) < 14);
  if (near) continue;
  (taken.get(`${cx},${cy}`) || taken.set(`${cx},${cy}`, []).get(`${cx},${cy}`)).push(z);
  const rnd = maakRnd(zaad(`neon|${z[0]}|${z[1]}`));
  const text = NEON_TEKSTEN[Math.floor(rnd() * NEON_TEKSTEN.length)];
  const side = (rnd() < 0.5 ? -1 : 1) * Math.min(1.9, Math.max(0.9, z[3] * 0.3));
  neon.push([z[0], z[1], z[2], round(side), round(NEON.hoogte + 0.35 + rnd() * 0.3), round(NEON.breed * (0.85 + rnd() * 0.3)), text.tekst, text.kleur]);
}
// football pitches (soccerfield3d.js): stripes, lines, goals, flags and benches; nets are left out. Per pitch the quads
// about its middle: [x, y, turf [12 numbers and a colour per quad], props [the same]]
const { bouwVeldLagen } = await js('soccerfieldmesh.js');
const fields = json('voetbalvelden.json').velden.filter((v) => !cityOnly || cityTiles.has(tileKey(...tileIndexOf(v.x, v.y)))).map((v) => {
  const layers = bouwVeldLagen([v], () => 0, v);
  const quads = (layer) => {
    const out = [];
    for (let q = 0; q < layer.pos.length; q += 12) {
      for (let k = 0; k < 12; k += 3) out.push(round(layer.pos[q + k] - v.x), Math.round(layer.pos[q + k + 1] * 1000) / 1000, round(layer.pos[q + k + 2] - v.y));
      const [r, g, b] = [0, 1, 2].map((c) => Math.round(layer.col[q + c] ** (1 / 2.2) * 255));
      out.push((r << 16) | (g << 8) | b);
    }
    return out;
  };
  return [v.x, v.y, quads(layers.turf), quads(layers.props)];
});
fs.writeFileSync(`${output}.street`, laid.data);
fs.writeFileSync(output, JSON.stringify({ kinds, shops, catalog, signs, places, boards, marinas, decor, streetKinds: laid.kinds, works: laid.works, neon, water, fields }));
console.log(JSON.stringify({ shops: shops.length, signs: signs.length, realSigns, placeSigns: places.length, signposts: boards.length, marinas: marinas.length, decor: decor.length, street: laid.counts, neon: neon.length, waterParts: water.length, fields: fields.length }));
process.exit(0);
