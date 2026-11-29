// Simulatie van "tijd tot het goede detailniveau" (29-11): hoe lang staat een gebouw binnen de detailstraal nog als grove verre kopie
// in beeld, in een wandeling en rit van 5 minuten, per grafische stand, met de echte planner en de echte streamregels (streamplanner.js,
// streambudget.js, lodstable.js, lodpace.js, tileready.js). Alleen de wereld, de bouwkosten en de frametijd zijn synthetisch.
//
//   node scripts/perf/lodlate_sim.mjs [--neutraal] [--machine=snel|midden] [--seeds=3] [--json]
//
// Wat het bootst na (scene3d.js syncBuildingsPass): de gebouwen binnen DRAW_DIST die nog geen mesh hebben, gesorteerd op buildRank
// (gevel binnen 60 m eerst, de rest op rang in de rijrichting en de kijkrichting), gebouwd binnen het budget dat plan.grant('building')
// geeft (met nabije gebouwen erboven, nearUrgent), een mesh die nog op zijn shaders wacht blijft vast tot hij klaar is, de detailring die
// via selectRing en createRingSmoother krimpt en weer groeit, en het voorbouwen buiten de ring. Naast de gebouwen vragen de andere
// klassen (tegels, wegen, gras, de verre laag, actoren) hun tijd aan dezelfde emmer.
//
// Eerlijk: de bouwkosten (0,7 tot 1,7 ms per gebouw), de wachttijd op shaders en texturen (80 tot 180 ms, 4 % koud: 500 ms) en de
// basisframetijd per stand zijn schattingen uit de planner- en perfdocs, niet gemeten in het echte spel. De simulatie bewijst de REGELS
// (volgorde, budgetten, ring, voorbouw), niet de absolute milliseconden van een echte machine.
import { createFramePlanner } from '../../game/js/streamplanner.js';
import { createStreamAhead, advanceStreamAhead, noteStreamView, streamRank, STREAM_SPEED_MIN } from '../../game/js/streambudget.js';
import { selectRing, createRingSmoother, buildRank, nearUrgent, boundsDist, ringFloor, ringSpeedScale } from '../../game/js/lodstable.js';
import { paceFor, PACE_NEUTRAL, aheadFor } from '../../game/js/lodpace.js';
import { leadFor } from '../../game/js/tileready.js';
import { detailDistanceFor, VIEW_DISTANCES } from '../../game/js/viewdist.js';
import { GFX_PRESETS, PRESET_ORDER } from '../../game/js/gfxprofile.js';

// scene3d.js: de vaste budgetten per frame die de planner dan toekent
const BUILD_MS = 4, PREFETCH_MS = 1.5, ROAD_MS = 2.5, LINK_WAIT_MS = 2000;
const FOV_HALF = 50 * Math.PI / 180; // de halve horizontale beeldhoek (verticaal 64 graden, 16:9)
const NEAR_VIEW_M = 80;

// een kleine vaste generator: dezelfde seed geeft dezelfde wereld en route
function rng(seed) { let s = seed >>> 0 || 1; return () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; }; }

// basis frametijd (ms, zonder streamingwerk) per stand op een snelle machine; "midden" is 3 ms zwaarder
const BASE_MS = { laag: 6, middel: 8, vlot: 9, hoog: 10 };

