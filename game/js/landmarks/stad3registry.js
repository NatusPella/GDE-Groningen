import { GASDIENST, buildGasdienst, farGasdienst } from './energyhq.js';
import { STUDIEDIENST, buildStudiedienst, farStudiedienst } from './studyoffice.js';
import { PENSIOENBUREAU, buildPensioenbureau, farPensioenbureau } from './pensionoffice.js';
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
  return { id: m.id, label: m.label || m.sign, keys, realH: m.realH, build, far, tri0: [15000, 60000], tri1: [1200, 6500], reach: 1.5, angleRef: r.angle, place: null, ...extra };
};
export const STAD3_ENTRIES = [
  E(GASDIENST, ['Gasuniegebouw', 'Apenrots', 'Gasdienst Noord'], buildGasdienst, farGasdienst),
  E(STUDIEDIENST, ['Rijkskantoor Kempkensberg', 'Cruiseschip', 'Studiedienst'], buildStudiedienst, farStudiedienst),
  E(PENSIOENBUREAU, ['Pensioenbureau Noord'], buildPensioenbureau, farPensioenbureau, { place: { x: row('pensioenbureau').x, y: row('pensioenbureau').y, r: 14 } }),
  E(O.LEVENSWETENSCHAPPEN, ['Linnaeusborg', 'Levenswetenschappenhal'], O.levenswetenschappen.build, O.levenswetenschappen.far, { reach: 1.4, tri1: [800, 6500] }),
  E(O.ZORGTOREN, ['Menzistoren', 'Zorgtoren Noord'], O.zorgtoren.build, O.zorgtoren.far, { tri0: [6000, 60000], tri1: [200, 6500] }),
  E(O.CASCADE, ['Cascade', 'Cascadehuis'], O.cascade.build, O.cascade.far, { reach: 1.2, tri0: [15000, 60000] }),
  E(O.TELECOMHUIS, ['KPN Borg', 'Telecomhuis Noord'], O.telecomhuis.build, O.telecomhuis.far, { reach: 1.3 }),
  E(O.HANDELSHUIS, ['Het Groot Handelshuis'], O.handelshuis.build, O.handelshuis.far, { reach: 1.2 }),
  E(O.BRANDER, ['Brander'], O.brander.build, O.brander.far, { reach: 1.4, tri0: [6000, 60000], tri1: [200, 6500] }),
  E(O.STOKER, ['Stoker'], O.stoker.build, O.stoker.far, { reach: 1.4, tri0: [6000, 60000], tri1: [200, 6500] }),
  E(O.HELIX, ['De Helix'], O.helix.build, O.helix.far, { reach: 1.4, tri0: [6000, 60000], tri1: [200, 6500] }),
  E(O.HOUSEOFGRONINGEN, ['House of Groningen'], O.houseofgroningen.build, O.houseofgroningen.far, { reach: 1.4, tri0: [6000, 60000], tri1: [200, 6500] }),
  E(O.POLARIS, ['Polaris'], O.polaris.build, O.polaris.far, { reach: 1.4, tri0: [6000, 60000], tri1: [200, 6500] }),
  E(O.ORION, ['Orion'], O.orion.build, O.orion.far, { reach: 1.4, tri0: [6000, 60000], tri1: [200, 6500] }),
  E(O.BLACKBOX, ['Black Box'], O.blackbox.build, O.blackbox.far, { reach: 1.4, tri0: [6000, 60000], tri1: [200, 6500] }),
  E(O.CAMPERTOREN, ['Campertoren'], O.campertoren.build, O.campertoren.far, { reach: 1.4, tri0: [6000, 60000], tri1: [200, 6500] }),
  E(O.ROKADE, ['De Rokade'], O.rokade.build, O.rokade.far, { reach: 1.4, tri0: [6000, 60000], tri1: [200, 6500] }),
  E(O.REGENTES, ['De Regentes'], O.regentes.build, O.regentes.far, { reach: 1.4, tri0: [6000, 60000], tri1: [400, 6500] }),
  E(O.GERECHTSGEBOUW, ['Gerechtsgebouw'], O.gerechtsgebouw.build, O.gerechtsgebouw.far, { reach: 1.2, tri0: [6000, 60000], tri1: [400, 6500] }),
  E(O.HARMONIEGEBOUW, ['Harmoniegebouw'], O.harmoniegebouw.build, O.harmoniegebouw.far, { reach: 1.4, tri0: [6000, 60000], tri1: [400, 6500] }),
  E(O.ENERGYACADEMY, ['Energy Academy Europe', 'Energieacademie'], O.energyacademy.build, O.energyacademy.far, { reach: 1.3, tri0: [6000, 60000], tri1: [400, 6500] }),
];
export const STAD3_FOOTPRINTS = STAD3.map((r) => ({ entry: r.entry, key: r.key, alt: STAD3_ENTRIES.find((e) => e.id === r.entry).keys, x: r.x, y: r.y, len: r.len, wid: r.wid, angle: r.angle, ring: r.ring }));
