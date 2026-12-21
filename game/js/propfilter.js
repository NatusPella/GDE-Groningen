// Wegcheck voor kit-props (wereldaudit 21-11): de kits van streekplekken, waterplekken en de vaste
// plannen (containerplan) staan op de plek van hun OSM-punt of vlak, niet op de kaart van de tegels.
// De tegelkaart weet wel waar de rijbaan, het huis en het water liggen; wat daar niet mee strookt
// (een mast op het asfalt, een kraan in een weiland ver van de kade, een pier zonder water) valt weg.
// Eén bron voor wat spel en audit (scripts/world/world_audit.mjs) tellen: de audit rekent met een
// eigen oordeel op de ruwe tegelrijen, het spel met dit bestand op de kaart die het ook tekent.
//
// map: het spel (TileWorld) of een kaartvorm { roadsNear, buildingsNear, waterNear } (audit).
// Leaf: geen THREE, geen DOM.
import { closestPointOnSegment, pointInPolygon, polygonBounds } from './util.js';
import { openAreaAt } from './openair.js';

// Zoom van een weg vanaf zijn middellijn waarbinnen we zoeken (breedste rijbaan plus een berm).
const REACH = 12;
// Een dek hoger dan dit is niet de weg op de grond (zie tilegreenery.js).
const HOOG_MAAIVELD = 0.5;

const zAt = (r, i, t) => (!r.z || r.z.length < i + 2 ? 0 : r.z[i] + (r.z[i + 1] - r.z[i]) * t);

// Staat (x, y) op een weg op maaiveld? Alle klassen behalve voetpaden (een kit mag over een voetpad
// lopen: een park heeft zijn eigen paden), met `margin` meter extra langs de rand.
export function onGroundRoad(map, x, y, margin = 0.3, { foot = false } = {}) {
  if (!map || !map.roadsNear) return false;
  return onRoadAmong(map.roadsNear(x, y, REACH), x, y, margin, foot);
}
// De toets zelf, op een lijst wegen die de plek kan raken. Een grotere lijst (een superset) geeft dezelfde uitkomst: elke weg toetst zijn
// eigen doos en zijn eigen segmenten. Zo vraagt een gebouw (areaOnRoad, outlineOnRoad) de kaart één keer in plaats van voor elk rasterpunt.
function onRoadAmong(list, x, y, margin, foot) {
  for (const r of list) {
    const P = r.pts;
    if (!P || P.length < 2 || r.bridge || r.tunnel) continue;
    if (r.cat === 'foot' && !foot) continue;
    const room = (r.width || 4) / 2 + margin;
    const b = r.bounds;
    if (b && (x < b[0] - room || x > b[2] + room || y < b[1] - room || y > b[3] + room)) continue;
    const rr = room * room;
    for (let i = 0; i + 1 < P.length; i++) {
      const A = P[i], B = P[i + 1], ax = A[0], ay = A[1], bx = B[0], by = B[1];
      // buiten de doos van het segment plus room ligt het punt verder dan room: geen projectie nodig (route a7: closestPointOnSegment
      // was 35 % van misplacedBuilding, en maakte per aanroep een object); daarna dezelfde rekensom als closestPointOnSegment
      if ((x < ax - room && x < bx - room) || (x > ax + room && x > bx + room) || (y < ay - room && y < by - room) || (y > ay + room && y > by + room)) continue;
      const abx = bx - ax, aby = by - ay, len2 = abx * abx + aby * aby;
      let t = len2 > 1e-9 ? ((x - ax) * abx + (y - ay) * aby) / len2 : 0;
      t = t <= 0 ? 0 : t >= 1 ? 1 : t;
      const ex = x - (ax + abx * t), ey = y - (ay + aby * t);
      if (ex * ex + ey * ey > rr) continue;
      if (zAt(r, i, t) > HOOG_MAAIVELD) continue;
      return true;
    }
  }
  return false;
}

// Staat (x, y) in een gebouw (de buitenlijn, `margin` m opgerekt)?
export function inBuildingAt(map, x, y, margin = 0) {
  if (!map || !map.buildingsNear) return false;
  for (const b of map.buildingsNear(x, y, margin + 1)) {
    if (!b.pts || b.pts.length < 3) continue;
    const q = b.bounds || (b.bounds = polygonBounds(b.pts));
    if (x < q[0] - margin || x > q[2] + margin || y < q[1] - margin || y > q[3] + margin) continue;
    if (b.openAreas && openAreaAt(b, x, y, margin)) continue; // a court inside the outline is open air
    if (pointInPolygon(x, y, b.pts)) return true;
    if (margin > 0 && distToOutline(b.pts, x, y) <= margin) return true;
  }
  return false;
}

