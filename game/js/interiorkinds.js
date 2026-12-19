// The interior kinds (epic Interieurs, #1150) as data: what a building type becomes inside, how big
// the hall must be, when the door is open, what is heard inside and who stands in it. Pure data and
// one resolver; no scene. The layouts that fill a kind are in interiorlayout.js, the shop colours
// come from the winkelkit (winkelkit.js) so the inside matches the shop window (interiorglass.js).
import { WINKEL, SHOP_KINDS } from './winkelkit.js';
import { placeOf, PLACE_LABELS } from './interiorplaces.js';

// minW / minD: the smallest hall (m) worth walking into; h: ceiling height range (m);
// open: always null (businesses never close, owner decision 21-11); ambience: inside sound bed
// (geluid.js reads the id); roles: who can stand here (interiornpc.js).
export const KINDS = {
  winkel:      { label: 'Winkel', minW: 3.2, minD: 3.5, h: [2.6, 3.4], open: null, ambience: 'winkel', roles: ['winkelier', 'klant'] },
  horeca:      { label: 'Horeca', minW: 4, minD: 5, h: [2.7, 3.6], open: null, ambience: 'horeca', roles: ['barman', 'gast'] },
  kantoor:     { label: 'Kantoor', minW: 4, minD: 5, h: [2.6, 3.2], open: null, ambience: 'kantoor', roles: ['receptionist', 'medewerker'] },
  woning:      { label: 'Woning', minW: 2.6, minD: 3.2, h: [2.5, 2.9], open: null, ambience: 'woning', roles: ['bewoner', 'student', 'oma', 'boer'] },
  kerk:        { label: 'Kerk', minW: 6, minD: 8, h: [6, 9], open: null, ambience: 'kerk', roles: ['koster', 'bezoeker'] },
  station:     { label: 'Stationshal', minW: 6, minD: 6, h: [4, 6], open: null, ambience: 'station', roles: ['loketmedewerker', 'reiziger'] },
  bibliotheek: { label: 'Bibliotheek', minW: 6, minD: 6, h: [3, 4], open: null, ambience: 'bibliotheek', roles: ['bibliothecaris', 'lezer'] },
  garage:      { label: 'Garage', minW: 5, minD: 6, h: [3.2, 4.5], open: null, ambience: 'garage', roles: ['monteur', 'boer', 'molenaar'] },
  publiek:     { label: 'Publiek gebouw', minW: 5, minD: 5, h: [2.8, 3.6], open: null, ambience: 'kantoor', roles: ['brandweerman', 'baliemedewerker', 'medewerker', 'bezoeker', 'sporter', 'trainer', 'arts', 'leraar', 'leerling', 'suppoost', 'museumbezoeker', 'filmbezoeker', 'agent', 'apotheker', 'hotelgast', 'student'] },
};
export const KIND_IDS = Object.keys(KINDS);

// r7 (22-11): kleine bijgebouwen als varianten van de soort garage en de portiek van een appartementencomplex als variant van de soort woning.
// Eigen minimale hal en plafond (m): een schuur van 2 bij 2,2 m is nog een kamer, een garagebox is smal en diep. `ceil`: vast plafond (de hal van een schuur is geen kerk).
// r8 (owner decision 22-11): usable from about 3 x 3 m inside. A smaller hall is no room to stand in (a shed of 2 x 2.2 m is a cupboard): it stays shut.
// A home keeps its r6 minimum of 2.6 x 3.2 m (8.3 m2, as much floor as 3 x 2.8 m: a narrow terraced house is a home, not a cupboard).
export const MIN_USABLE = 3.0;
export const SUB_HALL = {
  // 19-12 (dekking omhoog waar het goedkoop kan): a shed or box counts like a home, from 8.2 m2 of floor and 2.6 m on its short side. A garage box of
  // 3 x 6 m outside is 2.4 x 5.4 m inside, so that stays shut; one of 3.2 x 5 m (2.6 x 4.4 m inside, room for a car and a workbench) opens now.
  'garage:schuur': { minW: 3.0, minD: 2.75, ceil: 2.4 }, // a shed is entered on its long side: wide and shallow (was 3 x 3)
  'garage:box': { minW: 2.6, minD: 4.0, ceil: 2.5 }, // the door of a garage box sits in the gable: narrow and deep
  'garage:stal': { minW: 3.6, minD: 5, ceil: 3.2 },
  'garage:kas': { minW: 3.0, minD: 3.0, ceil: 2.6 },
  'woning:appartement': { minW: 4, minD: 6 },
};
// 28-11 (wish "alle kerken en belangrijke gebouwen"): variants with their own smallest hall that are NOT bijgebouwen (no fixed ceiling, and the door may be made:
// planReady keeps waiting for the facade only for the SUB_HALL ones). A village church of 5 m wide is a chapel (3.4 x 4.5 m) instead of a shut door.
export const SUB_HALL_MIN = {
  'kerk:kapel': { minW: 3.4, minD: 4.5 },
  'kerk:gebedshuis': { minW: 4, minD: 5 },
  'garage:molen': { minW: 3.0, minD: 3.0 },
  'publiek:aula': { minW: 6, minD: 8 },
  'publiek:raadhuis': { minW: 6, minD: 7 },
  'publiek:borg': { minW: 5, minD: 6 },
};
// the smallest hall of a kind (and its variant)
export const hallMinOf = (kind, sub) => { const s = SUB_HALL[kind + ':' + sub] || SUB_HALL_MIN[kind + ':' + sub]; const K = KINDS[kind]; return { w: s ? s.minW : K.minW, d: s ? s.minD : K.minD }; };
export const BIJGEBOUW_SUBS = ['schuur', 'box', 'stal', 'kas'];
const BIJGEBOUW_LABELS = { schuur: 'Schuur', box: 'Garagebox', stal: 'Stal', kas: 'Kas' };

