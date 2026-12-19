// De kamerindeling van een interieur (opdracht eigenaar 19-12, "interieurs overal waar die passen"; epic #1150, #1162). Puur: uit het soort,
// de hal achter de voordeur, het gebouwprofiel (interiorprofile.js: oppervlak, lagen, tijdperk) en het pandzaad een indeling in kamers:
//   - een voorkamer met de voordeur (woonkamer, winkelvloer, zaal, receptie, schip ...) over de hele breedte;
//   - daarachter een gang vanaf de deur van de voorkamer, met de andere kamers aan een of twee kanten, elk met een deuropening naar de gang;
//   - is de hal te smal voor een gang, dan liggen de kamers achter elkaar (en suite), elk met een deuropening naar de vorige;
//   - een pand met meer lagen krijgt aan het eind van de gang het trappenhuis (de trap naar boven), een flat met veel woningen ook een lift.
// Uit: { rooms: [{ id, role, u0, u1, v0, v1 }], parts: [{ axis, at, from, to, doorAt|null, doorW }], corridor, stair } in het frame van de
// deur (u langs de gevel met de deur op u = 0, v het pand in). interiorroomfill.js zet hier de muren en de meubels per kamer en tijdperk in.
// Deterministisch (alleen het zaad), geen THREE, geen kaart: scripts/interiorrooms_test.mjs bewijst dat elke kamer via de deuropeningen
// bereikbaar is vanaf de voordeur, dat kamers niet overlappen en dat de trap aan de gang ligt.
// Samen spelen: wereldgegevens en het zaad, dus elke speler krijgt dezelfde kamers; er gaat niets over het net.
import { mulberry32 } from './rng.js';

export const GANG_W = 1.15;    // the width of a corridor
export const ROOM_MIN = 2.0;   // a room is at least this deep and wide (a bathroom 1.6)
const DOORWAY = 0.9;
const WALL = 0.12;

// The room programme per kind: the front room (with the door) and the rooms behind it, in order of importance (the first that fit win).
// `min` is the smallest depth along the corridor; `w` the share of the length.
const P = (id, role, w = 1, min = ROOM_MIN) => ({ id, role, w, min });
export const PROGRAMMES = {
  woning: (pr) => ({
    front: P('woonkamer', 'wonen'),
    back: [P('keuken', 'keuken', 1.1), P('badkamer', 'bad', 0.6, 1.6), P('slaapkamer', 'slapen', 1.2),
      ...(pr.oppervlak >= 90 ? [P('slaapkamer2', 'slapen', 1.0)] : []), ...(pr.oppervlak >= 130 ? [P('werkkamer', 'werken', 0.8)] : []), P('toilet', 'wc', 0.35, 1.3)],
  }),
  winkel: (pr) => ({ front: P('winkelvloer', 'winkel'), back: [P('magazijn', 'opslag', 1.4), ...(pr.oppervlak >= 120 ? [P('kantine', 'personeel', 0.7)] : []), P('toilet', 'wc', 0.35, 1.3)] }),
  horeca: () => ({ front: P('zaal', 'gasten'), back: [P('keuken', 'keuken', 1.4), P('toilet', 'wc', 0.5, 1.5), P('opslag', 'opslag', 0.6)] }),
  kantoor: (pr) => ({ front: P('receptie', 'ontvangst'), back: [P('kantoortuin', 'werken', 1.6), P('vergaderkamer', 'vergaderen', 1.0), P('pantry', 'keuken', 0.6), ...(pr.oppervlak >= 160 ? [P('kantoor', 'werken', 0.9)] : []), P('toilet', 'wc', 0.35, 1.3)] }),
  publiek: () => ({ front: P('hal', 'ontvangst'), back: [P('wachtruimte', 'wachten', 1.0), P('spreekkamer', 'werken', 0.9), P('kantoor', 'werken', 0.8), P('toilet', 'wc', 0.35, 1.3)] }),
  kerk: () => ({ front: P('schip', 'kerk'), back: [P('consistorie', 'werken', 1.0)] }),
  station: () => ({ front: P('stationshal', 'ontvangst'), back: [P('loket', 'werken', 1.0), P('toilet', 'wc', 0.4, 1.4)] }),
  bibliotheek: () => ({ front: P('uitleen', 'ontvangst'), back: [P('leeszaal', 'lezen', 1.5), P('kantoor', 'werken', 0.7)] }),
  garage: () => ({ front: P('werkplaats', 'werkplaats'), back: [P('kantoortje', 'werken', 1.0), P('opslag', 'opslag', 0.8)] }),
};
// the share of the depth the front room takes, per kind
const FRONT_SHARE = { woning: 0.45, winkel: 0.68, horeca: 0.62, kantoor: 0.3, publiek: 0.4, kerk: 0.82, station: 0.7, bibliotheek: 0.6, garage: 0.72 };

