// Het publiek van de Euroborg (wens eigenaar 29-11: "het stadion is nog heel leeg"): wie waar zit, hoeveel het er zijn per gelegenheid en
// kwaliteit, hoe ze reageren (juichen, teleurstelling, de golf) en wat het scorebord, het vuurwerk en de rookbommen doen.
// Pure functies, Node-safe, zonder THREE, klok of DOM (scripts/stadium_crowd_test.mjs). Alles is een functie van (zaad, speldag, uur, wedstrijd):
// geen Math.random en geen netwerk, dus host en gast rekenen hetzelfde publiek uit. Alleen de reactie op een doelpunt volgt het wedstrijdevent.
// Het tekenen (instanced figuren, canvas-scorebord, deeltjes) staat in stadiumcrowd3d.js; het geluid in sfx/stadiumsound.js.
// Samen spelen: publiek uit klok + zaad (gelijk voor iedereen), de reactie volgt het doelpunt dat elke machine zelf ziet; niets gaat over het net.
import { matchOnDay, matchPhase, KICKOFF, CLUB_NAME } from './fansjaal.js';
import { crowdFill } from './voetbalworld.js';

// Het veld van de wedstrijd (voetbal.js CX, CY) en de tribunes eromheen (landmarks3d.js euroborgStand: de zitrand begint 5 m van de lijn,
// 25 m diep; de helling stijgt van 1,2 tot 16,7 m). Het veld van de tribune is het echte veld (105 bij 68), de lengteas loopt noord-zuid.
export const STADIUM = { x: 1804.3, y: 1458.1, halfB: 34, halfL: 52.5, rowFrom: 6.2, rowTo: 24, rowStep: 0.95, seatStep: 0.56, tierBase: 1.2, tierRise: 15.5, tierInner: 5, tierDepth: 25 };
export const SIDE_HOME = 0, SIDE_AWAY = 1;
// Het aantal figuren per kwaliteitsstand (vaste plafonds; de kwaliteit van settings.js heet laag, middel, hoog; ultra voor een latere stand).
export const CAPS = { laag: 450, middel: 2200, hoog: 5000, ultra: 9000 };
export const FIREWORK_CAPS = { laag: 24, middel: 80, hoog: 160, ultra: 260 };
export const capFor = (quality) => CAPS[quality] != null ? CAPS[quality] : CAPS.hoog;
export const fireworkCapFor = (quality) => FIREWORK_CAPS[quality] != null ? FIREWORK_CAPS[quality] : FIREWORK_CAPS.hoog;
export const NEAR_M = 260;       // binnen deze afstand van het stadion is het publiek actief; verder niets
export const ACTIVE_M = 140;     // binnen deze afstand beweegt het (reacties); tussen ACTIVE_M en NEAR_M staat het stil

// Een stabiele hash 0..1 uit een geheel getal en een zaad (Math.imul-mengsel; geen floats die per platform verschillen).
export function hash01(i, seed = 1, k = 0) {
  let h = (Math.imul((i | 0) + 0x9e3779b9, 0x85ebca6b) ^ Math.imul((seed | 0) + 0x7f4a7c15, 0xc2b2ae35) ^ Math.imul((k | 0) + 0x165667b1, 0x27d4eb2f)) | 0;
  h ^= h >>> 15; h = Math.imul(h, 0x2c1b3c6d); h ^= h >>> 12; h = Math.imul(h, 0x297a2d39); h ^= h >>> 15;
  return (h >>> 0) / 4294967296;
}

