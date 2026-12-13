// De gaststand van een activiteit opruimen zodra de sessie voor de gast eindigt (golf 4, g4; audit samenspelen B1): valt de host weg, wordt hij
// weggestemd of stopt het spel, dan blijft een gast niet hangen in een vliegles, een vluchtdienst, een kadedienst of een Hogelandrit. De
// gaststand van die activiteiten leeft in modulevariabelen die alleen een bericht van de host leegmaakt; zonder host komt dat bericht nooit.
// Elke module meldt hier een opruimfunctie aan; coopnet.js stopCoopNet roept ze allemaal aan voor een gast. Pure code zonder THREE of DOM.
// Samen spelen: lokaal per speler; er gaat niets over het net en er gaat niets verloren (de beloning staat per gebeurtenis in de eigen save).
// Tests: scripts/coop/gastreset_test.mjs.

const haken = new Map();
export function registreerGastReset(naam, fn) { if (typeof fn === 'function') haken.set(String(naam), fn); }
export const gastResetNamen = () => [...haken.keys()];
// Roept elke opruimfunctie aan; een kapotte haak houdt de rest niet tegen. Geeft de namen terug die een fout gaven.
export function gastResetAlles(world, melding = null) {
  const kapot = [];
  for (const [naam, fn] of haken) {
    try { fn(world); } catch (e) { kapot.push(naam); if (typeof melding === 'function') melding(naam, e); }
  }
  return kapot;
}
