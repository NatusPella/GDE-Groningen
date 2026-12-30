// Reference output for `verify-city` (the city part of the pack_tiles.mjs chain).
//   GDE_PROVINCE_SRC=<data/cache/province> node city.mjs <dir>
// <dir>/layers.json keeps what the province build gives for the city tiles (some minutes to make; delete it after a
// change of the build). <dir>/city.txt: the inputs, then per step the JavaScript output, one "tag\tjson" per line.
import '../../../../scripts/node3d.mjs';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { readStad } from '../../../../scripts/world/pack_tiles.mjs';
import { osmCityLayers, isHandBuilding } from '../../../../scripts/world/stad_laag.mjs';
import { cityCoverFromMask, buildCityCover } from '../../../../scripts/world/citycover.mjs';
import * as SW from '../../../../scripts/world/stad_wegen.mjs';
import { cityRail } from '../../../../scripts/world/stad_spoor.mjs';
import { tidyCity } from '../../../../scripts/world/stad_na.mjs';
import { flattenBusLaneCrossings } from '../../../../scripts/world/profile.mjs';
import { applyMapExtras } from '../../../../game/js/mapdata.js';
import { polygonBounds } from '../../../../game/js/util.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../..');
const dir = process.argv[2];
if (!dir) throw new Error('usage: node city.mjs <dir>');
fs.mkdirSync(dir, { recursive: true });
const clone = (v) => structuredClone(v);
const fd = fs.openSync(path.join(dir, 'city.txt'), 'w');
const line = (tag, v) => fs.writeSync(fd, `${tag}\t${JSON.stringify(v === undefined ? null : v)}\n`);
const rows = (tag, list) => {
  line(tag + ':n', (list || []).length);
  for (const r of list || []) line(tag, r);
};

const city = readStad(path.join(ROOT, 'game'));
const extras = JSON.parse(fs.readFileSync(path.join(ROOT, 'game/mapextras.json'), 'utf8'));
const cover = cityCoverFromMask(city.mask);
const lagen = [...new Set([...city.fromOsm])];

const cacheFile = path.join(dir, 'layers.json');
let layers;
if (fs.existsSync(cacheFile)) layers = JSON.parse(fs.readFileSync(cacheFile, 'utf8'));
else {
  layers = await osmCityLayers(new Set(city.tiles), (x, y) => cover.inside(x, y), lagen, clone(city.data));
  fs.writeFileSync(cacheFile, JSON.stringify(layers));
}
// a copy through JSON, so both sides start from the same values
layers = JSON.parse(JSON.stringify(layers));
const data = clone(city.data);
for (const l of lagen) if (l !== 'roads' && l !== 'rails') data[l] = layers[l];
const wegen = layers.wegen;

line('data', data);
line('wegen', wegen);
line('extras', extras);
line('mask', city.mask);

// ---- the cover
line(
  'shares',
  city.tiles.map((k) => {
    const [a, b] = k.split('_').map(Number);
    return cover.tileShare(a - 0, b - 0);
  }),
);
const forCover = {
  meta: data.meta,
  roads: wegen.roads,
  buildings: (data.buildings || []).map((b) => ({ bounds: polygonBounds(b.pts) })),
  water: data.water,
  trees: data.trees,
};
line('built', buildCityCover(forCover).mask());

// ---- the road steps
const cut = SW.cutToCover(wegen.roads.map(SW.cityRoadRow), (x, y) => cover.inside(x, y));
rows('cut', cut);
line('chainDuals', SW.chainDuals(cut));
line('gaps1', SW.closeGaps(cut));
line('ribbons', SW.separateRibbons(cut));
line('gaps2', SW.closeGaps(cut));
rows('joined', cut);

// ---- the track alone, on those roads
const forRail = clone(cut);
const rail = cityRail({ elements: wegen.elements, roads: forRail, bounds: data.meta.bounds });
for (const k of ['rails', 'stations', 'levelCrossings', 'railRoutes', 'railLifts']) rows('rail.' + k, rail[k]);
line('rail.cut', rail.cut);
rows('rail.roads', forRail);

// ---- the whole profile run
const d = clone(data);
const ex = clone(extras);
await SW.profileCity(d, clone(wegen), { lagen: ['roads', 'rails'], extras: ex, inside: (x, y) => cover.inside(x, y) });
for (const k of ['roads', 'rails', 'stations', 'levelCrossings', 'railRoutes', 'railLifts', 'perrons'])
  rows('profile.' + k, d[k]);
line('profile.lights', d.meta.trafficLights);
line('profile.extras', ex);

// ---- tidying, handwork, flats (the order of loadCityDataLaag)
const stats = await tidyCity(d, ex, city.mask);
for (const k of ['buildings', 'trees', 'furniture']) rows('tidy.' + k, d[k]);
line('tidy.stats', stats);
applyMapExtras(d, ex);
for (const k of ['buildings', 'roads', 'passageWays']) rows('extras.' + k, d[k]);
line('extras.meta', d.meta);
line('flats', flattenBusLaneCrossings(d.roads));
rows('final.roads', d.roads);
fs.closeSync(fd);
console.log('written ' + path.join(dir, 'city.txt'));
