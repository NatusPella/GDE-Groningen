// Overgangen tussen de niveaus van een boom (29-11): de hele boom (dichtbij) -> de fijne verre kroon -> de grove kroon -> de billboard.
// Puur (geen three.js, geen DOM), zodat scripts/tree_lod_crossfade_test.mjs de dekking over de afstand zonder browser meet.
//
// Het probleem (melding eigenaar 29-11: "bomen tussen LOD's faden soms weg voordat de nieuwe infaden"): elk niveau doofde per pixel uit
// op de afstand tot de CAMERA, maar de lijst van welk niveau er bij een boom hoort werd alleen bij een herbouw (elke 8 m) op de afstand
// tot het AANDACHTSPUNT bepaald, met een marge van 12 m. De camera staat tot ~16 m (grote voertuigen, camera-afstand 1,6) van dat punt, dus
// kon het nieuwe niveau nog ontbreken terwijl het oude al uitdoofde: de boom was dan even (deels) weg. Daarnaast liep de hele boom uit
// terwijl de verre kroon er al vol overheen stond (dubbel getekend, bij coniferen stak de bol erbuiten).
// De regels hieronder: (1) de marge van de lijst dekt de herbouwstap EN de camera-afstand; (2) de verre kroon komt in met het
// aanvullende patroon van het uitdovende dichtbije model (zelfde afstanden, zelfde dither): elke pixel komt van precies één laag.
import { REBUILD_STEP_M, fadeBand } from './popinrules.js';

export const TREE_DRAW_DIST = 130; // m: de tekenstraal van de hele boom (aandachtspunt)
export const CAM_REACH_M = 16; // m: hoe ver de camera hooguit van het aandachtspunt staat (volgbaan 3,7 m x 1,6 x voertuigfactor, coop-zoom)

// De marge waarmee de lijst van een niveau wordt samengesteld: de boom kan sinds de herbouw REBUILD_STEP_M dichterbij of verder zijn
// gekomen en de camera staat tot CAM_REACH_M van het aandachtspunt.
export const TREE_SLACK_M = REBUILD_STEP_M + CAM_REACH_M;

// De rand van de hele boom: [start, einde] in m vanaf de camera (popinrules.fadeBand).
export const treeEdgeBand = (drawR = TREE_DRAW_DIST) => fadeBand(drawR);

// Het venster waarin de hele boom werkelijk uitdooft (het steile middelste derde van de band: popinrules.edgeFadeKeep). De verre kroon
// komt er in hetzelfde venster, aanvullend, in.
export function treeHandoffWindow(drawR = TREE_DRAW_DIST) {
  const [s, e] = treeEdgeBand(drawR), w = (e - s) / 3;
  return [s + w, e - w];
}

// Tot hoever de hele boom in de lijst moet staan: alles wat de camera binnen het uitdoofvenster kan zien.
export const treeNearRadius = (drawR = TREE_DRAW_DIST) => treeEdgeBand(drawR)[1] + TREE_SLACK_M;

// Vanaf welke afstand (aandachtspunt, bij de herbouw) een boom van een bos zijn verre kroon krijgt: voordat het venster begint, met marge.
export const farCrownFrom = (drawR = TREE_DRAW_DIST) => treeHandoffWindow(drawR)[0] - TREE_SLACK_M;

// Eerste afstand waarop de grove kroon (niveau 1) mag beginnen: pas na het uitdoofvenster, anders staat er naast de hele boom een
// tweede, grovere kroon (bij de lichte grafische standen valt 0,6 x 170 m erin).
export const treeFirstLimit = (drawR = TREE_DRAW_DIST) => treeHandoffWindow(drawR)[1] + 6 + 6; // venstereinde + halve band + 6 m

// Billboards: een boom krijgt er een als hij bij de laatste herbouw (elke `move` m) voorbij dit punt stond: de band begint op g1 - band/2
// en de boom kan `move` m verder zijn gekomen en de camera CAM_REACH_M.
export const impostorFrom = (g1, band, move) => g1 - band / 2 - move - CAM_REACH_M;
