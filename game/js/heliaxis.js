// De analoge heli-stick (#1616, vergelijk-vliegen 15). De heli kende alleen toetsen: de linkerstick van de controller werd W, A, S en D
// (een aan-uit-schakelaar met hysterese) en de triggers Spatie en Ctrl. Vooruit vliegen kon dus alleen met volle kracht en bijsturen was
// hakkelen. Nu geeft gamepad.js de uitslag als getal door (input.heliAxis) en leest heliflight.js hem:
//  - vooruit en draaien volgen de linkerstick, stijgen en dalen de triggers (rechts omhoog, links omlaag);
//  - een eigen dode zone (setting heliDood: klein, normaal of groot) en een gevoelscurve (setting heliCurve: lineair, zacht of scherp):
//    zacht is fijn rond het midden en krachtig aan de rand (de curve van de stuurstick, pedalfeel.js), scherp reageert eerder;
//  - zonder uitslag (toetsenbord, een gast zonder pad) valt de heli terug op de toetsen: heliAxis is dan null.
// Puur: platte getallen in, getallen uit, geen DOM. Samen spelen: lokaal bij wie de stick vasthoudt; een gast stuurt via zijn eigen knoppen
// (coopbestuur.js) en blijft op toetsen; niets over het net.
export const HELI_CURVES = Object.freeze(['lineair', 'zacht', 'scherp']);
export const HELI_DOOD = Object.freeze({ klein: 0.05, normaal: 0.12, groot: 0.2 });
export const heliCurveKeuze = (k) => (HELI_CURVES.includes(k) ? k : 'zacht');
export const heliDoodKeuze = (k) => (Object.hasOwn(HELI_DOOD, k) ? k : 'normaal');

const clamp1 = (x) => (x > 1 ? 1 : x < -1 ? -1 : Number.isFinite(x) ? x : 0);

// De dode zone van één as: onder dood niets, daarboven stijgt hij weer vanaf 0 tot 1.
export function asDood(x, dood) {
  const a = Math.abs(clamp1(x));
  if (a <= dood) return 0;
  return Math.sign(x) * Math.min(1, (a - dood) / (1 - dood));
}

// De curve op een uitslag -1..1: lineair is de stick zelf; zacht (kubisch gemengd) blijft klein rond het midden; scherp (wortel) gaat eerder.
export function heliCurve(x, curve) {
  const v = clamp1(x), a = Math.abs(v), s = Math.sign(v);
  if (curve === 'lineair') return v;
  if (curve === 'scherp') return s * Math.sqrt(a);
  return s * (0.35 * a + 0.65 * a * a * a);
}

// De uitslag van de stick naar de heli: lx, ly de linkerstick (ly negatief = vooruit), rt, lt de triggers 0..1.
// Geeft { fwd, yaw, up, actief } met alles -1..1; actief is waar zodra de stick of een trigger voorbij de dode zone is.
export function heliStick(lx, ly, rt, lt, { curve = 'zacht', dood = 'normaal' } = {}) {
  const d = HELI_DOOD[heliDoodKeuze(dood)], c = heliCurveKeuze(curve);
  const fwd = heliCurve(asDood(-ly, d), c), yaw = heliCurve(asDood(lx, d), c);
  const up = heliCurve(asDood((Number.isFinite(rt) ? rt : 0) - (Number.isFinite(lt) ? lt : 0), d), c);
  return { fwd, yaw, up, actief: fwd !== 0 || yaw !== 0 || up !== 0 };
}