// publiek variants (a counter hall with its own props)
export const PUBLIEK_VARIANTS = ['gemeente', 'politie', 'brandweer', 'apotheek', 'ziekenhuis', 'school', 'hotel', 'sportschool', 'museum', 'bioscoop', 'aula', 'raadhuis', 'borg'];
export const PUBLIEK_LABELS = { gemeente: 'Gemeentehuis', politie: 'Politiebureau', brandweer: 'Brandweerkazerne', apotheek: 'Apotheek', ziekenhuis: 'Ziekenhuis', school: 'School', hotel: 'Hotel', sportschool: 'Sportschool', museum: 'Museum', bioscoop: 'Bioscoop', aula: PLACE_LABELS.aula, raadhuis: PLACE_LABELS.raadhuis, borg: PLACE_LABELS.borg };

// Owner decision (21-11): shops, cafes, offices and every other business are ALWAYS open. Only the homes of other people are shut.
export const HORECA_TYPES = ['cafe', 'kroeg', 'restaurant'];

// OSM building type -> interior kind. null = not enterable (a shed, a ruin, a carport).
const BY_TYPE = {
  house: 'woning', detached: 'woning', terrace: 'woning', semidetached_house: 'woning', bungalow: 'woning', residential: 'woning',
  apartments: 'woning', dormitory: 'woning',
  retail: 'winkel', commercial: 'kantoor', office: 'kantoor',
  church: 'kerk', cathedral: 'kerk', chapel: 'kerk',
  train_station: 'station', station: 'station', transportation: 'station',
  library: 'bibliotheek',
  garage: 'garage', garages: 'garage', service: 'garage', industrial: 'garage', warehouse: 'garage', factory: 'garage', workshop: 'garage',
  civic: 'publiek', public: 'publiek', government: 'publiek', hospital: 'publiek', school: 'publiek', hotel: 'publiek',
  university: 'publiek', college: 'publiek', kindergarten: 'publiek', sports_centre: 'publiek', sports_hall: 'publiek', fitness_centre: 'publiek',
  museum: 'publiek', cinema: 'publiek',
  // r6 (audit 22-11): boerderijen en villa's zijn woningen, een hangaar of manege een magazijn, een rekencentrum een kantoor, een gebedshuis een kerk
  farm: 'woning', villa: 'woning', chalet: 'woning', hangar: 'garage', riding_hall: 'garage', data_center: 'kantoor',
  religious: 'kerk', monastery: 'kerk', mosque: 'kerk', synagogue: 'kerk', temple: 'kerk',
  // r7 (22-11): bijgebouwen die een kamer hebben (schuur, stal, kas, garagebox) zijn betreedbaar; zie bijgebouwSub
  shed: 'garage', outbuilding: 'garage', hut: 'garage', cabin: 'garage', boathouse: 'garage', barn: 'garage', farm_auxiliary: 'garage', cowshed: 'garage', stable: 'garage',
  livestock: 'garage', sty: 'garage', agricultural: 'garage', greenhouse: 'garage',
};
// the variant of the bijgebouw types (the rest of the garage types keeps its own sub or none)
const BIJGEBOUW_BY_TYPE = { shed: 'schuur', outbuilding: 'schuur', hut: 'schuur', cabin: 'schuur', boathouse: 'schuur', barn: 'stal', farm_auxiliary: 'stal', cowshed: 'stal', stable: 'stal', livestock: 'stal', sty: 'stal', agricultural: 'stal', greenhouse: 'kas', garage: 'box', garages: 'box' };
const PRAYER_HOUSES = new Set(['religious', 'monastery', 'mosque', 'synagogue', 'temple']);
const PUBLIEK_BY_TYPE = { civic: 'gemeente', public: 'gemeente', government: 'gemeente', hospital: 'ziekenhuis', school: 'school', university: 'school', college: 'school', kindergarten: 'school', hotel: 'hotel', sports_centre: 'sportschool', sports_hall: 'sportschool', fitness_centre: 'sportschool', museum: 'museum', cinema: 'bioscoop' };
// types that never get an interior (the building is no room: sheds, roofs, ruins, farms' barns, towers)
// r7: de schuren, stallen, kassen en boothuizen zijn eruit (nu variant van garage); wat hier blijft heeft echt geen kamer: dak, carport, ruine, bouwplaats,
// silo, toren, tent, toilet, wachthuisje, caravan, woonboot, kiosk, tank, duiventil, bunker, molen, tribune, gemaal, transformatorhuisje.
export const NOT_ENTERABLE = new Set(['roof', 'carport', 'ruins', 'construction', 'silo', 'water_tower', 'guardhouse', 'static_caravan', 'houseboat', 'tent', 'toilets', 'kiosk',
  'storage_tank', 'dugout', 'dovecote', 'bunker', 'bell_tower', 'tower', 'tech_cab', 'transformer_tower',
  'gazebo', 'railway_car', 'grandstand', 'dock', 'poldergemaal', 'pumping_station', 'pavilion']);
