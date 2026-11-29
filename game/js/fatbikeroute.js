// M08 Fatbikes ontwijken: de fatbikes komen aan op de weg waar de speler loopt, niet op een vaste baan.
// Puur en deterministisch: geen DOM, geen three.js, geen Math.random (de aanroeper geeft een rng). Alleen de kaartvraag roadsNear.
//
//   snapToNet(map, x, y)                 het dichtstbijzijnde wegpunt (eerst binnen snapMax, anders binnen fallbackMax)
//   chainPath(map, snap, sign, maxLen)   een pad langs het wegennet vanaf dat punt, over kruisingen heen
//   planRide(map, actor, opts)           een rit: pad, startpunt buiten beeld, richting naar de speler, halve breedte
//   createStream / streamTick            de losse stroom tussen de golven door: tempo en maximum per speler
//   rideHalfWidth(road)                  hoe breed de fiets zich over de weg mag bewegen (weg, fietspad of pad)
//
// Eerlijkheid: een fiets verschijnt nooit dichter bij de speler dan genoeg voor de reactietijd (minReact seconden bij zijn
// snelheid, minstens minSpawnDist) en nooit verder dan maxSpawnDist; de rit loopt alleen over wegpunten van de kaart.
//
// Samen spelen: elke speler te voet krijgt zijn eigen stroom en eigen golven (voortgang per speler, #429); de fietsen zijn
// voertuigen in de wereld van wie het spel opende en elke meespeler kan geraakt worden (missionlanes.js).
export const FLOW = {
  minSpawnDist: 34,    // m: nooit dichterbij verschijnen dan dit (hemelsbreed)
  minReact: 4.2,       // s: reactietijd bij de snelheid van de fiets
  maxSpawnDist: 105,   // m: verder dan dit is de fiets niet te zien en telt hij niet
  snapMax: 18,         // m: binnen deze afstand van een weg loopt de speler "op" die weg
  fallbackMax: 160,    // m: staat de speler ver van elke weg, dan het dichtstbijzijnde pad binnen dit bereik
  chainLen: 190,       // m: zo ver bouwen we het pad aan elke kant van de speler
  hopMax: 14,          // maximaal aantal kruisingen in een pad
  joinTol: 2.5,        // m: een weg sluit hier aan op het einde van de vorige
  maxTurn: 1.9,        // rad: scherpere bochten dan dit volgt een fiets niet
  despawnDist: 135,    // m: een fiets verder dan dit van zijn speler verdwijnt
  nearR: 110,          // m: fietsen binnen deze straal tellen voor het maximum van een speler
  maxPerPlayer: 7,
  streamFirst: 2.5,    // s: de eerste losse fiets na de start
  streamSlow: 7.5,     // s tussen losse fietsen aan het begin
  streamFast: 4.0,     // s tussen losse fietsen aan het eind
  narrowHw: 1.5,       // een pad smaller dan dit: de fietsen rijden iets rustiger
};

const hypot = Math.hypot;
const CAT_PREF = { cycle: 1, foot: 0.9, minor: 1, normal: 0.8, major: 0.5 };

// Alleen wegen waar een fiets echt rijdt: geen verhoogde of verzonken autoweg (ring), geen lege polylijn.
export function usable(r) {
  if (!r || !r.pts || r.pts.length < 2) return false;
  if (r.z && r.cat !== 'foot' && r.cat !== 'cycle') return false;
  return true;
}

export function rideHalfWidth(road) {
  const w = road && Number.isFinite(road.width) ? road.width : 3;
  if (road && (road.cat === 'foot' || road.cat === 'cycle')) return Math.max(0.8, Math.min(2.4, w / 2));
  return Math.max(1.6, Math.min(5.2, w / 2 + 1.2)); // de rijbaan en de stoep ernaast ("over de stoep")
}

function onSeg(x, y, a, b) {
  const abx = b[0] - a[0], aby = b[1] - a[1], l2 = abx * abx + aby * aby;
  const t = l2 > 1e-9 ? Math.max(0, Math.min(1, ((x - a[0]) * abx + (y - a[1]) * aby) / l2)) : 0;
  const cx = a[0] + abx * t, cy = a[1] + aby * t;
  return { x: cx, y: cy, t, d: hypot(x - cx, y - cy) };
}