export function makeWorld(seed, size = 9000, stress = 1) {
  const r = rng(seed * 7919 + 13), list = [], cell = 60, grid = new Map();
  for (let gx = -size / 2; gx < size / 2; gx += 22) {
    for (let gy = -size / 2; gy < size / 2; gy += 22) {
      if (r() < 0.22) continue; // een straat of plein
      const x = gx + (r() - 0.5) * 8, y = gy + (r() - 0.5) * 8, w = 7 + r() * 8, d = 7 + r() * 8;
      const b = { x, y, bounds: [x - w / 2, y - d / 2, x + w / 2, y + d / 2], cost: (0.7 + r() * 1.0) * stress, delay: (r() < 0.04 * stress ? 500 * stress : 80 + r() * 100) * (stress > 1 ? 1.8 : 1), mesh: null, enteredAt: -1, shownAt: -1, view: false, coarseView: 0 };
      list.push(b);
      const k = Math.floor(x / cell) + ',' + Math.floor(y / cell);
      let a = grid.get(k); if (!a) grid.set(k, a = []); a.push(b);
    }
  }
  const near = (px, py, rad) => {
    const out = [];
    for (let cx = Math.floor((px - rad) / cell); cx <= Math.floor((px + rad) / cell); cx++) {
      for (let cy = Math.floor((py - rad) / cell); cy <= Math.floor((py + rad) / cell); cy++) {
        const a = grid.get(cx + ',' + cy); if (a) for (const b of a) out.push(b);
      }
    }
    return out;
  };
  return { list, near };
}

// De route: 2 min lopen (met bochten en rondkijken), 30 s stilstaan met draaien, 2,5 min rijden over een raster van straten.
export function makeRoute(seed) {
  const r = rng(seed * 104729 + 7);
  const pts = []; // per 1/60 s: { x, y, yaw (camera), speed, mode }
  let x = 0, y = 0, hd = r() * Math.PI * 2, yaw = hd, t = 0;
  const dt = 1 / 60;
  const seg = [{ s: 100, kind: 'walk' }, { s: 20, kind: 'stand' }, { s: 90, kind: 'drive' }, { s: 60, kind: 'highway' }, { s: 30, kind: 'drive' }];
  let nextTurn = 8, lookT = -1, lookTo = 0;
  for (const g of seg) {
    const t1 = t + g.s;
    let speed = 0, turnLeft = 0, turnTo = hd;
    while (t < t1) {
      if (g.kind === 'walk') {
        speed = (t % 40) > 30 ? 4.5 : 1.5; // af en toe sprinten
        if (t >= nextTurn) { turnTo = hd + (r() - 0.5) * 1.4; nextTurn = t + 8 + r() * 12; }
        hd += Math.max(-1.2 * dt, Math.min(1.2 * dt, turnTo - hd));
        if (lookT < 0 && r() < dt / 10) { lookT = 0; lookTo = (r() - 0.5) * 2.4; }
      } else if (g.kind === 'stand') {
        speed = 0;
        // twee keer rondkijken: snel draaien (zoals met de muis) en weer terug
        if (lookT < 0 && r() < dt / 4) { lookT = 0; lookTo = (r() - 0.5) * 5; }
      } else {
        speed = g.kind === 'highway' ? 28 + 5 * Math.abs(Math.sin(t / 9)) : 9 + 6 * Math.abs(Math.sin(t / 25));
        if (t >= nextTurn) { turnTo = g.kind === 'highway' ? hd + (r() - 0.5) * 0.5 : hd + (r() < 0.5 ? 1 : -1) * Math.PI / 2; nextTurn = t + (g.kind === 'highway' ? 14 : 9 + r() * 9); }
        hd += Math.max(-1.0 * dt, Math.min(1.0 * dt, turnTo - hd));
      }
      let look = 0;
      if (lookT >= 0) { lookT += dt; const u = Math.min(1, lookT / 0.8); look = lookTo * Math.sin(u * Math.PI / 2) * (lookT > 2.5 ? Math.max(0, 1 - (lookT - 2.5) / 0.8) : 1); if (lookT > 3.3) lookT = -1; }
      x += Math.cos(hd) * speed * dt; y += Math.sin(hd) * speed * dt;
      yaw = hd + look;
      pts.push({ x, y, yaw, speed, mode: g.kind === 'drive' || g.kind === 'highway' ? 'car' : 'foot' });
      t += dt;
    }
    turnLeft = 0; void turnLeft;
  }
  return pts;
}