// the reason a type stays shut (audit and docs). SMALL_WHY: a type that is enterable but whose hall in this building is below MIN_USABLE (a shed, a box,
// a greenhouse, a narrow house) stays shut with the 'small' reason of interiorrules.js (WHY.small); there is no separate door logic: the door stays a picture.
export const SMALL_WHY = 'binnenmaat kleiner dan ongeveer 3 x 3 m (8,2 m2): geen kamer om in te staan';
export const NOT_ENTERABLE_WHY = {
  roof: 'alleen een dak', carport: 'open, geen wanden', ruins: 'ruine', construction: 'bouwplaats', silo: 'opslag zonder kamer', water_tower: 'toren zonder kamer', guardhouse: 'wachthuisje van een paar vierkante meter',
  static_caravan: 'caravan', houseboat: 'woonboot: ligt op het water', tent: 'tent', toilets: 'toiletgebouwtje', kiosk: 'kiosk te klein voor een hal', storage_tank: 'tank', dugout: 'dug-out', dovecote: 'duiventil', bunker: 'bunker, dicht',
  bell_tower: 'klokkentoren', tower: 'toren', tech_cab: 'techniekkastje', transformer_tower: 'transformatorhuisje', gazebo: 'prieel, open', railway_car: 'wagon', grandstand: 'tribune, open', dock: 'kade', poldergemaal: 'gemaal, machines', pumping_station: 'gemaal, machines', pavilion: 'open paviljoen',
};

// a facility (FAC.all row: kind + wk) to an interior kind, for the buildings with a real place in them
export function kindOfFacility(f) {
  if (!f) return null;
  const wk = f.wk;
  if (HORECA_TYPES.includes(wk)) return { kind: 'horeca', sub: wk };
  if (wk && SHOP_KINDS.includes(wk) && wk !== 'kermiskraam') return { kind: 'winkel', sub: wk };
  switch (f.kind) {
    case 'police': return { kind: 'publiek', sub: 'politie' };
    case 'fire': return { kind: 'publiek', sub: 'brandweer' };
    case 'pharmacy': return { kind: 'publiek', sub: 'apotheek' };
    case 'hospital': case 'doctors': case 'gppost': case 'ambulance': return { kind: 'publiek', sub: 'ziekenhuis' };
    case 'car_repair': case 'car': case 'tyres': case 'car_parts': return { kind: 'garage', sub: 'werkplaats' };
    case 'fuel': return { kind: 'winkel', sub: 'kiosk' };
    case 'gym': case 'fitness': case 'fitness_centre': case 'sports_centre': return { kind: 'publiek', sub: 'sportschool' };
    case 'museum': return { kind: 'publiek', sub: 'museum' };
    case 'cinema': return { kind: 'publiek', sub: 'bioscoop' };
    case 'school': return { kind: 'publiek', sub: 'school' };
    case 'busstation': return { kind: 'station', sub: 'bus' };
    default: return null;
  }
}

