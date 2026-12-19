// De bewegwijzering (docs/BEWEGWIJZERING.md): welke plaatsen een wegwijzer noemt, met welke pijl en hoeveel km, gerouteerd over het
// echte wegennet van de provincie (roadgraph.js-rijen, provincie-roads.json.gz). Puur: geen DOM, geen THREE.
//
//   buildWayfinding(rows, places, opts) -> { boards, stats }   de bouwstap (scripts/world/build_wegwijzers.mjs); seconden
//   encodeWayfinding(res) / decodeWayfinding(json)               het bestand wegwijzers.json.gz naast de tegels
//   setWayfinding(data) / wayfindingItemsIn(inTile)              het spel: de borden van een tegel als meubelitems (placesigns.js)
//   loadWayfinding(base)                                         fetch + decode (browser)
//
// Werkwijze: een graaf uit de rijen (knopen op 0,5 m); per bestemming (stad, de 15 kernen, de dorpen) een omgekeerde Dijkstra in
// reistijd, met de afstand in meters ernaast; bij elk beslispunt (drie of meer takken, waarvan twee gebiedsontsluitingswegen of
// hoger) gaat een bestemming de tak op waarlangs zijn snelste route begint. De pijlhoek is de hoek tussen de aanrijrichting en die
// tak op 25 m (de echte vorm van de kruising), een rotonde is een geheel (de ring als knoop, de uitgangen als takken). Per tak hooguit
// twee plaatsen (nabij, dan het grootste doel verder weg), per bord hooguit vier regels, nooit twee keer dezelfde plaats.
// Borden: de beslissingswegwijzer (K7) of de plattegrond (rotonde) voor de kruising, een voorwegwijzer (K6) 200 m ervoor op
// een hoofdweg, en een bevestigingsbord (met km) 150 m na de kruising. Elk bord hoort bij een aanrijrichting.
// Bestemmingen: officiele namen uit de plaatsdata (worldplaces), 'Groningen' voor de stad; geen merken.

// reistijd per wegsoort (km/h) voor de routering; 1 snelweg .. 7 woonstraat (roadgraph.js KIND_OF_TYPE)
const KMH = [0, 100, 60, 80, 70, 60, 45, 30];
export const WAYFIND = {
  near: 12000,      // m: een dorp staat op een wegwijzer tot zo ver (hemelsbreed)
  town: 40000,      // m: een kern
  city: 90000,      // m: de stad
  minAway: 1200,    // m: de eigen plaats staat er niet op
  perArm: 2, maxLines: 4,
  armProbe: 25,     // m: de richting van een tak
  pre: 200, post: 150, before: 18,
};

const keyOf = (x, y) => Math.round(x * 2) * 1048576 + Math.round(y * 2);

function buildGraph(rows) {
  const ids = new Map(), xs = [], ys = [];
  const node = (x, y) => { const k = keyOf(x, y); let i = ids.get(k); if (i === undefined) { i = xs.length; ids.set(k, i); xs.push(x); ys.push(y); } return i; };
  const ea = [], eb = [], el = [], ek = [], eo = [], ew = [];
  for (const r of rows) {
    if (!r.pts || r.pts.length < 2 || !(r.kind >= 1 && r.kind <= 7)) continue;
    let a = node(r.pts[0][0], r.pts[0][1]);
    for (let i = 1; i < r.pts.length; i++) {
      const b = node(r.pts[i][0], r.pts[i][1]);
      if (a === b) continue;
      ea.push(a); eb.push(b); el.push(Math.hypot(xs[b] - xs[a], ys[b] - ys[a])); ek.push(r.kind); eo.push(r.oneway ? 1 : 0); ew.push(r.w || 6);
      a = b;
    }
  }
  const N = xs.length, M = ea.length;
  // und: alle buren (beide kanten); per buur: de kant, of je erover van de knoop af mag rijden (out) en ernaartoe (in)
  const deg = new Int32Array(N + 1);
  for (let e = 0; e < M; e++) { deg[ea[e] + 1]++; deg[eb[e] + 1]++; }
  for (let i = 0; i < N; i++) deg[i + 1] += deg[i];
  const start = deg.slice(), fill = deg.slice(0, N);
  const nb = new Int32Array(2 * M), ne = new Int32Array(2 * M), nout = new Uint8Array(2 * M), nin = new Uint8Array(2 * M);
  for (let e = 0; e < M; e++) {
    let k = fill[ea[e]]++; nb[k] = eb[e]; ne[k] = e; nout[k] = 1; nin[k] = eo[e] ? 0 : 1;
    k = fill[eb[e]]++; nb[k] = ea[e]; ne[k] = e; nout[k] = eo[e] ? 0 : 1; nin[k] = 1;
  }
  return { N, M, xs, ys, ea, eb, el, ek, eo, ew, start, nb, ne, nout, nin };
}