// ---- de zitplaatsen: een raster over de vier tribunehellingen (zonder hoeken); vast, hetzelfde voor iedereen --------------------------------------
let SEAT_CACHE = null;
export function seatGrid() {
  if (SEAT_CACHE) return SEAT_CACHE;
  const S = STADIUM, xs = [], ys = [], zs = [], yaw = [], rowFrac = [], side = [], zone = [];
  const rows = Math.floor((S.rowTo - S.rowFrom) / S.rowStep) + 1;
  const push = (x, y, d, r, zn) => {
    const k = Math.min(1, Math.max(0, (d - S.tierInner) / (S.tierDepth - 1)));
    xs.push(x); ys.push(y); zs.push(S.tierBase + S.tierRise * k); yaw.push(Math.atan2(-x, -y)); rowFrac.push(r / (rows - 1)); zone.push(zn);
    side.push(SIDE_HOME);
  };
  for (let r = 0; r < rows; r++) {
    const d = S.rowFrom + r * S.rowStep;
    // twee lange zijden (west en oost) en twee koppen (noord en zuid); een gangpad na elke 16 stoelen (gedeelde bit: de plek blijft leeg)
    for (const sx of [-1, 1]) {
      const n = Math.floor((2 * S.halfL) / S.seatStep);
      for (let c = 0; c < n; c++) { if (c % 17 === 16) continue; push(sx * (S.halfB + d), -S.halfL + (c + 0.5) * S.seatStep, d, r, sx < 0 ? 0 : 1); }
    }
    for (const sy of [-1, 1]) {
      const n = Math.floor((2 * S.halfB) / S.seatStep);
      for (let c = 0; c < n; c++) { if (c % 17 === 16) continue; push(-S.halfB + (c + 0.5) * S.seatStep, sy * (S.halfL + d), d, r, sy < 0 ? 2 : 3); }
    }
  }
  // het uitvak: de zuidoosthoek van de zuidkop (zone 3, x > 12, onderste twaalf rijen)
  for (let i = 0; i < xs.length; i++) if (zone[i] === 3 && xs[i] > 12 && rowFrac[i] < 0.55) side[i] = SIDE_AWAY;
  SEAT_CACHE = { n: xs.length, x: Float32Array.from(xs), y: Float32Array.from(ys), z: Float32Array.from(zs), yaw: Float32Array.from(yaw), rowFrac: Float32Array.from(rowFrac), side: Uint8Array.from(side), zone: Uint8Array.from(zone) };
  return SEAT_CACHE;
}
export const SEAT_COUNT = () => seatGrid().n;

// ---- de gelegenheid: hoe vol is het stadion nu ----------------------------------------------------------------------------------------------------
// ctx: { day, hour, match: null | { kind: 'league' | 'europe' | 'cup' | 'free' | 'coach', division, rank, form } }  (match = een wedstrijd van de speler loopt in de Euroborg)
// Geeft { kind, fill, lit, label }: kind 'wedstrijd' (de speler speelt), 'wedstrijddag' (de stadsclub speelt thuis, de speler kijkt van buiten),
// 'oefen' (vrij spel of training: een paar toeschouwers), 'dag' (leeg, een paar mensen), 'nacht' (uit).
export const FILL = { wedstrijdMin: 0.8, wedstrijdMax: 0.95, wedstrijddag: 0.9, oefen: 0.1, dag: 0.004, nacht: 0 };
const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
export function occasionFor(ctx = {}) {
  const hour = Number.isFinite(ctx.hour) ? ctx.hour : 12, m = ctx.match || null;
  const kind = matchOnDay(ctx.day), phase = matchPhase(kind, hour);
  if (m) {
    if (m.kind === 'free' || m.kind === 'coach') return { kind: 'oefen', fill: FILL.oefen, lit: hour < 7 || hour >= 20, label: 'Oefenwedstrijd' };
    const base = m.kind === 'europe' ? 0.95 : crowdFill(m.division || 'kroon', m.rank == null ? 4 : m.rank, m.form == null ? 1 : m.form);
    return { kind: 'wedstrijd', fill: Math.min(FILL.wedstrijdMax, Math.max(FILL.wedstrijdMin, base)), lit: true, label: 'Wedstrijd' };
  }
  if (kind === 'home') {
    const ko = KICKOFF.home;
    if (phase === 'spel') return { kind: 'wedstrijddag', fill: FILL.wedstrijddag, lit: true, label: 'Wedstrijddag' };
    if (phase === 'voor') return { kind: 'wedstrijddag', fill: Math.max(FILL.dag, FILL.wedstrijddag * smooth(ko - 3.2, ko - 0.2, hour)), lit: hour >= ko - 1, label: 'Wedstrijddag' };
    if (phase === 'na') return { kind: 'wedstrijddag', fill: FILL.wedstrijddag * (1 - smooth(ko + 1.75, ko + 3.25, hour)), lit: hour < ko + 3, label: 'Wedstrijddag' };
  }
  if (hour < 5.5 || hour >= 23) return { kind: 'nacht', fill: FILL.nacht, lit: false, label: 'Nacht' };
  return { kind: 'dag', fill: FILL.dag, lit: false, label: 'Leeg stadion' };
}

