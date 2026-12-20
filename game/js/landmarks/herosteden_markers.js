import { STEDEN } from './herosteden_data.js';

// Hero-steden: the buildings as map points and discoveries (map.meta.landmarks, like the city's landmarks: map marker, fast travel, the
// discovery message when the player comes near). Names are invented descriptions of the place, never a brand or a person.
const KIND = { flat: 'tower', zorg: 'modern', theater: 'modern', raadhuis: 'modern', kantoor: 'modern', school: 'university', winkel: 'mall', industrie: 'industry', hotel: 'modern', sport: 'sport' };
// only the 40 best known get a map point and a discovery message: tall flats and towers, theatres, town halls, big care centres, shopping centres,
// big works (the score: the kind, the height, the area and a bonus where the look came from street view, i.e. someone looked at it)
const KIND_SCORE = { theater: 40, raadhuis: 45, zorg: 20, flat: 10, winkel: 15, industrie: 12, sport: 12, school: 10, kantoor: 14, hotel: 8 };
const score = (d) => (KIND_SCORE[d.cat] || 5) + Math.min(40, d.h * 1.1) + Math.min(25, d.area / 400);
export const MARKER_COUNT = 40;
export function stedenLandmarks() {
  return STEDEN.slice().sort((a, b) => score(b) - score(a) || a.slug.localeCompare(b.slug)).slice(0, MARKER_COUNT)
    .map((d) => ({ name: d.naam, x: d.x, y: d.y, kind: KIND[d.cat] || 'modern', buildingMatched: true, hero: 'steden-' + d.slug }));
}
