// Eén definitie van "er gaat een nacht voorbij" (#1647): kalender (calendarday.js), voetbalagenda, kasboek (finance.js) en meubels (furniture.js)
// telden een nieuwe dag elk op een eigen drempel (4 uur terug, 12 uur terug), waardoor ze het bij een dutje oneens waren. Nu is er één drempel.
// Slapen meldt zich daarnaast zelf (calendarday.noteSleep, ledgerNacht, furnitureNight) en zet de meting op het ontwaakuur, zodat een nacht nooit twee keer telt.
// Puur: geen DOM, geen klok, geen opslag.

// De klok moet meer dan dit aantal uren terugspringen om als middernacht, slapen of een late trein te tellen.
export const NACHT_SPRONG = 4;

// prev en nu zijn het klokuur (0..24); null of een ongeldig getal als er nog geen vorige meting is.
export const nachtVoorbij = (prev, nu) => Number.isFinite(prev) && Number.isFinite(nu) && prev - nu > NACHT_SPRONG;
