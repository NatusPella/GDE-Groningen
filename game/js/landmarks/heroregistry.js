import { farBlock, HC, G_BRICK, G_PLAIN, G_METAL } from './herokit.js';
import { MARTINITOREN, buildMartinitoren } from './martinitoren.js';
import { MARTINIKERK, buildMartinikerk, farMartinikerk } from './martinikerk.js';
import { GOUDKANTOOR, buildGoudkantoor, farGoudkantoor } from './goudkantoor.js';
import { STADHUIS, buildStadhuis, farStadhuis } from './stadhuis.js';
import { HOOFDSTATION, buildHoofdstation, farHoofdstation } from './hoofdstation.js';
import { EUROBORG, buildEuroborg, farEuroborg } from './euroborg.js';
import { MUSEUM, buildMuseum, farMuseum } from './museum.js';
import { FORUM, buildForum, farForum } from './forum.js';
import { ACADEMIEGEBOUW, buildAcademiegebouw, farAcademiegebouw } from './academiegebouw.js';
import { DERAAKERK, buildDerAaKerk, farDerAaKerk } from './deraakerk.js';
import { PRINSENHOF, buildPrinsenhof, farPrinsenhof } from './prinsenhof.js';

// Hero-landmarks: the registry (docs/LANDMARKS-HERO.md). One entry per model: the building key it replaces (b.landmark or b.name,
// as landmarks3d.js keys its models), the real height (m, public sources, docs/LANDMARKS-HERO.md), the module's builder
// (a generator, see herokit.js) and its far silhouette, the triangle bounds the test enforces per level, and `reach`: a factor on
// the hero radius for landmarks so big that 160 m is still close (the Martinitoren, the station).
// Samen spelen: static and deterministic. The same footprint gives the same triangles for every player.

function* farTower(B, P) {
  const T = Math.min(P.len, P.wid) * 0.8;
  B.blk(0, 0, 0, T, P.h * 0.5, T, 0, HC.brick, G_BRICK);
  B.frus(0, P.h * 0.5, 0, T * 0.45, T * 0.45, P.h * 0.17, 8, HC.sandstone, G_PLAIN, Math.PI / 8);
  B.frus(0, P.h * 0.67, 0, T * 0.4, 0.5, P.h * 0.33, 8, HC.lead, G_METAL, Math.PI / 8);
  yield;
}

const E = (m, key, build, far, extra = {}) => ({ id: m.id, keys: [].concat(key), realH: m.realH, build, far, tri0: [15000, 60000], tri1: [2000, 6500], reach: 1, ...extra });

export const HERO_ENTRIES = [
  E(MARTINITOREN, 'Martinitoren', buildMartinitoren, farTower, { reach: 1.6 }),
  E(MARTINIKERK, 'Martinikerk', buildMartinikerk, farMartinikerk, { reach: 1.4 }),
  E(GOUDKANTOOR, 'Goudkantoor', buildGoudkantoor, farGoudkantoor, { tri0: [6000, 60000], tri1: [1200, 6500] }),
  E(STADHUIS, 'Stadhuis', buildStadhuis, farStadhuis, { tri0: [6000, 60000], tri1: [1200, 6500] }),
  E(HOOFDSTATION, 'Hoofdstation Groningen', buildHoofdstation, farHoofdstation, { reach: 1.4 }),
  E(EUROBORG, 'Euroborg', buildEuroborg, farEuroborg, { reach: 1.3 }),
  E(MUSEUM, 'Groninger Museum', buildMuseum, farMuseum, { reach: 1.3 }),
  E(FORUM, 'Forum Groningen', buildForum, farForum, { reach: 1.2 }),
  E(ACADEMIEGEBOUW, 'Academiegebouw', buildAcademiegebouw, farAcademiegebouw, { reach: 1.4 }),
  E(DERAAKERK, 'Der Aa-kerk', buildDerAaKerk, farDerAaKerk, { reach: 1.2 }),
  E(PRINSENHOF, 'Prinsenhof', buildPrinsenhof, farPrinsenhof, { reach: 1.1 }),
];

const BY_KEY = new Map();
for (const e of HERO_ENTRIES) for (const k of e.keys) BY_KEY.set(k, e);
export const heroKeys = () => [...BY_KEY.keys()];
export const heroEntry = (id) => HERO_ENTRIES.find((e) => e.id === id) || null;
// the entry for a building: its landmark name, else its own name (the same keys landmarks3d.js uses)
export const heroEntryFor = (b) => (b && ((b.landmark && BY_KEY.get(b.landmark)) || (b.name && BY_KEY.get(b.name)))) || null;
