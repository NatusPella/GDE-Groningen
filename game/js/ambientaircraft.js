// Ambient luchtverkeer (29-11): kleine propellerkisten en een enkel regionaal toestel bij Groningen Airport Eelde (taxi, start, rondje, nadering,
// landing, uitrollen), jets op grote hoogte met een condensspoor boven de stad en zweefvliegtuigen bij schoon weer. Alleen sfeer: puur visueel,
// geen botsing met speler of voertuigen. De trauma-heli en de ballonnen staan al in skyprops.js; dit bestand voegt daar niets aan toe.
//
// PUUR en DETERMINISTISCH (zoals ambienttrains.js): een 'sortie' (een vlucht) volgt uit (anker, dagnummer, wereldtijd) en niets anders. Host en gast
// rekenen dezelfde toestellen op dezelfde plek uit, er gaat geen bericht over het netwerk. Wereldtijd = de spelklok in echte seconden binnen de dag
// (klokNaSeconden; een speldag is 1440 s). Elke sortie is een vast pad (rechte stukken en bogen, hoogte en snelheid per stuk, geen fysica): de
// stand op tijd tau is een opzoeking in dat pad. Positie en snelheid zijn daardoor continu, en pitch en rol volgen uit de helling en de bocht.
// Hoogte: alles dat niet op de baan of in de aan- en uitvliegstrook van de baan zit, vliegt op minstens MIN_AGL_M boven de grond.
// Tests: scripts/ambient_aircraft_test.mjs.
import { klokNaSeconden, DAG_S } from './ambienttrains.js';

export { DAG_S };
export const MIN_AGL_M = 150;       // m: buiten de baan en haar aan- en uitvliegstrook vliegt niets lager
export const STRIP_CORRIDOR_M = 70; // m: halve breedte van de strook waarin een toestel mag klimmen en dalen
export const STRIP_REACH_M = 3500;  // m: zo ver voor en achter de baan geldt die strook
export const VIS_PROP_M = 4500;     // m: een kist bestaat alleen binnen deze afstand van de speler
export const VIS_JET_M = 9000;
export const MAX_AT_ONCE = { laag: 1, middel: 2, hoog: 3 };
const G = 9.81;
const STEP = 14;                    // m: afstand tussen twee punten van een pad

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const smooth = (x) => { const t = clamp(x, 0, 1); return t * t * (3 - 2 * t); };

// kleine, vaste hasj (FNV-1a) naar [0, 1)
export function hash01(tekst) {
  let h = 2166136261;
  for (let i = 0; i < tekst.length; i++) { h ^= tekst.charCodeAt(i); h = Math.imul(h, 16777619); }
  h ^= h >>> 15; h = Math.imul(h, 2246822507); h ^= h >>> 13;
  return ((h >>> 0) % 1000003) / 1000003;
}

// -- de toestellen ----------------------------------------------------------------------------------------------------------------------
// vr: snelheid waarop de neus omhoog gaat; vtd: snelheid bij het neerzetten; verzonnen kleurstellingen, geen echte maatschappijen of registraties
export const CRAFT = {
  prop: { vr: 32, vclimb: 44, vcruise: 46, vfinal: 38, vtd: 30, turnR: 430, climbSlope: 0.105, scale: 1, len: 8, wid: 10.6, maxSpeed: 70, vis: VIS_PROP_M, engine: true },
  regional: { vr: 50, vclimb: 74, vcruise: 92, vfinal: 62, vtd: 50, turnR: 1900, climbSlope: 0.12, scale: 1.7, len: 13.6, wid: 18, maxSpeed: 130, vis: VIS_PROP_M, engine: true },
  jet: { vcruise: 185, scale: 3.4, len: 23, wid: 36, maxSpeed: 250, vis: VIS_JET_M, engine: false },
  glider: { vcruise: 27, scale: 0.9, wingStretch: 2.1, len: 7, wid: 22, maxSpeed: 60, vis: VIS_PROP_M, engine: false },
};
export const LIVERIES = {
  prop: [['#e9e4d3', '#d2552b'], ['#f2efe6', '#2f6fb0'], ['#e8d9a6', '#3b7a4a'], ['#d9e6ee', '#c23b2e']],
  regional: [['#f4f4f0', '#1f4f8f'], ['#eef1f4', '#e0a020'], ['#f0ece2', '#6b3a8a']],
  jet: [['#f6f6f4', '#2b5c9e'], ['#f1f1ee', '#c23b2e'], ['#fafaf8', '#1e8c7a']],
  glider: [['#fbfbf8', '#c23b2e'], ['#f4f4f0', '#e0a020']],
};
const pick = (arr, r) => arr[Math.min(arr.length - 1, Math.floor(r * arr.length))];

