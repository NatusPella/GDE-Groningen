// De opbouw van de routegraaf (routing.js buildGraph) als hervatbare stappen (#1008). De volledige opbouw kost ~250 ms op de
// hoofdthread op de echte stadswereld, achter elkaar: een hapering van een kwart seconde bij elke tegelwissel. Hier is dezelfde
// berekening een generator die na een klein aantal wegen en na elke CSR-/componentenstap `yield`t; `runSteps` draait hem
// in porties met een tijdbudget (routing.js ensureGraph, een portie per beeld). Zuiver (geen THREE, geen DOM, geen kaart):
// scripts/pathgraphbuild_test.mjs bewijst dat stap voor stap bouwen dezelfde graaf geeft als achter elkaar.
//
// h = { isDrivable, isWalkable, isBikeable, oneWayFor(road, mode), throughOf(road, i, ax, ay, bx, by) -> bool, consts }
// consts = { THROUGH_BUILDING_COST, SERVICE_COST, OFFROAD_COST, STEPS_COST, MOTORWAY_AVOID, BIKE_COST, MOTORWAY_TYPES }
export const ROADS_PER_STEP = 250;
const EDGES_PER_STEP = 40000;
// Onderdoor-hapering (playtest 19-12): een vaste stap van 250 wegen kostte 30 tot 105 ms als de doorsteektoets (throughOf) zijn geheugen kwijt was,
// en de componentenstappen liepen in één keer over 120.000 knopen. Met h.now (de klok van de aanroeper) yieldt de bouw ook zodra een stap
// STEP_MS duurt; zonder h.now blijven de vaste stappen. Zelfde graaf: een yield verandert niets aan de uitkomst (pathgraphbuild_test).
export const STEP_MS = 2;
const CLOCK_EVERY = 8; // wegen (en x 512 knopen of kanten) tussen twee klokvragen