export function distToOutline(P, x, y) {
  let best = Infinity;
  for (let i = 0, j = P.length - 1; i < P.length; j = i++) {
    const cp = closestPointOnSegment(x, y, P[j][0], P[j][1], P[i][0], P[i][1]);
    if (cp.dist2 < best) best = cp.dist2;
  }
  return Math.sqrt(best);
}

// De afstand van (x, y) tot water (0 erin), gezocht tot `reach` m; Infinity als er niets ligt.
export function waterDistance(map, x, y, reach = 60) {
  if (!map || !map.waterNear) return Infinity;
  let best = Infinity;
  for (const w of [...map.waterNear(x, y, reach), ...(map.flatWaterNear ? map.flatWaterNear(x, y, reach) : [])]) {
    if (!w.pts || w.pts.length < 3) continue;
    const q = w.bounds || (w.bounds = polygonBounds(w.pts));
    if (x < q[0] - reach || x > q[2] + reach || y < q[1] - reach || y > q[3] + reach) continue;
    if (pointInPolygon(x, y, w.pts)) return 0;
    const d = distToOutline(w.pts, x, y);
    if (d < best) best = d;
  }
  return best;
}

// Staat (x, y) in water? Hetzelfde als waterDistance(map, x, y, reach) === 0, maar zonder de afstand tot elke oever uit te
// rekenen en zonder de twee zoekresultaten samen te voegen: een boom of een steekpunt in een vrije plek kost zo alleen
// de bbox-toets (codereview 21-11 N3, #1068).
export function inWaterAt(map, x, y, reach = 0.5) {
  if (!map || !map.waterNear) return false;
  const hit = (list) => {
    for (const w of list) {
      if (!w.pts || w.pts.length < 3) continue;
      const q = w.bounds || (w.bounds = polygonBounds(w.pts));
      if (x < q[0] || x > q[2] || y < q[1] || y > q[3]) continue;
      if (pointInPolygon(x, y, w.pts) || distToOutline(w.pts, x, y) === 0) return true; // (precies op de oever telt als water, zoals in waterDistance)
    }
    return false;
  };
  return hit(map.waterNear(x, y, reach)) || (map.flatWaterNear ? hit(map.flatWaterNear(x, y, reach)) : false);
}

// Het perronkit is een plaat van 0,9 m hoog op maaiveld, tot 220 m lang (streekplekken.js). (1) Waar de kaart een echt perron heeft (de
// stationsperrons van de stad, de landhaltes van stationtravel.js) is het kit een dubbel: bij Groningen Noord lag de plaat onder het hoge
// perron over de Kastanjelaan als een drempel van 0,9 m (#1346). (2) Een lange plaat die over een weg op maaiveld loopt, valt weg: alleen
// het midden controleren liet hem over de rijbaan liggen.
const afstandTotLijn = (P, x, y) => {
  let best = Infinity;
  for (let i = 0; i + 1 < P.length; i++) best = Math.min(best, Math.sqrt(closestPointOnSegment(x, y, P[i][0], P[i][1], P[i + 1][0], P[i + 1][1]).dist2));
  return best;
};
export function opEchtPerron(map, q) {
  const rows = map && map.perrons;
  if (!rows || !rows.length) return false;
  // de punten langs de as van het deel (een plaat van 160 m raakt het echte perron ook als zijn midden ernaast ligt)
  const n = Math.max(0, Math.min(40, Math.round((q.w || 0) / 4)));
  const dx = Math.cos(q.ry || 0), dz = -Math.sin(q.ry || 0);
  for (const row of rows) {
    const P = row.p;
    if (!P || P.length < 2) continue;
    const hs = Math.max(...P.map((o) => o[2]));
    for (let k = -n; k <= n; k++) {
      const t = n ? (k / n) * (q.w / 2) : 0;
      if (afstandTotLijn(P, q.x + dx * t, q.z + dz * t) < hs + 4) return true;
    }
  }
  return false;
}
// Ligt het perronkit op een echt perron (zijn plaat of een deel ervan)? Dan staat er niets van het kit: ook de lantaarns, het bordje en
// het eindstuk zouden anders los op de grond blijven staan, onder het echte perron.
export const perronKitDubbel = (map, parts) => parts.some((q) => q.w >= 8 && q.h < 2 && opEchtPerron(map, q));
export function plaatOverWeg(map, q) {
  if (!(q.w >= 8) || q.h >= 2) return false;
  const n = Math.min(60, Math.ceil(q.w / 3));
  const dx = Math.cos(q.ry || 0), dz = -Math.sin(q.ry || 0);
  for (let k = 0; k <= n; k++) {
    const t = (k / n - 0.5) * q.w;
    if (onGroundRoad(map, q.x + dx * t, q.z + dz * t, 0.3)) return true;
  }
  return false;
}

