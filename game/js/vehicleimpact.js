// Botsmeldingen en het contactlogboek van voertuigen: leaf-module, zodat breakables.js geen
// cyclus met vehicle.js vormt (#108). vehicle.js exporteert alles opnieuw.
import { clamp } from './util.js';

// Cars should survive a fair amount of reckless driving: every collision
// (cars, walls, props) does this fraction of its raw damage. #934 verlaagde
// hem van 0,4 naar 0,32 samen met de nieuwe impactregels (impactbalance.js).
export const CRASH_DAMAGE_SCALE = 0.32;
// Schade aan het voertuig van de speler bovenop CRASH_DAMAGE_SCALE (kwaliteitsronde 0.70, S11): frontaal met 105 km/u tegen een gevel
// kostte op Standaard 3,8% en na vier klappen was de auto nog heel. Nu twee keer zoveel; de moeilijkheid (vehicleDamage, #1169)
// schaalt daar nog overheen. Verkeer en props houden hun eigen schaal.
export const PLAYER_CRASH_DAMAGE = 2;
// Fixed ring of recent contacts for effects/audio; readers keep their own
// cursor against `head` and skip what has been overwritten.
const CONTACT_CAP = 64;
export const vehicleContacts = {
  head: 0,
  cap: CONTACT_CAP,
  list: Array.from({ length: CONTACT_CAP }, () => ({ a: null, b: null, x: 0, y: 0, nx: 0, ny: 0, impact: 0, slide: 0 })),
};

export function recordContact(a, b, x, y, nx, ny, impact, slide) {
  const c = vehicleContacts.list[vehicleContacts.head % CONTACT_CAP];
  vehicleContacts.head++;
  c.a = a; c.b = b; c.x = x; c.y = y; c.nx = nx; c.ny = ny; c.impact = impact; c.slide = slide;
}

// An impact that only the local player feels (camera shake, rumble), without a particle in the world: the klap that the host sends
// a guest for the vehicle he sits in (coopnet.js 'klap'). net: no crash replay (cinematics.js).
export function feelImpact(world, strength, x, y, blast = false) {
  if (!world || !(strength > 0)) return;
  world.lastImpact = { strength: clamp(strength, 0, 1), time: world.time, x, y, blast, own: false, net: true };
}

// Feedback hook: an 'impact' particle for effects, and world.lastImpact for
// camera shake when the player is involved. strength is 0..1.
// Samen spelen: `v.driver === 'player'` is also true for a vehicle that a guest drives in this simulation (coopbestuur.js). With
// the vehicles a and b given, world.coopKlap (coopnet.js, multiplayerfeel.js) sends the impact to every guest who sits in one of
// them and says whether the local player feels it too. Without a session the hook is absent and nothing changes.
export function reportImpact(world, x, y, closingSpeed, playerInvolved, other = null, a = null, b = null) {
  if (!world) return;
  const strength = clamp(closingSpeed / 14, 0, 1);
  world.particles.push({ kind: 'impact', x, y, strength, until: world.time + 0.4 });
  if (playerInvolved && world.coopKlap && (a || b)) playerInvolved = world.coopKlap(strength, a, b);
  // other: the vehicle that was hit (a car against a car), so that pedestrians.js knows whether it was a police car (#391)
  if (playerInvolved) world.lastImpact = { strength, time: world.time, x, y, other };
}

