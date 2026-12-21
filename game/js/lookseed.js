// Het uiterlijk-zaad van de mens in een voertuig (de bestuurder, de rijder van een fiets, scooter of motor), perf 21-12.
// Elke mens heeft een eigen geometrie (modularpeople.js geometryFor, 20 tot 25 ms per nieuwe) en elke voertuigbouw
// bouwde er een voor een zaad dat alleen bij dat voertuig-id hoort: nooit een treffer in de cache. Nu hoort een voertuig
// bij een van weinig varianten, zodat de geometrie na de eerste keer uit de cache komt. De mens die uitstapt
// (pedestrians.js) gebruikt hetzelfde zaad, dus hij blijft dezelfde als die zat.
export const DRIVER_LOOKS = 16;
export const RIDER_LOOKS = 6;
const slot = (id, n) => Math.abs(Math.trunc(Number(id) || 0)) % n;
export const driverLookSeed = (id) => slot(id, DRIVER_LOOKS) * 5.3 + 11;
export const riderLookSeed = (id) => slot(id, RIDER_LOOKS) * 3.7 + 1;