// Omgekeerde Dijkstra naar knoop t: cost[u] (s) en dist[u] (m) van u naar t, next[u] de volgende knoop op die route
function towards(G, t, maxCost) {
  const cost = new Float64Array(G.N).fill(Infinity), dist = new Float64Array(G.N), next = new Int32Array(G.N).fill(-1);
  const hk = [], hv = [];
  const push = (d, v) => { let i = hk.length; hk.push(d); hv.push(v); while (i > 0) { const p = (i - 1) >> 1; if (hk[p] <= d) break; hk[i] = hk[p]; hv[i] = hv[p]; i = p; } hk[i] = d; hv[i] = v; };
  const pop = () => { const d = hk[0], v = hv[0], ld = hk.pop(), lv = hv.pop(); const n = hk.length; if (n) { let i = 0; for (;;) { let k = 2 * i + 1; if (k >= n) break; if (k + 1 < n && hk[k + 1] < hk[k]) k++; if (hk[k] >= ld) break; hk[i] = hk[k]; hv[i] = hv[k]; i = k; } hk[i] = ld; hv[i] = lv; } return [d, v]; };
  cost[t] = 0; push(0, t);
  while (hk.length) {
    const [d, v] = pop();
    if (d > cost[v]) continue;
    if (d > maxCost) break;
    // wie mag naar v rijden: een buur u met een kant waarover je van u naar v mag
    for (let k = G.start[v]; k < G.start[v + 1]; k++) {
      if (!G.nin[k]) continue;
      const u = G.nb[k], e = G.ne[k];
      const nd = d + G.el[e] / (KMH[G.ek[e]] / 3.6);
      if (nd >= cost[u]) continue;
      cost[u] = nd; dist[u] = dist[v] + G.el[e]; next[u] = v;
      push(nd, u);
    }
  }
  return { cost, dist, next };
}

// een tak van knoop n over buur k: de knopen langs de weg tot ~len m (door knopen met twee buren), de richting op 25 m
function walkArm(G, n, k, len) {
  const pts = [n];
  let prev = n, cur = G.nb[k], acc = G.el[G.ne[k]];
  pts.push(cur);
  while (acc < len) {
    const d = G.start[cur + 1] - G.start[cur];
    if (d !== 2) break;
    const k0 = G.start[cur], nx = G.nb[k0] === prev ? G.nb[k0 + 1] : G.nb[k0];
    if (nx === prev) break;
    acc += G.el[G.ne[G.nb[k0] === prev ? k0 + 1 : k0]];
    prev = cur; cur = nx; pts.push(cur);
  }
  return { pts, len: acc, end: cur };
}
// het punt s m langs een tak (van de knoop af)
function pointAlong(G, pts, s) {
  let acc = 0;
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1], b = pts[i], L = Math.hypot(G.xs[b] - G.xs[a], G.ys[b] - G.ys[a]);
    if (acc + L >= s) { const t = (s - acc) / (L || 1); return { x: G.xs[a] + (G.xs[b] - G.xs[a]) * t, y: G.ys[a] + (G.ys[b] - G.ys[a]) * t, ux: (G.xs[b] - G.xs[a]) / (L || 1), uy: (G.ys[b] - G.ys[a]) / (L || 1) }; }
    acc += L;
  }
  return null;
}
// de hoek (graden, + = rechtsaf; y wijst naar het zuiden, dus met de klok mee is rechts) van richting h naar richting e
export const turnDeg = (hx, hy, ex, ey) => Math.round(Math.atan2(hx * ey - hy * ex, hx * ex + hy * ey) * 180 / Math.PI);

