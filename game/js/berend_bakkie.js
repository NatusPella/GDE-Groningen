// Berends bakkie: één voertuigdefinitie voor de scène (cutscenemodels.js, prop 'bakkie') en de missie (M01, missions_nieuw.js),
// zodat de speler in de scène hetzelfde voertuig ziet als waar hij daarna in stapt (#1437). Pure data, de maten van de bestelbus
// uit trafficfleet.js; de kleur staat vast (een verkeersbestelbus krijgt een willekeurige kleur).
// Samen spelen: het is alleen een model; elke speler ziet het in zijn eigen scène en het missievoertuig is van de wereld.
export const BEREND_BAKKIE = Object.freeze({ name: 'van', len: 5.0, wid: 2.0, maxSpeed: 26, accel: 6.5, brake: 19, turnRate: 2.0, color: '#5a6b3a' });