// Hoeveel figuren op deze kwaliteit: het gevulde deel van de zitplaatsen, begrensd door het plafond. Een leeg stadion (dag) heeft er een paar.
export function crowdCountFor(fill, quality) {
  if (!(fill > 0)) return 0;
  const raw = Math.round(Math.min(1, fill) * SEAT_COUNT());
  const n = Math.min(raw, capFor(quality));
  return fill < 0.02 ? Math.min(n, 48) : n;
}

// ---- wie zit er: de volgorde van de plaatsen is vast per zaad; een grotere vulling voegt plaatsen toe en haalt er nooit weg ----------------------
// Een plafond maakt het stadion niet dun maar krapper: de onderste rijen (dicht bij het veld, het best te zien) vullen eerst. Een volle stand is één
// rij 0..n-1 uit `order`, dus hetzelfde publiek bij een iets andere vulling.
const ORDERS = new Map();
function orderFor(seed) {
  const key = seed | 0;
  if (ORDERS.has(key)) return ORDERS.get(key);
  const g = seatGrid(), idx = new Uint32Array(g.n), keyv = new Float32Array(g.n);
  for (let i = 0; i < g.n; i++) { idx[i] = i; keyv[i] = hash01(i, key, 1) * 0.55 + g.rowFrac[i] * 0.45; }
  idx.sort((a, b) => keyv[a] - keyv[b] || a - b);
  if (ORDERS.size > 4) ORDERS.delete(ORDERS.keys().next().value);
  ORDERS.set(key, idx);
  return idx;
}

