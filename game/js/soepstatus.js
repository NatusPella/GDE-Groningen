// De HUD-stand van de soepkoerier (#1544): puur, geen DOM en geen THREE (scripts/missiefeedback_test.mjs). Het voorbeeld van een missie met een kwaliteitsmaat op het
// gedeelde missiefeedback-component (missiefeedback.js): hoeveel soep er nog in de pan zit, wat er wegging, wat nu en hoeveel er al bezorgd is.
// De regels (morsen bij hard remmen en scherpe bochten) staan in bijbaanregels.js (fietsbezorger); dit bestand leest de stand van de ronde en verzint niets.
import { missieFeedbackModel, maatStaat } from './missiefeedback.js';

const SOEP_ID = 'soep';

// De gecombineerde maat (eigenaar 12-12: tijd en morsen samen): de slechtste van de soep (1 = vol) en de tijd die nog over is (1 = ruim, 0 = op).
// De naam zegt wat nu het zwaarst weegt, zodat de speler weet waar hij aan moet werken. Zonder klok telt alleen de soep.
export function soepMaat(soepFractie, tijd) {
  const soep = Math.min(1, Math.max(0, soepFractie));
  if (!tijd || !(tijd.totaalS > 0) || !(tijd.restS >= 0)) return { fractie: soep, naam: 'Soep in de pan' };
  const klok = Math.min(1, Math.max(0, tijd.restS / tijd.totaalS));
  return klok < soep ? { fractie: klok, naam: 'Tijd' } : { fractie: soep, naam: 'Soep in de pan' };
}

// s: de stand van de ronde ({ drops, done, spill, maxSpill }); knoeiNu: er is net gemorst (een paar tellen lang, vanuit de knoei-gebeurtenis)
// tijd: { restS, totaalS } van de rondeklok (null zonder klok)
export function soepHudModel(s, { knoeiNu = false, tijd = null } = {}) {
  if (!s || !(s.maxSpill > 0)) return null;
  const soepFractie = Math.max(0, 1 - s.spill / s.maxSpill);
  const maat = soepMaat(soepFractie, tijd);
  const fractie = maat.fractie;
  const staat = maatStaat(soepFractie);
  const klokStaat = maatStaat(fractie);
  let nu;
  if (knoeiNu) nu = 'Gemorst! Rem zachter en neem bochten rustiger';
  else if (staat === 'laag') nu = 'De pan is bijna leeg: nu extra rustig rijden';
  else if (maat.naam === 'Tijd' && klokStaat !== 'goed') nu = klokStaat === 'laag' ? 'De klok loopt bijna af: schiet op, maar blijf soepel' : 'De tijd krimpt: iets vlotter, zonder te morsen';
  else if (staat === 'let-op') nu = 'Er is soep gemorst: rustig aan, dan blijft de fooi';
  else nu = s.spill < 0.3 ? 'Mooi rustig: de fooi blijft intact' : 'Rustig remmen en bochten ruim nemen';
  return missieFeedbackModel({
    id: SOEP_ID, titel: 'Soep bezorgen', icoon: 'doel', plek: 'Niet morsen',
    voortgang: { n: s.done, van: s.drops, eenheid: 'bezorgd' }, voortgangIcoon: 'punt',
    maat: { naam: maat.naam, fractie },
    nu, slecht: knoeiNu || staat === 'laag' || klokStaat === 'laag',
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