// De rotondes: korte lussen van eenrichtingskanten (hoogstens 400 m rond). ringOf[n] = ring-id of -1
function findRings(G) {
  const ringOf = new Int32Array(G.N).fill(-1), rings = [];
  const outOne = (u) => { const r = []; for (let k = G.start[u]; k < G.start[u + 1]; k++) if (G.nout[k] && !G.nin[k]) r.push(k); return r; };
  for (let s = 0; s < G.N; s++) {
    if (ringOf[s] >= 0) continue;
    const o = outOne(s);
    if (o.length !== 1) continue;
    const path = [s];
    let cur = G.nb[o[0]], acc = G.el[G.ne[o[0]]], ok = false;
    for (let step = 0; step < 80 && acc < 400; step++) {
      if (cur === s) { ok = true; break; }
      if (ringOf[cur] >= 0) break;
      const oc = outOne(cur);
      if (oc.length !== 1) break;
      path.push(cur);
      acc += G.el[G.ne[oc[0]]]; cur = G.nb[oc[0]];
    }
    if (!ok || path.length < 3 || acc < 40) continue;
    let cx = 0, cy = 0;
    for (const n of path) { cx += G.xs[n]; cy += G.ys[n]; }
    const id = rings.length;
    rings.push({ nodes: path, x: cx / path.length, y: cy / path.length, len: acc });
    for (const n of path) ringOf[n] = id;
  }
  return { ringOf, rings };
}

// Beslispunten: een gewone kruising (knoop) of een rotonde (ring). Per punt de takken: { k (buur-index), n (de knoop aan de rand),
// out, in, kind, dx, dy (richting van het punt af op 25 m), pts }
function decisionPoints(G, R) {
  const out = [];
  const isMain = (kind) => kind >= 1 && kind <= 5;
  for (let n = 0; n < G.N; n++) {
    if (R.ringOf[n] >= 0) continue;
    const d = G.start[n + 1] - G.start[n];
    if (d < 3) continue;
    const arms = [];
    for (let k = G.start[n]; k < G.start[n + 1]; k++) {
      const w = walkArm(G, n, k, 400), p = pointAlong(G, w.pts, WAYFIND.armProbe) || pointAlong(G, w.pts, w.len * 0.9);
      if (!p) continue;
      const L = Math.hypot(p.x - G.xs[n], p.y - G.ys[n]) || 1;
      arms.push({ k, n, out: !!G.nout[k], in: !!G.nin[k], kind: G.ek[G.ne[k]], w: G.ew[G.ne[k]], dx: (p.x - G.xs[n]) / L, dy: (p.y - G.ys[n]) / L, pts: w.pts, len: w.len });
    }
    // een beslispunt: twee takken van een gebiedsontsluitingsweg (secondary of hoger), of een daarvan met een tertiaire weg;
    // twee tertiaire wegen in een dorp krijgen geen wegwijzer
    const big = arms.filter((a) => a.kind >= 1 && a.kind <= 4 && a.kind !== 2).length, mid = arms.filter((a) => a.kind === 5).length;
    if (big < 2 && !(big >= 1 && mid >= 1)) continue;
    if (arms.some((a) => a.kind === 1)) continue; // een knoop op de snelweg zelf: dat is de snelwegbebording (portalen)
    out.push({ x: G.xs[n], y: G.ys[n], node: n, ring: -1, arms });
  }
  for (let id = 0; id < R.rings.length; id++) {
    const ring = R.rings[id], arms = [];
    for (const n of ring.nodes) {
      for (let k = G.start[n]; k < G.start[n + 1]; k++) {
        if (R.ringOf[G.nb[k]] === id) continue;
        const w = walkArm(G, n, k, 400), p = pointAlong(G, w.pts, WAYFIND.armProbe) || pointAlong(G, w.pts, w.len * 0.9);
        if (!p) continue;
        const L = Math.hypot(p.x - ring.x, p.y - ring.y) || 1;
        arms.push({ k, n, out: !!G.nout[k], in: !!G.nin[k], kind: G.ek[G.ne[k]], w: G.ew[G.ne[k]], dx: (p.x - ring.x) / L, dy: (p.y - ring.y) / L, pts: w.pts, len: w.len });
      }
    }
    if (arms.length < 3 || arms.filter((a) => isMain(a.kind)).length < 1) continue;
    out.push({ x: ring.x, y: ring.y, node: ring.nodes[0], ring: id, arms, r: ring.len / (2 * Math.PI) });
  }
  return out;
}