export const SKIN = [0xf1c9a5, 0xe0ac84, 0xc68a62, 0x9a6544, 0x6b4630];
export const AWAY_COLORS = [0xd9302f, 0xf0c020, 0x2f6fb5];            // een tegenstander in een eigen kleur (geen echte club)
export const HOME_SHIRTS = [0x1f8a4c, 0xf2f2ee, 0x1f8a4c, 0x2a2f36, 0xf2f2ee, 0x35a26a];
export const STEWARD_VEST = 0xf0d020;
export const ROLE = { fan: 0, drummer: 1, flag: 2, steward: 3 };
export const STEWARDS = { laag: 6, middel: 14, hoog: 22, ultra: 30 };
// De figuren: { n, seat[], x, y, z, yaw, side, role, shirt, skin, scarf, phase } als vlakke arrays. De stewards staan rond het veld (op de grond, naar de tribune).
export function occupants(seed, fill, quality = 'hoog', { stewards = true } = {}) {
  const g = seatGrid(), order = orderFor(seed), nFans = crowdCountFor(fill, quality);
  const nSt = stewards && fill > 0 ? Math.min(STEWARDS[quality] != null ? STEWARDS[quality] : STEWARDS.hoog, fill < 0.02 ? 4 : 99) : 0;
  const n = nFans + nSt, out = { n, nFans, seat: new Int32Array(n), x: new Float32Array(n), y: new Float32Array(n), z: new Float32Array(n), yaw: new Float32Array(n),
    side: new Uint8Array(n), role: new Uint8Array(n), shirt: new Uint32Array(n), skin: new Uint8Array(n), scarf: new Uint8Array(n), phase: new Float32Array(n), zone: new Uint8Array(n) };
  // de trommelaars (zes in het midden van de noordkop, onderste rij) en de vlaggendragers (1 op 90 in de koppen)
  for (let k = 0; k < nFans; k++) {
    const s = order[k], o = k;
    out.seat[o] = s; out.x[o] = g.x[s]; out.y[o] = g.y[s]; out.z[o] = g.z[s]; out.yaw[o] = g.yaw[s]; out.side[o] = g.side[s]; out.zone[o] = g.zone[s];
    const hu = hash01(s, seed, 2);
    out.phase[o] = hash01(s, seed, 3);
    out.skin[o] = Math.floor(hash01(s, seed, 4) * SKIN.length) % SKIN.length;
    let role = ROLE.fan;
    if (g.zone[s] === 2 && Math.abs(g.x[s]) < 1.8 && g.rowFrac[s] < 0.12) role = ROLE.drummer;
    else if (g.zone[s] >= 2 && hu < 1 / 90) role = ROLE.flag;
    out.role[o] = role;
    if (g.side[s] === SIDE_AWAY) { out.shirt[o] = AWAY_COLORS[Math.floor(hu * 997) % AWAY_COLORS.length]; out.scarf[o] = hu > 0.5 ? 1 : 0; }
    else { out.shirt[o] = HOME_SHIRTS[Math.floor(hu * 997) % HOME_SHIRTS.length]; out.scarf[o] = hu < 0.55 ? 1 : 0; }
  }
  // de stewards: op de grond, 4,5 m van de lijn, gelijk verdeeld langs de vier zijden, kijkend naar de tribune
  for (let k = 0; k < nSt; k++) {
    const o = nFans + k, u = (k + 0.5) / nSt, per = 4 * (STADIUM.halfB + 4.5) + 4 * (STADIUM.halfL + 4.5);
    let d = u * per, hb = STADIUM.halfB + 4.5, hl = STADIUM.halfL + 4.5, x, y;
    if (d < 2 * hb) { x = -hb + d; y = -hl; } else if ((d -= 2 * hb) < 2 * hl) { x = hb; y = -hl + d; } else if ((d -= 2 * hl) < 2 * hb) { x = hb - d; y = hl; } else { d -= 2 * hb; x = -hb; y = hl - d; }
    out.seat[o] = -1; out.x[o] = x; out.y[o] = y; out.z[o] = 0.05; out.yaw[o] = Math.atan2(x, y);
    out.side[o] = SIDE_HOME; out.role[o] = ROLE.steward; out.shirt[o] = STEWARD_VEST; out.skin[o] = k % SKIN.length; out.scarf[o] = 0; out.phase[o] = hash01(k, seed, 9); out.zone[o] = 4;
  }
  return out;
}

// ---- reacties --------------------------------------------------------------------------------------------------------------------------------------
export const REACT = { cheerS: 5.5, rampS: 0.35, downS: 3.2, nearMissS: 1.6, waveLapS: 10, waveLaps: 1.5, waveWidth: 0.9, waveDelayS: 3.5, waveCooldownS: 60 };
export const waveDuration = () => REACT.waveLapS * REACT.waveLaps;
export function makeReaction() { return { goalAt: -1e9, goalSide: -1, missAt: -1e9, waveAt: -1e9, waveFrom: 0, lastWave: -1e9, chant: false, now: 0 }; }
// Een gebeurtenis van de wedstrijd: { type: 'goal', side } (side 0 = de thuisclub, het publiek van de Euroborg), 'miss' (paal, lat, redding), 'goalAgainst' zit in 'goal' met side 1.
// lead: de voorsprong van de thuisclub na dit doelpunt; een golf start bij een thuisdoelpunt met 2 of meer voorsprong, hooguit eens per minuut.
export function reactTo(st, ev, now, lead = 0) {
  if (!ev) return st;
  if (ev.type === 'goal') {
    st.goalAt = now; st.goalSide = ev.side === SIDE_AWAY ? SIDE_AWAY : SIDE_HOME;
    if (st.goalSide === SIDE_HOME && lead >= 2 && now + REACT.waveDelayS - st.lastWave > REACT.waveCooldownS) { st.waveAt = now + REACT.waveDelayS; st.lastWave = st.waveAt; st.waveFrom = ev.from == null ? 0 : ev.from; }
  } else if (ev.type === 'miss') st.missAt = now;
  return st;
}
export const waveActive = (st, now) => now >= st.waveAt && now < st.waveAt + waveDuration();
// De hoek van het golffront (rad) op dit moment: het front loopt één rondje per waveLapS door de kom.
export const waveFront = (st, now) => st.waveFrom + ((now - st.waveAt) / REACT.waveLapS) * Math.PI * 2;
const angDiff = (a, b) => { let d = (a - b) % (Math.PI * 2); if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2; return d; };
const ramp = (u) => Math.min(1, Math.max(0, u));

