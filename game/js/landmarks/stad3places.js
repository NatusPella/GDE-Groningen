import { STAD3 } from './stad3data.js';

// Hero-landmarks stad 3: the places of the new models on the map (meta.landmarks: the minimap, the big map, fast travel, the
// discovery of sights, the line under the place name). INVENTED names only: no real company or institution name on the map. Added to
// the map's landmark list at load (mapdata.js) like the Bouwpakhuis; the discovery per player is the existing "Toerist in eigen stad" set.
// Samen spelen: the world's list, the same for everyone; who has seen a place is per player (the achievement set).
const LINES = {
  gasdienst: 'Een hoog geel gebouw vol dossiers. Of de gaskraan er ooit dichtgaat, weet hier niemand.',
  studiedienst: 'Een wit schip op het droge. De kapitein rekent je studieschuld uit.',
  pensioenbureau: 'Een donker kantoor aan de Europaweg. Hier telt iemand je laatste jaren, ruim van tevoren.',
  zorgtoren: 'Een glazen toren met koperen banden. Je ziet hem van de ring en hij ziet jou ook.',
  cascade: 'Oranje baksteen langs het spoor. Elke trein kijkt even mee.',
  oosterpoort: 'Concerten, congressen en een foyer met een eigen echo. Het is hier altijd net te druk om te parkeren.',
  telecomhuis: 'Een groot rood kantoor bij het station. Zeggen ze: hier lag ooit je telefoon aan de lijn.',
};
const NAMES = { gasdienst: 'Gasdienst Noord', studiedienst: 'Studiedienst', pensioenbureau: 'Pensioenbureau Noord', zorgtoren: 'Zorgtoren Noord', oosterpoort: 'De Oosterpoort', cascade: 'Cascadehuis', telecomhuis: 'Telecomhuis Noord' };
// models with a map place (the annex of the grid operator has none)
export const STAD3_PLACES = STAD3.filter((r) => NAMES[r.id]).map((r) => ({ id: r.id, name: NAMES[r.id], x: r.x, y: r.y, kind: 'office', line: LINES[r.id] || '' }));
// a place WITHOUT a model of this module: the pension office at Europaweg 27 (BAG address point 235125,581197 RD), whose building (OSM 269709175) is
// modelled by stad 2 (docs/LANDMARKS-STAD-3.md, "TKP"); the map place keeps the invented name
export const STAD3_EXTRA_PLACES = [{ id: 'pensioenbureau', name: NAMES.pensioenbureau, x: 1439.5, y: 884, kind: 'office', line: LINES.pensioenbureau, osm: 269709175 }];
export const STAD3_ALL_PLACES = [...STAD3_PLACES, ...STAD3_EXTRA_PLACES];