// Een streekplek zonder de onderdelen die op een weg of in een huis staan. Een perron staat naast het spoor en
// een heg knipt dropOnRoad (streekplekken.js); hier zijn het de losse masten, zuilen en schoorstenen: een
// onderdeel vervalt als zijn midden op de weg of in een gebouw valt. perron: alleen de weg telt.
export function dropStreekParts(parts, map, plekType) {
  if (!map) return parts;
  return parts.filter((q) => {
    if (plekType === 'perron' && (opEchtPerron(map, q) || plaatOverWeg(map, q))) return false;   // ook de gele strook: die zweefde op 0,9 m
    if (q.h < 0.1) return true; // vlakke delen (paden, vijver) laten we staan
    if (onGroundRoad(map, q.x, q.z, 0.3)) return false;
    if (nearRailAt(map, q.x, q.z, 2.1)) return false;
    if (plekType !== 'perron' && inBuildingAt(map, q.x, q.z, 0.2)) return false;
    return true;
  });
}

// Afstanden (m) waarbinnen een waterkit water naast zich moet hebben: een kraan op de kade staat aan het
// water, niet in een weiland (haven-kit: kraan, loods en silo leunen op de binnenhoek van het vlak, dat bij
// een schuin of onregelmatig havenvlak op het droge ligt). Strekdam en golfbreker staan in zee, waar de tegels geen vlak
// hebben (de Waddenzee): daar geen regel. Soorten zonder regel (brug, sluis, dijk, helling) blijven.
export const WATER_REACH = { haven: 60, jachthaven: 80, pier: 100 };

// Een waterplek zonder de onderdelen die op de weg of in een gebouw staan, of (voor kades en pieren) te ver van water.
export function dropWaterParts(parts, map, plek) {
  if (!map) return parts;
  const reach = WATER_REACH[plek.t];
  const roadSoort = plek.t !== 'brug' && plek.t !== 'sluis' && plek.t !== 'sluisdeur' && plek.t !== 'stuw' && plek.t !== 'dijk' && plek.t !== 'helling';
  return parts.filter((q) => {
    if (roadSoort && (onGroundRoad(map, q.x, q.z, 0.3) || inBuildingAt(map, q.x, q.z, 0.2))) return false;
    if (reach && waterDistance(map, q.x, q.z, reach + 2) > reach) return false;
    return true;
  });
}

// Staat (x, y) op of vlak naast het spoor (m vanaf de spoorlijn)?
export function nearRailAt(map, x, y, m = 2.1) {
  if (!map || !map.railNear) return false;
  for (const r of map.railNear(x, y, m + 4)) {
    const P = r.pts;
    if (!P || P.length < 2) continue;
    for (let i = 0; i + 1 < P.length; i++) if (closestPointOnSegment(x, y, P[i][0], P[i][1], P[i + 1][0], P[i + 1][1]).dist2 < m * m) return true;
  }
  return false;
}