// spec: { kind, sub?, hall: {u0,u1,v0,v1}, seed, profile: gebouwprofiel(b), multi?: lagen > 1 met een trap, lift?: true }
export function planRooms(spec) {
  const { kind, hall } = spec;
  const pr = spec.profile || { oppervlak: (hall.u1 - hall.u0) * (hall.v1 - hall.v0), lagen: 1, woningen: 0 };
  const prog = (PROGRAMMES[kind] || PROGRAMMES.woning)(pr);
  const rnd = mulberry32(((spec.seed >>> 0) ^ 0x6a09e667) >>> 0);
  const W = hall.u1 - hall.u0, D = hall.v1 - hall.v0;
  const out = { rooms: [], parts: [], corridor: null, stair: null, lift: null };
  const front = { ...prog.front, u0: hall.u0, u1: hall.u1, v0: hall.v0, v1: hall.v1 };
  const wantStair = !!spec.multi || pr.lagen > 1;
  const wantLift = wantStair && (!!spec.lift || (pr.woningen >= 6 && pr.lagen >= 4));
  // the back zone: at least one room deep behind the front room, else the whole hall is the front room
  const share = FRONT_SHARE[kind] ?? 0.5;
  let vF = hall.v0 + Math.max(3.2, D * (share + (rnd() - 0.5) * 0.08));
  if (hall.v1 - vF < ROOM_MIN + 0.2 || W < 2.6) { out.rooms.push(front); return out; }
  front.v1 = vF - WALL / 2;
  out.rooms.push(front);
  const back = { u0: hall.u0, u1: hall.u1, v0: vF + WALL / 2, v1: hall.v1 };
  const L = back.v1 - back.v0;
  // the corridor: straight on from the door (u = 0), moved so that there is room for rooms beside it
  const two = W >= GANG_W + 2 * (ROOM_MIN + 0.2);
  const one = !two && W >= GANG_W + ROOM_MIN + 0.2;
  if (!two && !one) return enSuite(out, prog, back, vF, rnd, wantStair);
  let gu;
  if (two) gu = Math.max(hall.u0 + ROOM_MIN + 0.2 + GANG_W / 2, Math.min(hall.u1 - ROOM_MIN - 0.2 - GANG_W / 2, 0));
  else gu = Math.abs(hall.u0 - 0) <= Math.abs(hall.u1 - 0) ? hall.u0 + GANG_W / 2 : hall.u1 - GANG_W / 2;
  const g0 = gu - GANG_W / 2, g1 = gu + GANG_W / 2;
  out.corridor = { u0: g0, u1: g1, v0: back.v0, v1: back.v1 };
  // the partition between the front room and the back zone, its doorway at the corridor
  out.parts.push({ axis: 'u', at: vF, from: hall.u0, to: hall.u1, doorAt: gu, doorW: Math.min(1.0, GANG_W - 0.1) });
  // the stair (and lift) at the end of the corridor: a well across the corridor and the side next to it
  let endV = back.v1;
  const sides = [];
  if (g0 - hall.u0 >= ROOM_MIN) sides.push({ u0: hall.u0, u1: g0, wallAt: g0, dir: -1 });
  if (hall.u1 - g1 >= ROOM_MIN) sides.push({ u0: g1, u1: hall.u1, wallAt: g1, dir: 1 });
  if (wantStair && L >= 3.0 + ROOM_MIN) {
    const sd = sides[0];
    const st = { id: 'trappenhuis', role: 'trap', u0: sd.dir < 0 ? sd.u0 : g0, u1: sd.dir < 0 ? g1 : sd.u1, v0: back.v1 - 3.0, v1: back.v1 };
    out.stair = { ...st, foot: { u: gu, v: st.v0 + 0.5 } };
    out.rooms.push(st);
    endV = st.v0;
    sd.v1 = endV;
    if (wantLift && sides[1]) {
      const sd2 = sides[1];
      const lw = Math.min(2.0, sd2.u1 - sd2.u0);
      const li = { id: 'lift', role: 'lift', u0: sd2.dir < 0 ? sd2.u1 - lw : sd2.u0, u1: sd2.dir < 0 ? sd2.u1 : sd2.u0 + lw, v0: back.v1 - 2.0, v1: back.v1 };
      out.lift = { ...li, door: { u: sd2.wallAt, v: (li.v0 + li.v1) / 2 } };
      out.rooms.push(li);
      out.parts.push({ axis: 'v', at: sd2.wallAt, from: li.v0, to: li.v1, doorAt: (li.v0 + li.v1) / 2, doorW: DOORWAY });
      if (li.u1 - li.u0 < sd2.u1 - sd2.u0 - 0.05) out.parts.push({ axis: 'v', at: sd2.dir < 0 ? li.u0 : li.u1, from: li.v0, to: li.v1, doorAt: null }); // the shaft wall
      sd2.v1 = li.v0;
      out.parts.push({ axis: 'u', at: li.v0, from: Math.min(li.u0, sd2.u0), to: Math.max(li.u1, sd2.u1), doorAt: null });
    }
    // the wall that closes the side room off from the stair well (the corridor runs into the well)
    out.parts.push({ axis: 'u', at: endV, from: sd.u0, to: sd.u1, doorAt: null });
  }
  out.corridor.v1 = Math.max(out.corridor.v0, endV);
  // the rooms on each side of the corridor, stacked along v, each with a doorway in the corridor wall
  const list = prog.back.slice();
  const queue = [];
  for (const sd of sides) {
    const v1 = sd.v1 ?? back.v1; // the side without the stair (or the lift) runs to the back wall
    const len = v1 - back.v0;
    if (len < ROOM_MIN) { sd.n = 0; continue; }
    sd.len = len; sd.v1 = v1;
    sd.n = Math.max(1, Math.floor(len / 2.4));
    queue.push(sd);
  }
  const cap = queue.reduce((n, s) => n + s.n, 0);
  const take = list.slice(0, Math.max(1, cap));
  // deal the rooms over the sides (the first, most important room on the longest side)
  queue.sort((a, b) => b.len - a.len);
  const per = queue.map(() => []);
  take.forEach((r, i) => { const k = queue.length > 1 ? (i % 2 === 0 ? 0 : 1) : 0; if (per[k].length < queue[k].n) per[k].push(r); else if (queue[1 - k] && per[1 - k].length < queue[1 - k].n) per[1 - k].push(r); });
  queue.forEach((sd, k) => {
    const rs = per[k];
    if (!rs.length) return;
    // the lengths: by weight, each at least its minimum
    const tot = rs.reduce((s, r) => s + r.w, 0);
    let lens = rs.map((r) => Math.max(r.min, sd.len * r.w / tot));
    const over = lens.reduce((s, x) => s + x, 0) - sd.len;
    if (over > 0) { const flex = lens.map((x, i) => x - rs[i].min); const ft = flex.reduce((s, x) => s + x, 0) || 1; lens = lens.map((x, i) => x - over * flex[i] / ft); }
    let v = back.v0;
    rs.forEach((r, i) => {
      const v1 = i === rs.length - 1 ? sd.v1 : v + lens[i];
      const room = { id: r.id, role: r.role, u0: sd.u0, u1: sd.u1, v0: v + (i ? WALL / 2 : 0), v1: v1 - (i < rs.length - 1 ? WALL / 2 : 0) };
      out.rooms.push(room);
      const dv = Math.min(room.v1 - 0.55, Math.max(room.v0 + 0.55, room.v0 + 0.5 + DOORWAY / 2 + rnd() * Math.max(0, room.v1 - room.v0 - 1.0 - DOORWAY)));
      out.parts.push({ axis: 'v', at: sd.wallAt, from: room.v0 - (i ? WALL / 2 : 0), to: v1, doorAt: dv, doorW: DOORWAY });
      if (i < rs.length - 1) out.parts.push({ axis: 'u', at: v1, from: sd.u0, to: sd.u1, doorAt: null });
      v = v1;
    });
  });
  return out;
}