// -- een pad opbouwen -------------------------------------------------------------------------------------------------------------------
// Punt: x, y, z (absoluut), h (koers), v (grondsnelheid), t (s), ph (stuk), k (kromming, rad/m).
function builder(x, y, z, h, ph = 'taxi') {
  const pts = [{ x, y, z, h, v: 0, t: 0, ph, k: 0 }];
  const last = () => pts[pts.length - 1];
  // n stappen over len meter; vf(f) en zf(f) geven snelheid en hoogte op f in 0..1; k = kromming
  function run(len, k, o) {
    const n = Math.max(1, Math.ceil(len / (k ? Math.min(STEP, 0.12 / Math.abs(k)) : STEP)));
    const ds = len / n;
    const p0 = last();
    const vf = typeof o.v === 'function' ? o.v : ((a, b) => (f) => a + (b - a) * f)(p0.v, o.v);
    const zf = typeof o.z === 'function' ? o.z : ((a, b) => (f) => a + (b - a) * f)(p0.z, o.z === undefined ? p0.z : o.z);
    for (let i = 1; i <= n; i++) {
      const f = i / n, p = last();
      const hm = p.h + k * ds * 0.5;
      const v = Math.max(0, vf(f));
      const dt = (p.v + v) > 1e-6 ? (2 * ds) / (p.v + v) : 0;
      pts.push({ x: p.x + Math.cos(hm) * ds, y: p.y + Math.sin(hm) * ds, z: zf(f), h: p.h + k * ds, v, t: p.t + dt, ph: o.ph, k });
    }
  }
  return {
    pts,
    straight(len, o) { run(len, 0, o); return this; },
    // angle > 0: naar links (de koers neemt toe, zoals in het spel)
    arc(angle, R, o) { run(Math.abs(angle) * R, Math.sign(angle) / R, o); return this; },
    hold(sec, ph) { const p = last(); pts.push({ ...p, v: 0, t: p.t + sec, ph, k: 0 }); return this; },
    end: last,
  };
}

const GROUND_PH = new Set(['taxi', 'hold', 'roll', 'rollout', 'taxioff']);
// stukken waarin het gestel in de romp zit (boven 20 m): na de start tot het keerpunt van het dalen
const GEAR_UP_PH = new Set(['climb', 'crosswind', 'downwind', 'depart', 'cruise', 'orbit', 'inbound']);

// Rondt een pad af: hoogte boven de grond, pitch uit de helling, rol uit de bocht (beide uitgesmeerd over ca. 3 s), gestel en grondvlag.
function finish(b, gz, spec) {
  const pts = b.pts;
  const n = pts.length;
  const s = new Array(n); s[0] = 0;
  for (let i = 1; i < n; i++) s[i] = s[i - 1] + Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y);
  const rawPitch = new Array(n), rawRoll = new Array(n);
  for (let i = 0; i < n; i++) {
    const a = Math.max(0, i - 1), c = Math.min(n - 1, i + 1);
    const ds = s[c] - s[a];
    const air = !GROUND_PH.has(pts[i].ph);
    rawPitch[i] = ds > 0 && air ? Math.atan2(pts[c].z - pts[a].z, ds) : 0;
    rawRoll[i] = air ? Math.atan((pts[i].v * pts[i].v * pts[i].k) / G) : 0;
  }
  // de rotatie: de neus gaat omhoog over het laatste deel van de startrol
  let rollEnd = -1, rollStart = -1;
  for (let i = 0; i < n; i++) if (pts[i].ph === 'roll') { if (rollStart < 0) rollStart = i; rollEnd = i; }
  if (rollEnd > rollStart) for (let i = rollStart; i <= rollEnd; i++) rawPitch[i] = 0.12 * smooth((i - rollStart) / (rollEnd - rollStart) * 1.25 - 0.25);
  const WIN = 3;   // s
  const out = pts.map((p, i) => {
    let sp = 0, sr = 0, w = 0;
    for (let j = i; j >= 0 && p.t - pts[j].t <= WIN; j--) { sp += rawPitch[j]; sr += rawRoll[j]; w++; }
    for (let j = i + 1; j < n && pts[j].t - p.t <= WIN; j++) { sp += rawPitch[j]; sr += rawRoll[j]; w++; }
    const ground = GROUND_PH.has(p.ph);
    const agl = ground ? 0 : Math.max(0, p.z - gz);
    return {
      x: p.x, y: p.y, z: ground ? gz : p.z, h: p.h, v: p.v, t: p.t, ph: p.ph, agl,
      pitch: ground && p.ph !== 'roll' ? 0 : sp / w, roll: ground ? 0 : clamp(sr / w, -0.5, 0.5),
      onGround: ground, gear: !(GEAR_UP_PH.has(p.ph) && agl > 20),
    };
  });
  // het niveau waar het dalen en klimmen stopt: het gestel gaat in vlak na de start en uit voor het laatste stuk
  return { pts: out, dur: out[n - 1].t, spec, s };
}

