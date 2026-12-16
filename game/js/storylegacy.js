// The step order of the release before the chapter line (28-11), for old saves. The chapter line moves steps to other places in
// storyarc_nieuw.js STEPS; a save that was made in the old order still has to be read in that order: what it already passed may not
// come back as something to play, and what it still had ahead of it may not be skipped because a moved mission now stands behind it.
// storyarc.js stepDone asks this module. Pure data, no imports.
//
// LEGACY_ORDER   every step id of that release, in its order (append-only: it describes a release that is out)
// LEGACY_ANCHOR  a step that did not exist then: [legacy step, offset], read as "it would have stood right there" (offset -0.5 is
//                just before the step, +0.5 just behind it); the new steps of H1 to H3 (they decide against the moved steps) and of H11 to H16 and the slot
// LEGACY_SCAN    the steps whose passing is read purely in the legacy order, once, when an old save is loaded (storyarc.js chapterLineMigrate): the
//                new steps of H11 to H16 and the slot (an old save never saw them). The moved activities (K3, J2, ...) need nothing: an old save has them in
//                its done list, and for a mission played ahead the array rule of stepDone (with legacyOk) decides.
// LEGACY_MOVED   every step that the chapter line of H11 to H16 moved to the back (the missions M07 to M26, their activities and the new steps). Other
//                steps keep the array rule of storyarc.js (with `mootAfter`), but a moved step that came earlier in the old order and now stands behind
//                them never makes them moot (legacyOk): M08 done says nothing about N10, which an old save still had ahead of it.
// scripts/storymigratie_h11h16_test.mjs
import { LOOPBAAN_BLOKKEN } from './storyarc_loopbanen.js';
import { U40_ANCHOR } from './u40_kennismaking_data.js';
import { DB_ANCHOR } from './first_days_data.js';

export const LEGACY_ORDER = ['M00', 'M01', 'M02', 'N1', 'N2', 'N3', 'N4', 'W1', 'M03', 'M04', 'M05', 'M06', 'M07', 'M08', 'N10', 'N8', 'T1', 'M09', 'N5', 'K1', 'M10', 'A1', 'N11', 'N12', 'N6', 'N7', 'T2', 'M11', 'K2', 'M12', 'J1', 'M13', 'K3', 'M14', 'J2', 'W2', 'T3', 'M15', 'M16', 'A2', 'J3', 'M17', 'J4', 'M18', 'N9', 'J5', 'M19', 'J6', 'V1', 'V2', 'V3', 'T4', 'M20', 'M21', 'F1', 'M22', 'F2', 'M23', 'M24', 'M25', 'M26', 'F3', 'F4', 'F5', 'E', 'M27', 'M28', 'M29', 'T5', 'M30', 'F6'];

export const LEGACY_ANCHOR = {
  // H1 to H3 (#1368 #1369 #1370): new steps; a moved step (M04 and further) may make them moot when it stood behind them in the old order
  'h1-vismarkt': ['M00', 0.5],
  'h2-scooters': ['N2', 0.5],
  'h2-bon': ['N4', 0.5],
  'h3-omroeper': ['M03', 0.5],
  'h3-bert': ['M03', 0.6],
  'h3-kiezelweek': ['N10', 0.5],
  'h3-koos': ['M03', 0.7],
  'h3-fiets': ['M05', 0.5],
  'h3-borrel': ['N10', 0.6],
  'h3-concierge': ['N10', 0.7],
  'h3-plantsoen': ['N10', 0.8],
  'h3-euroborg': ['N10', 0.85],
  'h3-oosterhaven': ['N10', 0.9],
  ...U40_ANCHOR, // 40-uurbrief 29-11 (u40_kennismaking_data.js)
  ...DB_ANCHOR, // verhaaldiepte H1 en H2 (29-11, first_days_data.js)
  // H11 to H16 and the slot (#1380 to #1387, #1397)
  'h11-mem': ['M08', 0.5],
  'h11-inschrijving': ['M08', 0.6],
  'h12-hoving': ['M04', -0.5],
  'h12-henk': ['M06', -0.5],
  'h13-bankje': ['W2', 0.5],
  'h14-perron': ['M19', 0.5],
  'h15-horloge': ['M22', 0.5],
  'h15-jas': ['M22', 0.6],
  'h15-brief': ['M22', 0.7],
  'h16-oudwoude': ['M06', 0.5], // canon eigenaar 11-12: het afscheid volgt M06 (was F5)
  // the playable epilogue (canon eigenaar 11-12): after the quiet scene, before E
  'h16-vrijdag': ['F5', 0.5],
  'h16-bankje': ['F5', 0.6],
};

