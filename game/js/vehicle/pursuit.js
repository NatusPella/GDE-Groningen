// De achtervolger van een missie (M10, M22: de limo van missions.js spawnPursuer) op korte afstand: niet meer over de weg
// naar het dichtstbijzijnde wegpunt (dan reed hij langs een stilstaande speler en draaide hij weg), maar recht op je af,
// tot zijn bumper tegen de jouwe zit. Alleen als er geen gebouw en geen water tussen zit. Puur waar het kan (de test leest het);
// traffic.js updateTrafficAI stuurt ermee als aiOpts.pursue gezet is, en alleen dan (gewoon verkeer en de politie niet).
import { clamp, isInWater } from '../util.js';
import { pointInPolygon } from '../polygon.js';

export const PURSUE_DIRECT = 45;          // m: binnen deze afstand recht op je af als het vrij is
export const PURSUE_DIRECT_OFFROAD = 50;  // m: sta je van de weg (een weiland, een erf), ook als je rijdt (verder weg: over de weg, dus een wierdepad schudt hem nog af)
export const PURSUE_OFFROAD = 9;          // m van de dichtstbijzijnde weg: dan sta je "van de weg"
export const PURSUE_SLOW = 8;             // m/s: rij je op de weg harder, dan volgt hij de weg (met zijn bochtremmen), tot hij er vlak achter zit
export const PURSUE_TOUCH = 12;           // m: zo dichtbij altijd recht op je af
const PURSUE_LOS_EVERY = 0.25;            // s tussen twee lijncontroles

// De middenafstand waarop de bumpers elkaar raken: de halve lengtes van beide plus een handbreed.
export function pursueGap(v, ref) {
  const a = (v && v.model && v.model.len) || 4.4;
  const b = (ref && ref.model && ref.model.len) || (ref && ref.halfLen ? ref.halfLen * 2 : 1);
  return a / 2 + b / 2 + 0.3;
}

// De gewenste snelheid recht op je af: jouw snelheid, plus wat erbij om het gat te dichten (eraf als hij er al te dicht op zit),
// nooit boven de cruise van de achtervolger (de rubber-band van missions.js).
export function pursueSpeed(d, gap, targetSpeed, cruise) {
  return clamp(Math.abs(targetSpeed) + clamp((d - gap) * 0.7, -6, 9), 0, Math.max(0, cruise));
}

// Vrij zicht en droog: geen gebouw en geen water op de lijn van a naar b (elke 2,5 m).
export function pursueLineClear(map, ax, ay, bx, by) {
  const n = Math.ceil(Math.hypot(bx - ax, by - ay) / 2.5);
  for (let k = 1; k < n; k++) {
    const x = ax + (bx - ax) * k / n, y = ay + (by - ay) * k / n;
    if (map.buildingsNear) for (const b of map.buildingsNear(x, y, 0.5)) {
      const bb = b.bounds;
      if (bb && (x < bb[0] || x > bb[2] || y < bb[1] || y > bb[3])) continue;
      if (b.pts && pointInPolygon(x, y, b.pts)) return false;
    }
    if (isInWater(map, x, y)) return false;
  }
  return true;
}

// Moet de achtervolger nu recht op je af? Sta je van de weg: tot PURSUE_DIRECT_OFFROAD. Op de weg alleen als je langzaam rijdt
// of stilstaat (tot PURSUE_DIRECT), of als hij er vlak achter zit: wie hard over de weg rijdt, wordt over de weg gevolgd, met
// remmen voor de bochten, zodat goed rijden loont. Met een beetje naloop (eenmaal recht, dan tot 1,3x de afstand), zodat hij
// niet elke tel tussen de weg en het weiland wisselt. Schrijft v._pursueDirect; puur op v en de kaart.
export function pursueDirectNow(v, map, t, dt, d) {
  if ((v._pursueLosT = (v._pursueLosT || 0) - dt) <= 0) {
    v._pursueLosT = PURSUE_LOS_EVERY;
    const rp = map.nearestRoadPoint ? map.nearestRoadPoint(t.x, t.y, 60, true) : null;
    const offroad = !rp || Math.hypot(rp.x - t.x, rp.y - t.y) > PURSUE_OFFROAD;
    const slow = Math.abs(t.speed || 0) < PURSUE_SLOW;
    const reach = (offroad ? PURSUE_DIRECT_OFFROAD : slow ? PURSUE_DIRECT : PURSUE_TOUCH) * (v._pursueDirect ? 1.3 : 1);
    v._pursueDirect = d < reach && pursueLineClear(map, v.x, v.y, t.x, t.y);
  }
  return !!v._pursueDirect;
}

// Sturen en gas recht op het doel af (pure pursuit op een punt een fractie van een tel voor je uit). Geeft { steer, throttle, brake }.
export function pursueControls(v, t, d, gap, cruise, maxCurv) {
  const tSpeed = t.speed || 0, ta = t.angle || 0;
  const lead = clamp(d / Math.max(4, Math.abs(v.speed) + 4), 0, 0.8);
  const dx = t.x + Math.cos(ta) * tSpeed * lead - v.x, dy = t.y + Math.sin(ta) * tSpeed * lead - v.y;
  const fx = Math.cos(v.angle), fy = Math.sin(v.angle);
  const fwd = dx * fx + dy * fy, lat = dy * fx - dx * fy;
  const alpha = Math.atan2(lat, fwd);
  const curv = 2 * lat / Math.max(1, dx * dx + dy * dy);
  const steer = Math.abs(alpha) > Math.PI / 2 ? Math.sign(alpha) : clamp(curv / Math.max(1e-3, maxCurv), -1, 1);
  let vTarget = pursueSpeed(d, gap, tSpeed, cruise);
  vTarget = Math.min(vTarget, Math.sqrt(6 / Math.max(1e-3, Math.abs(curv))));
  if (Math.abs(alpha) > 0.8) vTarget = Math.min(vTarget, 6);
  const err = vTarget - v.speed;
  const throttle = err > 0.25 ? clamp(err * 0.5, 0.15, 1) : 0;
  let brake = err < -0.5 ? clamp(-err * 0.35, 0.1, 1) : 0;
  if (vTarget < 0.3 && Math.abs(v.speed) < 1.2) brake = 1;
  return { steer, throttle, brake, vTarget };
}
