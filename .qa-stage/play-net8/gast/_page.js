window.__coopCfg = {"role":"gast","code":"GDE2-127.0.0.1:41000-FU62X8BM-126F","name":"gast","route":"direct","preSave":true,"durationS":30,"viaMenu":true,"expect":4,"maxSpelers":0,"trackerPort":0,"program":[[0,"wacht",{"s":12}],[14,"netsim",{"s":20,"wie":["gast"]}],[38,"desync",{"s":25,"wie":"gast"}],[78,"loop",{"s":8}],[88,"touch",{"s":12}],[102,"uitval",{"s":8,"wie":"gast"}],[134,"herverbind",{"wie":"gast"}],[166,"betaal",{}],[172,"opgeslagen",{}],[178,"rit",{"s":30}],[209,"filmpje",{"s":8}],[219,"verlaat",{"wie":"gast"}],[246,"stopHost",{}]],"invuln":false,"watchOpening":false,"tekstTest":false,"hostSave":false,"gateWachtMs":0};
window.__botMain = async () => {
// Page half of scripts/bot/run.mjs (desktop --perf-script body; the Spelbot, #186).
// window.__botCfg = { part, maxGameS, maxWallS, stuckS, shots } is put in front by
// the driver. Plays the story by itself the way a player would: follows the
// goal over the route planner, boards a vehicle for long distances, skips cutscenes
// (hold Space), presses dialog keys; when it makes no progress for stuckS seconds it
// nudges, and after that uses the cheats of the story dev API, which is logged as a
// 'cheat' event ("had een cheat nodig"). Everything it does goes through window.__bot
// (playerapi.js), whose [bot-log] lines the desktop app writes to the events file.
// #312: the helicopter and the sailing/rowing boat get their own keys and timing from
// scripts/bot/nav.mjs (a pure module that run.mjs passes in as window.__botNav).
// #312: a board stage with a vehicle gets its choice, its door and its timeout from
// scripts/bot/board.mjs (likewise, as window.__botBoard).
const CFG = window.__botCfg || {};
const sleep = (ms) => new Promise((res) => setTimeout(res, ms));
const imp = (f) => import('/js/' + f + '.js');
const L = await imp('botlogic');
const R = await imp('routing');
const M = await imp('missions');
const V = await imp('vehicle');
const Br = await imp('breakables');
const Pg = await imp('pigeonmode');
const MS = await imp('missions');
const BK = await imp('bakeround');
const Ga = await imp('garages');
const Co = await imp('collision');
const Un = await imp('util');
const TL = await imp('trafficlaw');
const BAKE_KEYS = { ei: '1', zout: '2', meel: '3', vet: '4', mosterd: '5' };
for (let i = 0; i < 600 && !window.__bot; i++) await sleep(100);
const B = window.__bot;
if (!B) return JSON.stringify({ result: 'FOUT', reason: 'window.__bot ontbreekt (?autoplay niet aan?)' });
// #312: de pure heli- en zeilbesturing (scripts/bot/nav.mjs, door run.mjs meegegeven)
const Nav = window.__botNav || null;
if (!Nav) B.log('nav', { what: 'window.__botNav ontbreekt: start via scripts/bot/run.mjs' });
// #312: de board-stage met een voertuig (scripts/bot/board.mjs, door run.mjs meegegeven)
const Bd = window.__botBoard || null;
if (!Bd) B.log('board', { what: 'window.__botBoard ontbreekt: start via scripts/bot/run.mjs' });
// #312: de stuntavond van M01 (scripts/bot/stunt.mjs, door run.mjs meegegeven)
const St = window.__botStunt || null;
if (!St) B.log('stunt', { what: 'window.__botStunt ontbreekt: start via scripts/bot/run.mjs' });
// #312: de fietsrace van M05 op de KEI-route (scripts/bot/bikerace.mjs, door run.mjs meegegeven)
const Bk = window.__botBikeRace || null;
if (!Bk) B.log('bikerace', { what: 'window.__botBikeRace ontbreekt: start via scripts/bot/run.mjs' });
// #312/#186: de nieuwe pure modules (Ommeland, bootachtervolging, menu's en de cheat-ladder) komen op
// dezelfde manier mee; zonder run.mjs blijven ze leeg en doet de bot het oude pad.
const Lr = window.__botLandRoute || null;
const Bo = window.__botBoat || null;
const Mn = window.__botMenu || null;
const Cp = window.__botCheat || null;
const world = B.world, player = B.player;
const PART = CFG.sweep && CFG.sweep.length ? 'all' : CFG.part || 'kop';
const MAX_GAME = CFG.maxGameS || 3600;
const MAX_WALL = (CFG.maxWallS || 1800) * 1000;
const wall0 = performance.now();
const detector = new L.StuckDetector({ windowS: CFG.stuckS || 30 });
// a branch that keeps the clock itself gets a budget of its own (#387: the pigeon of M04 flew on until the run's end without a line in the
// report): the pigeon stage as a whole, and one photo target of it (90 s: the museum is a kilometre from the Stationsplein, 24 m/s and a
// turning circle; a bird that takes longer than that is not going to make it)
const pigeonWatch = new L.TaskWatch({ budget: 300 });
const pigeonTargetWatch = new L.TaskWatch({ budget: 90 });
// #312: a clock of its own per attempt for the heli and the sailing boat: a trip that does not
// arrive in time is a finding ('timeout'), not a reason to fly or tack for ever
const heliWatch = new L.TaskWatch({ budget: 240 });
const sailWatch = new L.TaskWatch({ budget: 300 });
const wedge = new L.WedgeDetector();
const mem = { boardTries: 0, pressTries: 0, board: null, drive: null };
const detours = {};   // per stage: the sidesteps tried on foot before a cheat
const ladder = {}, fails = {}, scenes = {};
let lastCine = false;
let wedgeOut = false, wedgeDir = 1;
let follower = null, followKey = '', planAt = -99, lastStep = null, lastPhase = '', shots = 0;
const MAX_SHOTS = CFG.shots || 80;
const shot = (name) => { if (shots < MAX_SHOTS) { shots++; B.shot(name); } };
world.devInvuln = !!CFG.invulnerable;
// --speed=N: N gameplay steps per frame (playerapi speed); waiting budgets and stuck windows are in game time, so they scale along
if (CFG.speed > 1) B.speed(CFG.speed);

// the game's own walking collision (player.js WALK_OPTS): a point is free when a walker standing there is not pushed out
const WALK_OPTS = { byPlayer: true, noWalls: true };
function footFree(x, y) {
  try {
    const gz = world.map.groundHeightAt ? world.map.groundHeightAt(x, y, 0) || 0 : 0;
    const [rx, ry] = Co.resolveWalker(x, y, player.radius || 0.4, world.map, 0, 0, WALK_OPTS, gz, 0);
    return Math.hypot(rx - x, ry - y) < 0.04;
  } catch (e) { return true; }
}

// no water at the point (the canal beside a road, the pond north of the Grote Markt, #312)
function dry(x, y) {
  try { return !Un.isInWater(world.map, x, y); } catch (e) { return true; }
}
// a car can drive over the point: dry and 1.7 m clear of every building (the game's own wall collision; buildingsNear answers for whole map cells, so it
// says nothing about a single point). For the straight drive of the stunt (M01).
function carFree(x, y) {
  // the car is 4 m long: water within 2.2 m of the point sinks the nose or the tail (the pond of M01 is a narrow strip, a point test sailed right over it)
  if (!dry(x, y) || !dry(x + 2.2, y) || !dry(x - 2.2, y) || !dry(x, y + 2.2) || !dry(x, y - 2.2)) return false;
  try { const [rx, ry] = Co.resolveBuildingCollisions(x, y, 1.7, world.map); return Math.hypot(rx - x, ry - y) < 0.05; } catch (e) { return true; }
}

// water on the way of a car (the canal beside a road, a pond): a fan of points ahead, 3 headings by a reach of about 1.6 s, as obstacles for avoidance() that
// steer away and cap the speed. M01 sank in a pond, M10 and M14 went into the canal at a bend at 12 m/s (#312). A bridge is dry (isInWater has the veto).
function waterAhead(car) {
  const out = [], sp = Math.abs(car.speed || 0);
  if (sp < 2) return out;
  const reach = Math.max(8, Math.min(32, sp * 1.6));
  for (const da of [-0.45, 0, 0.45]) for (let d = 5; d <= reach; d += 4) {
    const a = car.angle + da, x = car.x + Math.cos(a) * d, y = car.y + Math.sin(a) * d;
    if (!dry(x, y)) out.push({ x, y, r: 1.6 });
  }
  return out;
}

function plan(s, mode, tgt) {
  const kind = mode === 'drive' ? 'drive' : 'walk';
  const me = { x: s.player.x, y: s.player.y };
  let pts = null;
  try {
    // a boat sails the waterway net (planBoatTrip), the land graph knows nothing of water
    // in a chase the player simply turns round in a one-way street, or drives out of a street that is closed to cars (the game lets him): the legal
    // route (2500 m from the Pelsterstraat, or the GPS line, south and round the block) took the bot more than 380 m from the limo and the chase ended
    // 'lost'. The walking graph runs both ways along every street: from the Gelkingestraat 488 m up the street, over the Grote Markt to the Oude
    // Boteringestraat (M26, #354)
    const chasing = kind === 'drive' && s.mission.active && s.mission.stage === 'chase';
    const r = mode === 'boat' ? R.planBoatTrip(world.map, [me.x, me.y], [tgt.x, tgt.y], 'sloep') : R.planLandRoute(world.map, chasing ? 'walk' : kind, [me.x, me.y], [tgt.x, tgt.y]);
    pts = r && r.pts && r.pts.length ? r.pts : null;
  } catch (e) { B.log('routefout', { msg: String(e && e.message || e).slice(0, 200) }); }
  // outside the city graph (the Ommeland) planLandRoute finds nothing, and where the own route ran into a wall (a detour was needed)
  // the line the game itself shows the player is the better one, when it leads to this goal
  // the planner starts a route on the nearest road it may use: a car that stands in a street closed to cars (the Gelkingestraat, where the M26 chase
  // starts) got a route that began on the Pelsterstraat, 130 m away, and drove straight at that first point through the houses (#354)
  if (mode !== 'boat' && L.routeStartsFar(me, pts)) { B.log('route-start-ver', { van: [Math.round(me.x), Math.round(me.y)], eerste: pts[0].map(Math.round) }); pts = null; }
  let src = pts ? 'plan' : 'recht';
  if (!pts || (kind === 'walk' && detours[mem.stageKey] > 0)) {
    try {
      const gps = R.getActiveRoute();
      const e = gps && gps.pts && gps.pts.length > 1 ? gps.pts[gps.pts.length - 1] : null;
      if (e && L.distance({ x: e[0], y: e[1] }, tgt) < 80) { pts = R.getRouteAhead(1e9) || pts; src = pts ? 'gps' : src; }
    } catch (e) { /* geen route */ }
  }
  // #312: geen route in het Ommeland (planLandRoute kent de sloten niet): zoek een droog tussenpunt en
  // stuur daar eerst heen; de rechte lijn naar het doel is dan niet meer de lijn die de bot volgt.
  if (!pts && mode === 'drive' && Lr && !CFG.zonderWater) {
    try {
      const om = Lr.landOmweg({ ik: me, doel: tgt, isWater: (x, y) => Un.isInWater(world.map, x, y) });
      if (om.droog && om.omweg) { tgt = om.punt; src = 'landomweg'; B.log('landomweg', { naar: [Math.round(tgt.x), Math.round(tgt.y)], waarom: om.waarom }); }
    } catch (e) { /* geen waterkaart: gewoon recht */ }
  }
  let line = pts || [[me.x, me.y]];
  line.push([tgt.x, tgt.y]);
  // on foot the planned route knows no stall poles, bins or benches: every blocked stretch gets a way round it (#218)
  if (kind === 'walk') {
    const rep = L.repairPath(line, footFree);
    if (rep.fixed) { B.log('omweg-plan', { stukken: rep.fixed, van: line.length, naar: rep.pts.length }); line = rep.pts; src += '+omweg'; }
  }
  follower = new L.PathFollower(line, { reach: mode === 'drive' ? 7 : 2.5 });
  B.log('route', { mode, planned: !!pts, src, points: line.length, to: [Math.round(tgt.x), Math.round(tgt.y)] });
}

// what stands in the lane of a car at `me` that is chasing `tgt`: walkers, cyclists and moving traffic within 30 m (not the car it chases)
function trafficAhead(me, tgt) {
  const out = [];
  for (const p of world.pedestrians || []) {
    if (p.state === 'dead' || Math.hypot(p.x - me.x, p.y - me.y) > 30) continue;
    out.push({ x: p.x, y: p.y, r: 0.45 });
  }
  const own = player.inVehicle;
  for (const v of world.vehicles || []) {
    if (v === own || v.wrecked || v.sinking || Math.hypot(v.x - me.x, v.y - me.y) > 30) continue;
    if (Math.hypot(v.x - tgt.x, v.y - tgt.y) < 6) continue;        // the one we chase
    if (v.parked && !(Math.abs(v.speed || 0) > 0.5)) continue;     // a parked car stands at the kerb, not in the lane
    out.push({ x: v.x, y: v.y, r: v.isBike || v.isScooter ? 0.6 : Math.max(0.9, (v.halfWid || 1) * 0.9) });
  }
  return out;
}

// aim for the target over the planned route; returns the distance left
// stopR: how close on foot (default 0.6 of the marker radius; a vehicle to board needs the bot right next to it, not 5 m away)
function steerTowards(s, mode, tgt, stopAt, top = 24, stopR = null, direct0 = false) {
  // Q/Z is the sail trim of a sailing boat only: let it go outside the boat
  if (mode !== 'boat') { if (B.input.isDown('q')) B.up('q'); if (B.input.isDown('z')) B.up('z'); }
  // a goal on the water that is walked to (the rented boat of M11 lies off a quay): the berth on the shore beside it, not the boat's own spot,
  // or the walk ends in the water (the bot swam and drowned, #312)
  if (mode === 'walk' && !s.player.vehicle) {
    const bk = Math.round(tgt.x) + ',' + Math.round(tgt.y);
    if (mem.berthKey !== bk) {
      mem.berthKey = bk; mem.berth = null;
      try { mem.berth = R.berthFor(world.map, tgt.x, tgt.y); } catch (e) { /* no water here */ }
      if (mem.berth) B.log('steiger', { doel: [Math.round(tgt.x), Math.round(tgt.y)], steiger: [Math.round(mem.berth.x), Math.round(mem.berth.y)], afstand: Math.round(mem.berth.shoreD) });
    }
    if (mem.berth) tgt = { ...tgt, x: mem.berth.x, y: mem.berth.y };
  }
  const key = mode + ':' + Math.round(tgt.x / 5) + ',' + Math.round(tgt.y / 5);
  if (!follower || key !== followKey || s.t - planAt > 12) { followKey = key; planAt = s.t; plan(s, mode, tgt); }
  const me = { x: s.player.x, y: s.player.y };
  const direct = L.distance(me, tgt);
  const chasing = mode === 'drive' && s.mission.active && s.mission.stage === 'chase';
  let aim = direct0 || direct < (mode === "walk" ? 9 : chasing ? 9 : 25) && (mode !== 'walk' || L.segmentFree(me, tgt, footFree)) ? tgt : follower.next(me) || tgt;
  // a garage (M02: Spuit & Klaar): the bay is walled on three sides and open at the door. Straight at the middle from the side or the back wedges the car
  // against a wall (150 s at the garage in the failed gate run, #387): first to a point in the street in front of the door, then in along its axis
  // and out again once the stage is done: the car stands nose to the back wall, so backwards along the axis until it is out of the bay (the next stage's route
  // started inside the walls and the bot stood 140 s in the bay before the rescue ladder lifted it out)
  if (mode === 'drive' && s.player.vehicle && !s.player.vehicle.boat) {
    const stg0 = M.activeStage(), gi = stg0 && stg0.kind === 'garage' ? null : Ga.garageInside(world);
    if (gi && Math.cos(s.player.vehicle.angle - gi.angle) < 0.3) { B.stick(0, 1); return direct; }
  }
  if (mode === 'drive' && s.player.vehicle && direct < 45) {
    const stg = M.activeStage();
    const g = stg && stg.kind === 'garage' ? Ga.getGaragesForRender().find((q) => Math.hypot(q.x - tgt.x, q.y - tgt.y) < 1.5) : null;
    if (g) {
      const gx = Math.cos(g.angle), gy = Math.sin(g.angle);
      const fwd = (me.x - g.x) * gx + (me.y - g.y) * gy, side = -(me.x - g.x) * gy + (me.y - g.y) * gx;
      if (!(fwd > 4 && Math.abs(side) < fwd * 0.3 + 0.8)) aim = { x: g.x + gx * 11, y: g.y + gy * 11 };
    }
  }   // on foot the planned route goes round poles and walls almost to the end
  if ((mode === 'drive' || mode === 'boat') && s.player.vehicle) {
    // #312: a sailing boat runs on wind and trim, a rowing boat on rhythm; the normal throttle/steer layer
    // (carControls) knows neither. The pure rules are in scripts/bot/nav.mjs.
    const boot = mode === 'boat' ? player.inVehicle : null;
    // #312: bootachtervolging (M11): de pure keuze zegt of de bot moet instappen, vol gas moet houden of
    // langszij moet komen; de pagina voert de toetsen uit zoals altijd.
    if (Bo && boot && s.mission.active) {
      const st = Bo.bootAchtervolgStap({ ik: { x: boot.x, y: boot.y }, doel: s.target || { x: boot.x, y: boot.y }, inBoot: true, afstand: s.target ? s.target.distance : null, snelheid: boot.speed });
      if (ticks % 60 === 0) B.log('bootchase', { actie: st.actie, gas: st.gas, afstand: st.afstand, doel: s.mission.stage || '' });
      if (st.actie === 'langszij' && s.target && s.target.distance < 3) { B.press('e'); }
    }
    if (boot && boot.model && Nav) {
      const vk = (s.story.id || '?') + ':' + (s.mission.stage || '-');
      const w = sailWatch.update('vaar', vk, s.t);
      if (w.tooLong) {
        sailWatch.reset();
        B.log('timeout', { step: vk, what: 'varen: het doel niet gehaald', forS: Math.round(w.forS), x: s.player.x, y: s.player.y, goalDist: s.target ? s.target.distance : null, boot: { soort: boot.model.soort || boot.kind, x: Math.round(boot.x), y: Math.round(boot.y), v: Math.round((boot.speed || 0) * 10) / 10, trim: boot.zeilTrim, wind: world.wind && Math.round(world.wind.speed || 0) } });
        if (B.input.isDown('q')) B.up('q');
        if (B.input.isDown('z')) B.up('z');
        B.stick(0, 0);
        return direct;
      }
      if (boot.model.zeil) {
        const b = mem.zeil || (mem.zeil = {});
        Object.assign(b, { x: me.x, y: me.y, angle: boot.angle, speed: boot.speed, zeilTrim: boot.zeilTrim, omgeslagen: boot.omgeslagen, helling: boot.helling, sailTop: boot.sailTop });
        const c = Nav.sailControls(b, { goal: aim, wind: world.wind, dt: 0.1 });
        B.stick(c.steer, -c.throttle);
        if (c.trim > 0) { if (B.input.isDown('z')) B.up('z'); B.down('q'); }
        else if (c.trim < 0) { if (B.input.isDown('q')) B.up('q'); B.down('z'); }
        else { if (B.input.isDown('q')) B.up('q'); if (B.input.isDown('z')) B.up('z'); }
        if (ticks % 30 === 0) B.log('vaart', { soort: 'zeil', x: Math.round(me.x), y: Math.round(me.y), v: Math.round((boot.speed || 0) * 10) / 10, top: Math.round((boot.sailTop || 0) * 10) / 10, trim: Math.round((boot.zeilTrim ?? 0.6) * 100), wind: world.wind ? { dir: Math.round(world.wind.dir * 100) / 100, mps: Math.round(world.wind.speed * 10) / 10 } : null, koers: b.angle, kruisen: !!c.tacking, doel: [Math.round(aim.x), Math.round(aim.y)], afstand: Math.round(direct) });
        return direct;
      }
      if (boot.model.soort === 'roeiboot') {
        if (B.input.isDown('q')) B.up('q');
        if (B.input.isDown('z')) B.up('z');
        const c = L.carControls({ x: me.x, y: me.y, angle: boot.angle, speed: boot.speed }, aim, { stopAt: direct < 25, rest: 3, top: 4, curveCap: null });
        B.stick(c.steer, 0);
        // every stroke is a tap on W, 1.25 s after the last (zeilvaren.js roeiStap): not held down
        if (direct > 8 && Nav.rowDue(s.t, mem.rowT)) { mem.rowT = s.t; B.press('w', 140); }
        if (ticks % 30 === 0) B.log('vaart', { soort: 'roei', x: Math.round(me.x), y: Math.round(me.y), v: Math.round((boot.speed || 0) * 10) / 10, slag: mem.rowT, doel: [Math.round(aim.x), Math.round(aim.y)], afstand: Math.round(direct) });
        return direct;
      }
    }
    // a garage (M02: drive in and stand still 1.2 s) or a stage with `stop`: come to rest right there
    const stg = M.activeStage();
    const rest = stg && (stg.kind === 'garage' ? 3.5 : stg.stop ? Math.max(3, stg.stop + 2) : 0);
    const mdefE = (M.getMissionDefs() || [])[s.mission.index];
    // (stopAt measures the distance to the next point of the route, not to the goal: far from it the car crept along at half that distance, 5 m/s over the
    // 1.8 km from the menu spot to the start of M01, 360 s; it only comes to rest within 70 m of the goal)
    // in a chase the lane is full of cyclists and walkers (M26, the Hoogstraatje): steer round them instead of through (#354)
    const avoid = mode === 'drive' && s.mission.active && (s.mission.stage === 'chase' || L.isStunt(s)) ? trafficAhead(me, tgt) : null;
    const car = { x: me.x, y: me.y, angle: s.player.vehicle.angle, speed: s.player.vehicle.speed };
    const curve = avoid && follower ? L.curveCap(follower.pts, follower.i, car) : null;
    const water = mode === 'drive' && !s.player.vehicle.boat && !CFG.zonderWater ? waterAhead(car) : [];
    const obstacles = water.length ? [...(avoid || []), ...water] : avoid;
    const c = L.carControls(car, aim, { stopAt: (stopAt && direct < 70) || !!rest, rest, top: mode === 'boat' ? Math.min(top, 9) : top, gentle: !!(s.mission.active && mdefE && mdefE.eggs), avoid: obstacles, curveCap: curve });
    B.stick(c.steer, c.throttle ? -c.throttle : 0);
    // a chase is logged every 3 s: where, how fast, how far from the fleeing car, what stands in the lane (#354)
    if (avoid && s.mission.stage === 'chase') {
      if (mem.chaseT0 == null || s.t - mem.chaseLogT > 60) mem.chaseT0 = s.t;
      if (s.t - (mem.chaseLogT || -9) >= (s.t - mem.chaseT0 < 40 ? 1 : 3)) {
        mem.chaseLogT = s.t;
        B.log('achtervolging', { x: Math.round(me.x * 10) / 10, y: Math.round(me.y * 10) / 10, hoek: Math.round(car.angle * 100) / 100, v: Math.round((s.player.vehicle.speed || 0) * 10) / 10, afstand: Math.round(direct), aim: [Math.round(aim.x), Math.round(aim.y)], punt: follower ? follower.i + '/' + follower.length : '-', hindernis: avoid.filter((o) => Math.hypot(o.x - me.x, o.y - me.y) < 14).length, stuur: Math.round(c.steer * 100) / 100, gas: c.throttle, wens: Math.round(c.want * 10) / 10, bocht: curve === Infinity ? null : Math.round(curve) });
      }
    }
    if (!c.reverse && wedge.update(s.t, s.player.vehicle.speed, c.throttle)) wedge.reset(), wedgeOut = true;
    // a race on a bike (M05, the KEI week): Shift is a sprint of harder pedalling, and held down it starts the next one as soon as the breather is over
    if (s.player.vehicle.kind === 'fiets' && s.mission.active && s.mission.type === 'checkpoint') B.down('shift');
    else if (B.input.isDown('shift')) B.up('shift');
  } else {
    const radius = stopR != null ? stopR : (s.mission.triggerRadius || 8) * 0.6;
    if (direct < radius) { B.stick(0, 0); B.up('shift'); return direct; }
    const [x, y] = L.footStick(L.headingTo(me, aim), s.player.camYaw);
    B.stick(x, y);
    // #186: een getimede missie te voet (M16, de kroegentocht in honderd seconden) rent altijd; te
    // voet kost Shift geen uithoudingsvermogen. Buiten een klok rent de bot alleen over een lang stuk.
    if (direct > 40 || L.footSprint(s)) B.down('shift'); else B.up('shift');
  }
  return direct;
}

// the plane (M15): keys from botlogic.planeKeys, applied as holds; the gates and the strip come from the mission def
const FLY_KEYS = ['w', 's', 'a', 'd', ' ', 'control', 'shift'];
// keys for plane and pigeon: the stick (a leftover steering axis outranks the keys) goes to zero, and a key the game lost
// (a jump clears its input) is released and pressed again so bot and game agree
function applyFlyKeys(want) {
  B.stick(0, 0);
  for (const k of FLY_KEYS) {
    if (want.has(k)) { if (!B.input.isDown(k)) { B.up(k); B.down(k); } } else if (B.input.isDown(k)) B.up(k);
  }
}
function releaseFly() { for (const k of FLY_KEYS) if (B.input.isDown(k)) B.up(k); }
async function flyStep(s) {
  const v = player.inVehicle;
  if (!v || !v.plane) { releaseFly(); return; }
  const pl = v.plane;
  const st = M.activeStage();
  const def = (M.getMissionDefs() || [])[s.mission.index];
  const gh = (x, y) => (world.map.groundHeightAt ? world.map.groundHeightAt(x, y, 0) || 0 : 0);
  const kind = st && st.kind;
  // a flight that takes too long (a gate it cannot make) is a finding: the ladder takes over
  const fkey = (kind || '') + (s.story.id || '');
  if (mem.flyKey !== fkey) { mem.flyKey = fkey; mem.flyT = s.t; }
  if (s.t - mem.flyT > 420) {
    mem.flyT = s.t;
    B.log('timeout', { step: (s.story.id || '?') + (s.mission.active ? ':' + (s.mission.stage || 'm') : ''), what: 'vliegtuig: het doel niet gehaald', forS: 420, x: s.player.x, y: s.player.y, goalDist: s.target ? s.target.distance : null, doel: s.target && { x: s.target.x, y: s.target.y }, vliegtuig: { x: Math.round(pl.x), y: Math.round(pl.y), z: Math.round(pl.z), agl: Math.round(pl.z - gh(pl.x, pl.y)), v: Math.round(pl.speed) } });
    releaseFly();
    await rescue(s, fkey, { idleFor: 420, quiet: true });
    return;
  }
  const stripSpec = def && def.stages && (def.stages.find((q) => q.kind === 'plane') || {}).strip;
  let o = null;
  if (kind === 'airgates' && s.target) {
    // which gate (the mission judges them in order, so the first ring that holds the marker wins), how high
    // (halfway between lo and hi) and how far: botlogic.gateAim, tested in scripts/bot_vlieg_test.mjs
    const g = L.gateAim(st.gates || [], s.target);
    o = { agl: pl.z - gh(pl.x, pl.y), goal: g ? g.aim : { x: s.target.x, y: s.target.y }, alt: g ? g.alt : 20, mode: 'fly' };
  } else if (kind === 'landplane' && stripSpec) {
    o = { agl: pl.z - gh(pl.x, pl.y), goal: { x: s.target ? s.target.x : stripSpec.x, y: s.target ? s.target.y : stripSpec.y }, alt: 30, mode: 'land', strip: stripSpec, phase: mem.landPhase || null };
  } else if (kind === 'plane') {
    // just boarded: the stage moves on by itself
    releaseFly();
    return;
  } else if (pl.onGround && pl.speed < 2) {
    // the stage is over (or none): climb out
    releaseFly();
    await keyTap('e'); await sleep(900);
    return;
  } else if (stripSpec) {
    o = { agl: pl.z - gh(pl.x, pl.y), goal: { x: stripSpec.x, y: stripSpec.y }, alt: 30, mode: 'land', strip: stripSpec, phase: mem.landPhase || null };
  }
  if (!o) { releaseFly(); return; }
  const want = L.planeKeys({ x: pl.x, y: pl.y, z: pl.z, heading: pl.heading, speed: pl.speed, pitch: pl.pitch, roll: pl.roll, vz: pl.vz, onGround: pl.onGround, throttle: pl.throttle }, o);
  applyFlyKeys(want);
  // the landing circuit keeps its phase between ticks (to the fix, or the final): see botlogic.planeKeys
  if (o.mode === 'land') mem.landPhase = want.phase || null;
  if (ticks % 20 === 0) {
    const rel = o.strip ? (() => { const c = Math.cos(o.strip.heading), sn = Math.sin(o.strip.heading), dx = pl.x - o.strip.x, dy = pl.y - o.strip.y; return { along: Math.round(dx * c + dy * sn), across: Math.round(-dx * sn + dy * c), hdg: Math.round(L.normAngle(pl.heading - o.strip.heading) * 100) / 100 }; })() : null;
    B.log('vlucht', { mode: o.mode, fase: o.mode === 'land' ? mem.landPhase : null, agl: Math.round(o.agl), v: Math.round(pl.speed), vz: Math.round(pl.vz * 10) / 10, gate: o.goal && [Math.round(o.goal.x), Math.round(o.goal.y)], poort: o.mode === 'fly' && st && st.gates ? (L.gateAim(st.gates, s.target) || {}).i : null, rel, keys: [...want].join('') });
  }
}

// the helicopter (the own heli, heliflight.js): W/S forward and brake, A/D yaw, Space/Ctrl up and down, Shift boost. The pure keys
// and the approach/landing come from botlogic' neighbour scripts/bot/nav.mjs; this half only reads the heli and presses.
const HELI_KEYS = ['w', 's', 'a', 'd', ' ', 'control', 'shift'];
function applyHeliKeys(want) {
  B.stick(0, 0);
  for (const k of HELI_KEYS) {
    if (want.has(k)) { if (!B.input.isDown(k)) { B.up(k); B.down(k); } } else if (B.input.isDown(k)) B.up(k);
  }
}
function releaseHeli() { for (const k of HELI_KEYS) if (B.input.isDown(k)) B.up(k); }
async function heliStep(s, goal) {
  const v = player.inVehicle;
  if (!v || !v.heli) { releaseHeli(); return; }
  const gh = (x, y) => (world.map.groundHeightAt ? world.map.groundHeightAt(x, y, 0) || 0 : 0);
  const agl = v.z - (Number.isFinite(v.groundZ) ? v.groundZ : gh(v.x, v.y));
  const st = M.activeStage();
  // a stage that is itself a heli run ends on the pad: there he has to land, elsewhere he only has to arrive
  const land = !!(st && /^(heli|landheli)$/.test(String(st.kind || '')));
  const key = (s.story.id || '?') + ':' + (s.mission.stage || '-');
  const w = heliWatch.update('heli', key, s.t);
  if (w.tooLong) {
    heliWatch.reset();
    B.log('timeout', { step: key, what: 'heli: het doel niet gehaald', forS: Math.round(w.forS), x: s.player.x, y: s.player.y, goalDist: s.target ? s.target.distance : null, doel: { x: Math.round(goal.x), y: Math.round(goal.y) }, heli: { x: Math.round(v.x), y: Math.round(v.y), z: Math.round(v.z), agl: Math.round(agl), v: Math.round(v.speed || 0) } });
    releaseHeli();
    await rescue(s, key, { idleFor: w.forS, quiet: true });
    return;
  }
  const want = Nav.heliKeys({ x: v.x, y: v.y, z: v.z, angle: v.angle, speed: v.speed, vz: v.vz, onGround: !!v.onGround, rotor: v.rotor, groundZ: v.groundZ }, { goal, mode: land ? 'land' : 'fly', agl });
  applyHeliKeys(want);
  // on the pad, at a standstill: out, like a player who has finished the flight
  const d = Math.hypot(goal.x - v.x, goal.y - v.y);
  if (v.onGround && d < 12 && Math.abs(v.speed || 0) < 1.5) {
    releaseHeli();
    await keyTap('e'); await sleep(900);
    return;
  }
  if (ticks % 20 === 0) B.log('heli', { x: Math.round(v.x), y: Math.round(v.y), z: Math.round(v.z), agl: Math.round(agl), v: Math.round(v.speed || 0), vz: Math.round((v.vz || 0) * 10) / 10, rotor: Math.round((v.rotor || 0) * 100) / 100, doel: [Math.round(goal.x), Math.round(goal.y)], afstand: Math.round(d), land, keys: [...want].join('') });
}

// E (and F) is read once per frame, but at --speed=N a frame runs N gameplay steps: the first step boards, the second sees the same press
// and gets out again (a plane, a car at random). One step per frame for the length of an interaction key.
async function keyTap(key, ms = 90) {
  const fast = (CFG.speed || 1) > 1 && (key === 'e' || key === 'f');
  if (fast) B.speed(1);
  await B.press(key, ms);
  if (fast) { await sleep(150); B.speed(CFG.speed); }
}

async function holdSkip() {
  B.stick(0, 0);
  B.down(' ');
  await sleep(1400);
  B.up(' ');
}

async function nudge(s) {
  B.log('nudge', { vehicle: !!s.player.vehicle });
  if (s.player.vehicle) {
    B.stick(-0.9, 1);
    await sleep(1600);
    B.stick(0.9, -1);
    await sleep(900);
  } else {
    await B.press(' ', 120);
    B.stick(0.7, -0.7);
    await sleep(1200);
  }
  B.stick(0, 0);
  follower = null;
}

// on foot the planned route knows no poles, bins or corners: sidestep left, right, back and round before a cheat is needed
async function detour(s, n) {
  const me = { x: s.player.x, y: s.player.y }, tgt = s.target || me;
  const turn = [Math.PI / 2, -Math.PI / 2, Math.PI * 0.75, -Math.PI * 0.75][(n - 1) % 4];
  B.log('omweg', { n, x: Math.round(me.x), y: Math.round(me.y) });
  const [x, y] = L.footStick(L.normAngle(L.headingTo(me, tgt) + turn), s.player.camYaw);
  B.stick(x, y);
  await B.press(' ', 120);
  await sleep(2200);
  B.stick(0, 0);
  follower = null;
}

// on foot and not moving for 2 s (a stall pole, a prop, a parked car): a sidestep, alternating sides and longer each time, then a detour point
// to the side of the line to `goal` that the next plan starts from. True when it did one (the caller skips the tick).
async function footUnstick(s, goal) {
  const fp = mem.footPos;
  if (!fp || Math.hypot(s.player.x - fp.x, s.player.y - fp.y) > 0.5) { mem.footPos = { x: s.player.x, y: s.player.y, t: s.t }; return false; }
  if (s.t - fp.t <= 2) return false;
  mem.footPos = null;
  mem.sidesteps = (mem.sidesteps || 0) + 1;
  const dir = mem.sidesteps % 2 ? 1 : -1, ms = 700 + 350 * Math.min(8, mem.sidesteps);
  B.log('zijstap', { x: s.player.x, y: s.player.y, n: mem.sidesteps, ms });
  B.stick(dir, -0.3);
  await sleep(ms);
  B.stick(0, 0);
  const hx = goal.x - s.player.x, hy = goal.y - s.player.y, hl = Math.hypot(hx, hy) || 1;
  const off = 7 + 3 * Math.min(6, mem.sidesteps);
  mem.detour = { x: s.player.x + (-hy / hl) * off * dir + (hx / hl) * 4, y: s.player.y + (hx / hl) * off * dir + (hy / hl) * 4, until: s.t + 12 };
  follower = null;
  return true;
}

// in a vehicle that sits against a kerb, a wall or other traffic: other ways out of it, one after the other, before a cheat is needed
const vdetours = {};
async function vdetour(s, n) {
  B.log('voertuigomweg', { n, x: Math.round(s.player.x), y: Math.round(s.player.y), snelheid: s.player.vehicle && s.player.vehicle.speed });
  const pattern = [[-1, 2200, 1, 1600], [1, 2200, -1, 1600], [0, 4000, 0.5, 2500], [-1, 3000, -1, 3000]][(n - 1) % 4];
  B.stick(pattern[0], 1);
  await sleep(pattern[1]);
  B.stick(pattern[2], -1);
  await sleep(pattern[3]);
  B.stick(0, 0);
  follower = null;
}

async function rescue(s, stepKey, info) {
  // the ladder counts per story step (a failed mission restarts the detector, not the ladder); every fail is a rung higher
  const sid = s.story.id || '?';
  const rung = L.rescueFor((ladder[sid] = (ladder[sid] || 0) + 1) - 1 + (fails[sid] || 0));
  // #186: de cheat-ladder per stap uit cheatplan.mjs: onthoud welke rungs deze stap al had, zodat de
  // analyse per missie kan zien wat er nodig was en de volgende rung niet dubbel gaat.
  let volgende = null;
  if (Cp && rung !== 'nudge') {
    mem.cheatGeprobeerd = mem.cheatGeprobeerd || {};
    const gep = (mem.cheatGeprobeerd[stepKey] = mem.cheatGeprobeerd[stepKey] || []);
    if (!gep.includes(rung)) gep.push(rung);
    volgende = Cp.cheatVoor({ vast: true, geprobeerd: gep });
  }
  // quiet: the branch already logged a 'timeout' with the same spot (a pigeon, a plane): no second line for the same moment
  if (!info.quiet) {
    B.log('stuck', { step: stepKey, x: s.player.x, y: s.player.y, idleFor: info.idleFor, goalDist: s.target ? s.target.distance : null, rung, doel: s.target && { x: s.target.x, y: s.target.y, vehicle: !!s.target.vehicle, source: s.target.source }, prompt: s.hud.prompt || undefined, dichtbij: (s.nearby.vehicles || []).slice(0, 3).map((c) => [c.kind, c.distance, c.free]) });
    shot(`${stepKey}-vast`);
  }
  if (rung === 'nudge') { await nudge(s); detector.acknowledge(s.t); return; }
  if (s.player.vehicle && !s.player.vehicle.plane && !s.player.vehicle.heli && !s.blocking.cinematic && (vdetours[stepKey] = (vdetours[stepKey] || 0) + 1) <= 4) { await vdetour(s, vdetours[stepKey]); detector.acknowledge(s.t); ladder[sid]--; return; }
  if (!s.player.vehicle && !s.blocking.cinematic && !s.blocking.talk && (detours[stepKey] = (detours[stepKey] || 0) + 1) <= 4) { await detour(s, detours[stepKey]); detector.acknowledge(s.t); ladder[sid]--; return; }
  const m = s.mission.active;
  let ok = false;
  if (rung === 'teleport') ok = B.cheat.teleport();
  else if (rung === 'objective') ok = m ? B.cheat.objective() : B.cheat.complete();
  else if (rung === 'win') ok = m ? B.cheat.win() : B.cheat.complete() || B.cheat.skip();
  else ok = B.cheat.skip();
  let state = null;
  try { state = window.__story.mission(); } catch (e) { /* none */ }
  B.log('cheat', { rung, ok: !!ok, step: stepKey, volgende, why: `${Math.round(info.idleFor)} s zonder voortgang`, mission: state && { phase: state.phase, stage: state.stage }, blocking: Object.keys(s.blocking).filter((k) => s.blocking[k] && k !== 'dialog') });
  follower = null;
  detector.acknowledge(s.t);
}

// #312: de fietsrace van M05 (KEI-week). De missie geeft negen checkpointmarkers; de straat ertussen is
// de KEI-route (game/js/keiroute.js). Wie van marker naar marker stuurt, snijdt door de bebouwing van de
// binnenstad: deze halve volgt de routelijn met de pure regels van scripts/bot/bikerace.mjs, houdt Shift
// vast (de sprint van player.js begint vanzelf opnieuw) en telt de checkpoints zelf, met een time-out als
// hij niet dichterbij komt. Alleen wanneer de bot echt op de fiets zit en de race loopt.
let KEI = null, KEI_ERR = null;
async function keiRoute() {
  if (KEI || KEI_ERR) return KEI;
  try { KEI = await imp('keiroute'); } catch (e) { KEI_ERR = e && e.message ? e.message : String(e); B.log('bikerace', { what: 'keiroute niet geladen', fout: KEI_ERR }); }
  return KEI;
}
function keiCheckpoints() {
  if (!KEI) return [];
  const R = KEI.KEI_ROUTE, CP = KEI.KEI_CHECKPOINTS;
  // de wegpunten van de missie: KEI_CHECKPOINTS.slice(1) en dan de finish (0), net als missions_defs.js
  return CP.slice(1).map((i) => ({ x: R[i][0], y: R[i][1] })).concat([{ x: R[0][0], y: R[0][1] }]);
}
async function bikeRaceStage(s, stepKey) {
  const race = s.mission && s.mission.race;
  if (!Bk || !race || !race.bikes) return false;
  const KR = await keiRoute();
  if (!KR) return false;
  // niet op de fiets (of er net af): de gewone stappen regelen de fiets en de start
  if (!s.player.vehicle || s.player.vehicle.kind !== 'fiets') return false;
  if (!mem.bike || mem.bike.step !== stepKey) mem.bike = { step: stepKey, routeFrom: 0, cpIndex: 0, mem: {} };
  const bm = mem.bike;
  // de startlichten: wachten tot het spel de race laat lopen. Na een mislukte poging begint de race
  // opnieuw bij de startlichten: dan tellen de checkpoints weer vanaf nul.
  if (race.phase && race.phase !== 'race') {
    if (bm.gestart) mem.bike = { step: stepKey, routeFrom: 0, cpIndex: 0, mem: {} };
    B.stick(0, 0); B.up('shift'); return true;
  }
  if (!bm.gestart) {
    bm.gestart = true;
    B.log('race', { stap: stepKey, baan: 'kei', punten: KR.KEI_ROUTE.length, checkpoints: race.checkpoints || KEI.KEI_CHECKPOINTS.length, bots: race.total || null });
  }
  const cps = keiCheckpoints();
  const step = Bk.raceStep({
    pos: { x: s.player.x, y: s.player.y, angle: s.player.vehicle.angle || 0, speed: s.player.vehicle.speed || 0 },
    route: KR.KEI_ROUTE, cps, routeFrom: bm.routeFrom, cpIndex: bm.cpIndex, t: s.t,
    sprintRest: bm.sprintRest || 0,
  }, bm.mem);
  if (step.type === 'timeout') {
    B.log('timeout', { step: stepKey, what: 'fietsrace: ' + step.why, forS: Math.round(step.forS || 0), x: Math.round(s.player.x), y: Math.round(s.player.y), checkpoint: bm.cpIndex, race: race.pos ? { pos: race.pos, total: race.total } : null });
    mem.bike = null;
    B.up('shift'); B.stick(0, 0);
    await rescue(s, stepKey, { idleFor: step.forS || 30, quiet: true });
    return true;
  }
  if (step.type === 'klaar') {
    if (!bm.klaarGelogd) { bm.klaarGelogd = true; B.log('race-klaar', { stap: stepKey, seconden: Math.round(s.t - (bm.mem.startedAt || s.t)), plek: race.pos || null, van: race.total || null }); }
    B.up('shift'); B.stick(0, 0);
    return true; // de missie telt de finish en rondt zelf af
  }
  bm.routeFrom = step.routeIndex;
  if (step.cpIndex !== bm.cpIndex) { bm.cpIndex = step.cpIndex; B.log('race-cp', { stap: stepKey, cp: step.cpIndex, van: cps.length }); }
  B.stick(step.steer, step.throttle);
  if (step.sprint) B.down('shift'); else B.up('shift');
  detector.hold(s.t); // een race is geen wachten: de wachttijd loopt niet
  return true;
}

// #312: a board stage with a vehicle, handled by the pure rules of scripts/bot/board.mjs: which vehicle
// (the mission's own, not a bike or a car with a driver), where to stand (at the door on the bot's side)
// and how long one attempt may take (a timeout is a finding, not four blind presses of E). This half
// walks, presses E and logs. Returns true: the caller skips the rest of the tick.
async function boardStage(s, stepKey) {
  // just boarded, or already in the mission's own vehicle while the stage still says 'board': hold still for a
  // moment (the stage flips on its own), or the bot presses E again because another car stands nearby
  if (s.player.vehicle) {
    if (s.player.vehicle.mission) {
      if (mem.holdAt == null) mem.holdAt = s.t;
      if (s.t - mem.holdAt < 3) { B.stick(0, 0); return true; }
      mem.holdAt = null;
      return false;   // the stage stays 'board': let decide have it (getting out again)
    }
  } else mem.holdAt = null;
  mem.board = mem.board || {};
  // in a vehicle that is not the mission's own (a bike, last mission's car): out first, then the right one
  const inWrong = !!s.player.vehicle && !s.player.vehicle.mission;
  // #312: een board-stage met een specifiek voertuig (quad, trekker-limo, Fjord Frituur): kies op
  // soort/model/naam als de run dat vraagt, anders blijft de dichtstbijzijnde van pickVehicle gelden.
  const stagePick = !inWrong && Bd.pickStageVehicle && CFG.stageVehicle ? Bd.pickStageVehicle(s, CFG.stageVehicle, mem.board) : null;
  const pick = inWrong ? null : (stagePick && stagePick.vehicle ? stagePick : Bd.pickVehicle(s, mem.board));
  const v = pick && pick.vehicle;
  if (!v && !inWrong) {
    // nothing within reach: walk to the marker (the stage's vehicle stands there)
    if (s.target) steerTowards(s, 'walk', s.target, false, 24, 2.5);
    return true;
  }
  if (v && mem.pickLog !== stepKey) {
    mem.pickLog = stepKey;
    B.log('board-keuze', { voertuig: { kind: v.kind, x: Math.round(v.x), y: Math.round(v.y), afstand: Math.round(v.distance), missie: !!v.mission, vrij: !!v.free }, waarom: pick.why, doel: s.target && [Math.round(s.target.x), Math.round(s.target.y)] });
  }
  // the snapshot only carries a kind and a position: the body (half length, half width, angle) comes from the
  // game's own vehicle, or the door and the reach of vehicle.js would be measured on a make-believe box
  const vObj = v ? world.vehicles.find((q) => Math.hypot(q.x - v.x, q.y - v.y) < 0.6) : null;
  const body = vObj ? { ...v, angle: vObj.angle, halfLen: vObj.halfLen, halfWid: vObj.halfWid } : v;
  const step = Bd.boardStep({ player: { x: s.player.x, y: s.player.y, speed: s.player.vehicle ? s.player.vehicle.speed : 0, vehicle: s.player.vehicle ? { kind: s.player.vehicle.kind, mission: !!s.player.vehicle.mission } : null }, vehicle: body, target: s.target, wrongVehicle: inWrong }, mem.board, s.t);
  if (step.type === 'giveup') {
    // no progress: the reason and the spot go into the report as a 'timeout', then the rescue ladder takes over
    B.log('timeout', { step: stepKey, what: 'board: ' + step.why, forS: Math.round(step.forS || 0), x: s.player.x, y: s.player.y, goalDist: s.target ? s.target.distance : null, doel: s.target && { x: Math.round(s.target.x), y: Math.round(s.target.y) }, voertuig: v ? { kind: v.kind, x: Math.round(v.x), y: Math.round(v.y), afstand: Math.round(v.distance), missie: !!v.mission, vrij: !!v.free } : { nu: s.player.vehicle && s.player.vehicle.kind }, drukken: step.presses || 0, deur: step.to ? [Math.round(step.to.x), Math.round(step.to.y)] : null });
    mem.board = null;
    await rescue(s, stepKey, { idleFor: step.forS || 30, quiet: true });
    return true;
  }
  if (step.type === 'wait') { B.stick(0, 0); return true; }
  if (step.type === 'exit') {
    B.stick(0, 0);
    if (mem.exitLog !== stepKey) { mem.exitLog = stepKey; B.log('board-uit', { stap: stepKey, voertuig: s.player.vehicle && s.player.vehicle.kind }); }
    await keyTap('e', 240); await sleep(600);
    return true;
  }
  const big = vObj && Math.max(vObj.halfLen || 0, vObj.halfWid || 0) > 3;
  // bij de deur aan de kant van de bot; een boot stap je van de kade in, daar is het midden het doel (de kade)
  const aimAt = v ? (v.kind === 'boot' ? v : step.to || v) : null;
  if (!aimAt) { B.stick(0, 0); return true; }
  // the same sidesteps as on any walk: a board stage's vehicle often stands among cars, a bus or a shed
  if (Math.hypot(aimAt.x - s.player.x, aimAt.y - s.player.y) > 3.5) {
    if (await footUnstick(s, aimAt)) return true;
    if (mem.detour && s.t < mem.detour.until && Math.hypot(mem.detour.x - s.player.x, mem.detour.y - s.player.y) > 3) { steerTowards(s, 'walk', mem.detour, false, 24, 2.5); return true; }
  }
  const d = steerTowards(s, 'walk', aimAt, false, 24, big || (mem.nearMiss || 0) >= 2 ? 0.4 : 2.2);
  // the game's own test: this is what lights the prompt and lets E in (and never another vehicle)
  const near = vObj ? V.findEnterableVehicle(player.x, player.y, world.vehicles) === vObj : d < 3.5;
  if (near || (!vObj && d < 3.5)) {
    B.stick(0, 0);
    Bd.pressed(mem.board, s.t);
    await keyTap('e', 240); await sleep(700);
    const fe = V.findEnterableVehicle(player.x, player.y, world.vehicles);
    B.log('instappen', { kind: v.kind, toegestaan: near, binnen: !!player.inVehicle, doel: vObj && { x: Math.round(vObj.x * 10) / 10, y: Math.round(vObj.y * 10) / 10, hl: vObj.halfLen, hw: vObj.halfWid, naam: vObj.name || vObj.label || '', hero: !!vObj.isHeroCar, wrak: !!vObj.wrecked, slot: !!(vObj.locked || vObj.disabled) }, kan: fe && { x: Math.round(fe.x * 10) / 10, y: Math.round(fe.y * 10) / 10, naam: fe.name || fe.label || '' }, ik: [Math.round(player.x * 10) / 10, Math.round(player.y * 10) / 10] });
    if (player.inVehicle) {
      B.log('board', { event: 'ingestapt', stap: stepKey, voertuig: { kind: v.kind, x: Math.round(v.x), y: Math.round(v.y), missie: !!v.mission }, seconden: Math.round(((s.t - (mem.board.attemptAt ?? s.t)) + Number.EPSILON) * 10) / 10, drukken: mem.board.presses || 0 });
      // the drive to the next stage's goal gets a budget of its own (board.mjs driveStep), per stage
      mem.drive = { id: s.story.id, key: stepKey, drove: s.t, best: null, bestAt: s.t };
      mem.board = null;
    } else Bd.missed(mem.board, v, s.t);
    follower = null;
  } else if (d < 3.5) mem.nearMiss = (mem.nearMiss || 0) + 1;
  return true;
}

// balance and pace meter (#147, scripts/bot/balans.mjs): per step the wall time, the metres walked or driven, the time in cutscenes,
// talks and dialogs, the goal changes and the longest quiet stretch (no movement, no scene, no new goal)
let meter = null;
const newMeter = (s) => ({ t0: s.t, wall0: s.wall, pos: { x: s.player.x, y: s.player.y }, dist: 0, cine: 0, cineN: 0, cineAt: null, talk: 0, goals: 0, goal: '', lastAct: s.t, maxQuiet: 0, prev: s.t, active: 0, limit: 0, minLeft: null });
function meterTick(s) {
  if (!meter) meter = newMeter(s);
  const m = meter, dt = Math.max(0, Math.min(2, s.t - m.prev));
  m.prev = s.t;
  const d = Math.hypot(s.player.x - m.pos.x, s.player.y - m.pos.y);
  if (d < 60) m.dist += d;   // a teleport or a respawn is no distance walked
  m.pos = { x: s.player.x, y: s.player.y };
  const busy = !!(s.blocking.cinematic || s.blocking.talk || s.blocking.dialog || s.blocking.banner || s.blocking.ride || s.blocking.shop);
  if (s.blocking.cinematic) { m.cine += dt; if (m.cineAt == null) { m.cineAt = s.t; m.cineN++; } } else if (m.cineAt != null) { B.log('cine', { id: s.story.id, dur: Math.round((s.t - m.cineAt) * 10) / 10 }); m.cineAt = null; }
  if (s.blocking.talk) m.talk += dt;
  // the mission's own clock: how long it ran active, the longest time limit seen and the least time that was left
  if (s.mission.active) { m.active += dt; if (Number.isFinite(s.mission.timeLeft)) { m.limit = Math.max(m.limit, s.mission.timeLeft); m.minLeft = m.minLeft == null ? s.mission.timeLeft : Math.min(m.minLeft, s.mission.timeLeft); } }
  const goal = [s.mission.stage || '', s.mission.label || '', s.target ? s.target.name || '' : ''].join('|');
  // every goal (also the first of a step) with the distance to it: the length of the route a player has to cover, whoever plays
  if (goal !== m.goal) { if (m.goal) m.goals++; B.log('doel', { stage: s.mission.stage || '', label: s.mission.label || '', doel: s.target ? s.target.name || '' : '', afstand: s.target ? s.target.distance : null, veh: s.player.vehicle ? s.player.vehicle.kind : 'te voet', eerste: !m.goal }); m.goal = goal; m.lastAct = s.t; }
  if (busy || d > 0.05 || (s.player.vehicle && s.player.vehicle.speed > 1)) m.lastAct = s.t;
  m.maxQuiet = Math.max(m.maxQuiet, s.t - m.lastAct);
}
function meterEnd(s, id, outcome) {
  const m = meter;
  if (!m) { B.log('step', { event: 'end', id, outcome }); return; }
  B.log('step', { event: 'end', id, outcome, wall: Math.round((s.wall - m.wall0) / 100) / 10, dist: Math.round(m.dist), cine: Math.round(m.cine * 10) / 10, cineN: m.cineN, talk: Math.round(m.talk * 10) / 10, goals: m.goals, maxQuiet: Math.round(m.maxQuiet * 10) / 10, actief: Math.round(m.active * 10) / 10, limiet: Math.round(m.limit), restMin: m.minLeft == null ? null : Math.round(m.minLeft) });
  meter = null;
}

let lastWanted = 0;
function track(s) {
  // a rise of the wanted level: where, how fast and what stood near (why the police come)
  if ((s.wanted || 0) > lastWanted) B.log('gezocht', { van: lastWanted, naar: s.wanted, x: Math.round(s.player.x), y: Math.round(s.player.y), v: s.player.vehicle ? Math.round(s.player.vehicle.speed * 10) / 10 : 0, kind: s.player.vehicle ? s.player.vehicle.kind : 'voet', peds: s.nearby.peds, politie: s.nearby.police, wet: TL.getLawState().kind, waarom: world.stats && world.stats.lastWantedWhy, msgs: s.hud.messages.slice(0, 3) });
  if ((s.wanted || 0) > lastWanted && world.stats) world.stats.lastWantedWhy = null;   // the next star names its own cause or none (wantedwhy.js)
  lastWanted = s.wanted || 0;
  const id = s.story.end ? 'einde' : s.story.id;
  if (id === lastStep) meterTick(s);   // a new step starts its own meter below: its first goal belongs after its 'begin'
  if (id !== lastStep) {
    if (lastStep) meterEnd(s, lastStep, 'klaar');
    meter = newMeter(s);
    B.log('step', { event: 'begin', id, label: s.story.title || '', part: s.story.part });
    meterTick(s);
    lastStep = id; lastPhase = '';
    mem.stepSince = s.t;
    mem.boardTries = 0; mem.pressTries = 0; mem.planTries = 0;
    shot(`${id}-begin`);
  }
  const ph = s.mission.active ? 'active' : 'idle';
  if (ph !== lastPhase && lastPhase) {
    if (ph === 'active') { B.log('mission', { event: 'start', id, label: s.mission.label, msgs: s.hud.messages.slice(0, 3), phase: s.mission.phase }); shot(`${id}-start`); }
    else {
      fails[id] = (fails[id] || 0) + 1; B.log('mission', { event: 'fail', id, label: s.mission.label, msgs: s.hud.messages.slice(0, 3), phase: s.mission.phase }); shot(`${id}-fail-${fails[id]}`);
      // where the last 15 s went (x, y, speed, angle per 1.5 s): why a mission failed
      B.log('val-spoor', { stap: id, spoor: (mem.trail || []).slice(-10) });
    }
  } else if (ph === 'active' && !lastPhase) B.log('mission', { event: 'start', id, label: s.mission.label, msgs: s.hud.messages.slice(0, 3), phase: s.mission.phase });
  lastPhase = ph;
  // a scene change: the first moment of each cutscene (a few per step)
  const cine = !!s.blocking.cinematic;
  if (cine && !lastCine && (scenes[id] = (scenes[id] || 0) + 1) <= 3) setTimeout(() => shot(`${id}-scene${scenes[id]}`), 1200);
  lastCine = cine;
}

let heldSince = null;
let result = 'TIMEOUT', reason = 'speltijd of echte tijd op';
let ticks = 0;
const problems = B.validate();
if (problems.length) B.log('schema', { problems });
B.log('start', { part: PART, maxGameS: MAX_GAME });
// --from=<stap>: de run begint bij die stap en speelt vanaf daar door (continu, dus met reisbeats en overgangen)
if (CFG.from) {
  const okFrom = window.__story.jump(CFG.from);
  B.log('setup', { what: 'from', id: CFG.from, ok: !!okFrom });
  await sleep(1500);
  if (CFG.skipFrom) {
    // the intro scene first, then skip the step itself: the next one (a travel step) starts where the player stands
    for (let i = 0; i < 12 && B.status().blocking.cinematic; i++) { await holdSkip(); await sleep(400); }
    const okSkip = B.cheat.skip();
    B.log('setup', { what: 'skip', id: CFG.from, ok: !!okSkip });
    await sleep(2500);
  }
}

// a slip in one tick (a mission without stages, a world that is reloading) is logged and the bot plays on: a night-long run must not die on it
async function loop(stopFn) {
  for (let k = 0; k < 200; k++) {
    try { return await loop1(stopFn); } catch (e) { B.log('lusfout', { msg: String((e && e.stack) || e).slice(0, 400) }); await sleep(400); }
  }
}
async function loop1(stopFn) {
while (true) {
  await sleep(100);
  const s = B.status();
  if (performance.now() - wall0 > MAX_WALL || s.t > MAX_GAME) break;
  if (CFG.until && s.story.id === CFG.until) { result = 'KLAAR'; reason = `tot stap ${CFG.until}`; break; } // bijv. de coöp-testbank: M01 t/m M08, stop zodra T1 begint
  if (s.story.end || (PART !== 'all' && s.story.part && s.story.part !== PART)) { result = 'KLAAR'; reason = s.story.end ? `einde van ${s.story.part}` : `stap ${s.story.id} hoort bij ${s.story.part}`; break; }
  if (stopFn && stopFn(s)) { result = 'KLAAR'; reason = 'stap uitgespeeld'; break; }
  // --skip-stages=N: the first N stages of the step are completed with the objective cheat once the mission runs (logged as setup, not as a bot
  // finding), to test a later stage on its own (#354: the chase of M26); the bot first plays the mission start and the intro
  if (mem.skipLeft > 0 && s.mission.active && s.mission.stage && !s.blocking.cinematic && !s.blocking.banner && !s.blocking.talk) {
    await sleep(1500);
    mem.skipLeft--;
    B.log('setup', { what: 'stage-skip', over: mem.skipLeft, stage: s.mission.stage });
    B.cheat.objective();
    await sleep(2500);
    continue;
  }
  // --annuleer=<s>: once, s seconds into the first mission that runs, the bot stops it through the pause menu the way a player does (Esc, the
  // Missie stoppen button, Ja stoppen: #390); what the game says afterwards is logged ('annuleer'), then the bot plays the mission again as after a failure
  if (CFG.annuleer > 0 && !mem.annuleerd) {
    if (!s.mission.active) mem.actiefSinds = null;
    else if (mem.actiefSinds == null) mem.actiefSinds = s.t;
    else if (s.t - mem.actiefSinds >= CFG.annuleer && !s.blocking.cinematic && !s.blocking.banner && !s.blocking.talk) {
      mem.annuleerd = true;
      const PM = await imp('pausemenu'), MS = await imp('missions');
      const world = window.__debug.world, voor = { id: s.story.id, stage: s.mission.stage, fails: window.__story.view().fails || 0, money: Math.round(world.money) };
      PM.openPauseMenu('overzicht'); await sleep(900);
      const knop = document.querySelector('[data-action="mission-stop"]');
      knop && knop.click(); await sleep(400);
      const vraag = document.querySelector('[data-stop-confirm]');
      const vraagZichtbaar = !!vraag && !vraag.hidden;
      const nogActief = MS.isMissionActive();
      const ja = document.querySelector('[data-action="mission-stop-go"]');
      ja && ja.click(); await sleep(1500);
      const na = { actief: MS.isMissionActive(), fase: world.mission && world.mission.phase, fails: window.__story.view().fails || 0, money: Math.round(world.money), menuDicht: !PM.isPauseMenuOpen() };
      B.log('annuleer', { voor, knop: !!knop, vraagZichtbaar, nogActiefNaVraag: nogActief, na, ok: !!knop && vraagZichtbaar && nogActief && !na.actief && na.fails === voor.fails && na.money === voor.money });
      shot(`${voor.id}-gestopt`);
      follower = null; detector.reset(B.time());
      continue;
    }
  }
  if (s.t - (mem.trailT ?? -9) >= 1.5) { mem.trailT = s.t; (mem.trail = mem.trail || []).push([Math.round(s.t), Math.round(s.player.x), Math.round(s.player.y), s.player.vehicle ? Math.round(s.player.vehicle.speed * 10) / 10 : 0, s.player.vehicle ? s.player.vehicle.angle : null, s.player.vehicle ? s.player.vehicle.kind : 'voet', s.player.vehicle ? s.player.vehicle.health : null]); if (mem.trail.length > 24) mem.trail.shift(); }
  // a new game starts on a random landmark (the menu spot: seeded, but every run draws another), 0.5 to 2.5 km from the start of M01: a commute of 2 to 15
  // minutes that says nothing about act 1 and decided whether the 30 minutes of the test run were enough. Once, at the start of M01 and before the mission
  // runs, the bot is taken to the goal (logged as setup); the goal is where M01 starts, whatever the start spot was. The condition is no longer the
  // distance alone nor a game-time window: a slow opening (M00) used to push the step past it, and then the commute was played after all (#387).
  if (!mem.startTp && s.story.id === 'M01' && !s.mission.active && s.target && !CFG.zonderStartplek && !s.blocking.cinematic && !s.blocking.banner && !s.blocking.talk) {
    const van = [Math.round(s.player.x), Math.round(s.player.y)], afstand = Math.round(s.target.distance);
    if (afstand > 60) {
      mem.startTries = (mem.startTries || 0) + 1;
      const okTp = mem.startTries <= 3 && B.cheat.teleport();
      B.log('setup', { what: 'startplek', van, afstand, doel: { x: Math.round(s.target.x), y: Math.round(s.target.y) }, poging: mem.startTries, ok: !!okTp });
      if (okTp || mem.startTries > 3) mem.startTp = true;
      follower = null;
      await sleep(1500);
      continue;
    }
    mem.startTp = true;
    B.log('setup', { what: 'startplek', van, afstand, dichtbij: true });
  }
  track(s);
  const stepKey = (s.story.id || '?') + (s.mission.active ? ':' + (s.mission.stage || 'm') : '');
  // each stage of a mission gets its own few tries at boarding and at a prompt
  if (stepKey !== mem.stageKey) { mem.stageKey = stepKey; mem.pressTries = 0; mem.boardTries = 0; mem.planTries = 0; mem.vehTries = 0; mem.nearMiss = 0; mem.board = null; mem.pickLog = null; mem.exitLog = null; mem.holdAt = null; pigeonWatch.reset(); pigeonTargetWatch.reset(); heliWatch.reset(); sailWatch.reset(); mem.zeil = null; mem.rowT = null; mem.stunt = null; mem.driftLog = null; mem.landPhase = null; }
  // #312: after a board stage the drive has a budget of its own: seven minutes without getting closer to this
  // stage's goal is a finding, even when the car keeps crawling along (the same per stage, so a chase does not
  // inherit the clock of the stage before it)
  if (mem.drive) {
    if (!s.player.vehicle || !Bd || mem.drive.id !== s.story.id) mem.drive = null;
    else if (mem.drive.key !== stepKey) { mem.drive.key = stepKey; mem.drive.drove = s.t; mem.drive.best = null; mem.drive.bestAt = s.t; }
    else if (!s.blocking.cinematic && !s.blocking.loading) {
      const ds = Bd.driveStep({ player: { x: s.player.x, y: s.player.y }, target: s.target }, mem.drive, s.t);
      if (ds.type === 'giveup') {
        B.log('timeout', { step: stepKey, what: 'board: ' + ds.why, forS: Math.round(ds.forS || 0), x: s.player.x, y: s.player.y, goalDist: s.target ? s.target.distance : null, doel: s.target && { x: Math.round(s.target.x), y: Math.round(s.target.y) }, voertuig: s.player.vehicle ? { kind: s.player.vehicle.kind, v: Math.round((s.player.vehicle.speed || 0) * 10) / 10 } : null });
        mem.drive = null;
        await rescue(s, stepKey, { idleFor: ds.forS || 30, quiet: true });
        continue;
      }
    }
  }
  if (ticks++ % 100 === 0) B.log('status', { x: s.player.x, y: s.player.y, step: stepKey, dist: s.target ? s.target.distance : null, veh: s.player.vehicle ? s.player.vehicle.kind : 'te voet', wanted: s.wanted, money: s.player.money, msgs: s.hud.messages.slice(0, 2), sub: s.hud.subtitle && s.hud.subtitle.text, stunt: s.mission.stunt || undefined });
  // a mission that asks for it ('Uitstappen, jong. Fatbikes ontwijk je te voet.'): out of the vehicle
  if (s.hud.messages.some((m) => /uitstappen|te voet/i.test(m))) mem.onFootUntil = s.t + 60;
  s.mission.onFoot = s.t < (mem.onFootUntil || 0);
  // the baking stage (M25, M26): the bot knows Oma's order and presses the ingredients, as a player who learnt the recipe would
  if (s.mission.active && s.mission.stage === 'bake' && document.getElementById('bakeround') && !s.blocking.cinematic && !s.blocking.dialog) {
    const bst = MS.activeStage();
    if (bst && bst.kind === 'bake') {
      const order = bst.recipe === 'practice' ? BK.RECIPE_PRACTICE : BK.RECIPE_CONTEST;
      B.stick(0, 0);
      await sleep(900);
      B.log('bak', { recipe: bst.recipe, rounds: bst.rounds || 1 });
      for (let r = 0; r < (bst.rounds || 1); r++) for (const id of order) { await B.press(BAKE_KEYS[id], 110); await sleep(350); }
      await sleep(1200);
      detector.hold(s.t); heldSince = null;
      continue;
    }
  }
  // the heist panels (M06): the needle of the fuse box, the pins of the back door and the dial of the case, read from the panel like a player's eyes
  const hx = s.mission.active && !s.blocking.cinematic && document.querySelector('.hx-panel.on');
  if (hx) {
    B.stick(0, 0);
    const pct = (el, k) => parseFloat(el && el.style[k]) || 0;
    const z = hx.querySelector('[data-z]'), nd = hx.querySelector('[data-n]');
    let hit = false;
    if (z && nd) {
      const zl = pct(z, 'left'), zw = pct(z, 'width'), at = pct(nd, 'left');
      hit = Math.abs(at - (zl + zw / 2)) <= Math.max(1.5, zw / 2 - 4);
      if (hit) B.log('zekering', { at: Math.round(at), zone: [Math.round(zl), Math.round(zl + zw)] });
    } else if (hx.querySelector('.hx-chamber')) {
      const ch = hx.querySelector('.hx-chamber.cur'), pin = ch && ch.querySelector('.hx-pin');
      const zone = parseFloat(ch && ch.style.getPropertyValue('--zone')) / 100 || 0.18;
      hit = !!pin && (parseFloat(pin.style.top) - 2) / 44 <= Math.max(0.02, zone - 0.05);
      if (hit) B.log('slotje', { zone });
    } else if (hx.querySelector('.hx-dial')) {
      const dial = hx.querySelector('.hx-dial');
      const m = /rotate\((-?[\d.]+)/.exec((hx.querySelector('[data-rot]').getAttribute('transform')) || '');
      const v = m ? ((-parseFloat(m[1]) / 9) % 40 + 40) % 40 : 0;
      const cur = [...hx.querySelectorAll('.hx-digit')].findIndex((d) => d.classList.contains('cur'));
      const want = [19, 5, 3][Math.max(0, cur)] ?? 0;
      if (dial.classList.contains('hot')) hit = true;
      else {
        const diff = ((want - Math.round(v)) % 40 + 40) % 40;
        await B.press(diff <= 20 ? 'd' : 'a', 70);
        await sleep(120);
      }
    }
    if (hit) { await keyTap(' ', 90); await sleep(450); }
    else await sleep(25);
    detector.hold(s.t); heldSince = null;
    continue;
  }
  // a timing stage (M18, M20, M21, M22)
  if (s.mission.active && s.mission.stage === 'timing' && !s.blocking.cinematic) {
    B.stick(0, 0);
    // like a player: wait until the needle sits in the green zone of the meter (read from the panel), then press
    const pct = (el, k) => parseFloat(el && el.style[k]) || 0;
    let pressed = false;
    for (let i = 0; i < 160 && !pressed; i++) {
      await sleep(30);
      const m = document.querySelector('.cw-panel .cw-meter:not([hidden])');
      if (!m) continue;
      const left = pct(m.querySelector('b'), 'left'), width = pct(m.querySelector('b'), 'width'), at = pct(m.querySelector('i'), 'left');
      if (width > 0 && at >= left + 3 && at <= left + width - 3) { pressed = true; B.log('timing', { at, zone: [left, left + width] }); }
    }
    await B.press(' ');
    detector.hold(s.t); heldSince = null;
    continue;
  }
  // a requirement the next step asks for (a bike for the KEI race, a gun, black clothes, a boat, the dark of M06): the story guide says where to go
  // ("Eerst: ...") and the bot goes there first, like a player who reads the line
  const guide = world.storyGuide;
  if (mem.guideSeen !== s.story.id + '|' + !!(guide && guide.buy)) { mem.guideSeen = s.story.id + '|' + !!(guide && guide.buy); B.log('gids', { stap: s.story.id, gids: guide && { x: Math.round(guide.x), y: Math.round(guide.y), naam: guide.name, koop: guide.buy, winkel: guide.shopId }, bron: s.target && s.target.source, actief: s.mission.active }); }
  if (!s.mission.active && !s.blocking.shop && guide && (guide.buy || /^Eerst/i.test(guide.name || '')) && Number.isFinite(guide.x) && s.target) {
    const gk = (guide.step || '') + ':' + Math.round(guide.x) + ',' + Math.round(guide.y);
    if (mem.gateKey !== gk) { mem.gateKey = gk; mem.pressTries = 0; mem.boardTries = 0; B.log('eis', { stap: guide.step, winkel: guide.name || '', x: Math.round(guide.x), y: Math.round(guide.y) }); }
    s.target = { x: guide.x, y: guide.y, z: null, name: guide.name || '', source: 'winkel', distance: Math.round(Math.hypot(guide.x - s.player.x, guide.y - s.player.y) * 10) / 10 };
  }
  // three failed tries at the same mission: the bot cannot do this one (the eggs, a chase): a cheat to move on, logged as such, instead of hours of retries
  // M01: the evening's props are not placed on the square (a game bug, #312): the points come from drifting and the three attempts of 240 s took a quarter of
  // the hour the test run has for the whole of act 1; after one failed attempt it is a cheat, logged as such
  const failsMax = { M01: 1 }[s.story.id] || 3;
  if (s.mission.active && (fails[s.story.id] || 0) >= failsMax && !(mem.failCheat || (mem.failCheat = {}))[s.story.id]) {
    mem.failCheat[s.story.id] = true;
    const okw = B.cheat.win();
    B.log('cheat', { rung: 'win', ok: !!okw, step: stepKey, why: failsMax === 3 ? 'driemaal mislukt' : `${failsMax}x mislukt (bekende beperking van de bot of het spel)`, mission: { phase: s.mission.phase }, blocking: [] });
    detector.acknowledge(s.t);
    continue;
  }
  // #312: a board stage with a vehicle on foot (or in a bike: out first) is the bot's own little task
  // (scripts/bot/board.mjs): choose the vehicle, walk to the door, press E, time out per attempt. Only when
  // nothing else owns the screen.
  if (Bd && s.mission.active && s.mission.stage === 'board' && !s.blocking.cinematic && !s.blocking.banner && !s.blocking.talk && !s.blocking.pauseMenu && !s.blocking.paused && !s.blocking.respawn && !s.blocking.loading && !s.blocking.shop && !s.blocking.ride && !(s.blocking.dialog && s.blocking.dialog.options && s.blocking.dialog.options.length)) {
    if (await boardStage(s, stepKey)) continue;
  }
  // #312: de fietsrace van M05: de KEI-route volgen in plaats van van checkpoint naar checkpoint
  if (Bk && s.mission.active && s.mission.race && s.mission.race.bikes && !s.blocking.cinematic && !s.blocking.banner && !s.blocking.talk && !s.blocking.pauseMenu && !s.blocking.paused && !s.blocking.respawn && !s.blocking.loading && !s.blocking.shop && !s.blocking.ride && !(s.blocking.dialog && s.blocking.dialog.options && s.blocking.dialog.options.length)) {
    if (await bikeRaceStage(s, stepKey)) continue;
  }
  // M01 begint met een drive-start en heeft geen 'board'-stap: de bot blijft bij de bakkie staan.
  // Alleen voor deze missie: bij de startmarker instappen zodra de wagen binnen bereik is.
  if (s.story.id === 'M01' && s.mission.active && !s.player.vehicle && s.target && s.target.distance < 7 &&
      !s.blocking.cinematic && !s.blocking.banner && !s.blocking.talk && !s.blocking.pauseMenu && !s.blocking.paused &&
      !s.blocking.respawn && !s.blocking.loading && !s.blocking.shop && !s.blocking.ride && (!mem.m01Start || s.t - mem.m01Start > 4)) {
    const car = V.findEnterableVehicle(player.x, player.y, world.vehicles);
    if (car) {
      mem.m01Start = s.t;
      B.log('m01-start', { afstand: Math.round(s.target.distance), auto: { x: Math.round(car.x * 10) / 10, y: Math.round(car.y * 10) / 10, naam: car.name || car.label || '', hero: !!car.isHeroCar } });
      B.stick(0, 0);
      await keyTap('e', 240);
      await sleep(700);
      follower = null;
      continue;
    }
  }
  const act = L.decide(s, mem);
  if (s.mission.active && s.mission.stage === 'choice' && act.type !== 'choose' && s.t - (mem.choiceDbgT || -99) > 10) {
    mem.choiceDbgT = s.t;
    const pn = document.querySelector('.cw-panel');
    B.log('keuze-onzichtbaar', { act: act.type, dialog: !!s.blocking.dialog, paneel: !!pn, verborgen: pn && pn.hidden, ouder: pn && pn.parentElement && (pn.parentElement.id || pn.parentElement.tagName), opties: document.querySelectorAll('.cw-opt').length });
  }
  if (act.type !== 'wait' && act.type !== 'skip' && act.type !== 'choose' && act.type !== 'closemenu') heldSince = null;   // playing is not waiting: the wait clock starts over
  if (act.type === 'shop') {
    // the first two goes: Enter selects the highlighted (story) item, Enter buys; then Escape
    detector.hold(s.t);
    B.stick(0, 0);
    const m0 = player.money ?? world.money;
    if (act.n <= 2) { await B.press('enter', 150); await sleep(600); if (act.n === 2) B.log('winkel', { gekocht: m0 - world.money, geld: Math.round(world.money) }); }
    else await B.press('escape', 150);
    await sleep(300);
    continue;
  }
  if (act.type === 'pigeon') {
    // a pigeon: fly to the next target of the stage; releaseFly is shared (A, D, Space, Shift)
    detector.hold(s.t);
    const f = Pg.getPigeonFlight();
    // the pigeon holds the clock (detector.hold), so the wait budget never runs: a bird that cannot reach a photo target used to fly on until
    // the run's end without a word in the report (#387, M04). The stage and each target get a budget; a target that changes (another photo)
    // starts over. What it did is logged as a 'timeout' with the spot, then the usual rescue ladder takes over.
    const tk = s.target ? Math.round(s.target.x / 8) + ',' + Math.round(s.target.y / 8) : '-';
    const wStage = pigeonWatch.update(s.story.id || '?', s.mission.stage || 'duif', s.t);
    const wTgt = pigeonTargetWatch.update(s.story.id || '?', tk, s.t);
    if (wStage.tooLong || wTgt.tooLong) {
      const what = wStage.tooLong ? `duif: ${s.mission.label || 'het doel'} niet gehaald` : 'duif: hetzelfde fotodoel niet gehaald';
      const forS = Math.round(wStage.tooLong ? wStage.forS : wTgt.forS);
      B.log('timeout', { step: stepKey, what, forS, x: s.player.x, y: s.player.y, goalDist: s.target ? s.target.distance : null, doel: s.target && { x: s.target.x, y: s.target.y }, duif: f ? { x: Math.round(f.x), y: Math.round(f.y), z: Math.round(f.z), mode: f.mode, intro: !!f.intro } : null, foto: s.hud.messages.filter((m) => /op de foto/i.test(m)).slice(-1)[0] || null });
      pigeonWatch.reset(); pigeonTargetWatch.reset();
      releaseFly();
      await rescue(s, stepKey, { idleFor: forS, quiet: true });
      continue;
    }
    if (!f || f.intro) { releaseFly(); await sleep(200); continue; }
    if (f.mode !== 'fly') { releaseFly(); await B.press(' ', 120); await sleep(500); continue; }   // on the ground: take off
    const want = L.pigeonKeys(f, s.target);
    applyFlyKeys(want);
    if (ticks % 20 === 0) B.log('duif', { x: Math.round(f.x), y: Math.round(f.y), z: Math.round(f.z), doel: [s.target.x, s.target.y], keys: [...want].join('') });
    continue;
  }
  if (act.type === 'fly') { detector.hold(s.t); await flyStep(s); continue; }
  if (act.type === 'wait' || act.type === 'skip' || act.type === 'choose' || act.type === 'closemenu') {
    detector.hold(s.t);
    // waiting is only free for a while: something that never lets go (a stuck talk, banner or loading flag) is a finding and gets the ladder
    if (heldSince == null) heldSince = s.t;
    if (s.t - heldSince > (CFG.waitS || 45)) {
      heldSince = s.t;
      const flags = Object.keys(s.blocking).filter((k) => s.blocking[k] && k !== 'dialog');
      B.log('wacht-te-lang', { step: stepKey, act: act.type, why: act.why || '', blocking: flags });
      await rescue(s, stepKey, { idleFor: CFG.waitS || 45 });
      continue;
    }
  } else heldSince = null;
  if (act.type === 'closemenu') { const sluit = (Mn && Mn.menuStap({ scherm: 'pauze', items: [] }).toets[0]) || 'escape'; await B.press(sluit); continue; }
  if (act.type === 'choose') { B.log('keuze', { dialog: s.blocking.dialog.text, key: act.key }); shot(`${stepKey}-keuze`); await B.choose(act.key); continue; }
  if (act.type === 'skip') {
    // --watch=<s>: a cutscene is watched instead of skipped, with a beam every 2.5 s (at most 16 per scene), to look at staging in the real game (#352)
    if (CFG.watch && s.blocking.cinematic && !s.blocking.banner) {
      if (mem.watchT0 == null) { mem.watchT0 = performance.now(); mem.watchLast = -1e9; mem.watchN = 0; mem.sceneNo = (mem.sceneNo || 0) + 1; }
      if (performance.now() - mem.watchT0 < CFG.watch * 1000) {
        if (performance.now() - mem.watchLast > 2500 && mem.watchN < 16) { mem.watchLast = performance.now(); mem.watchN++; shot(`${(s.story.id || 'x')}-szene${mem.sceneNo}-${String(mem.watchN).padStart(2, '0')}`); }
        await sleep(300);
        continue;
      }
    } else mem.watchT0 = null;
    await holdSkip();
    continue;
  }
  if (act.type === 'wait') { B.stick(0, 0); continue; }
  const gd = s.target ? s.target.distance : null;
  // a stunt (M01) comes no closer to the square while it scores: the score counts as progress, or the ladder lifts the bot out mid-stunt
  const st = detector.update(s.t, { x: s.player.x, y: s.player.y, goalDist: gd, key: stepKey, score: s.mission.stunt ? s.mission.stunt.score : null });
  if (st.stuck) { await rescue(s, stepKey, st); continue; }
  if (act.type === 'press') { B.stick(0, 0); if (act.interact) { mem.pressTries++; B.log('handeling', { key: act.key, prompt: s.hud.prompt }); } await keyTap(act.key); await sleep(act.interact ? 900 : 0); continue; }
  if (act.type === 'enter') {
    const v = act.vehicle;
    // the game lets you in when the body outline is within ENTER_REACH: a plane (5 m wide) is far from its centre by then
    const vObj = world.vehicles.find((q) => Math.hypot(q.x - v.x, q.y - v.y) < 0.6);
    const big = vObj && Math.max(vObj.halfLen || 0, vObj.halfWid || 0) > 3;
    // when the game keeps picking another vehicle (two cars side by side) walk right up to this one: its outline is then the nearest
    // walking to a vehicle that stands among others (M14: the tractor limo between cars and a bus): the same sidesteps as on any walk
    if (!s.player.vehicle && !s.blocking.cinematic && Math.hypot(v.x - s.player.x, v.y - s.player.y) > 3.5) {
      if (await footUnstick(s, v)) continue;
      if (mem.detour && s.t < mem.detour.until && Math.hypot(mem.detour.x - s.player.x, mem.detour.y - s.player.y) > 3) { steerTowards(s, 'walk', mem.detour, false, 24, 2.5); continue; }
    }
    const d = steerTowards(s, 'walk', v, false, 24, big || (mem.nearMiss || 0) >= 2 ? 0.4 : 2.2);
    // the game's own test: this is what lights the prompt and lets E in
    const near = vObj ? V.findEnterableVehicle(player.x, player.y, world.vehicles) === vObj : d < 3.5;
    // only the game's own test lets E in: from further off keep walking (stopping to press E there was a deadlock)
    if (near || (!vObj && d < 3.5)) { B.stick(0, 0); mem.boardTries++; await keyTap('e', 240); await sleep(700); const fe = V.findEnterableVehicle(player.x, player.y, world.vehicles); B.log('instappen', { kind: v.kind, toegestaan: near, binnen: !!player.inVehicle, doel: vObj && { x: Math.round(vObj.x * 10) / 10, y: Math.round(vObj.y * 10) / 10, hl: vObj.halfLen, hw: vObj.halfWid, naam: vObj.name || vObj.label || '', hero: !!vObj.isHeroCar, wrak: !!vObj.wrecked, slot: !!(vObj.locked || vObj.disabled) }, kan: fe && { x: Math.round(fe.x * 10) / 10, y: Math.round(fe.y * 10) / 10, naam: fe.name || fe.label || '' }, ik: [Math.round(player.x * 10) / 10, Math.round(player.y * 10) / 10] }); follower = null; }
    else if (d < 3.5) mem.nearMiss = (mem.nearMiss || 0) + 1;
    continue;
  }
  if (act.type === 'goto') {
    if (!s.target) continue;
    // the stunt evening (M01): knock the props over, the nearest one that is still standing; people are left alone by the circle of the square
    let aim = s.target, top = act.top || 24;
    // eggs break on a rough road above 8.5 m/s (M09) and a convoy falls apart when the lead car runs away (M23)
    const mdef = (M.getMissionDefs() || [])[s.mission.index];
    top = L.stageTop(mdef, top);
    // #186/M13: de museumkraak en het containerlabyrint hebben wachters met een lichtbundel (heist.js
    // `sees`); de bot leest de bundels via window.__heist en schuift het mikpunt naar een plek
    // buiten de bundels, in plaats van er dwars doorheen te lopen.
    if (!s.player.vehicle && window.__heist && s.mission.active) {
      try {
        const hs = window.__heist.state();
        if (hs && hs.watchers && hs.watchers.length) {
          const veilig = L.stealthAim(hs.watchers, { x: s.player.x, y: s.player.y }, aim);
          if (veilig && veilig.schuil) {
            aim = { ...aim, x: veilig.x, y: veilig.y };
            if (!mem.schuilLog || s.t - mem.schuilLog > 3) { mem.schuilLog = s.t; B.log('schuil', { x: Math.round(veilig.x), y: Math.round(veilig.y), doel: [Math.round(s.target.x), Math.round(s.target.y)], wachters: hs.watchers.length }); }
          }
        }
      } catch (e) { /* geen heist of geen status: gewoon lopen */ }
    }
    if (s.mission.stage === 'convoy') {
      // the leader waits for the slowest friend (the tractor, the scooter): beyond 170 m for 12 s the column falls apart
      const members = (world.vehicles || []).filter((v) => v.convoyMember && !v.wrecked);
      const gaps = members.map((v) => Math.hypot(v.x - s.player.x, v.y - s.player.y));
      // the friends cruise at 10 m/s (convoy.js) and the tractor tops out at 11: the leader keeps to 8 m/s, or the line stretches by 2 m/s
      const pace = L.convoyPace(gaps, 8);
      top = Math.min(top, pace);
      if (pace < 3) detector.hold(s.t);   // waiting for them is no standing still
      // a friend that does not come (stuck at a junction): after 20 s of waiting the leader drives back to the furthest one, like a player, until they are within 90 m
      const worstI = gaps.indexOf(Math.max(...gaps, 0));
      if (pace < 3 && mem.cvBack == null) { if (mem.cvWait == null) mem.cvWait = s.t; else if (s.t - mem.cvWait > 20) { mem.cvBack = s.t; B.log('colonne-terug', { gap: Math.round(gaps[worstI]), naam: members[worstI] && members[worstI].label }); } }
      if (pace >= 3) mem.cvWait = null;
      if (mem.cvBack != null && worstI >= 0 && (Math.max(...gaps) < 90 || s.t - mem.cvBack > 40)) { mem.cvBack = null; mem.cvWait = null; }
      if (mem.cvBack != null && worstI >= 0) { aim = { x: members[worstI].x, y: members[worstI].y, distance: gaps[worstI] }; top = 8; }
      if (ticks % 20 === 0) B.log('colonne', { gaps: gaps.map(Math.round), top: Math.round(top * 10) / 10 });
    }
    // a chase: the fleeing car cruises at 14 and runs at 28, the Fjord Frituur can do 50 (#354)
    // (far behind it, on a long run through a village like M14's 8 km, 36 m/s ended in a crash and a burning car: 26 until it is within 150 m)
    if (s.mission.stage === 'chase' && s.player.vehicle && !s.player.vehicle.boat) top = Math.max(top, s.target.distance < 150 ? 36 : 26);
    if (act.stunt && s.player.vehicle) {
      let best = null, bd = Infinity;
      mem.stuntSkip = mem.stuntSkip || {};
      for (const q of Br.propsInRadius(s.player.x, s.player.y, 90)) {
        if (!String(q.key).startsWith('stunt') || (mem.stuntSkip[q.key] || 0) > s.t) continue;
        const d = Math.hypot(q.x - s.player.x, q.y - s.player.y);
        // only a prop the car can reach in a straight line over dry land
        if (d < bd && L.segmentFree({ x: s.player.x, y: s.player.y }, q, carFree, 1.5)) { bd = d; best = q; }
      }
      mem.stuntHasProp = !!best;
      // no props: the drift spot on the open south side of the square (see below)
      if (!best && s.target.distance < 80) { aim = { x: 170, y: 78, distance: L.distance({ x: s.player.x, y: s.player.y }, { x: 185, y: 92 }) }; top = 13; }
      if (best) {
        // circling a prop that does not fall (the car orbits it, or a bollard stands in the way): after 6 s within 10 m it is left alone for 90 s and the next one is tried (M01, #312)
        if (bd < 10) {
          if (!mem.stuntNear || mem.stuntNear.key !== best.key) mem.stuntNear = { key: best.key, since: s.t };
          else if (s.t - mem.stuntNear.since > 6) { mem.stuntSkip[best.key] = s.t + 90; B.log('stunt-omweg', { key: best.key, x: Math.round(best.x), y: Math.round(best.y) }); mem.stuntNear = null; }
        } else mem.stuntNear = null;
        aim = { x: best.x, y: best.y, distance: bd }; top = 14;
        if (s.t - (mem.stuntLogT || -9) >= 3) { mem.stuntLogT = s.t; B.log('stunt-rekwisiet', { soort: best.kind, x: Math.round(best.x), y: Math.round(best.y), d: Math.round(bd), hoek: Math.round(Math.abs(L.normAngle(L.headingTo({ x: s.player.x, y: s.player.y }, best) - s.player.vehicle.angle)) * 100) / 100, v: Math.round((s.player.vehicle.speed || 0) * 10) / 10, score: s.mission.stunt ? s.mission.stunt.score : null }); }
        // a prop close by but behind or beside the car (the turning circle is wider than the distance): the car circles it for ever. A stretch straight on
        // gives a run-up from further away (2.5 s)
        const err0 = Math.abs(L.normAngle(L.headingTo({ x: s.player.x, y: s.player.y }, best) - s.player.vehicle.angle));
        if (bd < 14 && err0 > 1.2 && !mem.runUpUntil) mem.runUpUntil = s.t + 2.5;
        if (mem.runUpUntil && s.t < mem.runUpUntil) {
          const ah = s.player.vehicle.angle, ru = { x: s.player.x + Math.cos(ah) * 30, y: s.player.y + Math.sin(ah) * 30 };
          if (L.segmentFree({ x: s.player.x, y: s.player.y }, ru, carFree, 1.5)) { aim = { ...ru, distance: 30 }; top = 10; }
        } else if (mem.runUpUntil && s.t > mem.runUpUntil + 4) mem.runUpUntil = null;
      }
    }
    // the straight line to a prop or the square runs through water (the pond north of the Grote Markt lies right on the line from the start): a way round
    // it over dry land (A* on a grid of 1.6 m, pulled tight), followed point by point; without one the road plan takes over
    if (act.stunt && s.player.vehicle && s.target.distance < 250) {
      const me0 = { x: s.player.x, y: s.player.y };
      if (!L.segmentFree(me0, aim, carFree, 1.5)) {
        const dk = Math.round(aim.x / 8) + ',' + Math.round(aim.y / 8);
        if (!mem.stuntDetour || mem.stuntDetour.key !== dk || s.t - mem.stuntDetour.t > 4) {
          const d = L.detourAround(me0, aim, carFree, { cell: 1.6, margin: 14, maxCells: 120 });
          mem.stuntDetour = { key: dk, t: s.t, f: d && d.length > 1 ? new L.PathFollower(d, { reach: 5 }) : null };
          B.log('stunt-detour', { punten: d ? d.length : 0, van: [Math.round(me0.x), Math.round(me0.y)], naar: [Math.round(aim.x), Math.round(aim.y)] });
        }
        const nx = mem.stuntDetour.f && mem.stuntDetour.f.next(me0);
        if (nx) aim = { x: nx.x, y: nx.y, distance: L.distance(me0, nx) };
      }
    }
    // on foot, wedged against a stall pole or a prop: sidestep (alternating sides, longer each time), then plan again
    if (act.mode !== 'drive' && !s.player.vehicle && !s.blocking.cinematic && s.target.distance > 5 && s.mission.stage !== 'hold' && await footUnstick(s, s.target)) continue;
    if (act.mode !== 'drive' && !s.player.vehicle && mem.detour && s.t < mem.detour.until && Math.hypot(mem.detour.x - s.player.x, mem.detour.y - s.player.y) > 3) { steerTowards(s, 'walk', mem.detour, false, 24, 2.5); continue; }
    // The evening's props are not on the square (startStunt places them only on spots without a building cell in buildingsNear, which says yes nearly
    // everywhere: measured 0 of ~30, #312), so the points come from drifting: Space with a full lock above 9 m/s gives slip, +30 per half second times the
    // combo (x5 after five in a row within 4 s: about 150 per half second). A run-up to 11.5 m/s, then a slide of at most 5 s, the other way each time, on the
    // open south side of the square, away from the pond.
    if (act.stunt && s.player.vehicle && s.target.distance < 80 && !mem.stuntHasProp) {
      const veh = s.player.vehicle, sp = Math.abs(veh.speed || 0), anchor = { x: 185, y: 92 }, me1 = { x: s.player.x, y: s.player.y };
      // walkers on the square: hitting one costs 250 points and the combo; no slide with one within 9 m, and a slide stops at 4 m
      const walkers = (world.pedestrians || []).filter((p) => p.state !== 'dead' && Math.hypot(p.x - me1.x, p.y - me1.y) < 30).map((p) => ({ x: p.x, y: p.y, r: 0.45 }));
      const nearest = walkers.reduce((m, p) => Math.min(m, Math.hypot(p.x - me1.x, p.y - me1.y)), Infinity);
      // the rules are pure (scripts/bot/stunt.mjs): the run-up, the drift, the walkers and the time-out
      const score = s.mission.stunt ? s.mission.stunt.score : null;
      const targetScore = s.mission.stunt ? s.mission.stunt.target : null;
      const driftAt = { x: aim.x, y: aim.y };
      const D = St
        ? St.stuntStep({ x: me1.x, y: me1.y, angle: veh.angle, speed: sp, score, target: targetScore, anchor: driftAt, walker: nearest }, mem.stunt || (mem.stunt = {}), s.t)
        : null;
      if (D && D.phase === 'timeout') {
        B.log('timeout', { step: stepKey, what: 'stunt: ' + D.why, forS: Math.round(D.forS || 0), x: s.player.x, y: s.player.y, goalDist: s.target.distance, score: D.score, target: D.target });
        mem.stunt = null;
        if (B.input.isDown(' ')) B.up(' ');
        await rescue(s, stepKey, { idleFor: Math.round(D.forS || 0), quiet: true });
        continue;
      }
      if (D && D.phase === 'klaar') { mem.stunt = null; if (B.input.isDown(' ')) B.up(' '); B.stick(0, 0); await sleep(200); continue; }
      if (D && D.phase === 'klem') {
        B.log('drift-klem', { x: Math.round(me1.x), y: Math.round(me1.y) });
        await vdetour(s, 1 + ((mem.stunt.slides || 0) + (mem.driftDetours = (mem.driftDetours || 0) + 1)) % 4);
        continue;
      }
      if (!D) {
        // zonder stuntregels: de oude aanloop, zodat een losse pagina niet stilvalt
        const stray = Math.atan2(driftAt.y - me1.y, driftAt.x - me1.x) - veh.angle;
        B.stick(Math.max(-1, Math.min(1, stray * 2)), -1);
        continue;
      }
      if (D.phase === 'glij') {
        B.down(' ');
        B.stick(D.steer, -1);
        mem.drifting = true;
        if (!mem.driftLog || s.t - mem.driftLog > 3) { mem.driftLog = s.t; B.log('stunt', { fase: 'drift', n: D.slides, x: Math.round(me1.x), y: Math.round(me1.y), v: Math.round(sp * 10) / 10, score, target: targetScore }); }
      } else {
        if (B.input.isDown(' ')) B.up(' ');
        // the run-up: full throttle, a full lock towards the spot (carControls slows to a crawl on a large heading error, and then circles for ever)
        const av = walkers.length ? L.avoidance({ x: me1.x, y: me1.y, angle: veh.angle, speed: veh.speed }, walkers, { look: 20, margin: 1.2 }) : null;
        const err = L.normAngle(L.headingTo(me1, driftAt) - veh.angle + (av ? av.bias : 0));
        B.stick(Math.max(-1, Math.min(1, err * 2)), av && av.cap < 6 ? 0.4 : -1);
        if (!mem.driftLog || s.t - mem.driftLog > 5) { mem.driftLog = s.t; B.log('stunt', { fase: 'aanloop', x: Math.round(me1.x), y: Math.round(me1.y), v: Math.round(sp * 10) / 10, score, target: targetScore }); }
      }
      continue;
    }
    if (mem.drifting) { mem.drifting = false; if (B.input.isDown(' ')) B.up(' '); mem.drift = null; mem.stunt = null; }
    // inside the arena the road plan leads out of the square (and into the pond): only props, the middle and the way round the water; nothing free: stand still
    const arena = !!(act.stunt && s.player.vehicle && s.target.distance < 80);
    if (arena && !L.segmentFree({ x: s.player.x, y: s.player.y }, aim, carFree, 1.5)) {
      B.stick(0, 0);
      if (s.t - (mem.stuntWaitLog || -99) > 5) { mem.stuntWaitLog = s.t; B.log('stunt-geen-weg', { x: Math.round(s.player.x), y: Math.round(s.player.y), naar: [Math.round(aim.x), Math.round(aim.y)] }); }
      if (mem.stuntBlockedFor == null) mem.stuntBlockedFor = s.t; else if (s.t - mem.stuntBlockedFor > 3) { mem.stuntSkip = mem.stuntSkip || {}; await vdetour(s, 1 + (mem.stuntDetours = (mem.stuntDetours || 0) + 1) % 4); mem.stuntBlockedFor = null; }
      continue;
    }
    mem.stuntBlockedFor = null;
    // #312: the heli flies on its own keys (W/S, A/D, Space/Ctrl), not on the car layer; the keys of
    // the previous branch are released as soon as it no longer flies
    if (act.mode === 'fly' && s.player.vehicle && s.player.vehicle.heli && Nav) { mem.wasHeli = true; await heliStep(s, aim); continue; }
    if (mem.wasHeli) { mem.wasHeli = false; releaseHeli(); }
    steerTowards(s, act.mode, aim, !act.stunt && s.mission.phase !== 'active' && (s.target.source === 'missiestart' || s.target.source === 'winkel'), top, s.mission.stage === 'lock' || s.mission.stage === 'crack' ? 1 : null, !!(act.stunt && s.player.vehicle && (arena || s.target.distance < 250) && L.segmentFree({ x: s.player.x, y: s.player.y }, aim, carFree, 1.5)));
    if (wedgeOut) {
      wedgeOut = false;
      B.log('klem', { x: s.player.x, y: s.player.y });
      wedgeDir = -wedgeDir;
      // a car nose-first against a wall or kerb (M26: the Fjord Frituur on the pavement): back out longer and steer harder each time, then a forward arc the other way
      mem.wedges = (s.t - (mem.wedgeAt || -99) < 25 ? (mem.wedges || 0) : 0) + 1; mem.wedgeAt = s.t;
      B.stick(0.9 * wedgeDir, 1);
      await sleep(1300 + 600 * Math.min(5, mem.wedges));
      if (mem.wedges >= 2) { B.stick(-0.9 * wedgeDir, -1); await sleep(900); }
      B.stick(0, 0);
      follower = null;
    }
  }
}

}

// --mode=missions --only=M03,M04: each step on its own, started the way the story dev panel does (a jump), so one
// stuck mission does not hide the next ones
if (CFG.sweep && CFG.sweep.length) {
  for (const id of CFG.sweep) {
    if (performance.now() - wall0 > MAX_WALL) break;
    const ok = window.__story.jump(id);
    B.log('setup', { what: 'jump', id, ok: !!ok });
    if (!ok) continue;
    follower = null; detector.reset(B.time()); mem.boardTries = 0; mem.pressTries = 0; mem.planTries = 0; lastStep = null; lastPhase = '';
    const t0 = B.time();
    await sleep(1500);
    mem.skipLeft = typeof CFG.skipStages === 'object' ? CFG.skipStages[id] || 0 : CFG.skipStages || 0;   // see loop1
    await loop((s) => s.story.id !== id || B.time() - t0 > (CFG.perStepS || 600));
    const se2 = B.status();
    if (se2.story.id === id) B.log('timeout', { step: id, what: `stap ${id} niet uitgespeeld binnen ${CFG.perStepS || 600} s`, forS: Math.round(B.time() - t0), x: se2.player.x, y: se2.player.y, goalDist: se2.target ? se2.target.distance : null });
    meterEnd(se2, id, se2.story.id === id ? 'tijd op' : 'klaar');
    result = 'TIMEOUT';
  }
  result = 'KLAAR'; reason = CFG.sweep.length + ' stappen';
} else await loop(null);

B.releaseAll();
if (meter && lastStep) meterEnd(B.status(), lastStep, 'laatste');   // the step the run ends in (the part is over, or time ran out)
shot(`einde-${result.toLowerCase()}`);
// where the run stopped, in the last line of the log: the report says it at the top of a run that did not finish (#387)
let at = null;
try { at = B.status(); } catch (e) { /* wereld al weg */ }
B.log('einde', {
  result, reason, step: lastStep,
  x: at ? at.player.x : null, y: at ? at.player.y : null, goalDist: at && at.target ? at.target.distance : null,
  label: at && at.story ? at.story.title || '' : '', gameS: at ? at.t : B.time(),
  inStepS: at && mem.stepSince != null ? Math.round((at.t - mem.stepSince) * 10) / 10 : null,
});
return JSON.stringify({ result, reason, step: lastStep, gameSeconds: B.time(), wallSeconds: Math.round((performance.now() - wall0) / 1000) });

};
// Pagina-kant van de coöp-testbank (scripts/coop/testbank.mjs, #95): lopende body van --perf-script.
// window.__coopCfg = { name, role: 'host'|'gast', route: 'direct'|'kamer', code, durationS, viaMenu, expect, program, trackerPort, ... } staat ervoor.
// Doet wat een speler doet: hoofdmenu, 'Samen spelen', knoppen van de lobby, kamer-/koppelcode. Alles komt als
// [bot-log]-regels in het events-bestand van deze instantie; de testbank leest ze.
//
// Na het verbinden loopt een programma van fasen (CFG.program = [[seconden na "iedereen erbij", fase, argumenten], ...]).
// Elke fase is een functie in PHASES; ze loggen wat ze zagen. Een achtergrondmeter logt elke seconde een 'sample'.
// Waar de spelbot nodig is (de host speelt het verhaal), staat zijn code in window.__botMain (testbank voegt bot.page.js toe).
const CFG = window.__coopCfg || {};
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const t0 = performance.now();
const log = (type, data = {}) => console.log('[bot-log] ' + JSON.stringify({ t: Math.round(performance.now() - t0) / 1000, wall: Date.now(), type, who: CFG.name, ...data }));
const imp = (f) => import('/js/' + f + '.js');
window.addEventListener('error', (e) => log('jserror', { msg: String(e.message).slice(0, 160), file: String(e.filename || '').split('/js/').pop(), line: e.lineno, stack: e.error && e.error.stack ? String(e.error.stack).split(String.fromCharCode(10)).slice(0, 4).join(' | ').slice(0, 400) : '' }));
window.addEventListener('unhandledrejection', (e) => log('jserror', { msg: 'belofte afgewezen: ' + String(e.reason && e.reason.message || e.reason).slice(0, 200) }));

// ---- wat verlaat deze pagina? Voor de toestemming: vóór "Akkoord" geen WebSocket, geen RTCPeerConnection, geen fetch naar buiten.
const NET = { ws: [], rtc: 0, fetch: [] };
{
  const WS = window.WebSocket, RTC = window.RTCPeerConnection, F = window.fetch;
  if (WS) window.WebSocket = class extends WS {
    constructor(u, p) {
      NET.ws.push(String(u)); super(u, p);
      // wat komt er van de tracker binnen? (alleen soort en grootte, niet de inhoud)
      this.addEventListener('message', (e) => { let m = null; try { m = JSON.parse(String(e.data)); } catch (er) { /* geen JSON */ } log('ws-in', { len: String(e.data).length, action: m && m.action, offer: !!(m && m.offer), answer: !!(m && m.answer), idOk: !!(m && m.offer_id) }); });
      this.addEventListener('close', () => log('ws-dicht', {}));
      this.addEventListener('error', () => log('ws-fout', {}));
    }
  };
  if (RTC) window.RTCPeerConnection = class extends RTC {
    constructor(...a) {
      NET.rtc++; super(...a);
      // wat gebeurt er met de verbinding? (geen adressen in het log: alleen het soort kandidaat)
      const soort = (c) => { const m = /typ (w+)/.exec(c || ''), ip = /(?:^|s)(d+.d+.d+.d+|[w-]+.local)s+d+s+typ/.exec(c || ''); const adres = ip ? (/^127./.test(ip[1]) ? 'loopback' : /^(10.|192.168.|172.(1[6-9]|2d|3[01]).)/.test(ip[1]) ? 'prive' : /.local$/.test(ip[1]) ? 'mdns' : 'overig') : '?'; return (m ? m[1] : '?') + '/' + adres; };
      this.addEventListener('icecandidate', (e) => log('rtc', { kandidaat: e.candidate ? soort(e.candidate.candidate) : 'klaar' }));
      this.addEventListener('iceconnectionstatechange', () => log('rtc', { ice: this.iceConnectionState }));
      this.addEventListener('signalingstatechange', () => log('rtc', { signaling: this.signalingState }));
      this.addEventListener('datachannel', () => log('rtc', { datakanaal: 'binnen' }));
      this.addEventListener('connectionstatechange', () => log('rtc', { verbinding: this.connectionState }));
    }
  };
  if (F) window.fetch = function (u, ...a) { const s = String(u && u.url || u); if (/^https?:\/\//i.test(s) && !s.startsWith(location.origin)) NET.fetch.push(s.slice(0, 120)); return F.call(this, u, ...a); };
}
const netNow = () => ({ ws: NET.ws.length, rtc: NET.rtc, fetch: NET.fetch.length });

// de IP-route: welke verbindingen meldt het main-proces? (voor het nazoeken van dubbele of verdwenen gasten)
try { if (window.gdeDesktop && window.gdeDesktop.coop) window.gdeDesktop.coop.onEvent((k, pl) => { if (k !== 'msg') log('ipc', { k, id: pl && pl.id, state: pl && pl.state }); }); } catch (e) { /* geen brug */ }
// Spatie ingedrukt houden slaat een filmpje over (cinematics.js: SKIP_HOLD_S = 0.9 s ononderbroken).
// De terugval hier stuurde keydown en keyup meteen achter elkaar, dus 0 ms vasthouden: zonder
// window.__bot (geen ?autoplay) werd er dus nooit iets overgeslagen en bleef de openingsmontage staan.
const holdSkip = async (ms = 1400) => {
  const B = window.__bot;
  if (B) { B.down(' '); await sleep(ms); B.up(' '); return; }
  for (const t of [window, document]) t.dispatchEvent(new KeyboardEvent('keydown', { key: ' ', code: 'Space', bubbles: true }));
  await sleep(ms);
  for (const t of [window, document]) t.dispatchEvent(new KeyboardEvent('keyup', { key: ' ', code: 'Space', bubbles: true }));
};
const W = () => window.__debug && window.__debug.world;
const key = (k, code) => { for (const t of [window, document]) { t.dispatchEvent(new KeyboardEvent('keydown', { key: k, code, bubbles: true })); t.dispatchEvent(new KeyboardEvent('keyup', { key: k, code, bubbles: true })); } };
const panel = () => document.querySelector('.pm-samen');
const title = () => { const p = panel(); const h = p && p.querySelector('.coop-title'); return h ? h.textContent.trim() : ''; };
const buttons = () => [...(panel() ? panel().querySelectorAll('[data-act]') : [])].map((b) => b.dataset.act);
async function until(fn, ms, what) {
  const end = performance.now() + ms;
  while (performance.now() < end) { try { const v = fn(); if (v) return v; } catch (e) { /* nog niet */ } await sleep(150); }
  throw new Error('time-out: ' + what + ' (scherm: ' + title() + ', fout: ' + ((panel() && panel().querySelector('.coop-error') || {}).textContent || '-') + ', knoppen: ' + buttons().join(',') + ')');
}
async function act(name, ms = 8000) {
  await until(() => panel() && panel().querySelector(`[data-act="${name}"]`), ms, 'knop ' + name);
  panel().querySelector(`[data-act="${name}"]`).click();
  await sleep(250);
}
const shot = (name) => { console.log('[capture] ' + name); };
// Het scherm "Verbinding weg" en het overdrachtscherm zijn sinds #636 één overlaycomponent
// (.cp-overlay, game/js/coopoverlay.js). De oude .coop-hold bestaat niet meer; een selector
// daarop vond niets en liet herverbinden altijd time-outen.
const COOP_HOLD = '.cp-overlay[data-cp-overlay]';
// Het filmpje/de cutscene: #cine krijgt de class 'active' (cinematics.js), niet 'on'. Op 'on'
// wachten liet de skip-lussen hieronder nooit vuren, waardoor de openingsmontage (168 s,
// letterbox, wereld gepauzeerd) nooit werd overgeslagen en elke netwerktest in een stilstaande
// wereld draaide. isCinematicActive() is de echte API; de class blijft als terugval.
const cineActive = () => {
  const c = document.getElementById('cine');
  return !!(c && c.classList.contains('active'));
};
// Escape zoals een speler (één toets via het invoercontract van de spelbot; key() zou window én document raken en dubbel tellen)
const esc = async () => { if (window.__bot) await window.__bot.press('escape', 120); else key('Escape', 'Escape'); };
const openSamen = async () => { // het pauzemenu, onderdeel Samen (zoals een speler)
  await esc();
  await until(() => document.querySelector('.ra[data-goto="spel"]'), 8000, 'rail-knop Spel');
  document.querySelector('.ra[data-goto="spel"]').click(); await sleep(400); await until(() => document.querySelector('#pause-menu [data-of="spel"][data-subtab="samen"]'), 8000, 'tabblad Samen spelen'); document.querySelector('#pause-menu [data-of="spel"][data-subtab="samen"]').click();
  await until(() => panel() && !panel().closest('[hidden]'), 5000, 'paneel Samen');
};
// terug het spel in zoals een speler: de knop Doorgaan van het overzicht (Escape in het pauzemenu gaat een stap terug)
const closeMenu = async () => {
  for (let i = 0; i < 6; i++) {
    if (!document.querySelector('#pause-menu.visible')) break; // niet op world.paused: een filmpje pauzeert de wereld ook, en Escape zou dan het menu juist openen
    const resume = [...document.querySelectorAll('#pause-menu [data-action="resume"]')].find((b) => b.offsetParent);
    if (resume) resume.click();
    else { const ov = document.querySelector('#pause-menu .ra[data-goto="spel"]'); if (ov && ov.getAttribute('aria-current') !== 'true') ov.click(); else await esc(); }
    await sleep(900);
  }
  log('menu-dicht', { paused: !!(W() || {}).paused, startScherm: !!document.querySelector('#start-screen.visible'), pauzemenu: !!document.querySelector('#pause-menu.visible'), body: document.body.className });
};

// ---- wat deze instantie ziet (elke seconde)
let state = { allIn: false, phase: '' };
// beeldsnelheid van deze pagina: frames per seconde en de langste tussentijd van de laatste seconde
const FPS = { n: 0, t: performance.now(), prev: performance.now(), gap: 0, fps: 0, gapLast: 0 };
const tickFps = (now) => { FPS.n++; const g = now - FPS.prev; FPS.prev = now; if (g > FPS.gap) FPS.gap = g; if (now - FPS.t >= 1000) { FPS.fps = Math.round(FPS.n * 1000 / (now - FPS.t)); FPS.gapLast = Math.round(FPS.gap); FPS.n = 0; FPS.t = now; FPS.gap = 0; } requestAnimationFrame(tickFps); };
requestAnimationFrame(tickFps);
function sampleNow(n) {
  const x = W(); if (!x) return null;
  const b = (o) => (o ? { x: Math.round(o.x * 10) / 10, y: Math.round(o.y * 10) / 10, char: o.character || '' } : null);
  const net = x.coopNet, ses = net && net.session;
  const hm = x.coopHostMissie;
  const cine = document.getElementById('cine');
  return {
    fps: FPS.fps, gap: FPS.gapLast,
    n, ph: state.phase, paused: !!x.paused, uiPaused: !!x.uiPaused, coopHold: !!x.coopHold, hold: !!document.querySelector(COOP_HOLD), clock: x.time, uur: x.clock, slot: ses ? ses.slot : (net && net.role === 'host' ? 0 : -1),
    status: ses ? ses.status : (net && net.hub ? [...net.hub.sessions.entries()].map(([s, v]) => s + ':' + v.status).join(',') : null),
    inp: ses && ses.pendingInput ? [Math.round(ses.pendingInput.mx * 100) / 100, Math.round(ses.pendingInput.my * 100) / 100] : null,
    ids: net && net.hub ? [...net.hub.sessions.entries()].map(([s, v]) => s + ':' + (v.link && v.link.id)).join(',') : null,
    rtt: ses ? Math.round(ses.rtt * 1000) : (net && net.hub ? Math.round(Math.max(0, ...[...net.hub.sessions.values()].map((v) => v.rtt)) * 1000) : null),
    desync: x.coopDesync ? x.coopDesync.velden : null, desyncN: x.coopDesync ? x.coopDesync.n : 0, money: x.money, wanted: x.wanted | 0, role: x.coopRole || null,
    me: b(x.player), companion: b(x.companion), cam: x.coopCam ? 1 : 0,
    partners: (x.coopPartners || []).map((p) => [p.slot, p.naam, p.status, Math.round(p.x), Math.round(p.y)]),
    roster: x.coopRoster ? x.coopRoster.map((s) => [s.slot, s.char, s.verbinding]) : null, figuren: Object.keys(x.coopFigures || {}).length,
    sc: x.coopScene ? [x.coopScene.filmpje ? 1 : 0, x.coopScene.pauze ? 1 : 0, x.coopScene.regel ? x.coopScene.regel.tekst.slice(0, 40) : '', x.coopScene.keuze ? x.coopScene.keuze.opties.length : 0] : null, sceneEl: !!document.getElementById('coop-scene'),
    verdiend: x.coopVerdiend || 0, // De invoer van de gast zoals de host die toepast: coopnet.js zet hem op het lichaam van de
    // plek (fig.input, in stepFigures). world.coop.remoteInput bestaat niet meer.
    ri: (() => { try { const f = x.coopFigures && x.coopFigures[1]; const m = f && f.input; return m ? [Math.round(m.mx * 100) / 100, Math.round(m.my * 100) / 100, m.buttons | 0] : null; } catch (e) { return null; } })(),
    hm: hm ? (hm.actief ? hm.label + ' | ' + (hm.stap || '') : '-') : null,
    weer: x.weatherState && x.weatherState.regions ? Object.entries(x.weatherState.regions).map(([id, r]) => id + ':' + r.kind + ':' + Math.round(r.rain * 100)).join(',') : null, wx: x.weather ? [x.weather.kind || '', Math.round((x.weather.intensity || 0) * 100)] : null, pm: (x.coopPingMarks || []).map((m) => m.tekst + '|' + m.naam).join(';'), voert: x.coopInVoertuig ? 1 : 0,
    hostMesh: x.coopHostMeshes || null, hostDbg: x.coopHostDbg || null, deuren: x.coopDeurenDbg ?? null, geluid: [x.coopHoornDbg || 0, x.coopSirenDbg || 0], extraDbg: x.coopExtraDbg || null, extra: x.coopExtraMeshes || null, extraB: x.coopExtraBytes || 0, extraS: x.coopExtra ? [x.coopExtra.voetgangers.size, x.coopExtra.uiterlijk.size, x.coopExtra.dieren.size, x.coopExtra.lichten.size, x.coopExtra.kapot.length] : null,
    hostEnt: x.coopHost ? [x.coopHost.voertuigen.length, x.coopHost.doelen.length, (x.coopHost.voetgangers || []).length] : null,
    vs: x.player && x.player.inVehicle ? [Math.round((x.player.inVehicle.speed || 0) * 10) / 10, x.player.inVehicle.wrecked ? 1 : 0, Math.round(x.player.inVehicle.health ?? -1), x.coopWielSlot ?? null] : null,
    veh: x.player && x.player.inVehicle ? 1 : 0, vehC: x.companion && x.companion.inVehicle ? 1 : 0, nVeh: (x.vehicles || []).length,
    cutscene: cineActive(), camOver: !!x.cameraOverride, cutBezig: x.coopCutBezig ?? null, gate: !!(x.coopStartGateGezien),
    cam3: x.cameraOverride && x.cameraOverride.position ? [Math.round(x.cameraOverride.position.x), Math.round(x.cameraOverride.position.y), Math.round(x.cameraOverride.position.z ?? 0)] : null,
    sub: cine && cine.querySelector('.cine-line') ? cine.querySelector('.cine-line').textContent.slice(0, 50) : '', letterbox: !!(cine && cine.classList.contains('letterbox')),
    story: window.__story && window.__story.mission ? (() => { try { const m = window.__story.mission(); return m && (m.phase || '') + ':' + (m.stage || ''); } catch (e) { return ''; } })() : '',
    net: netNow(),
  };
}
let sampler = null;
function startSampler() {
  let n = 0;
  sampler = setInterval(() => { try { const s = sampleNow(n++); if (s) log('sample', s); } catch (e) { /* even niets */ } }, 1000);
}

// ---------------------------------------------------------------- verbinden (zoals een speler)
async function configureRoute() {
  if (CFG.route !== 'kamer' || !CFG.trackerPort) return;
  // de kamercode-route naar een lokale nep-tracker, zonder STUN (host-kandidaten op de loopback): niets verlaat deze machine
  const nc = await imp('net/netconfig');
  nc.TRACKERS.splice(0, nc.TRACKERS.length, `ws://127.0.0.1:${CFG.trackerPort}`);
  nc.MQTT_BROKERS.splice(0, nc.MQTT_BROKERS.length);
  nc.ICE_SERVERS.splice(0, nc.ICE_SERVERS.length);
  nc.PEERJS.host = '127.0.0.1'; nc.PEERJS.port = 1; nc.PEERJS.secure = false;
  nc.TIMEOUTS.connect = 40000;
  log('route-ingesteld', { trackers: nc.TRACKERS.length, stun: nc.ICE_SERVERS.length });
}

async function toLobby() {
  await until(() => W() && W().player, 90000, 'world (spel geladen)');
  if (CFG.viaMenu) {
    // viaMenu: zoals een speler, met de ingang 'Samen spelen' in het hoofdmenu; het spel start en de lobby staat open
    // pas klikken als het menu zichtbaar is (zoals een speler): wie eerder klikt, krijgt het hoofdmenu later alsnog over het spel heen
    const it = await until(() => document.querySelector('#start-screen.visible .ss-item[data-act="samen"]'), 120000, 'hoofdmenu-ingang Samen spelen');
    await sleep(800);
    log('hoofdmenu', { items: [...document.querySelectorAll('#start-screen .ss-item')].map((e) => e.dataset.act).join(',') });
    shot('hoofdmenu');
    if (CFG.role === 'host' && CFG.hostSave) { // de gastheer heeft al een opgeslagen spel (met 777 euro); het is spel 1 in het scherm Opgeslagen spellen
      const sv = await imp('savegame'); W().money = 777; const okS = sv.saveGame(W(), { toast: false }); W().money = 250;
      log('host-save', { ok: okS, hasSave: sv.hasSave() }); CFG.hostSlot = 1;
    }
    it.click();
    // de menustroom (#95): Samen spelen -> Gastheer worden / Meedoen -> (gastheer) kies een opgeslagen spel of Nieuw spel
    const keuze = await until(() => document.querySelector('#samenkeuze .sk-item'), 8000, 'het scherm Samen spelen (keuze)');
    log('samenkeuze', { knoppen: [...document.querySelectorAll('#samenkeuze .sk-item')].map((b) => b.dataset.act).join(','), tekst: document.querySelector('#samenkeuze').innerText.slice(0, 300) });
    await sleep(1200); // het menu en zijn stijlen laden eerst; dan pas de schermafbeelding
    shot('samenkeuze');
    await sleep(600);
    document.querySelector('#samenkeuze [data-act="' + (CFG.role === 'host' ? 'host' : 'gast') + '"]').click();
    if (CFG.role === 'host') {
      await until(() => document.querySelector('#saveslots .ssl-card'), 8000, 'het scherm Opgeslagen spellen');
      log('spelkeuze', { titel: (document.querySelector('#ssl-title') || {}).textContent, ogen: (document.querySelector('#saveslots .m-eb') || {}).textContent, hint: (document.querySelector('#saveslots .ssl-intro') || {}).textContent, kaarten: [...document.querySelectorAll('#saveslots .ssl-card')].map((c) => c.className + ':' + (c.querySelector('.ssl-nm') || {}).textContent).join(' | ') });
      await sleep(1500);
      shot('spelkeuze');
      await sleep(600);
      if (CFG.hostSlot) { const l = document.querySelector('#saveslots .ssl-main[data-slot="' + CFG.hostSlot + '"]'); log('spelkeuze-laden', { label: (l.querySelector('.ssl-go') || {}).textContent }); l.click(); }
      else document.querySelector('#saveslots .ssl-card.empty [data-do="new"]').click();
    }
    let skipping = !CFG.watchOpening;
    (async () => { // Spatie ingedrukt houden slaat een filmpje over
      while (skipping) {
        if (W() && (W().cameraOverride || cineActive())) await holdSkip();
        log('wacht-opening', { cam: !!(W() && W().cameraOverride), cine: document.getElementById('cine') ? document.getElementById('cine').className : '-', paused: !!(W() && W().paused) });
        await sleep(2500);
      }
    })();
    await until(() => panel() && !panel().closest('[hidden]') && buttons().length, 480000, 'lobby na het hoofdmenu (body: ' + document.body.className + ', openSamen: ' + W().openSamenOnStart + ', camOverride: ' + !!W().cameraOverride + ', respawn: ' + !!W().pendingRespawn + ')');
    skipping = false;
    log('menu-lobby', { titel: title(), knoppen: buttons() });
    shot('lobby-start');
  } else {
    // een nieuw spel begint met een opening (een filmpje van minuten, waarin je niet kunt aansluiten: canJoin). Op een drukke computer begint die pas na
    // enkele seconden, ver na het begin van dit script; wacht dus eerst tot het spel echt loopt en de opening is begonnen (of niet komt) en sla hem dan over
    for (let i = 0; i < 100 && !document.body.classList.contains('game-started'); i++) await sleep(300);
    for (let i = 0; i < 50 && !(W().cameraOverride || W().pendingRespawn || cineActive()); i++) await sleep(300);
    for (let i = 0; i < 25 && W().paused; i++) { key(' ', 'Space'); await sleep(700); }
    await sleep(1500);
    for (let i = 0; i < 60 && (W().cameraOverride || W().pendingRespawn || cineActive()); i++) { if (i > 6 && i % 4 === 0) { try { window.__story.skip(true); } catch (e) { /* geen verhaal-API */ } } await holdSkip(); await sleep(300); }
    log('speelklaar', { cameraOverride: !!W().cameraOverride, respawn: !!W().pendingRespawn });
    await openSamen();
  }
}

async function connect() {
  await configureRoute();
  await toLobby();
  if (CFG.preSave && CFG.role !== 'host') { // een speler met een eigen save: die bestaat al vóór het aansluiten
    const sv = await imp('savegame'); let ok = null; try { ok = sv.saveGame(W(), { toast: false }); } catch (e) { ok = 'fout ' + e.message; }
    log('voor-save', { ok, hasSave: sv.hasSave(), money: W().money });
  }
  log('start', { role: CFG.role, route: CFG.route, viaMenu: !!CFG.viaMenu, net: netNow() });
  log('scherm', { titel: title(), knoppen: buttons() });
  if (CFG.role === 'host') {
    if (buttons().includes('kies-host')) await act('kies-host');
    log('scherm', { titel: title(), knoppen: buttons(), tekst: panel().innerText.slice(0, 400) });
    await act(CFG.route === 'kamer' ? 'route-kamer' : 'route-direct');
    // toestemming: vóór akkoord is er niets verstuurd
    const voor = netNow();
    log('toestemming', { titel: title(), tekst: panel().innerText.slice(0, 600), knoppen: buttons(), net: voor });
    shot('host-toestemming');
    await sleep(CFG.consentWaitMs || 2500); // en een tijd lang blijft er niets gebeuren
    log('toestemming-wacht', { net: netNow() });
    await act('akkoord');
    const code = await until(() => { const c = panel().querySelector('.coop-code'); return c && c.textContent.trim(); }, 40000, 'code van de host');
    log('code', { code, net: netNow() });
    shot('host-code');
    { const b0 = panel().querySelector('[data-act="start-spel"]'); log('start-alleen', { knop: !!b0, uit: !!(b0 && b0.disabled), tekst: panel().innerText.slice(0, 500) }); } // alleen jij: Spel starten staat uit
    await until(() => title() === 'Je speelt samen', CFG.waitS ? CFG.waitS * 1000 : 120000, 'een gast');
  } else {
    if (buttons().includes('kies-gast')) await act('kies-gast');
    log('scherm', { titel: title(), knoppen: buttons(), tekst: panel().innerText.slice(0, 500) });
    const input = await until(() => panel().querySelector('.coop-input'), 5000, 'invoerveld');
    if (CFG.tekstTest) await PHASES.tekstveld();
    input.value = CFG.code; input.dispatchEvent(new Event('input', { bubbles: true }));
    await act('koppel');
    log('toestemming', { titel: title(), tekst: panel().innerText.slice(0, 600), knoppen: buttons(), net: netNow() });
    await sleep(CFG.consentWaitMs || 2500);
    log('toestemming-wacht', { net: netNow() });
    await act('akkoord');
    await until(() => title() === 'Je speelt samen', 90000, 'verbinding met de host');
  }
  log('verbonden', { titel: title(), tekst: panel().innerText.slice(0, 600), net: netNow() });
  if (CFG.role === 'host' && CFG.maxSpelers) { // meer dan 8 spelers: de knop "Tot 16 spelers" staat in de lobby zodra de eerste gast er is; de rest komt pas daarna
    const knop = await until(() => panel().querySelector(`[data-act="max-${CFG.maxSpelers}"]`), 15000, 'knop max-' + CFG.maxSpelers).catch(() => null);
    if (knop) knop.click(); log('max-knop', { max: CFG.maxSpelers, gevonden: !!knop }); await sleep(400);
  }
  await sleep(1500); // de fade van het binnenkomen is dan voorbij
  shot('lobby-verbonden');
  const gateKnop = CFG.role === 'host' && panel().querySelector('[data-act="start-spel"]');
  log('wachtkamer', { rol: CFG.role, gateKnop: !!gateKnop, gateKnopUit: !!(gateKnop && gateKnop.disabled), tekst: panel().innerText.slice(0, 700) });
  if (CFG.role !== 'host' && W().coopHek) { // de gast wacht in de wachtkamer tot de ander start; het menu sluit dan vanzelf
    log('hek-gast', { tekst: panel().innerText.slice(0, 500), paused: !!W().paused, cam: !!W().cameraOverride, cine: !!(W().cameraOverride) });
    await until(() => !W().coopHek, 600000, 'de ander start het spel');
    log('hek-open-gast', { paused: !!W().paused, menu: !!document.querySelector('#pause-menu.visible') });
    await sleep(1500);
  }
  if (CFG.watchOpening && CFG.role === 'host') return; // de fase 'opening' drukt zelf op Spel starten
  if (gateKnop) { // een nieuw spel: de gastheer start het (zoals een speler); de opening begint daarna, de anderen kijken mee (of de gastheer slaat over)
    if (CFG.gateWachtMs) await sleep(CFG.gateWachtMs); // de gast leest 'Wacht tot ... het spel start' en het menu sluit pas bij het starten
    gateKnop.click(); log('spel-gestart', {});
    // De openingsmontage duurt ruim 160 s; de lus moet dus langer doorlopen dan de wachttijd
    // hieronder, anders staat de wereld na 90 s alsnog stil terwijl de tests al lopen.
    let skip = true; (async () => {
      let pogingen = 0;
      while (skip) {
        const w = W();
        const aan = !!(w && (w.cameraOverride || cineActive()));
        if (aan) {
          pogingen++;
          const body = document.body.className;
          log('montage-skip', { pogingen, cutscene: cineActive(), paused: !!(w && w.paused), bot: !!window.__bot, spatieVast: !!(window.__bot && window.__bot.input && window.__bot.input.isDown(' ')), body });
          await holdSkip();
        }
        await sleep(1500);
      }
    })();
    // Wacht tot de wereld echt loopt. Met de openingsmontage (pause:true) kan dat een minuut of
    // twee duren; 60 s was te kort op een belaste machine en liet de tests in een stille wereld
    // beginnen. De skip-lus hierboven slaat de montage intussen over.
    await until(() => !(W().paused) && !cineActive(), 180000, 'het spel loopt na Spel starten');
    await sleep(1500);
    shot('spel-samen');
    setTimeout(() => { skip = false; }, 240000); // de montage kan tot ~170 s duren; ruim ervoor uit
    // Terug het spel in. "Spel starten" opent het hek maar sluit het pauzemenu niet; zonder dit
    // bleef world.paused de hele run waar (Tessa en de gast bewogen niet, touch kwam niet aan) en
    // weigerde cinematics.js de Spatie als skip omdat er een menu openstond (cutsceneTakesSpace).
    await closeMenu();
    log('menu-dicht-na-start', { paused: !!W().paused, pauzemenu: !!document.querySelector('#pause-menu.visible') });
    return;
  }
  await closeMenu(); // terug het spel in
  await sleep(1500);
  shot('spel-samen');
}

// ---------------------------------------------------------------- fasen
const net = () => W() && W().coopNet;
const links = () => { // alle transporten van deze instantie (gast: één; host: één per gast)
  const n = net(); if (!n) return [];
  if (n.role === 'client') return n.session ? [n.session.link] : [];
  return [...n.hub.sessions.values()].map((s) => s.link);
};
// netwerksimulatie op de links van deze instantie (beide richtingen): vertraging (s), jitter (s), verlies (0..1), of 'cut'
function simulate(sim) {
  const rnd = () => Math.random();
  for (const link of links()) {
    if (!link.__sim) {
      let inner = link.onmessage;
      const send0 = link.send.bind(link);
      link.__sim = { cfg: {}, send0, inner: () => inner };
      Object.defineProperty(link, 'onmessage', { configurable: true, get: () => (bytes) => {
        const c = link.__sim.cfg; if (c.cut || rnd() < (c.loss || 0)) { link.__sim.dropIn = (link.__sim.dropIn || 0) + 1; return; }
        const d = (c.latency || 0) + rnd() * (c.jitter || 0);
        if (d > 0) setTimeout(() => { if (inner) inner(bytes); }, d * 1000); else if (inner) inner(bytes);
      }, set: (f) => { inner = f; } });
      link.send = (bytes) => {
        const c = link.__sim.cfg; if (c.cut) return true;
        if (rnd() < (c.loss || 0)) { link.__sim.dropOut = (link.__sim.dropOut || 0) + 1; return true; }
        const d = (c.latency || 0) + rnd() * (c.jitter || 0);
        if (d > 0) setTimeout(() => send0(bytes), d * 1000); else send0(bytes);
        return true;
      };
    }
    link.__sim.cfg = sim || {};
  }
  return links().length;
}
const simStats = () => links().map((l) => ({ in: l.__sim ? l.__sim.dropIn || 0 : 0, out: l.__sim ? l.__sim.dropOut || 0 : 0 }));

const PHASES = {
  // kijken: elke seconde een sample staat al; hier alleen wachten
  async wacht({ s = 10 }) { await sleep(s * 1000); },
  async kijk({ s = 10 }) { await sleep(s * 1000); }, // zelfde als wacht, onder een eigen fasenaam (de testbank leest er de invoer van een andere speler in)
  async shot({ name }) { shot(name); await sleep(600); },
  // vier schermafbeeldingen rondom de gast, om de voertuigen van de gastheer als modellen te zien (coopentities3d.js)
  async kijk({ naam = 'kijk' }) { const w = W(); for (let i = 0; i < 4; i++) { w.camYaw = i * Math.PI / 2; await sleep(500); shot(naam + '-' + i); await sleep(300); } },
  // water zoeken (#428): het dichtstbijzijnde water rond de gast, als plek voor de boten van de gescripte gastheer; daarna kijkt de camera erheen
  async water({ naam = 'water' }) {
    const w = W(); const { isInWater } = await import('./js/util.js');
    const me = w.player; let best = null;
    for (let r = 4; r <= 90 && !best; r += 3) for (let a = 0; a < 6.283 && !best; a += 0.15) { const x = me.x + Math.cos(a) * r, y = me.y + Math.sin(a) * r; if (isInWater(w.map, x, y) && isInWater(w.map, x + Math.cos(a) * 6, y + Math.sin(a) * 6)) best = { x, y, a, r }; }
    log('water', best || { geen: true });
    if (best) { w.camYaw = Math.atan2(best.y - me.y, best.x - me.x); await sleep(6000); shot(naam); await sleep(600); }
  },
  // boten en treinen bij de gast (#428): zoek water en spoor rond de gast; de gescripte gastheer zet de gast en de voertuigen erheen; daarna beeld en meting
  async zoek428({ soort = 'water' }) {
    const w = W(); const me = w.player; window.__k428 = window.__k428 || {};
    if (soort === 'water') {
      const { isInWater } = await import('./js/util.js'); let best = null;
      // breed water: 40 m door in de kijkrichting en 10 m opzij; anders (verder zoeken) het eerste water met 14 m erachter
      const breed = (x, y, a) => [0, 10, 20, 30, 40].every((d) => isInWater(w.map, x + Math.cos(a) * d, y + Math.sin(a) * d)) && [-10, 10].every((l) => isInWater(w.map, x + Math.cos(a) * 30 - Math.sin(a) * l, y + Math.sin(a) * 30 + Math.cos(a) * l));
      for (let r = 8; r <= 500 && !best; r += 8) for (let a = 0; a < 6.283 && !best; a += 0.2) { const x = me.x + Math.cos(a) * r, y = me.y + Math.sin(a) * r; if (breed(x, y, a)) best = { x, y, a, r, breed: true }; }
      for (let r = 4; r <= 120 && !best; r += 3) for (let a = 0; a < 6.283 && !best; a += 0.15) { const x = me.x + Math.cos(a) * r, y = me.y + Math.sin(a) * r; if (isInWater(w.map, x, y) && isInWater(w.map, x + Math.cos(a) * 14, y + Math.sin(a) * 14)) best = { x, y, a, r }; }
      if (best) best.zet = [best.x - Math.cos(best.a) * 5, best.y - Math.sin(best.a) * 5];
      window.__k428.water = best; log('zoek428-water', best || { geen: true }); // de gastheer brengt de gast erheen (de plek van de gast is van de gastheer)
    } else if (soort === 'brug') { // een beweegbare brug en een sluis in de buurt (de gescripte gastheer laat ze bewegen)
      const M = await import('./js/movablebridges.js'), S = await import('./js/sluizen.js'); let best = null, sl = null;
      for (const b of M.getMovableBridges()) { const d = Math.hypot(b.x - me.x, b.y - me.y); if (d < 3000 && (!best || d < best.d)) best = { soort: 'brug', x: b.x, y: b.y, d, naam: b.name, len: b.len }; }
      for (const l of S.getSluizen()) { const d = Math.hypot(l.x - me.x, l.y - me.y); if (d < 6000 && (!sl || d < sl.d)) sl = { soort: 'sluis', x: l.x, y: l.y, d, naam: l.name }; }
      if (best) best.zet = [best.x + 14, best.y + 14];
      window.__k428.brug = best; log('zoek428-brug', { brug: best, sluis: sl, aantal: [M.getMovableBridges().length, S.getSluizen().length] });
    } else {
      const R = await import('./js/railway.js'); const routes = R.getRoutes(); let best = null;
      routes.forEach((rt, idx) => { for (let c = 0; c < rt.len; c += 8) { const p = R.routePoint(rt, c), d = Math.hypot(p[0] - me.x, p[1] - me.y); if (!best || d < best.d) best = { idx, c, d, x: p[0], y: p[1], len: rt.len, naam: rt.name }; } });
      let kruis = null; // liever een overweg erbij (slagbomen): de dichtstbijzijnde binnen 900 m
      routes.forEach((rt, idx) => { for (const rc of rt.crossings || []) { const p = R.routePoint(rt, rc.s), d = Math.hypot(p[0] - me.x, p[1] - me.y); if (d < 900 && (!kruis || d < kruis.d)) kruis = { idx, c: rc.s, d, x: p[0], y: p[1], len: rt.len, naam: rt.name, overweg: true }; } });
      if (kruis) best = kruis;
      if (best) { const rt = routes[best.idx], c0 = Math.max(0, best.c - 400), pts = []; for (let c = c0; c <= Math.min(rt.len, best.c + 400); c += 6) pts.push(R.routePoint(rt, c).map((v) => Math.round(v * 100) / 100)); best.c0 = c0; best.pts = pts; }
      if (best) { const rt = routes[best.idx], a = R.routePoint(rt, best.c), b = R.routePoint(rt, best.c + 4), ang = Math.atan2(b[1] - a[1], b[0] - a[0]); best.zet = [a[0] - Math.sin(ang) * 11, a[1] + Math.cos(ang) * 11]; }
      window.__k428.spoor = best; log('zoek428-spoor', best ? { ...best, aantalRoutes: routes.length, treinen: R.getTrains().length } : { geen: true });
    }
  },
  async toon428({ soort = 'water', naam = 'toon', n = 3 }) {
    const w = W(); const me = w.player; const doel = (window.__k428 || {})[soort];
    if (!doel) { log('toon428', { soort, geen: true }); return; }
    const a0 = soort === 'water' ? doel.a : Math.atan2(doel.y - me.y, doel.x - me.x);
    const R = await import('./js/railway.js');
    for (let i = 0; i < n; i++) {
      w.camYaw = a0 + (i === 1 ? 0.6 : i === 2 ? -0.6 : 0); await sleep(1200); shot(naam + '-' + i);
      const treinen = R.getTrains().filter((t) => !t.gastWeg && Math.hypot(t.cars[0].x - me.x, t.cars[0].y - me.y) < 300).map((t) => ({ route: R.getRoutes().indexOf(t.route), c: Math.round(t.c), v: Math.round(t.v * 10) / 10, dir: t.dir, state: t.state, auto: t.cars.length, auto0: [t.cars[0].x, t.cars[0].y, t.cars[0].z].map((v) => Math.round(v * 10) / 10) }));
      log('toon428', { soort, i, ik: [Math.round(me.x), Math.round(me.y)], pos: w.coopHostPos || null, treinen, boomMax: (R.getLevelCrossings() || []).map((c) => Math.round(c.boom * 100) / 100).filter((b) => b > 0), deuren: w.coopDeurenDbg || null,
        bruggen: soort === 'brug' ? (await import('./js/movablebridges.js')).getMovableBridges().filter((b) => b.state !== 'closed' || b.open > 0).map((b) => [b.state, Math.round(b.open * 100) / 100, Math.round(b.boom * 100) / 100, Math.round(b.x), Math.round(b.y)]) : null });
      await sleep(400);
    }
  },
  // de spelerslijst bij Tab (#377): Tab vasthouden, schermafbeelding, loslaten
  async tab({ name = 'g-tab' }) {
    for (const t of [window, document]) t.dispatchEvent(new KeyboardEvent('keydown', { key: 'Tab', code: 'Tab', bubbles: true }));
    await sleep(900);
    const el = document.getElementById('coop-spelers');
    log('tab', { zichtbaar: !!el && getComputedStyle(el).display !== 'none', rijen: el ? el.querySelectorAll('.cs-rij').length : 0, tekst: el ? el.innerText.slice(0, 300) : '' });
    shot(name); await sleep(500);
    for (const t of [window, document]) t.dispatchEvent(new KeyboardEvent('keyup', { key: 'Tab', code: 'Tab', bubbles: true }));
    await sleep(400);
    log('tab-los', { zichtbaar: !!el && getComputedStyle(el).display !== 'none' });
  },
  // het onderdeel Spelers in het pauzemenu (#377)
  async spelersmenu({ name = 'g-spelersmenu' }) {
    await esc();
    await until(() => document.querySelector('.ra[data-goto="spel"]'), 8000, 'rail-knop Spel');
    document.querySelector('.ra[data-goto="spel"]').click(); await sleep(400); await until(() => document.querySelector('#pause-menu [data-of="spel"][data-subtab="samen"]'), 8000, 'tabblad Samen spelen'); document.querySelector('#pause-menu [data-of="spel"][data-subtab="samen"]').click(); await sleep(400); await until(() => document.querySelector('#pause-menu [data-of="samen"][data-subtab="spelers"]'), 8000, 'tabblad Spelers'); document.querySelector('#pause-menu [data-of="samen"][data-subtab="spelers"]').click();
    await sleep(1200);
    const p = document.querySelector('#pause-menu [data-of="samen"][data-sub="spelers"]');
    const rail = document.querySelector('#pause-menu .pm-rail .pm-game'), opsl = document.querySelector('#pause-menu [data-action="save"]');
    const first = document.querySelector('#pause-menu .pm-game .ra'), second = document.querySelectorAll('#pause-menu .pm-game .ra')[1];
    log('spelersmenu', { zichtbaar: !!p && !p.hidden, rijen: p ? p.querySelectorAll('.cs-rij').length : 0, roep: p ? p.querySelectorAll('[data-ping]').length : 0,
      rail: rail ? [rail.scrollHeight, rail.clientHeight] : null, opslaan: opsl ? Math.round(opsl.getBoundingClientRect().bottom) : null, venster: [innerWidth, innerHeight], raHoogte: first && second ? Math.round(second.getBoundingClientRect().top - first.getBoundingClientRect().top) : null, coop: document.getElementById('pause-menu').dataset.coop,
      css: first ? { hoogte: getComputedStyle(first).height, raH: getComputedStyle(document.querySelector('#pause-menu .pm-rail')).getPropertyValue('--ra-h'), lettergrootte: getComputedStyle(first).fontSize, zoom: getComputedStyle(document.getElementById('pause-menu')).zoom, spHoogte: getComputedStyle(document.querySelector('#pause-menu .pm-rail-sp')).height, mt: getComputedStyle(document.getElementById('pause-menu')).getPropertyValue('--mt') } : null });
    shot(name); await sleep(500); await closeMenu();
  },
  // bij een slecht netwerk spelen: alleen op de aangegeven instanties (args.wie)
  async netsim({ s = 20, latency = 0.12, jitter = 0.05, loss = 0.1, wie = null }) {
    if (wie && !wie.includes(CFG.name)) { await sleep(s * 1000); return; }
    const n = simulate({ latency, jitter, loss });
    log('netsim', { aan: true, links: n, latency, jitter, loss });
    await sleep(s * 1000 / 2); shot('netsim');
    await sleep(s * 1000 / 2);
    log('netsim', { aan: false, drops: simStats() });
    simulate({});
  },
  // kabel eruit: s seconden niets; daarna weer verbinden zoals een speler (de gast doet 'Opnieuw verbinden' als dat nodig is)
  async uitval({ s = 8, wie = 'gast', herstel = 'vanzelf' }) {
    if (CFG.name !== wie) { await sleep((s + 20) * 1000); return; }
    simulate({ cut: true });
    log('uitval', { begin: true, s });
    await sleep(s * 1000);
    log('uitval-midden', { hold: !!document.querySelector(COOP_HOLD), uiPaused: !!(W() || {}).coopHold, paused: !!(W() || {}).paused, status: net() && net().session ? net().session.status : null });
    shot('uitval-hold');
    simulate({});
    log('uitval', { begin: false });
    if (herstel === 'vanzelf') await sleep(20000);
    shot('uitval-terug');
  },
  // de host kijkt wat er gebeurt als een gast wegvalt
  async uitvalHost({ s = 8, wie = 'gast' }) {
    if (CFG.role !== 'host') { await sleep((s + 20) * 1000); return; }
    // de fasen van gast en gastheer lopen niet gelijk (een rit duurt soms langer): wacht tot de speler echt als weg te boek staat (de gast sluit zijn verbinding 8 s)
    { const w0 = performance.now(); while (performance.now() - w0 < (s + 40) * 1000 && !(W().coopRoster || []).some((r) => r.slot === 1 && r.verbinding === 'lost')) await sleep(200); }
    await sleep(500);
    log('uitval-host', { hold: !!document.querySelector(COOP_HOLD), uiPaused: !!W().coopHold, paused: !!W().paused, roster: (W().coopRoster || []).map((r) => [r.slot, r.verbinding]) });
    shot('uitval-host-hold');
    await sleep(21000);
    log('uitval-host-na', { hold: !!document.querySelector(COOP_HOLD), uiPaused: !!W().coopHold, paused: !!W().paused, roster: (W().coopRoster || []).map((r) => [r.slot, r.verbinding]) });
  },
  // de verbinding van de gast gaat dicht (TCP weg): wachtscherm, 'Opnieuw verbinden', de code opnieuw invoeren, akkoord: zoals een speler
  async herverbind({ wie = 'gast' }) {
    if (CFG.name !== wie) { await sleep(28000); return; }
    const ses = net() && net().session;
    if (!ses) { log('herverbind-geen-sessie', {}); return; }
    ses.link.close();
    const hold = () => document.querySelector(COOP_HOLD);
    await until(hold, 20000, 'wachtscherm na het sluiten van de verbinding');
    log('herverbind-hold', { hold: true, paused: !!W().paused, coopHold: !!W().coopHold, status: ses.status });
    shot('herverbind-hold');
    const knop = (act) => hold() && hold().querySelector('[data-act="' + act + '"]');
    await until(() => knop('hervat'), 5000, 'knop Opnieuw verbinden'); knop('hervat').click(); await sleep(400);
    const veld = await until(() => hold().querySelector('.coop-input'), 5000, 'invoerveld voor de code');
    log('herverbind-code', { voorgevuld: veld.value === CFG.code });
    veld.value = CFG.code; veld.dispatchEvent(new Event('input', { bubbles: true }));
    await until(() => knop('koppel'), 5000, 'knop koppel'); knop('koppel').click(); await sleep(400);
    await until(() => knop('akkoord'), 5000, 'toestemming bij het opnieuw verbinden'); shot('herverbind-toestemming'); knop('akkoord').click();
    await until(() => !hold(), 30000, 'wachtscherm sluit na het opnieuw verbinden');
    await sleep(1500);
    log('herverbind-klaar', { hold: !!hold(), paused: !!W().paused, status: ses.status, slot: ses.slot, coopNet: !!net() });
    shot('herverbind-klaar');
  },
  async herverbindHost() {
    if (CFG.role !== 'host') { await sleep(28000); return; }
    // het opnieuw verbinden gaat snel: kijk elke 200 ms of het wachtscherm, de pauze en "weggevallen" voorbijkomen
    const z = { holdGezien: false, pauzeGezien: false, lostGezien: false };
    const end = performance.now() + 24000;
    while (performance.now() < end) {
      const x = W();
      if (document.querySelector(COOP_HOLD)) z.holdGezien = true;
      if (x.paused && x.coopHold) z.pauzeGezien = true;
      if ((x.coopRoster || []).some((r) => r.slot === 1 && r.verbinding === 'lost')) z.lostGezien = true;
      await sleep(200);
    }
    log('herverbind-host', { ...z, roster: (W().coopRoster || []).map((r) => [r.slot, r.verbinding]), hold: !!document.querySelector(COOP_HOLD), paused: !!W().paused });
    log('herverbind-host-na', { hold: !!document.querySelector(COOP_HOLD), paused: !!W().paused, roster: (W().coopRoster || []).map((r) => [r.slot, r.verbinding]) });
  },
  // een afwijking op één gast: de snapshot klopt niet met de hash van de host
  async desync({ s = 25, wie = 'gast' }) {
    if (CFG.name !== wie || !net() || net().role !== 'client') { await sleep(s * 1000); return; }
    const ses = net().session; const echt = ses.world.bind(ses);
    let hersync = 0; const rs = ses.requestResync.bind(ses); ses.requestResync = () => { hersync++; rs(); };
    ses.world = () => { const w = echt(); return w && { ...w, mission: { ...(w.mission || {}), stage: 9 } }; };
    W().wanted = 0;
    log('desync-ingebracht', { wanted: W().wanted });
    await sleep(s * 1000);
    ses.world = echt; ses.requestResync = rs;
    const d = W().coopDesync;
    log('desync-uitkomst', { hersync, desync: d ? d.velden : null, wanted: W().wanted });
    // na het weghalen van de afwijking moet er weer rust zijn
    await sleep(12000);
    log('desync-rust', { desync: W().coopDesync ? W().coopDesync.velden : null });
  },
  // de host betaalt een gast; de gast houdt het in zijn eigen save
  async betaal({ geld = 250 }) {
    if (CFG.role !== 'host') { await sleep(4000); return; }
    const C = await imp('coopnet');
    const ok = C.payGuest(W(), geld, 1);
    log('betaald', { ok, geld });
    await sleep(3000);
  },
  // samen spelen (#428): de rest van de wereld van de host bij de gast (voetgangers, dieren, lichten, kapotte objecten). stap 'props': kies een paar
  // props bij de gast (de testbank vertelt de nep-host dat ze kapot zijn); stap 'kijk': meet wat de gast tekent en maak schermafbeeldingen.
  async wereld428({ stap = 'kijk', naam = 'w428', rond = 4 }) {
    const w = W();
    if (CFG.role === 'host') { await sleep(4000); return; }
    const B = await import('./js/breakables.js'), T = await import('./js/trafficlights.js');
    if (stap === 'props') {
      const alle = B.findProps(w.player.x, w.player.y, 45), soorten = {};
      for (const p of alle) soorten[p.kind] = (soorten[p.kind] || 0) + 1;
      const lijst = alle.filter((p) => ['bench', 'bin', 'chair', 'table', 'parasol', 'bike', 'stall', 'lamp', 'tree'].includes(p.kind) && /^[a-z]+@-?\d+,-?\d+$/.test(p.key)).sort((a, b) => Math.hypot(a.x - w.player.x, a.y - w.player.y) - Math.hypot(b.x - w.player.x, b.y - w.player.y)).slice(0, 4);
      log('w428-props', { keys: lijst.map((p) => ({ key: p.key, x10: Math.round(p.x * 10), y10: Math.round(p.y * 10) })), alle: alle.length, soorten });
      return;
    }
    const cs = T.getTrafficControllers();
    const e = w.coopExtra;
    { // wat de gast zelf aan voertuigen heeft (niet van de gastheer): soort, afstand, snelheid en of er een beeld voor is (#428: lokaal verzonnen?)
      const S3 = await import('./js/scene3d.js'), p = w.player, soort = {}; let nabij = 0, stilNabij = 0, metBeeld = 0;
      for (const v of w.vehicles || []) { const k = v.isBoat ? 'boot' : v.isBike ? 'fiets' : v.isScooter ? 'scooter' : v.isBus ? 'bus' : v.isCop ? 'politie' : v.parked ? 'geparkeerd' : v.ai || v.driver ? 'verkeer' : 'auto'; const d = Math.hypot(v.x - p.x, v.y - p.y); if (d < 150) { nabij++; soort[k] = (soort[k] || 0) + 1; if (Math.abs(v.speed || 0) < 0.1) stilNabij++; if (S3.getVehicleMesh && S3.getVehicleMesh(v.id)) metBeeld++; } }
      const pos = () => (w.vehicles || []).filter((v) => Math.hypot(v.x - p.x, v.y - p.y) < 150).map((v) => [v.id, v.x, v.y]); const p0 = pos(); await sleep(3000); const p1 = new Map(pos().map((r) => [r[0], r])); let bewogen = 0; for (const r of p0) { const q = p1.get(r[0]); if (q && Math.hypot(q[1] - r[1], q[2] - r[2]) > 0.5) bewogen++; }
      log('w428-lokaalvoertuigen', { bewogen, van: p0.length, totaal: (w.vehicles || []).length, nabij, stilNabij, metBeeld, soort, hostVoertuigen: w.coopHostMeshes ? w.coopHostMeshes[0] : null });
    }
    log('w428', {
      meshes: w.coopExtraMeshes || null, hostMesh: w.coopHostMeshes || null, bytes: w.coopExtraBytes || 0, dbg: w.coopExtraDbg || null,
      stand: e ? [e.voetgangers.size, e.uiterlijk.size, e.dieren.size, e.lichten.size, e.kapot.length, e.spraak.size] : null,
      lichtT: [0, 1, 2, 3, 4].map((i) => (cs[i] ? Math.round(cs[i].t * 10) / 10 : null)), lichtC: [0, 1, 2, 3, 4].map((i) => (cs[i] ? Math.round(cs[i].cycle * 10) / 10 : null)), lichtHost: e ? [0, 1, 2, 3, 4].map((i) => (e.lichten.get(i) ? e.lichten.get(i).t : null)) : null,
      kapot: (e ? e.kapot : []).map((k) => [k.key, B.isPropBroken(k.key)]), lokaalPeds: (w.pedestrians || []).length, lokaalDieren: (w.wildlife || []).length, lokaalVoertuigen: (w.vehicles || []).length,
      sprekers: (w.extraSpeakers || []).length, misc: e ? [...e.misc.keys()] : null,
    });
    for (let i = 0; i < rond; i++) { w.camYaw = i * Math.PI * 2 / rond; await sleep(500); shot(naam + '-' + i); await sleep(300); }
  },
  // samen spelen (#428, duurtest): geheugen, scene en tabellen van de gast, elke `elke` seconden, `s` seconden lang (de gastheer laat voertuigen en voetgangers verlopen)
  async duurmeting({ s = 60, elke = 5 }) {
    if (CFG.role === 'host') { await sleep(s * 1000); return; }
    const w = W(), S3 = await import('./js/scene3d.js');
    const t0 = Date.now();
    while (Date.now() - t0 < s * 1000) {
      const sc = S3.getScene(), r = S3.getRenderer(), ses = w.coopNet && w.coopNet.session, e = w.coopExtra;
      let kids = 0; const mats = new Set(), geos = new Set(); if (sc) sc.traverse((o) => { kids++; if (o.geometry) geos.add(o.geometry); if (o.material) for (const m of Array.isArray(o.material) ? o.material : [o.material]) mats.add(m); });
      let gc = false; if (typeof window.gc === 'function') { window.gc(); gc = true; }
      log('duur', {
        t: Math.round((Date.now() - t0) / 1000), heapMB: performance.memory ? +(performance.memory.usedJSHeapSize / 1048576).toFixed(1) : null, gc,
        geometries: r ? r.info.memory.geometries : null, textures: r ? r.info.memory.textures : null, programs: r ? r.info.programs.length : null, calls: r ? r.info.render.calls : null,
        sceneKinderen: kids, sceneMaterialen: mats.size, sceneGeometrieen: geos.size,
        hostMesh: w.coopHostMeshes || null, extraMesh: w.coopExtraMeshes || null, figuren: Object.keys(w.coopFigures || {}).length,
        stand: e ? [e.voetgangers.size, e.uiterlijk.size, e.spraak.size, e.dieren.size, e.lichten.size, e.misc.size, e.kapot.length] : null,
        snaps: ses ? ses.buf.snaps.length : null, relP: ses ? ses.rel.pending.length : null, relA: ses ? ses.rel.ahead.size : null, looks: ses && ses.looks ? ses.looks.size : null,
        sprekers: (w.extraSpeakers || []).length, status: ses ? ses.status : null, bubbels: document.querySelectorAll('.speech-bubble, .bubble').length, domEls: document.getElementsByTagName('*').length,
      });
      await sleep(elke * 1000);
    }
  },
  // samen spelen (#388): de camera van de gast draait met de muis (hij draaide nooit omdat updateGameplay niet draait voor een gast)
  async gastcamera() {
    const w = W();
    if (CFG.role === 'host') { await sleep(6000); return; }
    const m = w.input.mouse, was = m.locked;
    const y0 = w.camYaw; m.locked = true; // een echte vergrendelde muis kan een test niet krijgen: de pagina meldt hem als vergrendeld
    for (let i = 0; i < 20; i++) { window.dispatchEvent(new MouseEvent('mousemove', { movementX: 40, movementY: 0, clientX: 400, clientY: 300 })); await sleep(50); }
    await sleep(200);
    const y1 = w.camYaw; m.locked = was;
    log('gastcamera', { yaw0: Math.round(y0 * 1000) / 1000, yaw1: Math.round(y1 * 1000) / 1000, lookActief: !!w.input.lookActive() });
    shot('gastcamera');
  },
  // #434: vloeiend bewegen bij de gast: per beeld de plek van een voertuig, een voetganger en het lichaam van de gastheer zoals ze getekend worden,
  // en de snelheid tussen twee beelden (stappen per rAF). Een goed tempo heeft geen stilstand en geen sprongen.
  async gloed({ s = 12, naam = 'gloed' }) {
    const w = W();
    if (CFG.role === 'host') { await sleep(s * 1000); return; }
    const reeks = { auto: [], ped: [], host: [] };
    let vorige = performance.now(); const eind = vorige + s * 1000;
    await new Promise((res) => {
      const f = (nu) => {
        const dt = (nu - vorige) / 1000; vorige = nu;
        const h = w.coopHost;
        const v = h && h.voertuigen.find((q) => q.id === 100), p = h && h.voetgangers[0], c = w.companion;
        if (dt > 0.001) { if (v) reeks.auto.push([v.x, v.y, dt]); if (p) reeks.ped.push([p.x, p.y, dt, p.id]); if (c) reeks.host.push([c.x, c.y, dt]); }
        if (nu < eind) requestAnimationFrame(f); else res();
      };
      requestAnimationFrame(f);
    });
    const stat = (r) => {
      const v = []; for (let i = 1; i < r.length; i++) { if (r[i][3] !== undefined && r[i][3] !== r[i - 1][3]) continue; v.push(Math.hypot(r[i][0] - r[i - 1][0], r[i][1] - r[i - 1][1]) / r[i][2]); }
      const gesorteerd = [...v].sort((a, b) => a - b), med = gesorteerd[Math.floor(v.length / 2)] || 0;
      const dts = r.map((x) => x[2]).sort((a, b) => a - b);
      return { n: v.length, med: +med.toFixed(2), stil: v.filter((x) => x < 0.25 * med).length, sprong: v.filter((x) => x > 2.5 * med).length, p5: +(gesorteerd[Math.floor(v.length * 0.05)] / (med || 1)).toFixed(2), p95: +(gesorteerd[Math.floor(v.length * 0.95)] / (med || 1)).toFixed(2), maxDt: +(dts[dts.length - 1] * 1000).toFixed(0) };
    };
    log(naam, { auto: stat(reeks.auto), ped: stat(reeks.ped), host: stat(reeks.host) });
  },
  // #434: de camera van de gast kijkt omhoog en omlaag met de muis (hoogte van de camera ten opzichte van het hoofd van de figuur, in graden)
  async gastpitch() {
    const w = W();
    if (CFG.role === 'host') { await sleep(6000); return; }
    const S = await import('./js/scene3d.js'), cam = S.getCamera();
    const m = w.input.mouse, was = m.locked; m.locked = true; // een echte vergrendelde muis kan een test niet krijgen: de pagina meldt hem als vergrendeld
    const hoek = () => { const p = w.player, dx = cam.position.x - p.x, dz = cam.position.z - p.y, dy = cam.position.y - ((p.gz || 0) + 1.3); return Math.round(Math.atan2(dy, Math.hypot(dx, dz)) * 1800 / Math.PI) / 10; };
    await sleep(500); const a0 = hoek();
    for (let i = 0; i < 24; i++) { window.dispatchEvent(new MouseEvent('mousemove', { movementX: 0, movementY: 30, clientX: 400, clientY: 300 })); await sleep(40); }
    await sleep(500); const a1 = hoek();
    for (let i = 0; i < 48; i++) { window.dispatchEvent(new MouseEvent('mousemove', { movementX: 0, movementY: -30, clientX: 400, clientY: 300 })); await sleep(40); }
    await sleep(500); const a2 = hoek();
    for (let i = 0; i < 60 && Math.abs(hoek() - a0) > 2; i++) { window.dispatchEvent(new MouseEvent('mousemove', { movementX: 0, movementY: hoek() < a0 ? 12 : -12, clientX: 400, clientY: 300 })); await sleep(60); } // terug naar de gewone stand voor de beelden erna
    m.locked = was;
    log('gastpitch', { a0, a1, a2, lookActief: !!w.input.lookActive() });
  },
  // #434: springen en bukken van de gast: de hoogte en de bukvlag van zijn eigen lichaam (komt van de gastheer terug), en wat de gastheer ervan ziet
  async gastspring() {
    const w = W(), B = window.__bot;
    if (CFG.role === 'host' || !B) { await sleep(5000); return; }
    let zmax = 0, hoog = 0; const t1 = performance.now() + 1400;
    B.down(' '); await sleep(120); B.up(' ');
    while (performance.now() < t1) { const z = w.player.z || 0; zmax = Math.max(zmax, z); if (z > 0.05) hoog++; await sleep(16); }
    B.down('control'); await sleep(900); const buk = !!w.player.crouching; const bukCompanion = !!(w.companion && w.companion.crouching); B.up('control'); await sleep(600);
    for (let i = 0; i < 30 && w.player.crouching; i++) await sleep(100); // de bukvlag komt via de gastheer terug: onder belasting (veel headless spelers) duurt dat langer dan 600 ms
    log('gastspring', { zmax: Math.round(zmax * 100) / 100, hoog, buk, na: !!w.player.crouching, zNa: w.player.z || 0, bukCompanion });
  },
  // #434: de gast stapt zelf in een vrij voertuig van de gastheer (E), rijdt (stick), remt (Spatie) en stapt uit (E); wat hij en de host ervan zien
  async gastbestuur({ s = 16 }) {
    const w = W(), B = window.__bot;
    if (CFG.role === 'host' || !B) { await sleep(s * 1000); return; }
    const msgs = []; const am = w.addMessage; w.addMessage = function (t, ...r) { msgs.push(String(t).slice(0, 70)); return am.call(this, t, ...r); };
    const t0 = performance.now(), sec = () => Math.round((performance.now() - t0) / 100) / 10;
    for (let i = 0; i < 60 && !(w.coopHost && w.coopHost.voertuigen.some((v) => v.id === 198)); i++) await sleep(250); // de auto van de gastheer staat naast je
    log('gastbestuur-auto', { gezien: !!(w.coopHost && w.coopHost.voertuigen.some((v) => v.id === 198)), t: sec() });
    for (let i = 0; i < 20 && !w.coopBestuurder; i++) { await B.press('e', 150); await sleep(900); }
    await sleep(600);
    log('gastbestuur-in', { bestuurder: !!w.coopBestuurder, inVoertuig: !!w.coopInVoertuig, zitters: (w.coopZitters || []).map((z) => [z.slot, z.stoel, z.bestuurder]), meldingen: msgs.slice(-3), t: sec() });
    shot('gastbestuur-in'); await sleep(500);
    const p0 = [w.player.x, w.player.y]; let vmax = 0, last = [w.player.x, w.player.y], lt = performance.now();
    B.stick(0, -1); const t1 = performance.now() + 3200;
    while (performance.now() < t1) { await sleep(100); const nu = performance.now(), d = Math.hypot(w.player.x - last[0], w.player.y - last[1]) / ((nu - lt) / 1000); vmax = Math.max(vmax, d); last = [w.player.x, w.player.y]; lt = nu; }
    const afstand = Math.hypot(w.player.x - p0[0], w.player.y - p0[1]);
    log('gastbestuur-rijdt', { m: Math.round(afstand * 10) / 10, vmax: Math.round(vmax * 10) / 10, bestuurder: !!w.coopBestuurder, t: sec() });
    shot('gastbestuur-rijdt');
    B.stick(0, 0); B.down(' '); await sleep(2600);
    const q0 = [w.player.x, w.player.y]; await sleep(800); const na = Math.hypot(w.player.x - q0[0], w.player.y - q0[1]) / 0.8;
    B.up(' ');
    log('gastbestuur-remt', { snelheid: Math.round(na * 10) / 10, t: sec() });
    for (let i = 0; i < 8 && w.coopBestuurder; i++) { await B.press('e', 150); await sleep(900); }
    await sleep(500);
    log('gastbestuur-uit', { bestuurder: !!w.coopBestuurder, inVoertuig: !!w.coopInVoertuig, meldingen: msgs.slice(-3), t: sec() });
    w.addMessage = am;
  },
  // #443: een race tegen elkaar (kartbaan, Karten in Ulrum): de gast krijgt Meedoen?, zegt ja (J), rijdt mee met de stick (een eenvoudige bot met de
  // vertraagde positie van zijn eigen kart), kijkt naar de uitslag en vraagt een rematch; in die tweede race stopt hij na `stop` seconden (Backspace)
  async wedstrijd({ s = 300, stop = 20 }) {
    const w = W(), B = window.__bot;
    if (CFG.role === 'host' || !B) { await sleep(s * 1000); return; }
    const K = await import('./js/kartrace.js'), T = (await import('./js/kartbaanspoor.js')).KARTBAAN_TRACK;
    const t0 = performance.now(), sec = () => Math.round((performance.now() - t0) / 100) / 10;
    const kaart = () => { const e = document.querySelector('.wed-kaart'); return e && !e.hidden ? e.innerText.replace(/\s+/g, ' ') : ''; };
    const bord = () => { const e = document.querySelector('.mg-board'); return e && !e.hidden ? e.innerText.replace(/\s+/g, ' ').slice(0, 420) : ''; };
    const msgs = []; const am = w.addMessage; w.addMessage = function (t, ...r) { msgs.push(String(t).slice(0, 90)); return am.call(this, t, ...r); };
    const raf = () => new Promise((r) => requestAnimationFrame(r));
    const geld0 = w.money || 0;
    const race = async (nr, stopNa) => {
      await until(() => w.coopWedGast && w.coopWedGast.uitn, 90000, 'uitnodiging');
      log('wed-uitnodiging', { nr, tekst: kaart(), msgs: msgs.slice(-2), t: sec() }); shot(`wed${nr}-uitnodiging`); await sleep(700);
      await B.press('j', 150);
      await until(() => w.coopWedGast.spiegel, 25000, 'start');
      const sp = w.coopWedGast.spiegel, n0 = sp.laatste, tStart = performance.now();
      log('wed-start', { nr, karts: sp.karts.map((k) => k.name), eigen: sp.karts[0].name, t: sec(), wedstrijdVlag: !!w.coopWedstrijd });
      const m = { frames: 0, gemeten: 0, sprong: 0, stil: 0, vmax: 0, bord: [], fasen: [], plaats: [], stap: [] }; const gedaan = {};
      let last = [sp.karts[0].u, sp.karts[0].v, sp.karts[1].u, sp.karts[1].v], lt = sp.klok, fase = '', k = 0;
      while (w.coopWedGast.spiegel === sp) {
        await raf(); k++;
        const me = sp.karts[0], nu = sp.klok, dt = nu - lt; lt = nu; // de speltijd van het scherm, niet die van de browser: alleen beelden waarin het spel liep
        if (sp.phase !== fase) { fase = sp.phase; m.fasen.push([fase, Math.round(sp.raceT * 10) / 10, sec()]); }
        if (sp.phase === 'grid') B.stick(0, 0);
        else if (k % 3 === 0) {
          if (me.finished) B.stick(0, 0);
          else { const inp = K.bestInput(me, T); B.stick(inp.steer, -inp.throttle); if (inp.drift) B.down(' '); else B.up(' '); } // de goede bot: de lijn en een drift in lange bochten (Spatie)
        }
        if (sp.phase === 'race' || sp.phase === 'finish') {
          m.frames++;
          const step = Math.hypot(me.u - last[0], me.v - last[1]) + 0, v = Math.abs(me.f);
          if (dt > 0 && dt < 0.2 && sp.raceT > 8) { m.gemeten++; if (step / dt > 1.6 * (v + 3)) m.sprong++; if (v > 6 && step < 0.002) m.stil++; }
          m.vmax = Math.max(m.vmax, v);
          const o = sp.karts[1]; const s2 = Math.hypot(o.u - last[2], o.v - last[3]); if (dt > 0 && dt < 0.2 && s2 / dt > 1.6 * (Math.abs(o.f) + 3)) m.sprong++;
        }
        last = [me.u, me.v, sp.karts[1].u, sp.karts[1].v];
        if (sp.phase === 'grid' && sp.lights >= 2 && !gedaan.grid) { gedaan.grid = 1; log('wed-grid', { nr, lights: sp.lights, bord: bord() }); shot(`wed${nr}-grid`); }
        if (sp.phase === 'race' && sp.raceT > 14 && !gedaan.a) { gedaan.a = 1; m.bord.push(bord()); shot(`wed${nr}-race-a`); }
        if (sp.phase === 'race' && sp.raceT > 40 && !gedaan.b && nr === 1) { gedaan.b = 1; m.bord.push(bord()); shot(`wed${nr}-race-b`); }
        if (me.finished && !gedaan.fin) { gedaan.fin = 1; m.bord.push(bord()); shot(`wed${nr}-finish`); }
        if (stopNa != null && sp.phase === 'race' && sp.raceT > stopNa) { log('wed-stop', { nr, raceT: Math.round(sp.raceT * 10) / 10, bord: bord() }); B.stick(0, 0); await B.press('backspace', 150); await sleep(800); break; }
        if ((performance.now() - tStart) / 1000 > 200) throw new Error('de race duurt te lang');
      }
      B.stick(0, 0); B.up(' ');
      const ontvangen = sp.laatste - n0, duur = (performance.now() - tStart) / 1000;
      log('wed-einde', { nr, duur: Math.round(duur), momentopnamenPerS: Math.round(ontvangen / duur * 10) / 10, frames: m.frames, gemeten: m.gemeten, sprong: m.sprong, stil: m.stil, vmax: Math.round(m.vmax * 10) / 10, fasen: m.fasen, bord: m.bord, eigenAf: !!sp.karts[0].finished, ronden: sp.karts[0].lapTimes.length, lap: sp.karts[0].lap, vlag: !!w.coopWedstrijd, kaartNaStop: kaart() });
      return sp;
    };
    const sp1 = await race(1, null);
    await until(() => w.coopWedGast.uitslag, 15000, 'uitslag');
    await sleep(1800);
    log('wed-uitslag', { kaart: kaart(), geldErbij: (w.money || 0) - geld0, msgs: msgs.slice(-4), t: sec() }); shot('wed1-uitslag'); await sleep(500);
    await B.press('j', 150); await sleep(700);
    log('wed-rematch-gevraagd', { nogmaals: !!w.coopWedGast.nogmaals, kaart: kaart() });
    const sp2 = await race(2, stop);
    await sleep(2500);
    log('wed-gestopt', { vrij: !w.coopWedGast.spiegel, vlag: !!w.coopWedstrijd, camera: !!w.cameraOverride, msgs: msgs.slice(-3), t: sec() }); shot('wed2-gestopt');
    w.addMessage = am;
    if (sp2) await sleep(10000);
  },
  // #443: golf tegen elkaar: de gast krijgt Meedoen?, zegt ja (J), speelt zijn zes banen op zijn eigen scherm (de slagen via het debug-handvat van pitchputt.js, op
  // de kracht die de baan vraagt), kijkt naar de stand en de uitslag; in de tweede ronde stopt hij na `stopBaan` banen (Backspace)
  async golfgast({ s = 420, stopBaan = 2 }) {
    const w = W(), B = window.__bot, pp = window.__pitchputt;
    if (CFG.role === 'host' || !B || !pp) { await sleep(s * 1000); return; }
    const P = await import('./js/puttinglogic.js');
    const t0 = performance.now(), sec = () => Math.round((performance.now() - t0) / 100) / 10;
    const kaart = () => { const e = document.querySelector('.wed-kaart'); return e && !e.hidden ? e.innerText.replace(/\s+/g, ' ') : ''; };
    const bord = () => { const e = document.querySelector('.mg-board'); return e && !e.hidden ? e.innerText.replace(/\s+/g, ' ').slice(0, 300) : ''; };
    const msgs = []; const am = w.addMessage; w.addMessage = function (t, ...r) { msgs.push(String(t).slice(0, 90)); return am.call(this, t, ...r); };
    const geld0 = w.money || 0;
    const ronde = async (nr, stopNaBaan) => {
      await until(() => w.coopWedGast && w.coopWedGast.uitn, 150000, 'uitnodiging');
      log('golf-uitnodiging', { nr, tekst: kaart(), t: sec() }); shot(`golf${nr}-uitnodiging`); await sleep(700);
      await B.press('j', 150);
      await until(() => w.coopWedGast.score && pp.state(), 30000, 'start');
      await sleep(1500);
      const G = w.coopWedGast;
      log('golf-start', { nr, holes: pp.holes().length, banen: G.score.banen, venueGast: G.score.v, vlag: !!w.coopWedstrijd, speler: [Math.round(w.player.x), Math.round(w.player.y)], baan1: pp.holes()[0].tee, t: sec() });
      const m = { slagen: 0, bord: [], kaarten: [], wacht: false }; const gedaan = {}; let hole = 0, stopt = false;
      const tStart = performance.now();
      while (G.score && !stopt) {
        const st = pp.state(); if (!st) break;
        if (st.hole !== hole) { m.kaarten.push([hole, st.card.strokes]); hole = st.hole; }
        if (st.phase === 'wacht') { if (!gedaan.w) { gedaan.w = 1; m.wacht = true; m.bord.push(bord()); shot(`golf${nr}-wacht`); } }
        else if (st.phase === 'aim') {
          if (!gedaan.a) { gedaan.a = 1; m.bord.push(bord()); shot(`golf${nr}-baan1`); }
          if (stopNaBaan != null && st.hole >= stopNaBaan) { log('golf-stop', { nr, hole: st.hole, bord: bord() }); await B.press('backspace', 150); await sleep(1500); stopt = true; break; }
          const h = pp.holes()[st.hole], dist = Math.hypot(h.cup.x - st.lie.x, h.cup.y - st.lie.y);
          if (pp.shoot(st.mode === 'putt' ? P.straightPower(dist) : P.powerForCarry(dist))) m.slagen++;
          if (st.hole === 2 && !gedaan.b) { gedaan.b = 1; await sleep(1800); m.bord.push(bord()); shot(`golf${nr}-baan3`); }
        } else if (st.phase === 'holeDone') pp.skip();
        await sleep(250);
        if ((performance.now() - tStart) / 1000 > 300) throw new Error('de ronde duurt te lang');
      }
      log('golf-einde', { nr, slagen: m.slagen, banen: m.kaarten.length + (m.wacht ? 1 : 0), wacht: m.wacht, bord: m.bord, kaarten: m.kaarten, stopt, duur: Math.round((performance.now() - tStart) / 1000), t: sec() });
      return stopt;
    };
    const stopte1 = await ronde(1, null);
    await until(() => w.coopWedGast.uitslag, 400000, 'uitslag');
    await sleep(1800);
    log('golf-uitslag', { kaart: kaart(), geldErbij: (w.money || 0) - geld0, msgs: msgs.slice(-4), t: sec() }); shot('golf1-uitslag'); await sleep(500);
    await B.press('j', 150); await sleep(700);
    log('golf-rematch-gevraagd', { nogmaals: !!w.coopWedGast.nogmaals });
    await ronde(2, stopBaan);
    await sleep(3000);
    log('golf-gestopt', { vrij: !w.coopWedGast.score, vlag: !!w.coopWedstrijd, camera: !!w.cameraOverride, spel: pp.state(), msgs: msgs.slice(-3), t: sec() }); shot('golf2-gestopt');
    w.addMessage = am;
    await sleep(8000);
  },
  // #443 (suite 'wedstrijd'): de host in Electron rijdt een race tegen twee headless gasten (testbank.mjs wedBot): E bij de kassa, de uitnodiging, de race
  // met een bot op de toetsen, de uitslag en de beloning, een rematch (J) die de host na 18 s stopt (Backspace)
  async wedhost({ s = 230 }) {
    if (CFG.role !== 'host') { await sleep(s * 1000); return; }
    const w = W(), B = window.__bot, kb = window.__kartbaan, p = w.player;
    const K = await import('./js/kartrace.js'), T = (await import('./js/kartbaanspoor.js')).KARTBAAN_TRACK;
    if (!kb) { log('wedhost-geen-kartbaan'); await sleep(s * 1000); return; }
    const t0 = performance.now(), sec = () => Math.round((performance.now() - t0) / 100) / 10;
    const raf = () => new Promise((r) => requestAnimationFrame(r));
    const kaart = () => { const e = document.querySelector('.wed-kaart'); return e && !e.hidden ? e.innerText.replace(/\s+/g, ' ') : ''; };
    const bord = () => { const e = document.querySelector('.mg-board'); return e && !e.hidden ? e.innerText.replace(/\s+/g, ' ').slice(0, 420) : ''; };
    const keys = {}; const orig = w.input.isDown.bind(w.input); w.input.isDown = (k) => (k in keys ? keys[k] : orig(k));
    const msgs = []; const am = w.addMessage; w.addMessage = function (t, ...r) { msgs.push(String(t).slice(0, 90)); return am.call(this, t, ...r); };
    const spot = kb.spot();
    p.x = spot.x; p.y = spot.y; p.vx = 0; p.vy = 0;
    await sleep(9000); // de gasten komen mee (de band), de tegels laden
    log('wedhost-kassa', { gasten: (w.coopRoster || []).filter((x) => x.slot > 0).length, afstand: Math.round(Math.hypot(w.companion.x - p.x, w.companion.y - p.y)), t: sec() }); shot('wedhost-kassa');
    const geld0 = w.money || 0;
    const race = async (nr, stopNa) => {
      for (let i = 0; i < 4 && !(w.coopNet.wed && w.coopNet.wed.u); i++) { await B.press('e', 150); await sleep(900); }
      await sleep(1200); log('wedhost-uitnodiging', { nr, kaart: kaart(), wed: !!(w.coopNet.wed && w.coopNet.wed.u), t: sec() }); await sleep(800); shot(`wedhost${nr}-uitnodiging`);
      for (let i = 0; i < 160 && !kb.online(); i++) await sleep(150);
      if (!kb.online()) { log('wedhost-geen-start', { nr, msgs: msgs.slice(-3) }); return null; }
      const tStart = performance.now(), m = { frames: 0, fasen: [], bord: [], gast: [], tot: 0 }; const gedaan = {}; let acc = 0, fase = '';
      log('wedhost-start', { nr, online: kb.online(), karts: [0, 1, 2, 3].map((i) => kb.kart(i).name), companionVast: !!w.companion.coopWedstrijd, t: sec() });
      while (kb.online()) {
        await raf(); m.frames++;
        const me = kb.kart(0), st = kb.state(); if (!st) break;
        if (st.phase !== fase) { fase = st.phase; m.fasen.push([fase, Math.round(st.raceT * 10) / 10, sec()]); }
        const inp = st.phase === 'race' && !me.finished ? K.aiInput(me, T, { skill: 0.9, others: [0, 1, 2, 3].map((i) => kb.kart(i)), dt: 0.05 }) : { throttle: 0, steer: 0, drift: false };
        acc += Math.abs(inp.steer); const druk = acc >= 1; if (druk) acc -= 1; // stuurt met de toetsen: A of D in een deel van de beelden
        keys.w = inp.throttle > 0.15; keys.s = inp.throttle < -0.15; keys.d = druk && inp.steer > 0; keys.a = druk && inp.steer < 0; keys.arrowup = false; keys.arrowdown = false; keys.arrowleft = false; keys.arrowright = false; keys[' '] = false;
        if (st.phase === 'grid' && st.lights >= 2 && !gedaan.g) { gedaan.g = 1; m.bord.push(bord()); shot(`wedhost${nr}-grid`); }
        if (st.phase === 'race' && st.raceT > 14 && !gedaan.a) { gedaan.a = 1; m.bord.push(bord()); shot(`wedhost${nr}-race-a`); }
        if (st.phase === 'race' && st.raceT > 45 && !gedaan.b && nr === 1) { gedaan.b = 1; m.bord.push(bord()); m.gast = st.karts.map((k) => [k.name, Math.round(k.prog), !!k.finished, Math.round(k.f)]); shot(`wedhost${nr}-race-b`); }
        if (me.finished && !gedaan.f) { gedaan.f = 1; m.bord.push(bord()); shot(`wedhost${nr}-finish`); }
        if (stopNa != null && st.phase === 'race' && st.raceT > stopNa) { for (const k of Object.keys(keys)) keys[k] = false; log('wedhost-stop', { nr, raceT: Math.round(st.raceT * 10) / 10, bord: bord() }); await B.press('backspace', 150); await sleep(1500); break; }
        if ((performance.now() - tStart) / 1000 > 230) throw new Error('de race duurt te lang');
      }
      for (const k of Object.keys(keys)) delete keys[k];
      log('wedhost-einde', { nr, duur: Math.round((performance.now() - tStart) / 1000), frames: m.frames, fasen: m.fasen, bord: m.bord, gast: m.gast, online: kb.online(), camera: !!w.cameraOverride, t: sec() });
    };
    await race(1, null);
    await sleep(2500);
    const wed = w.coopNet.wed; log('wedhost-uitslag', { kaart: kaart(), geldErbij: (w.money || 0) - geld0, msgs: msgs.slice(-4), rijen: wed && wed.uitslag ? wed.uitslag.rijen : null, jij: wed && wed.uitslag ? wed.uitslag.jij : null, lichamenVrij: !w.companion.coopWedstrijd && !Object.values(w.coopFigures || {}).some((f) => f.coopWedstrijd), t: sec() }); shot('wedhost1-uitslag');
    for (let i = 0; i < 40 && !Object.keys(wed.opnieuw || {}).length; i++) await sleep(250);
    log('wedhost-rematch-verzoek', { willen: Object.keys(wed.opnieuw || {}), kaart: kaart(), msgs: msgs.slice(-3) });
    await B.press('j', 150); await sleep(600);
    await race(2, 18);
    await sleep(3000);
    log('wedhost-gestopt', { online: kb.online(), vrij: !w.companion.coopWedstrijd, camera: !!w.cameraOverride, msgs: msgs.slice(-3), geldTotaal: (w.money || 0) - geld0, t: sec() }); shot('wedhost2-gestopt');
    w.addMessage = am; w.input.isDown = orig;
  },
  // #434: wat de gast ziet van wie er meerijdt, en het wapen en de aanval van de gastheer; camera naar het voertuig of de gastheer
  async zit({ s = 8, naam = 'zit', kijk = 'zelf', pitch = null }) {
    const w = W();
    if (CFG.role === 'host') { await sleep(s * 1000); return; }
    await sleep(s * 1000 / 2);
    if (pitch != null) { // de camera kijkt schuin omlaag, zodat de zitters in beeld komen
      const S = await import('./js/scene3d.js'), cam = S.getCamera(), m = w.input.mouse, was = m.locked; m.locked = true;
      const hoek = () => { const p = w.player, dx = cam.position.x - p.x, dz = cam.position.z - p.y, dy = cam.position.y - ((p.gz || 0) + 1.3); return Math.atan2(dy, Math.hypot(dx, dz)) * 180 / Math.PI; };
      for (let i = 0; i < 80 && Math.abs(hoek() - pitch) > 3; i++) { window.dispatchEvent(new MouseEvent('mousemove', { movementX: 0, movementY: hoek() < pitch ? 12 : -12, clientX: 400, clientY: 300 })); await sleep(50); }
      m.locked = was; await sleep(400);
    }
    const c = w.companion; if (c && kijk === 'host') w.camYaw = Math.atan2(c.y - w.player.y, c.x - w.player.x);
    await sleep(s * 1000 / 2);
    // de tijdlijn schuift onder belasting op: wacht op de staat die dit beeld moet laten zien in plaats van op de klok
    if (naam === 'auto') for (let i = 0; i < 80 && !(w.coopZitters || []).some((z) => z.stoel >= 1); i++) await sleep(250);
    if (naam === 'fiets') for (let i = 0; i < 120 && !(w.coopZitters || []).some((z) => z.stoel === 0); i++) await sleep(250);
    const guns = []; { const SC = (await import('./js/scene3d.js')).getScene(); if (SC) SC.traverse((o) => { if (o.userData && o.userData.gunKey) guns.push(o.userData.gunKey); }); } // modellen met een wapen in de hand
    const fietsen = []; { const SC = (await import('./js/scene3d.js')).getScene(); if (SC) SC.traverse((o) => { if (o.userData && o.userData.riderLegs && o.userData.wheels) fietsen.push([o, o.userData.pedalPhase || 0]); }); await sleep(350); } // de trappers van de fietsen in beeld
    const pedaal = fietsen.map(([o, p0]) => Math.abs((o.userData.pedalPhase || 0) - p0) > 0.05);
    log(naam, { guns, pedaal, zitters: (w.coopZitters || []).map((z) => [z.slot, z.voertuig, z.stoel, z.bestuurder]), dbg: w.coopZittersDbg ?? null, inVoertuig: !!w.coopInVoertuig, wapen: c ? c.coopWapen || '' : null, fx: c && c.coopFx ? c.coopFx.type : null, hostZichtbaar: c ? c.coopVoertuig : null });
    for (let i = 0; i < (kijk === 'host' ? 4 : 1); i++) { shot(kijk === 'host' ? naam + '-' + i : naam); await sleep(350); } // bij een aanval meer beelden vlak na elkaar
    await sleep(600);
  },
  // samen spelen (#388): de gast rent van de gastheer weg (ver voorbij de oude lijn van 38 m) en wordt na de waarschuwing bij de groep gezet;
  // of de gast loopt door terwijl het spel van de gastheer op pauze staat
  async gastloop({ s = 30, naam = 'gastloop', rennen = true }) {
    const B = window.__bot, w = W();
    if (CFG.role === 'host' || !B) { await sleep(s * 1000); return; }
    const afstand = () => Math.hypot(w.player.x - w.companion.x, w.player.y - w.companion.y);
    const p0 = [w.player.x, w.player.y];
    let max = 0; const end = performance.now() + s * 1000;
    if (rennen) B.down('shift');
    let hoek = -Math.PI / 2, last = [w.player.x, w.player.y], lastT = performance.now(); B.stick(Math.cos(hoek), Math.sin(hoek));
    while (performance.now() < end) { // staat de gast tegen een gebouw of water, dan draait hij 70 graden door (de wereld verandert)
      max = Math.max(max, afstand()); await sleep(100);
      if (performance.now() - lastT > 1500) { if (Math.hypot(w.player.x - last[0], w.player.y - last[1]) < 3) { hoek += 1.2; B.stick(Math.cos(hoek), Math.sin(hoek)); } last = [w.player.x, w.player.y]; lastT = performance.now(); }
    }
    B.stick(0, 0); if (rennen) B.up('shift');
    log(naam, { max: Math.round(max), einde: Math.round(afstand()), verplaatst: Math.round(Math.hypot(w.player.x - p0[0], w.player.y - p0[1])), pauzeHost: !!(w.coopScene && w.coopScene.pauze) });
  },
  // spelen: de eigen figuur loopt een rondje met de stick; kijk of de host hem volgt
  async loop({ s = 12 }) {
    const B = window.__bot; if (!B) { await sleep(s * 1000); return; }
    const x0 = W().player.x, y0 = W().player.y;
    const end = performance.now() + s * 1000; let k = 0;
    while (performance.now() < end) { const a = (k++ / 20) * Math.PI * 2 / 3; B.stick(Math.cos(a), Math.sin(a)); await sleep(100); }
    B.stick(0, 0);
    log('gelopen', { van: [Math.round(x0), Math.round(y0)], naar: [Math.round(W().player.x), Math.round(W().player.y)] });
  },
  // samen spelen, spelers uit elkaar (#429): twee figuren lopen 500 m en ver weg (Delfzijl) los van de gastheer; de gastheer laadt en bevolkt de wereld
  // rond hen (coopfoci.js), zet ze niet terug, en meet beeldsnelheid, tegels en geheugen met en zonder die extra foci
  async uitelkaar({ s = 20 }) {
    if (CFG.role !== 'host') { await sleep((s * 2 + 70) * 1000); return; }
    const Co = await imp('companion'), Net = await imp('coopnet'), Wd = await imp('coopworld'), w = W(), map = w.map, p = w.player;
    const figs = Object.values(w.coopFigures || {}).filter((f) => f.slot >= 2);
    log('uitelkaar-start', { slots: figs.map((f) => f.slot), host: [Math.round(p.x), Math.round(p.y)] });
    if (figs.length < 2) return;
    const fps = (ms) => new Promise((res) => { let n = 0; const t0 = performance.now(); const f = () => { n++; const d = performance.now() - t0; if (d >= ms) res(Math.round(n / (d / 1000) * 10) / 10); else requestAnimationFrame(f); }; requestAnimationFrame(f); });
    const heap = () => Math.round((performance.memory ? performance.memory.usedJSHeapSize : 0) / 1e6);
    const stand = () => ({ tegels: map.resident ? map.resident.size : null, tegelMB: map.store ? Math.round(map.store.residentBytes / 1e5) / 10 : null, heapMB: heap(), voertuigen: w.vehicles.length, voetgangers: w.pedestrians.length, dieren: (w.wildlife || []).length, foci: w.coopFoci ? w.coopFoci.length : 1 });
    await sleep(2000);
    const basis = { fps: await fps(5000), ...stand() }; log('uitelkaar-basis', basis);
    // een droge plek bij een weg in de buurt van het doel; wacht tot de wereld daar geladen is
    const plaats = async (f, doel) => {
      f.x = doel[0]; f.y = doel[1]; f.vx = 0; f.vy = 0; f.verTijd = 0; f.vastTijd = 0; f.gz = 0; f.input = null;
      const t0 = performance.now(); let geladenNa = null;
      while (performance.now() - t0 < 40000) { if (Net.tegelGeladen(w, f.x, f.y) && w.coopFoci) { geladenNa = Math.round((performance.now() - t0) / 100) / 10; break; } await sleep(200); }
      for (let k = 0; k < 8; k++) { await sleep(250); const info = w.coopFociInfo; log('uitelkaar-dbg', { slot: f.slot, x: Math.round(f.x), y: Math.round(f.y), wacht: !!f.wacht, verTijd: f.verTijd, los: Net.losVoor(w, f.slot, f.x, f.y), geladen: Net.tegelGeladen(w, f.x, f.y), bediend: info ? [...info.bediend] : null, buiten: info ? [...info.buiten] : null, foci: info ? info.foci.map((q) => [Math.round(q.x), Math.round(q.y), q.slots.join('+')]) : null }); }
      let m = [f.x, f.y];
      try { const rd = map.roadsNear(f.x, f.y, 600).filter((r) => r.cat !== 'foot' && r.cat !== 'cycle' && r.width >= 3); if (rd.length) m = rd[0].pts[Math.floor(rd[0].pts.length / 2)]; } catch (e) { /* geen wegen */ }
      let gezet = false;
      for (let r = 0; r < 120 && !gezet; r += 6) for (let k = 0; k < 8 && !gezet; k++) { const x = m[0] + Math.cos(k * Math.PI / 4) * r, y = m[1] + Math.sin(k * Math.PI / 4) * r; if (Co.figuurVrij(x, y, w)) { f.x = x; f.y = y; gezet = true; } }
      f.vastTijd = 0; f.verTijd = 0;
      return { geladenNa, gezet, op: [Math.round(f.x), Math.round(f.y)], afstandHost: Math.round(Math.hypot(f.x - p.x, f.y - p.y)) };
    };
    const [a, b] = figs;
    log('uitelkaar-a', { slot: a.slot, ...await plaats(a, [p.x + 500, p.y]) });
    log('uitelkaar-b', { slot: b.slot, ...await plaats(b, [23100, -12200]) }); // Delfzijl: de brug Midscheeps
    const rondom = (f) => ({ voertuigen: w.vehicles.filter((v) => Math.hypot(v.x - f.x, v.y - f.y) <= 150 && !v.wrecked).length, voetgangers: w.pedestrians.filter((q) => Math.hypot(q.x - f.x, q.y - f.y) <= 70).length, dieren: (w.wildlife || []).filter((q) => Math.hypot(q.x - f.x, q.y - f.y) <= 150).length });
    try { // de bevolkingsroutines los aanroepen: ze horen verkeer rond de groep te zetten
      const V = await imp('vehicle'), fa = { x: a.x, y: a.y }, nabij = () => w.vehicles.filter((v) => Math.hypot(v.x - fa.x, v.y - fa.y) <= 170).length;
      const v0 = nabij(); V.manageTrafficPopulation(w, { target: 12, spawnMin: 12, focus: fa });
      log('uitelkaar-dbg-verkeer', { voor: v0, na: nabij(), wegen: map.roadsNear(fa.x, fa.y, 170).length, foci: w.coopFoci ? w.coopFoci.length : 1 });
    } catch (e) { log('uitelkaar-dbg-verkeer', { fout: String(e && e.stack || e) }); }
    const t0 = performance.now(); let minA = 0, minB = 0, teruggezet = false;
    const ax = a.x, ay = a.y, bx = b.x, by = b.y;
    for (let i = 0; i < s; i++) {
      await sleep(1000);
      if (Math.hypot(a.x - p.x, a.y - p.y) < 60 || Math.hypot(b.x - p.x, b.y - p.y) < 60) teruggezet = true;
      const ra = rondom(a), rb = rondom(b);
      minA = i ? Math.min(minA, ra.voertuigen + ra.voetgangers) : ra.voertuigen + ra.voetgangers; minB = i ? Math.min(minB, rb.voertuigen + rb.voetgangers) : rb.voertuigen + rb.voetgangers;
      if (i % 5 === 4) log('uitelkaar-sample', { t: Math.round((performance.now() - t0) / 1000), a: ra, b: rb, ...stand(), wachtA: !!a.wacht, wachtB: !!b.wacht });
    }
    const ents = Wd.verzamelEntiteiten(w, [p, a, b]);
    const dichtbij = (f) => ents.filter((e) => Math.hypot(e.x - f.x, e.z - f.y) <= 150).length;
    log('uitelkaar-meet', { s, teruggezet, afA: Math.round(Math.hypot(a.x - ax, a.y - ay)), afB: Math.round(Math.hypot(b.x - bx, b.y - by)), minA, minB, snapshot: ents.length, snapshotRondA: dichtbij(a), snapshotRondB: dichtbij(b), snapshotRondHost: ents.filter((e) => Math.hypot(e.x - p.x, e.z - p.y) <= 150).length, fociN: w.coopFoci ? w.coopFoci.length : 1, rondA: rondom(a), rondB: rondom(b) });
    const meet = { fps: await fps(5000), ...stand() }; log('uitelkaar-last', meet);
    // B: bij de groep komen
    log('uitelkaar-bijgroep', { gelukt: Net.bijGroepHost(w, a.slot), afstand: Math.round(Math.hypot(a.x - p.x, a.y - p.y)) });
    // beide spelers lopen terug naar de gastheer: de extra foci verdwijnen
    b.x = p.x + 3; b.y = p.y; a.x = p.x - 3; a.y = p.y;
    await sleep(2500);
    log('uitelkaar-uit', { bTerugNa: 0, fociN: w.coopFoci ? w.coopFoci.length : 1 });
    await sleep(2000);
    log('uitelkaar-na', { fps: await fps(5000), ...stand() });
  },
  // samen spelen (#434): twee gasten (headless, plek 1 en 2) stappen als bestuurder in een geparkeerde auto naast hen en rijden; de host ziet ze zitten,
  // een voetganger en een getuige voor de auto geven de gast een gezocht-niveau (niet de host), de politie jaagt op hem en pakt hem (boete bij de gast)
  async bestuur({ s = 60 }) {
    if (CFG.role !== 'host') { await sleep((s + 10) * 1000); return; }
    const V = await imp('vehicle'), Pd = await imp('pedestrians'), Zt = await imp('coopzitten3d'), w = W(), p = w.player;
    const hostWanted0 = w.wanted | 0;
    const gasten = [{ naam: 'tessa', slot: 1, l: w.companion }, ...Object.values(w.coopFigures || {}).filter((f) => f.slot >= 2).map((f) => ({ naam: 'fig' + f.slot, slot: f.slot, l: f }))];
    log('bestuur-start', { gasten: gasten.map((g) => [g.naam, g.slot, !!g.l]), remote: !!(w.coop && w.coop.remote), host: [Math.round(p.x), Math.round(p.y)] });
    // een geparkeerde auto naast elke gast; een derde auto en een helikopter bij de eerste, voor de weigeringen
    const maak = (x, y, extra = {}) => { const v = new V.Vehicle(x, y, 0, V.MODELS[0]); v.parked = true; Object.assign(v, extra); w.vehicles.push(v); return v; };
    const auto = {};
    for (const g of gasten) { g.l.x = g.slot === 1 ? p.x + 14 : p.x - 30; g.l.y = p.y - 6; /* twee groepjes ver uit elkaar, zodat hun auto's de politie niet in de weg staan */ g.l.vx = 0; g.l.vy = 0; auto[g.slot] = maak(g.l.x + 2.4, g.l.y); }
    const heli = maak(p.x + 6, p.y + 14, { isHeli: true, onGround: true });
    await sleep(1500);
    const t0 = performance.now(), sec = () => Math.round((performance.now() - t0) / 100) / 10;
    let gevolgd = null, politie0 = 0, maxPolitie = 0, peds = 0, gepakt = 0; const berichten = [];
    const am = w.addMessage; w.addMessage = function (t, ...r) { try { if (r[1] && r[1].kind === 'politie') berichten.push([sec(), String(t).slice(0, 60), w.wanted | 0]); } catch (e) { /* alleen meten */ } return am.call(this, t, ...r); };
    const orig = w.coopGepakt; if (orig) w.coopGepakt = (slot, lvl) => { gepakt++; log('bestuur-gepakt', { t: sec(), slot, lvl }); return orig(slot, lvl); };
    const meet = (extra = {}) => {
      const rij = {}; for (const g of gasten) { const v = auto[g.slot]; rij[g.slot] = { x: Math.round(v.x), y: Math.round(v.y), sp: Math.round((v.speed || 0) * 10) / 10, drv: v.driver, b: v.coopBestuurder ?? null, hp: Math.round(v.health), hb: !!v.handbrake, inV: !!(g.l.inVehicle || g.l.inVeh), bt: !!g.l.coopBestuurt }; }
      const dg = gasten.find((g) => g.slot === w.coopDoelwit), a = dg ? (dg.l.inVehicle || dg.l.inVeh || dg.l) : auto[1], cops = w.vehicles.filter((v) => v.isPolice && !v.wrecked && !v.hijacked), dmin = cops.length ? Math.min(...cops.map((v) => Math.hypot(v.x - a.x, v.y - a.y))) : null;
      return { t: sec(), rij, wanted: w.wanted | 0, coopWanted: { ...(w.coopWanted || {}) }, doel: w.coopDoelwit, cops: cops.length, copMin: dmin == null ? null : Math.round(dmin), zitters: Zt.aantalZitters(), hostIn: !!p.inVehicle, ...extra };
    };
    // de host kijkt mee: 9 m achter de auto van Tessa, zodat de schermafbeeldingen de bestuurder in de auto laten zien
    const volg = setInterval(() => { const a = auto[1]; if (!a || !(a.driver === 'player')) return; p.x = a.x - Math.cos(a.angle) * 9; p.y = a.y - Math.sin(a.angle) * 9; p.vx = 0; p.vy = 0; w.camYaw = a.angle; }, 200);
    // een voetganger vooruit en een getuige ernaast, zodat de auto van Tessa iemand aanrijdt (en iemand het ziet)
    const lokaas = setInterval(() => {
      const a = auto[1]; if (!a || a.driver !== 'player' || Math.abs(a.speed) < 4 || peds >= 6) return;
      const hx = Math.cos(a.angle), hy = Math.sin(a.angle);
      const maakPed = (d, zij) => { const q = new Pd.Pedestrian(a.x + hx * d - hy * zij, a.y + hy * d + hx * zij, 0); q.state = 'idle'; w.pedestrians.push(q); peds++; return q; };
      if (!w.pedestrians.some((q) => !q.isCop && Math.hypot(q.x - (a.x + hx * 14), q.y - (a.y + hy * 14)) < 6)) { maakPed(14, 0); maakPed(16, 9); }
    }, 700);
    let genomen = {};
    const shots = [];
    const eind = performance.now() + s * 1000;
    while (performance.now() < eind) {
      // met een ster blijft een auto die stilstaat voor de politie een tijd ongemoeid (zoals bij de host); drie sterren houden hem erop zodat de politie komt en pakt
      if (sec() > 6 && sec() < 85 && !gepakt) for (const g of gasten) if (((w.coopWanted || {})[g.slot] | 0) < 3 && ((w.coopWanted || {})[g.slot] | 0) > 0) w.coopWanted[g.slot] = 3;
      const m = meet();
      log('bestuur-sample', m);
      if (!genomen.instap && auto[1].driver === 'player' && auto[1].coopBestuurder === 1) { genomen.instap = true; const a = auto[1]; p.x = a.x - 3.2; p.y = a.y - 9; w.camYaw = Math.PI / 2; await sleep(700); shot('bestuur-instap'); log('bestuur-instap', meet()); }
      if (!genomen.rijdt && auto[1].driver === 'player' && Math.abs(auto[1].speed) > 8) { genomen.rijdt = true; await sleep(500); shot('bestuur-rijdt'); log('bestuur-rijdt', meet()); }
      if (!genomen.gezocht && (w.coopWanted || {})[1] > 0) { genomen.gezocht = true; shot('bestuur-gezocht'); log('bestuur-gezocht', meet()); }
      if (!genomen.politie && (m.cops > 0) && auto[1].driver === 'player') { genomen.politie = true; await sleep(800); shot('bestuur-politie'); log('bestuur-politie', meet()); }
      if (gepakt && !genomen.gepakt) { genomen.gepakt = true; await sleep(600); shot('bestuur-gepakt'); log('bestuur-na-gepakt', meet()); }
      maxPolitie = Math.max(maxPolitie, m.cops);
      await sleep(1000);
    }
    clearInterval(volg); clearInterval(lokaas);
    w.addMessage = am;
    log('bestuur-eind', { ...meet(), berichten, gepakt, maxPolitie, peds, hostWanted0, heli: { driver: heli.driver, b: heli.coopBestuurder ?? null }, killed: (w.stats && w.stats.pedKills) | 0 });
  },
  // #525: een gast rijdt mee en stapt weer uit, van instappen tot uitstappen, met de echte koppeling, de echte haken van
  // main.js en de echte Player-methoden. De gastheer zet een vrije auto naast de gast; de headless gast drukt E (in),
  // rijdt een stuk en drukt E (uit). Na elke stap: geen jserror, geen NaN in een positie, een lege rijdersregel na het
  // uitstappen en de gast naast de deur van zijn stoel in plaats van in de auto.
  // De pure variant zonder Electron staat in scripts/coopmeerijden_test.mjs.
  async meerijden({ s = 60 }) {
    if (CFG.role !== 'host') { await sleep((s + 10) * 1000); return; }
    const V = await imp('vehicle'), D = await imp('vehicledoors'), w = W();
    const fig = (w.coopFigures || {})[1];
    if (!fig) { log('meerijden-geen-gast', { figuren: Object.keys(w.coopFigures || {}) }); await sleep(s * 1000); return; }
    // een vrije auto naast de gast; hij staat stil en is van niemand
    const model = V.TRAFFIC_MODELS().find((m) => m.name === 'sedan') || V.TRAFFIC_MODELS()[0];
    const auto = new V.Vehicle(fig.x + 2.6, fig.y, 0.4, model);
    auto.parked = true;
    w.vehicles.push(auto);
    await sleep(800);
    const num = (x) => (Number.isFinite(x) ? Math.round(x * 100) / 100 : String(x));
    const eindig = () => {
      const velden = { gx: fig.x, gy: fig.y, gz: fig.gz, ghoek: fig.angle, vx: auto.x, vy: auto.y, vhoek: auto.angle, vsnelheid: auto.speed || 0 };
      const slecht = Object.entries(velden).filter(([, v]) => !Number.isFinite(v)).map(([k, v]) => k + '=' + v);
      for (const r of Object.values(w.coopRijders || {})) if (!Number.isFinite(r.proxy.x) || !Number.isFinite(r.proxy.y)) slecht.push('proxy(' + r.slot + ')=' + r.proxy.x + ',' + r.proxy.y);
      return slecht;
    };
    const meet = (fase) => {
      const r = (w.coopRijders || {})[1] || null;
      const uit = D.uitstapPunt(auto, 'bestuurder');
      const off = auto.halfWid + 0.7, nx = -Math.sin(auto.angle), ny = Math.cos(auto.angle);
      const dx = uit ? auto.x + nx * off * uit.kant + Math.cos(auto.angle) * uit.langs : auto.x;
      const dy = uit ? auto.y + ny * off * uit.kant + Math.sin(auto.angle) * uit.langs : auto.y;
      return {
        fase, t: Math.round(performance.now() / 100) / 10,
        rijders: Object.keys(w.coopRijders || {}).map(Number), regel: !!r, inVeh: !!fig.inVeh, bestuurt: !!fig.coopBestuurt, voertuig: !!fig.coopVoertuig,
        drv: auto.driver ?? null, b: auto.coopBestuurder ?? null, snelheid: Math.round((auto.speed || 0) * 10) / 10,
        fig: [num(fig.x), num(fig.y)], auto: [num(auto.x), num(auto.y)],
        deur: [num(dx), num(dy)], deurAfstand: Math.round(Math.hypot(fig.x - dx, fig.y - dy) * 100) / 100, uitAfstand: Math.round(Math.hypot(fig.x - auto.x, fig.y - auto.y) * 100) / 100,
        halfWid: auto.halfWid, gz: num(fig.gz), z: num(auto.z || 0), nan: eindig(),
      };
    };
    log('meerijden-auto', { id: auto.id, fig: [num(fig.x), num(fig.y)], auto: [num(auto.x), num(auto.y)], model: model.name });
    const t0 = performance.now(), sec = () => Math.round((performance.now() - t0) / 100) / 10;
    let ingestapt = false, gereden = 0, uitgestapt = false, p0 = null;
    const reeks = [];
    while (performance.now() - t0 < s * 1000) {
      const m = meet('meten'); reeks.push(m); log('meerijden-sample', m);
      if (!ingestapt && m.regel && m.inVeh && m.bestuurt) { ingestapt = true; p0 = [auto.x, auto.y]; log('meerijden-in', m); shot('meerijden-in'); }
      if (ingestapt && p0 && !uitgestapt) gereden = Math.max(gereden, Math.hypot(auto.x - p0[0], auto.y - p0[1]));
      if (ingestapt && !uitgestapt && !m.inVeh && !m.regel && m.deurAfstand < 1) { uitgestapt = true; log('meerijden-uit', { ...m, gereden: Math.round(gereden * 10) / 10 }); shot('meerijden-uit'); }
      if (uitgestapt && sec() > 12) break;
      await sleep(500);
    }
    const eind = meet('eind');
    log('meerijden-eind', { ...eind, ingestapt, uitgestapt, gereden: Math.round(gereden * 10) / 10, nanSamples: reeks.filter((m) => m.nan.length).length, samples: reeks.length });
  },
  // samen spelen (#366): de figuren van plek 2 en hoger lopen op de echte wereld tegen een gebouw en een gracht aan en dwalen weg:
  // nooit in een gebouw of in het water, en te ver weg wordt na een paar seconden bij de groep gezet (stepFigures/bandFiguren in coopnet.js)
  async figuren({ s = 10 }) {
    if (CFG.role !== 'host') { await sleep((3 * s + 6) * 1000); return; }
    const Co = await imp('companion'), U = await imp('util'), w = W(), map = w.map, p = w.player;
    const figs = Object.values(w.coopFigures || {}).filter((f) => f.slot >= 2);
    log('figuren-start', { slots: figs.map((f) => f.slot), host: [Math.round(p.x), Math.round(p.y)] });
    if (!figs.length) return;
    const stuur = (f, dx, dy) => { const d = Math.hypot(dx, dy) || 1; const inv = { mx: dy / d, my: -dx / d, yaw: 0, buttons: 1 }; Object.defineProperty(f, 'input', { configurable: true, get: () => inv, set: () => {} }); }; // camerahoek 0: wereld-x = -my, wereld-y = mx; de gast zelf stuurt elke 50 ms nul
    const los = (f) => { delete f.input; f.input = null; };
    const vrij = (x, y) => Co.figuurVrij(x, y, w);
    const nat = (x, y) => { try { return !!map.waterNear(x, y, 0.5).length; } catch (e) { return false; } };
    const lijn = (a, b) => { for (let i = 1; i <= 40; i++) { const x = a[0] + (b[0] - a[0]) * i / 40, y = a[1] + (b[1] - a[1]) * i / 40; if (nat(x, y)) return true; } return false; };
    // een gebouw: een droge startplek in een kring om een gebouw bij de gastheer, lopend naar het midden
    const run = async (naam, f, start, doel, sec) => {
      f.x = start[0]; f.y = start[1]; f.vx = 0; f.vy = 0; f.verTijd = 0; f.vastTijd = 0; f.gz = p.gz || 0;
      const x0 = f.x, y0 = f.y; let binnen = 0, inWater = 0, minD = 1e9, maxHost = 0, teruggezet = false; const end = performance.now() + sec * 1000;
      while (performance.now() < end) {
        stuur(f, doel[0] - f.x, doel[1] - f.y); await sleep(100);
        if (!vrij(f.x, f.y)) binnen++;
        if (U.isInWater(map, f.x, f.y)) inWater++;
        minD = Math.min(minD, Math.hypot(doel[0] - f.x, doel[1] - f.y)); maxHost = Math.max(maxHost, Math.hypot(f.x - p.x, f.y - p.y));
      }
      los(f); log(naam, { slot: f.slot, van: [Math.round(x0), Math.round(y0)], naar: [Math.round(f.x), Math.round(f.y)], gelopen: Math.round(Math.hypot(f.x - x0, f.y - y0)), binnen, inWater, minD: Math.round(minD * 10) / 10, maxHost: Math.round(maxHost) });
    };
    const f1 = figs[0], f2 = figs[1] || figs[0];
    // 1. een gebouw
    let gek = null;
    for (const b of map.buildingsNear(p.x, p.y, 60).slice().sort((a, c) => Math.hypot((a.bounds[0] + a.bounds[2]) / 2 - p.x, (a.bounds[1] + a.bounds[3]) / 2 - p.y) - Math.hypot((c.bounds[0] + c.bounds[2]) / 2 - p.x, (c.bounds[1] + c.bounds[3]) / 2 - p.y))) {
      const cx = (b.bounds[0] + b.bounds[2]) / 2, cy = (b.bounds[1] + b.bounds[3]) / 2, R = Math.hypot(b.bounds[2] - b.bounds[0], b.bounds[3] - b.bounds[1]) / 2;
      for (let k = 0; k < 8 && !gek; k++) { const a = k * Math.PI / 4, st = [cx + Math.cos(a) * (R + 7), cy + Math.sin(a) * (R + 7)]; if (vrij(st[0], st[1]) && Math.hypot(st[0] - p.x, st[1] - p.y) < 90) gek = { st, doel: [cx, cy] }; }
      if (gek) break;
    }
    log('figuren-gebouw', { gevonden: !!gek });
    if (gek) await run('figuur-gebouw', f1, gek.st, gek.doel, s);
    // 2. het water: een gracht of vaart bij de gastheer
    let nt = null;
    try {
      for (const poly of map.waterNear(p.x, p.y, 90)) {
        const P = poly.pts, c = [P.reduce((q, v) => q + v[0], 0) / P.length, P.reduce((q, v) => q + v[1], 0) / P.length];
        for (const v of P.filter((_, i) => i % Math.max(1, Math.floor(P.length / 40)) === 0)) {
          const d = Math.hypot(v[0] - c[0], v[1] - c[1]) || 1, st = [v[0] + (v[0] - c[0]) / d * 6, v[1] + (v[1] - c[1]) / d * 6];
          if (vrij(st[0], st[1]) && Math.hypot(st[0] - p.x, st[1] - p.y) < 90 && lijn(st, c)) { nt = { st, doel: c }; break; }
        }
        if (nt) break;
      }
    } catch (e) { log('figuren-water-fout', { msg: String(e && e.message || e) }); }
    log('figuren-water', { gevonden: !!nt });
    if (nt) await run('figuur-water', f2, nt.st, nt.doel, s);
    // 3. wegdwalen: een kleine 60 m van de gastheer en dan rechtdoor weg; na ~110 m en een paar seconden zet de gastheer hem terug
    let weg = null;
    for (let k = 0; k < 8 && !weg; k++) { const a = k * Math.PI / 4, st = [p.x + Math.cos(a) * 60, p.y + Math.sin(a) * 60]; if (vrij(st[0], st[1])) weg = { st, dir: [Math.cos(a), Math.sin(a)] }; }
    if (weg) {
      const f = f1; f.x = weg.st[0]; f.y = weg.st[1]; f.vx = 0; f.vy = 0; f.verTijd = 0; f.vastTijd = 0; f.gz = p.gz || 0;
      let maxD = 0, terug = null; const end = performance.now() + 22000, t0 = performance.now();
      while (performance.now() < end) {
        stuur(f, weg.dir[0], weg.dir[1]); await sleep(100);
        const d = Math.hypot(f.x - p.x, f.y - p.y); maxD = Math.max(maxD, d);
        if (maxD > 100 && d < 8 && !terug) terug = Math.round((performance.now() - t0) / 100) / 10;
      }
      los(f); log('figuur-weg', { maxD: Math.round(maxD), terugNa: terug, eind: Math.round(Math.hypot(f.x - p.x, f.y - p.y)) });
    } else log('figuur-weg', { geenStart: true });
    for (const f of figs) los(f);
  },
  // aanraakbediening (--url-flags=touch=1): met de duim op de stick, eerst half, dan vol, dan rennen met de sprinttoets
  async touch({ s = 12 }) {
    const left = document.querySelector('#touch-ui .t-left');
    const cls = document.documentElement.className;
    if (!left) { log('touch', { ui: false, cls }); await sleep(s * 1000); return; }
    left.setPointerCapture = () => {};
    const ev = (type, x, y) => left.dispatchEvent(new PointerEvent(type, { pointerId: 77, clientX: x, clientY: y, bubbles: true, cancelable: true, pointerType: 'touch', isPrimary: true }));
    const R = (await imp('touchlogic')).STICK_RADIUS || 60;
    log('touch', { ui: true, cls, speelknoppen: [...document.querySelectorAll('#touch-ui .t-btn')].map((b) => b.textContent.trim()).join('|'), radius: R });
    shot('touch-ui');
    ev('pointerdown', 150, 450);
    ev('pointermove', 150 + R * 0.5, 450); await sleep(s * 250);
    log('touch-half', { axis: W().input && W().input.padAxis ? W().input.padAxis.slice() : null });
    ev('pointermove', 150 + R, 450); await sleep(s * 250);
    log('touch-vol', { axis: W().input && W().input.padAxis ? W().input.padAxis.slice() : null });
    ev('pointermove', 150, 450 - R); await sleep(s * 250);
    ev('pointerup', 150, 450); await sleep(s * 250);
    log('touch-los', { axis: W().input && W().input.padAxis ? W().input.padAxis.slice() : null });
  },
  // een ritje: de host zet een voertuig naast zich neer (cheat 'voertuig hier' of een voertuig in de buurt), stapt in en rijdt; Tessa (de gast)
  // stapt via de volg-AI als passagier mee. De gasten kijken: staat Tessa als passagier, rijdt het voertuig mee, stapt ze weer uit?
  async rit({ s = 24 }) {
    if (CFG.role !== 'host') { // Tessa gaat niet meer vanzelf mee (#388): zodra de host in een voertuig zit stapt de gast zelf in met E
      const t0 = performance.now(); let gedrukt = 0, erin = false;
      while (performance.now() - t0 < s * 1000) {
        const p = (W().coopPartners || []).find((q) => q.slot === 0);
        if (p && /voertuig|rijdt/.test(p.status) && !W().coopInVoertuig && !W().companion.inVehicle && window.__bot && gedrukt < 8) { await window.__bot.press('e', 150); gedrukt++; await sleep(1500); } else await sleep(500);
        erin = erin || !!W().coopInVoertuig;
      }
      log('rit-gast', { gedrukt, erin });
      return;
    }
    const w = W(), B = window.__bot;
    let via = '';
    const voorLijst = new Set(w.vehicles || []);
    try {
      const Ch = await imp('cheats');
      const keuzes = Ch.spawnChoices(w) || [];
      const kies = keuzes.find((c) => c.kind === 'car') || keuzes[0];
      const res = kies ? Ch.spawnVehicleHere(kies.id, w) : { ok: false, text: 'geen keuze' };
      log('rit-spawn', { keuzes: keuzes.length, kies: kies && kies.id, res: { ok: res.ok, text: res.text } });
      if (res.ok) via = 'cheat';
    } catch (e) { log('rit-spawn', { fout: String(e.message || e) }); }
    if (!via) {
      const v = (w.vehicles || []).filter((x) => x && !x.isBoat && !x.isHeli && !x.wrecked).sort((a, b) => Math.hypot(a.x - w.player.x, a.y - w.player.y) - Math.hypot(b.x - w.player.x, b.y - w.player.y))[0];
      if (v) { w.player.x = v.x - 2.5; w.player.y = v.y; via = 'dichtstbij'; }
    }
    await sleep(1500);
    const voor = w.player.inVehicle ? 1 : 0;
    // naast het dichtstbijzijnde voertuig gaan staan (de bezorging zet het niet altijd binnen bereik)
    const nieuw = (w.vehicles || []).find((x) => x && !voorLijst.has(x) && !x.wrecked); // het zojuist bezorgde voertuig, anders het dichtstbijzijnde
    const dicht = () => nieuw && (w.vehicles || []).includes(nieuw) ? nieuw : (w.vehicles || []).filter((x) => x && !x.isBoat && !x.isHeli && !x.wrecked && !x.isPolice).sort((a2, b2) => Math.hypot(a2.x - w.player.x, a2.y - w.player.y) - Math.hypot(b2.x - w.player.x, b2.y - w.player.y))[0];
    const v0 = dicht(); log('rit-voertuig', { afstand: v0 ? Math.round(Math.hypot(v0.x - w.player.x, v0.y - w.player.y)) : null, soort: v0 && v0.model ? v0.model.name || v0.model.id || '' : '' });
    for (let i = 0; i < 8 && !w.player.inVehicle; i++) {
      const v = dicht(); if (v && Math.hypot(v.x - w.player.x, v.y - w.player.y) > 3.5) { w.player.x = v.x - Math.cos(v.angle || 0) * 0; w.player.y = v.y + 2.2; }
      await B.press('e', 150); await sleep(900);
    }
    log('rit-in', { via, ingestapt: !!w.player.inVehicle, voor, tessa: !!w.companion.inVehicle });
    const tw = performance.now();
    for (let i = 0; i < 40 && !w.companion.inVehicle; i++) await sleep(300); // Tessa loopt via de volg-AI naar het voertuig
    log('rit-passagier', { tessa: !!w.companion.inVehicle, host: !!w.player.inVehicle, wachtS: Math.round((performance.now() - tw) / 100) / 10 });
    shot('rit-host');
    if (w.player.inVehicle) {
      const x0 = w.player.x, y0 = w.player.y;
      B.stick(0, -1); await sleep(6000); B.stick(0, 0); await sleep(1200);
      log('rit-gereden', { m: Math.round(Math.hypot(w.player.x - x0, w.player.y - y0)), tessa: !!w.companion.inVehicle });
      shot('rit-host-onderweg');
      await B.press('e', 150); await sleep(2500);
      log('rit-uit', { host: !!w.player.inVehicle, tessa: !!w.companion.inVehicle });
    } else await sleep(6000);
  },
  // een filmpje op de host (een korte cutscene): de gast hoort het, ziet de laag met balken en tekst, wacht en loopt daarna weer
  async filmpje({ s = 8 }) {
    if (CFG.role === 'host') {
      const C = await imp('cinematics');
      let ok = null; try { ok = C.playCinematic({ id: 'coop-test', priority: 5, duration: s - 1, letterbox: true, skippable: false, lines: [{ speaker: 'Tammo', text: 'Dit is een proeffilmpje, kijk even mee.' }] }); } catch (e) { ok = 'fout ' + e.message; }
      log('filmpje', { ok, actief: C.isCinematicActive() });
      await sleep(3000); shot('filmpje-host');
      await sleep((s - 3) * 1000);
      log('filmpje-na', { actief: C.isCinematicActive() });
    } else {
      // de fasen van de host duren soms langer dan gepland (een rit): de gast wacht tot het filmpje echt begint
      const w0 = performance.now(); while (!(W().coopScene && W().coopScene.filmpje) && performance.now() - w0 < (s + 12) * 1000) await sleep(200);
      await sleep(1500);
      const x = W();
      log('filmpje-gast', { sc: x.coopScene || null, sceneEl: !!document.getElementById('coop-scene'), input: x.coopNet && x.coopNet.session ? [x.coopNet.session.pendingInput.mx, x.coopNet.session.pendingInput.my] : null });
      shot('filmpje-gast');
      const w1 = performance.now(); while (W().coopScene && W().coopScene.filmpje && performance.now() - w1 < (s + 6) * 1000) await sleep(200);
      await sleep(2500);
      log('filmpje-gast-na', { sc: W().coopScene || null, sceneEl: !!document.getElementById('coop-scene') });
    }
  },
  // de gast verlaat het spel via het menu (zoals een speler)
  async verlaat({ wie = 'gast2' }) {
    if (CFG.name !== wie) { await sleep(6000); return; }
    await openSamen();
    shot('voor-verlaten');
    await act('verbreek');
    await sleep(2500);
    log('verlaten', { coopNet: !!net(), role: W().coopRole || null, money: W().money, pos: W().player ? [Math.round(W().player.x), Math.round(W().player.y)] : null });
    await closeMenu();
  },
  // het pauzemenu open terwijl je samen speelt: ligt het partnerlabel er niet overheen? (alleen een schermafbeelding en een controle)
  async menushot() {
    await openSamen(); await sleep(900);
    // geen permanent label meer (#377): niets van de spelerslijst ligt over het menu; Spelers is een tabblad onder Samen spelen (#434)
    const lijst = document.getElementById('coop-spelers');
    const rail = document.querySelector('#pause-menu [data-of="samen"][data-subtab="spelers"]');
    log('menushot', { chip: true, chipZichtbaar: !!(lijst && getComputedStyle(lijst).display !== 'none') || !!document.querySelector('.coop-chip'), railSpelers: !!rail && !rail.hidden });
    shot('g-pauzemenu');
    await sleep(500); await closeMenu();
  },
  // opnieuw aansluiten na het verlaten, via het pauzemenu en de lobby (dezelfde code), zoals een speler
  async opnieuw() {
    if (net()) { log('opnieuw-al-verbonden', {}); return; }
    // een nieuw spel van de gast zonder opening: na het verlaten speelt zijn eigen verhaal de opening (de gast speelde hem niet, de gastheer wel); een speler wacht of slaat hem over, anders weigert canJoin
    try { const c = await import('/js/cinematics.js'); if (c.isCinematicActive()) { log('opnieuw-opening-over', { id: c.cinematicState().id }); c.skipAllCinematics(); await until(() => !W().cameraOverride && !c.isCinematicActive(), 8000, 'eigen opening overgeslagen'); } } catch (e) { log('opnieuw-opening-fout', { msg: String(e && e.message) }); }
    await openSamen();
    await act('kies-gast');
    const input = await until(() => panel().querySelector('.coop-input'), 5000, 'invoerveld');
    input.value = CFG.code; input.dispatchEvent(new Event('input', { bubbles: true }));
    await act('koppel'); await act('akkoord');
    await until(() => title() === 'Je speelt samen', 60000, 'opnieuw verbonden met de host');
    await sleep(1500);
    await closeMenu();
    log('opnieuw-klaar', { role: W().coopRole || null, slot: net() && net().session ? net().session.slot : null, paused: !!W().paused });
  },
  // de host stopt de sessie via het menu ('Iedereen stoppen')
  async stopHost() {
    if (CFG.role !== 'host') { await sleep(6000); return; }
    await openSamen();
    shot('voor-stoppen');
    await act('verbreek');
    await sleep(2500);
    log('gestopt', { coopNet: !!net(), role: W().coopRole || null });
    await closeMenu();
  },
  // wat gebeurt er met de eigen save tijdens een sessie? Een host bewaart zoals altijd; een gast bewaart alleen zijn beloningen (savegame.js)
  async opgeslagen() {
    const sv = await imp('savegame'); const w = W();
    const hadSave = sv.hasSave(), voor = hadSave ? (sv.readSave() || {}).money : null;
    let ok = null; try { ok = sv.saveGame(w, { toast: false }); } catch (e) { ok = 'fout: ' + e.message; }
    await sleep(300);
    const d = sv.readSave();
    log('save', { role: w.coopRole || null, hadSave, ok, money: w.money, verdiend: w.coopVerdiend || 0, saveMoneyVoor: voor, saveMoney: d ? d.money : null, saveChar: d ? d.character : null });
  },
  // de opening van een nieuw spel samen (#95): de gastheer drukt op Spel starten, alle spelers zien dezelfde scènes
  async opening({ s = 180, skip = false }) {
    const C = await imp('cinematics');
    const B = window.__bot;
    const cineOn = () => cineActive() || C.isCinematicActive();
    const t0o = performance.now(); let eerste = null, gezien = 0, geprobeerd = false, overgeslagen = null;
    if (CFG.role === 'host') {
      // het hek: een tijd lang gebeurt er niets, ook al zijn alle spelers er
      await sleep(7000);
      log('gate-wacht', { cine: cineOn(), paused: !!W().paused, cam: !!W().cameraOverride, knop: !!panel().querySelector('[data-act="start-spel"]') });
      shot('gate-host');
      panel().querySelector('[data-act="start-spel"]').click(); log('spel-gestart', {});
    } else {
      await closeMenu(); // de gast kijkt vanuit het spel mee; hij wacht tot de gastheer start (hij begint niet zelf)
      log('gate-gast', { cine: cineOn(), cam: !!W().cameraOverride, bezig: W().coopCutBezig ?? null });
    }
    const end = performance.now() + s * 1000; let n = 0, laatsteSub = '', uitSinds = null, keuken = 0;
    while (performance.now() < end) {
      const on = cineOn();
      const x = W();
      // de gast telt alleen de scène van de gastheer (zijn eigen start-filmpje telt niet)
      if (on && eerste == null && (CFG.role === 'host' || x.coopCutBezig != null)) { eerste = (performance.now() - t0o) / 1000; log('opening-begin', { na: eerste, cutBezig: x.coopCutBezig ?? null, wachtte: eerste }); }
      if (CFG.role === 'gast' && !net() && eerste != null) { log('opening-weg', { net: false }); break; } // de gastheer stopte: de gast speelt weer zijn eigen spel
      if (on) gezien += 0.25;
      if (on && x.cameraOverride && x.cameraOverride.position && x.cameraOverride.position.z > 300) { if (!keuken) keuken = performance.now(); else if (keuken > 0 && performance.now() - keuken > 4000) { keuken = -1; shot('opening-' + CFG.role + '-keuken'); } } // de keuken (tweede scène) van binnen
      const c = document.getElementById('cine'); const sub = c && c.querySelector('.cine-line') ? c.querySelector('.cine-line').textContent : '';
      if (sub && sub !== laatsteSub) { laatsteSub = sub; log('opening-regel', { sub: sub.slice(0, 60), cam: x.cameraOverride && x.cameraOverride.position ? [Math.round(x.cameraOverride.position.x), Math.round(x.cameraOverride.position.y), Math.round(x.cameraOverride.position.z ?? 0)] : null, bezig: x.coopCutBezig ?? null }); }
      if (on && gezien >= 8 && !geprobeerd) {
        geprobeerd = true; shot('opening-' + CFG.role + '-8s');
        if (CFG.role === 'gast') { // een gast kan niet overslaan: Spatie ingedrukt houden doet niets (de meting loopt intussen door)
          (async () => { if (B) { B.down(' '); await sleep(2200); B.up(' '); } log('gast-probeert-over', { nogActief: cineOn(), bezig: W().coopCutBezig ?? null }); })();
        }
      }
      if (skip && CFG.role === 'host' && on && gezien >= 22 && !overgeslagen) { shot('opening-host-voor-overslaan'); log('host-slaat-over'); await holdSkip(2200); overgeslagen = performance.now(); }
      if (overgeslagen && !cineOn() && performance.now() - overgeslagen > 800) { log('na-overslaan', { cine: cineOn(), cam: !!W().cameraOverride, bezig: W().coopCutBezig ?? null, sceneEl: !!document.getElementById('coop-scene'), paused: !!W().paused }); break; }
      if (CFG.role === 'gast' && skip && geprobeerd && !cineOn()) { log('na-overslaan', { cine: false, cam: !!W().cameraOverride, bezig: W().coopCutBezig ?? null, sceneEl: !!document.getElementById('coop-scene'), paused: !!W().paused }); break; }
      if (on) uitSinds = null; else if (uitSinds == null) uitSinds = performance.now();
      if (!skip && geprobeerd && eerste != null && !on && uitSinds != null && performance.now() - uitSinds > 6000 && gezien > 20) { log('opening-klaar', { cam: !!W().cameraOverride, bezig: W().coopCutBezig ?? null, paused: !!W().paused }); break; }
      await sleep(250);
    }
    log('cut-spoor', { spoor: (W().coopCutSpoor || []).map((r) => [Math.round((r[0] - 1792519000000) / 100) / 10, ...r.slice(1)]) });
    log('opening-einde', { gezien, eerste, cine: cineOn() });
    shot('opening-' + CFG.role + '-einde');
  },
  // een tekstveld neemt alle toetsen en plakken aan (#315): echte toetsaanslagen via het hoofdproces
  async tekstveld() {
    const inp = await until(() => panel().querySelector('.coop-input'), 8000, 'invoerveld');
    // het klembord is van het hele systeem: wat erin stond zetten we na de test terug
    let oud = ''; try { oud = await window.gdeDesktop.clipboard.readText(); } catch (e) { /* geen brug */ }
    inp.focus(); inp.value = ''; inp.dispatchEvent(new Event('input', { bubbles: true }));
    // het klembord vullen via het hoofdproces en teruglezen: het is van het hele systeem en een andere instantie kan er even tussen zitten
    const zetKlembord = async (t) => { for (let i = 0; i < 5; i++) { console.log('[clipboard-set] ' + t); for (let j = 0; j < 8; j++) { await sleep(250); let g = ''; try { g = await window.gdeDesktop.clipboard.readText(); } catch (e) { /* geen brug */ } if (g === t) return true; } } log('klembord-niet-gezet', { gewenst: t }); return false; };
    const send = async (ev) => { console.log('[sendinput] ' + JSON.stringify(ev)); await sleep(60); };
    const typ = async (ch, code) => { await send({ type: 'keyDown', keyCode: code }); await send({ type: 'char', keyCode: ch }); await send({ type: 'keyUp', keyCode: code }); };
    for (const [ch, code] of [['w', 'W'], ['a', 'A'], ['s', 'S'], ['d', 'D'], [' ', 'Space'], ['e', 'E']]) await typ(ch, code);
    for (let i = 0; i < 40 && inp.value !== 'wasd e'; i++) await sleep(250); // onder belasting komen de toetsen soms seconden later aan
    const na = inp.value, pos = W().player ? [W().player.x, W().player.y] : null;
    log('tekstveld-typen', { waarde: na, focus: document.activeElement === inp, pos });
    // plakken met Ctrl+V (het klembord zet het hoofdproces)
    inp.value = ''; inp.dispatchEvent(new Event('input', { bubbles: true }));
    for (let poging = 0; poging < 3 && inp.value !== '127.0.0.1:41234-ABC'; poging++) { // een andere instantie kan het klembord even gebruiken
      inp.value = ''; inp.dispatchEvent(new Event('input', { bubbles: true }));
      await zetKlembord('127.0.0.1:41234-ABC');
      await send({ type: 'keyDown', keyCode: 'V', modifiers: ['control'] }); await send({ type: 'keyUp', keyCode: 'V', modifiers: ['control'] });
      for (let i = 0; i < 16 && inp.value !== '127.0.0.1:41234-ABC'; i++) await sleep(250);
    }
    log('tekstveld-plakken', { waarde: inp.value });
    // rechtermuisknop-menu: Plakken
    inp.value = ''; inp.dispatchEvent(new Event('input', { bubbles: true }));
    await zetKlembord('kamer-xyz');
    const r = inp.getBoundingClientRect();
    await send({ type: 'mouseDown', x: Math.round(r.left + 20), y: Math.round(r.top + r.height / 2), button: 'right', clickCount: 1 });
    await send({ type: 'mouseUp', x: Math.round(r.left + 20), y: Math.round(r.top + r.height / 2), button: 'right', clickCount: 1 });
    for (let i = 0; i < 20 && !document.querySelector('.tfmenu-gde'); i++) await sleep(250); // onder belasting komt een muisgebeurtenis soms seconden later
    const menu = document.querySelector('.tfmenu-gde');
    log('tekstveld-menu', { menu: !!menu, items: menu ? [...menu.querySelectorAll('button')].map((b) => b.textContent).join(',') : '' });
    shot('tekstveld-menu');
    const plak = menu && [...menu.querySelectorAll('button')].find((b) => b.textContent === 'Plakken');
    if (plak) plak.click();
    for (let i = 0; i < 16 && inp.value !== 'kamer-xyz'; i++) await sleep(250);
    if (inp.value !== 'kamer-xyz' && plak) { await zetKlembord('kamer-xyz'); inp.focus(); inp.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true, clientX: r.left + 20, clientY: r.top + 10 })); await sleep(300); const p2 = [...document.querySelectorAll('.tfmenu-gde button')].find((b) => b.textContent === 'Plakken'); if (p2) p2.click(); await sleep(700); log('tekstveld-menu-opnieuw', { waarde: inp.value }); }
    log('tekstveld-menu-plakken', { waarde: inp.value });
    inp.value = ''; inp.dispatchEvent(new Event('input', { bubbles: true }));
    if (oud && oud.indexOf(String.fromCharCode(10)) < 0 && oud.indexOf(String.fromCharCode(13)) < 0) console.log('[clipboard-set] ' + oud); // het klembord van vóór de test terug
  },
  // #291: winkelen door een gast. De host zet zich bij een winkel (de gast staat ernaast), de gast drukt E en koopt met zijn eigen geld;
  // bij een wapenwinkel of autodealer krijgt hij een melding en opent er niets.
  async gastwinkel({ s = 50 }) {
    const w = W(), B = window.__bot;
    const naarWinkel = async (types, naam) => {
      const S = await imp('shops');
      const lijst = (S.getShopsForRender() || []).filter((x) => types.includes(x.type));
      lijst.sort((a, b) => Math.hypot(a.x - w.player.x, a.y - w.player.y) - Math.hypot(b.x - w.player.x, b.y - w.player.y));
      const sh = lijst[0];
      if (!sh) { log('winkel-host', { naam, fout: 'geen winkel van dit soort', types }); return null; }
      w.player.x = sh.x; w.player.y = sh.y + 1.2; w.companion.x = sh.x + 0.8; w.companion.y = sh.y + 1.2; // Tessa (de gast) ernaast
      log('winkel-host', { naam, winkel: sh.name, soort: sh.type, n: lijst.length });
      return sh;
    };
    if (CFG.role === 'host') {
      window.__startPos = { x: w.player.x, y: w.player.y }; // hier begint de rit later weer (open ruimte, geen winkeldeur)
      await sleep(1000);
      await naarWinkel(['super', 'snack', 'kleding', 'tabak', 'kapper'], 'toegestaan');
      await sleep(22000);
      await naarWinkel(['wapens', 'auto', 'fietsen', 'pand'], 'niet-toegestaan');
      await sleep(20000);
      return;
    }
    // de gast
    const SH = await imp('shopui'), SV = await imp('savegame'), S = await imp('shops');
    window.__gastMsgs = window.__gastMsgs || [];
    if (!w.__msgHaak) { const o = w.addMessage.bind(w); w.addMessage = (t, ...a) => { window.__gastMsgs.push(String(t)); return o(t, ...a); }; w.__msgHaak = true; }
    await sleep(6000);
    const money0 = w.money, near = S.nearestShop(w);
    log('winkel-gast-voor', { money: money0, near: near ? near.name + ':' + near.type : null, pos: [Math.round(w.player.x), Math.round(w.player.y)], rol: w.coopRole });
    await B.press('e', 150); await sleep(1500);
    const open = SH.isShopOpen();
    log('winkel-gast-open', { open, tekst: open ? (document.querySelector('#shop-menu') || {}).innerText && document.querySelector('#shop-menu').innerText.slice(0, 160) : '' });
    shot('winkel-gast-open');
    let gekocht = null;
    if (open) {
      const items = [...document.querySelectorAll('#shop-menu .sm-item')].filter((b) => b.getAttribute('aria-disabled') !== 'true');
      log('winkel-gast-items', { n: items.length, eerste: items[0] && items[0].innerText.slice(0, 60) });
      if (items[0]) { items[0].click(); await sleep(500); const buy = document.querySelector('#shop-menu .sm-buy'); if (buy) { buy.click(); await sleep(600); if (SH.isShopOpen() && buy && !buy.disabled) { buy.click(); await sleep(600); } } }
      gekocht = { money: w.money, uitgegeven: money0 - w.money };
      await B.press('escape', 120); await sleep(800);
    }
    const na = { open: SH.isShopOpen(), money: w.money };
    // het geld en de aankoop staan in zijn eigen opgeslagen spel (zijn eigen save, niet die van de host)
    let save = null; try { SV.saveGame(w, { toast: false }); await sleep(300); const d = SV.readSave(); save = d ? { money: d.money, health: d.health } : null; } catch (e) { save = { fout: String(e.message || e) }; }
    log('winkel-gast-na', { ...na, gekocht, save, rol: w.coopRole });
    await sleep(16000 - 0);
    // de wapenwinkel: een melding, geen menu
    await sleep(2000);
    const near2 = S.nearestShop(w); window.__gastMsgs.length = 0;
    await B.press('e', 150); await sleep(1200);
    log('winkel-gast-verboden', { near: near2 ? near2.name + ':' + near2.type : null, open: SH.isShopOpen(), meldingen: window.__gastMsgs.slice(-4) });
    shot('winkel-gast-verboden');
    if (SH.isShopOpen()) { await B.press('escape', 120); await sleep(500); }
  },
  // #291: een rit samen. De host stapt in, Tessa (de gast) rijdt mee; de host geeft het stuur (Y), de gast stuurt, geeft het terug (Y),
  // stapt uit (E) en weer in (E).
  async gastrit({ s = 70 }) {
    const w = W(), B = window.__bot;
    if (CFG.role === 'host') {
      const v0 = (w.vehicles || []).length;
      const S = await imp('shops');
      const winkels = S.getShopsForRender() || [];
      const winkelAfstand = (x, y) => winkels.reduce((m, q) => Math.min(m, Math.hypot(q.x - x, q.y - y)), 1e9);
      const voorLijst = new Set(w.vehicles || []);
      // terug naar het beginpunt (geen winkeldeur in de buurt: E opent daar het menu in plaats van het voertuig) en daar een voertuig bezorgen
      if (window.__startPos) { w.player.x = window.__startPos.x; w.player.y = window.__startPos.y; w.companion.x = w.player.x + 1.2; w.companion.y = w.player.y + 1.2; await sleep(1500); }
      let kies = null, via = '';
      try {
        const Ch = await imp('cheats'); const keuzes = Ch.spawnChoices(w) || [];
        const k = keuzes.find((c) => c.kind === 'car') || keuzes[0];
        const res = k ? Ch.spawnVehicleHere(k.id, w) : { ok: false };
        if (res.ok) { via = 'cheat'; await sleep(1200); kies = (w.vehicles || []).find((x) => x && !voorLijst.has(x) && !x.wrecked) || null; }
      } catch (e) { /* hieronder: bestaand voertuig */ }
      if (!kies) { kies = (w.vehicles || []).filter((x) => x && !x.isBoat && !x.isHeli && !x.isPlane && !x.wrecked && !x.isPolice && !x.isBus && !x.isBike && !x.isScooter && !x.driver).sort((p, q) => Math.hypot(p.x - w.player.x, p.y - w.player.y) - Math.hypot(q.x - w.player.x, q.y - w.player.y))[0] || null; via = kies ? 'bestaand' : ''; if (kies) { w.player.x = kies.x; w.player.y = kies.y + 2.4; w.companion.x = kies.x + 1.2; w.companion.y = kies.y + 2.4; } }
      log('gastrit-voertuig', { via, gevonden: !!kies, winkelAfstand: kies ? Math.round(winkelAfstand(kies.x, kies.y)) : null, afstandHost: kies ? Math.round(Math.hypot(kies.x - w.player.x, kies.y - w.player.y) * 10) / 10 : null });
      await sleep(1500);
      const dicht = () => (kies && (w.vehicles || []).includes(kies) ? kies : (w.vehicles || []).filter((x) => x && !x.isBoat && !x.isHeli && !x.wrecked && !x.isPolice).sort((p, q) => Math.hypot(p.x - w.player.x, p.y - w.player.y) - Math.hypot(q.x - w.player.x, q.y - w.player.y))[0]);
      for (let i = 0; i < 8 && !w.player.inVehicle; i++) { const v = dicht(); if (v && Math.hypot(v.x - w.player.x, v.y - w.player.y) > 3.5) { w.player.x = v.x; w.player.y = v.y + 2.2; w.companion.x = v.x + 1; w.companion.y = v.y + 2.2; } await B.press('e', 150); await sleep(900); }
      for (let i = 0; i < 40 && !w.companion.inVehicle; i++) await sleep(300);
      log('gastrit-host-in', { via, host: !!w.player.inVehicle, tessa: !!w.companion.inVehicle, voertuigen: [v0, (w.vehicles || []).length] });
      shot('gastrit-host-in');
      await sleep(4000);
      const v = w.player.inVehicle;
      // geef het stuur (Y); de host doet zelf niets meer met de stick
      await B.press('y', 120); await sleep(1500);
      log('gastrit-wiel-gegeven', { wielSlot: w.coopWielSlot ?? null });
      const p0 = v ? [v.x, v.y] : null;
      let maxM = 0, maxV = 0; for (let i = 0; i < 90; i++) { if (v && p0) { maxM = Math.max(maxM, Math.hypot(v.x - p0[0], v.y - p0[1])); maxV = Math.max(maxV, Math.abs(v.speed || 0)); } await sleep(100); } // de gast stuurt: vooruit
      log('gastrit-gereden-door-gast', { m: Math.round(maxM * 10) / 10, maxSnelheid: Math.round(maxV * 10) / 10, snelheid: v ? Math.round(v.speed * 10) / 10 : null, wielSlot: w.coopWielSlot ?? null });
      shot('gastrit-onderweg-host');
      await sleep(6000); // de gast geeft het terug (Y) en remt; de host staat stil
      log('gastrit-wiel-terug', { wielSlot: w.coopWielSlot ?? null, snelheid: v ? Math.round(v.speed * 10) / 10 : null });
      // de host rijdt zelf een stukje (het stuur is weer van hem)
      const q0 = v ? [v.x, v.y] : null;
      B.stick(0, -1); await sleep(1200); B.stick(0, 0); B.down(' '); await sleep(1500); B.up(' '); await sleep(3300); // kort: een crash tegen een muur werpt de bestuurder uit het voertuig
      log('gastrit-host-reed-zelf', { m: v && q0 ? Math.round(Math.hypot(v.x - q0[0], v.y - q0[1])) : null, snelheid: v ? Math.round(v.speed * 10) / 10 : null });
      await sleep(20000); // de gast probeert uit te stappen tijdens het rijden, stapt uit (E) bij stilstand en weer in (E)
      log('gastrit-eind-host', { host: !!w.player.inVehicle, tessa: !!w.companion.inVehicle, coopUit: !!w.companion.coopUit });
      await B.press('e', 150); await sleep(1500);
      return;
    }
    // de gast
    window.__gastMsgs = window.__gastMsgs || [];
    if (!w.__msgHaak) { const o = w.addMessage.bind(w); w.addMessage = (t, ...a) => { window.__gastMsgs.push(String(t)); return o(t, ...a); }; w.__msgHaak = true; }
    const t0 = performance.now(); const sec = () => Math.round((performance.now() - t0) / 100) / 10;
    for (let i = 0; i < 80 && !w.coopInVoertuig; i++) { // Tessa gaat niet meer vanzelf mee (#388): zodra de host in het voertuig zit stapt de gast in met E
      const p = (w.coopPartners || []).find((q) => q.slot === 0);
      if (p && /voertuig|rijdt/.test(p.status) && i % 7 === 0) await B.press('e', 150);
      await sleep(300);
    }
    log('gastrit-gast-in', { inVoertuig: !!w.coopInVoertuig, t: sec() });
    await sleep(5000);
    // de host geeft het stuur: de gast hoort het en stuurt vooruit
    for (let i = 0; i < 40 && !w.coopWiel; i++) await sleep(250);
    log('gastrit-gast-wiel', { wiel: !!w.coopWiel, meldingen: window.__gastMsgs.slice(-3), t: sec() });
    shot('gastrit-gast-wiel');
    // kort en rustig (een crash tegen een muur kost de bestuurder zijn leven): vooruit, een bocht, remmen met handrem
    B.stick(0, -1); await sleep(1100);
    shot('gastrit-gast-stuurt');
    B.stick(0.4, -1); await sleep(500);
    B.stick(0, 1); B.down(' '); await sleep(4500); B.up(' '); B.stick(0, 0);
    await sleep(1500);
    log('gastrit-gast-gestuurd', { wiel: !!w.coopWiel, input: w.coopNet && w.coopNet.session ? w.coopNet.session.pendingInput.buttons : null });
    await B.press('y', 120); await sleep(1500); // het stuur terug
    log('gastrit-gast-wiel-terug', { wiel: !!w.coopWiel, meldingen: window.__gastMsgs.slice(-3) });
    // de host rijdt zelf een stukje en staat daarna stil: dan stapt de gast uit (E) en weer in (E)
    await sleep(14000);
    window.__gastMsgs.length = 0;
    await B.press('e', 150); await sleep(2000);
    log('gastrit-gast-uit', { inVoertuig: !!w.coopInVoertuig, meldingen: window.__gastMsgs.slice(-3), t: sec() });
    shot('gastrit-gast-uit');
    await sleep(3000);
    await B.press('e', 150); await sleep(2500); // weer in
    log('gastrit-gast-weer-in', { inVoertuig: !!w.coopInVoertuig, meldingen: window.__gastMsgs.slice(-3), t: sec() });
    shot('gastrit-gast-weer-in');
    await sleep(3000);
  },
  // de spelbot speelt het verhaal (alleen de host); de gasten lopen mee
  async verhaal({ s = 1500, until = 'T1', speed = 1 }) {
    const args = { until };
    if (CFG.role === 'host') {
      window.__botCfg = { part: 'all', until: args.until || 'T1', maxGameS: Math.max(3600, s * Math.max(1, speed) * 1.2), maxWallS: s, stuckS: 45, shots: 40, speed: speed || 1, waitS: 60, invulnerable: !!CFG.invuln };
      log('verhaal-begin', {});
      const r = await window.__botMain();
      log('verhaal-einde', { r });
    } else await PHASES.volg({ s, tot: 'weg' });
  },
  // een gast loopt achter Tammo aan (de metgezel op deze client), zoals een speler die meespeelt
  async volg({ s = 600, tot = 'tijd' }) {
    const B = window.__bot; const end = performance.now() + s * 1000; let n = 0, ver = 0;
    const L = await imp('botlogic');
    while (performance.now() < end) {
      const w = W();
      if (tot === 'weg' && !net()) break;
      const tam = w.companion, me = w.player;
      if (B && tam && me) {
        const d = Math.hypot(tam.x - me.x, tam.y - me.y);
        if (d > 4 && d < 600 && !w.paused && !w.uiPaused) {
          const [x, y] = L.footStick(L.headingTo({ x: me.x, y: me.y }, { x: tam.x, y: tam.y }), w.camYaw || 0);
          B.stick(x, y); if (d > 14) B.down('shift'); else B.up('shift');
        } else { B.stick(0, 0); B.up('shift'); }
        ver = Math.max(ver, d);
      }
      if (n % 160 === 159 && (CFG.shotsN = (CFG.shotsN || 0) + 1) <= 14) shot('volg-' + CFG.shotsN); // om de ~40 s: wat ziet de gast?
      if (++n % 40 === 0) log('volg', { d: tam && me ? Math.round(Math.hypot(tam.x - me.x, tam.y - me.y)) : null, stap: W().coopHostMissie ? W().coopHostMissie.label : null });
      await sleep(250);
    }
    if (B) { B.stick(0, 0); B.up('shift'); }
    log('volg-einde', { net: !!net(), maxAfstand: Math.round(ver) });
  },
};