// welke tak van punt P een route (next-boom T) neemt als je via tak `from` binnenkomt: bij een knoop de volgende knoop, bij een ring
// de eerste kant die de ring verlaat (de route over de ring gevolgd)
function exitArm(G, R, P, T, from) {
  if (P.ring < 0) {
    const nx = T.next[P.node];
    return P.arms.find((a) => G.nb[a.k] === nx && a.out) || null;
  }
  let cur = from.n;
  for (let step = 0; step < 100; step++) {
    const nx = T.next[cur];
    if (nx < 0) return null;
    if (R.ringOf[nx] !== P.ring) return P.arms.find((a) => a.n === cur && G.nb[a.k] === nx && a.out) || null;
    cur = nx;
  }
  return null;
}

export function buildWayfinding(rows, places, opts = {}) {
  const t0 = Date.now();
  const G = buildGraph(rows);
  const R = findRings(G);
  const P = decisionPoints(G, R);
  // de bestemmingen: de stad, de kernen en de dorpen, elk op de dichtstbijzijnde knoop van een weg (geen snelweg of afrit)
  const cellOf = new Map(), C = 250;
  for (let n = 0; n < G.N; n++) {
    let ok = false;
    for (let k = G.start[n]; k < G.start[n + 1]; k++) if (G.ek[G.ne[k]] >= 3) { ok = true; break; }
    if (!ok) continue;
    const key = Math.floor(G.xs[n] / C) * 100003 + Math.floor(G.ys[n] / C);
    (cellOf.get(key) || cellOf.set(key, []).get(key)).push(n);
  }
  const snap = (x, y) => {
    let best = -1, bd = Infinity;
    for (let r = 0; r <= 6 && best < 0; r++) for (let i = -r; i <= r; i++) for (let j = -r; j <= r; j++) {
      if (Math.max(Math.abs(i), Math.abs(j)) !== r) continue;
      for (const n of cellOf.get((Math.floor(x / C) + i) * 100003 + Math.floor(y / C) + j) || []) { const d = Math.hypot(G.xs[n] - x, G.ys[n] - y); if (d < bd) { bd = d; best = n; } }
    }
    return bd < 1500 ? best : -1;
  };
  const RANK = { city: 0, town: 1, village: 2 };
  const reach = { city: WAYFIND.city, town: WAYFIND.town, village: WAYFIND.near };
  const dests = [];
  for (const p of places) {
    const kind = p.kind;
    if (RANK[kind] === undefined || !p.name) continue;
    const n = snap(p.x, p.y);
    if (n < 0) continue;
    dests.push({ name: kind === 'city' ? 'Groningen' : p.name, kind, rank: RANK[kind], pop: p.pop || 0, x: p.x, y: p.y, node: n });
  }
  if (opts.only) dests.splice(0, dests.length, ...dests.filter(opts.only));
  // per beslispunt en per tak: de bestemmingen die erlangs gaan { d, km }
  const perPoint = P.map((p) => p.arms.map(() => []));
  // per bestemming: welke punten liggen binnen zijn bereik
  const idx = new Map();
  P.forEach((p, i) => { const k = Math.floor(p.x / 5000) * 1009 + Math.floor(p.y / 5000); (idx.get(k) || idx.set(k, []).get(k)).push(i); });
  for (const d of dests) {
    const R0 = reach[d.kind], c = Math.ceil(R0 / 5000), cx = Math.floor(d.x / 5000), cy = Math.floor(d.y / 5000);
    const cand = [];
    for (let i = -c; i <= c; i++) for (let j = -c; j <= c; j++) for (const pi of idx.get((cx + i) * 1009 + cy + j) || []) {
      const p = P[pi], dd = Math.hypot(p.x - d.x, p.y - d.y);
      if (dd <= R0 && dd >= WAYFIND.minAway) cand.push(pi);
    }
    if (!cand.length) continue;
    const T = towards(G, d.node, R0 * 1.8 / (40 / 3.6));
    for (const pi of cand) {
      const p = P[pi];
      // een rotonde: de route vanaf elke ingang (de afslag kan per ingang verschillen); een kruising: een tak voor alle ingangen
      if (p.ring < 0) {
        if (!Number.isFinite(T.cost[p.node])) continue;
        const a = exitArm(G, R, p, T, null);
        if (a) perPoint[pi][p.arms.indexOf(a)].push({ d, km: T.dist[p.node] / 1000, from: -1 });
      } else {
        for (const ent of p.arms) {
          if (!ent.in || !Number.isFinite(T.cost[ent.n])) continue;
          const a = exitArm(G, R, p, T, ent);
          if (a) perPoint[pi][p.arms.indexOf(a)].push({ d, km: T.dist[ent.n] / 1000, from: ent.k });
        }
      }
    }
  }
  // de bebouwde kom (de cirkels van placesigns.js ENTRY): een voorwegwijzer en een bevestigingsbord staan alleen daarbuiten
  const KOM = { city: 2600, town: 900, village: 420 };
  const komPl = places.filter((p) => KOM[p.kind]);
  const inKom = (x, y) => komPl.some((p) => Math.abs(p.x - x) < KOM[p.kind] && Math.abs(p.y - y) < KOM[p.kind] && Math.hypot(p.x - x, p.y - y) < KOM[p.kind]);
  // de borden
  const boards = [];
  const pick = (list) => {
    // nabij eerst (het dichtstbijzijnde dorp), dan het grootste doel verder weg (stad, dan kern, dan het grootste dorp)
    const byKm = [...list].sort((a, b) => a.km - b.km || (a.d.name < b.d.name ? -1 : 1));
    const out = [];
    if (byKm.length) out.push(byKm[0]);
    const far = [...list].filter((x) => x !== byKm[0]).sort((a, b) => a.d.rank - b.d.rank || b.d.pop - a.d.pop || a.km - b.km);
    for (const f of far) { if (out.length >= WAYFIND.perArm) break; if (!out.some((o) => o.d.name === f.d.name)) out.push(f); }
    return out.sort((a, b) => a.km - b.km);
  };
  for (let pi = 0; pi < P.length; pi++) {
    const p = P[pi];
    for (const ent of p.arms) {
      if (!ent.in || ent.kind === 7) continue; // uit een woonstraat: geen wegwijzer
      if (ent.len < 30) continue;
      const hx = -ent.dx, hy = -ent.dy; // de rijrichting naar het punt
      const panels = [];
      const used = new Set();
      p.arms.forEach((a, ai) => {
        if (a === ent || !a.out) return;
        const list = perPoint[pi][ai].filter((x) => x.from === -1 || x.from === ent.k);
        if (!list.length) return;
        const deg = turnDeg(hx, hy, a.dx, a.dy);
        if (Math.abs(deg) > 165 && p.ring < 0) return; // terug waar je vandaan kwam
        const lines = pick(list).filter((x) => !used.has(x.d.name));
        for (const l of lines) used.add(l.d.name);
        if (lines.length) panels.push({ deg, arm: ai, lines: lines.map((l) => ({ n: l.d.name, km: Math.round(l.km * 10) / 10 })) });
      });
      if (!panels.length) continue;
      // rechtdoor bovenaan, dan links, dan rechts; hooguit vier regels
      panels.sort((a, b) => (Math.abs(a.deg) < 30 ? 0 : a.deg < 0 ? 1 : 2) - (Math.abs(b.deg) < 30 ? 0 : b.deg < 0 ? 1 : 2) || a.deg - b.deg);
      // eerst een regel per tak, dan de tweede regels zolang er plaats is
      const shown = panels.map((pn) => ({ ...pn, lines: pn.lines.slice(0, 1) })).slice(0, WAYFIND.maxLines);
      let room = WAYFIND.maxLines - shown.length;
      for (let i = 0; i < shown.length && room > 0; i++) if (panels[i].lines.length > 1) { shown[i].lines.push(panels[i].lines[1]); room--; }
      const kind = p.ring >= 0 ? 'K-plattegrond' : 'K7';
      // het bord: voor de kruising (of de rotonde), rechts van het verkeer, kijkend naar het verkeer
      const before = p.ring >= 0 ? (p.r || 15) + 30 : WAYFIND.before + ent.w / 2;
      const at = pointAlong(G, ent.pts, Math.min(before, ent.len - 5));
      if (!at) continue;
      const off = ent.w / 2 + 1.6;
      boards.push({ kind, _h: [hx, hy], _at: at, _off: off, panels: shown, point: pi, arm: p.arms.indexOf(ent), main: ent.kind <= 4 });
      // een voorwegwijzer 200 m voor de kruising op een hoofdweg, als de weg daar nog zonder andere kruising loopt
      if (ent.kind <= 4 && ent.len >= WAYFIND.pre + 20) {
        const pre = pointAlong(G, ent.pts, WAYFIND.pre);
        if (pre && !inKom(pre.x, pre.y)) boards.push({ kind: p.ring >= 0 ? 'K-plattegrond' : 'K6', _h: [hx, hy], _at: pre, _off: off, panels: shown.map((pn) => ({ ...pn, lines: pn.lines.slice(0, 2) })), point: pi, arm: p.arms.indexOf(ent), pre: true });
      }
    }
    // bevestigingsborden: 150 m na de kruising op elke hoofdweg-tak, met de plaatsen die die tak op gaan (met km)
    p.arms.forEach((a, ai) => {
      if (!a.out || a.kind > 4 || a.len < WAYFIND.post + 20) return;
      const list = perPoint[pi][ai].filter((x) => x.from === -1);
      if (!list.length) return;
      const seen = new Set();
      const lines = [...list].sort((x, y) => x.km - y.km).filter((x) => !seen.has(x.d.name) && seen.add(x.d.name)).slice(0, 3);
      const at = pointAlong(G, a.pts, WAYFIND.post);
      if (!at || inKom(at.x, at.y)) return;
      // de rijrichting: van het punt af, langs de tak
      boards.push({ kind: 'K7-bevestiging', _h: [at.ux, at.uy], _at: at, _off: a.w / 2 + 1.6, panels: [{ deg: 0, lines: lines.map((l) => ({ n: l.d.name, km: Math.round((l.km - WAYFIND.post / 1000) * 10) / 10 })) }], point: pi, arm: ai, after: true });
    });
  }
  // de plek: rechts van de rijrichting h is (-hy, hx); a = de rijrichting (placesigns.js-afspraak: het bord kijkt tegen a in)
  for (const b of boards) {
    const [hx, hy] = b._h;
    b.x = Math.round((b._at.x - hy * b._off) * 10) / 10;
    b.y = Math.round((b._at.y + hx * b._off) * 10) / 10;
    b.a = Math.round(Math.atan2(hy, hx) * 1000) / 1000;
    delete b._h; delete b._at; delete b._off;
  }
  return { boards, points: P, graph: G, rings: R, dests, stats: { nodes: G.N, points: P.length, rings: R.rings.length, dests: dests.length, boards: boards.length, ms: Date.now() - t0 } };
}

