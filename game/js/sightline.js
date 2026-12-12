// Zichtlijn van een filmcamera (epic #1539, #1514): één bron voor "staat er iets tussen camera en gezicht?" en "staat dit punt in beeld?".
// Puur (geen three, geen DOM): cinematics.js gebruikt het om voertuigen van de wereld tijdens een shot te verbergen, en
// scripts/lib/scene_audit.mjs gebruikt dezelfde functies om elke scène vooraf te toetsen (cutscene_regie_audit.mjs).
import { propFoot } from './cutscenemodels.js';

const rad = (d) => (d * Math.PI) / 180;

// Een doos op de kaart: { x, y, a (hoek, +x naar voren), h (voethoogte), len, wid, hgt }. Ligt (x, y, z) erin (met marge, m)?
// z weglaten telt alleen het grondvlak.
export function insideBox(b, x, y, z = null, margin = 0) {
  const dx = x - b.x, dy = y - b.y, c = Math.cos(-(b.a || 0)), s = Math.sin(-(b.a || 0));
  const lx = dx * c - dy * s, ly = dx * s + dy * c;
  if (!(Math.abs(lx) < b.len / 2 + margin && Math.abs(ly) < b.wid / 2 + margin)) return false;
  if (z == null) return true;
  const base = b.h || 0;
  return z > base - 0.05 && z < base + b.hgt + margin;
}

// de doos van een prop uit een scène ({ kind, x, y, a, h }), of null als de soort geen voetafdruk heeft
export function propBox(pr) {
  const f = propFoot(pr.kind);
  return f ? { x: pr.x, y: pr.y, a: pr.a || 0, h: pr.h || 0, len: f[0], wid: f[1], hgt: f[2] } : null;
}

// Snijdt het lijnstuk a -> b (camera naar doel, { x, y, z }) de doos? `bijDoel` m vlak voor het doel tellen niet mee (het doel hoort bij zijn
// omgeving), en een doos waar de camera of het doel zelf in staat ook niet. Geeft de afstand langs het stuk terug, of -1.
export function boxOnSightline(b, a, t, { bijDoel = 0.8, stap = 0.15, marge = 0.1, doelMarge = 0.6 } = {}) {
  const L = Math.hypot(t.x - a.x, t.y - a.y, t.z - a.z);
  if (L < 0.5) return -1;
  if (insideBox(b, a.x, a.y, null, 0.1) || insideBox(b, t.x, t.y, null, doelMarge)) return -1;
  for (let d = 0.2; d < L - bijDoel; d += stap) {
    const u = d / L;
    if (insideBox(b, a.x + (t.x - a.x) * u, a.y + (t.y - a.y) * u, a.z + (t.z - a.z) * u, marge)) return d;
  }
  return -1;
}

// Een voertuig van de wereld ({ x, y, z, angle, model: { len, wid }, isBus }) als doos
export function vehicleBox(v) {
  const m = v.model || {};
  return { x: v.x, y: v.y, a: v.angle || 0, h: v.z || 0, len: m.len || 4.5, wid: m.wid || 1.9, hgt: v.isBus ? 3.4 : (m.hgt || m.height || 1.9) };
}

// Het eerste prop van een scène dat de zichtlijn a -> t doorsnijdt: { pid, kind, at } of null. kinds: de soorten die tellen.
export function sightBlocker(props, a, t, { kinds = null, ...opts } = {}) {
  for (const [pid, pr] of Object.entries(props || {})) {
    if (!pr || pr.visible === false || (kinds && !kinds.has(pr.kind))) continue;
    const b = propBox(pr);
    if (!b) continue;
    const d = boxOnSightline(b, a, t, opts);
    if (d >= 0) return { pid, kind: pr.kind, at: d };
  }
  return null;
}

// Staat dit punt in beeld? cam: { position, lookAt, fov } (fov verticaal, graden), 16:9.
export function inFrame(cam, p, aspect = 16 / 9) {
  const c = cam.position, k = cam.lookAt;
  let fx = k.x - c.x, fy = k.y - c.y, fz = k.z - c.z;
  const fl = Math.hypot(fx, fy, fz) || 1;
  fx /= fl; fy /= fl; fz /= fl;
  let rx = fy, ry = -fx; // rechts = voor x omhoog (0, 0, 1)
  const rl = Math.hypot(rx, ry) || 1;
  rx /= rl; ry /= rl;
  const ux = ry * fz, uy = -rx * fz, uz = rx * fy - ry * fx; // omhoog = rechts x voor
  const tx = p.x - c.x, ty = p.y - c.y, tz = p.z - c.z;
  const depth = tx * fx + ty * fy + tz * fz;
  if (depth < 0.3) return false;
  const th = Math.tan(rad(cam.fov || 40) / 2);
  return Math.abs((tx * rx + ty * ry) / depth) < th * aspect * 0.98 && Math.abs((tx * ux + ty * uy + tz * uz) / depth) < th * 0.98;
}

// Welke voertuigen van de wereld staan tussen de filmcamera en het kijkpunt (of vlak voor de lens)? Parkeren of rijden maakt niet uit:
// een geparkeerde auto voor het gezicht vult het beeld net zo goed (#1514: auto's, bussen en trekkers tussen camera en cast).
// De auto van de speler en de voertuigen van de scène zelf (cineTemp) blijven staan.
export function vehiclesOnSightline(vehicles, pose, { playerVehicle = null, radius = 70, voorLens = 1.6 } = {}) {
  if (!vehicles || !pose || !pose.position || !pose.lookAt) return [];
  const c = pose.position, k = pose.lookAt;
  if (![c.x, c.y, c.z, k.x, k.y, k.z].every(Number.isFinite)) return [];
  const a = { x: c.x, y: c.y, z: c.z }, t = { x: k.x, y: k.y, z: k.z };
  const out = [];
  for (const v of vehicles) {
    if (!v || v === playerVehicle || v.wrecked || v.sinking || v.cineTemp || v.ghost || v.isBoat) continue;
    if (!Number.isFinite(v.x) || !Number.isFinite(v.y)) continue;
    if (Math.hypot(v.x - c.x, v.y - c.y) > radius) continue;
    const b = vehicleBox(v);
    // vlak voor de lens, in de kijkrichting: het vult het beeld
    const near = insideBox(b, c.x, c.y, c.z, voorLens);
    if (near || boxOnSightline(b, a, t) >= 0) out.push(v);
  }
  return out;
}

// #1515: wie praat zonder dat er een figuur van hem in de scène staat (een telefoontje, de radio)? Alleen dan een bel-kaart; een figuur die er
// wel is maar even uit beeld staat, is een regiefout die scripts/lib/scene_audit.mjs vangt, geen telefoon. De verteller heeft geen kaart.
const VERTELLER = /^(verteller|vertelstem)$/i;
export function callSource(smp, lines, t) {
  if (!smp || !smp.speaker || VERTELLER.test(smp.speaker)) return null;
  const a = smp.speakerActor && smp.actors && smp.actors[smp.speakerActor];
  if (a && a.visible !== false) return null;
  const ln = (lines || []).find((l) => l && t >= l.at && t < l.at + (l.dur ?? 2.5));
  return { name: smp.speaker, how: ln && ln.radio ? 'op de radio' : 'aan de telefoon' };
}
