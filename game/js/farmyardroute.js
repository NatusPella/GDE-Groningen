// Samen boeren: van wie is het erf? (#1476, B13) Puur: geen net, geen DOM, geen opslag.
// Elke speler heeft zijn eigen erf en zijn eigen akker (boerderijlive.js, per speler bewaard). Het loonwerk-rondje met de trekker van de
// bijbaan 'boerderij' zet een trekker in de wereld van wie het spel opende en werkt op zijn erf: dat start alleen hij (coopbijbaan.js,
// gastStart false). Een gast zit daarmee niet vast: hij werkt op zijn eigen akker (boerderijgast.js, Boerenwerk, op zijn eigen scherm,
// zijn materiaal, zijn oogst) en doet mee met de baan van de ander als die begint (loon per strook, de oogst blijft van de eigenaar).
// Deze module beslist alleen wat een speler bij het erf te lezen en te doen krijgt, zodat een gast nooit een dood spoor heeft.

export const ERF_ROUTE = { EIGEN_AKKER: 'eigen-akker', VASTE_AKKER: 'vaste-akker', MEEDOEN: 'meedoen', START: 'start' };

// rol: 'host' (wie het spel opende of een spel zonder sessie) of 'gast'; heeftPerceel: de speler heeft een eigen perceel;
// anderDraait: de eigenaar van het erf draait de baan nu (de gast krijgt dan de vraag Meedoen, J of N).
export function erfRoute({ rol = 'host', heeftPerceel = false, anderDraait = false } = {}) {
  if (rol !== 'gast') return ERF_ROUTE.START;
  if (anderDraait) return ERF_ROUTE.MEEDOEN;
  return heeftPerceel ? ERF_ROUTE.EIGEN_AKKER : ERF_ROUTE.VASTE_AKKER;
}

// Wat de gast bij het erf leest als hij E drukt en de baan niet zelf mag starten.
export function erfTekst(route) {
  if (route === ERF_ROUTE.MEEDOEN) return 'De ander werkt op zijn erf. Doe mee met J, of werk intussen op je eigen akker.';
  if (route === ERF_ROUTE.EIGEN_AKKER) return 'Het loonwerk op dit erf start de eigenaar. Je eigen akker doe je zelf: loop erheen en druk E (Boerenwerk). Begint de ander, dan kun je meewerken.';
  if (route === ERF_ROUTE.VASTE_AKKER) return 'Het loonwerk op dit erf start de eigenaar. Je hebt nog geen eigen perceel: de vaste akker bij Hoogkerk is er voor iedereen, loop erheen en druk E (Boerenwerk). Begint de ander, dan kun je meewerken.';
  return '';
}

// Wie krijgt wat als een gast meewerkt op andermans erf (de regel van boerderijwereld.js `betaalStrook`, hier in woorden voor de uitleg en
// de test): de oogst en de voortgang van het perceel blijven bij de eigenaar; de werker krijgt loon per strook als nieuw geld plus zijn
// eigen Landbouw-punten, dus meewerken kost de eigenaar niets. Is de werker zelf de eigenaar, dan werkt hij op zijn eigen erf.
export function strookBeloning({ eigenaarSlot, werkerSlot }) {
  const eigen = eigenaarSlot === werkerSlot;
  return { oogstNaar: eigenaarSlot, loonNaar: eigen ? null : werkerSlot, loonUitEigenaar: false, puntenNaar: werkerSlot };
}
