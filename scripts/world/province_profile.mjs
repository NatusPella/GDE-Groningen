// Hoogteprofielen voor de wegen van een provinciepack (#235, docs/PROVINCIE-PLAN.md 2.11).
// De tegels van de provincie hadden er geen: elk viaduct en elke brug over een weg of
// spoorlijn lag op hoogte 0. Dit draait dezelfde oplosser als de stadskaart
// (profile.mjs solve) over de wegen en sporen van een pack: bruggen stijgen, wat eronder
// door gaat zakt of blijft, de wegen ertussen krijgen een helling. Daarna krijgt elk
// tegelstuk van een weg zijn eigen profiel (cutZ) in de heights-sectie.
import { solve, apply, audit, densify, STEP } from './profile.mjs';
import { solveTerrainRoads, ahnTerrain } from './terrain_solve.mjs';
import { nearestOn } from './bridge_audit.mjs';
import { CAR, buildNetwork } from '../../game/js/roadprofile.js';
import { isDeckRoad, deckRefs, deckTerrainAt, roadTerrainAt } from '../../game/js/deckterrain.js';
import { MAIN_WATERWAYS, SHIPPING_CLEAR, BRIDGE_DECK_T, BOEZEM_Y } from '../../game/js/waterlevels.js';

const r2 = (v) => Math.round(v * 100) / 100;

// z van een stuk van een weg: voor elk punt van `pts` (liggend op de lijn van row.pts) de
// hoogte uit het profiel van de hele weg; null als de weg geen profiel heeft
export function cutZ(row, pts) {
  if (!row.z) return null;
  return pts.map((p) => r2(nearestOn(row, p[0], p[1]).z));
}
// een stuk zonder noemenswaardig hoogteverschil krijgt geen profiel
export const isFlat = (z) => !z || z.every((q) => Math.abs(q) < 0.02);
// the same for the terrain profile (`zt`, terrain_solve.mjs): null when the way has none or is flat over the terrain. A piece is
// read back by the game from its own base (a deck: the line between the terrain at ITS ends, any other road: the terrain at its vertices),
// so the piece keeps the heights of the whole way (zt over the way's base) and gives them relative to its own base.
export function cutZt(row, pts) {
  if (!row.zt || !row.zt.length) return null;
  const T = ahnTerrain();
  if (!T) return null;
  const deck = isDeckRoad(row);
  const own = deck ? deckRefs(pts, T) : pts.map((p) => T(p[0], p[1]));
  return pts.map((p, i) => {
    const z = nearestOn({ pts: row.pts, z: row.zt }, p[0], p[1]).z;
    const base = deck ? deckTerrainAt(row, p[0], p[1], T, T(p[0], p[1]), 'zt') : roadTerrainAt(row, p[0], p[1], T, 'zt');
    return r2(z + base - own[i]);
  });
}

// Where a fixed bridge over a shipping waterway has to lie: at least this high over the terrain (the road's surface)
export const SHIPPING_DECK_Z = Math.round((SHIPPING_CLEAR + BRIDGE_DECK_T + BOEZEM_Y + 0.05) * 100) / 100;
// The canals of the MAIN_WATERWAYS by name (a lake of that name, the Lauwersmeer, is not a canal)
export const shippingWater = (w) => !!w.name && w.kind !== 'meer' && MAIN_WATERWAYS.test(w.name);

// The pins (profile.mjs solve) of the fixed bridges over shipping water: every vertex of a bridge way that lies over such a
// canal (or within 2 m of it: the way's end lies on the bank) has to be SHIPPING_DECK_Z high.
export function shippingPins(roads, waters, { reach = 0.6, minZ = SHIPPING_DECK_Z } = {}) {
  const polys = waters.filter(shippingWater).map((w) => {
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (const p of w.pts) { if (p[0] < x0) x0 = p[0]; if (p[0] > x1) x1 = p[0]; if (p[1] < y0) y0 = p[1]; if (p[1] > y1) y1 = p[1]; }
    return { pts: w.pts, box: [x0 - 2, y0 - 2, x1 + 2, y1 + 2] };
  });
  if (!polys.length) return [];
  const inside = (x, y, P) => {
    let c = false;
    for (let i = 0, j = P.length - 1; i < P.length; j = i++) if ((P[i][1] > y) !== (P[j][1] > y) && x < ((P[j][0] - P[i][0]) * (y - P[i][1])) / (P[j][1] - P[i][1]) + P[i][0]) c = !c;
    return c;
  };
  const wet = (x, y) => polys.some((q) => x >= q.box[0] && x <= q.box[2] && y >= q.box[1] && y <= q.box[3] && [[0, 0], [2, 0], [-2, 0], [0, 2], [0, -2]].some(([dx, dy]) => inside(x + dx, y + dy, q.pts)));
  const pins = [];
  for (const r of roads) {
    if (!r.bridge || r.movable || r.tunnel || r.rail) continue;
    for (const p of r.pts) if (wet(p[0], p[1])) pins.push({ road: r, x: p[0], y: p[1], reach, minZ });
  }
  return pins;
}

