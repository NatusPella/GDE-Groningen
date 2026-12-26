// Aanhangers en opleggers los- en aankoppelen door de speler (#1887): X in een stilstaande auto of trekker. Een losse kar staat als
// eigen voertuig (model 'aanhanger') in de wereld: niet in te stappen, wel opzij te duwen en weer aan te koppelen.
// Samen spelen: wie het spel opende koppelt; de gasten zien de losse kar en de kale trekker (uiterlijkrecord, coopworld.js).
import { Vehicle } from './vehicle.js';
import { wekBij } from './parkedcars.js';
import { busTrailerPose, isLosseAanhanger } from './vehicle/trailer.js';
import { KARREN } from './aanhanger.js';
import { OPLEGGER_VOOR } from './vehicle_oplegger.js';
import { normalizeAngle } from './util.js';

const KOPPEL_AFSTAND = 2.5; // m tussen de trekhaak en het koppelpunt van de losse kar
const KOPPEL_HOEK = 1.0; // rad
const TREKT = new Set(['hatch', 'sedan', 'wagon', 'suv', 'pickup', 'van']);
const STIL = 0.6;

// Vanaf het midden van een losse kar naar voren tot zijn koppelpunt.
const totKoppeling = (m) => (m.vorm ? (m.len - 2 * OPLEGGER_VOOR) / 2 : m.len / 2);
const trekhaak = (v) => ({
  x: v.x - (Math.cos(v.angle) * v.model.len) / 2,
  y: v.y - (Math.sin(v.angle) * v.model.len) / 2,
});

function losKoppel(world, v) {
  const m = v.model;
  if (!m.trailer || !isLosseAanhanger(m)) return null;
  const pose = busTrailerPose(v);
  const los = {
    name: 'aanhanger',
    wid: m.kar ? Math.min(2.1, m.wid + 0.1) : m.wid,
    color: m.color,
    maxSpeed: 1,
    accel: 1,
    brake: 8,
    turnRate: 1,
    ...(m.lading ? { lading: m.lading } : {}),
    ...(m.kar
      ? { kar: m.kar, len: m.trailer }
      : { vorm: m.vorm, len: m.trailer + OPLEGGER_VOOR, potenSinds: performance.now() }),
  }; // de poten schuiven uit
  const terug = totKoppeling(los);
  const kar = new Vehicle(
    pose.jx - Math.cos(pose.angle) * terug,
    pose.jy - Math.sin(pose.angle) * terug,
    pose.angle,
    los,
  );
  kar.z = v.z || 0;
  kar.parked = true; // het verkeer ruimt hem niet op
  world.vehicles.push(kar);
  const { kar: _kar, trailer: _trailer, lading: _lading, ...kaal } = m;
  v.model = m.kar ? kaal : { ...kaal, vorm: 'trekker' };
  v.trailerAngle = null;
  v.meshDirty = true;
  return kar;
}

// De losse kar die nu aan v kan, of null.
function koppelbaar(world, v) {
  const m = v.model;
  if (m.trailer) return null;
  const haak = trekhaak(v);
  let beste = null,
    afstand = KOPPEL_AFSTAND;
  for (const k of world.vehicles) {
    if (k.model.name !== 'aanhanger' || k.wrecked) continue;
    if (k.model.kar ? !TREKT.has(m.name) : !(m.name === 'truck' && m.vorm === 'trekker')) continue;
    if (Math.abs(normalizeAngle(v.angle - k.angle)) > KOPPEL_HOEK) continue;
    const t = totKoppeling(k.model);
    const d = Math.hypot(k.x + Math.cos(k.angle) * t - haak.x, k.y + Math.sin(k.angle) * t - haak.y);
    if (d < afstand) {
      afstand = d;
      beste = k;
    }
  }
  return beste;
}

function koppel(world, v) {
  const k = koppelbaar(world, v);
  if (!k) return false;
  const { kar, vorm, lading } = k.model;
  if (k.parkSlot) k.parkSlot.taken = true; // de plek op het terrein blijft nu leeg
  const len = kar ? (KARREN.find((x) => x.id === kar) || KARREN[0]).len : 9.5;
  const vol = lading ? { ...v.model, lading } : v.model;
  v.model = kar ? { ...vol, kar, trailer: len } : { ...vol, vorm, trailer: len, potenSinds: performance.now() };
  v.trailerAngle = k.angle;
  v.trailerSpin = 0;
  v.meshDirty = true;
  world.vehicles.splice(world.vehicles.indexOf(k), 1);
  return true;
}

// X in een voertuig; geeft de melding terug, of null als X hier niets doet.
export function koppelToets(world, v) {
  wekBij(world, v.x, v.y, 14); // een oplegger op een terrein staat stil als bevroren beeld
  const heeft = v.model.trailer && isLosseAanhanger(v.model);
  const kan = !heeft && koppelbaar(world, v);
  if (!heeft && !kan) return null;
  if (Math.abs(v.speed) > STIL) return 'Sta stil om te koppelen.';
  if (heeft) {
    losKoppel(world, v);
    return 'Losgekoppeld.';
  }
  koppel(world, v);
  return 'Aangekoppeld.';
}
