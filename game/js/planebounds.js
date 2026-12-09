// Het vliegtuig en de wereld eromheen (kwaliteitsronde 0.70, S11, #1478): puur, zonder THREE en zonder DOM (scripts/plane_bounds_test.mjs).
// In vrije vlucht botste de Kist nergens tegen: alleen de vliegschool gaf de daken mee, dus je vloog dwars door de Martinitoren. En er
// was geen kaartrand, terwijl de heli er wel een heeft (heliflight.js). planeflight.js gebruikt beide.
import { buildingTop } from './airprofile.js';
import { pointInPolygon } from './polygon.js';

export const PLANE_EDGE_SOFT = 700; // m van de rand: vanaf hier draait de Kist zelf terug naar binnen
export const PLANE_EDGE_HARD = 90;  // m: verder komt hij niet (zoals de heli)

// De hoogte waar het vliegtuig tegenaan komt: de grond of het dak van het gebouw eronder (met de echte top van een landmark: de
// Martinitoren is 97 m). Alleen in de lucht gebruiken: op de baan blijft de grond de grond.
export function planeSurfaceFn(map, ground) {
  return (x, y) => {
    let top = ground(x, y);
    const near = map && typeof map.buildingsNear === 'function' ? map.buildingsNear(x, y, 1) : [];
    for (const b of near) {
      if (!b || !b.pts || !b.bounds) continue;
      const [x0, y0, x1, y1] = b.bounds;
      if (x < x0 || x > x1 || y < y0 || y > y1 || !pointInPolygon(x, y, b.pts)) continue;
      top = Math.max(top, buildingTop(b));
    }
    return top;
  };
}

// Vlak bij de rand: draai de koers naar het midden van de kaart, harder naarmate je dichter bij de rand komt, en houd de plek binnen
// de harde grens. Geeft { heading, x, y, rand } (rand: binnen de zachte zone, voor de melding).
export function planeEdgeStep(p, bounds, dt) {
  const [x0, y0, x1, y1] = bounds;
  const x = Math.min(Math.max(p.x, x0 + PLANE_EDGE_HARD), x1 - PLANE_EDGE_HARD);
  const y = Math.min(Math.max(p.y, y0 + PLANE_EDGE_HARD), y1 - PLANE_EDGE_HARD);
  const d = Math.min(x - x0, x1 - x, y - y0, y1 - y);
  if (d >= PLANE_EDGE_SOFT) return { heading: p.heading, x, y, rand: false };
  const want = Math.atan2((y0 + y1) / 2 - y, (x0 + x1) / 2 - x);
  const diff = Math.atan2(Math.sin(want - p.heading), Math.cos(want - p.heading));
  const k = Math.min(1, Math.max(0, 1 - (d - PLANE_EDGE_HARD) / (PLANE_EDGE_SOFT - PLANE_EDGE_HARD)));
  const rate = 0.3 + 1.4 * k; // rad/s
  const step = Math.sign(diff) * Math.min(Math.abs(diff), rate * dt);
  return { heading: p.heading + step, x, y, rand: true };
}