// ---- het bestand: { v, names: [...], boards: [[kindIdx, x dm, y dm, a mrad, [[deg, [nameIdx, km*10], ...], ...]], ...] }
const KINDS = ['K7', 'K6', 'K-plattegrond', 'K7-bevestiging', 'K-fiets'];
export function encodeWayfinding(res) {
  const names = [], ni = new Map();
  const nm = (n) => { let i = ni.get(n); if (i === undefined) { i = names.length; ni.set(n, i); names.push(n); } return i; };
  const boards = res.boards.map((b) => [KINDS.indexOf(b.kind), Math.round(b.x * 10), Math.round(b.y * 10), Math.round(b.a * 1000), b.panels.map((p) => [p.deg, ...p.lines.flatMap((l) => [nm(l.n), Math.round(l.km * 10)])])]);
  return { v: 1, names, boards };
}
export function decodeWayfinding(j) {
  if (!j || j.v !== 1) return [];
  return j.boards.map(([k, x, y, a, ps]) => ({
    kind: KINDS[k], x: x / 10, y: y / 10, a: a / 1000,
    panels: ps.map(([deg, ...ls]) => { const lines = []; for (let i = 0; i < ls.length; i += 2) lines.push({ n: j.names[ls[i]], km: ls[i + 1] / 10 }); return { deg, lines }; }),
  }));
}