const pct = (a, p) => { if (!a.length) return 0; const s = [...a].sort((u, v) => u - v); return s[Math.min(s.length - 1, Math.floor(p * s.length))]; };

// Eén run. preset: laag | middel | vlot | hoog; opts.neutral: het tempoprofiel van vroeger; opts.machine: 'snel' | 'midden'.
export function simulate(preset, { seed = 1, neutral = false, machine = 'snel', warmS = 8, stress = 1 } = {}) {
  const world = makeWorld(seed, 9000, stress), route = makeRoute(seed);
  const gp = GFX_PRESETS[preset];
  const viewDist = VIEW_DISTANCES[gp.drawDistance];
  const DRAW = detailDistanceFor(gp.quality, viewDist, 0);
  const pace = neutral ? PACE_NEUTRAL : paceFor(preset);
  const plan = createFramePlanner();
  const ahead = createStreamAhead(), smoother = createRingSmoother();
  smoother.configure(pace);
  const meshes = new Map(), prefetched = new Map();
  const r = rng(seed * 31 + 5);
  const baseMs = BASE_MS[preset] + (machine === 'midden' ? 3 : 0);
  let cand = [], frameNo = 0;
  let tMs = 0, work = baseMs, idx = 0, detailR = DRAW;
  let frames = 0, badFrames = 0, nearBadFrames = 0, spentSum = 0, spentMax = 0, roadPending = 0, lastRoadX = 0, lastRoadY = 0, slowFrames = 0;
  const tGood = [], tViewCoarse = [], buckets = [];
  const entered = new Set();
  const fadeMs = 0; // de gevel- en LOD-fades lopen op afstand: ze kosten geen tijd
  let px = route[0].x, py = route[0].y;
  const JUMPS = [{ at: 45, dx: 900, dy: -600 }, { at: 200, dx: -1100, dy: 500 }]; // sneltransport en terugkeer uit een rit: een nieuwe plek
  let offX = 0, offY = 0, jumpAt = -1e9, jx = 0, jy = 0, jumpI = 0, bootUntil = 0;
  const jumpRec = [], jumpStart = [];

  const rangeEnd = route.length;
  while (idx < rangeEnd) {
    const p0 = route[idx];
    px = p0.x + offX; py = p0.y + offY;
    if (jumpI < JUMPS.length && tMs / 1000 >= JUMPS[jumpI].at) { offX += JUMPS[jumpI].dx; offY += JUMPS[jumpI].dy; px += JUMPS[jumpI].dx; py += JUMPS[jumpI].dy; jumpAt = tMs; jx = px; jy = py; bootUntil = tMs + 1500; jumpStart.push(tMs); jumpI++; for (const b of world.near(px, py, 1200)) { b.enteredAt = -1; b.shownAt = -1; } meshes.clear(); prefetched.clear(); }
    const dtMs = Math.max(1000 / 60, work);
    const frameStep = Math.max(1, Math.round(dtMs / (1000 / 60))); // de route loopt op de echte tijd
    const dt = dtMs / 1000;
    advanceStreamAhead(ahead, px, py, dt);
    noteStreamView(ahead, Math.cos(p0.yaw), Math.sin(p0.yaw), pace.viewBias);
    const speed = ahead.speed;
    const nowMs = tMs;
    const jumpWin = nowMs - jumpAt < 6000;
    // het bouwplan van deze frame
    const near = world.near(px, py, DRAW + 10);
    const view = [];
    for (const b of near) { if (Math.hypot(b.x - px, b.y - py) <= DRAW) view.push(b); }
    const missing = [];
    // na een sprong komen de gebouwen binnen zoals hun tegelrijen binnenkomen: dichtbij eerst, binnen ca. 1 s (tileworld follow)
    const known = (b) => nowMs - jumpAt > 1000 || nowMs - jumpAt >= 250 + 750 * Math.min(1, Math.hypot(b.x - jx, b.y - jy) / 250);
    for (const b of view) {
      if (!known(b)) continue;
      if (!meshes.has(b)) { const nd = boundsDist(b.bounds, px, py); missing.push([Math.hypot(b.x - px, b.y - py), b, true, buildRank(nd, streamRank(ahead, b.x, b.y)), nd]); }
    }
    const intendedR = ringFloor(DRAW * ringSpeedScale(speed), DRAW); // de ring zoals het spel hem bij deze snelheid bedoelt (de rest tekent de verre laag)
    for (const b of view) { if (b.enteredAt < 0 && Math.hypot(b.x - px, b.y - py) <= intendedR) { b.enteredAt = nowMs; b.fromJump = jumpWin; } }
    // buildings that left the ring forget their state
    for (const [b] of meshes) if (Math.hypot(b.x - px, b.y - py) > DRAW) { meshes.delete(b); b.shownAt = -1; b.enteredAt = -1; b.view = false; }
    for (const b of near) if (b.enteredAt >= 0 && !meshes.has(b) && Math.hypot(b.x - px, b.y - py) > DRAW + 5) { b.enteredAt = -1; b.shownAt = -1; entered.delete(b); }
    // the budget, from the previous frame's work time
    plan.openFrame({ frameMs: work, boost: nowMs < bootUntil, loading: false, pressure: Math.min(1, missing.length / 24), pace });
    let spent = 0;
    // andere klassen eerst (zij zijn in main.js ook eerder aan de beurt dan de gebouwen: tegels, voertuigen, voetgangers)
    {
      const gT = plan.grant('tile', 1.5); const c = Math.min(gT, speed > 0.5 ? 0.35 : 0.1); plan.spend('tile', c); spent += c;
      const gA = plan.grant('actors', 5.5); const c2 = Math.min(gA, (0.8 + r() * 0.5) * (stress > 1 ? 2.2 : 1)); plan.spend('actors', c2); spent += c2;
      const gG = plan.grant('ground', 3); const c3 = Math.min(gG, 0.3); plan.spend('ground', c3); spent += c3;
      const gF = plan.grant('far', 2.5); const c4 = Math.min(gF, 0.5); plan.spend('far', c4); spent += c4;
      if (Math.hypot(px - lastRoadX, py - lastRoadY) > 60) { lastRoadX = px; lastRoadY = py; roadPending += 1; }
      if (roadPending > 0) {
        const gR = plan.grant('road', ROAD_MS * plan.scale);
        let used = 0;
        while (roadPending > 0 && (used === 0 || used < gR)) { const cst = 1.5 + r() * 0.8; used += cst; roadPending--; }
        plan.spend('road', used); spent += used;
      }
    }
    // gebouwen: bouwen
    missing.sort((a, b) => a[3] - b[3]);
    const deadline = plan.grant('building', (nowMs < bootUntil ? 9 : BUILD_MS) * plan.scale);
    let elapsed = 0, built = 0, nearBuilt = 0;
    for (const m of missing) {
      const b = m[1];
      let mesh = prefetched.get(b);
      if (!mesh) {
        if (built > 0 && elapsed > deadline) { if (!nearUrgent(m[4], nearBuilt)) continue; nearBuilt++; }
        elapsed += b.cost;
        mesh = { builtAt: nowMs, readyAt: nowMs + b.delay };
        built++;
      }
      if (nowMs < mesh.readyAt && !mesh.heldAt) mesh.heldAt = nowMs;
      if (nowMs < mesh.readyAt && nowMs - (mesh.heldAt || nowMs) < LINK_WAIT_MS) { prefetched.set(b, mesh); continue; }
      prefetched.delete(b);
      meshes.set(b, mesh);
    }
    // de ring (lodstable.js)
    const still = [];
    for (const m of missing) if (!meshes.has(m[1])) still.push(m);
    still.sort((a, b) => a[0] - b[0]);
    const speedR = ringFloor(DRAW * ringSpeedScale(speed), DRAW);
    detailR = smoother.update(Math.min(selectRing(still, DRAW).ring, speedR), nowMs);
    // voorbouwen buiten de ring
    const aheadLead = leadFor(p0.mode, speed).lead;
    const aheadM = plan.scale > 1 ? aheadFor(pace, aheadLead, speed) : 0;
    const reach = pace.prefetchM + aheadM;
    for (const [b] of prefetched) if (Math.hypot(b.x - px, b.y - py) > DRAW + pace.prefetchM + pace.aheadM + 20) prefetched.delete(b); // niet bij elke wisseling van het plafond weggooien
    if (frameNo++ % 6 === 0) cand = world.near(px, py, DRAW + reach + 12); // de kandidatenlijst vernieuwt om de zes frames (snelheid van de simulatie)
    // VOOR (neutral): zoals voor 29-11, elk wachtend gebouw (ook een gebouwd gebouw dat op zijn shaders wacht) houdt het voorbouwen tegen
    let cold = false; for (const m of missing) if (!meshes.has(m[1]) && (neutral || !prefetched.has(m[1]))) { cold = neutral ? missing.length > built : true; break; } // zoals scene3d.js: alleen gebouwen zonder mesh houden het voorbouwen tegen
    if (!cold) {
      const gP = plan.grant('building', PREFETCH_MS * plan.scale);
      let pe = 0;
      for (const b of cand) {
        if (pe > gP) break;
        if (meshes.has(b) || prefetched.has(b)) continue;
        const d = Math.hypot(b.x - px, b.y - py);
        if (d <= DRAW || d > DRAW + reach) continue;
        if (d > DRAW + pace.prefetchM && (b.x - px) * ahead.dirX + (b.y - py) * ahead.dirY <= d * 0.5) continue;
        pe += b.cost; elapsed += b.cost;
        prefetched.set(b, { builtAt: nowMs, readyAt: nowMs + b.delay });
      }
    }
    plan.spend('building', elapsed); spent += elapsed;
    // de metingen van deze frame: wat staat er in beeld als grof binnen de detailstraal?
    let bad = false, nearBad = false;
    for (const b of view) {
      if (Math.hypot(b.x - px, b.y - py) > intendedR) continue;
      const shown = meshes.has(b) && Math.hypot(b.x - px, b.y - py) <= detailR;
      const dx = b.x - px, dy = b.y - py, d = Math.hypot(dx, dy);
      let da = Math.atan2(dy, dx) - p0.yaw; da = Math.abs(Math.atan2(Math.sin(da), Math.cos(da)));
      const inView = d < 12 || da <= FOV_HALF;
      if (shown) {
        if (b.shownAt < 0) { b.shownAt = nowMs; if (nowMs / 1000 > warmS && b.enteredAt >= 0 && !b.fromJump) { tGood.push(nowMs - b.enteredAt + fadeMs); tViewCoarse.push(b.coarseView + fadeMs * (b.coarseView > 0 || inView ? 1 : 0)); } }
      } else if (inView && !jumpWin) { bad = true; if (globalThis.__diag && nowMs > 0) { const k = !meshes.has(b) ? (prefetched.has(b) ? 'held' : 'unbuilt') : 'ring'; globalThis.__diag[k] = (globalThis.__diag[k] || 0) + 1; } b.coarseView += dtMs; if (d < NEAR_VIEW_M) nearBad = true; }
    }
    if (jumpWin && jumpStart.length) {
      const k = jumpStart.length - 1;
      if (jumpRec[k] === undefined) { let sh = 0; for (const b of view) if (meshes.has(b) && Math.hypot(b.x - px, b.y - py) <= detailR) sh++; if (view.length > 20 && sh >= 0.95 * view.length) jumpRec[k] = nowMs - jumpStart[k]; }
    }
    if (nowMs / 1000 > warmS && !jumpWin) { const bk = Math.floor(nowMs / 30000); (buckets[bk] || (buckets[bk] = [0, 0]))[0]++; if (bad) buckets[bk][1]++; frames++; if (bad) badFrames++; if (nearBad) nearBadFrames++; spentSum += spent; spentMax = Math.max(spentMax, spent); }
    work = baseMs + (r() - 0.5) * 1.5 + spent;
    if (work > 25) slowFrames++;
    tMs += dtMs; idx += frameStep;
  }
  void entered;
  return { buckets: buckets.map((b) => b ? +(b[1] / b[0] * 100).toFixed(1) : null), preset, neutral, machine, seed, DRAW, jump: jumpRec.map((v) => v === undefined ? 6000 : v), frames, badFrac: badFrames / frames, nearBadFrac: nearBadFrames / frames, t50: pct(tGood, 0.5), t95: pct(tGood, 0.95), tMax: pct(tGood, 1), n: tGood.length,
    v95: pct(tViewCoarse, 0.95), spentAvg: spentSum / frames, spentMax, slowFrames, planner: plan.stats().frames };
}

