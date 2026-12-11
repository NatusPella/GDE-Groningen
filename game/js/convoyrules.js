// De afstandsregels van de colonne (puur, geen imports: scripts/convoy_test.mjs). convoy.js doet de voertuigen.
//
// F3r (#1460): de regels gelden per schakel: elk lid tot wie er vlak voor hem rijdt (de eerste: tot de leider), langs het spoor
// van de leider. Tot F3r telde de afstand tot de leider: zes voertuigen met hun volgafstand zijn bij 6 m/s al 110 tot 145 m lang,
// dus de laatste stond altijd bijna op "achterop" en de leider (en de spelbot) kroop: de eerste etappe duurde 13 tot 18 minuten.
// Het tempo is een rubber-band zoals de achtervolger van F3l (pursuerpace.js): wie achter zijn voorganger ligt, rijdt harder
// (tot zijn eigen top), wie te dicht zit, wacht. Zo rijdt de colonne op het tempo van de speler, zolang die niet harder gaat dan
// de traagste (de trekker en de fatbike, rond 11 m/s).

export const CONVOY = {
  trailStep: 8,      // m between the trail points of the leader
  linkGap: 24,       // m to the one in front: where the rubber band aims (a bus is 12 m long, plus a following gap)
  goalLead: 60,      // m: a member's goal lies this far ahead of itself on the leader's trail (4 s at speed, whichever is more): close
                     // enough that every junction choice follows the leader, far enough that it does not brake for the end of its route
  warnGap: 100,      // m to the one in front: "raakt achterop. Even wachten." (a bus with a trailer that turns falls 60-100 m back)
  maxGap: 160,       // m to the one in front for lagSecs: the column falls apart
  lagSecs: 12,
  warnEvery: 20,     // s: at most one "raakt achterop" per member this often (a link round warnGap gave one every few seconds)
  minCruise: 3,      // m/s: the slowest a member is asked to drive (it brakes for the one in front and the route end itself; above 2
                     // so the traffic AI still sees a member that cannot move as stuck and backs off: traffic.js stuckFor)
  catchUp: 0.3,      // m/s faster per metre beyond linkGap
  holdCruise: 0.5,   // m/s: close enough behind the one in front (the rubber band asks for nothing): wait. Not 0 (traffic.js reads 0 as
                     // "no cruise"), below 2 so the traffic AI does not count it as stuck. With minCruise the column crept round a stopped
                     // leader and boxed the snack van in (stage 3, F3r)
  // the rubber band out of sight: further than nearView from the leader a member may close up to the leader's speed plus boostMargin
  // (at most boostMax), also beyond its own top. Close to the snackwagen everyone drives its own top (the tractor 12 m/s)
  nearView: 35,
  boostMargin: 5,
  boostMax: 20,
  // a member out of sight (further than regroupView from the leader) that has not moved moveM metres in stuckSecs while it should
  // close up, or that is further than warnGap behind another member for lostSecs, is put back on the trail behind the one in front.
  // The traffic AI can get stuck or lost: a bike against a kerb in the Atlasstraat, a tractor turning in circles on a farm track of
  // 15 m, the bus that turned round on the Heereweg. Behind the leader only while he waits (slower than waitSpeed): who drives away
  // from the column, splits it.
  regroupView: 80,
  stuckSecs: 10,
  moveM: 3,
  lostSecs: 6,
  waitSpeed: 3,
  cutRange: 7,       // m: the limo touches a member
  cutEvery: 5,       // s between two cuts of the limo
};

// Add the position to the leader's trail when it moved a trailStep.
export function pushTrail(trail, x, y, step = CONVOY.trailStep) {
  const last = trail[trail.length - 1];
  if (!last || Math.hypot(x - last.x, y - last.y) >= step) { trail.push({ x, y }); if (trail.length > 400) trail.shift(); }
  return trail;
}

// Metres from the leader (lx, ly) back along his trail to the trail point nearest (x, y); the distance from that point counts too
// (a member on another road). Without a trail: the straight distance to the leader.
export function trailAlong(trail, lx, ly, x, y, step = CONVOY.trailStep) {
  const n = trail.length;
  if (!n) return Math.hypot(x - lx, y - ly);
  let bd = Infinity;
  for (let k = n - 1; k >= 0; k--) bd = Math.min(bd, Math.hypot(trail[k].x - x, trail[k].y - y));
  // the newest nearest point of a pass (a dip in the distance about as deep as the nearest): where the leader drove back over his own road (he turned round at Aduard), the
  // old pass lay just as near and a member right behind him counted as hundreds of metres back (F3r)
  let bi = n - 1;
  const dk = (k) => Math.hypot(trail[k].x - x, trail[k].y - y);
  while (bi > 0 && (dk(bi) > bd + CONVOY.trailStep || dk(bi - 1) < dk(bi))) bi--;
  bd = Math.hypot(trail[bi].x - x, trail[bi].y - y);
  return Math.hypot(lx - trail[n - 1].x, ly - trail[n - 1].y) + (n - 1 - bi) * step + bd;
}