// -- de baan: lokale coördinaten (u langs de baan vanaf de drempel, w opzij naar de kant van het rondje) ------------------------------------
function frame(rwy, dir, side) {
  // dir +1: van het begin naar het eind van de strip, -1: omgekeerd
  const L = rwy.length;
  const H0 = rwy.heading;
  const ox = dir > 0 ? rwy.x : rwy.x + Math.cos(H0) * L, oy = dir > 0 ? rwy.y : rwy.y + Math.sin(H0) * L;
  const H = dir > 0 ? H0 : H0 + Math.PI;
  const a = [Math.cos(H), Math.sin(H)], nn = [-Math.sin(H), Math.cos(H)];
  return {
    H, L, side, width: rwy.width || 34,
    P: (u, w) => ({ x: ox + a[0] * u + nn[0] * side * w, y: oy + a[1] * u + nn[1] * side * w }),
    // koers van de +w richting
    Hw: H + side * Math.PI / 2,
    // lokale (u, w) van een punt
    local: (x, y) => ({ u: (x - ox) * a[0] + (y - oy) * a[1], w: ((x - ox) * nn[0] + (y - oy) * nn[1]) * side }),
  };
}

const APRON_W = 70, APRON_U = -50, TAXI_R = 25;

// taxi vanaf het platform naar de drempel, stilstaan, startrol, loskomen en klimmen tot u = climbTo
function takeoffPath(fr, c, gz, climbTo, ph1) {
  const A = fr.P(APRON_U, -APRON_W);
  const b = builder(A.x, A.y, gz, fr.Hw, 'taxi');
  b.straight(APRON_W - TAXI_R, { ph: 'taxi', v: (f) => 5 * Math.min(1, f * 6 + 0.1) });   // het platform op: eerst in een rechte lijn naar de baan
  b.arc(-fr.side * Math.PI / 2, TAXI_R, { ph: 'taxi', v: 4.5 });
  const e = b.end();
  const cur = fr.local(e.x, e.y);
  b.straight(Math.max(1, -cur.u), { ph: 'taxi', v: (f) => 4.5 * (1 - f) });
  b.hold(3.5, 'hold');
  const roll = clamp(fr.L * 0.72, 160, 520);
  b.straight(roll, { ph: 'roll', v: (f) => c.vr * Math.sqrt(f), z: gz });
  const climbLen = Math.max(400, climbTo - roll);
  const zTop = gz + MIN_AGL_M + 20;
  b.straight(climbLen, { ph: ph1 || 'climb', v: c.vclimb, z: (f) => gz + 0.2 + (zTop - gz - 0.2) * f });
  return { b, roll, zTop };
}

// landen: vanaf u = -Lf op de verlengde middenlijn (koers H), neerzetten, uitrollen, van de baan af en naar het platform
function landingPath(b, fr, c, gz, Lf) {
  const gl = 0.052;                         // glijpad, ca. 3 graden
  const uf = -200, hf = 10;                 // begin van de uitvlakking: 200 m voor de drempel op 10 m
  const utd = clamp(fr.L * 0.2, 60, 150);   // neerzetten
  const hTd = 0;
  const hAt = (u) => {
    if (u <= uf) return hf + gl * (uf - u);
    // Hermite van (uf, hf, helling -gl) naar (utd, 0, helling -0.012)
    const w = utd - uf, t = (u - uf) / w;
    const h00 = 2 * t ** 3 - 3 * t ** 2 + 1, h10 = t ** 3 - 2 * t ** 2 + t, h01 = -2 * t ** 3 + 3 * t ** 2, h11 = t ** 3 - t ** 2;
    return Math.max(0, h00 * hf + h10 * w * -gl + h01 * hTd + h11 * w * -0.012);
  };
  const cur = fr.local(b.end().x, b.end().y);
  const final = (u0, u1, v0, v1, ph) => b.straight(u1 - u0, { ph, v: (f) => v0 + (v1 - v0) * f, z: (f) => gz + hAt(u0 + (u1 - u0) * f) });
  final(cur.u, uf, c.vfinal, c.vfinal * 0.96, 'final');
  final(uf, utd, c.vfinal * 0.96, c.vtd, 'flare');
  const exitU = Math.min(fr.L * 0.86, utd + 330);
  b.straight(exitU - utd, { ph: 'rollout', v: (f) => c.vtd + (7 - c.vtd) * f, z: gz });
  b.arc(-fr.side * Math.PI / 2, TAXI_R, { ph: 'taxioff', v: 6, z: gz });
  b.straight(APRON_W - TAXI_R, { ph: 'taxioff', v: (f) => 6 * (1 - f) });
  return { utd, uf, gl };
}