// Een stationsgebouw zonder eigen omtrek (railway=station is een punt op het spoor): de kit stond met willekeurige
// hoek midden op het punt en dus over de sporen (30 tot 60% van de plattegrond op 22 stations). Hier staat hij
// evenwijdig aan het dichtstbijzijnde spoor, naast het spoor, met de perronzijde (lokaal +z, daar hangt de overkapping)
// naar de sporen. Probeert beide kanten en verschuivingen langs het spoor en kiest de plek met de minste hinder
// (spoor, weg, huis, water). Geeft { x, y, len, wid, angle }, of null als er geen spoor in de buurt ligt.
// 'tile' als er al een stationsgebouw van de tegels binnen 60 m staat (die tekent zijn eigen kit).
export function stationFit(map, item, len = 32, wid = 12) {
  if (!map || !map.railNear) return null;
  if (map.buildingsNear) for (const b of map.buildingsNear(item.x, item.y, 60)) if (b.type === 'train_station') return 'tile';
  let best = null;
  for (const r of map.railNear(item.x, item.y, 40)) {
    const P = r.pts;
    if (!P || P.length < 2) continue;
    for (let i = 0; i + 1 < P.length; i++) {
      const cp = closestPointOnSegment(item.x, item.y, P[i][0], P[i][1], P[i + 1][0], P[i + 1][1]);
      const d = Math.sqrt(cp.dist2);
      if (!best || d < best.d) best = { d, x: cp.x, y: cp.y, tx: P[i + 1][0] - P[i][0], ty: P[i + 1][1] - P[i][1] };
    }
  }
  if (!best) return null;
  const L = Math.hypot(best.tx, best.ty) || 1, tx = best.tx / L, ty = best.ty / L, nx = -ty, ny = tx, a0 = Math.atan2(ty, tx);
  const off0 = wid / 2 + 6.5;
  let pick = null;
  for (const shift of [0, -12, 12, -24, 24, -36, 36, -48, 48, -64, 64]) for (const extra of [0, 4, 8, 14]) for (const s of [-1, 1]) {
    const off = off0 + extra;
    // codereview 21-11 N2 (#1068): 11 x 4 x 2 kandidaten met elk ca. 45 steekpunten en vier rastervragen per punt. De kosten
    // zijn hits * 10 + base; zodra die de beste tot nu toe niet meer kan verslaan, telt deze kandidaat niet verder (een vrije
    // plek naast het spoor beslist het zo meteen). De gekozen plek blijft precies dezelfde.
    const base = Math.abs(shift) * 0.05 + extra * 0.1;
    if (pick && base >= pick.cost) continue;
    const cx = best.x + tx * shift + s * nx * off, cy = best.y + ty * shift + s * ny * off, a = s < 0 ? a0 : a0 + Math.PI;
    const c = Math.cos(a), sn = Math.sin(a);
    let hits = 0, lost = false;
    for (let u = -len / 2; u <= len / 2 && !lost; u += 4) for (let v = -wid / 2; v <= wid / 2; v += 3) {
      const x = cx + u * c - v * sn, y = cy + u * sn + v * c;
      if (nearRailAt(map, x, y, 2.4) || onGroundRoad(map, x, y, 0.3) || inBuildingAt(map, x, y, 0.2) || inWaterAt(map, x, y, 1)) {
        hits++;
        if (pick && hits * 10 + base >= pick.cost) { lost = true; break; }
      }
    }
    if (lost) continue;
    const cost = hits * 10 + base;
    if (!pick || cost < pick.cost) pick = { cost, x: cx, y: cy, angle: a };
  }
  return pick && { x: pick.x, y: pick.y, len, wid, angle: pick.angle };
}

// Het oppervlak (m2) en het zwaartepunt van een gebouwomtrek (voor de wegcheck hieronder).
function footprint(P) {
  let a = 0, cx = 0, cy = 0;
  const n = P.length - (P.length > 1 && P[0][0] === P[P.length - 1][0] && P[0][1] === P[P.length - 1][1] ? 1 : 0);
  for (let i = 0; i < n; i++) { cx += P[i][0]; cy += P[i][1]; const j = (i + 1) % n; a += P[i][0] * P[j][1] - P[j][0] * P[i][1]; }
  return { area: Math.abs(a) / 2, x: cx / n, y: cy / n };
}

