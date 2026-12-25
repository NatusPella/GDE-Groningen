// Stegen, woonerven en voetgangersstraten vullen de ruimte tussen de gevels (#1460, docs/WEGEN-REALISME.md).
//
// Een steeg zonder trottoir (service=alley, een woonerf, een voetgangersstraat, of sidewalk=no) is in het echt bestraat van gevel
// tot gevel. OSM geeft er zelden een breedte bij en de hartlijn ligt vaak niet in het midden: de wereld tekende de klasbreedte
// (4 m voor een dienstweg) naast een strook tegels of gras tot de gevel (de Weeshuisgang: 6,3 m tussen de gevels, 4 m getekend,
// 2,2 m aan de ene kant leeg). Deze pass, vóór narrowRoadsAtFacades (road_facades.mjs), per weg van die soort:
//   - meet op elk binnenpunt dat geen andere weg deelt de vrije afstand tot de gevel links en rechts (loodrecht, tot REACH m);
//   - schuift dat punt naar het midden tussen de gevels (hoogstens MAX_SHIFT m, een uiteinde en een gedeeld punt blijven staan);
//   - zet de breedte op de ruimte tussen de gevels (mediaan naar lengte) min MARGIN, tussen MIN_W en MAX_W, nooit smaller dan hij
//     was; een plek waar een gevel dichterbij staat smalt road_facades.mjs daarna plaatselijk in;
//   - zet sw op SW.NONE: geen tegelstrook naast de bestrating (roadsurface.js tekent dan geen trottoir).
// Een weg in meer dan één pack (onePack) blijft zoals hij is: de kopieën zouden elk andere gevels zien (#1460 F4h).
// Een brug, tunnel, laag of een weg met een getagde breedte doet niet mee.
import { SpatialGrid } from '../../game/js/spatialgrid.js';
import { polygonBounds } from '../../game/js/util.js';
import { SW } from '../../game/js/roadrules.js';
import { onePack } from './road_facades.mjs';

export const STREETSPACE = { REACH: 8, MARGIN: 0.2, MIN_W: 3, MAX_W: 9, MAX_SHIFT: 2.5, MIN_SEG: 3, NEAR: 1.5, DEEP: 2 };
const ALLEY_TYPES = new Set(['living_street', 'pedestrian']);

// Doet deze weg mee? Een steeg (svc alley), een woonerf, een voetgangersstraat, of een dienstweg/woonstraat die OSM zonder
// trottoir kent.
export function isStreetSpaceRoad(r) {
  if (!r || !r.pts || r.pts.length < 2 || r.bridge || r.tunnel || r.layer || r.widthSrc === 'tag' || r.z) return false;
  if (ALLEY_TYPES.has(r.type)) return true;
  if (r.type === 'service' && r.svc === 'alley') return true;
  return (r.type === 'service' || r.type === 'residential') && !!(r.sw & SW.NONE);
}

// de afstand van (mx, my) langs (nx, ny) tot de eerste gevel, of reach
function rayToFacade(grid, mx, my, nx, ny, reach) {
  let best = reach;
  for (const b of grid.query(mx - reach, my - reach, mx + reach, my + reach)) {
    const P = b.pts;
    for (let q = 0; q < P.length; q++) {
      const p1 = P[q], p2 = P[(q + 1) % P.length];
      const ex = p2[0] - p1[0], ey = p2[1] - p1[1];
      const den = nx * ey - ny * ex;
      if (Math.abs(den) < 1e-9) continue;
      const t = ((p1[0] - mx) * ey - (p1[1] - my) * ex) / den;
      const u = ((p1[0] - mx) * ny - (p1[1] - my) * nx) / den;
      if (t > 0 && u >= 0 && u <= 1 && t < best) best = t;
    }
  }
  return best;
}

const key = (p) => Math.round(p[0] * 100) + ',' + Math.round(p[1] * 100);
const r2 = (v) => Math.round(v * 100) / 100;

// de kleinste afstand van een gevel (om de halve meter bemonsterd) tot de hartlijn P, of reach
function nearestFacade(grid, P, reach) {
  let best = reach;
  for (let i = 0; i + 1 < P.length; i++) {
    const [ax, ay] = P[i], dx = P[i + 1][0] - ax, dy = P[i + 1][1] - ay, L2 = dx * dx + dy * dy || 1e-9;
    for (const b of grid.query(Math.min(ax, ax + dx) - reach, Math.min(ay, ay + dy) - reach, Math.max(ax, ax + dx) + reach, Math.max(ay, ay + dy) + reach)) {
      const R = b.pts;
      for (let q = 0; q < R.length; q++) {
        const u = R[q], v = R[(q + 1) % R.length], n = Math.max(1, Math.ceil(Math.hypot(v[0] - u[0], v[1] - u[1]) / 0.5));
        for (let k = 0; k < n; k++) {
          const x = u[0] + ((v[0] - u[0]) * k) / n, y = u[1] + ((v[1] - u[1]) * k) / n;
          const t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / L2));
          best = Math.min(best, Math.hypot(ax + dx * t - x, ay + dy * t - y));
        }
      }
    }
  }
  return best;
}

