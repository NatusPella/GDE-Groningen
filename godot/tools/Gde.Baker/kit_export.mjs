// The landmark kits of the province (game/landmarkkits.json: churches, mills, towers, borgen, farms, silos, stations and
// the bank buildings at the locks), as ommelandlandmarks.js places them. Used by hero_export.mjs, which writes them with
// the other landmark models; the footprint under a church, mill or borg is left out, as the game hides it.
import fs from 'node:fs';
import path from 'node:path';
import { registerHooks } from 'node:module';

export async function loadKits(world) {
  registerHooks({
    load(url, ctx, next) {
      const res = next(url, ctx);
      if (!url.endsWith('/game/js/ommelandlandmarks.js')) return res;
      return { ...res, source: `${res.source.toString()}\nexport { prepareLandmarks };\n` };
    },
  });
  const game = new URL('../../../game/', import.meta.url);
  const js = (file) => import(new URL(`js/${file}`, game).href);
  const json = (file) => JSON.parse(fs.readFileSync(new URL(file, game), 'utf8'));
  process.env.GAME_WORLD = path.resolve(world);
  const { loadGameWorld, loadArea } = await import('../../../scripts/worldload.mjs');
  const T = await loadGameWorld();
  if (!T) throw new Error(`no province world in ${world}`);
  const map = T.world.map || T.world;
  const { prepareLandmarks, lonelyKitItem } = await js('ommelandlandmarks.js');
  const K = await js('landmarkkit.js');
  (await js('countryfield.js')).setCountryBounds(map.meta.bounds); // the kits stand outside the city only
  const { provExtraItems } = await js('provincekits.js');
  const items = json('landmarkkits.json').items;
  // a church or station without an outline is fitted to what the tiles have there
  for (const it of items.filter(lonelyKitItem)) await loadArea(T, [it.x - 120, it.y - 120, it.x + 120, it.y + 120]);
  const list = prepareLandmarks(items, map);
  K.setKitList(list);
  list.push(...prepareLandmarks(provExtraItems(items, json('sluizen.json').sluizen), map));
  for (const p of list)
    if (p.wierde && map.roadsNear && K.wierdeOnRoad(p, map.roadsNear(p.x, p.y, K.wierdeRadius(p) + 8)))
      p.wierde = false;

  const CELL = 200,
    grid = new Map();
  for (const p of list) {
    if (!K.COVER_KINDS.has(p.kind)) continue;
    const reach = Math.max(p.len || 0, p.wid || 0) / 2 + 12;
    for (let i = Math.floor((p.x - reach) / CELL); i <= Math.floor((p.x + reach) / CELL); i++) {
      for (let j = Math.floor((p.y - reach) / CELL); j <= Math.floor((p.y + reach) / CELL); j++) {
        const key = `${i},${j}`;
        if (!grid.has(key)) grid.set(key, []);
        grid.get(key).push(p);
      }
    }
  }
  const covers = (b) =>
    (
      grid.get(
        `${Math.floor((b.bounds[0] + b.bounds[2]) / 2 / CELL)},${Math.floor((b.bounds[1] + b.bounds[3]) / 2 / CELL)}`,
      ) || []
    ).some((p) => K.kitCoversBuilding(p, b));
  return { list, covers, geometry: (p, far) => K.landmarkGeometry(p, far ? K.LOD_MASS : K.LOD_FULL) };
}