// rooms one behind the other across the whole width, each opening into the one before (a narrow house, a deep shop)
function enSuite(out, prog, back, vF, rnd, wantStair) {
  const hallU0 = back.u0, hallU1 = back.u1;
  const at = Math.max(hallU0 + 0.55, Math.min(hallU1 - 0.55, 0));
  out.parts.push({ axis: 'u', at: vF, from: hallU0, to: hallU1, doorAt: at, doorW: DOORWAY });
  const L = back.v1 - back.v0;
  const n = Math.max(1, Math.min(prog.back.length + (wantStair ? 1 : 0), Math.floor(L / 2.6)));
  const rs = prog.back.slice(0, n - (wantStair && n > 1 ? 1 : 0));
  if (wantStair && n > 1) rs.push({ id: 'trappenhuis', role: 'trap', w: 0.8, min: 2.4 });
  // fewer rooms when their minimum depths do not fit (the stair, last, stays)
  while (rs.length > 1 && rs.reduce((s, r) => s + r.min + WALL, 0) > L) rs.splice(rs[rs.length - 1].role === 'trap' ? rs.length - 2 : rs.length - 1, 1);
  const tot = rs.reduce((s, r) => s + r.w, 0);
  let lens = rs.map((r) => Math.max(r.min, L * r.w / tot));
  const over = lens.reduce((s, x) => s + x, 0) - L;
  if (over > 0) { const flex = lens.map((x, i) => x - rs[i].min); const ft = flex.reduce((s, x) => s + x, 0) || 1; lens = lens.map((x, i) => x - over * flex[i] / ft); }
  let v = back.v0;
  rs.forEach((r, i) => {
    const v1 = i === rs.length - 1 ? back.v1 : v + lens[i];
    const room = { id: r.id, role: r.role, u0: hallU0, u1: hallU1, v0: v + (i ? WALL / 2 : 0), v1: Math.min(back.v1, v1) - (i < rs.length - 1 ? WALL / 2 : 0) };
    out.rooms.push(room);
    if (r.role === 'trap') out.stair = { ...room, foot: { u: at, v: room.v0 + 0.5 } };
    if (i < rs.length - 1) {
      const da = Math.max(hallU0 + 0.55, Math.min(hallU1 - 0.55, at + (rnd() - 0.5) * 0.8));
      out.parts.push({ axis: 'u', at: v1, from: hallU0, to: hallU1, doorAt: da, doorW: DOORWAY });
    }
    v = v1;
  });
  return out;
}