// De houding van één figuur: out.arms 0..1 (armen omhoog), out.lift m (op de stoel springen of staan), out.lean rad (voorover of zwaaien).
// phase: eigen fase 0..1; side: wie hij steunt; ang: hoek van zijn plek om het midden (voor de golf); role: ROLE.
export function poseOf(st, now, side, role, phase, ang, out) {
  const ph = phase * 6.2832;
  let arms = 0, lift = 0, lean = Math.sin(now * 1.2 + ph) * 0.02;
  if (role === ROLE.steward) { out.arms = 0; out.lift = 0; out.lean = 0; return out; }
  if (st.chant) { lean += Math.sin(now * 3.1 + ph * 0.3) * 0.05; arms = 0.12 + 0.08 * Math.sin(now * 3.1 + ph * 0.3); }
  if (role === ROLE.drummer) { arms = 0.45 + 0.45 * Math.abs(Math.sin(now * 6.2 + ph * 0.1)); lean += 0.05; }
  else if (role === ROLE.flag) arms = Math.max(arms, 0.85 + 0.1 * Math.sin(now * 2 + ph));
  const u = now - st.goalAt;
  if (u >= 0 && u < REACT.cheerS + REACT.downS) {
    const mine = side === st.goalSide;
    if (mine) {
      if (u < REACT.cheerS) {
        const fade = 1 - ramp((u - (REACT.cheerS - 1.2)) / 1.2);
        arms = Math.max(arms, ramp(u / REACT.rampS) * (0.78 + 0.22 * Math.sin(u * 9 + ph)) * fade);
        lift = Math.max(lift, 0.28 * ramp(u / REACT.rampS) * Math.abs(Math.sin(u * 6.5 + ph)) * fade);
      }
    } else {
      // de ander baalt: handen op het hoofd, een beetje ingezakt
      const fade = 1 - ramp((u - REACT.downS) / 1.0);
      arms = Math.max(arms, 0.4 * ramp(u / 0.3) * fade); lift = Math.min(lift, 0) - 0.05 * ramp(u / 0.5) * fade; lean += 0.12 * fade;
    }
  }
  const mu = now - st.missAt;
  if (mu >= 0 && mu < REACT.nearMissS) { const f = Math.sin(Math.PI * mu / REACT.nearMissS); arms = Math.max(arms, 0.5 * f); lean += 0.1 * f; }
  if (waveActive(st, now)) {
    const d = Math.abs(angDiff(ang, waveFront(st, now))), b = d < REACT.waveWidth ? 0.5 + 0.5 * Math.cos(Math.PI * d / REACT.waveWidth) : 0;
    const env = Math.min(1, (now - st.waveAt) / 1.5, (st.waveAt + waveDuration() - now) / 1.5);
    arms = Math.max(arms, b * env); lift = Math.max(lift, 0.22 * b * env);
  }
  out.arms = Math.min(1, Math.max(0, arms)); out.lift = lift; out.lean = lean;
  return out;
}
// Is er iets dat beweegt (dan moeten alle matrices naar de kaart, anders volstaat de zachte idle-beweging op een deel)?
export const reactionBusy = (st, now) => now - st.goalAt < REACT.cheerS + REACT.downS + 1 || now - st.missAt < REACT.nearMissS || waveActive(st, now);

