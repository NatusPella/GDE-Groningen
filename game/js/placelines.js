// One-liners under the HUD's big place name (zone B) when you arrive
// somewhere new: the city's landmarks here, the wijken from cinematics.js
// (Rikus's lines), the Ommeland villages from ommelandlines.js.
import { STAD3_ALL_PLACES } from './landmarks/stad3places.js';

export const LANDMARK_LINES = {
  Martinitoren: 'd’Olle Grieze. Zeshonderd jaar oud en nog steeds de langste van Stad.',
  Martinikerk: 'Achthonderd jaar kerk. De klokken lopen een minuut voor, voor de zekerheid.',
  'Grote Markt': 'Het grootste plein van de Stad. Hier wordt gevierd, gedemonstreerd en geparkeerd.',
  Vismarkt: 'Hier wordt al sinds de middeleeuwen vis verkocht. En gezeurd.',
  'Der Aa-kerk': 'De kerk van de schippers. De toren is drie keer omgevallen, ze bouwen gewoon door.',
  'Forum Groningen': 'Boeken, films en een dakterras. Het gebouw staat een beetje scheef. Expres.',
  'Groninger Museum': 'Kunst op een eiland in het kanaal. Geel, roze en eigenwijs, je ziet het van ver.',
  'Hoofdstation Groningen': 'Het mooiste station van het land, zeggen ze. Wij zeggen het in elk geval.',
  Prinsentuin: 'Een tuin vol rozen en stilte. Praat zacht, de buxus luistert mee.',
  Academiegebouw: 'Hier studeerde half Nederland. De andere helft kwam voor de kroegen.',
  Goudkantoor: 'Vroeger werd hier goud gewogen. Nu koffie. Het blijft kostbaar.',
  Noorderplantsoen: 'Bij de eerste zon ligt hier half Stad in het gras.',
  'Winkelcentrum Paddepoel': 'Winkelen onder een afdak. In de Stad is dat geen luxe.',
  Euroborg: 'Als de club scoort, hoor je het tot in Haren.',
  Bouwpakhuis: 'Een woonwarenhuis met een doolhof. De uitgang vindt niemand in één keer.',
  ...Object.fromEntries(STAD3_ALL_PLACES.map((p) => [p.name, p.line])), // landmarks/stad3places.js
};

