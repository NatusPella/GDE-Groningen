// Dieren horen een knal (#1627, bevinding 13): een schot van een speler jaagt de dieren in de buurt weg, ook als de schutter een gast is.
// Elk schot (combat.js fireGun, voor de host en voor een gast die de host simuleert) schrijft een knal in `world.knallen` (een kleine ring,
// niet in de save); dieren lezen hem met knalVlucht. Alleen dieren: zonder getoond geweld, geen schade, geen ster hier (dat doet reportGunfire).
// Samen spelen: de dieren draait wie het spel opende; de knal komt van elke speler en elk dier rent van de dichtstbijzijnde recente knal weg, dus
// een gast die schiet heeft hetzelfde effect als de host. De gast ziet de dieren via de snapshot
// en krijgt de knal zelf ook ('knal' in coopnet.js), voor het publiek dat zijn eigen spel tekent (menigtopkijken.js).
import { SPECIES } from './dierenplan.js';

export const KNAL_TTL_S = 8;     // zo lang jaagt een knal nog
export const KNAL_RING = 8;      // hoeveel knallen we onthouden
export const KNAL_STUUR_S = 0.5;
export const KNAL_FACTOR = 3;    // een schot hoor je 3x zo ver als een stappende speler (ten opzichte van flee in SPECIES)

export function noteKnal(world, x, y, now = world && world.time || 0) {
  if (!world || !Number.isFinite(x) || !Number.isFinite(y)) return 0;
  const lijst = world.knallen || (world.knallen = []);
  lijst.push({ x, y, t: now });
  if (lijst.length > KNAL_RING) lijst.splice(0, lijst.length - KNAL_RING);
  // Samen spelen: de gastheer meldt de knal aan de gasten (coopnet.js zet coopSchotKnal), zodat ook hun eigen publiek opkijkt; hooguit eens per halve seconde.
  if (typeof world.coopSchotKnal === 'function' && !(now - world.coopKnalT < KNAL_STUUR_S)) { world.coopKnalT = now; world.coopSchotKnal(x, y); }
  return lijst.length;
}

// De vluchtrichting van een dier van soort `kind` op (ax, ay) voor de dichtstbijzijnde recente knal, of null. Zelfde vorm als dierenplan.fleeFrom.
export function knalVlucht(world, kind, ax, ay, now = world && world.time || 0) {
  const sp = SPECIES[kind];
  const lijst = world && world.knallen;
  if (!sp || !lijst || !lijst.length) return null;
  const reach = sp.flee * KNAL_FACTOR;
  let best = null, bestD = Infinity;
  for (const k of lijst) {
    if (now - k.t > KNAL_TTL_S || now < k.t) continue;
    const d = Math.hypot(ax - k.x, ay - k.y);
    if (d < reach && d < bestD) { bestD = d; best = k; }
  }
  if (!best) return null;
  const ux = bestD > 1e-6 ? (ax - best.x) / bestD : 1, uy = bestD > 1e-6 ? (ay - best.y) / bestD : 0;
  return { ux, uy, speed: sp.speed * (0.8 + 0.2 * (1 - bestD / reach)), move: sp.move };
}
