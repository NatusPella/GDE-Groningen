// De uitzendcamera van de voetbalwedstrijd (29-11, wens eigenaar: "de camera mag ook meer zoals de tv"): puur, geen THREE en geen DOM (scripts/footballcam_test.mjs).
// Veldcoordinaten zoals voetbalregie.js: x dwars, y in de lengte, z hoogte. Dit bestand rekent alleen; voetbalregie.js kiest het shot, voetbal.js zet het op het scherm.
//   - tvPose: de tv-camera aan de zijlijn, hoog en wijd (28 graden hellend), kijkt naar de bal met een voorsprong in de looprichting; de zoom volgt de spreiding van de spelers
//     rond de bal (de bal en de eigen speler staan altijd in beeld, andere spelers tellen mee naarmate ze dichter bij de bal staan: een vloeiende weging, dus geen sprongen);
//   - proPose: de pro-camera achter je speler, gedraaid naar het doel van de tegenstander (de stick draait mee: stickToField);
//   - dode ballen: aftrap, vrije trap en strafschop krijgen een eigen opstelling; de herhaling een eigen shotvolgorde met slow-motion (replaySegment, replayRate);
//   - smoothDamp en stepCam: kritisch gedempt (geen overshoot, begrensde versnelling), met een harde snit als het shot wisselt;
//   - boxPose: de camera blijft binnen het stadion (boven de tribune, onder het dak, niet ver achter het doel).
// Samen spelen: de camera is lokaal per speler (elke speler kiest zijn eigen camera en eigen wisselingen); er gaat niets over het net. De stick wordt per camera naar het veld gedraaid, ook bij een gast.
import { PITCH, kl } from './voetbalrules.js';

// ---------------------------------------------------------------- de keuzes

export const VIEWS = ['tv', 'wide', 'pro', 'high'];
export const VIEW_NAMES = { tv: 'Camera: tv, zijlijn', wide: 'Camera: wijd', pro: 'Camera: pro, achter je speler', high: 'Camera: hoog overzicht' };
export const CUTS = ['uit', 'dodebal', 'uitzending'];
export const CUT_NAMES = { uit: 'Uit', dodebal: 'Bij een dode bal', uitzending: 'Tv-uitzending' };
export const DEFAULT_VIEW = 'tv';
export const DEFAULT_CUTS = 'dodebal';
export const cleanView = (v) => (VIEWS.includes(v) ? v : DEFAULT_VIEW);
export const cleanCuts = (c) => (CUTS.includes(c) ? c : DEFAULT_CUTS);
export const nextView = (v) => VIEWS[(VIEWS.indexOf(cleanView(v)) + 1) % VIEWS.length];
// De oude regiestanden (auto, speler, tv, hoog) als keuze van nu: opgeslagen voorkeuren blijven werken.
export const LEGACY_VIEW = { auto: 'pro', speler: 'pro', tv: 'wide', hoog: 'high' };
export const LEGACY_CUTS = { auto: 'dodebal', speler: 'uit', tv: 'uitzending', hoog: 'uit' };
export const viewVanModus = (m) => LEGACY_VIEW[m] || DEFAULT_VIEW;
export const cutsVanModus = (m) => LEGACY_CUTS[m] || DEFAULT_CUTS;
// Het shot dat bij een keuze hoort tijdens het spel.
export const VIEW_SHOT = { tv: 'tvvolg', wide: 'zijlijn', pro: 'speler', high: 'hoog' };

// ---------------------------------------------------------------- het stadion

