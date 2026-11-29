// De lijst-regels van de boomniveaus (29-11), uit scene3d.js gehaald zodat scripts/tree_lod_crossfade_test.mjs ze zonder browser keurt:
// welke verre kronen een boom krijgt bij een herbouw en of hij een billboard krijgt. De afstanden en marges staan in treelod.js, de
// shader-vensters in lodregistry.js (lodBandWindows).
import { lodLevelsForFade, lodSpec } from './lodregistry.js';
import { TREE_DRAW_DIST, TREE_SLACK_M, treeNearRadius, farCrownFrom, impostorFrom } from './treelod.js';

// De verre kronen (niveau 0 en 1 van 'treecrown') van een boom op afstand dd van het aandachtspunt: [] of [0], [0, 1], [1]. Niveau 2 is
// de billboard (treeImpostorWanted). `fill`: een boom van een bos of park (de losse bomen krijgen geen verre kroon).
export function treeFarLevels(dd, fill, scale = 1) {
  if (!fill) return [];
  const near = dd <= treeNearRadius();
  if (near && !(dd > farCrownFrom())) return [];
  return lodLevelsForFade('treecrown', dd, { levels: 3, scale, slack: TREE_SLACK_M }).filter((L) => L < 2);
}
export const treeIsNear = (dd) => dd <= treeNearRadius();

// Krijgt een boom van een bos een billboard bij een herberekening (elke `move` m) op afstand dd? reach: de weg-afstand (begrensd door de zichtafstand).
export function treeImpostorWanted(dd, scale = 1, move = 40) {
  const spec = lodSpec('treecrown', 3, scale);
  return dd >= impostorFrom(spec.grenzen[1], spec.band, move) && dd <= spec.weg + spec.band;
}
