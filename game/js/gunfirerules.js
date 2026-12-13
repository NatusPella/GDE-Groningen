// G47 (quality round 0.70, owner's decision 11-12): guns bring stars faster. Until now a shot only counted through a witness who
// phoned it in (pedestrians.js, the 'shot' event); emptying a magazine right in front of a patrol cost nothing extra. Now a burst is
// an offence of its own in crime.js ('gunfire'): seen by the police it is a star at once, unseen the heat piles up until a witness
// close by reports it (RAMPAGE_HEAT). One report per shooter per `every` seconds, so a rapid-fire gun does not count per bullet;
// heavier guns count heavier (WEAPONS[key].heat). Shooting alone goes no higher than `maxStars`: above that it takes more (hitting
// an officer, a pedestrian down). Swinging, squirting and throwing are not covered here.
// Exceptions: the PvP arena (#454: PvP stays as it is, world.pvpArena) and a running mission (it handles its own police with
// stars and calm, missions.js; a mission that says "shoot out his tyres" gives no stars for that shot).
// Samen spelen: per player. The shooter is slot 0 (who opened the game) or a guest's slot (combat.js gastAanvalUitvoeren); that
// player's own wanted level and heat count (crime.js gastMisdaad, coopgezocht.js).
// Pure: no three.js, no DOM. Test: scripts/wapens_g47_test.mjs.

export const GUNFIRE = Object.freeze({ severity: 70, every: 1.5, maxStars: 3 });

// Does this shot count as an offence? Only a real gun, not in the arena and not in a mission.
export function gunfireCounts(world, weapon, { inMission = false } = {}) {
  if (!weapon || weapon.kind !== 'gun') return false;
  if (world && world.pvpArena) return false;
  return !inMission;
}

// Is a report of this shooter (slot 0 = this player) due? last: { [slot]: time }; sets the time when it counts.
// A clock that jumps back (a loaded state) counts again at once.
export function gunfireDue(last, slot, now, every = GUNFIRE.every) {
  if (!last || !Number.isFinite(now)) return false;
  const prev = last[slot];
  if (Number.isFinite(prev) && now >= prev && now - prev < every) return false;
  last[slot] = now;
  return true;
}

// How heavy a burst counts: the base times the gun's loudness.
export const gunfireSeverity = (weapon) => GUNFIRE.severity * (weapon && Number.isFinite(weapon.heat) ? weapon.heat : 1);
