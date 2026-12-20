import * as O from './stad3offices.js';
import { STAD3 } from './stad3data.js';

// Hero-landmarks stad 3 (docs/LANDMARKS-STAD-3.md): the registry rows and footprints of the new models, appended by heroregistry.js
// and herofootprints.js (same shape as the other heroes). `keys`: the building keys (b.name; the real names in the map data, and the
// game's nicknames); `place`: for a building without a name in the map data, its centre (heroEntryFor matches the place alone);
// `angleRef`: the table's footprint angle: the box of the live outline can come out turned by half a circle (a rectangle has two equal
// boxes) and these models are not symmetric, so herolayer3d.js turns it to the table's side.
const row = (id) => STAD3.find((r) => r.id === id);
const E = (m, keys, build, far, extra = {}) => {
  const r = row(m.id);
  return { id: m.id, label: m.label || m.sign, keys, realH: m.realH, build, far, tri0: [15000, 60000], tri1: [500, 6500], reach: 1.5, angleRef: r.angle, place: null, ...extra };
};
export const STAD3_ENTRIES = [
  E(O.GASDIENST, ['Gasuniegebouw', 'Apenrots', 'Gasdienst Noord'], O.gasdienst.build, O.gasdienst.far),
  E(O.STUDIEDIENST, ['Rijkskantoor Kempkensberg', 'Cruiseschip', 'Studiedienst'], O.studiedienst.build, O.studiedienst.far),
  E(O.ZORGTOREN, ['Menzistoren', 'Zorgtoren Noord'], O.zorgtoren.build, O.zorgtoren.far, { tri0: [6000, 60000], tri1: [200, 6500] }),
  E(O.GASDIENSTBIJGEBOUW, ['Gasdienst Noord, bijgebouw'], O.gasdienstbijgebouw.build, O.gasdienstbijgebouw.far, { reach: 1, tri0: [1000, 60000], tri1: [100, 6500], place: { x: row('gasdienstbijgebouw').x, y: row('gasdienstbijgebouw').y, r: 14, minH: 8, minSpan: 12 } }),
  E(O.OOSTERPOORT, ['De Oosterpoort', 'Oosterpoort'], O.oosterpoort.build, O.oosterpoort.far, { reach: 1.3, tri0: [6000, 60000], place: { x: row('oosterpoort').x, y: row('oosterpoort').y, r: 45, minH: 15, minSpan: 100 } }),
  E(O.CASCADE, ['Cascade', 'Cascadehuis'], O.cascade.build, O.cascade.far, { reach: 1.2, tri0: [15000, 60000] }),
  E(O.TELECOMHUIS, ['KPN Borg', 'Telecomhuis Noord'], O.telecomhuis.build, O.telecomhuis.far, { reach: 1.3 }),
];
export const STAD3_FOOTPRINTS = STAD3.map((r) => ({ entry: r.entry, key: r.key, alt: STAD3_ENTRIES.find((e) => e.id === r.entry).keys, x: r.x, y: r.y, len: r.len, wid: r.wid, angle: r.angle, ring: r.ring }));
