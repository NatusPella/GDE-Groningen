// Samen boeren: van wie is het erf? (#1476, B13) Puur: geen net, geen DOM, geen opslag.
// Elke speler heeft zijn eigen erf en zijn eigen akker (boerderijlive.js, per speler bewaard). Het loonwerk-rondje met de trekker van de
// bijbaan 'boerderij' zet een trekker in de wereld van wie het spel opende en werkt op zijn erf: dat start sinds B13 (besluit eigenaar 21-12) elke speler (coopbijbaan.js). Een gast zit daarmee niet vast: hij werkt op zijn eigen akker (boerderijgast.js, Boerenwerk, op zijn eigen scherm,
// zijn materiaal, zijn oogst) en doet mee met de baan van de ander als die begint (loon per strook, de oogst blijft van de eigenaar).
// Deze module beslist alleen wat een speler bij het erf te lezen en te doen krijgt, zodat een gast nooit een dood spoor heeft.

export const YARD_PATH = { OWN_FIELD: 'own-field', FIXED_FIELD: 'fixed-field', JOIN: 'join', START: 'start', SHARED_FIELD: 'shared-field' };

// role: 'host' (wie het spel opende of een spel zonder sessie) of 'guest'; hasPlot: de speler heeft een eigen perceel;
// otherRuns: de eigenaar van het erf draait de baan nu (de gast krijgt dan de vraag Meedoen, J of N).
// hasSharedField: er is een veld van een maatschap of van een ander waar jij aan kunt werken (veldwerk.js): dan start je het werk zelf, elke speler even goed.
export function yardPath({ role = 'host', hasPlot = false, otherRuns = false, hasSharedField = false } = {}) {
  if (role !== 'guest') return YARD_PATH.START;
  if (otherRuns) return YARD_PATH.JOIN;
  if (hasSharedField) return YARD_PATH.SHARED_FIELD;
  return hasPlot ? YARD_PATH.OWN_FIELD : YARD_PATH.FIXED_FIELD;
}

// Wat de gast bij het erf leest als hij E drukt en de baan niet zelf mag starten.
export function yardText(kind) {
  if (kind === YARD_PATH.SHARED_FIELD) return 'Er ligt een gedeeld veld klaar. Loop erheen en druk {E} (Samen werken): je kiest zelf je werk, je loon en je aandeel zijn van jou.';
  if (kind === YARD_PATH.JOIN) return 'Er wordt gewerkt op het erf van de ander. Doe mee via de uitnodiging, of werk intussen op je eigen akker.';
  if (kind === YARD_PATH.OWN_FIELD) return 'Het loonwerk op dit erf kun je zelf starten, of je werkt op je eigen akker: loop erheen en druk {E} (Boerenwerk). Begint de ander, dan kun je meewerken.';
  if (kind === YARD_PATH.FIXED_FIELD) return 'Het loonwerk op dit erf kun je zelf starten. Je hebt nog geen eigen perceel: de vaste akker bij Hoogkerk is er voor iedereen, loop erheen en druk {E} (Boerenwerk). Begint de ander, dan kun je meewerken.';
  return '';
}

// Wie krijgt wat als een gast meewerkt op andermans erf (de regel van boerderijwereld.js `betaalStrook`, hier in woorden voor de uitleg en
// de test): de oogst en de voortgang van het perceel blijven bij de eigenaar; de werker krijgt loon per strook als nieuw geld plus zijn
// eigen Landbouw-punten, dus meewerken kost de eigenaar niets. Is de werker zelf de eigenaar, dan werkt hij op zijn eigen erf.
// memberSlots: de maten van een maatschap die het veld heeft: zij werken voor hun aandeel (workTo, het werk dat de verdeling naar werk telt) en niet voor loon;
// wie er niet bij hoort krijgt loon per vak (veldwerk.stapUitbetaling: de bijdrage per vak en de groepsbonus).
export function rowPayout({ ownerSlot, workerSlot, memberSlots = [] }) {
  const own = ownerSlot === workerSlot || memberSlots.includes(workerSlot);
  return { harvestTo: ownerSlot, wageTo: own ? null : workerSlot, wageFromOwner: false, pointsTo: workerSlot, ...(memberSlots.length ? { workTo: own ? workerSlot : null } : {}) };
}