// de verschillende vluchten ---------------------------------------------------------------------------------------------------------------

// rondje: taxi, start, links- of rechtsom de baan rond, landing, uitrollen, taxi
function circuitPath(fr, c, gz, seed) {
  const R = c.turnR, Lf = 2950 + Math.floor(seed * 4) * 100, C = 150 + Math.floor(seed * 5) * 40;
  const climbTo = 1950;
  const { b, zTop } = takeoffPath(fr, c, gz, climbTo, 'climb');
  const sg = fr.side;                       // het rondje draait naar de kant van het +w
  const zDown = gz + 300;
  b.arc(sg * Math.PI / 2, R, { ph: 'crosswind', v: c.vcruise, z: (f) => zTop + (gz + 250 - zTop) * f });
  b.straight(C, { ph: 'crosswind', v: c.vcruise, z: (f) => gz + 250 + (zDown - gz - 250) * f });
  b.arc(sg * Math.PI / 2, R, { ph: 'downwind', v: c.vcruise, z: zDown });
  // downwind tot u = -Lf (daar begint de basisbocht; de einddraai van de basis komt op u = -Lf - R uit)
  const e = b.end(), loc = fr.local(e.x, e.y);
  b.straight(Math.max(50, loc.u + Lf), { ph: 'downwind', v: c.vcruise, z: zDown });
  const zFinal = gz + 10 + 0.052 * (Lf - 200);
  const arcLen = R * Math.PI / 2, baseLen = Math.max(30, C);
  const tot = 2 * arcLen + baseLen;
  const zAt = (d) => zDown + (zFinal - zDown) * (d / tot);
  b.arc(sg * Math.PI / 2, R, { ph: 'base', v: (f) => c.vcruise + (c.vfinal + 6 - c.vcruise) * f, z: (f) => zAt(arcLen * f) });
  b.straight(baseLen, { ph: 'base', v: c.vfinal + 6, z: (f) => zAt(arcLen + baseLen * f) });
  b.arc(sg * Math.PI / 2, R, { ph: 'base', v: (f) => c.vfinal + 6 - 6 * f, z: (f) => zAt(arcLen + baseLen + arcLen * f) });
  landingPath(b, fr, c, gz, Lf);
  return finish(b, gz, c);
}

// vertrek: taxi, start, rechtdoor klimmen, een bocht naar het vertrekpunt en weg tot over de rand van het beeld
function departurePath(fr, c, gz, seed) {
  const { b, zTop } = takeoffPath(fr, c, gz, c === CRAFT.prop ? 2000 : 2700, 'climb');
  const turn = (seed < 0.5 ? -1 : 1) * (0.35 + 0.9 * hash01(`bocht${seed}`)) * Math.PI / 1.1;   // tot ca. 100 graden naar links of rechts
  const sl = c === CRAFT.prop ? 0.075 : 0.085;                                                    // klimhelling na de eerste klim
  const arcLen = Math.abs(turn) * c.turnR, farLen = 6500;
  const z1 = zTop + sl * arcLen;
  b.arc(turn, c.turnR, { ph: 'depart', v: c.vcruise, z: (f) => zTop + (z1 - zTop) * f });
  b.straight(farLen, { ph: 'depart', v: c.vcruise, z: (f) => z1 + sl * farLen * f * (0.7 + 0.3 * seed) });
  return finish(b, gz, c);
}