// #1460: een dek dat door een hoekpunt van een weg eronder loopt (de solver houdt die twee uit elkaar: roadprofile.js buildNetwork, een dek
// over een weg is geen aansluiting) deelt na het bakken wel dezelfde plek met die weg. Het verkeersnet van het spel (roadindex.js nodeKey, 0,1 m)
// en de hoogte-audit zien daar een kruispunt, en een auto die het einde van de weg onder het dek haalt, kiest dan het dek (service bij
// Gorecht-Oost, 12961,7160: een dek van 5,8 m op een weg op de grond, een voeg van 5,7 m). Wat het dek hier met ruime vrije hoogte overspant,
// schuift 0,3 m langs zijn eigen lijn weg van het dek: de lijn zelf blijft zoals hij was, de twee delen geen hoekpunt meer.
export const SEPARATE_GAP = 1;   // m: het dek ligt zoveel boven de weg; lager is gewoon een aansluiting
export const SEPARATE_STEP = 0.3; // m: meer dan de 0,1 m van de knoopsleutel van het spel
export function separateDecks(roads) {
  const net = buildNetwork(roads);
  let moved = 0;
  for (const b of net.bumps) {
    const [up, iu] = b.up, [lo, il] = b.lo;
    const zu = up.z ? up.z[iu] : 0, zl = lo.z ? lo.z[il] : 0;
    if (!(zu - zl >= SEPARATE_GAP) || lo === up) continue;
    const P = lo.pts, last = P.length - 1;
    const j = il === 0 ? 1 : il === last ? last - 1 : il + 1;
    const dx = P[j][0] - P[il][0], dy = P[j][1] - P[il][1], len = Math.hypot(dx, dy);
    if (len < 4 * SEPARATE_STEP) continue;
    const q = [r2(P[il][0] + dx / len * SEPARATE_STEP), r2(P[il][1] + dy / len * SEPARATE_STEP)];
    // alle wegen op de grond die in dit hoekpunt samenkomen, houden dezelfde plek (ze blijven aan elkaar)
    for (const [r, i] of net.ids[net.of.get(lo)[il]].roads) { r.pts[i] = [q[0], q[1]]; moved++; }
  }
  return moved;
}

const pick = (o) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, Array.isArray(v) ? v.length : v]));

// feats: [{ kind, row }] van een pack. Zet row.z (en dichtere row.pts) op de wegen die een
// profiel nodig hebben. Geeft { roads, profiled, before, after } terug; before/after zijn de
// aantallen uit de profielaudit (clearance: wegen onder hun vrije hoogte).
export function profileFeats(feats, { passes = 6, shipping = true } = {}) {
  const roads = feats.filter((f) => f.kind === 'roads').map((f) => f.row);
  const rails = feats.filter((f) => f.kind === 'rails').map((f) => f.row);
  const data = { roads, rails, levelCrossings: [], water: [] };
  // The solver only looks at crossings where a way already has a profile (the city's came from
  // its elevation script). OSM says bridge, tunnel or layer for the rest: a flat profile as the
  // prior, which the clearances then lift or sink. A movable bridge stays at street level.
  for (const r of roads) if (!r.z && !r.movable && (r.bridge || r.tunnel) && r.pts.length >= 2) {
    // (a road that already has a profile is not densified by the solver, so the vertices come first)
    r.pts = densify(r.pts, STEP);
    r.z = r.pts.map(() => 0);
  }
  const before = pick(audit(data));
  // a bridge over a shipping canal clears the barges (SHIPPING_DECK_Z); nothing is sunk (the province draws no trench)
  const pins = shipping ? shippingPins(roads, feats.filter((f) => f.kind === 'water').map((f) => f.row)) : [];
  let densified = 0;
  for (let p = 0; p < passes; p++) {
    const sol = solve(data, { pins, noSink: true });
    const res = apply(data, sol);
    densified += sol.pts.size;
    if (!res.changed && !res.cleared && !sol.pts.size) break;
  }
  separateDecks(roads);
  const after = pick(audit(data));
  // the second profile, over the AHN terrain (#269): what ?terrain reads; none where there is no raster data
  const terrain = ahnTerrain();
  const zt = terrain ? solveTerrainRoads(data, { terrain, pins, noSink: true }) : null;
  return { roads: roads.length, profiled: roads.filter((r) => r.z).length, densified, before, after, pins: pins.length, zt };
}

// Dekken: de bruggen met een auto-klasse die een profiel hebben, voor de statistiek
export const profiledBridges = (roads) => roads.filter((r) => r.bridge && CAR.has(r.cat) && r.z && r.z.some((q) => Math.abs(q) > 0.3)).length;
