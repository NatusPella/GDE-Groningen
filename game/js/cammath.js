// Hier en daar een blok uit de grote bestanden (#497): de pure camera-meetkunde van scene3d.js.
// Geen THREE, geen DOM: de volgcam, de prop- en boomray en de ellipsoïde-toets rekenen alleen met getallen,
// zodat een test ze los kan natrekken (scripts/cammath_test.mjs) en scene3d.js alleen de glue houdt.
import { vehicleHeight } from './vaultkit.js';
import { heavyLoad } from './vehicle/heavyload.js';

// (#463) De volgcam van de bestuurder hoort buiten de eigen carrosserie te blijven. Trekt een muur of prop
// hem naar binnen - en in de pauze blijft dat beeld staan - dan wijkt hij boven het dak uit in plaats van in
// de auto te hangen. Punt en uitkomst in beeldcoördinaten, net als de camera zelf: [x, hoogte, z] (z is de
// kaart-y), zodat de volgorde aan beide kanten gelijk is. Het dak komt uit vaultkit.js (vehicleHeight), dat
// elke soort kent: een hoge bus, een trekker of een maaidorser wijkt net zo goed uit als een auto.
export function camClearOfVehicle(x, h, z, v, marge = 0.4) {
  if (!v || !v.model || !Number.isFinite(v.x) || !Number.isFinite(v.y)) return [x, h, z];
  const halfLen = (v.model.len || 0) / 2 + marge;
  const halfWid = (v.model.wid || 0) / 2 + marge;
  const dx = x - v.x, dz = z - v.y;
  const c = Math.cos(v.angle || 0), s = Math.sin(v.angle || 0);
  const lx = dx * c + dz * s, lz = -dx * s + dz * c;
  if (Math.abs(lx) >= halfLen || Math.abs(lz) >= halfWid) return [x, h, z];
  const roof = (v.z || 0) + vehicleHeight(v) + 0.6;
  return h < roof ? [x, roof, z] : [x, h, z];
}

// S9 (kwaliteitsronde 0.70): staat de lens in een figuur (een staande cilinder met voet fy en hoogte h rond (fx, fz))? De volgcamera
// schoof bij stilstand in de metgezel (Delfzijl: in Tessa's hoofd). Een figuur trekt de camera niet naar binnen (dan pompt hij bij
// elke stap van wie naast je loopt); hij wordt verborgen zolang de lens in hem staat. Beeldcoördinaten: x, hoogte, z.
export const FIGURE_CAM_R = 0.55;
export const FIGURE_CAM_H = 2.0;
export function camInsideFigure(x, h, z, fx, fy, fz, r = FIGURE_CAM_R, hgt = FIGURE_CAM_H) {
  if (![x, h, z, fx, fy, fz].every(Number.isFinite)) return false;
  const dx = x - fx, dz = z - fz;
  return dx * dx + dz * dz < r * r && h > fy - 0.2 && h < fy + hgt;
}

// Distance along the eye->camera ray to a vertical cylinder (radius r, foot yb, top yt) around (cx, cz),
// or Infinity.
export function rayCylinder(ox, oy, oz, ux, uy, uz, len, cx, cz, r, yb, yt) {
  const fx = ox - cx, fz = oz - cz;
  const a = ux * ux + uz * uz;
  let t0 = 0, t1 = len;
  if (a < 1e-9) {
    if (fx * fx + fz * fz > r * r) return Infinity;
  } else {
    const b = fx * ux + fz * uz;
    const disc = b * b - a * (fx * fx + fz * fz - r * r);
    if (disc < 0) return Infinity;
    const sq = Math.sqrt(disc);
    t0 = Math.max(t0, (-b - sq) / a);
    t1 = Math.min(t1, (-b + sq) / a);
  }
  if (Math.abs(uy) < 1e-9) {
    if (oy < yb || oy > yt) return Infinity;
  } else {
    const s0 = (yb - oy) / uy, s1 = (yt - oy) / uy;
    t0 = Math.max(t0, Math.min(s0, s1));
    t1 = Math.min(t1, Math.max(s0, s1));
  }
  return t0 <= t1 ? t0 : Infinity;
}

// Ray/segment against an axis-aligned ellipsoid: true when the segment from o to o+d passes through it
// (or starts inside it).
export function segHitsEllipsoid(ox, oy, oz, dx, dy, dz, cx, cy, cz, rx, ry) {
  const px = (ox - cx) / rx, py = (oy - cy) / ry, pz = (oz - cz) / rx;
  const vx = dx / rx, vy = dy / ry, vz = dz / rx;
  const c = px * px + py * py + pz * pz - 1;
  if (c <= 0) return true;
  const a = vx * vx + vy * vy + vz * vz;
  if (a < 1e-12) return false;
  const b = px * vx + py * vy + pz * vz;
  const disc = b * b - a * c;
  if (disc < 0 || b > 0) return false;
  return (-b - Math.sqrt(disc)) / a <= 1;
}

