// Meer tijd (hulpoptie, assist.js) voor de klok van een bijbaan: de taxiklok, de warme maaltijd van de bezorger, de krantenwijk.
// De klok loopt per speler: de eigenaar van de dienst (c.owner; 0 is wie het spel opende) krijgt zijn eigen factor. Een gast meldt die
// met het bericht 'helptijd' (coopnet.js, n.helptijd[slot]); de host rekent dus voor een gast met de factor van die gast, niet met de
// zijne (niets host-only). Wedstrijden tegen andere spelers vallen hier niet onder: die hebben voor iedereen dezelfde klok.
// Pure kern (klokFactor, klokDt) met een dunne laag erboven (klokFactorVan) die de instellingen en de sessie leest.
import { assistFactors } from './assist.js';
import { getSettings } from './settings.js';
import { schoneHelptijd } from './coopgroep.js';

// eigen: de factor van de lokale speler (assistFactors(settings).time); gasten: { slot: factor } zoals de host ze bewaart.
export function klokFactor(owner, eigen, gasten) {
  const o = owner | 0;
  if (o === 0) return schoneHelptijd(eigen);
  return schoneHelptijd(gasten && gasten[o]);
}

// De tijd die van de klok afgaat: met factor 2 loopt hij half zo snel.
export const klokDt = (dt, factor) => (factor > 1 ? dt / factor : dt);

export function klokFactorVan(w, owner) {
  const n = w && w.coopNet;
  return klokFactor(owner, assistFactors(getSettings()).time, n && n.role === 'host' ? n.helptijd : null);
}
