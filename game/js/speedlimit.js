// The speed limit of the road under the wheels, for the little round sign beside the speedometer (golf4-g1, audit 3 B3), and the
// ONE margin both the agent (offences.js) and the speed camera (flitspaalrules.js) fine above. Before, an agent fined at +15 and a
// camera at +35 km/h, and the limit itself was nowhere on screen. Pure: positions and a road in, a sign out; no DOM, no world.
import { worldTownSigns } from './worldplaces.js';
import { entryOf } from './placesigns.js';

export const SPEED_MARGIN_KMH = 35; // the camera's margin (#493), now the agent's too
export const MIN_LIMIT_KMH = 15;    // a road without a believable limit shows no sign and never fines

// De geldende maximumsnelheid (km/h) van een weg op een plek: DE ene bron voor het verkeersbord (roadsigns/placement.js), de
// verkeers-AI (vehicle/traffic.js remt tot deze limiet), de boete (offences.js, flitspaal.js) en het bordje naast de snelheidsmeter.
// Volgorde: 1. een dynamische limiet (matrixborden, roadsigns/motorway.js setDynamicLimit), 2. het wegattribuut maxspeed (km/h,
// uit OSM, docs/VERKEERSBORDEN.md), 3. de Nederlandse standaard per wegsoort binnen of buiten de bebouwde kom (worldplaces.js
// inBebouwdeKom; zonder plaatsdata een schatting uit het tempo van de weg), 4. een weg zonder soort: zijn eigen tempo op 5 km/h.
// 0 = geen limiet (geen bord, geen boete): een erfweg zonder soort, een dienstweg, een pad.
const DEFAULT_KMH = {
  motorway: [100, 100], motorway_link: [100, 100], trunk: [70, 100], trunk_link: [70, 80],
  primary: [50, 80], primary_link: [50, 80], secondary: [50, 80], secondary_link: [50, 80],
  tertiary: [50, 60], tertiary_link: [50, 60], unclassified: [30, 60], residential: [30, 60],
  living_street: [15, 15], busway: [50, 50],
};
let dynamicLimit = null;
// fn(road, x, y) -> km/h of 0: de matrixborden (of een ander systeem) leggen een tijdelijke limiet op; null zet het weer uit
export function setDynamicLimit(fn) { dynamicLimit = typeof fn === 'function' ? fn : null; }
let komOf = null;
// fn(x, y) -> true/false, of null zonder plaatsdata (worldplaces.js inBebouwdeKom via roadsigns/placement.js)
export function setKomSource(fn) { komOf = typeof fn === 'function' ? fn : null; komCells.clear(); }
// een raster van 50 m houdt de vraag goedkoop (de AI vraagt het elk beeld)
const komCells = new Map();
function komAt(x, y) {
  if (!komOf || !Number.isFinite(x) || !Number.isFinite(y)) return null;
  const k = Math.floor(x / 50) * 100003 + Math.floor(y / 50);
  let v = komCells.get(k);
  if (v === undefined) {
    if (komCells.size > 40000) komCells.clear();
    v = komOf(x + 25 - (((x % 50) + 50) % 50), y + 25 - (((y % 50) + 50) % 50));
    komCells.set(k, v);
  }
  return v;
}
// dynamic false: zonder de matrixborden (de vaste borden langs de weg, roadsigns/placement.js)
export function legalLimitKmh(road, x, y, dynamic = true) {
  if (!road) return 0;
  if (dynamic && dynamicLimit) { const d = dynamicLimit(road, x, y); if (d > 0) return d; }
  if (road.maxspeed > 0) return road.maxspeed;
  const t = DEFAULT_KMH[road.type];
  if (!t) {
    const kmh = road.speed > 0 ? road.speed * 3.6 : 0;
    return kmh >= MIN_LIMIT_KMH && !road.type ? Math.round(kmh / 5) * 5 : 0;
  }
  let kom = road.kom !== undefined ? !!road.kom : komAt(x, y);
  // zonder plaatsdata: een weg die niet harder gaat dan de komlimiet (plus marge) ligt in de kom
  if (kom === null) kom = !(road.speed > 0) || road.speed * 3.6 <= t[0] + 12;
  return kom ? t[0] : t[1];
}
// the number on the sign (and the HUD chip): the legal limit, 0 = no sign
export function limitKmh(road, x, y) {
  return legalLimitKmh(road, x, y);
}
// Het tempo dat de verkeers-AI ten hoogste kiest op deze weg (m/s): het eigen tempo van de weg, nooit boven de limiet.
export function cruiseCapMs(road, x, y) {
  const own = road && road.speed > 0 ? road.speed : 0;
  const lim = legalLimitKmh(road, x, y) / 3.6;
  return lim > 0 && own > 0 ? Math.min(own, lim) : own;
}
// What the sign shows. state: 'ok' (at or under the limit), 'over' (over it, inside the margin: nobody fines yet) or 'boete'
// (over the margin: an agent who sees it or a camera fines). mode 'auto' only: a bike, a boat and a heli have no sign.
export function limitSign({ speedMs = 0, road = null, mode = 'auto', exempt = false, x, y } = {}) {
  const lim = mode === 'auto' ? limitKmh(road, x, y) : 0;
  if (!lim) return { show: false, kmh: 0, state: 'ok' };
  const kmh = Math.abs(speedMs) * 3.6;
  return { show: true, kmh: lim, state: exempt || kmh <= lim + 1 ? 'ok' : kmh > lim + SPEED_MARGIN_KMH ? 'boete' : 'over' };
}
// The road lookup four times a second, as offences.js does; st is kept by the caller ({ t, road }), find(x, y, z) -> road
export function limitRoad(st, dt, find, x, y, z = 0) {
  st.t = (st.t || 0) - dt;
  if (st.t <= 0 || st.road === undefined) { st.t = 0.25; st.road = find ? find(x, y, z) || null : null; }
  return st.road;
}
export const LIMIT_LABEL = (kmh) => `Maximumsnelheid ${kmh} kilometer per uur`;
