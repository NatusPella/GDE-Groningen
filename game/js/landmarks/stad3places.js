import { STAD3 } from './stad3data.js';

// Hero-landmarks stad 3: the places of the new models on the map (meta.landmarks: the minimap, the big map, fast travel, the
// discovery of sights, the line under the place name). INVENTED names only: no real company or institution name on the map. Added to
// the map's landmark list at load (mapdata.js) like the Bouwpakhuis; the discovery per player is the existing "Toerist in eigen stad" set.
// Samen spelen: the world's list, the same for everyone; who has seen a place is per player (the achievement set).
const LINES = {
  gasdienst: 'Hoog, geel en vol dossiers. Of de gaskraan er ooit dichtgaat, weet hier niemand.',
  studiedienst: 'Een wit schip op het droge. De kapitein rekent je studieschuld uit.',
  pensioenbureau: 'Donkere baksteen en veel rechte ramen. Hier telt iemand je laatste jaren, ruim van tevoren.',
  levenswetenschappen: 'Een groen glazen blok op poten. Eronder fietst de wetenschap vrolijk door.',
  zorgtoren: 'Een glazen toren met koperen banden. Je ziet hem van de ring en hij ziet jou ook.',
  cascade: 'Oranje baksteen langs het spoor. Elke trein kijkt even mee.',
  telecomhuis: 'Een groot rood kantoor bij het station. Zeggen ze: hier lag ooit je telefoon aan de lijn.',
  handelshuis: 'Een oud handelshuis tussen de pleinen. Er wordt nog steeds gehandeld, nu in koffie.',
};
const NAMES = {
  gasdienst: 'Gasdienst Noord', studiedienst: 'Studiedienst', pensioenbureau: 'Pensioenbureau Noord', levenswetenschappen: 'Levenswetenschappenhal',
  zorgtoren: 'Zorgtoren Noord', cascade: 'Cascadehuis', telecomhuis: 'Telecomhuis Noord', handelshuis: 'Het Groot Handelshuis',
};
export const STAD3_PLACES = STAD3.map((r) => ({ id: r.id, name: NAMES[r.id], x: r.x, y: r.y, kind: 'office', line: LINES[r.id] || '' }));