// ---- scorebord ------------------------------------------------------------------------------------------------------------------------------------
export const matchMinute = (sim) => {
  if (!sim || !(sim.duurHelft > 0) || sim.klok == null) return 0;
  const played = Math.min(1, Math.max(0, 1 - sim.klok / sim.duurHelft));
  return Math.min(90, Math.round(((sim.helft || 1) - 1) * 45 + played * 45));
};
// De drie regels van het bord: { top, mid, bottom, kind }. Zonder wedstrijd: een tekst naar de gelegenheid, nooit een echte clubnaam.
export function boardLines(occ, sim) {
  if (sim && sim.score && sim.teams && sim.teams[0] && sim.teams[1]) {
    const a = sim.score[0] | 0, b = sim.score[1] | 0, f = sim.fase;
    const bottom = f === 'rust' ? 'RUST' : f === 'eind' || f === 'klaar' ? 'EINDE' : `${matchMinute(sim)}'`;
    return { kind: 'stand', top: `${sim.teams[0].kort || sim.teams[0].naam}  -  ${sim.teams[1].kort || sim.teams[1].naam}`, mid: `${a} - ${b}`, bottom };
  }
  const k = occ && occ.kind;
  if (k === 'wedstrijddag') return { kind: 'tekst', top: CLUB_NAME.toUpperCase(), mid: 'WEDSTRIJDDAG', bottom: `AFTRAP ${Math.floor(KICKOFF.home)}.${String(Math.round((KICKOFF.home % 1) * 60)).padStart(2, '0')} UUR` };
  if (k === 'oefen') return { kind: 'tekst', top: CLUB_NAME.toUpperCase(), mid: 'OEFENEN', bottom: 'WELKOM' };
  return { kind: 'tekst', top: CLUB_NAME.toUpperCase(), mid: 'EUROBORG', bottom: k === 'nacht' ? '' : 'WELKOM' };
}

// ---- vuurwerk en rookbommen na een doelpunt van de thuisclub -------------------------------------------------------------------------------------
// Deeltje i van n op tijd u (seconden na het doelpunt) vanaf de noordkop: kleur en positie zijn een functie van (i, u, seed); niets wordt opgeslagen.
// Eerste derde: rookbommen (groen of wit, groot, traag omhoog), de rest: vonken van het vuurwerk (klein, snel, vallen terug).
export const FX_LIFE = { smoke: 6.5, spark: 2.6 };
export function particleAt(i, n, u, seed, out) {
  const S = STADIUM, smokeN = Math.max(1, Math.floor(n / 3)), smoke = i < smokeN, h = (k) => hash01(i, seed, 20 + k);
  const life = smoke ? FX_LIFE.smoke : FX_LIFE.spark, born = smoke ? h(0) * 0.8 : 0.4 + h(0) * 1.2, a = u - born;
  if (a < 0 || a >= life) { out.alive = false; out.a = 0; return out; }
  const base = S.halfL + 6 + h(1) * 12, bx = (h(2) - 0.5) * 2 * (S.halfB - 4);
  out.alive = true;
  if (smoke) {
    out.x = bx; out.y = -base; out.z = S.tierBase + 1.5 + (a * 1.4) + h(3) * 2; out.x += Math.sin(a * 0.6 + h(4) * 6) * 1.2 + a * 0.6; out.y += a * 0.5;
    out.size = 3.2 + a * 1.1; out.a = Math.min(1, a / 0.5) * (1 - a / life) * 0.7; out.color = h(5) < 0.5 ? 0x2fbf6b : 0xf2f2ee;
  } else {
    const ang = h(3) * 6.2832, sp = 7 + h(4) * 9;
    out.x = (h(2) - 0.5) * 30 + Math.cos(ang) * sp * a * 0.45; out.y = -base + Math.sin(ang) * sp * a * 0.45;
    out.z = 18 + sp * a * 0.9 - 4.2 * a * a; out.size = 0.5 + h(6) * 0.4; out.a = (1 - a / life) * Math.min(1, a / 0.1);
    out.color = [0xffd24a, 0xffffff, 0x4fe39a, 0xff8a3c][Math.floor(h(5) * 4)];
  }
  return out;
}

