// De prijs van een reparatie (S1, #1475): één regel voor de garage (garages.js) en de werkplaats van een tuner of fietsenmaker
// (shops.js workshopSections). Eerst kostte "Deuken eruit" bij de tuner altijd €35, hoe groot de schade ook was, en was de garage
// voor een flinke klap dus de dure keuze. Schade, deuken, losse onderdelen, deuren en een lekke band; min de korting van een meester.
import { repairCost, garageKorting } from './economy.js';
import { reparatieFactor } from './karakterbonus.js';
import { zoneTotals, losseOnderdelen, onderdelenPrijs } from './vehicledamage.js';
import { deelPrijs } from './vehicledoors.js';

export const isTwoWheel = (v) => !!(v && (v.isBike || v.isScooter));

// karakter: het personage van wie betaalt (hoofdspeler(w).character); Tammo sleutelt mee en betaalt minder (karakterbonus.js, V5e).
export function repairPriceOf(v, twoWheel = isTwoWheel(v), karakter = null) {
  if (!v) return 0;
  const dmg = 100 - Math.max(0, Math.min(100, v.health ?? 100));
  const dents = v.damage ? Math.min(3, v.damage.total || 0) : 0;
  const model = v.model || {};
  const basis = repairCost(dmg, dents, twoWheel) + (v.flat ? (twoWheel ? 3 : 15) : 0) + onderdelenPrijs(losseOnderdelen(zoneTotals(v.dentLog, model.len, model.wid))) + deelPrijs(v);
  // #674: een meester in een vervoersvak betaalt 20% minder voor de reparatie (het eigen voordeel per groep)
  return Math.max(0, Math.round(basis * (1 - garageKorting()) * reparatieFactor(karakter)));
}
