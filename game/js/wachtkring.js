// De wachtkring die nu staat (#963): hooguit één, die van de huidige missiestap (wachtprops.js zet en wist hem). scene3d.js leest hem
// zodat de eigen speler in de kring zichtbaar wacht (horloge, rondkijken; models3d_people.js). Puur en zonder imports: scene3d.js en
// wachtprops.js importeren elkaar dan niet. Samen spelen: lokaal beeld; alleen wie de missie draait (de gastheer) bouwt de kring.
let actief = null;
export const waitCircleAt = () => actief;
export function setWaitCircle(c) { actief = c || null; }
export function clearWaitCircle(group) { if (actief && actief.group === group) actief = null; }
// Staat deze speler te voet in de kring? De straal is die van de stap zelf (waar de klok loopt), niet de getekende kring.
export function playerWaits(c, p) {
  return !!c && !!p && !p.inVehicle && !p.swimming && Number.isFinite(p.x) && Math.hypot(p.x - c.x, p.y - c.y) <= c.r;
}