// aankomst: van de rand van het beeld in een S-bocht naar de middenlijn, dalen, landen, uitrollen, taxi
function arrivalPath(fr, c, gz, seed) {
  const R = c.turnR, Lf = c === CRAFT.prop ? 2950 : 3300;
  const w0 = 380 + seed * 500;
  const th = Math.acos(clamp(1 - w0 / (2 * R), -1, 1));
  // de S-bocht is 2*R*sin(th) lang; de rest is recht stuk
  const sLen = 2 * R * Math.sin(th);
  const inLen = 9000;
  const zFinal = gz + 10 + 0.052 * (Lf - 200);
  const zIn = gz + (c === CRAFT.prop ? 520 : 900);
  const S = fr.P(-Lf - sLen - inLen, w0);
  const b = builder(S.x, S.y, zIn, fr.H, 'inbound');
  b.pts[0].v = c.vcruise;
  b.straight(inLen, { ph: 'inbound', v: c.vcruise, z: (f) => zIn + (zIn - 80 - zIn) * f * 0.5 });
  const zA = zIn - 40;
  b.arc(-fr.side * th, R, { ph: 'base', v: (f) => c.vcruise + (c.vfinal + 8 - c.vcruise) * f, z: (f) => zA + (zFinal - zA) * 0.5 * f });
  b.arc(fr.side * th, R, { ph: 'base', v: (f) => c.vfinal + 8 - 8 * f, z: (f) => zA + (zFinal - zA) * (0.5 + 0.5 * f) });
  // het eindstuk tot u = -Lf (de uitlijning is op het eind van de boog ruim op een paar graden na gelijk)
  const e = b.end(), loc = fr.local(e.x, e.y);
  if (loc.u < -Lf - 1) b.straight(-Lf - loc.u, { ph: 'base', v: c.vfinal, z: zFinal });
  landingPath(b, fr, c, gz, Lf);
  return finish(b, gz, c);
}

// jet op grote hoogte: een rechte lijn over het beeld, met condensspoor
function overflightPath(x0, y0, heading, len, zAbs, c) {
  const b = builder(x0, y0, zAbs, heading, 'cruise');
  b.pts[0].v = c.vcruise;
  b.straight(len, { ph: 'cruise', v: c.vcruise, z: zAbs });
  const f = finish(b, 0, c);
  for (const p of f.pts) { p.onGround = false; p.gear = false; p.agl = p.z; }
  return f;
}

// zweefvliegtuig: een stuk aanvliegen, dan stijgend rondjes in de thermiek, dan weg
function gliderPath(x0, y0, heading, side, zStart, zTop, revs, R, c, gz) {
  const b = builder(x0, y0, zStart, heading, 'cruise');
  b.pts[0].v = c.vcruise;
  b.straight(900, { ph: 'cruise', v: c.vcruise, z: zStart });
  b.arc(side * revs * Math.PI * 2, R, { ph: 'orbit', v: c.vcruise * 0.92, z: (f) => zStart + (zTop - zStart) * f });
  b.straight(3500, { ph: 'cruise', v: c.vcruise * 1.15, z: (f) => zTop - (zTop - zStart) * 0.5 * f });
  const f = finish(b, gz, c);
  for (const p of f.pts) { p.onGround = false; p.gear = false; p.agl = p.z - gz; }
  return f;
}

// De tijdvakken (s na de start) waarin dit pad de baan nodig heeft.
function occupancy(path) {
  const P = path.pts, res = [];
  const op = new Set(['taxi', 'hold', 'roll']);
  let a = -1, b = -1;
  for (const p of P) if (op.has(p.ph)) { if (a < 0) a = p.t; b = p.t; }
  if (a >= 0) res.push([a, b + 12]);
  const fl = P.find((p) => p.ph === 'flare');
  if (fl) res.push([fl.t - 20, path.dur]);
  return res;
}

// -- het dagrooster ---------------------------------------------------------------------------------------------------------------------
// ankers: { rwy: { x, y, heading, length, width, gz } (de strip van Eelde, x en y het begin), stad: { x, y } of null, velden: [{ x, y, id }] }
// Geeft de sorties van een dag, elk met start t0 (s in de dag), duur en pad.
const ankerCache = new Map();
export const SEED = 29;