const scaleOf = (sim) => (sim && sim.formaat === 'groot' ? 1.55 : 1);
const halfW = (sim) => (sim && sim.formaat === 'groot' ? 56 : PITCH.B) / 2;
const halfL = (sim) => (sim && sim.formaat === 'groot' ? 90 : PITCH.L) / 2;
// De doos waar de camera in blijft. De tribune (voetbalworld.js crowdSeats) begint 4 m naast de lijn, stijgt 0,55 m per 0,8 m tot ca. 8,7 m en eindigt 15 m naast de lijn;
// de camera mag daarachter op een brug staan (tot 23 m naast de lijn), maar nooit lager dan 2,5 m boven de tribune en nooit door het dak.
export const BOX = { standStart: 4, standSlope: 0.55 / 0.8, standTop: 8.7, clearance: 2.5, xOut: 23, yOut: 12, minZ: 1.2, roofZ: 30, roofMargin: 1.5 };
export function standHeight(x, W) {
  const a = Math.abs(x) - W;
  return a <= BOX.standStart ? 0 : Math.min(BOX.standTop, 1 + BOX.standSlope * (a - BOX.standStart));
}
export function stadiumBox(sim) {
  const W = halfW(sim), H = halfL(sim);
  return { W, H, xMax: W + BOX.xOut, yMax: H + BOX.yOut, roofZ: BOX.roofZ };
}
// Het punt in de doos zetten (kleinste verplaatsing); `clamped` zegt of er iets verschoof.
export function clampPoint(p, box) {
  const x = kl(p.x, -box.xMax, box.xMax), y = kl(p.y, -box.yMax, box.yMax);
  const lo = Math.max(BOX.minZ, Math.abs(x) > box.W + BOX.standStart - 1 ? standHeight(x, box.W) + BOX.clearance : 0);
  const z = kl(p.z, lo, box.roofZ - BOX.roofMargin);
  return { x, y, z, clamped: x !== p.x || y !== p.y || z !== p.z };
}

// ---------------------------------------------------------------- kritisch gedempt

// De kritisch gedempte veer (zoals SmoothDamp): geen overshoot, de snelheid blijft continu. Geeft [nieuwe waarde, nieuwe snelheid].
export function smoothDamp(cur, target, vel, smoothTime, dt, maxSpeed = Infinity) {
  const st = Math.max(1e-4, smoothTime), omega = 2 / st, x = omega * dt;
  const e = 1 / (1 + x + 0.48 * x * x + 0.235 * x * x * x);
  const maxChange = maxSpeed * st;
  const change = kl(cur - target, -maxChange, maxChange);
  const tgt = cur - change;
  const tmp = (vel + omega * change) * dt;
  const nv = (vel - omega * tmp) * e, out = tgt + (change + tmp) * e;
  return [out, nv];
}
const CH = ['px', 'py', 'pz', 'ax', 'ay', 'az', 'fov'];
export const SMOOTH = {                                   // seconden per shot: [positie, kijkpunt, beeldhoek]
  tvvolg: [0.75, 0.45, 0.9], tvtegen: [0.75, 0.45, 0.9], zijlijn: [0.8, 0.5, 0.9], hoog: [0.7, 0.45, 0.8], speler: [0.55, 0.3, 0.6], breed: [1, 0.6, 1],
  doel: [0.5, 0.3, 0.5], viering: [0.9, 0.5, 0.8], hoek: [0.6, 0.35, 0.6], kaart: [0.7, 0.4, 0.6], aftrap: [1.1, 0.7, 1], vrij: [0.55, 0.3, 0.5], strafschop: [0.6, 0.3, 0.5],
};
export const makeCamState = () => ({ init: false, v: { px: 0, py: 0, pz: 0, ax: 0, ay: 0, az: 0, fov: 0 }, px: 0, py: 0, pz: 0, ax: 0, ay: 0, az: 0, fov: 50 });
export const poseOf = (st) => ({ pos: { x: st.px, y: st.py, z: st.pz }, at: { x: st.ax, y: st.ay, z: st.az }, fov: st.fov });
// Een stap naar de gewenste stand { pos, at, fov }. `cut` (of de eerste stap) zet de camera meteen op de stand: een harde snit is een bedoelde snit.
export function stepCam(st, goal, dt, shot = 'tvvolg', cut = false) {
  const g = { px: goal.pos.x, py: goal.pos.y, pz: goal.pos.z, ax: goal.at.x, ay: goal.at.y, az: goal.at.z, fov: goal.fov };
  if (cut || !st.init) {
    for (const k of CH) { st[k] = g[k]; st.v[k] = 0; }
    st.init = true;
  } else {
    const [sp, sa, sf] = SMOOTH[shot] || SMOOTH.tvvolg, h = Math.min(dt, 0.1), n = Math.max(1, Math.ceil(h / 0.02)), sub = h / n;
    for (let i = 0; i < n; i++) for (const k of CH) {
      const s = k[0] === 'p' ? sp : k[0] === 'a' ? sa : sf;
      [st[k], st.v[k]] = smoothDamp(st[k], g[k], st.v[k], s, sub, k === 'fov' ? 60 : 45);
    }
  }
  return poseOf(st);
}
// De stand in de doos houden (positie); het kijkpunt mag niet onder de grond.
export function boxPose(pose, box) {
  const p = clampPoint(pose.pos, box);
  return { pos: { x: p.x, y: p.y, z: p.z }, at: { x: pose.at.x, y: pose.at.y, z: Math.max(0, pose.at.z) }, fov: pose.fov };
}

