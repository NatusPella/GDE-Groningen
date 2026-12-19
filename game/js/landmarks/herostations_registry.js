import { STATION_FOOTPRINTS } from './herostationfootprints.js';
import { makeStation, farStation } from './herostations_buildings.js';
import { makeTrappenhuis, makeLiftkoker } from './herostations_links.js';
import { makePerrondak, makeHalte, makeBusoverkapping, makeFietsenstalling, makePerronset, makeKiosk, farCanopy } from './herostations_canopies.js';

// Stations-hero: the registry of the station models (docs/STATIONS-HERO.md). One model per type, style, size class and height; the
// footprint table (herostationfootprints.js, made from the OSM outlines) says where each stands. A building of the map gets its station
// model when its centre lies within MATCH_R of a table row: the stations have no name in the map data, so the place is the key.
// Samen spelen: static and deterministic; the same row gives the same triangles for every player and nothing is sent.
const MAKERS = { streekstation: makeStation, stationsgebouw: makeStation, perrondak: makePerrondak, halte: makeHalte, busoverkapping: makeBusoverkapping, fietsenstalling: makeFietsenstalling, perronset: makePerronset, kiosk: makeKiosk, trappenhuis: makeTrappenhuis, liftkoker: makeLiftkoker };
const FAR = { streekstation: farStation, stationsgebouw: farStation, perrondak: farCanopy, halte: farCanopy, busoverkapping: farCanopy, fietsenstalling: farCanopy, perronset: farCanopy, kiosk: farCanopy, trappenhuis: farCanopy, liftkoker: farCanopy };
// triangle bounds per type and level (hero-licht: 6 000 to 20 000 for the buildings; a shelter or a bike store of a few square metres carries less)
export const STATION_TRIS = {
  streekstation: { tri0: [3000, 30000], tri1: [400, 6500] },
  stationsgebouw: { tri0: [8000, 30000], tri1: [800, 6500] },
  perrondak: { tri0: [3000, 30000], tri1: [300, 6500] },
  halte: { tri0: [900, 20000], tri1: [200, 6500] },
  busoverkapping: { tri0: [800, 20000], tri1: [250, 6500] },
  fietsenstalling: { tri0: [2000, 20000], tri1: [300, 6500] },
  perronset: { tri0: [1500, 15000], tri1: [150, 4000] },
  kiosk: { tri0: [400, 8000], tri1: [100, 3000] },
  trappenhuis: { tri0: [1500, 20000], tri1: [300, 5000] },
  liftkoker: { tri0: [400, 8000], tri1: [100, 3000] },
};
export const MATCH_R = 8;
const CELL = 64;

const hashStr = (s) => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 0).toString(36); };

export const STATION_ENTRIES = [];
const BY_ID = new Map();
const GRID = new Map();
const entryOf = (row) => {
  const id = `stn-${row.type}-${hashStr(JSON.stringify(row.style))}-h${Math.round(row.h * 10)}`;
  let e = BY_ID.get(id);
  if (!e) {
    e = { id, keys: [], realH: row.h, build: MAKERS[row.type](row.style), far: FAR[row.type], reach: 1, station: row.type, ...STATION_TRIS[row.type] };
    BY_ID.set(id, e); STATION_ENTRIES.push(e);
  }
  return e;
};
for (const row of STATION_FOOTPRINTS) {
  row.entryId = entryOf(row).id;
  const k = `${Math.floor(row.x / CELL)},${Math.floor(row.y / CELL)}`;
  if (!GRID.has(k)) GRID.set(k, []);
  GRID.get(k).push(row);
}
export const stationEntry = (id) => BY_ID.get(id) || null;
// the entry of a free-standing site or a platform set (herostations_layer3d.js): type, style and height give the model
export const siteEntry = (type, style, h) => entryOf({ type, style, h });

// the table row of a building (or null): its centre within MATCH_R of a row; cached on the building
export function stationRowFor(b) {
  if (b._stnRow !== undefined) return b._stnRow;
  let hit = null;
  if (b.pts && b.pts.length >= 3) {
    let x = 0, y = 0;
    for (const p of b.pts) { x += p[0]; y += p[1]; }
    x /= b.pts.length; y /= b.pts.length;
    const cx = Math.floor(x / CELL), cy = Math.floor(y / CELL);
    let best = MATCH_R;
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const r of GRID.get(`${cx + i},${cy + j}`) || []) {
      const d = Math.hypot(r.x - x, r.y - y);
      if (d < best) { best = d; hit = r; }
    }
  }
  b._stnRow = hit;
  return hit;
}
export const stationEntryFor = (b) => { const r = stationRowFor(b); return r ? BY_ID.get(r.entryId) : null; };