// F3r: the point `back` metres behind (x, y) along a road polyline `pts` (against `angle`, the leader's heading), with the heading
// toward the leader there; null when the road ends first.
export function behindAlong(pts, x, y, angle, back) {
  if (!pts || pts.length < 2) return null;
  let k0 = 0, bd = Infinity, cx = x, cy = y;
  for (let k = 0; k < pts.length - 1; k++) {
    const [ax, ay] = pts[k], [bx, by] = pts[k + 1];
    const dx = bx - ax, dy = by - ay, L2 = dx * dx + dy * dy || 1;
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / L2));
    const px = ax + dx * t, py = ay + dy * t, d = Math.hypot(x - px, y - py);
    if (d < bd) { bd = d; k0 = k; cx = px; cy = py; }
  }
  // the order of pts runs with the leader's heading: behind him is toward the start of the road
  const fwd = (pts[k0 + 1][0] - pts[k0][0]) * Math.cos(angle) + (pts[k0 + 1][1] - pts[k0][1]) * Math.sin(angle) >= 0;
  let left = back, k = fwd ? k0 : k0 + 1;
  for (;;) {
    if (k < 0 || k >= pts.length) return null;
    const [nx, ny] = pts[k], L = Math.hypot(nx - cx, ny - cy);
    if (L >= left && L > 0) {
      const f = left / L, x2 = cx + (nx - cx) * f, y2 = cy + (ny - cy) * f;
      return { x: x2, y: y2, angle: Math.atan2(cy - ny, cx - nx) };
    }
    left -= L; cx = nx; cy = ny; k += fwd ? -1 : 1;
  }
}

// The trail point `along` metres behind the leader (the start of the trail when it is shorter).
export function trailPointAt(trail, along, step = CONVOY.trailStep) {
  if (!trail.length) return null;
  return trail[Math.max(0, trail.length - 1 - Math.floor(Math.max(0, along) / step))];
}

// The line in driving order. alongs: metres behind the leader per member (not finite: gone). Per member: `ahead` (the index of the
// one in front, -1 for the leader) and `link` (metres to him); `near`: how many are still one line with the leader (every link up
// to them within warnGap). pos (optional): [{x, y}] per member and lead {x, y}: a link is never longer than the straight distance (a
// member on a road next to the trail, the start in the farmyard, counted its distance to the trail on top and stayed "far behind"
// while it was right behind the one in front).
export function convoyChain(alongs, pos = null, lead = null) {
  const order = alongs.map((_, i) => i).filter((i) => Number.isFinite(alongs[i])).sort((a, b) => alongs[a] - alongs[b]);
  const link = alongs.map(() => Infinity), ahead = alongs.map(() => -1);
  let prev = 0, prevI = -1, near = 0, whole = true;
  for (const i of order) {
    link[i] = Math.max(0, alongs[i] - prev);
    if (pos && lead) { const o = prevI < 0 ? lead : pos[prevI]; link[i] = Math.min(link[i], Math.hypot(pos[i].x - o.x, pos[i].y - o.y)); }
    ahead[i] = prevI;
    if (whole && link[i] <= CONVOY.warnGap) near++; else whole = false;
    prev = alongs[i]; prevI = i;
  }
  return { order, link, ahead, near };
}

// The rubber band: the speed of the one in front, plus catchUp per metre the link is longer than linkGap (minus when shorter);
// holdCruise when that asks for nothing and the one in front is the leader (mayHold): it waits. Behind another member it keeps
// minCruise: the order along the trail is not always the order on the road, and two members that both waited stood still for good.
export function memberCruise(aheadSpeed, link, top, mayHold = true) {
  const want = Math.abs(aheadSpeed || 0) + (link - CONVOY.linkGap) * CONVOY.catchUp;
  if (want <= 0 && mayHold) return CONVOY.holdCruise;
  return Math.max(CONVOY.minCruise, Math.min(top, want));
}

// The top a member may drive now (memberCruise's `top`): its own top close to the leader, the leader's pace plus a margin further back.
export function memberTop(ownTop, leadSpeed, dLead) {
  if (!(dLead > CONVOY.nearView)) return ownTop;
  return Math.max(ownTop, Math.min(CONVOY.boostMax, Math.abs(leadSpeed || 0) + CONVOY.boostMargin));
}

