// #497: de instap- en vindregels van vehicle.js, als eigen pure module. Geen THREE, geen wereld:
// afstand tot de carrosserie, wie mag instappen en welk voertuig binnen bereik staat. vehicle.js
// houdt de namen via een her-export, zodat bestaande lezers niets merken.
export const ENTER_REACH = 2.3; // 29-11: was 1.8; de zone ligt rond de romp, een speler naast de bumper moet erin kunnen
export const STILL_SPEED = 3; // m/s (was 1.5): tot deze snelheid telt een bezet voertuig als stilstaand/rollend en mag je instappen; het voertuig stopt dan (player.js enterVehicle)
// een auto van een scène, missie of medespeler is geen jatbare auto
const SCENARIO_DRIVER = new Set(['cine', 'owner', 'mission', 'jelle', 'twins', 'moored', 'racer', 'cast']);

// Distance from a point to the vehicle's body outline (its oriented box), 0 when inside - so a long
// bus is as easy to reach at the back as a hatch.
export function distToVehicleBody(v, x, y) {
  const c = Math.cos(v.angle), s = Math.sin(v.angle);
  const dx = x - v.x, dy = y - v.y;
  const lx = Math.abs(dx * c + dy * s) - v.halfLen, ly = Math.abs(dy * c - dx * s) - v.halfWid;
  return Math.hypot(Math.max(0, lx), Math.max(0, ly));
}

// Wie mag instappen (#436): een leeg voertuig, of een stilstaand/geparkeerd voertuig waar nog een
// AI-bestuurder in zit (een wachtende of een auto die voor het licht stilstaat). Rijdend verkeer laat
// je met rust; de speler zelf nooit. Zo zijn ook een witte bestelbus en een zwarte politieauto te jatten.
export function canEnterVehicle(v) {
  if (!v || v.wrecked || v.sinking || v.disabled || v.driver === 'player' || v.model?.name === 'aanhanger') return false;
  if (typeof v.driver === 'number' || SCENARIO_DRIVER.has(v.driver)) return false;
  if (!v.driver) return true;
  return !!v.parked || Math.abs(v.speed || 0) <= STILL_SPEED;
}

// Kwaliteitsronde 0.70 (S11b, #1478): hoeveel de kijkrichting telt tegen de afstand. De afwijking telt tot
// een kwartslag (daarna kijk je er niet naar); een voertuig in je kijklijn wint daarmee van een voertuig
// naast of achter je, ook als dat tot het hele bereik dichterbij staat.
export const FACING_WEIGHT = 1;
const FACING_SPAN = Math.PI / 2;

// Hoek (0..PI) tussen een kijkrichting en de romp van het voertuig: 0 als de kijklijn de romp raakt
// (ook bij een lange bus die je schuin ziet), anders de kleinste hoek naar een hoek van de romp.
export function facingOffBody(v, x, y, angle) {
  if (distToVehicleBody(v, x, y) <= 0.05) return 0;
  const c = Math.cos(v.angle), s = Math.sin(v.angle);
  let lo = Infinity, hi = -Infinity, near = Math.PI;
  for (const [a, b] of [[1, 1], [1, -1], [-1, -1], [-1, 1]]) {
    const cx = v.x + c * v.halfLen * a - s * v.halfWid * b, cy = v.y + s * v.halfLen * a + c * v.halfWid * b;
    let d = Math.atan2(cy - y, cx - x) - angle;
    d = Math.atan2(Math.sin(d), Math.cos(d));
    lo = Math.min(lo, d); hi = Math.max(hi, d); near = Math.min(near, Math.abs(d));
  }
  // van buiten de doos ziet de speler de romp onder minder dan PI; een spreiding van meer dan PI
  // betekent dat de romp over de achterkant (-PI/PI) loopt en de kijklijn hem dus niet raakt
  if (hi - lo <= Math.PI && lo <= 0 && hi >= 0) return 0;
  return near;
}

