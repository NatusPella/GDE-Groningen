// Het gezamenlijke aftellen van een wedstrijd houdt alleen de wagens van de deelnemers stil (audit-samenspelen K4).
// world.startLockUntil blijft de tijdwaarde; world.startLockVehicles is de lijst die het raakt. Zonder lijst
// (oude aanroepers) geldt de lock voor elk voertuig, zoals voorheen.

export function holdStartLock(world, vehicles, until) {
  world.startLockUntil = until;
  world.startLockVehicles = until > 0 ? vehicles.filter(Boolean) : null;
}

export function startLocked(world, v) {
  if (!world || !(world.startLockUntil > world.time)) return false;
  const lijst = world.startLockVehicles;
  return Array.isArray(lijst) ? lijst.includes(v) : true;
}
