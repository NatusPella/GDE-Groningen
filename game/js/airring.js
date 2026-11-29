// De ringen langs de luchtroute (waymarkers3d.js) staan VAST in de wereld (eigenaar 29-11: "rare ringen die ook van je weggaan").
// Voorheen werden ze elk beeld opnieuw uitgezet vanaf je eigen positie (de eerste altijd 60 m voor je neus): vlieg je erheen, dan schuift de
// ring even hard weg als jij nadert en haal je hem nooit in. Nu hangt ze aan de BESTEMMING: ring k staat op k * stap meter van het doel langs de route.
// Puur (geen THREE): scripts/airring_test.mjs bewijst in schermruimte dat elke ring tijdens de nadering vast staat, steeds groter wordt en niet terugspringt.
// Samen spelen: de ringen zijn een lokaal hulpmiddel per speler.
export const RING_EVERY_M = 120;
// Een ring die je al (bijna) raakt verdwijnt: hij schuift niet naar voren maar is gehaald.
export const RING_MIN_LEAD_M = 25;

// ahead: [[x, y], ...] vanaf je positie langs de rest van de route; remaining: de resterende lengte tot het doel (m).
export function anchoredSamples(ahead, remaining, step = RING_EVERY_M, n = 5, minLead = RING_MIN_LEAD_M) {
  const out = [];
  if (!ahead || ahead.length < 2 || !(remaining > 0)) return out;
  let first = remaining % step;
  if (first < minLead) first += step;
  let target = first;
  const last = remaining - step; // de ring op het doel zelf is er niet: daar staat het doelmarker
  let walked = 0;
  for (let i = 1; i < ahead.length && out.length < n; i++) {
    const a = ahead[i - 1], b = ahead[i];
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]);
    while (target - walked <= L && target <= last + 1e-6 && out.length < n) {
      const t = (target - walked) / (L || 1);
      out.push({ x: a[0] + (b[0] - a[0]) * t, y: a[1] + (b[1] - a[1]) * t, dx: (b[0] - a[0]) / (L || 1), dy: (b[1] - a[1]) / (L || 1) });
      target += step;
    }
    walked += L;
  }
  return out;
}

// De oude bemonstering (vanaf je eigen positie), alleen nog voor de test die laat zien dat zij de ring meenam.
export function legacySamples(ahead, step = RING_EVERY_M, n = 5) {
  const out = [];
  let carry = step * 0.5;
  for (let i = 1; i < ahead.length && out.length < n; i++) {
    const a = ahead[i - 1], b = ahead[i];
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]);
    let d = carry;
    while (d <= L && out.length < n) {
      const t = d / (L || 1);
      out.push({ x: a[0] + (b[0] - a[0]) * t, y: a[1] + (b[1] - a[1]) * t });
      d += step;
    }
    carry = d - L;
  }
  return out;
}

// Een punt in schermruimte: camera op (cx, cy, cz) kijkend langs `heading` (rad, wereldas x oost, y zuid; hoek kloksgewijs), verticale
// beeldhoek fov (rad), aspect. Geeft { depth, sx, sy, scale } (scale = beeldgrootte van een ring met straal r, relatief aan het beeld) of null als hij achter de camera ligt.
export function project(cam, p, r = 7) {
  const dx = p.x - cam.x, dy = p.y - cam.y, dz = (p.z ?? 0) - cam.z;
  const c = Math.cos(cam.heading), s = Math.sin(cam.heading);
  const depth = dx * c + dy * s; // voor je uit
  const side = -dx * s + dy * c; // rechts is plus (y zuid, kloksgewijs)
  if (!(depth > 0.1)) return null;
  const f = 1 / Math.tan(cam.fov / 2);
  return { depth, sx: (side / depth) * f / (cam.aspect || 1.6), sy: (dz / depth) * f, scale: (r / depth) * f };
}
