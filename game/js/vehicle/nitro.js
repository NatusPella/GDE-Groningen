// Nitro "Bruis" (#1155, pakket 2 van de racevergelijking): een balk die je vult met lef (rakelings langs verkeer, driften,
// in de zuiging van een rivaal) en leegt met Shift in een auto: drie seconden extra trek en top. Pure maths, geen DOM.
// De toestand hangt aan het voertuig (v.nitro) en wordt getikt in player.js (driveVehicle), dus ook voor het lichaam van een gast
// dat bij de host rijdt (coopbestuur.js): Shift komt via zijn eigen invoer, en de factor zit in playerTune (vehicle/tuning.js).
// Samen spelen: de balk is van het voertuig en wie erin rijdt (per speler, niets host-only); de gast ziet zijn eigen balk
// niet via de snapshot maar de boost wel (snelheid). Rakelings vult alleen voor wie lokaal rijdt (achievementtracker.js).
// Test: scripts/nitro_test.mjs.

export const NITRO = {
  max: 100,
  burn: 100 / 3, // leeg in drie seconden
  minToFire: 20, // eerst een beetje lef voor je hem aanzet
  topBonus: 1.12,
  accelBonus: 1.5,
  fill: { nearMiss: 14, slipPerS: 7, driftBank: 0.04, driftBankMax: 30, slipstreamPerS: 9 },
  minSpeed: 6, // m/s: stilstaand vult en brandt niets
  tankBonus: 0.25, // het onderdeel "Bruisfles" (werkplaats): een grotere balk
};

export const nitroCapacity = (tuning) => NITRO.max * (1 + (tuning && tuning.bruisfles ? NITRO.tankBonus : 0));
export function createNitro(capacity = NITRO.max) { return { fill: 0, cap: capacity, active: false, shown: false }; }

// kind: 'nearMiss' | 'slip' (dt) | 'driftBank' (punten) | 'slipstream' (dt)
export function nitroFill(n, kind, amount = 1) {
  if (!n) return 0;
  const f = NITRO.fill;
  const a = Math.max(0, Number(amount) || 0);
  const add = kind === 'nearMiss' ? f.nearMiss * Math.min(a || 1, 3)
    : kind === 'slip' ? f.slipPerS * a
    : kind === 'slipstream' ? f.slipstreamPerS * a
    : kind === 'driftBank' ? Math.min(f.driftBankMax, a * f.driftBank) : 0;
  const before = n.fill;
  n.fill = Math.min(n.cap, n.fill + add);
  return n.fill - before;
}

// Eén stap: press = Shift ingedrukt, speed in m/s, slip in radialen, dt in s. Geeft { active }.
export function nitroStep(n, { press = false, speed = 0, slip = 0, dt = 0 } = {}) {
  if (!n) return { active: false };
  const fast = Math.abs(speed) >= NITRO.minSpeed;
  if (n.active) {
    n.fill = Math.max(0, n.fill - NITRO.burn * dt);
    if (!press || n.fill <= 0 || !fast) n.active = false;
  } else if (press && fast && n.fill >= NITRO.minToFire) n.active = true;
  else if (fast && Math.abs(slip) > 0.2) nitroFill(n, 'slip', dt); // driften vult, ook zonder zone
  return { active: n.active };
}

export const nitroFactor = (n) => (n && n.active ? { top: NITRO.topBonus, accel: NITRO.accelBonus } : { top: 1, accel: 1 });
export const nitroFraction = (n) => (n && n.cap > 0 ? Math.max(0, Math.min(1, n.fill / n.cap)) : 0);
