// De HUD-stand van de soepkoerier (#1544): puur, geen DOM en geen THREE (scripts/missiefeedback_test.mjs). Het voorbeeld van een missie met een kwaliteitsmaat op het
// gedeelde missiefeedback-component (missiefeedback.js): hoeveel soep er nog in de pan zit, wat er wegging, wat nu en hoeveel er al bezorgd is.
// De regels (morsen bij hard remmen en scherpe bochten) staan in bijbaanregels.js (fietsbezorger); dit bestand leest de stand van de ronde en verzint niets.
import { missieFeedbackModel, maatStaat } from './missiefeedback.js';

export const SOEP_ID = 'soep';

// s: de stand van de ronde ({ drops, done, spill, maxSpill }); knoeiNu: er is net gemorst (een paar tellen lang, vanuit de knoei-gebeurtenis)
export function soepHudModel(s, { knoeiNu = false } = {}) {
  if (!s || !(s.maxSpill > 0)) return null;
  const fractie = Math.max(0, 1 - s.spill / s.maxSpill);
  const staat = maatStaat(fractie);
  let nu;
  if (knoeiNu) nu = 'Gemorst! Rem zachter en neem bochten rustiger';
  else if (staat === 'laag') nu = 'De pan is bijna leeg: nu écht rustig rijden';
  else if (staat === 'let-op') nu = 'Er is soep gemorst: rustig aan, dan blijft de fooi';
  else nu = s.spill < 0.3 ? 'Mooi rustig: de fooi blijft intact' : 'Rustig remmen en bochten ruim nemen';
  return missieFeedbackModel({
    id: SOEP_ID, titel: 'Soep bezorgen', icoon: 'doel', plek: 'Niet morsen',
    voortgang: { n: s.done, van: s.drops, eenheid: 'bezorgd' }, voortgangIcoon: 'punt',
    maat: { naam: 'Soep in de pan', fractie },
    nu, slecht: knoeiNu || staat === 'laag',
    hulp: 'Hard remmen en scherpe bochten morsen: elke knoeier kost fooi',
  });
}

// Het eindoordeel in één zin: wat er wegging en waarom (de maat blijft niet achter een eindcijfer verstopt).
export function soepOordeel(s) {
  if (!s || !(s.maxSpill > 0)) return '';
  const weg = Math.round((s.spill / s.maxSpill) * 100);
  if (weg < 10) return 'Geen druppel gemorst: volle fooi';
  return `${weg}% van de soep gemorst door hard remmen en scherpe bochten: de fooi daalt`;
}
