// Samen spelen: een gast zwemt en duikt (#1579, ADR 0069: niets alleen de host). De gast draait zelf geen spelregels; de host
// simuleert zijn figuur (coopnet.js). Voorheen stond die figuur stil aan de waterkant: een gast kon niet het water in.
// Hier staat de zwem- en duikstap van die figuur: pure regels, de host rekent per gast zijn eigen adem en diepte
// (fig.dive, dive.js); de z gaat met het gewone snapshot mee en elke ontvanger tekent hem als zwemmer of duiker (swimcam.js stepRemoteSwim).
import { inMapWater } from './util.js';
import { surfaceLiftAt } from './waterlevels.js';
import { swimDepth, SWIM_TILT_MOVE, SWIM_TILT_REST } from './swimcam.js';
import { makeDive, stepDive, maxDiveDepth, DIVE } from './dive.js';
import { waterAt } from './waterlevels.js';
import { KNOP_SPRING, KNOP_BUK } from './coopspeler.js';

export const GAST_ZWEMTEMPO = 0.42; // van het looptempo: zwemmen (1,8 m/s) tegenover lopen

// Staat de figuur in water (een brugdek erboven telt als droog)? Geen hoogte: een gast op een dek is niet in het water.
export const gastInWater = (map, f) => !!map && !(f.gz > 1.5) && inMapWater(map, f.x, f.y) && !(map.isOnBridge && map.isOnBridge(f.x, f.y) && !f.swimming);

// Eén stap: zet f.swimming, f.dive, f.z (de waterlijn min de duikdiepte) en f.swimTilt. Geeft true als de figuur zwemt
// (de aanroeper slaat dan de sprongregel over); false op het droge, met de zwemstand netjes teruggezet.
export function stapGastZwem(f, map, time, buttons, speed, dt) {
  if (!gastInWater(map, f)) {
    if (f.swimming) { f.swimming = false; f.dive = null; f.diveDepth = 0; f.swimTilt = 0; f.z = 0; if (f.sprong) { f.sprong.z = 0; f.sprong.vz = 0; } }
    return false;
  }
  if (!f.dive) f.dive = makeDive();
  const wq = waterAt(map, f.x, f.y), maxD = maxDiveDepth(wq);
  stepDive(f.dive, { down: !!((buttons || 0) & KNOP_BUK), up: !!((buttons || 0) & KNOP_SPRING) && f.dive.depth > DIVE.surfaceBand }, maxD, dt);
  f.swimming = true; f.diveDepth = f.dive.depth;
  const target = swimDepth(0, time, (f.slot | 0) * 1.3, surfaceLiftAt(map, f.x, f.y)) - f.dive.depth;
  f.z = Number.isFinite(f.z) && f.z < 0 ? f.z + (target - f.z) * Math.min(1, dt * 5) : target;
  const tt = speed > 0.3 ? SWIM_TILT_MOVE : SWIM_TILT_REST;
  f.swimTilt = (Number.isFinite(f.swimTilt) ? f.swimTilt : SWIM_TILT_REST) + (tt - (Number.isFinite(f.swimTilt) ? f.swimTilt : SWIM_TILT_REST)) * Math.min(1, dt * 4);
  return true;
}
