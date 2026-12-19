// Sim-kern (#1460, v077-b): volgafstand van het verkeer (de kern van followSpeedLimit in vehicle/traffic.js) als stap over alle auto's op
// typed arrays. Per auto: de buren uit een PointGrid, drie meetpunten per buur (zeven bij een oplegger), projectie op het eigen pad,
// en de hoogste snelheid die nog veilig achter de leider past. Dezelfde formules en drempels als het origineel.
//
// Invoer (SoA, index i = voertuig, n = aantal; alles Float64Array tenzij anders gemeld):
//   x y z angle speed halfLen halfWid driftX driftY   positie, hoek (rad), snelheid, halve lengte/breedte, drift
//   room        hazardRoom (>= 1: meer afstand bij alarmlichten)
//   decel       remvertraging van de bestuurder
//   id          Int32Array  voertuig-id
//   ignoreId    Int32Array  id dat tijdelijk genegeerd wordt (-1 = niemand); `ignoring` is al gecontroleerd tegen de tijd
//   passId      Int32Array  id dat we inhalen (-1 = geen)
//   flags       Uint16Array bitmasker: zie F_*
//   pathOff     Int32Array(n+1)  bereik van het pad van i in de pool; pathX, pathY = punten, pathS = afstand langs het pad (cumulatief, m)
// Uitvoer (Float64Array/Int32Array, lengte >= n):
//   outVmax     snelheidslimiet door de leider (Infinity = geen leider)
//   outLeader   index van de leider (-1 = geen)
//   outLeaderS  afstand langs het pad tot de leider (Infinity = geen)
//   outGap      afstand tot de leider min de lengtes (Infinity = geen)
export const F_OBSTACLE_SKIP = 1;   // boot of zinkend voertuig: nooit leider
export const F_SLOW_VEHICLE = 2;    // fiets of scooter: kleinere stopafstand
export const F_CHASE = 4;           // achtervolging: korte afstand
export const F_CHASE_DODGE = 8;     // wijkt uit voor de speler tijdens de achtervolging
export const F_CREEPING = 16;       // kruipt (file-doorbreker)
export const F_PLAYER = 32;         // bestuurder is een speler (driver === 'player')
export const F_BESIDE = 64;         // geparkeerd of zonder weg: telt als "naast het pad"
export const F_TRAILER = 128;       // opleggerlichaam: zeven meetpunten
export const F_WRECKED = 256;       // wrak
export const F_PASSING = 512;       // laneMode 'pass'

export const PATH_LEN = 45;
const PROBE_K = Float64Array.of(0, 0.8, -0.8);
const PROBE_K_LONG = Float64Array.of(0, 0.8, -0.8, 0.4, -0.4, 1, -1);

// projectie van (qx, qy) op het pad van voertuig i; schrijft naar P (s, lat, tx, ty); false = geen bruikbaar segment
const P = { s: 0, lat: 0, tx: 0, ty: 0 };
function project(S, i, qx, qy) {
  const a = S.pathOff[i], b = S.pathOff[i + 1];
  let bestI = -1, bestT = 0, bestD2 = Infinity;
  const X = S.pathX, Y = S.pathY, Sc = S.pathS;
  for (let k = a + 1; k < b; k++) {
    if (Sc[k] - Sc[k - 1] < 0.05) continue;
    const ax = X[k - 1], ay = Y[k - 1], abx = X[k] - ax, aby = Y[k] - ay;
    const l2 = abx * abx + aby * aby;
    let t = l2 > 1e-9 ? ((qx - ax) * abx + (qy - ay) * aby) / l2 : 0;
    t = t <= 0 ? 0 : t >= 1 ? 1 : t;
    const cx = ax + abx * t, cy = ay + aby * t, d2 = (qx - cx) * (qx - cx) + (qy - cy) * (qy - cy);
    if (d2 < bestD2) { bestD2 = d2; bestI = k; bestT = t; }
  }
  if (bestI < 0) return false;
  const L = Sc[bestI] - Sc[bestI - 1];
  P.s = Sc[bestI - 1] + L * bestT; P.lat = Math.sqrt(bestD2);
  P.tx = (X[bestI] - X[bestI - 1]) / L; P.ty = (Y[bestI] - Y[bestI - 1]) / L;
  return true;
}

/** Vult pathS (cumulatieve afstand) voor alle paden in de pool. */
export function fillPathS(S, n) {
  for (let i = 0; i < n; i++) {
    const a = S.pathOff[i], b = S.pathOff[i + 1];
    if (b <= a) continue;
    S.pathS[a] = 0;
    for (let k = a + 1; k < b; k++) S.pathS[k] = S.pathS[k - 1] + Math.hypot(S.pathX[k] - S.pathX[k - 1], S.pathY[k] - S.pathY[k - 1]);
  }
}

/**
 * Volgafstand voor een auto `i` tegen de kandidaten near[0..nn-1] (indexen in S). De kern van stepFollow, ook los te gebruiken met een
 * eigen kandidatenlijst (de brug in het spel pakt per aanroep een auto en zijn buren in, index 0 is de auto zelf).
 */
