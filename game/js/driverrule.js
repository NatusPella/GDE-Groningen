// Wie zit er achter het stuur van een rijdend NPC-voertuig, en tot welke afstand tekent de scene hem (bug "quad rijdt zonder bestuurder").
// Pure regels, Node-safe (geen three.js): scene3d.js tekent de figuur, deze module beslist of er een hoort en hoe ver hij zichtbaar blijft.
// Samen spelen: alleen beeld, lokaal per speler. Het voertuig van een medespeler heeft v.driver = 'player' of een gastmarkering en
// volgt dezelfde regel; de avatar van de gast zit op dezelfde stoel (seating3d.js vehicleSeat).
import { seatedOf } from './occupants.js';

// Open voertuigen: de bestuurder zit zonder dak of ruiten in het zicht. De figuur van een gesloten auto mag voorbij ca. 70 m
// wegvallen (achter het glas is hij een stipje), de berijder van een quad of trekker niet: dan rijdt het voertuig leeg.
// Een quad werd tussen 70 m (waar het low-poly wegverkeer een echt voertuig wordt, countrylife.js CONVERT_R) en de tekenafstand
// zonder berijder getekend, omdat de bestuurder bij een (Manhattan-)afstand van 70 m verdween.
const OPEN_VEHICLES = new Set(['quad', 'tractor']);

export function isOpenVehicle(v) {
  return !!(v && v.model && OPEN_VEHICLES.has(v.model.name));
}

// De afstand waarbinnen de bestuurder getekend wordt; Infinity = zolang het voertuigmesh bestaat.
export function driverFigureDist(v, base) {
  return isOpenVehicle(v) ? Infinity : base;
}

// Parked, abandoned and bailed-out cars are empty. Must be a real boolean:
// an undefined .visible does not hide an Object3D.
export function hasAiDriver(v) {
  if (v.wrecked || v.driver === 'player' || v.castDriver || v.driverOut) return false;
  if (v.parked) return seatedOf(v).driver === 'waiting'; // iemand wacht in zijn geparkeerde auto (occupants.js)
  if (v.driver) return true;
  if (v.isPolice) return !v.hijacked && !v.disabled && !v._roadblock;
  return !!(v.road || v.racer || v.countryDrive);
}

// Beweegt dit voertuig als NPC-verkeer (rijdt het, of hoort het te rijden)? Dan hoort er een bestuurder bij (hasAiDriver),
// behalve bij tweewielers (die hebben een ingebouwde berijder, scene3d needsDriver) en boten (bemanning, syncBoatCrew).
export function movingNeedsDriverFigure(v) {
  if (!v || v.parked || v.wrecked) return false;
  if (v.isBike || v.isScooter || v.isBoat) return false;
  return hasAiDriver(v);
}