// ---------------------------------------------------------------- projectie (voor de beeldcontrole)

const dot = (a, b) => a.x * b.x + a.y * b.y + a.z * b.z;
const cross = (a, b) => ({ x: a.y * b.z - a.z * b.y, y: a.z * b.x - a.x * b.z, z: a.x * b.y - a.y * b.x });
const norm3 = (a) => { const l = Math.hypot(a.x, a.y, a.z) || 1; return { x: a.x / l, y: a.y / l, z: a.z / l }; };
export function project(pose, aspect, p) {
  const f = norm3({ x: pose.at.x - pose.pos.x, y: pose.at.y - pose.pos.y, z: pose.at.z - pose.pos.z });
  const r = norm3(cross(f, { x: 0, y: 0, z: 1 })), u = cross(r, f);
  const d = { x: p.x - pose.pos.x, y: p.y - pose.pos.y, z: (p.z || 0) - pose.pos.z };
  const zc = dot(d, f), tv = Math.tan((pose.fov * Math.PI) / 360), th = tv * aspect;
  if (zc <= 0.01) return { x: Infinity, y: Infinity, zc };
  return { x: dot(d, r) / (zc * th), y: dot(d, u) / (zc * tv), zc };
}
export const inFrame = (pose, aspect, pts, margin = 0.96) => pts.every((p) => { const q = project(pose, aspect, p); return Math.abs(q.x) <= margin && Math.abs(q.y) <= margin; });
// Hoeveel te groot de stand is voor deze punten (> 1: een punt valt buiten het beeld).
function overshoot(pose, aspect, pts, margin) {
  let s = 0;
  for (const p of pts) { const q = project(pose, aspect, p); s = Math.max(s, Math.abs(q.x) / margin, Math.abs(q.y) / margin); }
  return s;
}

// ---------------------------------------------------------------- de tv-camera

