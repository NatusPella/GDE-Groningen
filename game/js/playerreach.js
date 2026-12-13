// Props en toetsing rond elke speler (golf5-h1, Samen spelen): een prop bestaat zolang íémand van de sessie erbij in de buurt is, niet alleen de
// speler van dit apparaat. Voorheen streamden de props alleen rond de hoofdspeler: reed een gast 500 m verderop, dan reed hij door een wereld zonder
// bomen, lantaarns en stoelen (en op de host stonden daar ook geen botsers). Puur: geen THREE, geen DOM, geen imports.

// De punten waar props bij horen: één per speler, op het voertuig als hij daarin zit. `records`: het register (spelersregister.js: { x, y, entiteit }).
// Een speler zonder bruikbare plek telt niet mee; `fallback` ({ x, y }) komt erbij als er geen enkele is (gedraagt zich dan als voorheen).
export function reachPoints(records, fallback = null) {
  const out = [];
  for (const r of records || []) {
    if (!r) continue;
    const e = r.entiteit || r;
    const at = (e && e.inVehicle) || r;
    const x = at.x, y = at.y;
    if (Number.isFinite(x) && Number.isFinite(y)) out.push({ x, y });
  }
  if (!out.length && fallback && Number.isFinite(fallback.x) && Number.isFinite(fallback.y)) out.push({ x: fallback.x, y: fallback.y });
  return out;
}

// Ligt (x, y) binnen een vierkant van straal r om minstens één punt? (dezelfde vierkante toets als de bestaande streamers)
export function nearAnyPlayer(points, x, y, r) {
  if (!points) return false;
  for (let i = 0; i < points.length; i++) {
    const q = points[i];
    if (Math.abs(x - q.x) < r && Math.abs(y - q.y) < r) return true;
  }
  return false;
}

// Zoals nearAnyPlayer, maar met een cirkel (voor voertuigen: VEHICLE_RANGE).
export function withinAnyPlayer(points, x, y, r) {
  if (!points) return false;
  const r2 = r * r;
  for (let i = 0; i < points.length; i++) {
    const dx = x - points[i].x, dy = y - points[i].y;
    if (dx * dx + dy * dy <= r2) return true;
  }
  return false;
}

// De punten die een streamer gebruikt: de lijst als hij er is, anders het ene punt (px, py) van de oude aanroep (tests, oude aanroepers).
export const streamPointsOf = (points, px, py) => (points && points.length ? points : [{ x: px, y: py }]);
