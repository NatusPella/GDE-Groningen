import { ERFGOED_DATA } from './heroerfgoed_data.js';
import { churchEntry } from './heroerfgoed_churches.js';
import { borgEntry } from './heroerfgoed_manors.js';
import { molenEntry } from './heroerfgoed_mills.js';
import { boerderijEntry } from './heroerfgoed_farms.js';
import { overigEntry } from './heroerfgoed_misc.js';

// Erfgoed-hero's: het register (docs/LANDMARKS-HERO-ERFGOED.md). Per groep een eigen bestand met de bouwers en de specs; hier worden de
// rijen uit heroerfgoed_data.js (de echte omtrekken) aan de bouwer van hun soort gekoppeld. heroregistry.js neemt ERFGOED_ENTRIES en
// ERFGOED_FOOTPRINTS over (de enige regel in het gedeelde register). Samen spelen: statisch en deterministisch, niets over het net.

const BUILDERS = { kerk: churchEntry, borg: borgEntry, molen: molenEntry, boerderij: boerderijEntry, poort: overigEntry, toren: overigEntry };
const EXTRA = {
  kerk: { tri0: [4000, 60000], tri1: [200, 6500], reach: 1.1 },
  borg: { tri0: [5000, 60000], tri1: [300, 6500], reach: 1.1 },
  molen: { tri0: [1500, 60000], tri1: [250, 6500], reach: 1.1 },
  boerderij: { tri0: [3000, 60000], tri1: [90, 6500], reach: 1 },
  poort: { tri0: [1200, 60000], tri1: [40, 6500], reach: 1 },
  toren: { tri0: [4000, 60000], tri1: [250, 6500], reach: 1.2 },
};

export const ERFGOED_ENTRIES = [];
export const ERFGOED_FOOTPRINTS = [];
for (const row of ERFGOED_DATA) {
  const mk = BUILDERS[row.kind];
  if (!mk) continue;
  const e = mk(row);
  if (!e) continue;
  ERFGOED_ENTRIES.push({ reach: 1, ...EXTRA[row.kind], ...e, row });
  ERFGOED_FOOTPRINTS.push({ entry: row.id, key: row.key, x: row.x, y: row.y, len: row.len, wid: row.wid, angle: row.angle, osm: row.osm, area: row.area, cx: row.cx, cy: row.cy });
}
