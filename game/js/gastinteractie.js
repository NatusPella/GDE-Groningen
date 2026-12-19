// Samen spelen (#1460, #429): welke E-route een gast in welke staat mag nemen, en in welke volgorde.
// Spelersfeedback: "gasten kregen soms een cutscene te zien als ze op E klikten om van hun fiets af te stappen". Oorzaak: de
// startroutes van een gast (wedstrijd, opdracht) keken naar p.inVehicle, maar een gast zit nooit in een voertuig van zijn eigen
// wereld: het voertuig staat bij de gastheer (world.coopInVoertuig, uit het snapshot). De bewaking was dus dood en E bij een
// startpunt was een verzoek (en een filmpje voor iedereen) in plaats van uitstappen.
// De tabel hieronder is de enige bron: coopgastlokaal.js vraagt `gastRouteMag(id, staat)` vóór elke route, en
// scripts/gastinteractie_test.mjs zet alle routes naast elkaar. Regel: uitstappen wint altijd van een scène-trigger.
//
// Per route: `prio` (lager = eerder in de keten), `staten` (waar hij mag) en `uitzondering` (een voorwaarde die de route in een
// voertuig toch openzet: de haak van de wedstrijd of de publicatie van de gastheer).
export const STATEN = ['voet', 'fiets', 'auto', 'boot', 'heli', 'passagier', 'trein'];
const VOET = ['voet'];
const VOET_BOOT = ['voet', 'boot'];
const ALLE = STATEN.slice();

export const GAST_ROUTES = [
  { id: 'paneel', prio: 10, staten: ALLE, soort: 'paneel', wat: 'keuze of timing van wie het spel opende: de toets is van het paneel' },
  { id: 'opstaan', prio: 20, staten: VOET, soort: 'lokaal', wat: 'van een bankje opstaan' },
  { id: 'winkel', prio: 30, staten: VOET, soort: 'lokaal', wat: 'winkel (eigen geld en spullen)' },
  { id: 'automaat', prio: 31, staten: VOET, soort: 'lokaal', wat: 'snackautomaat' },
  { id: 'horeca', prio: 32, staten: VOET, soort: 'lokaal', wat: 'horeca' },
  { id: 'loket', prio: 33, staten: VOET, soort: 'lokaal', wat: 'reizen vanaf een halte of standplaats' },
  { id: 'beppetuin', prio: 34, staten: VOET, soort: 'lokaal', wat: 'de tuin en kamer van Beppe' },
  { id: 'controle', prio: 35, staten: VOET, soort: 'lokaal', wat: 'perronronde (kaartjescontrole)' },
  { id: 'postgame', prio: 36, staten: VOET, soort: 'lokaal', wat: 'duel van Jelle' },
  { id: 'parkeerpaal', prio: 37, staten: VOET, soort: 'lokaal', wat: 'parkeertijd kopen bij een Parkeerpaal (de host beoordeelt het voertuig van de gast)' },
  { id: 'wrakduik', prio: 40, staten: VOET_BOOT, soort: 'lokaal', wat: 'wrakduiken (ook vanaf een boot)' },
  { id: 'wedstrijd', prio: 50, staten: VOET, uitzondering: 'haak', soort: 'verzoek', wat: 'een wedstrijd starten: een verzoek aan wie het spel opende, een scène voor iedereen' },
  { id: 'bijbaan', prio: 51, staten: VOET, uitzondering: 'hulp', soort: 'verzoek', wat: 'een bijbaan starten of helpen' },
  { id: 'missie', prio: 52, staten: VOET, soort: 'verzoek', wat: 'je eigen verhaalopdracht starten: een verzoek en een filmpje voor iedereen' },
  { id: 'drop', prio: 60, staten: VOET, soort: 'verzoek', wat: 'een drop oppakken' },
  { id: 'uitstappen', prio: 70, staten: ['fiets', 'auto', 'boot', 'heli', 'passagier', 'trein'], soort: 'gebruik', wat: 'uitstappen (bij stilstand) via wie het spel opende' },
  { id: 'activiteit', prio: 80, staten: VOET, soort: 'lokaal', wat: 'een lokale activiteit starten' },
  { id: 'aaien', prio: 81, staten: VOET, soort: 'lokaal', wat: 'een kat of hond aaien' },
  { id: 'uitkijkpunt', prio: 82, staten: VOET, soort: 'lokaal', wat: 'een uitkijkpunt onthult de streek' },
  { id: 'zitplek', prio: 83, staten: VOET, soort: 'verzoek', wat: 'gaan zitten' },
  { id: 'instappen', prio: 90, staten: VOET, soort: 'gebruik', wat: 'instappen of meerijden via wie het spel opende' },
];