export function runAll({ neutral = false, machine = 'snel', seeds = 3, presets = PRESET_ORDER, stress = 1 } = {}) {
  const out = {};
  for (const pr of presets) {
    const rs = []; for (let s = 1; s <= seeds; s++) rs.push(simulate(pr, { seed: s, neutral, machine, stress }));
    const avg = (k) => rs.reduce((a, r) => a + r[k], 0) / rs.length;
    out[pr] = { DRAW: rs[0].DRAW, badFrac: avg('badFrac'), nearBadFrac: avg('nearBadFrac'), t50: avg('t50'), t95: Math.max(...rs.map((r) => r.t95)), tMax: Math.max(...rs.map((r) => r.tMax)), v95: Math.max(...rs.map((r) => r.v95)), jump: Math.max(...rs.flatMap((r) => r.jump)), spentAvg: avg('spentAvg'), spentMax: Math.max(...rs.map((r) => r.spentMax)), slowFrames: rs.reduce((a, r) => a + r.slowFrames, 0), n: rs.reduce((a, r) => a + r.n, 0) };
  }
  return out;
}

if (process.argv[1] && process.argv[1].replace(/\\/g, '/').endsWith('perf/lodlate_sim.mjs')) {
  const arg = (k, d) => { const a = process.argv.find((x) => x.startsWith('--' + k + '=')); return a ? a.split('=')[1] : d; };
  const machine = arg('machine', 'snel'), seeds = +arg('seeds', 3), stress = +arg('stress', 1);
  const json = process.argv.includes('--json');
  const sets = process.argv.includes('--neutraal') ? [true] : [true, false];
  for (const neutral of sets) {
    const res = runAll({ neutral, machine, seeds, stress });
    if (json) { console.log(JSON.stringify({ neutral, machine, res })); continue; }
    console.log(`\n${neutral ? 'VOOR (tempo en voorbouwpoort van vroeger)' : 'NA (tempoprofiel lodpace.js en voorbouwpoort)'}  machine=${machine}  stress=${stress}  seeds=${seeds}`);
    console.log('stand    ring  grof%  grof<80m%  t50(ms)  t95(ms)  tmax(ms)  zichtgrof95  sprong95%(ms)  bouw ms/frame (max)  frames>25ms');
    for (const [k, v] of Object.entries(res)) console.log(`${k.padEnd(8)} ${String(v.DRAW).padStart(4)}  ${(v.badFrac * 100).toFixed(2).padStart(5)}  ${(v.nearBadFrac * 100).toFixed(2).padStart(9)}  ${v.t50.toFixed(0).padStart(7)}  ${v.t95.toFixed(0).padStart(7)}  ${v.tMax.toFixed(0).padStart(8)}  ${v.v95.toFixed(0).padStart(10)}  ${v.jump.toFixed(0).padStart(11)}  ${v.spentAvg.toFixed(2).padStart(8)} (${v.spentMax.toFixed(1)})  ${String(v.slowFrames).padStart(8)}`);
  }
}
