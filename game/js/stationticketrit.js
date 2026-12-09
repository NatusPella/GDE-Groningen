// Kwaliteitsronde 0.70 (S11b, #926, #1478): het kaartje uit de kaartautomaat is een echte 3D-rit (reisrit3d.js), net als
// "Reis erheen" op de kaart, in plaats van de geknipte film van 7,8 s. Deze module zet de stationsbenen van stationtravel.js
// (railway-routes met een boog `s` en haltes) om in de reisoptie die reisrit3d.js leest: per been een treinstuk met zijn
// begin- en eindpunt op het spoor, de lijnnaam (dan kiest ritpad.js treinStuk dezelfde lijn) en de tussenstations als haltes.
// Puur: geen THREE, geen DOM (scripts/stationticketrit_test.mjs).
// Samen spelen: lokaal per speler, zoals de rit via de kaart; met meer spelers springt de klok niet (stationtravel.js arrive).

const kort = (n) => String(n || '').replace(/^Groningen\s+/, '');

// Een punt op een railway-route op boog `at` (zelfde regel als railway.js routePoint).
export function puntOpRoute(route, at) {
  const { pts, s } = route;
  if (!pts || !pts.length) return null;
  if (at <= 0) return [pts[0][0], pts[0][1]];
  const len = route.len != null ? route.len : s[s.length - 1];
  if (at >= len) { const p = pts[pts.length - 1]; return [p[0], p[1]]; }
  let i = 1;
  while (i < s.length - 1 && s[i] < at) i++;
  const k = (at - s[i - 1]) / ((s[i] - s[i - 1]) || 1);
  return [pts[i - 1][0] + (pts[i][0] - pts[i - 1][0]) * k, pts[i - 1][1] + (pts[i][1] - pts[i - 1][1]) * k];
}

// legs: [{ route, train, from: { idx, s }, to: { idx, s }, len }] (stationtravel.js planTrip); info: { len, price, minutes }.
export function ticketRitOptie(legs, info) {
  const uit = [];
  for (const l of Array.isArray(legs) ? legs : []) {
    if (!l || !l.route || !l.from || !l.to) return null;
    const stops = l.route.stops || [];
    const lo = Math.min(l.from.idx, l.to.idx), hi = Math.max(l.from.idx, l.to.idx);
    const haltes = stops.slice(lo + 1, hi).map((st) => ({ name: kort(st.name), d: Math.abs(st.s - l.from.s) })).sort((a, b) => a.d - b.d);
    const a = puntOpRoute(l.route, l.from.s), b = puntOpRoute(l.route, l.to.s);
    if (!a || !b) return null;
    uit.push({ kind: 'train', line: l.route.name, length: l.len, pts: [a, b], haltes, from: kort((stops[l.from.idx] || {}).name), to: kort((stops[l.to.idx] || {}).name) });
  }
  if (!uit.length) return null;
  return {
    id: 'trein', ride: true, label: 'Met de trein', length: info.len, etaS: Math.max(60, (info.minutes || 1) * 60), price: info.price,
    legs: uit, lines: uit.map((l) => ({ name: l.line, kind: 'trein' })), stops: [], transfers: uit.length - 1,
  };
}
