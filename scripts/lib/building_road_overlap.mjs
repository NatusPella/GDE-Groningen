// Gebouwen die een rijbaan zwaar overlappen (#bug 29-11, Dierenriemstraat): pure meetfunctie voor de audit en de test.
// Een gebouw staat "op de weg" als een flink deel van zijn grondvlak binnen de halve breedte van een autoweg
// (major, normal, minor; op maaiveld, geen brug of tunnel) valt. Legitiem, dus niet gemeld: een doorgang onder het
// gebouw (PASSAGES building_passage), een luifel/canopy, en een weg die al op een brug of in een tunnel ligt.
const CAR = new Set(['major', 'normal', 'minor']);
const CELL = 40;
const STEP = 1; // m: rasterstap in het grondvlak
export const MIN_AREA = 12; // m2 grondvlak op de rijbaan voor een melding
export const AXIS_R = 0.75; // m: binnen deze afstand van de wegas telt een punt als 'op de as'
export const AXIS_MIN = 3; // m2 op de as voor 'zwaar'
export const DEEP = 2.0; // m: zo diep in de halve rijbaan voor 'zwaar'
export const PASSAGE_R = 5; // m: punten binnen deze afstand van een doorgangssegment zijn legitiem

const inPoly = (x, y, P) => {
  let c = false;
  for (let i = 0, j = P.length - 1; i < P.length; j = i++) {
    if ((P[i][1] > y) !== (P[j][1] > y) && x < ((P[j][0] - P[i][0]) * (y - P[i][1])) / (P[j][1] - P[i][1]) + P[i][0]) c = !c;
  }
  return c;
};
const segDist = (px, py, a, b) => {
  const dx = b[0] - a[0], dy = b[1] - a[1];
  const t = Math.max(0, Math.min(1, ((px - a[0]) * dx + (py - a[1]) * dy) / (dx * dx + dy * dy || 1)));
  return Math.hypot(px - (a[0] + t * dx), py - (a[1] + t * dy));
};

export const isGroundCarRoad = (r) => CAR.has(r.cat) && !r.bridge && !r.tunnel && !(r.layer > 0) && !(r.layer < 0) && r.pts && r.pts.length > 1;

function segIndex(list, widthOf) {
  const grid = new Map();
  for (const r of list) {
    const reach = widthOf(r);
    for (let i = 0; i < r.pts.length - 1; i++) {
      const a = r.pts[i], b = r.pts[i + 1], seg = { a, b, r, reach };
      const x0 = Math.floor((Math.min(a[0], b[0]) - reach) / CELL), x1 = Math.floor((Math.max(a[0], b[0]) + reach) / CELL);
      const y0 = Math.floor((Math.min(a[1], b[1]) - reach) / CELL), y1 = Math.floor((Math.max(a[1], b[1]) + reach) / CELL);
      for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) { const k = x + ',' + y; (grid.get(k) || grid.set(k, []).get(k)).push(seg); }
    }
  }
  return (x, y) => grid.get(Math.floor(x / CELL) + ',' + Math.floor(y / CELL)) || [];
}

// opening(b, x, y): true als daar een doorgang door het gebouw is (passages.js, wat het spel zelf openknipt)
// buildings: [{pts, gid?, name?, landmark?, type?, canopy?}], roads: [{pts, cat, width, name, ...}], passages: [{pts, kind}]
// -> [{gid, x, y, area, onRoad, axis, depth, severe, ratio, roadName, ...}] gesorteerd op zwaarte (as, diepte, oppervlak)
export function findBuildingsOnRoad({ buildings, roads, passages = [], minArea = MIN_AREA, skip = () => false, opening = null }) {
  const car = roads.filter(isGroundCarRoad);
  const near = segIndex(car, (r) => (r.width || 6) / 2);
  const pass = segIndex(passages.map((p) => ({ pts: p.pts })), () => PASSAGE_R);
  const out = [];
  for (const b of buildings) {
    if (!b.pts || b.pts.length < 4 || b.canopy || b.type === 'roof' || skip(b)) continue;
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (const p of b.pts) { if (p[0] < x0) x0 = p[0]; if (p[1] < y0) y0 = p[1]; if (p[0] > x1) x1 = p[0]; if (p[1] > y1) y1 = p[1]; }
    if (x1 - x0 > 400 || y1 - y0 > 400) continue;
    let area = 0, onRoad = 0, axis = 0, maxDepth = 0, best = null, bestN = 0;
    const hits = new Map();
    for (let x = x0 + STEP / 2; x < x1; x += STEP) for (let y = y0 + STEP / 2; y < y1; y += STEP) {
      if (!inPoly(x, y, b.pts)) continue;
      area += STEP * STEP;
      let on = null, dist = Infinity, depth = 0;
      for (const s of near(x, y)) { const d = segDist(x, y, s.a, s.b); if (d <= s.reach && d < dist) { dist = d; on = s.r; depth = s.reach - d; } }
      if (!on) continue;
      let legit = false;
      for (const s of pass(x, y)) if (segDist(x, y, s.a, s.b) <= PASSAGE_R) { legit = true; break; }
      if (!legit && opening && opening(b, x, y)) legit = true;
      if (legit) continue;
      onRoad += STEP * STEP;
      if (dist <= AXIS_R) axis += STEP * STEP;
      if (depth > maxDepth) maxDepth = depth;
      const n = (hits.get(on) || 0) + 1; hits.set(on, n);
      if (n > bestN) { bestN = n; best = on; }
    }
    // zwaar: het gebouw staat op de as van de weg (de weg loopt erdoor zonder doorgang) of steekt ver in de rijbaan
    if (onRoad >= minArea) out.push({ gid: b.gid, x: Math.round((x0 + x1) / 2), y: Math.round((y0 + y1) / 2), area: Math.round(area), onRoad: Math.round(onRoad), axis: Math.round(axis), depth: +maxDepth.toFixed(1), ratio: +(onRoad / Math.max(area, 1)).toFixed(2), severe: axis >= AXIS_MIN || maxDepth >= DEEP, roadName: best.name || '', roadType: best.type, roadGid: best.gid, osm: best.osm || null, landmark: b.landmark || null, btype: b.type || null, name: b.name || null });
  }
  return out.sort((a, b) => (b.severe - a.severe) || (b.axis - a.axis) || (b.depth - a.depth) || (b.onRoad - a.onRoad));
}