// --- checks (the test and the layout use them) --------------------------------------------------------------------------------
// every room reached from the front door through the doorways: a flood over a grid of `cell` metres, walls block, doorways pass
export function roomsReachable(plan, hall, cell = 0.2) {
  const nu = Math.ceil((hall.u1 - hall.u0) / cell), nv = Math.ceil((hall.v1 - hall.v0) / cell);
  const blocked = new Uint8Array(nu * nv);
  const cellAt = (u, v) => [Math.floor((u - hall.u0) / cell), Math.floor((v - hall.v0) / cell)];
  for (const p of plan.parts) {
    for (let i = 0; i < nu; i++) for (let k = 0; k < nv; k++) {
      const u = hall.u0 + (i + 0.5) * cell, v = hall.v0 + (k + 0.5) * cell;
      const along = p.axis === 'u' ? u : v, across = p.axis === 'u' ? v : u;
      if (Math.abs(across - p.at) > WALL / 2 + cell / 2) continue;
      if (along < p.from - 1e-6 || along > p.to + 1e-6) continue;
      if (p.doorAt !== null && p.doorAt !== undefined && Math.abs(along - p.doorAt) < p.doorW / 2 - cell / 2) continue;
      blocked[i * nv + k] = 1;
    }
  }
  const seen = new Uint8Array(nu * nv);
  const [si, sk] = cellAt(0, hall.v0 + 0.3);
  const q = [[Math.max(0, Math.min(nu - 1, si)), Math.max(0, Math.min(nv - 1, sk))]];
  seen[q[0][0] * nv + q[0][1]] = 1;
  while (q.length) {
    const [i, k] = q.pop();
    for (const [di, dk] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const a = i + di, c = k + dk;
      if (a < 0 || c < 0 || a >= nu || c >= nv) continue;
      const j = a * nv + c;
      if (seen[j] || blocked[j]) continue;
      seen[j] = 1; q.push([a, c]);
    }
  }
  const reached = (r) => { const [i, k] = cellAt((r.u0 + r.u1) / 2, (r.v0 + r.v1) / 2); return !!seen[Math.max(0, Math.min(nu - 1, i)) * nv + Math.max(0, Math.min(nv - 1, k))]; };
  return plan.rooms.map((r) => ({ id: r.id, ok: reached(r) }));
}
export const roomsOverlap = (rooms) => {
  for (let i = 0; i < rooms.length; i++) for (let k = i + 1; k < rooms.length; k++) {
    const a = rooms[i], b = rooms[k];
    if (a.u0 < b.u1 - 0.01 && a.u1 > b.u0 + 0.01 && a.v0 < b.v1 - 0.01 && a.v1 > b.v0 + 0.01) return [a.id, b.id];
  }
  return null;
};