export function snapToNet(map, x, y, opts = {}) {
  const snapMax = opts.snapMax ?? FLOW.snapMax, fbMax = opts.fallbackMax ?? FLOW.fallbackMax;
  let best = null;
  for (const r of map.roadsNear(x, y, fbMax)) {
    if (!usable(r)) continue;
    const P = r.pts;
    for (let i = 0; i < P.length - 1; i++) {
      const q = onSeg(x, y, P[i], P[i + 1]);
      // binnen snapMax wint een fijner gewogen weg (een fietspad boven een brede autoweg ernaast), daarbuiten de afstand
      const score = q.d - (q.d < snapMax ? (CAT_PREF[r.cat] ?? 0.7) * 1.5 : 0);
      if (!best || score < best.score) best = { x: q.x, y: q.y, road: r, seg: i, t: q.t, d: q.d, score };
    }
  }
  if (!best || best.d > fbMax) return null;
  best.fallback = best.d > snapMax;
  return best;
}

// De hoekverschil tussen twee richtingen (rad, 0 tot pi).
const turn = (a, b) => { let d = Math.abs(a - b) % (Math.PI * 2); return d > Math.PI ? Math.PI * 2 - d : d; };

// De hoekpunten van een weg vanaf een punt in een richting (sign +1: naar het einde van de polylijn, -1: naar het begin).
function verts(road, seg, x, y, sign) {
  const P = road.pts, v = [[x, y]];
  if (sign > 0) for (let i = seg + 1; i < P.length; i++) v.push([P[i][0], P[i][1]]);
  else for (let i = seg; i >= 0; i--) v.push([P[i][0], P[i][1]]);
  return v;
}

function pushVerts(out, v) {
  for (let i = 1; i < v.length; i++) {
    const l = out[out.length - 1];
    if (hypot(v[i][0] - l[0], v[i][1] - l[1]) > 0.05) out.push(v[i]);
  }
}

const pathLen = (pts) => { let s = 0; for (let i = 1; i < pts.length; i++) s += hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); return s; };

// Een pad van maxLen meter langs het net: eerst de weg zelf, dan de aansluitende weg die het meest rechtdoor gaat.
export function chainPath(map, snap, sign, maxLen = FLOW.chainLen) {
  const pts = [[snap.x, snap.y]];
  const used = new Set([snap.road]);
  pushVerts(pts, verts(snap.road, snap.seg, snap.x, snap.y, sign));
  for (let hop = 0; hop < FLOW.hopMax && pathLen(pts) < maxLen; hop++) {
    const n = pts.length, E = pts[n - 1], prev = pts[n - 2] || E;
    const heading = Math.atan2(E[1] - prev[1], E[0] - prev[0]);
    let best = null;
    for (const r of map.roadsNear(E[0], E[1], FLOW.joinTol + 1)) {
      if (used.has(r) || !usable(r)) continue;
      const P = r.pts;
      for (let i = 0; i < P.length - 1; i++) {
        const q = onSeg(E[0], E[1], P[i], P[i + 1]);
        if (q.d > FLOW.joinTol) continue;
        for (const sg of [1, -1]) {
          const to = sg > 0 ? P[i + 1] : P[i];
          const dx = to[0] - q.x, dy = to[1] - q.y;
          if (hypot(dx, dy) < 0.3) continue;
          const tr = turn(Math.atan2(dy, dx), heading);
          if (tr > FLOW.maxTurn) continue;
          const score = tr - (CAT_PREF[r.cat] ?? 0.7) * 0.3;
          if (!best || score < best.score) best = { r, i, q, sg, score };
        }
      }
    }
    if (!best) break;
    used.add(best.r);
    pushVerts(pts, verts(best.r, best.i, best.q.x, best.q.y, best.sg));
  }
  return { pts, len: pathLen(pts) };
}

function cumOf(pts) {
  const cum = [0];
  for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  return cum;
}

