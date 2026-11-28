// Named places that can be entered (epic Interieurs, #1150; wish of the owner 28-11: "Ook alle kerken en belangrijke gebouwen"). Pure data and two
// resolvers, no scene, no map: a building row in, { kind, sub } (and an info text) out, the same on every client.
//   - churches and other houses of prayer are recognised by their NAME too (a church that OSM calls 'yes' was a shed in the audit of 28-11);
//   - the town halls, the university hall, the borgs (castles) and the museums of the province have a variant of their own;
//   - a windmill (a type that was shut) is a mill with millstones and sacks.
// Only real places and buildings (constitution 2); the texts on the info boards are facts that can be checked and say nothing about people.
// A building of the stad.json landmarks (b.landmark) is only enterable when this file names it (`landmark: true`); the older hand-made
// plans (interieurplan.js, museumplan.js: Forum, Martinikerk, Der Aa-kerk, station hall ...) keep their own rooms (b.rooms) and are not touched.

const area = (pts) => {
  if (!pts || pts.length < 4) return 0;
  let a = 0;
  for (let i = 0; i < pts.length - 1; i++) a += pts[i][0] * pts[i + 1][1] - pts[i + 1][0] * pts[i][1];
  return Math.abs(a) / 2;
};

// --- houses of prayer by name ------------------------------------------------------------------------------------------------------------
export const PRAYER_TYPES = new Set(['church', 'cathedral', 'chapel', 'religious', 'monastery', 'mosque', 'synagogue', 'temple']);
const PRAYER_NAME = /kerk\b|kapel\b|synagoge|moskee|kathedraal|basiliek/i;
// a name with 'kerk' on a home, a shop or a block of flats is not a church (a converted church is a home now); 'voormalige' says the same
const NOT_PRAYER_TYPES = new Set(['apartments', 'house', 'detached', 'semidetached_house', 'terrace', 'residential', 'retail', 'dormitory', 'bungalow', 'commercial', 'office', 'school', 'kindergarten', 'hospital', 'tower', 'bell_tower', 'ruins', 'construction']);
const NOT_PRAYER_NAME = /voormalig|toren|school|woning|kerkhof|begraaf|rouwkapel|dorpshuis|vereniging|stichting|club|cafe|café|restaurant|praktijk|gezondheid|museum/i;

// { kind: 'kerk', sub } for a building that is a house of prayer by its name (not by its type: the type is handled by interiorkinds BY_TYPE)
export function prayerByName(b) {
  const t = b.type || 'yes';
  if (PRAYER_TYPES.has(t) || NOT_PRAYER_TYPES.has(t)) return null;
  const n = b.name || '';
  if (!n || !PRAYER_NAME.test(n) || NOT_PRAYER_NAME.test(n)) return null;
  const sub = /synagoge|moskee/i.test(n) ? 'gebedshuis' : /kapel\b/i.test(n) ? 'kapel' : null;
  return { kind: 'kerk', sub };
}

// --- mills --------------------------------------------------------------------------------------------------------------------------------
// a windmill by type, or a mill by name that is a small building (not the 'Molen Heerdt' block of flats or a miller's house)
const MILL_NOT = /woning|erf|zicht|wiek|molenaar|molenpad|molenstraat/i;
export function isMill(b) {
  const t = b.type || 'yes';
  if (t === 'windmill') return true;
  const n = b.name || '';
  if (!n || MILL_NOT.test(n) || !/molen\b/i.test(n)) return false;
  return area(b.pts) <= 200 && !['apartments', 'residential'].includes(t);
}

// --- the registry of named places ------------------------------------------------------------------------------------------------------
// name (exact, as in the map data) -> variant and the text on the info board. `landmark`: also enterable when the building is a landmark of stad.json.
const BORG = 'Een borg is een groot, versterkt huis met een gracht, gebouwd door rijke families in de Groninger Ommelanden.';
export const PLACES = {
  Academiegebouw: { kind: 'publiek', sub: 'aula', landmark: true, fact: 'Het Academiegebouw is het hoofdgebouw van de universiteit, die in 1614 is opgericht. Na een brand in 1906 is het gebouw herbouwd.' },
  Provinciehuis: { kind: 'publiek', sub: 'raadhuis', fact: 'In het provinciehuis vergaderen de Provinciale Staten, de gekozen volksvertegenwoordiging van de provincie.' },
  Stadhuis: { kind: 'publiek', sub: 'raadhuis', fact: 'In het stadhuis vergadert de gemeenteraad. Het oude raadhuis aan de Grote Markt ging in april 1945 verloren.' },
  Gerechtsgebouw: { kind: 'publiek', sub: 'raadhuis', fact: 'In een gerechtsgebouw spreekt de rechter recht. De zittingen zijn bijna altijd openbaar.' },
  Raadhuis: { kind: 'publiek', sub: 'raadhuis', fact: 'Een raadhuis is het huis van de gemeenteraad en van het gemeentebestuur.' },
  Gemeentehuis: { kind: 'publiek', sub: 'raadhuis', fact: 'In het gemeentehuis regelt het gemeentebestuur zaken als paspoorten, vergunningen en de afvalkalender.' },
  Menkemaborg: { kind: 'publiek', sub: 'borg', fact: 'De Menkemaborg in Uithuizen is een borg met een slotgracht en een siertuin. Ze is nu een museum.' },
  Fraeylemaborg: { kind: 'publiek', sub: 'borg', fact: 'De Fraeylemaborg in Slochteren staat in een landschapspark met een gracht. Ze is nu een museum.' },
  'Borg Verhildersum': { kind: 'publiek', sub: 'borg', fact: 'Verhildersum in Leens is een borg met een slotgracht en een tuin. Ze is nu een museum.' },
  'Borg Ewsum': { kind: 'publiek', sub: 'borg', fact: BORG },
  Piloersemaborg: { kind: 'publiek', sub: 'borg', fact: BORG },
  Allersmaborg: { kind: 'publiek', sub: 'borg', fact: BORG },
  Coendersborg: { kind: 'publiek', sub: 'borg', fact: BORG },
  Ennemaborg: { kind: 'publiek', sub: 'borg', fact: BORG },
  'Burcht Wedde': { kind: 'publiek', sub: 'borg', fact: 'De burcht van Wedde ligt in Westerwolde. Een burcht is een versterkt huis, gemaakt om te verdedigen.' },
  Vestingmuseum: { kind: 'publiek', sub: 'museum', fact: 'Bourtange is een vestingdorp uit 1593, met bastions, grachten en wallen in de vorm van een ster.' },
  'Museum Stoomgemaal Winschoten': { kind: 'publiek', sub: 'museum', fact: 'Een stoomgemaal pompte met stoom het water weg, zodat het land droog bleef.' },
  'Noord-Nederlands Trein & Tram Museum': { kind: 'publiek', sub: 'museum', fact: 'Dit museum bewaart oude treinen en trams uit het noorden van het land.' },
  'Klooster Ter Apel': { kind: 'publiek', sub: 'museum', fact: 'Klooster Ter Apel is een middeleeuws klooster in het uiterste zuidoosten van de provincie.' },
};