export function* graphBuildSteps(graphRoads, h) {
  const { THROUGH_DEEP_FACTOR = 1, THROUGH_BUILDING_COST, SERVICE_COST, OFFROAD_COST, STEPS_COST, MOTORWAY_AVOID, BIKE_COST, MOTORWAY_TYPES } = h.consts;
  // de snelste route (21-11): wat het voertuig officieel niet mag (tegen de richting in, een voetpad, fietspad, snelweg, buslaan) is met
  // een lichte toeslag toegestaan; alleen trappen blijven duur voor wie niet loopt. Zie docs/ROUTEREGELS.md.
  const SOFT = h.consts.SOFT_COST, SOFT_ROAD = h.consts.SOFT_ROAD_COST;
  const now = typeof h.now === 'function' ? h.now : null;
  let stepT = now ? now() : 0;
  // is de lopende stap op? (alleen met een klok); na elke yield begint de stap opnieuw (lap())
  const due = () => !!now && now() - stepT >= (h.stepMs || STEP_MS);
  const lap = () => { if (now) stepT = now(); };
  const ids = new Map();
  const xs = [], ys = [];
  const roadNodes = new Map();
  // let, niet const: elke platte kantenlijst gaat na zijn CSR op null (#1040), zodat de bouw niet alle elf lijsten tegelijk vasthoudt
  let drive = [], driveRoad = [], walk = [], walkRoad = [], mixed = [], bike = [], bikeRoad = [], driveAvoid = [];
  let walkSoft = [], bikeSoft = [], driveSoft = [], driveSoftAvoid = [];
  const nodeOf = (x, y) => {
    const key = (Math.round(x * 2) + 32768) * 65536 + (Math.round(y * 2) + 32768);
    let id = ids.get(key);
    if (id === undefined) {
      id = xs.length;
      ids.set(key, id);
      xs.push(x);
      ys.push(y);
    }
    return id;
  };
  for (let ri = 0; ri < graphRoads.length; ri++) {
    if (ri && (ri % ROADS_PER_STEP === 0 || (ri % CLOCK_EVERY === 0 && due()))) { yield 'wegen'; lap(); }
    const road = graphRoads[ri];
    const n = road.pts.length;
    const rn = new Int32Array(n);
    for (let i = 0; i < n; i++) rn[i] = nodeOf(road.pts[i][0], road.pts[i][1]);
    roadNodes.set(road, rn);
    const canDrive = h.isDrivable(road);
    const canWalk = h.isWalkable(road);
    const canBike = h.isBikeable(road);
    const bikeOne = canBike && h.oneWayFor(road, 'fiets');
    const mw = MOTORWAY_TYPES.has(road.type);
    for (let i = 0; i < n - 1; i++) {
      const a = rn[i], b = rn[i + 1];
      if (a === b) continue;
      const geo = Math.hypot(xs[b] - xs[a], ys[b] - ys[a]);
      // throughOf: het aantal steekproeven in een gebouw (of true/false); twee of meer is dwars door het pand
      const th = road.bridge ? 0 : h.throughOf(road, i, xs[a], ys[a], xs[b], ys[b]);
      const len = !th ? geo : geo * THROUGH_BUILDING_COST * (th >= 2 ? THROUGH_DEEP_FACTOR : 1);
      if (canWalk) {
        walk.push(a, b, len, b, a, len);
        walkRoad.push(ri, ri);
        walkSoft.push(a, b, len, b, a, len);
      } else {
        const wl = len * (mw ? MOTORWAY_AVOID : SOFT_ROAD);
        walkSoft.push(a, b, wl, b, a, wl);
      }
      if (canBike) {
        const bl = len * (BIKE_COST[road.cat] ?? 1);
        bike.push(a, b, bl); bikeRoad.push(ri);
        if (!bikeOne) { bike.push(b, a, bl); bikeRoad.push(ri); }
        bikeSoft.push(a, b, bl, b, a, bikeOne ? bl * SOFT : bl);
      } else {
        const bl = len * (road.type === 'steps' ? STEPS_COST : mw ? MOTORWAY_AVOID : SOFT_ROAD);
        bikeSoft.push(a, b, bl, b, a, bl);
      }
      if (canDrive) {
        const dl = road.type === 'service' || road.type === 'track' ? len * SERVICE_COST : len;
        drive.push(a, b, dl); driveRoad.push(ri);
        const al = mw ? dl * MOTORWAY_AVOID : dl;
        driveAvoid.push(a, b, al);
        mixed.push(a, b, dl);
        if (!road.oneway) { drive.push(b, a, dl); driveRoad.push(ri); driveAvoid.push(b, a, al); mixed.push(b, a, dl); }
        driveSoft.push(a, b, dl, b, a, road.oneway ? dl * SOFT : dl);
        driveSoftAvoid.push(a, b, al, b, a, road.oneway ? al * SOFT : al);
      } else {
        const sl = len * (road.type === 'steps' ? STEPS_COST : SOFT_ROAD);
        driveSoft.push(a, b, sl, b, a, sl);
        driveSoftAvoid.push(a, b, sl, b, a, sl);
      }
      if (!canDrive && !road.busOnly) {
        const ml = len * (road.type === 'steps' ? STEPS_COST : OFFROAD_COST);
        mixed.push(a, b, ml, b, a, ml);
      }
    }
  }
  yield 'wegen klaar'; lap();
  const N = xs.length;
  // een CSR van 100.000+ kanten is een enkele stap te groot: ook hier een yield per blok kanten
  const csr = function* (flat, extra = null) {
    lap();
    const m = flat.length / 3;
    const offsets = new Int32Array(N + 1);
    for (let e = 0; e < m; e++) { offsets[flat[e * 3] + 1]++; if (e && (e % EDGES_PER_STEP === 0 || (e % (CLOCK_EVERY * 512) === 0 && due()))) { yield 'tellen'; lap(); } }
    for (let i = 0; i < N; i++) offsets[i + 1] += offsets[i];
    const fill = offsets.slice(0, N);
    const to = new Int32Array(m), len = new Float32Array(m);
    const road = extra ? new Int32Array(m) : null;
    for (let e = 0; e < m; e++) {
      if (e && (e % EDGES_PER_STEP === 0 || (e % (CLOCK_EVERY * 512) === 0 && due()))) { yield 'vullen'; lap(); }
      const k = fill[flat[e * 3]]++;
      to[k] = flat[e * 3 + 1];
      len[k] = flat[e * 3 + 2];
      if (road) road[k] = extra[e];
    }
    return { start: offsets, to, len, road };
  };
  const components = function* (adj) {
    const comp = new Int32Array(N).fill(-1);
    const stack = [];
    let best = -1, bestSize = 0, id = 0;
    let visited = 0;
    for (let s0 = 0; s0 < N; s0++) {
      if (comp[s0] >= 0 || adj.start[s0] === adj.start[s0 + 1]) continue;
      comp[s0] = id;
      stack.push(s0);
      let size = 0;
      while (stack.length) {
        const u = stack.pop();
        size++;
        if (++visited % (CLOCK_EVERY * 512) === 0 && due()) { yield 'componenten'; lap(); }
        for (let e = adj.start[u]; e < adj.start[u + 1]; e++) {
          const v = adj.to[e];
          if (comp[v] < 0) { comp[v] = id; stack.push(v); }
        }
      }
      if (size > bestSize) { bestSize = size; best = id; }
      id++;
    }
    return { comp, main: best };
  };
  // Elke platte lijst gaat na zijn laatste gebruik op null (de CSR-resultaten zijn typed arrays): de piek van de bouw is zo een deel van
  // wat hij was, en een bouw die opnieuw begint (elke tegelwissel) laat minder afval achter. De uitkomst is dezelfde.
  const walkAdj = yield* csr(walk, walkRoad); walk = walkRoad = null; yield 'walk';
  const bikeAdj = yield* csr(bike, bikeRoad); yield 'bike';
  let bikeUndirected = [];
  for (let i = 0; i < bike.length; i += 3) { bikeUndirected.push(bike[i], bike[i + 1], bike[i + 2], bike[i + 1], bike[i], bike[i + 2]); if (i && i % (EDGES_PER_STEP * 3) === 0) yield 'bike-ongericht'; }
  bike = bikeRoad = null;
  let driveUndirected = [];
  for (let i = 0; i < drive.length; i += 3) { driveUndirected.push(drive[i], drive[i + 1], drive[i + 2], drive[i + 1], drive[i], drive[i + 2]); if (i && i % (EDGES_PER_STEP * 3) === 0) yield 'drive-ongericht'; }
  yield 'undirected';
  const driveFree = yield* csr(driveUndirected); driveUndirected = null; yield 'free';
  const walkComp = yield* components(walkAdj); yield 'walkcomp'; lap();
  const driveComp = yield* components(driveFree); yield 'drivecomp'; lap();
  const driveAdj = yield* csr(drive, driveRoad); drive = null; yield 'drive';
  const driveAvoidAdj = yield* csr(driveAvoid, driveRoad); driveAvoid = driveRoad = null; yield 'avoid';
  const bikeComp = yield* components(yield* csr(bikeUndirected)); bikeUndirected = null; yield 'bikecomp';
  const mixedAdj = yield* csr(mixed); mixed = null;
  const walkSoftAdj = yield* csr(walkSoft); walkSoft = null; yield 'walk-snelste';
  const bikeSoftAdj = yield* csr(bikeSoft); bikeSoft = null; yield 'bike-snelste';
  const driveSoftAdj = yield* csr(driveSoft); driveSoft = null; yield 'drive-snelste';
  const driveSoftAvoidAdj = yield* csr(driveSoftAvoid); driveSoftAvoid = null;
  ids.clear();
  return {
    walkSoft: walkSoftAdj,
    bikeSoft: bikeSoftAdj,
    driveSoft: driveSoftAdj,
    driveSoftAvoid: driveSoftAvoidAdj,
    N,
    walkComp,
    driveComp,
    x: Float64Array.from(xs),
    y: Float64Array.from(ys),
    roadNodes,
    drive: driveAdj,
    driveAvoid: driveAvoidAdj,
    bike: bikeAdj,
    bikeComp,
    free: driveFree,
    mixed: mixedAdj,
    walk: walkAdj,
  };
}

// Draait `gen` tot het budget (ms) op is; minstens één stap per aanroep, zodat het altijd vordert. Geeft { done, value, steps, ms }.
export function runSteps(gen, budgetMs = Infinity, now = () => performance.now()) {
  const t0 = now();
  let steps = 0;
  for (;;) {
    const r = gen.next();
    steps++;
    if (r.done) return { done: true, value: r.value, steps, ms: now() - t0 };
    if (now() - t0 >= budgetMs) return { done: false, value: null, steps, ms: now() - t0 };
  }
}
