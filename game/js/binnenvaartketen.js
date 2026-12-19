// De vrachtketen op het water (#1376, #1379): een lading die een medespeler je liet brengen (freightchain.js, kind 'water') vaar je zelf met het binnenvaartschip; pas als de
// overtocht gevaren is gaat de lading naar de ontvanger en betaalt die het vrachtloon. Dit bestand maakt van zo'n lading een gewoon vaarcontract van vaarvracht.js, zodat de
// bijbaan (sidejob_binnenvaart.js) hem varen kan zonder iets nieuws te kennen: dezelfde laad- en lostijd, brandstof en kadegeld, dezelfde uitslag.
// Het loon van de overtocht zelf is het gewone contractloon; het vrachtloon van de keten (fee) komt er bij de aflevering bij, via de keten. Puur, geen DOM, geen THREE
// (scripts/binnenvaartketen_test.mjs). Samen spelen: per speler (#429); de ontvanger is een medespeler, de host geeft alleen berichten door.
import { overtochten } from './binnenvaartrules.js';
import { GOEDEREN, leesContract, leveringId } from './vaarvracht.js';

const terugval = 'kisten';   // een lading zonder eigen tarief (pakketten) vaart tegen het tarief van kisten
// Een vaarcontract voor deze keten vanaf de kade `van` (de eerste overtocht vanaf die kade; zonder overtocht null). hoeveelheid: kg of stuks van de lading.
export function ketenContract(chain, van) {
  if (!chain || !chain.vaart || typeof chain.id !== 'string') return null;
  const rit = overtochten().filter((o) => o.van === van).sort((a, b) => a.lengte - b.lengte)[0];
  if (!rit) return null;
  const g = GOEDEREN[chain.good] || GOEDEREN[terugval];
  const good = GOEDEREN[chain.good] ? chain.good : terugval;
  const raw = {
    id: `${leveringId(0, rit.van, rit.naar, good)}:${chain.id}`.slice(0, 60), van: rit.van, naar: rit.naar, good,
    hoeveelheid: Math.max(1, Math.round(Number(chain.amount) || 1)), afstandKm: rit.lengte / 1000,
    tariefPerKm: g.tariefPerKm, toeslag: g.toeslag, laadSeconden: g.laad, losSeconden: g.los,
  };
  const c = leesContract(raw);
  return c ? { ...c, ketenId: chain.id } : null;
}
// Het eerste contract uit de ladingen die nog gevaren moeten worden (de keten die het langst wacht staat voorop), of null.
export function eersteKetenContract(ketens, van) {
  for (const k of Array.isArray(ketens) ? ketens : []) { const c = ketenContract(k, van); if (c) return c; }
  return null;
}
