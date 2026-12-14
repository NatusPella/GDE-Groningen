// Geld met een doel (golf 3, pakket 29, audit "fun" bevinding 7): na de eerste uren heeft geld geen bestemming. Elke akte krijgt een voertuig om
// voor te sparen (een echt voertuig uit shopdata.js, gekocht bij de bestaande winkel), met een prijs die past bij de geldnorm (moneynorm.js):
// binnen bereik van een paar uur actief werk, nooit een geldkraan. De doelen gaan als `extra` naar kiesSpaardoel (spaardoel.js) en dus in Te doen.
// De tweede kolom, ontgrendelingen via Bezit (safehouse, snelreis, korting), staat als wens op het bord; hier alleen de spaardoelen.
//
// Puur: geen DOM, geen wereld, geen opslag. Samen spelen: per speler en per apparaat (zoals spaardoel.js); een gast spaart voor zijn eigen voertuig,
// er gaat niets over het net. Test: scripts/spaardoelakten_test.mjs (de balansgetallen liggen daar vast).
import { ACTIVE_PER_HOUR } from './moneynorm.js';

// akte -> { id uit shopdata VEHICLES, waar, uren }: `uren` is het bedoelde aantal uren actief werk (2.000 per uur) dat het doel kost, vanaf nul.
export const AKTE_DOELEN = Object.freeze({
  kop: { id: 'fatbike', waar: 'De fietsenwinkel: een fatbike "Dikke Tinus", dikke banden voor de dijk.', uren: 0.2 },
  romp: { id: 'koopman', waar: 'De autohandel: een stationwagen voor de hele familie, en het hele erf.', uren: 0.6 },
  staart: { id: 'klusbus', waar: 'De autohandel: een bestelbus die alles opzij ramt.', uren: 0.7 },
  zuid: { id: 'wervelwind', waar: 'De autohandel: een sportwagen, rap als de wind over de dijk.', uren: 1.3 },
  ontzet: { id: 'stormvogel', waar: 'De fietsenwinkel: een sportmotor voor de laatste zomerdagen.', uren: 2.2 },
  nazomer: { id: 'landloper', waar: 'De fietsenwinkel: een toermotor, de hele provincie in één dag.', uren: 2.4 },
});

// De doelen als `extra` voor kiesSpaardoel: het voertuig van de huidige akte en van de aktes ervoor (wat je nog niet hebt), met de prijs uit de winkel.
// vehicles: shopdata VEHICLES; eigen: sleutels van wat de speler heeft (een sleutel is het id, eventueel met een volgnummer erachter).
export function akteDoelen({ akte, vehicles, eigen = [] } = {}) {
  const volgorde = Object.keys(AKTE_DOELEN);
  const tot = volgorde.indexOf(akte);
  if (tot < 0 || !vehicles) return [];
  const heb = (id) => eigen.some((k) => k === id || String(k).startsWith(id + '#') || String(k).startsWith(id + ':'));
  const uit = [];
  for (const a of volgorde.slice(0, tot + 1)) {
    const d = AKTE_DOELEN[a], v = vehicles[d.id];
    if (!v || !Number.isFinite(v.price) || v.price <= 0 || heb(d.id)) continue;
    uit.push({ id: 'voertuig:' + d.id, naam: v.label, prijs: v.price, waar: d.waar });
  }
  return uit;
}
export const uurPrijs = (prijs) => Math.round((prijs / ACTIVE_PER_HOUR) * 10) / 10;

// #1623: Thuis is ook een spaardoel: het volgende meubel voor de flat (EIKEA) dat je nog niet hebt, als `extra` voor kiesSpaardoel.
// meubels: furniture.js furnitureCatalog(); eigen: de id's van wat je al hebt of nog krijgt (furnitureOwned). Het goedkoopste kiest kiesSpaardoel zelf.
export function thuisDoelen({ meubels = [], eigen = [] } = {}) {
  const heb = new Set(eigen);
  return meubels.filter((m) => m && m.id && !heb.has(m.id) && Number.isFinite(m.price) && m.price > 0)
    .map((m) => ({ id: 'meubel:' + m.id, naam: m.label, prijs: m.price, waar: 'Bouwpakhuis: ' + (m.perk || 'iets voor je flat') + '. Bezorgd als je weer thuiskomt.' }));
}