const OP_ID = new Map(GAST_ROUTES.map((r) => [r.id, r]));
export const gastRoute = (id) => OP_ID.get(id) || null;

const SOORT_STAAT = { fiets: 'fiets', scooter: 'fiets', motor: 'fiets', boot: 'boot', heli: 'heli', trein: 'trein' };
// De staat van een gast, uit wat het snapshot van de gastheer zegt. `soort` is de voertuigsoort (coopworld.js VOERTUIG_SOORTEN)
// van het voertuig waar hij in zit; zonder soort geldt een gewoon voertuig als 'auto'.
export function gastStaat(world, soort = null) {
  if (!world || !world.coopInVoertuig) return 'voet';
  if (world.coopTrein && world.coopTrein.aan) return 'trein';
  if (!world.coopBestuurder) return 'passagier';
  return SOORT_STAAT[soort] || 'auto';
}
// Zoek de soort van het voertuig van de gast in de lijst van de gastheer (coopZitId = het voertuig-id uit het snapshot).
export function gastVoertuigSoort(world) {
  const id = world && world.coopZitId;
  const lijst = world && world.coopHost && world.coopHost.voertuigen;
  if (id == null || !Array.isArray(lijst)) return null;
  const v = lijst.find((q) => q && q.id === id);
  return v ? v.soort : null;
}

// Mag deze route in deze staat? `uitz` zegt of de uitzondering van de route nu geldt (de haak van de wedstrijd zegt
// vanuitVoertuig, de gastheer publiceert dat er iets te helpen is). Een onbekende route mag nooit.
export function gastRouteMag(id, staat, uitz = false) {
  const r = OP_ID.get(id);
  if (!r) return false;
  if (r.staten.includes(staat)) return true;
  return !!(r.uitzondering && uitz && staat !== 'voet');
}
export const gastRouteVoorWereld = (world, id, uitz = false) => gastRouteMag(id, gastStaat(world, gastVoertuigSoort(world)), uitz);

// Het bijzondere geval dat de test bewaakt: in elk voertuig wint uitstappen van elke route met soort 'verzoek' of 'lokaal' die
// geen uitzondering heeft. Geeft de routes die in deze staat nog openstaan, op volgorde.
export function routesInStaat(staat, uitz = false) {
  return GAST_ROUTES.filter((r) => gastRouteMag(r.id, staat, uitz && !!r.uitzondering)).sort((a, b) => a.prio - b.prio);
}

// De hostkant van dezelfde regel (wie het spel opende, en elke speler in zijn eigen spel): een E-route die E verbruikt terwijl de speler
// in een voertuig zit, neemt de E af van uitstappen (player.js handelt die pas na de interacties af). Elke route hieronder heeft daarom
// een voertuigcheck in de functie die bepaalt of hij in de buurt is (`fn` in `bestand`). scripts/gastinteractie_test.mjs leest de bron en
// keurt dat. Een route die bewust vanuit een voertuig begint (de vrachtwagen bij een duel, de boot bij een wrak) heeft zijn eigen check.
export const HOST_ROUTES = [
  { id: 'onderdeel', bestand: 'onderdelenlive.js', fn: 'tryOnderdeelInteract' },
  { id: 'postgame', bestand: 'postgame.js', fn: 'tryPostgameInteract' },
  { id: 'wrakduik', bestand: 'wrakduiken.js', fn: 'kanDuiken' },
  { id: 'controle', bestand: 'kaartjescontrole.js', fn: 'magControleren' },
  { id: 'heli', bestand: 'helirun.js', fn: 'nearSpot' },
  { id: 'winkel', bestand: 'shops.js', fn: 'nearestShop' },
  { id: 'horeca', bestand: 'horeca.js', fn: 'nearestHorecaSpot' },
  { id: 'station', bestand: 'stationtravel.js', fn: 'nearestStation' },
  { id: 'automaat', bestand: 'snackautomaat.js', fn: 'nearestMachine' },
  { id: 'parkeerpaal', bestand: 'parkeerpaal.js', fn: 'nearestPaal' },
  { id: 'straatleven', bestand: 'streetlife.js', fn: 'nearestFolk' },
  { id: 'verslaggever', bestand: 'streetlife.js', fn: 'nearestReporter' },
  { id: 'drop', bestand: 'weapondrops.js', fn: 'nearestDrop' },
  { id: 'padel', bestand: 'padel.js', fn: 'nearestSpot' },
  { id: 'trein', bestand: 'traindrive.js', fn: 'boardable' },
  { id: 'dorpsuitje', bestand: 'dorpsuitjes.js', fn: 'nearestAct' },
  { id: 'garage', bestand: 'garages.js', fn: 'tryGarageInteract' },
  { id: 'bijbaan', bestand: 'sidejobs.js', fn: 'trySideJobInteract' },
];