export const TV = { pitch: 28, fovMin: 36, fovMax: 76, fovStart: 42, margin: 0.9, near: 15, far: 28, leadS: 0.5, leadMax: 9 };
// De punten die in beeld moeten: de bal en de eigen speler altijd; de anderen vloeiend naarmate ze dichter bij de bal staan (gewicht 1 binnen `near`, 0 voorbij `far`).
export function framePoints(sim, eigenId = -1) {
  const sc = scaleOf(sim), b = sim.bal, near = TV.near * sc, far = TV.far * sc;
  const pts = [{ x: b.x, y: b.y, z: Math.max(0.2, b.z || 0), w: 1, kind: 'bal' }];
  for (const p of sim.spelers) {
    if (p.rood || p.weg) continue;
    const d = Math.hypot(p.x - b.x, p.y - b.y), me = p.id === eigenId;
    const w = me ? 1 : kl(1 - (d - near) / (far - near), 0, 1);
    if (w <= 0) continue;
    pts.push({ x: b.x + (p.x - b.x) * w, y: b.y + (p.y - b.y) * w, z: 1.0, w, kind: me ? 'ik' : 'speler' });
  }
  return pts;
}
// Het kijkpunt: de bal met een voorsprong in zijn looprichting (de camera is er net voor), een beetje naar het zwaartepunt van de nabije spelers.
// `vel`: de gefilterde balsnelheid (leadStep); een schop verspringt de ruwe snelheid in een tik en dat zou de camera laten rukken.
export function tvFocus(sim, pts, vel = null) {
  const sc = scaleOf(sim), b = sim.bal;
  let lx = (vel ? vel.x : b.vx || 0) * TV.leadS, ly = (vel ? vel.y : b.vy || 0) * TV.leadS;
  const ll = Math.hypot(lx, ly), max = TV.leadMax * sc;
  if (ll > max) { lx *= max / ll; ly *= max / ll; }
  let sx = 0, sy = 0, sw = 0;
  for (const q of pts) { const w = q.kind === 'bal' ? 2 : q.w; sx += q.x * w; sy += q.y * w; sw += w; }
  const cx = sx / sw, cy = sy / sw;
  return { x: b.x + lx * 0.5 + (cx - b.x) * 0.3, y: b.y + ly + (cy - b.y) * 0.3 };
}
// Het filter voor de voorsprong: de balsnelheid kritisch gedempt (0,4 s). Eén per camera; leadStep(st, bal, dt) geeft { x, y }.
export const makeLead = () => ({ x: 0, y: 0, vx: 0, vy: 0 });
export function leadStep(st, bal, dt) {
  const h = Math.min(dt, 0.1);
  [st.x, st.vx] = smoothDamp(st.x, bal.vx || 0, st.vx, 0.4, h);
  [st.y, st.vy] = smoothDamp(st.y, bal.vy || 0, st.vy, 0.4, h);
  return { x: st.x, y: st.y };
}
// De tv-camera. side: +1 aan de gewone zijlijn, -1 aan de overkant (herhaling). aspect: breedte door hoogte van het beeld.
export function tvPose(sim, { eigenId = -1, aspect = 16 / 9, side = 1, vel = null } = {}) {
  const sc = scaleOf(sim), box = stadiumBox(sim), pts = framePoints(sim, eigenId), foc = tvFocus(sim, pts, vel);
  const phi = (TV.pitch * Math.PI) / 180, atX = kl(foc.x, -box.W, box.W) * 0.6;
  let halfY = 4 * sc, lo = Infinity, hi = -Infinity;
  for (const q of pts) { halfY = Math.max(halfY, Math.abs(q.y - foc.y)); lo = Math.min(lo, q.y); hi = Math.max(hi, q.y); }
  const tanH = Math.tan((TV.fovStart * Math.PI) / 360) * aspect;
  const D0 = kl((halfY * 1.1) / tanH, sc > 1 ? 30 : 22, 80);
  // Eén aanloop met het kijkpunt op de bal (met voorsprong): zo nodig wijder en verder weg. Past het dan niet (de bal en jij ver uit elkaar, de doos houdt de camera dichtbij),
  // dan schuift het kijkpunt vloeiend op naar het midden van wat in beeld moet (k, zacht tussen 0 en 1: geen sprong).
  const fit = (atY) => {
    const at = { x: atX, y: atY, z: 0.7 };
    const make = (d, fov) => {
      const p = clampPoint({ x: at.x + side * Math.cos(phi) * d, y: at.y * 0.9, z: Math.sin(phi) * d + at.z }, box);
      return { pos: { x: p.x, y: p.y, z: p.z }, at: { ...at }, fov };
    };
    let D = D0, fov = TV.fovStart, pose = make(D, fov), s = 0;
    for (let i = 0; i < 12; i++) {
      s = overshoot(pose, aspect, pts, TV.margin);
      if (s <= 1) break;
      if (fov < TV.fovMax) fov = Math.min(TV.fovMax, (Math.atan(Math.tan((fov * Math.PI) / 360) * s) * 360) / Math.PI);
      else D = Math.min(90, D * Math.min(s, 1.4));
      pose = make(D, fov);
    }
    return { pose, s };
  };
  const A = fit(foc.y);
  const k = kl((A.s - 1) / 0.5, 0, 1), kk = k * k * (3 - 2 * k);
  return kk > 0 ? fit(foc.y + ((hi + lo) / 2 - foc.y) * kk).pose : A.pose;
}

// ---------------------------------------------------------------- de pro-camera

// Achter je speler (of de bal), gedraaid naar het doel van de tegenstander: de kijkrichting volgt de lijn naar het doel, hoogstens 32 graden van de lengteas.
export function proPose(sim, eigenId = -1) {
  const sc = scaleOf(sim), H = halfL(sim), W = halfW(sim);
  const b = sim.bal, me = eigenId >= 0 ? sim.spelers[eigenId] : null;
  const fx = me ? b.x * 0.6 + me.x * 0.4 : b.x, fy = me ? b.y * 0.7 + me.y * 0.3 : b.y;
  const ang = Math.atan2(-fx, Math.max(6, H - fy));
  const yaw = kl(ang * 0.8, -0.56, 0.56);
  const fwd = { x: Math.sin(yaw), y: Math.cos(yaw) };
  const back = 13.5 * sc, up = 10.5 * sc;
  return {
    pos: { x: fx - fwd.x * back, y: fy - fwd.y * back, z: up },
    at: { x: kl(fx + fwd.x * 6 * sc, -W, W), y: kl(fy + fwd.y * 6 * sc, -H, H), z: 0.5 },
    fov: sim.formaat === 'groot' ? 60 : 56,
  };
}