// what a named place becomes: { kind, sub, landmark? } or null (the types are decided in interiorkinds.js)
const regOf = (b) => (b && b.name && Object.hasOwn(PLACES, b.name) ? PLACES[b.name] : null); // own keys only: a building called 'constructor' is no place
export function placeOf(b) {
  if (!b) return null;
  const reg = regOf(b);
  if (reg) return reg;
  if (isMill(b)) return { kind: 'garage', sub: 'molen' };
  const pr = prayerByName(b);
  if (pr) return pr;
  return null;
}
export const allowsLandmark = (b) => { const p = placeOf(b); return !!(p && p.landmark); };

// --- the texts on the info boards ------------------------------------------------------------------------------------------------------
// A church without a fact of its own gets one of these, picked from the building seed (the same on every client). All are general and true.
export const CHURCH_FACTS = [
  'Veel kerken in de Ommelanden staan op een wierde: een opgeworpen heuvel waar mensen zich vroeger tegen het water beschermden.',
  'In het Groninger land staan veel middeleeuwse kerken van baksteen. De oudste zijn meer dan zevenhonderd jaar oud.',
  'De provincie Groningen heeft veel historische orgels, vaak al eeuwen oud en nog altijd in gebruik.',
  'Een koster zorgt dat de kerk open en schoon is en dat de klok op tijd luidt.',
];
export const PRAYER_FACTS = {
  gebedshuis: ['Een gebedshuis is een plek om tot rust te komen. Iedereen die respectvol binnenkomt, is welkom om rond te kijken.'],
  kapel: ['Een kapel is een kleine kerk. Hier past een stille groep, en meer dan een rij banken is niet nodig.'],
};
export const MILL_FACTS = [
  'Een korenmolen maalt graan tot meel met de kracht van de wind. De molenaar zet de wieken in de wind.',
  'In de provincie Groningen stonden vroeger honderden molens: voor graan, om water weg te pompen en om olie te slaan.',
];

// the text of the info board of a place, or null. `seed`: the building seed (interiorSeed)
export function infoFor(b, kind, sub, seed = 0) {
  const reg = regOf(b);
  if (reg && reg.kind === kind && reg.sub === sub) return reg.fact || null;
  if (kind === 'kerk') {
    if (sub === 'gebedshuis' && /synagoge/i.test((b && b.name) || '')) return 'Een synagoge is het gebedshuis van de joodse gemeenschap. Het woord betekent ongeveer: plaats van samenkomst.';
    if (sub === 'gebedshuis' && /moskee/i.test((b && b.name) || '')) return 'Een moskee is het gebedshuis van moslims. Schoenen gaan er uit en de stilte blijft er in.';
    if (sub === 'gebedshuis' && b && b.type === 'synagogue') return 'Een synagoge is het gebedshuis van de joodse gemeenschap. Het woord betekent ongeveer: plaats van samenkomst.';
    if (sub === 'gebedshuis' && b && b.type === 'mosque') return 'Een moskee is het gebedshuis van moslims. Schoenen gaan er uit en de stilte blijft er in.';
    const pool = (sub && PRAYER_FACTS[sub]) || CHURCH_FACTS;
    return pool[(seed >>> 0) % pool.length];
  }
  if (kind === 'garage' && sub === 'molen') return MILL_FACTS[(seed >>> 0) % MILL_FACTS.length];
  if (kind === 'publiek' && sub === 'borg') return BORG;
  return null;
}

// the player-facing label of a variant of this file
export const PLACE_LABELS = { aula: 'Academiegebouw', raadhuis: 'Raadhuis', borg: 'Borg', molen: 'Molen' };
