// Karren achter auto's en busjes en ladders op klusbusjes (#1887). Puur: welke voertuigen in het verkeer iets meekrijgen.
// Samen spelen: kar en klus gaan als getal in het extra-veld van het uiterlijkrecord (karCode), de gast tekent hetzelfde.

import { laad } from './lading.js';

// achteraan toevoegen: de index gaat over het net. len: hoe ver de kar achter de auto steekt.
export const KARREN = [
  { id: 'bagage', len: 2.4 },
  { id: 'gesloten', len: 3.2 },
  { id: 'caravan', len: 4.6 },
  { id: 'boot', len: 4.4 },
  { id: 'paard', len: 3.6 },
];
const KLUS_BIT = 16;
const CABS = 3; // trekkers voor opleggers: 0 gewoon, 1 slaapcabine, 2 met een derde as
const TREKT = new Set(['hatch', 'sedan', 'wagon', 'suv', 'pickup', 'van']);
const KANS = { hatch: 0.02, sedan: 0.04, wagon: 0.08, suv: 0.1, pickup: 0.2, van: 0.1 };
const KEUZE = {
  van: ['bagage', 'gesloten'],
  pickup: ['bagage', 'gesloten', 'boot', 'paard'],
  hatch: ['bagage'],
  sedan: ['bagage', 'caravan'],
};
const KLUS_KANS = 0.3;

function metKar(model, id) {
  const k = KARREN.find((x) => x.id === id);
  return k ? { ...model, kar: k.id, trailer: k.len } : model;
}

// Het model van een verkeersauto, soms met een kar of (busje) met ladders op het dak.
export function kleedAan(kind, model, rng = Math.random) {
  if (model.name === 'truck' && /oplegger$/.test(model.vorm || '')) {
    const cab = Math.floor(rng() * CABS);
    return laad(cab ? { ...model, cab } : model, rng);
  }
  if (model.name === 'truck' || model.livery || !TREKT.has(model.name)) return model;
  let m = model;
  if (model.name === 'van' && kind === 'van' && rng() < KLUS_KANS) m = { ...m, klus: true };
  if (rng() < (KANS[model.name] || 0)) {
    const lijst = KEUZE[model.name] || KARREN.map((k) => k.id);
    m = metKar(m, lijst[Math.floor(rng() * lijst.length)]);
  }
  return m;
}

export const karCode = (m) => (KARREN.findIndex((k) => k.id === m.kar) + 1) | (m.klus ? KLUS_BIT : 0);
export function karUitCode(model, code) {
  if (code & KLUS_BIT) model.klus = true;
  const k = KARREN[(code & (KLUS_BIT - 1)) - 1];
  if (k) {
    model.kar = k.id;
    model.trailer = k.len;
  }
  return model;
}

// Een vrachtwagen of een combinatie met een kar hoort niet in een krappe straat.
export const MIN_BREEDTE_LANG = 5.5;
export const isLang = (m) => m.name === 'truck' || !!m.kar;
