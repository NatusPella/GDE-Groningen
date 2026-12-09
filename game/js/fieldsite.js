// Exacte keuring van een akkerplek (percelen-29-11): ligt het rechthoekige werkveld (vier rijen van 100 m) vrij van water, weg en gebouw?
// De oude keuring (sidejob_bieten.js vindAkker) bemonsterde de plek om de 4 x 3,5 m en het veld herkeurde alleen de rijen zelf, om de 3 m: een smalle sloot
// (een lint van 1 tot 3 m) die tussen twee meetpunten of langs een rij loopt glipte erdoor, en dan lag er een sloot midden in je eerste akker.
// Hier is het exact: een polygon (water, gebouw) raakt de rechthoek als een hoekpunt erin ligt, een hoek van de rechthoek in de polygon ligt of een rand
// de rechthoek snijdt; een weg (lijn met breedte) raakt als zijn hartlijn binnen de halve breedte van de rechthoek komt. Puur: alleen de kaart-API
// (waterNear, roadsNear, buildingsNear), geen DOM, geen THREE, geen klok (scripts/fieldsite_test.mjs, scripts/world/field_site_audit.mjs).
import { pointInPolygon } from './util.js';
import { RIJEN, RIJ_LEN, RIJ_AFSTAND } from './bietenrules.js';

export const FIELD_HALF_L = (RIJ_LEN + 12) / 2;                       // m: de rijen plus een kopstuk om te keren
export const FIELD_HALF_W = ((RIJEN - 1) * RIJ_AFSTAND + 10) / 2;      // m: de buitenste rijen plus een berm
export const ROAD_SLACK = 1.5;
// m vrij van water voorbij het einde van een rij: de wendakker (S13, kwaliteitsronde 0.70). Een trekker met een werktuig keert in een boog van zo'n
// 6 m straal en zijn neus komt dan 8 tot 10 m voorbij het rijeinde; met een kopstuk van 6 m reed de trekker van de host in de live boerentest
// (#1476) bij De Zonnehoek een sloot in. Een weg of gebouw aan de kop blijft bij het kopstuk (FIELD_HALF_L): daar hou je zelf in.
export const KEER_RUIMTE = 14;                                         // m: een weg raakt het veld ook als zijn rand nog zo dichtbij komt
// De halve maten van het werkveld van een akker met `maat` (werkgang.veldMaat: rijen en rijlengte groeien met de hectares, #1476): { hl, hw }.
export const fieldHalf = (maat) => (maat && maat.rijen > 0 && maat.len > 0 ? { hl: (maat.len + 12) / 2, hw: ((maat.rijen - 1) * RIJ_AFSTAND + 10) / 2 } : { hl: FIELD_HALF_L, hw: FIELD_HALF_W });

export const fieldFrame = (center, angle) => ({ cx: center.x, cy: center.y, ux: Math.cos(angle), uy: Math.sin(angle) });
const toLocal = (f, x, y) => { const dx = x - f.cx, dy = y - f.cy; return [dx * f.ux + dy * f.uy, -dx * f.uy + dy * f.ux]; };

// Raakt het lijnstuk (a, b) de rechthoek [-hl, hl] x [-hw, hw]? (Liang-Barsky, in veldmaat)
function segHitsBox(ax, ay, bx, by, hl, hw) {
  let t0 = 0, t1 = 1;
  const dx = bx - ax, dy = by - ay;
  for (const [p, q] of [[-dx, ax + hl], [dx, hl - ax], [-dy, ay + hw], [dy, hw - ay]]) {
    if (p === 0) { if (q < 0) return false; continue; }
    const r = q / p;
    if (p < 0) { if (r > t1) return false; if (r > t0) t0 = r; } else { if (r < t0) return false; if (r < t1) t1 = r; }
  }
  return true;
}

// Raakt een polygon (pts: [[x, y], ...]) het veld, met `pad` meter extra rondom het veld?
export function polygonHitsField(pts, f, hl = FIELD_HALF_L, hw = FIELD_HALF_W, pad = 0) {
  if (!pts || pts.length < 3) return false;
  const L = hl + pad, W = hw + pad;
  const loc = pts.map((p) => toLocal(f, p[0], p[1]));
  for (const [u, v] of loc) if (u >= -L && u <= L && v >= -W && v <= W) return true;
  for (let i = 0; i < loc.length; i++) { const a = loc[i], b = loc[(i + 1) % loc.length]; if (segHitsBox(a[0], a[1], b[0], b[1], L, W)) return true; }
  return pointInPolygon(0, 0, loc);                                      // het veld ligt helemaal in de polygon (een meer of een groot gebouw)
}

// Als polygonHitsField, met een eigen halve lengte en breedte (de wendakker voor water is langer dan het veld).
const polygonHitsFieldLW = (pts, f, L, W) => polygonHitsField(pts, f, L, W, 0);

// Raakt een lijn (hartlijn van een weg) het veld binnen `r` meter?
export function lineHitsField(pts, f, r = 0, hl = FIELD_HALF_L, hw = FIELD_HALF_W) {
  if (!pts || pts.length < 2) return false;
  const L = hl + r, W = hw + r;
  let a = toLocal(f, pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) {
    const b = toLocal(f, pts[i][0], pts[i][1]);
    if (segHitsBox(a[0], a[1], b[0], b[1], L, W)) return true;
    a = b;
  }
  return false;
}

// Wat raakt dit veld op de kaart? { water, road, building }: het aantal kaartobjecten dat het veld raakt.
// pad: extra meters rond het veld voor water en gebouw (een trekker die keert mag de oever niet raken). maat: de rijen en rijlengte van het perceel
// (werkgang.veldMaat); zonder maat de vier rijen van 100 m.
export function fieldConflicts(map, center, angle, { pad = 1, maat = null, hl = fieldHalf(maat).hl, hw = fieldHalf(maat).hw } = {}) {
  const f = fieldFrame(center, angle);
  const R = Math.hypot(hl, hw) + pad + 8;
  const out = { water: 0, road: 0, building: 0 };
  const hlWater = Math.max(hl, (hl - 6) + KEER_RUIMTE - pad); // water: de hele wendakker aan beide koppen (hl - 6 = halve rijlengte, ook bij een grotere akker)
  if (map.waterNear) for (const w of map.waterNear(f.cx, f.cy, Math.hypot(hlWater, hw) + pad + 8)) if (polygonHitsFieldLW(w.pts, f, hlWater + pad, hw + pad)) out.water++;
  if (map.buildingsNear) for (const b of map.buildingsNear(f.cx, f.cy, R)) if (polygonHitsField(b.pts, f, hl, hw, pad)) out.building++;
  if (map.roadsNear) for (const r of map.roadsNear(f.cx, f.cy, R)) if (!r.bridge && lineHitsField(r.pts, f, (r.width || 4) / 2 + ROAD_SLACK, hl, hw)) out.road++;
  return out;
}
export const fieldIsClear = (map, center, angle, opts) => { const c = fieldConflicts(map, center, angle, opts); return c.water + c.road + c.building === 0; };