export function followOne(S, i, near, nn, out) {
  const R2 = (PATH_LEN + 5) * (PATH_LEN + 5);
  let vmax = Infinity, leader = -1, leaderS = Infinity, leaderGap = Infinity;
  const fl = S.flags[i];
  if (S.pathOff[i + 1] - S.pathOff[i] < 2) { out.vmax[i] = vmax; out.leader[i] = leader; out.leaderS[i] = leaderS; out.gap[i] = leaderGap; return; }
  const chase = (fl & F_CHASE) !== 0, creeping = (fl & F_CREEPING) !== 0;
  const vx = S.x[i], vy = S.y[i], vz = S.z[i], va = S.angle[i];
  const fx = Math.cos(va), fy = Math.sin(va);
  const stopGap = chase ? 1 : (fl & F_SLOW_VEHICLE) ? 0.8 : 1.8;
  const timeGap = chase ? 0.35 : 0.9;
  const vHL = S.halfLen[i], vHW = S.halfWid[i], vSpeed = S.speed[i], decel = S.decel[i];
  const corridor = vHL + 3 + Math.abs(vSpeed) * 0.8;
  const ignoring = S.ignoreId[i], passId = S.passId[i], passingMode = (fl & F_PASSING) !== 0;
  for (let ni = 0; ni < nn; ni++) {
    const o = near[ni];
    const ofl = S.flags[o];
    if (o === i || (ofl & F_OBSTACLE_SKIP) || S.id[o] === ignoring || Math.abs(S.z[o] - vz) > 3) continue;
    const oHL = S.halfLen[o], oHW = S.halfWid[o];
    if (chase && (fl & F_CHASE_DODGE) && (ofl & F_PLAYER)) continue;
    const dx = S.x[o] - vx, dy = S.y[o] - vy;
    if (dx * dx + dy * dy > R2) continue;
    const oa = S.angle[o];
    const rel = Math.cos(oa - va);
    const trailer = (ofl & F_TRAILER) !== 0;
    if (creeping && rel < 0.5 && !(ofl & F_WRECKED) && !trailer) continue;
    if (rel > 0.8 && dx * fx + dy * fy < 0) continue;
    const ofx = Math.cos(oa), ofy = Math.sin(oa);
    const reach = vHW + oHW + (rel < -0.5 ? 0.1 : 0.3);
    const passing = passingMode && S.id[o] === passId;
    const besidePath = creeping && !trailer && (ofl & F_BESIDE) !== 0;
    const probes = trailer ? PROBE_K_LONG : PROBE_K;
    let hit = false, hs = 0, hlat = 0, htx = 0, hty = 0;
    for (let ki = 0; ki < probes.length; ki++) {
      const k = probes[ki];
      const qx = S.x[o] + ofx * oHL * k, qy = S.y[o] + ofy * oHL * k;
      const fwd = (qx - vx) * fx + (qy - vy) * fy;
      if (fwd < 0.3) continue;
      if (project(S, i, qx, qy) && P.lat < reach && (!hit || P.s < hs)) { hit = true; hs = P.s; hlat = P.lat; htx = P.tx; hty = P.ty; }
      const side = Math.abs((qy - vy) * fx - (qx - vx) * fy);
      if (!passing && !besidePath && fwd < corridor && side < reach - 0.2 && (!hit || fwd < hs)) { hit = true; hs = fwd; hlat = side; htx = fx; hty = fy; }
    }
    if (!hit) continue;
    let along = (ofx * S.speed[o] + S.driftX[o]) * htx + (ofy * S.speed[o] + S.driftY[o]) * hty;
    if (along < -1) {
      if (!project(S, i, S.x[o], S.y[o]) || P.lat > vHW + oHW - 0.1) continue;
      along = 0;
    }
    const lead = Math.max(0, along);
    const gap = hs - vHL - Math.max(oHW, oHL * 0.2);
    const room = chase ? 1 : S.room[o];
    const vf = Math.max(0, Math.min(
      lead + 0.5 * (gap - stopGap * room - timeGap * room * Math.max(0, vSpeed)),
      Math.sqrt(Math.max(0, 2 * decel * (gap - stopGap * room))) + lead * 0.7,
    ));
    if (vf < vmax) { vmax = vf; leader = o; leaderS = hs; leaderGap = gap; }
  }
  out.vmax[i] = vmax; out.leader[i] = leader; out.leaderS[i] = leaderS; out.gap[i] = leaderGap;
}

/**
 * Eén stap voor auto's [0, n). `grid` is een PointGrid die al met build(x, y, n) is gevuld; `near` is een Int32Array-werkruimte (bv. 512).
 */
export function stepFollow(S, n, grid, near, out) {
  for (let i = 0; i < n; i++) {
    const nn = grid.queryRadius(near, S.x[i], S.y[i], PATH_LEN + 5);
    followOne(S, i, near, nn, out);
  }
}

/** Alloceert een lege invoer/uitvoer-set voor maximaal `cap` auto's en `pathCap` padpunten (eenmalig, daarna geen allocatie meer). */
export function makeFollowState(cap, pathCap) {
  const f = () => new Float64Array(cap);
  return {
    x: f(), y: f(), z: f(), angle: f(), speed: f(), halfLen: f(), halfWid: f(), driftX: f(), driftY: f(), room: f(), decel: f(),
    id: new Int32Array(cap), ignoreId: new Int32Array(cap).fill(-1), passId: new Int32Array(cap).fill(-1), flags: new Uint16Array(cap),
    pathOff: new Int32Array(cap + 1), pathX: new Float64Array(pathCap), pathY: new Float64Array(pathCap), pathS: new Float64Array(pathCap),
  };
}
export function makeFollowOut(cap) {
  return { vmax: new Float64Array(cap), leader: new Int32Array(cap), leaderS: new Float64Array(cap), gap: new Float64Array(cap) };
}
