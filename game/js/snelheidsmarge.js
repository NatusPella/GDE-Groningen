// Eén marge voor te hard rijden (#1624): de flitspaal (flitspaalrules.js) en het verkeersbureau (offences.js) beboetten dezelfde snelheid met een
// andere marge (35 en 15 km/u boven de limiet). Nu één bron, in km/u boven de lokale limiet. Pure constante, zonder wereld.
// Samen spelen: voor ieder voertuig dezelfde regel, ook voor het voertuig van een gast (flitsGastenTik).
export const SPEED_MARGIN_KMH = 20;
export const overSnelheidsmarge = (kmh, limitKmh) => kmh > limitKmh + SPEED_MARGIN_KMH;
