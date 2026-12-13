// Places for the truck career (#1571): real towns, villages and districts in Groningen, Drenthe and Friesland (constitution 2: real places are
// allowed), with an approximate position (WGS84) to turn into a road distance, and the truck stops where a driver rests and fills up.
// The stops are invented (nothing here is a real company). Pure data and pure maths: no DOM, no THREE, no clock, no storage.
// vrachtbeurs.js builds the orders on top of this; sidejob_vracht.js looks the name up in the tile world (worldplaces.js) and falls
// back to a street point near the player when the world does not know the place.

// kind: city, town, village, district or harbour. prov: gr (Groningen), dr (Drenthe), fr (Friesland).
export const PLACES = Object.freeze([
  { id: 'groningen', name: 'Groningen', kind: 'city', prov: 'gr', lat: 53.2194, lon: 6.5665 },
  { id: 'hoogkerk', name: 'Hoogkerk', kind: 'district', prov: 'gr', lat: 53.2060, lon: 6.4950 },
  { id: 'paddepoel', name: 'Paddepoel', kind: 'district', prov: 'gr', lat: 53.2400, lon: 6.5500 },
  { id: 'lewenborg', name: 'Lewenborg', kind: 'district', prov: 'gr', lat: 53.2300, lon: 6.6400 },
  { id: 'corpus', name: 'Corpus den Hoorn', kind: 'district', prov: 'gr', lat: 53.1950, lon: 6.5300 },
  { id: 'haren', name: 'Haren', kind: 'town', prov: 'gr', lat: 53.1739, lon: 6.6050 },
  { id: 'bedum', name: 'Bedum', kind: 'town', prov: 'gr', lat: 53.3000, lon: 6.6010 },
  { id: 'zuidhorn', name: 'Zuidhorn', kind: 'town', prov: 'gr', lat: 53.2480, lon: 6.4040 },
  { id: 'winsum', name: 'Winsum', kind: 'village', prov: 'gr', lat: 53.3310, lon: 6.5150 },
  { id: 'uithuizen', name: 'Uithuizen', kind: 'town', prov: 'gr', lat: 53.4090, lon: 6.6720 },
  { id: 'eemshaven', name: 'Eemshaven', kind: 'harbour', prov: 'gr', lat: 53.4500, lon: 6.8330 },
  { id: 'delfzijl', name: 'Delfzijl', kind: 'town', prov: 'gr', lat: 53.3330, lon: 6.9170 },
  { id: 'appingedam', name: 'Appingedam', kind: 'town', prov: 'gr', lat: 53.3200, lon: 6.8590 },
  { id: 'hoogezand', name: 'Hoogezand', kind: 'town', prov: 'gr', lat: 53.1600, lon: 6.7600 },
  { id: 'veendam', name: 'Veendam', kind: 'town', prov: 'gr', lat: 53.1070, lon: 6.8770 },
  { id: 'winschoten', name: 'Winschoten', kind: 'town', prov: 'gr', lat: 53.1440, lon: 7.0350 },
  { id: 'stadskanaal', name: 'Stadskanaal', kind: 'town', prov: 'gr', lat: 52.9900, lon: 6.9500 },
  { id: 'terapel', name: 'Ter Apel', kind: 'village', prov: 'gr', lat: 52.8760, lon: 7.0600 },
  { id: 'zoutkamp', name: 'Zoutkamp', kind: 'village', prov: 'gr', lat: 53.3310, lon: 6.2970 },
  { id: 'lauwersoog', name: 'Lauwersoog', kind: 'harbour', prov: 'gr', lat: 53.4050, lon: 6.2030 },
  { id: 'leek', name: 'Leek', kind: 'town', prov: 'gr', lat: 53.1640, lon: 6.3790 },
  { id: 'roden', name: 'Roden', kind: 'town', prov: 'dr', lat: 53.1390, lon: 6.4260 },
  { id: 'assen', name: 'Assen', kind: 'city', prov: 'dr', lat: 52.9930, lon: 6.5640 },
  { id: 'emmen', name: 'Emmen', kind: 'city', prov: 'dr', lat: 52.7850, lon: 6.8970 },
  { id: 'hoogeveen', name: 'Hoogeveen', kind: 'town', prov: 'dr', lat: 52.7230, lon: 6.4770 },
  { id: 'meppel', name: 'Meppel', kind: 'town', prov: 'dr', lat: 52.6960, lon: 6.1950 },
  { id: 'coevorden', name: 'Coevorden', kind: 'town', prov: 'dr', lat: 52.6620, lon: 6.7410 },
  { id: 'leeuwarden', name: 'Leeuwarden', kind: 'city', prov: 'fr', lat: 53.2010, lon: 5.7990 },
  { id: 'dokkum', name: 'Dokkum', kind: 'town', prov: 'fr', lat: 53.3260, lon: 6.0000 },
  { id: 'drachten', name: 'Drachten', kind: 'town', prov: 'fr', lat: 53.1120, lon: 6.0990 },
  { id: 'heerenveen', name: 'Heerenveen', kind: 'town', prov: 'fr', lat: 52.9600, lon: 5.9200 },
  { id: 'sneek', name: 'Sneek', kind: 'town', prov: 'fr', lat: 53.0330, lon: 5.6590 },
]);