// Trekkercamera (derde persoon): een voertuig met een hoog dak (trekker 2,9 m, maaidorser, vrachtwagen, ambulance) werd gevolgd met
// dezelfde camera als een auto. Zijn pivot lag onder het dak en de lens keek op het kijkpunt in de cabine: het scherm stond vol dak
// en je zag niets van de bestuurder, de motorkap of de weg erachter. Voor die voertuigen komt de pivot op dakhoogte, de baan groeit
// mee met de hoogte en het kijkpunt schuift naar voren zodat het voertuig lager in beeld staat. Personenauto's (dak tot 2,2 m),
// tweewielers, paarden, helikopters en boten krijgen exact de oude waarden: alleen een grondvoertuig boven TALL_ROOF verandert.
export const TALL_ROOF = 2.4; // m: vanaf deze daklijn (vaultkit.js vehicleHeight) krijgt een grondvoertuig de hoge-dak-camera
const CAR_ROOF_REF = 1.45; // m: de daklijn waarvoor de gewone volgcam is afgesteld
export function vehicleCamRig(v) {
  if (!v) return { scale: 1, eye: 1.3, ahead: 0 };
  const m = v.model || {};
  const heavy = heavyLoad(m); // vettruck 23-11: achter de volle tankwagen staat de camera iets verder (vehicle/heavyload.js)
  const scale = (v.isHeli ? 4.4 : v._mount === 'horse' ? 1.7
    : v.isBus ? (m.trailer ? 5.2 : Math.min(4.4, Math.max(3.2, m.len / 2.5)))
      : Math.min(3.2, Math.max(1.35, m.len / 2.4))) * (heavy ? heavy.camera : 1);
  const eye = v._mount === 'horse' ? 2.2 : 1.3 + (scale - 1) * 0.55;
  const ground = !v.isHeli && !v.isBoat && !v.isPlane && !v.isBike && !v.isScooter && v._mount !== 'horse';
  const roof = ground ? vehicleHeight(v) : 0;
  if (!(roof > TALL_ROOF)) return { scale, eye, ahead: 0 };
  // de baan minstens zo ver als het dak hoog is (roof / 1,5), de pivot op 80% van de daklijn, het kijkpunt tot 3 m vooruit
  return { scale: Math.max(scale, roof / 1.5), eye: Math.max(eye, roof * 0.8), ahead: Math.min(3, (roof - CAR_ROOF_REF) * 1.2) };
}

// De volgcamera draait mee met de koers van het voertuig. Een vliegtuig bocht rustiger in beeld (29-11, "het vliegtuig is te verwarrend"):
// de camera volgt trager (3 per seconde, een auto 5) en blijft hooguit 0,45 rad (26 graden) achter op de koers, dus de kist blijft
// bij een scherpe bocht in beeld zonder dat het beeld meekantelt. De camera rolt nooit mee; alleen de koers telt.
// S9b (camerasprongen motor en heli, kwaliteitsronde 0.70): de volgcamera dempte zijn plek in wereldruimte (controls.js
// chaseFollowLerp, 6 per seconde). Op een voertuig hing hij daardoor snelheid/6 achter (37 m/s: 6 m) en die achterstand veranderde met
// elke beeldtijd mee: de camera sprong tot 6,5 m (motor) en 23 m (heli) t.o.v. het voertuig. Nu schuift hij eerst mee met het ankerpunt
// (het oog boven het voertuig) en dempt de lerp daarna alleen nog de draai, de zoom en een botsing. Een ankerverplaatsing groter dan
// maxM (een teleport, een snee) schuift niet mee: daar beslist de snap. Geeft [dx, dy, dz] of null.
export const CARRY_MAX_M = 15;
export function anchorCarry(prev, x, y, z, maxM = CARRY_MAX_M) {
  if (!prev || !Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(z)) return null;
  const dx = x - prev.x, dy = y - prev.y, dz = z - prev.z;
  if (!Number.isFinite(dx + dy + dz) || Math.hypot(dx, dy, dz) > maxM) return null;
  return [dx, dy, dz];
}

export const PLANE_CAM_RATE = 3;
export const PLANE_CAM_MAX_LAG = 0.45;
export function followYawStep(delta, dt, v = null) {
  if (!(v && v.isPlane)) return delta * Math.min(1, dt * 5);
  const step = delta * Math.min(1, dt * PLANE_CAM_RATE);
  const rest = delta - step;
  // blijft het verschil na de stap groter dan de grens, dan haalt hij het meteen in tot de grens
  return Math.abs(rest) > PLANE_CAM_MAX_LAG ? delta - Math.sign(rest) * PLANE_CAM_MAX_LAG : step;
}
