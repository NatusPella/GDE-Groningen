import { STEDEN } from './herosteden_data.js';

// Hero-steden: the buildings as map points and discoveries (map.meta.landmarks, like the city's landmarks: map marker, fast travel, the
// discovery message when the player comes near). Names are invented descriptions of the place, never a brand or a person.
const KIND = { flat: 'tower', zorg: 'modern', theater: 'modern', raadhuis: 'modern', kantoor: 'modern', school: 'university', winkel: 'mall', industrie: 'industry', hotel: 'modern', sport: 'sport' };
// only the most recognisable ones get a discovery: the tall flats, theatres, town halls, hospitals and the big shopping centres (not every school)
const NOTABLE = (d) => d.h >= 25 || d.cat === 'theater' || d.cat === 'raadhuis' || (d.cat === 'zorg' && d.area > 5000) || (d.cat === 'winkel' && d.area > 4000) || d.cat === 'industrie' && d.area > 9000 || d.cat === 'sport' && d.area > 4000;
export function stedenLandmarks() {
  return STEDEN.filter(NOTABLE).map((d) => ({ name: d.naam, x: d.x, y: d.y, kind: KIND[d.cat] || 'modern', buildingMatched: true, hero: 'steden-' + d.slug }));
}
