// Samen bij loopbanen (#1380): de wedstrijd- en oogstkant van het gezelschap (loopbaansamen.js, loopbaansamennet.js). Een wedstrijddag van een club of een oogst van een erf
// is een ronde: wie meedoet staat in de ploeg, zijn inzet (minuten, hectares) bepaalt zijn deel van de teambonus, en de bonus wordt één keer per gebeurtenis geboekt (#448).
// Dit is de koppeling tussen "de ronde is klaar" en de crew-API (crewBeginRonde, crewInzet, crewBoek), zodat de wedstrijd- en oogstcode een regel nodig heeft. Daarnaast de uitslag
// van een oogstwedstrijd tegen elkaar: wie het meeste binnenhaalt wint prijsgeld dat NIEUW geld is (niemand legt in, niemand verliest iets). Pure logica, geen DOM, geen THREE
// (scripts/careercrewround_test.mjs). Samen spelen: de eigenaar van de club of het erf is een speler, niet per se wie het spel opende; elke speler boekt zijn eigen kant.
import { crewBeginRonde, crewInzet, crewBoek, crewEindeRonde } from './loopbaansamennet.js';
import { isOpgeheven } from './loopbaansamen.js';
import { maakBoekhouding } from './coopbeloning.js';
import { noteMoney } from './finance.js';

export const OOGSTWEDSTRIJD_PRIJZEN = [0, 60, 35, 20, 10];   // euro per plek (index = plek): nieuw geld in de eigen portemonnee van wie meedeed, zoals PRIJZEN bij de kartrace
export const OOGSTWEDSTRIJD_MIN_KG = 1;                      // wie niets binnenhaalde deed niet mee
const heel = (x, max = 1e9) => (Number.isFinite(Number(x)) ? Math.max(0, Math.min(max, Math.round(Number(x)))) : 0);

// De ronde van een gebeurtenis: begin (tenzij er al een loopt), inzet per plek, boek de teambonus, einde. soort: 'club' of 'erf' (een gezelschap van een andere soort doet niets).
// inzet: { [plek]: aantal }; zonder inzet delen de leden van de ronde gelijk. Geeft de boeking van crewBoek of null (geen gezelschap, een andere soort, niet de eigenaar, al geboekt).
export function crewRondeBoek(w, soort, id, basis, inzet = null) {
  const c = w && w.crew;
  if (!c || isOpgeheven(c) || c.soort !== soort || typeof id !== 'string' || !id) return null;
  const bedrag = heel(basis, 5000);
  if (bedrag <= 0) return null;
  const eigenRonde = !c.ronde;
  if (eigenRonde && !crewBeginRonde(w, id.slice(0, 32))) return null;
  for (const [slot, n] of Object.entries(inzet || {})) crewInzet(w, Number(slot), n);
  const b = crewBoek(w, id, bedrag);
  if (eigenRonde) crewEindeRonde(w);
  return b;
}

// Een wedstrijddag van de club is klaar. minuten: { [plek]: gespeelde minuten } van de leden die speelden; opbrengst: wat de club binnenhaalde (kaartjes, prijzengeld).
export const clubWedstrijdKlaar = (w, id, opbrengst, minuten = null) => crewRondeBoek(w, 'club', `wed:${id}`, opbrengst, minuten);

// Een oogst van het erf is geleverd. hectares: { [plek]: bewerkte hectares }; bedrag: wat de levering opbracht. Een eigen teller als er geen id is (een levering heeft er zelf geen).
export function erfOogstKlaar(w, bedrag, hectares = null, id = null) {
  const c = w && w.crew;
  if (!c || c.soort !== 'erf') return null;
  const naam = id || `oogst:${(c.oogstTeller = (c.oogstTeller || 0) + 1)}`;
  return crewRondeBoek(w, 'erf', naam, bedrag, hectares);
}
// Wie het erf bewerkte, als inzet: elke deelnemer krijgt dezelfde inzet, de eigenaar telt altijd mee (hij leverde af). Zonder deelnemers alleen de eigenaar.
export function oogstInzet(w, deelnemers = [], hectare = 1) {
  const c = w && w.crew, uit = {};
  if (!c) return uit;
  uit[c.eigenaar] = hectare;
  for (const s of Array.isArray(deelnemers) ? deelnemers : []) if (Number.isInteger(s) && s !== c.eigenaar) uit[s] = hectare;
  return uit;
}

