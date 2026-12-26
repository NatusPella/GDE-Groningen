// De lading op open wagens (#1887): dieplader-opleggers en bagagekarren, ook met de oogst van de boerderij. Puur.
// Samen spelen: de soort gaat als index mee in het uiterlijkrecord (rec.lading), de gast tekent dezelfde lading.

// achteraan toevoegen: de index gaat over het net
export const LADINGEN = [
  'kisten',
  'leeg',
  'aardappelen',
  'bieten',
  'uien',
  'graan',
  'hooi',
  'fruit',
  'stammen',
  'buizen',
  'pallets',
  'machine',
];
const OP_KAR = ['kisten', 'aardappelen', 'bieten', 'uien', 'hooi', 'fruit', 'stammen', 'leeg'];

const isOpen = (model) => model.vorm === 'dieploplegger' || model.kar === 'bagage';

// Geeft een open wagen een lading; een dichte wagen blijft zoals hij was.
export function laad(model, rng = Math.random) {
  if (!isOpen(model)) return model;
  const lijst = model.kar ? OP_KAR : LADINGEN;
  const lading = lijst[Math.floor(rng() * lijst.length)];
  return lading === 'kisten' ? model : { ...model, lading };
}
