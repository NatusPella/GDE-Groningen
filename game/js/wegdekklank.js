// Wegdek voor het geluid (#1651): wat je ziet is wat je hoort. roadsurface.js kiest per straat het getekende wegdek
// (asphalt, klinker_red, klinker_grey, gravel, tiles, cycle); hier staat de vertaling naar de klanknamen van
// surfaceUnder (vehicle.js): 'asfalt' | 'fietspad' | 'klinkers' | 'grind' | 'gras'. Puur, Node-veilig.

const VISUAL_TO_SOUND = {
  asphalt: 'asfalt',
  cycle: 'fietspad',
  klinker_red: 'klinkers',
  klinker_grey: 'klinkers',
  tiles: 'klinkers',
  gravel: 'grind',
};

// Zonder getekend wegdek (de straat is nog niet gebouwd): een zandweg is grind, een woonerf of voetgangersstraat klinkers,
// de rest asfalt.
const TYPE_TO_SOUND = { track: 'grind', living_street: 'klinkers', pedestrian: 'klinkers' };

// road: een weg uit de kaart ({ cat, type, _surf? }). Een voetpad of fietspad beslist de aanroeper zelf (surfaceUnder).
export function roadSoundSurface(road) {
  if (!road) return 'asfalt';
  const seen = road._surf && VISUAL_TO_SOUND[road._surf];
  if (seen) return seen;
  return TYPE_TO_SOUND[road.type] || 'asfalt';
}