// ---- de oogstwedstrijd tegen elkaar: wie haalt het meeste binnen. deelnemers: [{ slot, naam, kg }]. Gelijk aantal kilo's is dezelfde plek (de lagere plek van het blok),
// de volgende plek schuift op zoals bij een sportuitslag. Geeft { uitslag: [{ slot, naam, kg, plek, prijs }], beloning } met beloning in de vorm van samenbeloning.js
// (titel en uitslag met naam en plek), of null bij minder dan twee deelnemers (tegen niemand is geen wedstrijd).
export function oogstWedstrijdUitslag(deelnemers, { titel = 'Oogstwedstrijd' } = {}) {
  const rijen = (Array.isArray(deelnemers) ? deelnemers : [])
    .filter((d) => d && Number.isInteger(d.slot) && Number(d.kg) >= OOGSTWEDSTRIJD_MIN_KG)
    .map((d) => ({ slot: d.slot, naam: String(d.naam || `Speler ${d.slot}`).slice(0, 24), kg: Math.round(Number(d.kg)) }))
    .sort((a, b) => b.kg - a.kg || a.slot - b.slot);
  if (rijen.length < 2) return null;
  rijen.forEach((r, i) => { r.plek = i > 0 && rijen[i - 1].kg === r.kg ? rijen[i - 1].plek : i + 1; r.prijs = OOGSTWEDSTRIJD_PRIJZEN[r.plek] || 0; });
  return { uitslag: rijen, beloning: { titel: String(titel).slice(0, 40), uitslag: rijen.map((r) => ({ naam: r.naam, plek: r.plek, slot: r.slot })) } };
}

// Elke speler boekt zijn eigen prijsgeld, één keer per wedstrijd (#448): de eigen kant van de uitslag, in de eigen portemonnee (en world.coopVerdiend voor de save van een gast).
// id: de wedstrijd (voor elke speler gelijk). Geeft het bedrag dat nu echt geboekt is (0: geen prijs, niet meegedaan of al geboekt).
export function boekOogstPrijs(w, resultaat, mijnSlot, id) { return boekPrijs(w, resultaat, mijnSlot, id, 'oogstwed', 'de oogstwedstrijd'); }

// Eén boeking voor beide wedstrijden: de claim-sleutel draagt de soort, zodat een oogstwedstrijd en een competitieronde met hetzelfde id elkaar niet blokkeren.
function boekPrijs(w, resultaat, mijnSlot, id, sleutel, naam) {
  const rij = resultaat && Array.isArray(resultaat.uitslag) ? resultaat.uitslag.find((r) => r.slot === mijnSlot) : null;
  if (!w || !rij || !(rij.prijs > 0) || typeof id !== 'string' || !id) return 0;
  const boek = w.coopBoek || (w.coopBoek = maakBoekhouding());
  if (!boek.claim(`${sleutel}:${id}`.slice(0, 48))) return 0;
  noteMoney('Wedstrijden');
  w.money = (w.money || 0) + rij.prijs;
  if (w.coopNet && w.coopNet.role === 'client') w.coopVerdiend = (w.coopVerdiend || 0) + rij.prijs;
  if (typeof w.addMessage === 'function') w.addMessage(`Plek ${rij.plek} in ${naam}: €${rij.prijs}.`, 4);
  return rij.prijs;
}

// ---- de competitieronde tegen elkaar (#1380): de clubs van spelers spelen een ronde, de stand telt punten (daarna doelsaldo). clubs: [{ slot, naam, punten, saldo }]; gelijk op
// punten en saldo is dezelfde plek. Het prijsgeld per plek is nieuw geld voor de eigenaar van de club, niemand legt in; wie nul punten haalde en geen saldo had deed niet mee
// (een club die niet speelde). Geeft dezelfde vorm als oogstWedstrijdUitslag, of null bij minder dan twee clubs. Samen spelen: elke speler boekt zijn eigen prijs (boekCompetitiePrijs).
export const COMPETITIE_PRIJZEN = [0, 50, 30, 15, 10];
export function competitieUitslag(clubs, { titel = 'Competitieronde' } = {}) {
  const rijen = (Array.isArray(clubs) ? clubs : [])
    .filter((c) => c && Number.isInteger(c.slot) && (Number(c.punten) > 0 || Number(c.saldo) !== 0) && Number.isFinite(Number(c.punten)))
    .map((c) => ({ slot: c.slot, naam: String(c.naam || `Club ${c.slot}`).slice(0, 24), punten: heel(c.punten, 999), saldo: Math.max(-999, Math.min(999, Math.round(Number(c.saldo) || 0))) }))
    .sort((a, b) => b.punten - a.punten || b.saldo - a.saldo || a.slot - b.slot);
  if (rijen.length < 2) return null;
  rijen.forEach((r, i) => { const v = rijen[i - 1]; r.plek = i > 0 && v.punten === r.punten && v.saldo === r.saldo ? v.plek : i + 1; r.prijs = COMPETITIE_PRIJZEN[r.plek] || 0; });
  return { uitslag: rijen, beloning: { titel: String(titel).slice(0, 40), uitslag: rijen.map((r) => ({ naam: r.naam, plek: r.plek, slot: r.slot })) } };
}
export function boekCompetitiePrijs(w, resultaat, mijnSlot, id) { return boekPrijs(w, resultaat, mijnSlot, id, 'compwed', 'de competitieronde'); }