// ---- het spel ----
let BOARDS = null, GRID = null;
const GC = 500;
export function setWayfinding(boards) {
  BOARDS = boards && boards.length ? boards : null;
  GRID = new Map();
  (BOARDS || []).forEach((b, i) => { const k = Math.floor(b.x / GC) * 100003 + Math.floor(b.y / GC); (GRID.get(k) || GRID.set(k, []).get(k)).push(i); });
}
export const wayfindingReady = () => !!BOARDS;
// de borden van een tegel als meubelitems (streetfurniture.js -> streetfurniture3d.js): k 'wegwijzer', a de rijrichting, board voor
// draw.js, text de regels (zodat een bord zonder tekst geen bord is, boardquad.js)
export function wayfindingItemsIn(x0, y0, size) {
  if (!BOARDS) return [];
  const out = [];
  for (let i = Math.floor(x0 / GC); i <= Math.floor((x0 + size) / GC); i++) for (let j = Math.floor(y0 / GC); j <= Math.floor((y0 + size) / GC); j++) {
    for (const bi of GRID.get(i * 100003 + j) || []) {
      const b = BOARDS[bi];
      if (b.x < x0 || b.x >= x0 + size || b.y < y0 || b.y >= y0 + size) continue;
      out.push({ k: 'wegwijzer', x: b.x, y: b.y, a: b.a, board: b, text: b.panels.flatMap((p) => p.lines.map((l) => l.n)), src: 'route', key: 'ww:' + bi });
    }
  }
  return out;
}
export async function loadWayfinding(base = 'world/', file = 'wegwijzers.json.gz') {
  try {
    const r = await fetch(base + file);
    if (!r.ok || typeof DecompressionStream === 'undefined') return null;
    const raw = await new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).text();
    return decodeWayfinding(JSON.parse(raw));
  } catch (e) {
    return null; // zonder bestand geen wegwijzers (geen verzonnen richtingen): de bouwstap maakt het (docs/BEWEGWIJZERING.md)
  }
}
