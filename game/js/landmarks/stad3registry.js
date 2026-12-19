import { GASDIENST, buildGasdienst, farGasdienst } from './energyhq.js';
import { STUDIEDIENST, buildStudiedienst, farStudiedienst } from './studyoffice.js';
import { PENSIOENBUREAU, buildPensioenbureau, farPensioenbureau } from './pensionoffice.js';
import { LEVENSWETENSCHAPPEN, ZORGTOREN, CASCADE, TELECOMHUIS, HANDELSHUIS, levenswetenschappen, zorgtoren, cascade, telecomhuis, handelshuis } from './stad3offices.js';
import { STAD3 } from './stad3data.js';

// Hero-landmarks stad 3 (docs/LANDMARKS-STAD-3.md): the registry rows and footprints of the new models, appended by heroregistry.js
// and herofootprints.js (same shape as the other heroes). `keys`: the building keys (b.name; the real names in the map data, and the
// game's nicknames); `place`: for a building without a name in the map data, its centre (heroEntryFor matches the place alone);
// `angleRef`: the table's footprint angle: the box of the live outline can come out turned by half a circle (a rectangle has two equal
// boxes) and these models are not symmetric, so herolayer3d.js turns it to the table's side.
const row = (id) => STAD3.find((r) => r.id === id);
const E = (m, keys, build, far, extra = {}) => {
  const r = row(m.id);
  return { id: m.id, label: m.label || m.sign, keys, realH: m.realH, build, far, tri0: [15000, 60000], tri1: [1200, 6500], reach: 1.5, angleRef: r.angle, place: null, ...extra };
};
export const STAD3_ENTRIES = [
  E(GASDIENST, ['Gasuniegebouw', 'Apenrots', 'Gasdienst Noord'], buildGasdienst, farGasdienst),
  E(STUDIEDIENST, ['Rijkskantoor Kempkensberg', 'Cruiseschip', 'Studiedienst'], buildStudiedienst, farStudiedienst),
  E(PENSIOENBUREAU, ['Pensioenbureau Noord'], buildPensioenbureau, farPensioenbureau, { place: { x: row('pensioenbureau').x, y: row('pensioenbureau').y, r: 14 } }),
  E(LEVENSWETENSCHAPPEN, ['Linnaeusborg', 'Levenswetenschappenhal'], levenswetenschappen.build, levenswetenschappen.far, { reach: 1.4, tri1: [800, 6500] }),
  E(ZORGTOREN, ['Menzistoren', 'Zorgtoren Noord'], zorgtoren.build, zorgtoren.far, { tri0: [6000, 60000], tri1: [200, 6500] }),
  E(CASCADE, ['Cascade', 'Cascadehuis'], cascade.build, cascade.far, { reach: 1.2, tri0: [15000, 60000] }),
  E(TELECOMHUIS, ['KPN Borg', 'Telecomhuis Noord'], telecomhuis.build, telecomhuis.far, { reach: 1.3 }),
  E(HANDELSHUIS, ['Het Groot Handelshuis'], handelshuis.build, handelshuis.far, { reach: 1.2 }),
];
export const STAD3_FOOTPRINTS = STAD3.map((r) => ({ entry: r.entry, key: r.key, alt: STAD3_ENTRIES.find((e) => e.id === r.entry).keys, x: r.x, y: r.y, len: r.len, wid: r.wid, angle: r.angle, ring: r.ring }));