// De kijkrichtingen van een speler: waar hij heen loopt (player.angle) en waar de camera kijkt (camYaw).
export function lookAngles(player, world) {
  const out = [];
  if (player && Number.isFinite(player.angle)) out.push(player.angle);
  if (world && Number.isFinite(world.camYaw)) out.push(world.camYaw);
  return out;
}

// The free vehicle (no driver of any kind) whose body is nearest, within reach of its outline;
// moving traffic gets a little extra slack, a moored boat is boarded from the quay.
// facing (kwaliteitsronde 0.70, #1478): een hoek of een lijst kijkrichtingen. Dan wint het voertuig waar
// de speler naar kijkt of naartoe loopt (afstand en kijkrichting samen), niet blind het dichtstbijzijnde.
export function findEnterableVehicle(x, y, vehicles, reach = ENTER_REACH, facing = null) {
  const angles = facing == null ? null : (Array.isArray(facing) ? facing : [facing]).filter(Number.isFinite);
  let best = null, bestScore = Infinity;
  for (const v of vehicles) {
    if (!canEnterVehicle(v)) continue;
    const pad = v.halfLen + reach + 1.5;
    if (Math.abs(v.x - x) > pad || Math.abs(v.y - y) > pad) continue;
    const r = (v.isBike || v.isScooter ? reach * 0.85 : v.isBoat ? reach + 1.2 : reach) + Math.min(1, Math.abs(v.speed) * 0.1);
    const d = distToVehicleBody(v, x, y);
    if (d > r) continue;
    let score = d / r;
    if (angles && angles.length) {
      let off = Math.PI;
      for (const a of angles) off = Math.min(off, facingOffBody(v, x, y, a));
      score += FACING_WEIGHT * Math.min(1, off / FACING_SPAN);
    }
    if (score >= bestScore) continue;
    bestScore = score;
    best = v;
  }
  return best;
}

export function findNearestVehicle(x, y, vehicles, maxDist = 2.5) {
  let best = null, bestD = maxDist;
  for (const v of vehicles) {
    if (v.wrecked) continue;
    const d = Math.hypot(v.x - x, v.y - y);
    if (d < bestD) { bestD = d; best = v; }
  }
  return best;
}

// 29-11: waarom kan dit voertuig niet? Een korte reden voor de hint (HUD), in plaats van stilte.
// null = het voertuig is te gebruiken (of er is geen reden die de speler iets zegt).
export function enterBlockReason(v) {
  if (!v || v.driver === 'player' || v.model?.name === 'aanhanger') return null;
  if (v.wrecked || v.disabled) return 'Kapot';
  if (v.sinking) return 'Zinkt';
  if (typeof v.driver === 'number' || SCENARIO_DRIVER.has(v.driver)) return 'Bezet';
  if (v.driver && !v.parked && Math.abs(v.speed || 0) > STILL_SPEED) return 'Rijdt te hard';
  return null;
}

// Het dichtstbijzijnde voertuig binnen bereik dat NIET te gebruiken is, met de reden (voor de hint en
// de melding bij E). Alleen als er geen te gebruiken voertuig dichterbij staat bepaalt de aanroeper.
export function findBlockedVehicle(x, y, vehicles, reach = ENTER_REACH) {
  let best = null, bestD = Infinity;
  for (const v of vehicles) {
    if (v.isBike || v.isScooter || v._mount === 'horse' || v.isHeli || v.isPlane || v.isTrain || v.isTram) continue;
    const reason = enterBlockReason(v);
    if (!reason) continue;
    const pad = v.halfLen + reach + 1.5;
    if (Math.abs(v.x - x) > pad || Math.abs(v.y - y) > pad) continue;
    const d = distToVehicleBody(v, x, y);
    if (d > Math.min(reach, 1.6) || d >= bestD) continue;
    bestD = d; best = { v, reason, dist: d };
  }
  return best;
}
