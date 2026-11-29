// Telt wat de speler in de voetbalcarrière doet (een gespeelde wedstrijd, een training), alleen voor de verhaalstappen van de
// loopbaanhoofdstukken (story.js GOALS.dienst, doel `telling: 'wedstrijd' | 'training'`). Geen opslag en geen DOM: de teller leeft per
// sessie en een stap neemt zijn eigen beginstand. Samen spelen: de teller is lokaal bij de speler die de wedstrijd of training doet;
// een gast telt zijn eigen wedstrijden (zijn eigen verhaalvoortgang, #429).
let wedstrijden = 0;
let trainingen = 0;
export const noteWedstrijd = () => { wedstrijden += 1; };
export const noteTraining = () => { trainingen += 1; };
export const getVoetbalTelling = () => ({ wedstrijd: wedstrijden, training: trainingen });
export const resetVoetbalTelling = () => { wedstrijden = 0; trainingen = 0; };