export const PLACE_IDS = PLACES.map((p) => p.id);
const BY_ID = new Map(PLACES.map((p) => [p.id, p]));
export const placeById = (id) => BY_ID.get(id) || null;

const R_EARTH_KM = 6371;
const rad = (d) => (d * Math.PI) / 180;

// Straight-line distance in km (haversine).
export function airKm(a, b) {
  if (!a || !b) return 0;
  const dLat = rad(b.lat - a.lat), dLon = rad(b.lon - a.lon);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLon / 2) ** 2;
  return 2 * R_EARTH_KM * Math.asin(Math.min(1, Math.sqrt(h)));
}

// Roads are longer than the crow flies: a fixed detour factor, one decimal.
export const ROAD_FACTOR = 1.28;
export function roadKm(a, b) {
  const pa = typeof a === 'string' ? placeById(a) : a, pb = typeof b === 'string' ? placeById(b) : b;
  return Math.round(airKm(pa, pb) * ROAD_FACTOR * 10) / 10;
}

// Truck stops: invented names, placed at a real place. `fuel` is the diesel price factor of the stop (a harbour stop is dearer),
// `rest` says the stop has a full rest (a bed and a coffee machine) against only a parking bay.
export const TRUCK_STOPS = Object.freeze([
  { id: 'zwaaikom', name: 'Truckstop De Zwaaikom', at: 'groningen', fuel: 1.0, rest: true },
  { id: 'hunzepoort', name: 'Rustplaats Hunzepoort', at: 'hoogezand', fuel: 0.97, rest: true },
  { id: 'wadkant', name: 'Parkeerhaven De Wadkant', at: 'eemshaven', fuel: 1.06, rest: false },
  { id: 'veenkade', name: 'Truckstop Veenkade', at: 'stadskanaal', fuel: 0.95, rest: true },
  { id: 'tweemijl', name: 'Parkeerplaats Tweemijl', at: 'assen', fuel: 1.02, rest: false },
  { id: 'zuidwest', name: 'Truckstop Zuidwest', at: 'hoogeveen', fuel: 0.98, rest: true },
  { id: 'oerwoud', name: 'Rustplaats Het Oerwoud', at: 'emmen', fuel: 0.96, rest: true },
  { id: 'fryskpoort', name: 'Truckstop Fryske Poort', at: 'drachten', fuel: 1.0, rest: true },
  { id: 'kleibaan', name: 'Parkeerhaven De Kleibaan', at: 'leeuwarden', fuel: 1.04, rest: false },
  { id: 'noordpunt', name: 'Truckstop Noordpunt', at: 'lauwersoog', fuel: 1.08, rest: false },
]);
export const stopById = (id) => TRUCK_STOPS.find((s) => s.id === id) || null;

// The nearest truck stop to a place id or a position {lat, lon}, with its road distance; null without a position.
export function nearestStop(pos, stops = TRUCK_STOPS) {
  const p = typeof pos === 'string' ? placeById(pos) : pos;
  if (!p) return null;
  let best = null, bd = Infinity;
  for (const s of stops) {
    const d = airKm(p, placeById(s.at));
    if (d < bd) { bd = d; best = s; }
  }
  return best ? { stop: best, km: Math.round(bd * ROAD_FACTOR * 10) / 10 } : null;
}
