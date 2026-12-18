// Welk spelobject een cutscene-prop is (#136): voertuigen en dieren in een cutscene komen uit
// dezelfde registers en dezelfde bouwers als de wereld, nooit uit blokjes-placeholders.
// Puur (geen three): cutscript.js valideert ertegen, cutscenehost.js bouwt ermee.
//
//   vehicle: de modelnaam van het voertuigregister (vehicle.js / trafficfleet.js), eventueel met kleur
//   animal:  de dierensoort van de wereld (wildlife.js buildWildlifeMesh3D)
//   decor:   een los voorwerp (geen voertuig, geen dier): mag een eenvoudig blokvormig prop zijn
// Een soort die hier niet staat, of in PLACEHOLDER_KINDS, valt door de validatie.

import { DIEREN } from './dierenregister.js';
import { CUTSCENE_PROPS } from './propregister.js';
import { identityModel } from './vehicle_identity.js';

export const PROP_SOURCES = {
  auto: { vehicle: 'escort', identity: 'held_auto' }, // de Escapade (HERO_CAR_MODEL): de scène toont de lak en de tuning van de speler (cutscenehost.js)
  bestelbus: { vehicle: 'van', color: '#e8e6e0' },
  bakkie: { vehicle: 'van', identity: 'berend_bakkie', model: identityModel('berend_bakkie') }, // Berends bakkie: hetzelfde model als het missievoertuig van M01 (vehicle_identity.js, #1437)
  trekker: { vehicle: 'tractor' },
  politie: { vehicle: 'police' },
  fiets: { vehicle: 'bike' },
  // #1121: de snackwagen, de vettankwagen en de trekker-limo zijn echte wereldmodellen, geen bestelbus of trekker als stand-in
  snackwagen: { vehicle: 'foodtruck', identity: 'snackwagen', model: identityModel('snackwagen') },
  tankwagen: { vehicle: 'truck', identity: 'vettruck', model: identityModel('vettruck') },
  streekbus: { vehicle: 'midibus', identity: 'streekbus' },               // de laatste bus van Dries (H7): de midibus van de wereld (trafficfleet.js MIDIBUS_MODEL)
  limo: { vehicle: 'trekkerlimo', identity: 'jelle_limo', model: identityModel('jelle_limo') },
  // dieren komen uit het dierenregister (#193): elk dier met een cutscene-soort
  ...Object.fromEntries(DIEREN.filter((d) => d.cutscene).map((d) => [d.cutscene, { animal: d.kind, dier: d.id }])),
};


// Wat een personage laag draagt (tas, doos): op heuphoogte in de hand, niet op borsthoogte (cutscript.js en cutscenehost.js)
export const CARRY_LOW = ['tas', 'koffer', 'doos', 'bal', 'krat', 'pan', 'vuurwerk', 'koelbox', 'jas', 'aktetas', 'hesjes', 'klomp'];
export const DECOR_KINDS = [
  'doos', 'tas', 'radio', 'bord', 'koffer', 'bal', 'matras', 'automaat',
  'duiventil', 'zuil', 'klembord', 'briefje', 'botsauto', 'klomp', 'stempel', 'pinpas',
  'map', 'bierviltje', 'fotolijst', 'statief', 'krat', 'pan', 'vuurwerk', 'koelbox',
  'jas', 'aktetas', 'hesjes', 'container', 'scherm', 'prikbord', 'kantoorwagen',
  'frituuraanhanger', 'friteuse', 'deken', 'soepketel', 'mosterdpot', 'kaart', 'hek',
  ...CUTSCENE_PROPS, // het register van de gedeelde props (propregister.js): bank, afvalbak, fietsenrek, bushokje, paaltje
  'pinautomaat', 'goudbal', 'polsstok', 'bierglas', 'jeneverglas', 'wijnglas', 'kiosk', 'sticker', 'luchtballon',
  'marktkraam', 'standplaatsbord', 'winkelpui', 'kopieermachine', 'scooter', 'balie', 'omroepbel', 'terrastafel', 'dienblad', 'tablet', 'boerenhuisje', // regie H1 tot H3
  'vitrinedoek', 'zakhorloge', 'handschoen', 'koeienbel', 'theekop', 'ladder', 'krijtbord', 'pandkraam', 'stoptrein', // regie H11 tot H16
  'bewakingscamera', 'serverdeur', // M18.8 en M18.9: de gang naar de serverkamer
];