// Regroup bookkeeping per member (m.markX/markY/markT: where and when it last moved moveM metres; m.lostT: seconds far behind
// another member). behindMember: the one in front is a member, not the leader; leadSpeed: the leader's speed. True: put it back on the trail.
export function regroupStep(m, x, y, now, dt, link, dLead, behindMember, leadSpeed = 0) {
  m.lostT = (behindMember || Math.abs(leadSpeed) < CONVOY.waitSpeed) && link > CONVOY.warnGap ? (m.lostT || 0) + dt : 0;
  const moved = m.markT == null || Math.hypot(x - m.markX, y - m.markY) > CONVOY.moveM || link <= CONVOY.linkGap;
  if (moved) { m.markX = x; m.markY = y; m.markT = now; }
  if (!(dLead > CONVOY.regroupView)) return false;
  if (m.lostT < CONVOY.lostSecs && (moved || now - m.markT < CONVOY.stuckSecs)) return false;
  m.markT = now; m.lostT = 0;
  return true;
}

// The metres behind the leader where a member goes back on the trail: behind the one in front, out of sight.
export const regroupAlong = (aheadAlong) => Math.max(aheadAlong + CONVOY.linkGap, CONVOY.regroupView + 10);

// Besluit eigenaar 11-12: een etappe van de colonne (M23) duurt 4 tot 6 minuten, met hetzelfde verhaal en dezelfde scènes. Over de echte
// wegen (4,6, 6,4 en 6,0 km) haalt een colonne met een trekker van 12 m/s dat niet: 9 tot 16 minuten (F3r). Daarom een doorrit: na
// `after` seconden rijden met de colonne bij elkaar springt het beeld (het laadscherm van een sprong) naar een punt `keep` meter voor het
// doel langs de weg, en de colonne staat daar weer achter de snackwagen (missions.js skipAhead, de etappes in missions_akte5.js).
// minRest: verder dan dit voor dat punt moet de leider nog zijn, anders is er niets in te korten; minSpeed: alleen onderweg, niet stilstaand.
export const SKIP_AHEAD = { minRest: 500, minSpeed: 2, together: 0.7 };

// The point `keep` metres before the end of a road path ([[x, y], ...]), heading along the path: { x, y, angle, along }, or null when
// the path is shorter than keep + minRest (nothing worth skipping).
export function pointBeforeEnd(path, keep) {
  if (!Array.isArray(path) || path.length < 2 || !(keep > 0)) return null;
  let total = 0;
  for (let i = 1; i < path.length; i++) total += Math.hypot(path[i][0] - path[i - 1][0], path[i][1] - path[i - 1][1]);
  if (!(total >= keep + SKIP_AHEAD.minRest)) return null;
  let rest = keep;
  for (let i = path.length - 1; i > 0; i--) {
    const a = path[i - 1], b = path[i], len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (len >= rest && len > 0) {
      const f = (len - rest) / len;
      return { x: a[0] + (b[0] - a[0]) * f, y: a[1] + (b[1] - a[1]) * f, angle: Math.atan2(b[1] - a[1], b[0] - a[0]), along: total - keep };
    }
    rest -= len;
  }
  return null;
}

// Is it time for the skip? s = { t, after, near, total, speed, inCar, ready, distLead, distPoint }: after `after` s, with the column
// together (as much as the end of a stage asks), the leader driving in the mission car, the tiles at the point in, and the leader still
// well before the point (nobody is sent back).
export function skipAheadDue(s) {
  return !!s && !!s.ready && !!s.inCar && s.t >= s.after && s.total > 0 && s.near >= Math.ceil(s.total * SKIP_AHEAD.together) &&
    Math.abs(s.speed || 0) >= SKIP_AHEAD.minSpeed && s.distLead > s.distPoint + SKIP_AHEAD.minRest;
}

// Lag bookkeeping: seconds a member has been further than maxGap behind the one in front, and the warnings on the way.
export function lagStep(m, gap, dt) {
  m.lagT = gap > CONVOY.maxGap ? (m.lagT || 0) + dt : Math.max(0, (m.lagT || 0) - dt * 2);
  m.warnCd = Math.max(0, (m.warnCd || 0) - dt);
  const warn = gap > CONVOY.warnGap && !m.warned && m.warnCd <= 0;
  if (warn) m.warnCd = CONVOY.warnEvery;
  if (gap <= CONVOY.warnGap * 0.7) m.warned = false;
  if (warn) m.warned = true;
  return { warn, split: m.lagT > CONVOY.lagSecs };
}