export function planDay(ank, dag = 0) {
  const key = [ank.rwy ? [ank.rwy.x, ank.rwy.y, ank.rwy.heading, ank.rwy.length].map((n) => Math.round(n)).join(',') : '-', ank.stad ? Math.round(ank.stad.x) + ',' + Math.round(ank.stad.y) : '-', (ank.velden || []).length, Math.round(ank.rwy ? ank.rwy.gz || 0 : 0), dag].join('|');
  if (ankerCache.has(key)) return ankerCache.get(key);
  const out = [];
  const gz = ank.rwy ? ank.rwy.gz || 0 : 0;
  const rnd = (s) => hash01(`${SEED}|${dag}|${s}`);
  const hr = (t) => (t / 60) % 24;               // spelklok in uren
  const dagKans = (h) => (h < 5.5 || h >= 23 ? 0.06 : h < 7 || h >= 21.5 ? 0.35 : 0.9);

  // 1. Eelde: opeenvolgende vluchten op de baan (nooit twee tegelijk op de baan), kleine kisten en een enkel regionaal toestel
  if (ank.rwy && ank.rwy.length >= 150) {
    let cursor = 20 + rnd('start') * 40, n = 0;
    const bezet = [];   // tijdvakken waarin de baan bezet is: de taxi en startrol, de nadering vanaf de uitvlakking en het uitrollen
    while (cursor < DAG_S - 60) {
      n++;
      const h = hr(cursor);
      if (rnd(`e${n}k`) > dagKans(h) * 0.5) { cursor += 40; continue; }
      const r = rnd(`e${n}t`);
      const regional = rnd(`e${n}c`) < 0.2 && h > 7 && h < 21;
      const kind = regional ? (r < 0.5 ? 'departure' : 'arrival') : (r < 0.35 ? 'circuit' : r < 0.7 ? 'departure' : 'arrival');
      const craft = regional ? 'regional' : 'prop';
      const c = CRAFT[craft];
      const blok = Math.floor(cursor / 720);   // de baanrichting wisselt per half uur spelklok
      const dir = rnd(`dir${blok}`) < 0.5 ? 1 : -1;
      const side = rnd(`side${blok}`) < 0.5 ? 1 : -1;
      const fr = frame(ank.rwy, dir, side);
      const sd = rnd(`e${n}s`);
      const path = kind === 'circuit' ? circuitPath(fr, c, gz, sd) : kind === 'departure' ? departurePath(fr, c, gz, sd) : arrivalPath(fr, c, gz, sd);
      const occ = occupancy(path).map(([a, b]) => [cursor + a, cursor + b]);
      const clash = occ.some(([a, b]) => bezet.some(([x, y]) => a < y + 20 && b > x - 20)) || (blok !== Math.floor((cursor + path.dur) / 720) && false);
      if (clash || cursor + path.dur > DAG_S - 5) { cursor += 25; continue; }
      bezet.push(...occ);
      out.push({ id: `e${dag}-${n}`, kind, craft, t0: cursor, dur: path.dur, path, liv: pick(LIVERIES[craft], rnd(`e${n}l`)), seed: sd, rwy: fr, runway: true });
      cursor += 30 + rnd(`e${n}g`) * 60;
    }
  }
  // 2. jets op grote hoogte: een rechte lijn over de stad of Eelde, zo'n 40 km
  const lane = [ank.stad, ank.rwy ? { x: ank.rwy.x, y: ank.rwy.y } : null].filter(Boolean);
  if (lane.length) {
    let cursor = 30 + rnd('jstart') * 60, n = 0;
    while (cursor < DAG_S - 100) {
      const h = hr(cursor);
      if (rnd(`j${n}k`) > (h < 5 || h >= 23.2 ? 0.25 : 0.7)) { cursor += 75; n++; continue; }
      const c = CRAFT.jet;
      const mid = lane[Math.floor(rnd(`j${n}a`) * lane.length) % lane.length];
      const hd = rnd(`j${n}h`) * Math.PI * 2;
      const off = (rnd(`j${n}o`) - 0.5) * 7000;
      const len = 36000;
      const cx = mid.x - Math.sin(hd) * off, cy = mid.y + Math.cos(hd) * off;
      const z = gz + 1500 + rnd(`j${n}z`) * 900;
      const path = overflightPath(cx - Math.cos(hd) * len / 2, cy - Math.sin(hd) * len / 2, hd, len, z, c);
      out.push({ id: `j${dag}-${n}`, kind: 'overflight', craft: 'jet', t0: cursor, dur: path.dur, path, liv: pick(LIVERIES.jet, rnd(`j${n}l`)), seed: rnd(`j${n}s`), contrail: rnd(`j${n}c`) < 0.8, runway: false });
      cursor += 80 + rnd(`j${n}g`) * 110;
      n++;
    }
  }
  // 3. zweefvliegtuigen bij de velden, overdag (het weer beslist bij het tonen)
  const velden = ank.velden || [];
  if (velden.length) {
    let cursor = 10.5 * 60 + rnd('gstart') * 60, n = 0;
    while (cursor < 17.5 * 60) {
      const veld = velden[Math.floor(rnd(`g${n}v`) * velden.length) % velden.length];
      const c = CRAFT.glider;
      const hd = rnd(`g${n}h`) * Math.PI * 2, side = rnd(`g${n}d`) < 0.5 ? 1 : -1;
      const R = 170 + rnd(`g${n}r`) * 60, z0 = gz + 320 + rnd(`g${n}z`) * 100;
      const path = gliderPath(veld.x - Math.cos(hd) * 900 + Math.sin(hd) * 0, veld.y - Math.sin(hd) * 900, hd, side, z0, z0 + 380, 4.5, R, c, gz);
      out.push({ id: `g${dag}-${n}`, kind: 'glider', craft: 'glider', t0: cursor, dur: path.dur, path, liv: pick(LIVERIES.glider, rnd(`g${n}l`)), seed: rnd(`g${n}s`), runway: false });
      cursor += path.dur + 30 + rnd(`g${n}g`) * 120;
      n++;
    }
  }
  ankerCache.set(key, out);
  if (ankerCache.size > 12) ankerCache.delete(ankerCache.keys().next().value);
  return out;
}

