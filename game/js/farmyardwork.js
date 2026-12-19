// Samen boeren: van wie is het erf? (#1476, B13) Puur: geen net, geen DOM, geen opslag.
// Elke speler heeft zijn eigen erf en zijn eigen akker (boerderijlive.js, per speler bewaard). Het loonwerk-rondje met de trekker van de
// bijbaan 'boerderij' zet een trekker in de wereld van wie het spel opende en werkt op zijn erf: dat start alleen hij (coopbijbaan.js,
// gastStart false). Een gast zit daarmee niet vast: hij werkt op zijn eigen akker (boerderijgast.js, Boerenwerk, op zijn eigen scherm,
// zijn materiaal, zijn oogst) en doet mee met de baan van de ander als die begint (loon per strook, de oogst blijft van de eigenaar).
// Deze module beslist alleen wat een speler bij het erf te lezen en te doen krijgt, zodat een gast nooit een dood spoor heeft.

export const YARD_PATH = { OWN_FIELD: 'own-field', FIXED_FIELD: 'fixed-field', JOIN: 'join', START: 'start' };

// role: 'host' (wie het spel opende of een spel zonder sessie) of 'guest'; hasPlot: de speler heeft een eigen perceel;
// otherRuns: de eigenaar van het erf draait de baan nu (de gast krijgt dan de vraag Meedoen, J of N).
export function yardPath({ role = 'host', hasPlot = false, otherRuns = false } = {}) {
  if (role !== 'guest') return YARD_PATH.START;
  if (otherRuns) return YARD_PATH.JOIN;
  return hasPlot ? YARD_PATH.OWN_FIELD : YARD_PATH.FIXED_FIELD;
}

// Wat de gast bij het erf leest als hij E drukt en de baan niet zelf mag starten.
export function yardText(kind) {
  if (kind === YARD_PATH.JOIN) return 'De ander werkt op zijn erf. Doe mee met J, of werk intussen op je eigen akker.';
  if (kind === YARD_PATH.OWN_FIELD) return 'Het loonwerk op dit erf start de eigenaar. Je eigen akker doe je zelf: loop erheen en druk E (Boerenwerk). Begint de ander, dan kun je meewerken.';
  if (kind === YARD_PATH.FIXED_FIELD) return 'Het loonwerk op dit erf start de eigenaar. Je hebt nog geen eigen perceel: de vaste akker bij Hoogkerk is er voor iedereen, loop erheen en druk E (Boerenwerk). Begint de ander, dan kun je meewerken.';
  return '';
}

// Wie krijgt wat als een gast meewerkt op andermans erf (de regel van boerderijwereld.js `betaalStrook`, hier in woorden voor de uitleg en
// de test): de oogst en de voortgang van het perceel blijven bij de eigenaar; de werker krijgt loon per strook als nieuw geld plus zijn
// eigen Landbouw-punten, dus meewerken kost de eigenaar niets. Is de werker zelf de eigenaar, dan werkt hij op zijn eigen erf.
export function rowPayout({ ownerSlot, workerSlot }) {
  const own = ownerSlot === workerSlot;
  return { harvestTo: ownerSlot, wageTo: own ? null : workerSlot, wageFromOwner: false, pointsTo: workerSlot };
}
