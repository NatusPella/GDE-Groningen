import { fileURLToPath } from 'node:url';
// De hoogte van daken uit AHN (CC0, PDOK): nDSM = oppervlak (dsm_05m, 2 m cel) min maaiveld (dtm_05m, 2 m cel), per punt in kaartmeters
// (data/cache/ahn, of GDE_AHN_SRC). Dev-gereedschap voor de modellen van stad 3 (docs/LANDMARKS-STAD-3.md): hoogte per volume uit gemeten data.
import fs from 'node:fs';
import path from 'node:path';
import { readGeoTiff } from './geotiff_min.mjs';
import { RD_ORIGIN_X, RD_ORIGIN_Y } from '../../game/js/rdnew.js';
const SRC = process.env.GDE_AHN_SRC || fileURLToPath(new URL('../../data/cache/ahn', import.meta.url));
const cache = new Map();
function tile(kind, kx, ky) {
  const k = `${kind}_${kx}_${ky}`;
  if (!cache.has(k)) { const f = path.join(SRC, `${kind}_05m_2m_${kx}_${ky}.tif`); cache.set(k, fs.existsSync(f) ? readGeoTiff(f) : null); }
  return cache.get(k);
}
const at = (t, rx, ry) => {
  if (!t) return NaN;
  const x = Math.floor((rx - t.tie[3]) / t.scale[0]), y = Math.floor((t.tie[4] - ry) / t.scale[1]);
  if (x < 0 || y < 0 || x >= t.width || y >= t.height) return NaN;
  const v = t.data[y * t.width + x];
  return v > 1e30 ? NaN : v;
};
// kaartmeters -> { dsm, dtm, h } (m NAP en m boven maaiveld)
export function ndsmAt(x, y) {
  const rx = x + RD_ORIGIN_X, ry = RD_ORIGIN_Y - y, kx = Math.floor(rx / 1000), ky = Math.floor(ry / 1000);
  const s = at(tile('dsm', kx, ky), rx, ry), g = at(tile('dtm', kx, ky), rx, ry);
  return { dsm: s, dtm: g, h: s - g };
}