// -- de stand op een tijdstip -------------------------------------------------------------------------------------------------------------
const lerp = (a, b, f) => a + (b - a) * f;

// De stand van het pad op tau seconden na de start (0..dur), of null erbuiten.
export function stateAt(path, tau) {
  const P = path.pts;
  if (!(tau >= 0) || tau > path.dur) return null;
  let lo = 0, hi = P.length - 1;
  while (hi - lo > 1) { const m = (lo + hi) >> 1; if (P[m].t <= tau) lo = m; else hi = m; }
  const a = P[lo], b = P[hi];
  const f = b.t > a.t ? clamp((tau - a.t) / (b.t - a.t), 0, 1) : 0;
  const dt = Math.max(1e-6, b.t - a.t);
  return {
    x: lerp(a.x, b.x, f), y: lerp(a.y, b.y, f), z: lerp(a.z, b.z, f), h: lerp(a.h, b.h, f), v: lerp(a.v, b.v, f),
    pitch: lerp(a.pitch, b.pitch, f), roll: lerp(a.roll, b.roll, f),
    vx: (b.x - a.x) / dt, vy: (b.y - a.y) / dt, vz: (b.z - a.z) / dt,
    ph: f < 0.5 ? a.ph : b.ph, onGround: f < 0.5 ? a.onGround : b.onGround, gear: a.gear && b.gear, agl: lerp(a.agl, b.agl, f),
  };
}

// tau voor een sortie op tijdstip R (s in de dag); een vlucht over middernacht loopt door in de volgende dag.
export const tauOf = (s, R) => ((R - s.t0) % DAG_S + DAG_S) % DAG_S;

// Mag dit toestel hier zo laag? Op de baan en in de strook voor en achter de baan wel, elders niet onder MIN_AGL_M.
export function inStrip(rwy, x, y) {
  if (!rwy) return false;
  const l = rwy.local(x, y);
  return Math.abs(l.w) <= STRIP_CORRIDOR_M && l.u >= -STRIP_REACH_M && l.u <= rwy.L + STRIP_REACH_M;
}