// extra fasen van de playtest-simulatie (scripts/coop/playtest.phases.js, alleen als de coördinator die voor dit bestand zet)
if (window.__coopPhases) Object.assign(PHASES, window.__coopPhases({ CFG, sleep, log, W, key, until, act, shot, esc, openSamen, closeMenu, imp, net, PHASES, panel, title, buttons }));

// ---------------------------------------------------------------- hoofdprogramma
try {
  startSampler();
  await connect();
  state.allIn = true;
  // wachten tot iedereen erbij is (de host ziet het in zijn lijst, een gast in de lijst van de host)
  const expect = CFG.expect || (CFG.role === 'host' ? 2 : 2);
  if (expect > 2) {
    await until(() => (W().coopRoster || []).length >= expect, CFG.joinWaitS ? CFG.joinWaitS * 1000 : 150000, `alle ${expect} spelers in de lijst`);
  }
  const T0 = performance.now();
  log('allen-erbij', { expect, roster: (W().coopRoster || []).length });
  const program = CFG.program && CFG.program.length ? CFG.program : [[0, 'wacht', { s: CFG.durationS || 20 }]];
  const results = {};
  for (const [at, name, args] of program) {
    const wait = at * 1000 - (performance.now() - T0);
    if (wait > 0) await sleep(wait);
    if (!PHASES[name]) { log('fase-onbekend', { name }); continue; }
    state.phase = name;
    log('fase', { name, begin: true, args });
    try { await PHASES[name](args || {}); log('fase', { name, begin: false }); results[name] = 'ok'; }
    catch (e) { log('fase-fout', { name, msg: String(e && e.message || e) }); results[name] = 'FOUT'; }
  }
  state.phase = '';
  await sleep(1500);
  if (sampler) clearInterval(sampler);
  log('einde', { ok: true });
  return JSON.stringify({ result: 'KLAAR', role: CFG.role, fasen: results });
} catch (e) {
  if (sampler) clearInterval(sampler);
  log('fout', { msg: String(e && e.message || e) });
  shot('fout');
  return JSON.stringify({ result: 'FOUT', role: CFG.role, reason: String(e && e.message || e) });
}