// Hoogstens zo groot (m2) is een gebouw dat op een rijbaan vervalt: een schuur of garage op het asfalt is een
// fout in de kaart (de weg loopt er in werkelijkheid langs); een groot gebouw met een weg door zijn midden is
// een poort of tunnelpand en blijft.
export const MISPLACED_MAX_AREA = 150;
// Een heel klein gebouw (schuurtje, trafohuisje, tuinhuis tot 40 m2) waarvan het zwaartepunt naast de weg ligt maar waarvan een kwart of meer
// van de omtrek op de rijbaan ligt, staat als blok op het asfalt (Delfzijl en Appingedam, melding 29-11): de weg is breder getekend dan hij is
// of het gebouw is iets verschoven. Zo'n gebouw vervalt ook.
export const MISPLACED_TINY_AREA = 40;
export const MISPLACED_TINY_SHARE = 0.25;
// Een woonhuis of schuur tot 150 m2 waarvan een vijfde of meer van het grondvlak op de rijbaan ligt (Stadskanaal, melding 29-11: "een vierkant huis
// midden op de weg"): het pand staat op het einde van een zandweg of een parkeerpad dat de kaart er dwars doorheen trekt. Een pand met een
// doorgang (passages) is een poort en blijft: daar loopt de weg er echt doorheen.
export const MISPLACED_SMALL_AREA = 150;
export const MISPLACED_SMALL_SHARE = 0.2;
// Een groter pand zonder naam, landmark of doorgang met 30% of meer van zijn grondvlak op de rijbaan is een kaartfout (een hal van de
// kaart zonder gemeten hoogte over een parkeerstraat, een bedrijfspand over een erfweg): ook dat vervalt. Eerst de goedkope omtrekcontrole.
export const MISPLACED_BIG_SHARE = 0.3;
// Het aandeel van het grondvlak (raster van 1 m) dat op een rijbaan op maaiveld ligt. De omtrek zegt hier te weinig: de voorgevel van een
// rijtjeshuis ligt vaak op de rand van een te breed getekende straat (4% van het vlak, maar 25% van de omtrek), een zandweg onder een huis
// niet.
// De wegen die een punt binnen de doos q (met een marge) kan raken: één vraag aan de kaart voor het hele gebouw (voorheen één per rasterpunt:
// 3,6 % van de hoofdthread bij het laden van tegels langs de A7).
// Alleen de wegen die de doos zelf kunnen raken (hun eigen doos plus de halve breedte, de marge van beide aanroepers is hoogstens 0): de
// meeste kleine panden hebben er nul tot twee, en dan kost elk rasterpunt bijna niets. Een weg die onGroundRoad toch overslaat (brug,
// tunnel, voetpad) valt hier al af. Zelfde uitkomst als de toets op de hele lijst.
function roadsAround(map, q) {
  if (!map || !map.roadsNear) return null;
  const hx = (q[2] - q[0]) / 2, hy = (q[3] - q[1]) / 2;
  const all = map.roadsNear((q[0] + q[2]) / 2, (q[1] + q[3]) / 2, Math.max(hx, hy) + REACH);
  const out = [];
  for (const r of all) {
    const P = r.pts;
    if (!P || P.length < 2 || r.bridge || r.tunnel || r.cat === 'foot') continue;
    const room = (r.width || 4) / 2;
    const b = r.bounds;
    if (b && (q[2] < b[0] - room || q[0] > b[2] + room || q[3] < b[1] - room || q[1] > b[3] + room)) continue;
    out.push(r);
  }
  return out;
}
// perf-k (#1460, a7: areaOnRoad en outlineOnRoad waren 2/3 van misplacedBuilding): van de wegen die de doos kunnen raken ook alleen de SEGMENTEN die
// de doos (plus hun halve breedte) kunnen raken. Een lange weg langs het pand telt zo niet al zijn honderd segmenten voor elk rasterpunt, en
// een pand zonder zo'n segment (de meeste) slaat het raster helemaal over. Dezelfde uitkomst als onRoadAmong over de hele lijst: een punt in de
// doos dat binnen room van een segment ligt, zet dat segment in de lijst, en de toets zelf (doos van het segment, afstand, hoogte) is dezelfde.
// De halve breedte min de marge (hoogstens 0) negatief (een weg smaller dan een meter, marge -0,5)? Dan geeft de wegdoos in onRoadAmong een
// ander antwoord dan de segmentdoos: die ene weg houdt de oude weg (null).
function segsAround(roads, q, margin) {
  const S = [];
  for (const r of roads) {
    const P = r.pts, room0 = (r.width || 4) / 2, room = room0 + margin;
    if (room < 0) return null;
    for (let i = 0; i + 1 < P.length; i++) {
      const A = P[i], B = P[i + 1], ax = A[0], ay = A[1], bx = B[0], by = B[1];
      if ((q[2] < ax - room0 && q[2] < bx - room0) || (q[0] > ax + room0 && q[0] > bx + room0) || (q[3] < ay - room0 && q[3] < by - room0) || (q[1] > ay + room0 && q[1] > by + room0)) continue;
      S.push(r, i);
    }
  }
  return S;
}
// onRoadAmong over de segmenten van segsAround (dezelfde rekensom, zonder de wegdoos: die is een grovere vorm van de segmentdoos)
function onSegments(S, x, y, margin) {
  for (let s = 0; s < S.length; s += 2) {
    const r = S[s], i = S[s + 1], P = r.pts;
    const room = (r.width || 4) / 2 + margin;
    const A = P[i], B = P[i + 1], ax = A[0], ay = A[1], bx = B[0], by = B[1];
    if ((x < ax - room && x < bx - room) || (x > ax + room && x > bx + room) || (y < ay - room && y < by - room) || (y > ay + room && y > by + room)) continue;
    const abx = bx - ax, aby = by - ay, len2 = abx * abx + aby * aby;
    let t = len2 > 1e-9 ? ((x - ax) * abx + (y - ay) * aby) / len2 : 0;
    t = t <= 0 ? 0 : t >= 1 ? 1 : t;
    const ex = x - (ax + abx * t), ey = y - (ay + aby * t);
    if (ex * ex + ey * ey > room * room) continue;
    if (zAt(r, i, t) > HOOG_MAAIVELD) continue;
    return true;
  }
  return false;
}
export function areaOnRoad(map, P, step = 1) {
  const q = polygonBounds(P);
  const roads = roadsAround(map, q);
  if (!roads) return 0;
  if (!roads.length) return 0; // geen weg binnen bereik: niets ligt op een rijbaan
  const S = segsAround(roads, q, 0);
  if (S && !S.length) return 0; // wel wegen in de buurt, maar geen segment dat de doos raakt: niets ligt op een rijbaan
  let n = 0, hit = 0;
  for (let x = q[0] + step / 2; x < q[2]; x += step) for (let y = q[1] + step / 2; y < q[3]; y += step) {
    if (!pointInPolygon(x, y, P)) continue;
    n++;
    if (S ? onSegments(S, x, y, 0) : onRoadAmong(roads, x, y, 0, false)) hit++;
  }
  return n ? hit / n : 0;
}
export function outlineOnRoad(map, P) {
  const q = polygonBounds(P);
  const roads = roadsAround(map, q);
  if (!roads) return 0;
  const S = segsAround(roads, q, -0.5);
  if (S && !S.length) return 0;
  let n = 0, all = 0;
  for (let i = 0; i < P.length; i++) {
    const a = P[i], c = P[(i + 1) % P.length];
    for (let k = 0; k < 4; k++) { all++; const x = a[0] + ((c[0] - a[0]) * k) / 4, y = a[1] + ((c[1] - a[1]) * k) / 4; if (S ? onSegments(S, x, y, -0.5) : onRoadAmong(roads, x, y, -0.5, false)) n++; }
  }
  return all ? n / all : 0;
}
const MISPLACED_SKIP = new Set(['roof', 'houseboat', 'static_caravan', 'dock', 'train_station']);

