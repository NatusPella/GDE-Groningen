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
  brander: 'Brander en Stoker: twee hoge broers bij het stadion. De ene blust, de andere stookt, zeggen ze.',
  stoker: 'Brander en Stoker: twee hoge broers bij het stadion. Als de club wint, branden ze allebei.',
  helix: 'Een groene toren in een draai. Er wonen mensen met uitzicht op de rest van Grunn.',
  houseofgroningen: 'Drieëntwintig verdiepingen en een lift die nooit aarzelt. Boven waait het altijd.',
  polaris: 'Beige baksteen met donkere banen. De balkons kijken allemaal dezelfde kant op: naar de zon.',
  orion: 'Een bordeauxrode toren. Op de bovenste verdieping woont iemand die van tomaten houdt.',
  blackbox: 'Zwart, strak en uit de jaren zeventig. Wie hier woont, zegt gewoon: de Doos.',
  regentes: 'Een lange rode kam langs de weg met drie hoge tanden. Zo ziet de stad eruit als ze haar haar doet.',
  rokade: 'Een hoge schijf in het zuiden van de stad. Je ziet hem van de ringweg al een kwartier.',
  campertoren: 'Een slanke flat uit de jaren negentig. Hij staat er al, dus kijken we er niet meer naar.',
  gerechtsgebouw: 'Rode steen en zware deuren. Hier komt iedereen die iets heeft uit te leggen.',
  harmoniegebouw: 'Oud, bruin en vol studenten. De muren hebben meer tentamens gezien dan de docenten.',
  energyacademy: 'Een donker houten gebouw met witte daken. Er wordt gerekend aan de energie van morgen.',
};
const NAMES = {
  gasdienst: 'Gasdienst Noord', studiedienst: 'Studiedienst', pensioenbureau: 'Pensioenbureau Noord', levenswetenschappen: 'Levenswetenschappenhal',
  zorgtoren: 'Zorgtoren Noord', cascade: 'Cascadehuis', telecomhuis: 'Telecomhuis Noord', handelshuis: 'Het Groot Handelshuis',
  brander: 'Brander', stoker: 'Stoker', helix: 'De Helix', houseofgroningen: 'House of Groningen', polaris: 'Polaris', orion: 'Orion', blackbox: 'Black Box',
  regentes: 'De Regentes', rokade: 'De Rokade', campertoren: 'Campertoren', gerechtsgebouw: 'Gerechtsgebouw', harmoniegebouw: 'Harmoniegebouw', energyacademy: 'Energieacademie',
};
export const STAD3_PLACES = STAD3.map((r) => ({ id: r.id, name: NAMES[r.id], x: r.x, y: r.y, kind: 'office', line: LINES[r.id] || '' }));