// De kwaliteitsnorm voor elk voorwerp in een cutscene (eigenaar, 23-11): nieuwe voorwerpen mogen, maar alleen in de gedeelde bibliotheek
// (storyprops.js DECOR_MAKERS, één register voor spel en scènes) en op het detailniveau van de beste wereldmodellen. De checklist hoort bij
// elke nieuwe bouwer; scripts/cutscene_assets_audit.mjs bewaakt het register, scripts/verhaal_props_audit.mjs de budgetten.
export const PROP_NORM = [
  'Eén bouwer per soort in het register (storyprops.js DECOR_MAKERS); geen losse geometrie in scènecode of montagecode.',
  'Oorsprong op de grond, +x is de voorkant; de afmeting klopt met wat het ding in de wereld is (een doos is geen kubus van een meter).',
  'Een herkenbaar silhouet van dichtbij: een greep, bies, rand, opdruk of scharnier; geen kaal blok of kale cilinder (de camera komt op 1,5 m).',
  'Twee tot zes materialen uit het wereldpalet, laag-poly binnen het budget van DECOR_BUDGET, geen NaN en geen overlappende vlakken.',
  'De soort staat in PROP_KINDS (cutscript.js) én in DECOR_KINDS (hier); voertuigen en dieren komen uit de wereld (PROP_SOURCES), niet uit de bibliotheek.',
  'Een scène heeft het voorwerp nodig voor het verhaal of de grap; de cue (draag, leg neer, wijs) laat het zien, het ligt niet voor de sier in beeld.',
];

// geen spelobject: er is geen register voor, dus niet in een cutscene
export const PLACEHOLDER_KINDS = ['aanhanger'];

// Zitten aan tafel (#859): de keuken van de opening gebruikt deze pose in de host én in
// de intromontage. De armen hangen op schoot/tafel ('lap'); 'wheel' is de stuurhouding
// van de auto en zette Tessa met wijd uitgespreide armen naast de tafel.
export const TABLE_SIT = { recline: 0.02, footX: 0.42, footY: -0.44, arms: 'lap' };

export const VEHICLE_MODEL_NAMES = [
  'escort', 'van', 'tractor', 'police', 'bike', 'foodtruck', 'truck', 'trekkerlimo', 'midibus',
];
export const ANIMAL_KINDS = DIEREN.filter((d) => d.cutscene).map((d) => d.kind);

// De grondafmetingen van een voertuig-prop [lengte, breedte, hoogte] in m, met +x naar voren: een camera blijft eruit (cutscript.js,
// #263: de camera stond in de Escapade, een rode band en een blauwe ruit dwars door het beeld)
export const PROP_FOOT = {
  auto: [4.7, 1.95, 1.75],
  bestelbus: [5.4, 2.1, 2.5],
  bakkie: [5.4, 2.1, 2.5],
  trekker: [4.5, 2.4, 3.0],
  politie: [4.8, 1.95, 1.75],
  fiets: [1.9, 0.7, 1.15],
  frituuraanhanger: [3.9, 1.8, 2.0],
  // hoge losse voorwerpen: op ooghoogte vult een bord of automaat anders het beeld (M01.3: het witte bord vlak voor de lens, #136)
  bord: [0.9, 0.9, 1.7],
  automaat: [0.9, 0.8, 1.6],
  zuil: [0.6, 0.6, 1.4],
  duiventil: [1.6, 1.1, 2.2],
  koe: [2.4, 0.9, 1.5],
  botsauto: [1.7, 1.1, 1.15],
  snackwagen: [5.4, 2.1, 3.3],
  tankwagen: [8.5, 2.5, 3.2],
  limo: [5.6, 2.0, 2.2],
  streekbus: [8.4, 2.3, 3.0],
  container: [3.1, 2.5, 2.7],
  scherm: [0.4, 0.9, 1.7],
  statief: [0.6, 0.6, 1.6],
  prikbord: [0.2, 1.0, 1.4],
  bewakingscamera: [0.5, 0.4, 2.6],
  serverdeur: [0.12, 1.34, 2.3],
  kantoorwagen: [5.8, 2.3, 3.0],
  bank: [0.75, 0.96, 1.7],
  bushokje: [4.2, 2.76, 1.8],
  fietsenrek: [0.15, 0.47, 2.9],
  // regie H1 tot H3: [lengte, breedte, hoogte], +x voor
  marktkraam: [1.0, 2.0, 2.3],
  standplaatsbord: [0.1, 1.0, 2.2],
  winkelpui: [1.0, 2.6, 3.3],
  kopieermachine: [0.9, 0.9, 1.6],
  scooter: [1.0, 0.5, 1.1],
  balie: [0.8, 2.5, 1.2],
  terrastafel: [1.4, 2.0, 2.5],
  boerenhuisje: [4.6, 6.0, 4.4],
  // regie H11 tot H16: [lengte, breedte, hoogte], +x voor
  vitrinedoek: [0.8, 0.8, 1.6],
  krijtbord: [0.4, 1.6, 1.7],
  pandkraam: [0.9, 2.0, 1.0], // alleen de toonbank: de luifel hangt boven ooghoogte van de camera
  stoptrein: [18, 0.4, 3.6], // alleen de middenlijn van de wagens: wie in de deur staat, staat niet in de trein
};
export const propFoot = (kind) => PROP_FOOT[kind] || null;

export const propSource = (kind) => PROP_SOURCES[kind] || null;
export const isDecor = (kind) => DECOR_KINDS.includes(kind);

// null als de soort mag, anders de foutmelding
export function propKindIssue(kind) {
  if (PLACEHOLDER_KINDS.includes(kind)) return `soort ${kind} bestaat niet in de wereld (placeholder): gebruik een echt voertuig of dier`;
  if (PROP_SOURCES[kind] || isDecor(kind)) return null;
  return `onbekende soort ${kind}`;
}
