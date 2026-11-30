// Dichtgezette wegen (#1049): wegstukken waar een auto niet langs kan (door een gebouw of door het water, een straat waar de
// gevel tegen de auto staat, een stomp zonder keerruimte) en waar het routeernet, het NPC-verkeer en de speler dus niet heen
// moeten. De lijst (roadclosuresdata.js) is een correctielaag boven de wereld, geen wereldherbouw: een weg wordt herkend aan
// zijn twee uiteinden (het knooppuntpaar, in wereldmeters), zodat de lijst een nieuwe tegelbouw overleeft zolang OSM de weg
// niet verlegt. Een afgesloten weg is dicht voor auto's en fietsen (roadaccess.js, traffic.js, roadgraph.js); lopen mag
// altijd. Bij de uiteinden die op een open weg aansluiten staat een zichtbare afzetting (roadclosures3d.js). Geen DOM.
//
//   isRoadClosed(road)            true: deze weg (met .pts) staat op de lijst (onthouden op de weg)
//   isPtsClosed(pts)              hetzelfde voor een kale puntenlijst (de rijen van roadgraph.js)
//   closureById(id)               de regel
//   closureBars()                 alle afzettingen: [{ id, x, y, a, w }] (a: hoek van de weg, w: breedte van de rijbaan)
//   CLOSURE_TOL                   hoe ver een uiteinde van het opgegeven knooppunt mag liggen (m)

import { ROAD_CLOSURES } from './roadclosuresdata.js';

export const CLOSURE_TOL = 1.5;
const CELL = 8;

let index = null;
let list = ROAD_CLOSURES;
const cellKey = (x, y) => Math.floor(x / CELL) + ',' + Math.floor(y / CELL);

function buildIndex() {
  index = new Map();
  for (const c of list) {
    const k = cellKey(c.a[0], c.a[1]);
    (index.get(k) || index.set(k, []).get(k)).push(c);
  }
}

const near = (p, q) => Math.abs(p[0] - q[0]) <= CLOSURE_TOL && Math.abs(p[1] - q[1]) <= CLOSURE_TOL && Math.hypot(p[0] - q[0], p[1] - q[1]) <= CLOSURE_TOL;

// de regel die bij dit uiteindenpaar hoort (in elke richting), of null
function match(p0, p1) {
  if (!index) buildIndex();
  for (const a of [p0, p1]) {
    const b = a === p0 ? p1 : p0;
    for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) {
      const bucket = index.get(cellKey(a[0] + dx * CELL, a[1] + dy * CELL));
      if (!bucket) continue;
      for (const c of bucket) if (near(a, c.a) && near(b, c.b)) return c;
    }
  }
  return null;
}

export function isPtsClosed(pts) {
  if (!pts || pts.length < 2 || !list.length) return false;
  return !!match(pts[0], pts[pts.length - 1]);
}

export function isRoadClosed(road) {
  if (!road || !road.pts) return false;
  if (road._closed === undefined) road._closed = isPtsClosed(road.pts);
  return road._closed;
}

export function closureById(id) {
  return list.find((c) => c.id === id) || null;
}

export function closureBars() {
  const out = [];
  for (const c of list) for (const [x, y, a, w] of c.bars || []) out.push({ id: c.id, x, y, a, w });
  return out;
}

export function allClosures() {
  return list;
}

// voor de test: een eigen lijst (zonder argument de echte)
export function setClosures(rows) {
  list = rows || ROAD_CLOSURES;
  index = null;
}
