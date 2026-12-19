// The speed limit of the road under the wheels, for the little round sign beside the speedometer (golf4-g1, audit 3 B3), and the
// ONE margin both the agent (offences.js) and the speed camera (flitspaalrules.js) fine above. Before, an agent fined at +15 and a
// camera at +35 km/h, and the limit itself was nowhere on screen. Pure: positions and a road in, a sign out; no DOM, no world.
import { roadLimitKmh, roadKom, dirOnRoad, momentOf } from './roadrules.js';

export const SPEED_MARGIN_KMH = 35; // the camera's margin (#493), now the agent's too
export const MIN_LIMIT_KMH = 15;    // a road without a believable limit shows no sign and never fines

// the number on the sign: the road's legal limit (roadrules.js, the one source the signs, the agent, the camera and the
// traffic AI share; before #1460 it was the AI's class speed times 3.6, 40 in a 30 street); 0 = no sign.
// ctx: { builtUp, dir, minute, weekday } (roadrules.js roadLimitKmh)
export function limitKmh(road, ctx = {}) {
  const kmh = roadLimitKmh(road, ctx);
  return kmh >= MIN_LIMIT_KMH ? Math.round(kmh / 5) * 5 : 0;
}
// What the sign shows. state: 'ok' (at or under the limit), 'over' (over it, inside the margin: nobody fines yet) or 'boete'
// (over the margin: an agent who sees it or a camera fines). mode 'auto' only: a bike, a boat and a heli have no sign.
export function limitSign({ speedMs = 0, road = null, mode = 'auto', exempt = false, ctx = {} } = {}) {
  const lim = mode === 'auto' ? limitKmh(road, ctx) : 0;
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
// The context of the limit for a driver at (x, y) heading `angle` on `road`: the built-up area (the road's kom, else the
// buildings round it), the direction (maxspeed:forward/backward) and the moment (maxspeed:conditional: day, night).
export function limitCtx(map, road, x, y, angle, clockHours) {
  if (!road) return {};
  return { builtUp: roadKom(map, road), dir: dirOnRoad(road, x, y, angle || 0), ...momentOf(clockHours) };
}
