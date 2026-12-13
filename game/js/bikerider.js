// Een fietser van de fiets slaan (#944): de regel tussen combat.js (de melee-treffer) en
// pedestrians.js (de echte worp, throwRider). Tot nu toe viel een fietser alleen van zijn fiets
// bij een harde aanrijding tussen voertuigen (knockOffRiders); een klap met de vuist of een
// wapen deed de fiets alleen schade en de berijder bleef zitten.
//
// Puur, zonder three.js en zonder de wereld: combat.js zet het verzoek op de fiets
// (v.meleeOff) en pedestrians.js voert het een frame later uit, met dezelfde worp als bij een
// aanrijding. Zo hoeft combat.js pedestrians.js niet te importeren (dat zou een kring opleveren
// via world.js) en is de regel los te testen.
import { WEAPONS } from './weapons.js';

// Slaat deze fiets of scooter iemand? Alleen dan valt er iemand af. De regel volgt precies wie
// de wereld op de fiets tekent (ragdoll.syncBikeRider): een bestuurder, een fiets met een route,
// een landwegfietser, een agent op zijn politiefiets of een racer. Een geparkeerde fiets heeft
// niemand; een paard (politie) is geen fietser en heeft zijn eigen afwerpregel.
export function hasRider(v) {
  if (!v || !(v.isBike || v.isScooter)) return false;
  if (v.wrecked || v.sinking || v.riderOff || v._riderAway || v._mount === 'horse') return false;
  return !!(v.driver || v.road || v.countryDrive || v.racer || (v.isPolice && !v.hijacked));
}

// De klap op een fietser: zet het verzoek op de fiets. `ca`/`sa` is de richting van de slag
// (cos/sin van de kijkhoek), `weapon` de wapenstand (WEAPONS) en `opts.dader` de plek van een
// gast (0 = de speler van wie het spel opende). Geeft true als er een verzoek staat; de fiets
// zelf krijgt van deze slag geen schade, want de klap raakt de persoon.
export function requestRiderOff(v, ca, sa, weapon, opts = {}) {
  if (!hasRider(v)) return false;
  // je eigen fiets sla je niet onder je vandaan (en een gast slaat niet de fiets van de speler)
  if (v.driver === 'player') return false;
  const dmg = Math.max(0, (weapon && weapon.damage) || 0);
  const knock = Math.max(0, (weapon && weapon.knock) || 0);
  // De "closing" is de kracht van de klap in dezelfde maat als bij een aanrijding: de worp
  // gebruikt hem voor de boog en de schade aan de berijder.
  const closing = Math.min(8, 2.5 + dmg * 0.12 + knock * 0.6);
  const vx = ca * (2.4 + knock), vy = sa * (2.4 + knock);
  v.meleeOff = {
    nx: ca, ny: sa, vx, vy, closing,
    byPlayer: !opts.dader,
    dader: opts.dader | 0,
    weapon: (weapon && weapon.key) || null,
    at: Number.isFinite(opts.time) ? opts.time : 0,
  };
  return true;
}

// Letsel van een fietser die van zijn fiets valt of geslagen wordt (#944, besluit eigenaar 13-12, ADR 0065): hoe harder de val, hoe erger.
// De snelheid is die van de fiets plus de kracht van de klap of de aanrijding (m/s), dezelfde drempels als vehiclehit.js (4, 7 en 12,5 m/s).
//   schram  (< 4):    een val; stof en een korte val, geen bloed, kleine schade
//   letsel  (4 - 7):  bloed op de grond (kleine plas), ligt langer, hinkt daarna
//   zwaar   (7 - 12,5): bloedspatten en een grote plas, lange val, ernstige schade
//   dood    (>= 12,5): kan sterven; het lichaam blijft heel (geen uiteenspatten bij een val van de fiets) en bloedt uit
// Kinderen krijgen nooit bloed (isMinor), het bloed zelf volgt de instelling 'gore' (gore3d.js). Puur.
export const RIDER_TIERS = Object.freeze({ schram: 0, letsel: 4, zwaar: 7, dood: 12.5 });
export function riderInjury({ bikeSpeed = 0, closing = 0, melee = false, isMinor = false } = {}) {
  const f = (v) => (Number.isFinite(v) ? Math.abs(v) : 0);
  const impact = f(bikeSpeed) + f(closing) * (melee ? 0.9 : 0.6);
  const tier = impact >= RIDER_TIERS.dood ? 'dood' : impact >= RIDER_TIERS.zwaar ? 'zwaar' : impact >= RIDER_TIERS.letsel ? 'letsel' : 'schram';
  const damage = Math.round({ schram: 3 + impact * 0.8, letsel: 8 + impact * 1.4, zwaar: Math.min(27, 17 + impact * 0.9), dood: 100 }[tier]);   // een voetganger heeft 30 gezondheid: zwaar laat hem net in leven
  const lieFor = { schram: 1.0, letsel: 2.2, zwaar: 3.4, dood: 4 }[tier];
  const bloed = isMinor ? 0 : { schram: 0, letsel: 0.5, zwaar: 1, dood: 1.3 }[tier];
  return { tier, impact, damage, lieFor, bloed, spray: isMinor ? 0 : { schram: 0, letsel: 0, zwaar: 0.45, dood: 0.7 }[tier], hinkt: tier === 'letsel' || tier === 'zwaar' ? (tier === 'zwaar' ? 12 : 6) : 0 };
}

// De uitvoerder (pedestrians.js) haalt het verzoek eraf; niets meer te doen is null.
export function takeRiderOff(v) {
  const off = v && v.meleeOff;
  if (!off) return null;
  v.meleeOff = null;
  return off;
}

// Het wapen waar de speler mee slaat, met zijn sleutel erbij (voor de test en de kracht).
export function meleeWeapon(key) {
  return WEAPONS[key] || WEAPONS.fists;
}
