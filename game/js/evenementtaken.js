// Gezamenlijke evenementen (#1379, bijbel 28-11 deel 2 §6): Oogstfeest, Waddenbeker, Dag van de Vaart, Zomerkermis en de Bietencampagne geven elke loopbaan die erbij hoort een paar speluren
// een eigen taak. Nooit verplicht: elke loopbaan blijft los speelbaar en de verwevenheid is een bonus (hier: een hoger loon voor het werk dat die dag bij het feest hoort), geen slot.
// Puur: geen DOM, geen wereld, geen opslag, geen klok (scripts/evenementtaken_test.mjs). De dag is de kalenderdag van het spel (calendar.js); altijd zomer.
//
// Samen spelen: de evenementen zijn gezamenlijk (de kalender is voor iedereen dezelfde dag, ook voor een gast), de beloning is per speler: het loon gaat via de eigen loopbaan van elke speler
// (loopbaanlive.loopbaanLoon), nooit via de host. Leveringen tussen loopbanen boeken elke kant in zijn eigen opslag (farmdelivery.js, snackhandel.js, loopbaanhandel.js).
import { day as calDay } from './calendar.js';

export const BONUS = 0.15;             // het loon voor een taak van het evenement is 15 procent hoger
export const BIET_PERIODE = 7;         // de Bietencampagne valt om de zeven speldagen (boerderijcontracten.CAMPAGNE.periode)

// vakken: de loopbanen (loopbaan.js VAK_IDS) die die dag een taak hebben, met wat die taak is.
export const EVENTEN = Object.freeze([
  { id: 'oogstfeest', naam: 'Oogstfeest', plek: 'Hogeland en Veenkoloniën', van: calDay(9, 28), tot: calDay(9, 30), taken: {
    landbouw: 'Lever een vracht van je eigen land af voor het feest.', bus: 'Breng feestgangers naar het Oogstfeest.', taxi: 'Breng feestgangers naar het Oogstfeest.', horeca: 'Verkoop porties bij het feest.' } },
  { id: 'waddenbeker', naam: 'Waddenbeker', plek: 'Waddenkust en de stad', van: calDay(9, 12), tot: calDay(9, 13), taken: {
    water: 'Vaar supporters over het water naar de wedstrijd.', bus: 'Breng supporters naar de wedstrijd.', trein: 'Breng supporters naar de wedstrijd.', taxi: 'Breng supporters naar de wedstrijd.' } },
  { id: 'vaart', naam: 'Dag van de Vaart', plek: 'Stad en Waddenkust', van: calDay(8, 23), tot: calDay(8, 23), taken: {
    water: 'Vaar mee in de optocht van schepen.', horeca: 'Sta met je wagen aan de kade.' } },
  { id: 'zomerkermis', naam: 'Zomerkermis', plek: 'Stad', van: calDay(8, 21), tot: calDay(8, 30), taken: {
    horeca: 'Sta met je wagen op de kermis.', kermis: 'Draai een rit op de kermis.', bus: 'Breng bezoekers naar de kermis.', taxi: 'Breng bezoekers naar de kermis.', trein: 'Breng bezoekers naar de kermis.' } },
  { id: 'bietencampagne', naam: 'Bietencampagne', plek: 'Veenkoloniën', periode: BIET_PERIODE, taken: {
    landbouw: 'Lever bieten af voor de campagne.', water: 'Vaar een lading bieten naar de fabriek.', vracht: 'Rij bieten naar de fabriek.' } },
]);

const nul = (x) => Math.max(0, Math.floor(Number.isFinite(x) ? x : 0));
export const isActief = (e, dag) => {
  const d = nul(dag);
  if (e.periode) return d > 0 && d % e.periode === 0;
  return d >= e.van && d <= e.tot;
};
// De evenementen die op deze kalenderdag lopen.
export const evenementenOp = (dag) => EVENTEN.filter((e) => isActief(e, dag));
// De taken die deze loopbaan vandaag heeft: [{ evenement, naam, plek, tekst, bonus }]. Leeg als er niets bij het vak hoort; nooit verplicht.
export function takenVoor(vak, dag) {
  return evenementenOp(dag).filter((e) => e.taken[vak]).map((e) => ({ evenement: e.id, naam: e.naam, plek: e.plek, tekst: e.taken[vak], bonus: BONUS }));
}
// De factor op het loon van dit vak vandaag: 1 zonder evenement, anders 1 + BONUS (niet meer als er twee evenementen samenvallen: een bonus, geen opstapeling).
export const loonFactor = (vak, dag) => (takenVoor(vak, dag).length ? 1 + BONUS : 1);
// Voor het scherm: alles wat vandaag speelt met de loopbanen die meedoen.
export const overzicht = (dag) => evenementenOp(dag).map((e) => ({ id: e.id, naam: e.naam, plek: e.plek, vakken: Object.keys(e.taken), taken: e.taken }));