// ---- supporters die naar het stadion lopen op een wedstrijddag ----------------------------------------------------------------------------------------
export const APPROACH_DIRS = 8;
export const WALKERS = { laag: 0, middel: 24, hoog: 60, ultra: 110 };
// Het aantal lopers: voor de aftrap stromen ze naar binnen (tot 3 uur ervoor), erna weer naar buiten; zonder thuiswedstrijd niemand. Geeft { n, dir } (dir 1 = naar binnen, -1 = naar buiten).
export function walkersFor(day, hour, quality) {
  const kind = matchOnDay(day), phase = kind === 'home' ? matchPhase(kind, hour) : null, cap = WALKERS[quality] != null ? WALKERS[quality] : WALKERS.hoog;
  if (phase === 'voor') return { n: Math.round(cap * smooth(KICKOFF.home - 3.2, KICKOFF.home - 1.6, hour) * (1 - smooth(KICKOFF.home - 0.6, KICKOFF.home, hour))), dir: 1 };
  if (phase === 'na') return { n: Math.round(cap * (1 - smooth(KICKOFF.home + 1.75, KICKOFF.home + 3.5, hour))), dir: -1 };
  return { n: 0, dir: 1 };
}
// Loper k: loopt van een punt 160 m buiten het stadion naar de poort (op 34 m van het midden) en terug, met een eigen tempo en fase (seconden loop over de loop-tijd).
export function walkerAt(k, now, seed, dir, out) {
  const ang = ((k % APPROACH_DIRS) / APPROACH_DIRS) * Math.PI * 2 + hash01(k, seed, 31) * 0.4, speed = 1.2 + hash01(k, seed, 32) * 0.5;
  const span = 150, total = span / speed, t = ((now * 0.5 + hash01(k, seed, 33) * total) % total) / total, f = dir >= 0 ? t : 1 - t, r = 36 + (1 - f) * span;
  out.x = Math.cos(ang) * r; out.y = Math.sin(ang) * r * 0.8; out.yaw = Math.atan2(-Math.cos(ang) * dir, -Math.sin(ang) * dir);
  out.shirt = hash01(k, seed, 34) < 0.6 ? HOME_SHIRTS[k % HOME_SHIRTS.length] : [0x2e86c1, 0xc0392b, 0x8e44ad][k % 3];
  out.scarf = hash01(k, seed, 35) < 0.6 ? 1 : 0; out.skin = k % SKIN.length; out.bob = Math.abs(Math.sin(now * speed * 5 + k)) * 0.05;
  return out;
}
// De kraampjes buiten (frietkar, sjaalverkoop, drank): vaste plekken rond het stadion, alleen open op een wedstrijddag (aantal per kwaliteit).
export const STALLS = { laag: 0, middel: 6, hoog: 10, ultra: 14 };
export function stallAt(k) {
  const ang = (k / 14) * Math.PI * 2 + 0.2, r = 66 + (k % 3) * 4;
  return { x: Math.cos(ang) * r, y: Math.sin(ang) * r * 0.85, yaw: ang + Math.PI / 2, color: [0x1f8a4c, 0xf0d020, 0xc0482b, 0xf2f2ee][k % 4] };
}
export const stallsOpen = (occ) => occ && occ.kind === 'wedstrijddag' && occ.fill > 0.1;

// De seed van een wedstrijddag: de speldag, zodat host en gast hetzelfde publiek zien en elke thuiswedstrijd een ander gezicht heeft.
export const seedForDay = (day) => 7000 + ((Number.isFinite(day) ? Math.floor(day) : 1) | 0);