// -- onderdrukking (verhaalstappen en missies in de lucht) --------------------------------------------------------------------------------
// De wereld levert world.ambientAircraftZones (een lijst { x, y, r }) voor wie een zone wil afsluiten. Verder: een heli-run of ballonrit (alles uit),
// en een echt vliegtuig of een echte heli (geen sky-heli) dat niet van het ambient verkeer is, sluit 1800 m rond zich af (de kist van Roelfien bij M15,
// de eigen kist en heli van de speler bij Eelde).
export const ZONE_M = 1800;
export function zonesFrom(world) {
  const zones = [];
  for (const z of world.ambientAircraftZones || []) if (z && Number.isFinite(z.x) && Number.isFinite(z.y)) zones.push({ x: z.x, y: z.y, r: z.r || ZONE_M });
  for (const v of world.vehicles || []) {
    if (!(v.isPlane || v.isHeli) || v.ambient || v.wrecked) continue;
    if (v.isPlane && v.playerOwned && v.onGround !== false && !v.driver) continue;   // de geparkeerde eigen kist: niet storend op het platform
    zones.push({ x: v.x, y: v.y, r: ZONE_M });
  }
  return zones;
}
// Een echt toestel dat geparkeerd staat: een vliegtuig op de grond, zonder bestuurder, dat stilstaat (Kist Kees wacht zo op de baan van Eelde).
const isParked = (v) => !!v.isPlane && v.onGround !== false && !v.driver && Math.abs(v.speed || 0) < 0.5;
// Staat er een echt vliegtuig of een echte heli (niet van het ambient verkeer) binnen 400 m van de baan? Dan is het veld bezet voor de kisten op de grond.
// Een geparkeerd toestel sluit het veld niet af (30-11): Kees staat altijd op de baan en dan was er nooit ambient verkeer bij Eelde;
// het ambient verkeer plant eromheen (zie parkedObstacles: alleen wat er vlak langs rolt, verdwijnt).
export function runwayBlocked(world, rwy) {
  if (!rwy) return false;
  const mx = rwy.x + Math.cos(rwy.heading) * rwy.length / 2, my = rwy.y + Math.sin(rwy.heading) * rwy.length / 2;
  for (const v of world.vehicles || []) {
    if (!(v.isPlane || v.isHeli) || v.ambient || v.wrecked || isParked(v)) continue;
    if (Math.hypot(v.x - mx, v.y - my) < rwy.length / 2 + 400) return true;
  }
  return false;
}
// De geparkeerde toestellen op of bij de baan: een ambient kist op de grond blijft PARKED_CLEAR_M van hen weg (hij verdwijnt zolang hij er dwars doorheen zou rollen).
export const PARKED_CLEAR_M = 45;
export function parkedObstacles(world, rwy) {
  const out = [];
  if (!rwy) return out;
  const mx = rwy.x + Math.cos(rwy.heading) * rwy.length / 2, my = rwy.y + Math.sin(rwy.heading) * rwy.length / 2;
  for (const v of world.vehicles || []) {
    if (v.ambient || v.wrecked || !isParked(v)) continue;
    if (Math.hypot(v.x - mx, v.y - my) < rwy.length / 2 + 400) out.push({ x: v.x, y: v.y });
  }
  return out;
}
export function suppressedAll(world) {
  return !!(world && (world.heliRun || world.balloonRide || world.pigeonMode));
}

// -- wie er nu is -----------------------------------------------------------------------------------------------------------------------
// opts: { quality: 'laag'|'middel'|'hoog', night (0..1), rain (bool), player: { x, y }, zones, all: bool }
// Geeft de zichtbare toestellen, de dichtstbijzijnde eerst, begrensd op MAX_AT_ONCE.
export function activeAt(plan, R, opts = {}) {
  const q = opts.quality || 'hoog';
  const cap = MAX_AT_ONCE[q] ?? MAX_AT_ONCE.hoog;
  if (opts.all || !cap) return [];
  const p = opts.player;
  const res = [];
  for (const s of plan) {
    const c = CRAFT[s.craft];
    if (q === 'laag' && s.craft === 'regional') continue;
    if (s.craft === 'glider' && (opts.rain || (opts.night || 0) > 0.15)) continue;
    const tau = tauOf(s, R);
    const st = stateAt(s.path, tau);
    if (!st) continue;
    if (p && Math.hypot(st.x - p.x, st.y - p.y) > c.vis) continue;
    if (opts.zones && opts.zones.some((z) => Math.hypot(st.x - z.x, st.y - z.y) < z.r)) continue;
    // een echt toestel (de eigen kist) op of bij de baan: het veld is bezet, wat nog op de grond of vlak boven de baan is, verdwijnt (zie blockRunway)
    if (opts.blockRunway && s.runway && (st.onGround || (inStrip(s.rwy, st.x, st.y) && st.agl < 40))) continue;
    // een geparkeerd toestel op de baan (Kees): een kist die er op de grond langs of doorheen rolt, wordt niet getekend
    if (opts.obstacles && opts.obstacles.length && s.runway && (st.onGround || st.agl < 6) && opts.obstacles.some((o) => Math.hypot(st.x - o.x, st.y - o.y) < PARKED_CLEAR_M)) continue;
    // de baan zelf is bezet: geen vluchten op de baan als er een zone op zit (zo'n zone staat al in de lijst hierboven)
    res.push({ s, st, d: p ? Math.hypot(st.x - p.x, st.y - p.y) : 0 });
  }
  res.sort((a, b) => a.d - b.d || (a.s.id < b.s.id ? -1 : 1));
  // grote hoogte telt mee, maar een jet op grote hoogte is geen drukte: 1 jet mag er bovenop
  const out = [];
  let jets = 0;
  for (const r of res) {
    if (r.s.craft === 'jet') { if (jets >= 1 || q === 'laag') continue; jets++; out.push(r); continue; }
    if (out.length - jets >= cap) continue;
    out.push(r);
  }
  return out;
}

// De wereldtijd van dit moment (s in de dag), uit de spelklok.
export const worldR = (world) => klokNaSeconden(world && world.clock);
