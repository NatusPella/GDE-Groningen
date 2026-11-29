// Decor tegen een gevel (29-11, "Pand & Poen staat midden in de straat"): een gestaged decorstuk met een rug (een winkelpui, een bord tegen
// een muur) hoort tegen de dichtstbijzijnde echte gevel te staan, met de voorzijde naar de straat, en niet op een vaste afstand van het
// scèneanker (dat op de rijbaan kan liggen en door fitAnchor kan verschuiven). Puur: alleen map.buildingsNear en (optioneel) map.roadsNear.
// Een prop zonder rug (een kraam op een plein) doet niet mee; een prop met `facade: true` of een soort uit FACADE_KINDS wel.
import { pointInPolygon } from './polygon.js';

// soorten met een rug naar een muur; de waarde is hoe ver de oorsprong van de muur af staat (de achterkant van het model) en hoe diep het model naar voren reikt
export const FACADE_KINDS = {
  winkelpui: { back: 0.15, depth: 1.4, width: 2.6 },
};

const ROAD_HALF = 2.8; // halve rijbaan (m) bij een autoweg; voetpaden en fietspaden tellen niet als rijbaan
const isCarRoad = (r) => r && r.cat !== 'foot' && r.cat !== 'cycle' && r.cat !== 'path' && r.cat !== 'steps';

// Afstand van (x, y) tot de dichtstbijzijnde rijbaanlijn binnen r m (Infinity: geen).
export function roadDistance(map, x, y, r = 12) {
  if (!map || typeof map.roadsNear !== 'function') return Infinity;
  let best = Infinity;
  for (const road of map.roadsNear(x, y, r)) {
    if (!isCarRoad(road) || !road.pts) continue;
    const P = road.pts;
    for (let i = 0; i + 1 < P.length; i++) {
      const ax = P[i][0], ay = P[i][1], bx = P[i + 1][0], by = P[i + 1][1], dx = bx - ax, dy = by - ay, l2 = dx * dx + dy * dy;
      const t = l2 > 1e-9 ? Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / l2)) : 0;
      best = Math.min(best, Math.hypot(ax + dx * t - x, ay + dy * t - y));
    }
  }
  return best;
}

// De dichtstbijzijnde gevel van (x, y) binnen `radius` m: { x, y, nx, ny, angle, d, building } met (nx, ny) de normaal die van het gebouw af wijst.
//   toward: { x, y } de gevel moet naar dat punt kijken (de scène); minEdge: kortste muur die telt; clear(c, n): false laat een kandidaat vallen
export function nearestFacade(map, x, y, { radius = 14, minEdge = 2.8, margin = 0, toward = null, clear = null } = {}) {
  if (!map || typeof map.buildingsNear !== 'function') return null;
  let best = null;
  for (const b of map.buildingsNear(x, y, radius)) {
    const P = b.pts;
    if (!Array.isArray(P) || P.length < 3) continue;
    for (let i = 0; i < P.length; i++) {
      const A = P[i], B = P[(i + 1) % P.length], ex = B[0] - A[0], ey = B[1] - A[1], len = Math.hypot(ex, ey);
      if (len < minEdge) continue;
      if (len < 2 * margin) continue;
      // `margin`: het stuk blijft zo ver van de hoeken van de muur (een pui van 2,6 m breed hoort niet om een hoek)
      const t = Math.max(margin / len, Math.min(1 - margin / len, ((x - A[0]) * ex + (y - A[1]) * ey) / (len * len)));
      const cx = A[0] + ex * t, cy = A[1] + ey * t, d = Math.hypot(cx - x, cy - y);
      if (d > radius || (best && d >= best.d)) continue;
      let nx = -ey / len, ny = ex / len;
      // de kant van het gebouw af: gemeten vanaf het midden van de muur (op een hoekpunt is de binnenbuiten-toets onbetrouwbaar)
      if (pointInPolygon((A[0] + B[0]) / 2 + nx * 0.3, (A[1] + B[1]) / 2 + ny * 0.3, P)) { nx = -nx; ny = -ny; }
      // de buitenkant moet vrij zijn (geen buurpand tegen deze muur) en naar de scène kijken
      if (map.buildingsNear(cx + nx * 0.4, cy + ny * 0.4, 0.1).some((o) => o.pts && pointInPolygon(cx + nx * 0.4, cy + ny * 0.4, o.pts))) continue;
      if (toward && (toward.x - cx) * nx + (toward.y - cy) * ny <= 0) continue;
      if (clear && !clear({ x: cx, y: cy }, { x: nx, y: ny })) continue;
      best = { x: cx, y: cy, nx, ny, angle: Math.atan2(ny, nx), d, building: b };
    }
  }
  return best;
}

// Waar een gevelprop moet staan, in wereldcoördinaten, of null (geen geschikte gevel: de prop blijft waar de scène hem zette).
export function facadePlacement(map, kind, x, y, toward, opts = {}) {
  const spec = FACADE_KINDS[kind] || { back: 0.15, depth: 0.6, width: 1 };
  // de voorkant van het model (de treden) mag niet op de rijbaan staan: kies de dichtstbijzijnde gevel waar dat niet zo is
  const clear = (c, n) => roadDistance(map, c.x + n.x * (spec.depth * 0.5 + spec.back), c.y + n.y * (spec.depth * 0.5 + spec.back)) > ROAD_HALF;
  const f = nearestFacade(map, x, y, { radius: opts.radius ?? 26, margin: spec.width / 2, toward, clear: opts.noRoadCheck ? null : clear })
    || nearestFacade(map, x, y, { radius: opts.radius ?? 26, margin: spec.width / 2, toward });
  if (!f) return null;
  return { x: f.x + f.nx * spec.back, y: f.y + f.ny * spec.back, angle: f.angle, wall: f };
}

// De definitie van een scène met zijn gevelprops tegen de echte gevel (nieuwe def) of null als er niets te verzetten valt.
// at: het uiteindelijke anker ({ x, y, facing }); prop.at is [f, s, h] in het ankerframe, prop.face in graden ten opzichte van het anker.
export function facadeSnapDef(def, at, map, opts = {}) {
  if (!def || !def.props || !map || !at) return null;
  const c = Math.cos(at.facing || 0), s = Math.sin(at.facing || 0);
  let out = null;
  for (const [id, p] of Object.entries(def.props)) {
    if (!(p.facade === true || FACADE_KINDS[p.kind]) || p.facade === false || !Array.isArray(p.at)) continue;
    const wx = at.x + p.at[0] * c - p.at[1] * s, wy = at.y + p.at[0] * s + p.at[1] * c;
    const pl = facadePlacement(map, p.kind, wx, wy, { x: at.x, y: at.y }, opts);
    if (!pl) continue;
    const dx = pl.x - at.x, dy = pl.y - at.y;
    const f = dx * c + dy * s, sd = -dx * s + dy * c;
    const face = Math.round(((pl.angle - (at.facing || 0)) * 180 / Math.PI) * 10) / 10;
    (out ||= { ...def, props: { ...def.props } }).props[id] = { ...p, at: [Math.round(f * 100) / 100, Math.round(sd * 100) / 100, p.at[2] ?? 0], face };
  }
  return out;
}