// ---------------------------------------------------------------- dode ballen

// De aftrap: een tv-overzicht vanaf het midden van de zijlijn, hoog genoeg voor beide helften.
export function kickoffPose(sim, t = 0) {
  const sc = scaleOf(sim), W = halfW(sim);
  return { pos: { x: W + 17 * sc, y: Math.sin(t * 0.15) * 3 * sc, z: 15.5 * sc }, at: { x: 0, y: 0, z: 0 }, fov: 58 };
}
// De vrije trap: laag achter de bal op de lijn naar het doel.
export function freeKickPose(sim) {
  const sc = scaleOf(sim), H = halfL(sim), b = sim.bal, gy = (b.y >= 0 ? 1 : -1) * H;
  const dx = -b.x, dy = gy - b.y, l = Math.hypot(dx, dy) || 1, ux = dx / l, uy = dy / l;
  return { pos: { x: b.x - ux * 8 * sc + 1.2, y: b.y - uy * 8 * sc, z: 3.6 * sc }, at: { x: b.x + ux * l * 0.45, y: b.y + uy * l * 0.45, z: 1.4 }, fov: 46 };
}
// De strafschop: over de schouder van de nemer, de keeper en het doel in beeld.
export function penaltyPose(sim) {
  const H = halfL(sim), b = sim.bal, sy = b.y >= 0 ? 1 : -1, sc = scaleOf(sim);
  return { pos: { x: b.x + 1.6, y: b.y - sy * 5.5 * sc, z: 2.5 }, at: { x: 0, y: sy * (H - 0.3), z: 1.15 }, fov: 44 };
}

// ---------------------------------------------------------------- de herhaling

// Een herhaling kijkt vanaf een andere hoek dan het spel: de overkant van het veld, dan achter het doel voor de afwerking, dan de jubel van de maker. frac: 0 tot 1 in de opname.
export function replaySegment(frac) {
  return frac < 0.52 ? 'tvtegen' : frac < 0.86 ? 'doel' : 'viering';
}
// De afspeelsnelheid: rustig begin, vertraagd bij de afwerking (slow-motion), aan het eind weer wat sneller. Zacht tussen de stappen (geen sprong).
export function replayRate(frac) {
  const s = (a, b, x) => { const t = kl((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  return 0.85 - 0.4 * s(0.4, 0.55, frac) + 0.15 * s(0.8, 0.95, frac);
}
// De duur van een herhaling op de klok (seconden) voor een opname van `duur` seconden.
export function replayWallTime(duur, n = 200) {
  let t = 0;
  for (let i = 0; i < n; i++) t += (duur / n) / replayRate((i + 0.5) / n);
  return t;
}

// ---------------------------------------------------------------- de stick draait mee met de camera

// De kijkrichting van de camera over het veld (genormeerd) uit de stand.
export function forwardOf(pose) {
  const x = pose.at.x - pose.pos.x, y = pose.at.y - pose.pos.y, l = Math.hypot(x, y);
  return l > 1e-6 ? { x: x / l, y: y / l } : { x: 0, y: 1 };
}
// Stick (mx rechts, my omlaag, zoals leesInvoer) naar de stick die de sim verwacht: omhoog is van de camera af. De sim draait de stick van team 1 zelf om (voetbalmatch.js humanIntent),
// dus voor team 1 gaat de omgekeerde richting naar binnen. Bij kijkrichting +y en team 0 is dit de identiteit: de oude besturing blijft precies zoals ze was.
export function stickToField(fwd, mx, my, team = 0) {
  const dx = Number.isFinite(mx) ? mx : 0, dy = Number.isFinite(my) ? -my : 0;
  const fx = dx * fwd.y + dy * fwd.x, fy = -dx * fwd.x + dy * fwd.y;
  const s = team === 1 ? -1 : 1;
  return { mx: s * fx + 0, my: -s * fy + 0 };
}