// Staat een gebouw op een verkeerde plek in de tegelkaart (wereldaudit 21-11, #1045): zonder naam of landmark en
// 'weg' als het zwaartepunt op een rijbaan op maaiveld ligt (alleen een klein gebouw), 'water' als het in een
// watervlak staat (de benoemde, zoals Gemaal Rozema, staan terecht op het water). Anders null.
// Pure functie op de kaart (TileWorld of de auditvorm); de tegelwereld verwijdert zo'n gebouw bij het laden van de tegel.
export function misplacedBuilding(map, b) {
  if (!b || !b.pts || b.pts.length < 3 || b.landmark || b.name || MISPLACED_SKIP.has(b.type)) return null;
  const f = footprint(b.pts);
  if (waterDistance(map, f.x, f.y, 0.5) === 0) return 'water';
  if (f.area <= MISPLACED_MAX_AREA && onGroundRoad(map, f.x, f.y, 0)) return 'weg';
  if (f.area <= MISPLACED_TINY_AREA && outlineOnRoad(map, b.pts) >= MISPLACED_TINY_SHARE) return 'weg';
  if (f.area <= MISPLACED_SMALL_AREA && !(b.passages && b.passages.length) && areaOnRoad(map, b.pts) >= MISPLACED_SMALL_SHARE) return 'weg';
  if (f.area > MISPLACED_SMALL_AREA && !(b.passages && b.passages.length) && outlineOnRoad(map, b.pts) >= 0.1 && areaOnRoad(map, b.pts, f.area > 600 ? 2 : 1) >= MISPLACED_BIG_SHARE) return 'weg';
  return null;
}
