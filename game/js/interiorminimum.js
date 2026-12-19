// Het interieurminimum per zaak (#1694, #1554): wat er in elke soort en variant minstens moet staan voor het die zaak is. Een kapper zonder
// spiegel, een café zonder bar of een fietsenwinkel zonder fiets is geen zaak maar een lege kamer. Pure data en één controle zonder THREE;
// scripts/interior_minimum_test.mjs legt het over alle varianten en maten van hal (de kleinste hallen mogen minder).
// Elke eis is een lijst van itemtypen waarvan er minstens één moet staan (interiorlayout.js ITEM_TYPES).

// Vanaf deze oppervlakte (m2 binnen) gelden de eisen; een kleinere hal mag een kleinere inrichting hebben.
export const MIN_HALL_AREA = 60;

const WARES = ['shelf', 'gondola', 'showcase', 'rack', 'newsrack', 'bucket', 'tvwall', 'bike', 'fridge', 'cabin'];

// per soort, en per soort/variant daarbovenop
export const MINIMUM = {
  winkel: [['counter'], WARES],
  'winkel/kapper': [['mirror'], ['barber_chair'], ['sink']],
  'winkel/fietsen': [['bike'], ['workbench']],
  'winkel/bloemist': [['bucket']],
  'winkel/kleding': [['cabin'], ['mirror'], ['rack', 'shelf']],
  'winkel/bakker': [['showcase']],
  'winkel/slager': [['showcase']],
  'winkel/kiosk': [['newsrack']],
  'winkel/elektronica': [['tvwall']],
  'winkel/supermarkt': [['shelf'], ['fridge']],
  horeca: [['bar'], ['taps'], ['stool', 'chair'], ['table']],
  kantoor: [['desk', 'counter'], ['chair', 'sofa', 'bench']],
  kerk: [['altar'], ['pew']],
  station: [['counter'], ['bench']],
  bibliotheek: [['bookcase'], ['counter']],
  'garage/werkplaats': [['carlift', 'workbench'], ['toolwall']],
  'garage/magazijn': [['shelf']],
  publiek: [['counter', 'desk']],
};

// Een variant die de eisen van haar soort niet deelt: een gebedshuis heeft geen altaar en banken maar matten en banken langs de wand.
export const VERVANGT = { 'kerk/gebedshuis': [['bench'], ['rug']] };

// Welke eisen horen bij deze soort en variant (de soort zelf, daarna de variant; een variant in VERVANGT heeft alleen de eigen eisen)?
export function minimumFor(kind, sub) {
  if (sub && VERVANGT[kind + '/' + sub]) return VERVANGT[kind + '/' + sub];
  return [...(MINIMUM[kind] || []), ...((sub && MINIMUM[kind + '/' + sub]) || [])];
}

// Wat ontbreekt er in deze layout? Geeft de lijst van eisen die niet gehaald zijn, elk als 'a of b'.
export function minimumGaps(layout, kind, sub) {
  if (!layout || !Array.isArray(layout.items)) return ['geen layout'];
  const have = new Set(layout.items.map((it) => it.type));
  return minimumFor(kind, sub).filter((any) => !any.some((t) => have.has(t))).map((any) => any.join(' of '));
}