// r8 (owner decision 22-11): story places in the real world. The invented web agency Wiebelwerk sits at the real address Laan Corpus den Hoorn 200 in the Stad
// (OSM building 268636009, gid 20095387: a 31 x 50 m commercial building with a shop front on the ground floor in the data). The building is an office inside,
// so the intake, the server room and the cutscenes of M18 play in it (realsets.js REAL_SETS.kantoor, docs/CUTSCENE-INTERIEURS-22-11.md).
export const STORY_BUILDINGS = { 20095387: { kind: 'kantoor', sub: null, place: 'wiebelwerk' } };

// What a building becomes: the shop window type first (the shopfront of that building is of this type),
// then the facility in it, then the OSM building type. { kind, sub } or null.
// `spot`: the kindOfFacility result for the facility inside it, if any.
export function kindOfBuilding(b, spot = null) {
  if (!b || b.rooms || b.interior) return null;
  const named = placeOf(b); // 28-11: a named place (church by name, town hall, borg, museum, mill) has its own kind; only these may be a landmark
  if (b.landmark && !(named && named.landmark)) return null;
  const story = STORY_BUILDINGS[b.gid]; // r8: a building the story put a place in is that kind, whatever its shop front or type says
  if (story) return { kind: story.kind, sub: story.sub };
  if (named) return { kind: named.kind, sub: named.sub };
  const t = b.type || 'yes';
  if (NOT_ENTERABLE.has(t)) return null;
  const sf = b.shopFront;
  if (sf && sf.type && sf.type !== 'kermiskraam' && WINKEL[sf.type]) return { kind: 'winkel', sub: sf.type };
  if (spot) return spot;
  const k = BY_TYPE[t];
  if (k) return { kind: k, sub: k === 'publiek' ? PUBLIEK_BY_TYPE[t] || 'gemeente' : t === 'chapel' ? 'kapel' : PRAYER_HOUSES.has(t) ? 'gebedshuis' : (t === 'industrial' || t === 'warehouse' || t === 'factory' || t === 'hangar' || t === 'riding_hall') ? 'magazijn' : t === 'dormitory' ? 'studentenkamer' : t === 'apartments' && ringArea(b.pts) >= APPARTEMENT_MIN_AREA ? 'appartement' : (BIJGEBOUW_BY_TYPE[t] && t !== 'garage' && t !== 'garages') ? BIJGEBOUW_BY_TYPE[t] : null };
  if (t === 'yes') return untypedKind(b);
  return null;
}

// --- r7: panden zonder OSM-type (47% van de panden) -----------------------------------------------------------------------
// Alleen eigenschappen van het pand zelf (voetafdruk, hoogte): die zijn op elke client gelijk en hangen niet af van welke tegels er al geladen zijn.
export const APPARTEMENT_MIN_AREA = 220; // m2: een complex met een portiek (kleinere 'apartments' blijven een gewone woning)
export const BEDRIJFSHAL_MIN_AREA = 700;  // m2: een laag, groot pand zonder type is een bedrijfshal (magazijn), geen woning
export function ringArea(pts) {
  if (!pts || pts.length < 4) return 0;
  let a = 0;
  for (let i = 0; i < pts.length - 1; i++) a += pts[i][0] * pts[i + 1][1] - pts[i + 1][0] * pts[i][1];
  return Math.abs(a) / 2;
}
// langste zijde in meters (de rij sluit zichzelf)
export function longestEdge(pts) {
  let m = 0;
  for (let i = 0; i < pts.length - 1; i++) m = Math.max(m, Math.hypot(pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1]));
  return m;
}
// kind of an untyped building: office from 5 m up, a big low one a hall, the rest a home (small ones fall back to bijgebouwSub, see fallbackKinds)
export function untypedKind(b) {
  if ((b.h || 0) >= 5) return { kind: 'kantoor', sub: null };
  if (ringArea(b.pts) >= BEDRIJFSHAL_MIN_AREA && (b.hm || 0) <= 12) return { kind: 'garage', sub: 'magazijn' };
  return { kind: 'woning', sub: null };
}
// the bijgebouw variant of a small building without a type: a long narrow one is a garage box, the rest a shed
export function bijgebouwSub(b) {
  const area = ringArea(b.pts), len = longestEdge(b.pts);
  const aspect = area > 0 ? len * len / area : 1;
  return aspect >= 1.7 && area >= 14 && area <= 45 ? 'box' : 'schuur';
}
// What a building becomes when the primary kind does not fit the hall: a small one is a bijgebouw (shed, garage box) instead of nothing.
// Ordered list of { kind, sub }; empty when there is nothing sensible. Deterministic from the building alone.
export function fallbackKinds(b, primary) {
  if (!primary || b.landmark || b.rooms || b.interior) return [];
  const t = b.type || 'yes';
  const list = (sub) => (sub === 'schuur' ? [{ kind: 'garage', sub }] : [{ kind: 'garage', sub }, { kind: 'garage', sub: 'schuur' }]); // a box that does not fit is still a shed
  if (primary.kind === 'kerk' && !primary.sub) return [{ kind: 'kerk', sub: 'kapel' }]; // 28-11: a village church that is too small for a nave is a chapel inside
  if (primary.kind === 'woning' && t === 'yes') return list(bijgebouwSub(b));
  if (primary.kind === 'garage' && (primary.sub === 'magazijn' || primary.sub === null) && (t !== 'yes' || ringArea(b.pts) < 100)) return list(BIJGEBOUW_BY_TYPE[t] || (t === 'yes' ? bijgebouwSub(b) : 'schuur'));
  return [];
}

