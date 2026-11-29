// De beweging van de bal in beeld (29-11): puur, geen DOM en geen THREE (scripts/footballball_test.mjs). De sim rekent de bal uit (voetbalbal.js); dit bestand maakt er een bal van die
// er goed uitziet: hij rolt zonder te slippen (de draaiing volgt de weg die hij aflegt), een harde bal trekt een spoor, het net veert na een doelpunt en de paal trilt na een treffer.
// Samen spelen: alles volgt de balpositie die elke machine al heeft (host of momentopname); er reist niets extra.

// --- rollen -------------------------------------------------------------------------------------------------------------------

// Eén stap van de draaiing van de bal als quaternion {x,y,z,w} in wereldassen (y omhoog). v = grondsnelheid (m/s) van de bal in de wereld ({x, z}); r = straal (m).
// Een rollende bal draait om de as n x v (n omhoog) met hoeksnelheid |v| / r: het raakpunt met het gras staat dan stil (geen slippen). In de lucht draait hij op dezelfde manier door.
export function spinStep(q, v, dt, r) {
  const s = Math.hypot(v.x, v.z);
  if (!(s > 1e-4) || !Number.isFinite(s) || !(dt > 0) || !(r > 0)) return q;
  const ang = (s / r) * dt, ax = v.z / s, az = -v.x / s;   // as = (vz, 0, -vx) / |v|
  const h = Math.sin(ang / 2), c = Math.cos(ang / 2);
  const dx = ax * h, dz = az * h;
  // q = d * q  (d = [dx, 0, dz, c])
  const x = c * q.x + dx * q.w - dz * q.y, y = c * q.y + dz * q.x - dx * q.z, z = c * q.z + dz * q.w + dx * q.y, w = c * q.w - dx * q.x - dz * q.z;
  const l = Math.hypot(x, y, z, w) || 1;
  q.x = x / l; q.y = y / l; q.z = z / l; q.w = w / l;
  return q;
}
export const quatIdentity = () => ({ x: 0, y: 0, z: 0, w: 1 });
// De snelheid van het contactpunt (onderkant) van de bal: voor de test. ω = (vz, 0, -vx) / r; punt p = (0, -r, 0); v_punt = v + ω x p.
export function contactVelocity(v, r) {
  const wx = v.z / r, wz = -v.x / r, py = -r;
  return { x: v.x - wz * py, y: 0, z: v.z + wx * py };
}

// De bal aan de voet: een dribbelaar tikt de bal om en om iets voor zich uit en iets terug (het tempo volgt zijn pas). Geeft de verschuiving langs zijn looprichting in meters.
// Bij stilstaan 0; hooguit DRIBBLE_MAX, zodat de bal altijd binnen een halve meter van de voeten blijft.
export const DRIBBLE_MAX = 0.2;
export function dribbleOffset(speed, t) {
  if (!(speed > 0.3)) return 0;
  const amp = Math.min(DRIBBLE_MAX, 0.05 + 0.02 * speed), f = 0.9 + 0.32 * speed;
  return amp * (0.5 + 0.5 * Math.sin(t * f * Math.PI * 2));
}

// --- het spoor ----------------------------------------------------------------------------------------------------------------

export const TRAIL_MIN_SPEED = 13;   // m/s: pas een harde bal trekt een spoor
// Een ringbuffer met de laatste plekken van de bal (vast aantal, geen allocatie per frame). cap volgt de kwaliteitsstand (footballquality.js); 0 = geen spoor.
export function makeTrail(cap = 10) {
  const c = Math.max(0, cap | 0), m = Math.max(1, c);
  return { cap: c, x: new Float32Array(m), y: new Float32Array(m), z: new Float32Array(m), n: 0, head: 0, on: false };
}
export function trailPush(tr, x, y, z, speed) {
  if (!tr.cap) return 0;
  if (speed < TRAIL_MIN_SPEED) { tr.n = Math.max(0, tr.n - 2); tr.on = tr.n > 0; return tr.n; }   // het spoor dooft uit
  tr.head = (tr.head + 1) % tr.cap; tr.x[tr.head] = x; tr.y[tr.head] = y; tr.z[tr.head] = z; tr.n = Math.min(tr.cap, tr.n + 1); tr.on = true;
  return tr.n;
}
// Het i-de punt van nieuw (0) naar oud (n-1): { x, y, z, a (dekking 0..1, neemt af) }.
export function trailAt(tr, i, out = { x: 0, y: 0, z: 0, a: 0 }) {
  const k = (tr.head - i + tr.cap * 2) % tr.cap;
  out.x = tr.x[k]; out.y = tr.y[k]; out.z = tr.z[k]; out.a = Math.max(0, 1 - i / Math.max(1, tr.n)) * 0.55;
  return out;
}

// --- het net en de palen ------------------------------------------------------------------------------------------------------

// Een gedempte veer: na een klap met kracht `s` (0..1) uitslag A * e^(-k t) * sin(w t). Het net veert traag en wijd, de paal snel en klein.
export function makeSpring({ freq = 9, damp = 3.2, amp = 1 } = {}) { return { freq, damp, amp, a: 0, t: 99 }; }
export function springHit(sp, strength) { sp.a = Math.max(0, Math.min(1, strength)) * sp.amp; sp.t = 0; return sp; }
export function springStep(sp, dt) {
  if (sp.t > 3) return 0;
  sp.t += dt;
  if (Math.abs(sp.a * Math.exp(-sp.damp * sp.t)) < 0.002) { sp.t = 99; return 0; }
  return sp.a * Math.exp(-sp.damp * sp.t) * Math.sin(sp.freq * sp.t);
}
// Hoeveel het net uitbolt op de plek (u, v) (0..1 over de breedte en hoogte) bij een inslag op (hu, hv): een zachte bult rond de inslag.
export const netBulge = (u, v, hu, hv, radius = 0.35) => Math.max(0, 1 - Math.hypot(u - hu, v - hv) / radius);