// the new steps of H11 to H16 and the slot
export const LEGACY_SCAN = new Set(['h11-mem', 'h11-inschrijving', 'h12-hoving', 'h12-henk', 'h13-bankje', 'h14-perron', 'h15-horloge', 'h15-jas', 'h15-brief', 'h16-oudwoude', 'h16-vrijdag', 'h16-bankje']);

export const LEGACY_MOVED = new Set([...LEGACY_SCAN, 'K3', 'J2', 'W2', 'T3', 'A2', 'J5', 'T4', 'F1', 'F2', 'F3', 'F4', 'F5', 'M07', 'M08', 'M04', 'M06', 'M11', 'M13', 'M14', 'M16', 'M17', 'M18', 'M19', 'M20', 'M21', 'M22', 'M23', 'M24', 'M25', 'M26', 'E']);

// PREMOVE_ORDER   the order of STEPS just before H11 to H16 moved to the back (origin/main of 28-11 after H1 to H10): the order in which the
//                other chapters designed their `mootAfter`, `mootNot` and `lateMove`. A moved step may only make a step of those chapters moot if it stood behind it
//                there (legacyOk in storyarc.js).
export const PREMOVE_ORDER = ['M00', 'h1-vismarkt', 'M01', 'N1', 'N3', 'W1', 'N2', 'h2-scooters', 'J1', 'h2-bon', 'M02', 'N4', 'M03', 'h3-omroeper', 'h3-bert', 'M05', 'N10', 'h3-kiezelweek', 'N8', 'M04', 'M06', 'M07', 'M08', 'T1', 'M09', 'K1', 'h4-beheer', 'T2', 'N6', 'N5', 'h4-aaltje', 'h5-mand', 'J3', 'M10', 'A1', 'V1', 'h6-bord', 'V2', 'V3', 'N11', 'N7', 'D1', 'D2', 'h7-wijziging', 'D3', 'M11', 'K2', 'Z1', 'Z2', 'Z3', 'h8-rubberboot', 'M12', 'M15', 'L1', 'L2', 'J4', 'N9', 'h10-lamp', 'N12', 'J6', 'h10-euroborg', 'h10-bestelling', 'M13', 'K3', 'M14', 'J2', 'W2', 'T3', 'M16', 'A2', 'M17', 'M18', 'J5', 'M19', 'T4', 'M20', 'M21', 'F1', 'M22', 'F2', 'M23', 'M24', 'M25', 'M26', 'F3', 'F4', 'F5', 'E', 'M27', 'M28', 'M29', 'T5', 'M30', 'F6'];
// de loopbaandiensten van H6, H7, H8 en H10 (storyarc_loopbanen.js) stonden er toen niet; ze staan direct achter hun voorganger
for (const [after, blok] of Object.entries(LOOPBAAN_BLOKKEN)) PREMOVE_ORDER.splice(PREMOVE_ORDER.indexOf(after) + 1, 0, ...blok.map((x) => x.id));
const PRE = new Map(PREMOVE_ORDER.map((id, i) => [id, i]));
export const premovePos = (id) => (PRE.has(id) ? PRE.get(id) : null);

const POS = new Map(LEGACY_ORDER.map((id, i) => [id, i]));
export function legacyPos(id) {
  if (POS.has(id)) return POS.get(id);
  const a = LEGACY_ANCHOR[id];
  return a && POS.has(a[0]) ? POS.get(a[0]) + a[1] : null;
}
// May step b make step a moot? A step the chapter line did not move to the back: yes, the array rule decides. A moved step: only if it came after a
// in the old order (an unknown position: yes).
export function legacyOk(a, b) {
  if (!LEGACY_MOVED.has(b)) return true;
  const pa = legacyPos(a), pb = legacyPos(b);
  return pa == null || pb == null || pb > pa;
}