// Businesses never close (owner decision): there is no opening hour that keeps the player out.
export const isOpen = () => true;

// Private homes: a deterministic share stands open (the "open huis"), the rest has a locked door ("niemand thuis"); a
// player-owned or rented home is always open (Bezit, Homebase: ownedOpen). seed in 0..1.
// 28-11 (#1162, wish "meer huizen enterable"): was 0.22. The audit showed a home with a room (91% of the typed houses) was shut on 78% of the
// doors, so only about one house in five could be entered. 0.85 leaves a few locked doors, so a street still has a bit of "niemand thuis".
export const HOME_OPEN_SHARE = 0.85;
export function homeOpen(seed01, owned = false) { return owned || seed01 < HOME_OPEN_SHARE; }

// 28-11: the kind of home inside, from the OSM type and (for the plain 'house') the width of the hall: the same on every client, no neighbours needed.
//   rij       terraced: a narrow hall (under 5 m): a long thin house, a bike in the passage
//   hoek      a wider terraced house (5 to 6.2 m): one more room beside the living room
//   half      semidetached (two under one roof)
//   vrij      detached, villa, bungalow, chalet, or a house of 7.5 m and wider: a study or a piano
//   boerderij farm: a living kitchen with a stove, boots by the door
//   huis      the rest (a small apartment building or a dormitory too: a wide hall there is no detached house)
export const HOME_STYLES = ['rij', 'hoek', 'half', 'vrij', 'boerderij', 'huis'];
const HOME_STYLE_BY_TYPE = { apartments: 'huis', dormitory: 'huis', terrace: 'rij', semidetached_house: 'half', detached: 'vrij', villa: 'vrij', bungalow: 'vrij', chalet: 'vrij', farm: 'boerderij' };
export function homeStyleOf(type, hallW) {
  const t = HOME_STYLE_BY_TYPE[type || 'yes'];
  if (t) return t;
  if (!(hallW > 0)) return 'huis';
  if (hallW < 5) return 'rij';
  if (hallW < 6.2) return 'hoek';
  return hallW >= 7.5 ? 'vrij' : 'huis';
}

export const labelOf = (kind, sub) => {
  if (kind === 'winkel' && WINKEL[sub]) return WINKEL[sub].label;
  if (kind === 'publiek' && PUBLIEK_LABELS[sub]) return PUBLIEK_LABELS[sub];
  if (kind === 'kerk' && sub === 'kapel') return 'Kapel';
  if (kind === 'kerk' && sub === 'gebedshuis') return 'Gebedshuis';
  if (kind === 'garage' && BIJGEBOUW_LABELS[sub]) return BIJGEBOUW_LABELS[sub];
  if (kind === 'garage' && sub === 'molen') return PLACE_LABELS.molen;
  if (kind === 'woning' && sub === 'appartement') return 'Appartementencomplex';
  return (KINDS[kind] || { label: 'Gebouw' }).label;
};