// roads: rijen van de wereldbouwer (worden ter plekke aangepast); buildings: voetafdrukken zoals ze getekend worden.
// Geeft { fitted, moved, widened } terug.
export function fitStreetSpace(roads, buildings, S = STREETSPACE) {
  const out = { fitted: 0, moved: 0, widened: 0 };
  const cand = roads.filter(isStreetSpaceRoad).filter((r) => onePack(r.pts));
  if (!cand.length || !buildings.length) return out;
  const grid = new SpatialGrid(60);
  for (const b of buildings) { if (!b.pts || b.pts.length < 3) continue; grid.insert(b, b.bounds || polygonBounds(b.pts)); }
  // punten die een andere weg ook heeft (een kruising, een aansluitend voetpad) blijven staan
  const uses = new Map();
  for (const r of roads) for (const p of r.pts) { const k = key(p); uses.set(k, (uses.get(k) || 0) + 1); }
  for (const r of cand) {
    const P = r.pts, n = P.length;
    // per segment de vrije ruimte links en rechts, op het midden
    const seg = [];
    for (let i = 0; i < n - 1; i++) {
      const dx = P[i + 1][0] - P[i][0], dy = P[i + 1][1] - P[i][1], L = Math.hypot(dx, dy);
      if (L < S.MIN_SEG) { seg.push(null); continue; }
      const nx = -dy / L, ny = dx / L, mx = (P[i][0] + P[i + 1][0]) / 2, my = (P[i][1] + P[i + 1][1]) / 2;
      const a = rayToFacade(grid, mx, my, nx, ny, S.REACH), b = rayToFacade(grid, mx, my, -nx, -ny, S.REACH);
      seg.push(a < S.REACH && b < S.REACH ? { nx, ny, a, b, len: L } : null);
    }
    const walled = seg.filter(Boolean);
    if (!walled.length) continue;
    // binnenpunten naar het midden: de gemiddelde verschuiving van de segmenten erlangs, over hun normaal
    const np = P.map((p) => p.slice());
    let moved = 0;
    for (let i = 1; i < n - 1; i++) {
      if ((uses.get(key(P[i])) || 0) > 1) continue;
      let sx = 0, sy = 0, k = 0;
      for (const s of [seg[i - 1], seg[i]]) {
        if (!s) continue;
        const sh = Math.max(-S.MAX_SHIFT, Math.min(S.MAX_SHIFT, (s.a - s.b) / 2));
        sx += s.nx * sh; sy += s.ny * sh; k++;
      }
      if (!k || Math.hypot(sx / k, sy / k) < 0.25) continue;
      np[i] = [r2(P[i][0] + sx / k), r2(P[i][1] + sy / k)];
      moved++;
    }
    // de breedte: de ruimte tussen de gevels over de lengte van de weg (de mediaan naar lengte; na het schuiven telt de som
    // a + b, die verandert niet). Waar een gevel dichterbij staat (een poort, een smalle plek) smalt narrowRoadsAtFacades hem
    // daarna plaatselijk weer in.
    const gaps = walled.map((s) => [s.a + s.b, s.len]).sort((p, q) => p[0] - q[0]);
    const half = gaps.reduce((t, g) => t + g[1], 0) / 2;
    let acc = 0, gap = gaps[0][0];
    for (const g of gaps) { acc += g[1]; if (acc >= half) { gap = g[0]; break; } }
    let w = r2(Math.max(S.MIN_W, Math.min(S.MAX_W, gap - S.MARGIN)));
    const before = r.width || 0;
    // een hoek of schuurtje vlak naast de hartlijn (tussen de meetpunten door): smallen kan daar niet (road_facades.mjs laat
    // zo'n pand staan als doorgang), dus niet zo breed vullen dat het DEEP m of meer in de rijbaan steekt (#1846)
    const near = nearestFacade(grid, np, w / 2);
    if (near < S.NEAR) w = Math.min(w, r2(Math.max(before, 2 * (near + S.DEEP - 0.1))));
    if (moved) { r.pts = np; out.moved++; }
    if (w > before + 0.3) { r.width = w; r.widthSrc = 'gevels'; out.widened++; }
    r.sw = (r.sw || 0) | SW.NONE;
    out.fitted++;
  }
  return out;
}