function pointAt(g, s) {
  s = Math.max(0, Math.min(g.len, s));
  let i = 0;
  while (i < g.pts.length - 2 && g.cum[i + 1] < s) i++;
  const a = g.pts[i], b = g.pts[i + 1], t = (s - g.cum[i]) / (g.cum[i + 1] - g.cum[i] || 1);
  return { x: a[0] + (b[0] - a[0]) * t, y: a[1] + (b[1] - a[1]) * t };
}
export { pointAt as ridePointAt };

// Een rit voor één speler. actor: { x, y }. opts:
//   side 'ahead' (tegemoet) of 'behind' (van achteren), want: gewenste afstand langs het pad (m), speed: m/s van de fiets,
//   heading: { x, y } = waar de speler heen moet (bepaalt wat "voor" is), others: andere spelers (ook zij houden afstand),
//   blocked(x, y): true op een gebouw of in het water.
// Geeft { g: {pts, cum, len}, s, dir, hw, cat, width, spawnDist, ahead, fallback, snap } of null als er geen weg in de buurt is.
export function planRide(map, actor, opts = {}) {
  const snap = snapToNet(map, actor.x, actor.y, opts);
  if (!snap) return null;
  const P = snap.road.pts, a = P[snap.seg], b = P[snap.seg + 1];
  const tx = b[0] - a[0], ty = b[1] - a[1];
  const hd = opts.heading;
  const aheadSign = hd && (hd.x * tx + hd.y * ty) < 0 ? -1 : 1; // de wegrichting die naar het doel wijst
  const A = chainPath(map, snap, aheadSign, opts.chainLen), B = chainPath(map, snap, -aheadSign, opts.chainLen);
  const pts = B.pts.slice().reverse();
  pushVerts(pts, A.pts);
  const g = { pts, cum: cumOf(pts), len: 0 };
  g.len = g.cum[g.cum.length - 1];
  const sSnap = B.len;
  const speed = opts.speed ?? 7;
  const need = Math.max(FLOW.minSpawnDist, speed * FLOW.minReact);
  const others = opts.others || [];
  const sides = opts.side === 'behind' ? [-1, 1] : [1, -1];
  for (const sgn of sides) {
    // loop vanaf het gewenste punt naar buiten tot de afstand hemelsbreed groot genoeg is
    for (let arc = Math.max(0, opts.want ?? 0); arc <= FLOW.chainLen + 20; arc += 2) {
      const s = sSnap + sgn * arc;
      if (s < 0 || s > g.len) break;
      const q = pointAt(g, s);
      const d = hypot(q.x - actor.x, q.y - actor.y);
      if (d < need) continue;
      if (d > FLOW.maxSpawnDist) break;
      if (others.some((o) => hypot(q.x - o.x, q.y - o.y) < need * 0.7)) continue;
      if (opts.blocked && opts.blocked(q.x, q.y)) continue;
      return { g, s, dir: -sgn, hw: rideHalfWidth(snap.road), cat: snap.road.cat, width: snap.road.width, spawnDist: d, ahead: sgn > 0, fallback: snap.fallback, snap, sSnap, need };
    }
  }
  return null;
}

// --- de losse stroom --------------------------------------------------------------------------

export function createStream() { return { t: FLOW.streamFirst, flip: 0, n: 0 }; }

// progress 0..1 langs de missie: het tempo loopt op. alive: het aantal fietsen binnen nearR van deze speler.
// Geeft { side, want } als er nu een fiets bij hoort, anders null. Wisselt tegemoet en van achteren af (twee op drie tegemoet).
export function streamTick(st, dt, progress, alive, rng) {
  st.t -= dt;
  if (st.t > 0) return null;
  const p = Math.max(0, Math.min(1, progress));
  st.t = (FLOW.streamSlow + (FLOW.streamFast - FLOW.streamSlow) * p) * (0.7 + rng() * 0.6);
  if (alive >= FLOW.maxPerPlayer) return null;
  st.n++;
  const behind = st.n % 3 === 0;
  return { side: behind ? 'behind' : 'ahead', want: FLOW.minSpawnDist + rng() * 30 };
}
