// The speed limit of the road under the wheels, for the little round sign beside the speedometer (golf4-g1, audit 3 B3), and the
// ONE margin both the agent (offences.js) and the speed camera (flitspaalrules.js) fine above. Before, an agent fined at +15 and a
// camera at +35 km/h, and the limit itself was nowhere on screen. Pure: positions and a road in, a sign out; no DOM, no world.
import { roadLimitKmh, defaultLimitKmh, roadKom, dirOnRoad, momentOf } from './roadrules.js';

export const SPEED_MARGIN_KMH = 35; // the camera's margin (#493), now the agent's too
export const MIN_LIMIT_KMH = 15;    // a road without a believable limit shows no sign and never fines

// De geldende maximumsnelheid (km/h) van een weg op een plek: DE ene ingang voor het verkeersbord (roadsigns/placement.js), de
// verkeers-AI (vehicle/traffic.js), de boete (offences.js, flitspaal.js) en het bordje naast de snelheidsmeter (#1460, #1712).
// Volgorde: 1. een dynamische limiet (matrixborden, setDynamicLimit), 2. de wegdata uit OSM via roadrules.js roadLimitKmh
// (vmax, per richting, maxspeed:conditional met het moment uit ctx, en road.maxspeed), 3. de Nederlandse standaard per
// wegsoort (roadrules.js defaultLimitKmh, dezelfde tabel als de borden) binnen of buiten de bebouwde kom: road.kom uit de
// wereldbouw, anders de plaatsbron (worldplaces.js inBebouwdeKom via setKomSource), anders ctx.builtUp (de gebouwen rond de weg,
// roadrules.js roadKom), anders een schatting uit het tempo van de weg; 4. een weg zonder soort: zijn eigen tempo op 5 km/h.
// 0 = geen limiet (geen bord, geen boete): een dienstweg, een landweg, een pad. ctx: { dir, minute, weekday, wet, builtUp }.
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
const round5 = (kmh) => (kmh >= MIN_LIMIT_KMH ? Math.round(kmh / 5) * 5 : 0);
const NO_CTX = {};
// ctx false (or { dynamic: false }): zonder de matrixborden (de vaste borden langs de weg, roadsigns/placement.js)
export function legalLimitKmh(road, x, y, ctx = NO_CTX) {
  if (!road) return 0;
  const dynamic = ctx !== false && !(ctx && ctx.dynamic === false);
  if (typeof ctx !== 'object' || ctx === null) ctx = NO_CTX;
  if (dynamic && dynamicLimit) { const d = dynamicLimit(road, x, y); if (d > 0) return d; }
  if (!road.type) return road.cat === undefined || road.cat === 'major' || road.cat === 'normal' || road.cat === 'minor' ? round5(road.speed > 0 ? road.speed * 3.6 : 0) : 0;
  if (road.kom === undefined) {
    let builtUp = komAt(x, y);
    if (builtUp === null) builtUp = ctx.builtUp === undefined ? null : ctx.builtUp;
    // zonder plaatsdata: een weg die niet harder gaat dan de komlimiet (plus marge) ligt in de kom
    if (builtUp === null) builtUp = !(road.speed > 0) || road.speed * 3.6 <= defaultLimitKmh(road.type, true) + 12;
    if (builtUp !== ctx.builtUp) ctx = { ...ctx, builtUp };
  }
  return round5(roadLimitKmh(road, ctx));
}
// the number on the sign (and the HUD chip): the legal limit, 0 = no sign. limitKmh(road, x, y, ctx) or limitKmh(road, ctx).
export function limitKmh(road, x, y, ctx) {
  if (x && typeof x === 'object') return legalLimitKmh(road, undefined, undefined, x);
  return legalLimitKmh(road, x, y, ctx);
}
// Het tempo dat de verkeers-AI ten hoogste kiest op deze weg (m/s): het eigen tempo van de weg, nooit boven de limiet.
export function cruiseCapMs(road, x, y, ctx) {
  const own = road && road.speed > 0 ? road.speed : 0;
  const lim = legalLimitKmh(road, x, y, ctx) / 3.6;
  return lim > 0 && own > 0 ? Math.min(own, lim) : own;
}
// What the sign shows. state: 'ok' (at or under the limit), 'over' (over it, inside the margin: nobody fines yet) or 'boete'
// (over the margin: an agent who sees it or a camera fines). mode 'auto' only: a bike, a boat and a heli have no sign.
export function limitSign({ speedMs = 0, road = null, mode = 'auto', exempt = false, x, y, ctx } = {}) {
  const lim = mode === 'auto' ? legalLimitKmh(road, x, y, ctx) : 0;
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
// The context of the limit for a driver at (x, y) heading `angle` on `road`: the direction (maxspeed:forward/backward), the
// moment (maxspeed:conditional: day, night) and the buildings round the road as the last guess at the built-up area.
// weather (world.weather { active, intensity }): wet for a limit 'maxspeed:conditional = 80 @ wet'.
export function limitCtx(map, road, x, y, angle, clockHours, weather) {
  if (!road) return NO_CTX;
  const wet = !!(road.vmaxC && weather && weather.active && (Number(weather.intensity) || 0) > 0.12);
  return { builtUp: road.kom === undefined && map ? roadKom(map, road) : undefined, dir: dirOnRoad(road, x, y, angle || 0), wet, ...momentOf(clockHours) };
}
