// Buspopulatie (#497), uit vehicle.js gehaald: de streeklijnen op de grotere
// doorgaande wegen, de live-bussen (#395) en de dienstbussen (#160/#322). De
// spawn- en plaatsingshulpen van vehicle.js komen via setBusPopHost binnen,
// zodat deze module niets uit vehicle.js hoeft te importeren en de modulecyclus
// op 0 blijft (zelfde naad als vehicle/traffic.js en vehicle/boatwater.js).
import { linesNear, project as projectOnLine, makeRunner, startAt, busMagWeg } from '../busroutes.js';
import { closestPointOnSegment, normalizeAngle } from '../util.js';
import { stuckClearable } from './trafficstuck.js';
import { hoofdspeler } from '../players.js';

let host = null;
export function setBusPopHost(h) { host = h; }

// A handful of regional buses on the bigger through-roads only - real bus
// frequency is much lower than car/bike density.
let busLines = [];
// de voorbereide lijnen (busroutes.js prepareLines); leeg = bussen rijden vrij zoals voorheen
export function setBusLines(lines) { busLines = lines || []; }
export function getBusLines() { return busLines; }
// Live bussen (#395, livebussen.js): positie(id) en kandidaten(x, y, min, max); null = alle bussen rijden eigen dienst
let liveBussen = null;
export function setLiveBussen(src) { liveBussen = src || null; }
export function getLiveBussen() { return liveBussen; }
// De echte dienstregeling (echtedienstlijm.js busDienstBron): actief(world, line) = de ritten die nu rijden op de lijn, of null (geen echte dienst voor
// deze lijn of de bron staat uit: de bussen verschijnen willekeurig zoals voorheen). Met een echte dienst verschijnt een bus alleen waar een rit
// hoort te zijn, en 's nachts of buiten de dienst niets.
let busDienst = null;
export function setBusDienst(src) { busDienst = src || null; }
const LIVE_HOEK_MAX = Math.PI / 2;
const LIVE_NABIJ_MAX = 6;          // live bussen per beurt rond de speler (overnemen of verschijnen)
export const OVERNEEM_M = 300;     // m langs de lijn: zo ver mag een bus van de eigen dienst van de echte bus af staan om hem over te nemen

// Een bus van de eigen dienst die deze echte bus kan worden: zelfde lijn, zelfde richting, niet al live, niet van de speler of
// een missie, binnen OVERNEEM_M langs de lijn. De dichtstbijzijnde, of null. Puur (ook voor de test).
export function overTeNemen(vehicles, lb, maxM = OVERNEEM_M) {
  let best = null, bestD = maxM;
  for (const q of vehicles) {
    if (!q.isBus || q.wrecked || q.driver === 'player' || q.missionCar || q.liveId != null || !q.busRun) continue;
    if (q.busRun.line !== lb.line || q.busRun.dir !== lb.dir || q.rideLine) continue;
    const d = Math.abs(projectOnLine(lb.line, q.x, q.y).s - lb.s);
    if (d < bestD) { bestD = d; best = q; }
  }
  return best;
}

// Het dichtstbijzijnde punt op een weg waar de bus van deze lijn mag rijden (#322), of null.
// nearestRoadPoint pakt de dichtstbijzijnde weg, en dat is naast een lijn vaak een smal parallel straatje.
export function busSpawnPoint(map, line, x, y, reach = 25) {
  let best = null;
  for (const road of map.roadsNear(x, y, reach)) {
    if (road.pts.length < 2 || !busMagWeg(road, line)) continue;
    for (let i = 0; i < road.pts.length - 1; i++) {
      const cp = closestPointOnSegment(x, y, road.pts[i][0], road.pts[i][1], road.pts[i + 1][0], road.pts[i + 1][1]);
      if (cp.dist2 < reach * reach && (!best || cp.dist2 < best.dist2)) best = { x: cp.x, y: cp.y, road, dist2: cp.dist2 };
    }
  }
  return best;
}

// Dezelfde lijn dubbel (ov-overlap-29-11): staat er al een bus van deze lijn in dezelfde richting binnen LIJN_DUBBEL_M van deze plek op de lijn, dan komt er geen tweede
// (twee bussen die als een kluitje rijden zijn geen dienst; ze stonden bij een halte in elkaar). Puur, hergebruikt door de test.
export const LIJN_DUBBEL_M = 90;
export function lijnBezet(vehicles, line, s, dir, min = LIJN_DUBBEL_M) {
  for (const q of vehicles) {
    if (!q.isBus || q.wrecked || !q.busRun || q.busRun.line !== line || q.busRun.dir !== dir) continue;
    if (Math.abs(projectOnLine(line, q.x, q.y).s - s) < min) return true;
  }
  return false;
}

// what the line spawner did (read by the QA scenes): tries, no road of the line near the spot, wrong way, blocked, spawned
export const busSpawnStats = { tries: 0, noRoad: 0, wrongWay: 0, blocked: 0, spawned: 0 };

// Een live bus die de speler overneemt (of anders losraakt) is vanaf dat moment
// een gewone spelbus: hij houdt zijn lijn en dienst, maar volgt de echte bus
// niet meer (#922).
// kaping: true als een speler (of gast) hem overneemt; dan blijft hij als 'gekaapte bus' op de kaart staan (busmap.js, #1493)
export function detachLiveBus(v, kaping = false) {
  if (!v || v.liveId == null) return false;
  v.liveId = null;
  if (kaping) v.gekaapt = true;
  return true;
}

// #1605 (klein, niet genummerd): een lijnbus die meewacht werd opgeruimd. De opruimronde haalde elke bus weg die buiten beeld stond zonder
// dienst, te lang wachtte of te ver weg was, ook als er iemand op hem wachtte of aan boord zat. Een bus die niet weg mag: de bijbaan Lijn
// (rideLine, sideJob) en een bus met een eigen opdracht (jobOwner), een bus waar iemand net instapt (instapHoldT, instapketen.js), een bus
// die door een speler bediend wordt (busBediend, ook van een gast) en een bus die nu bij de halte staat te wachten (halteStaat), zolang
// die wachttijd normaal is (BUS_HALTE_MAX_S): wie echt vastzit blijft opruimbaar.
export const BUS_HALTE_MAX_S = 90;
export function busBlijft(v, nu = Date.now()) {
  if (!v) return false;
  if (v.rideLine || v.sideJob || Number.isInteger(v.jobOwner) || v.busBediend) return true;
  if (v.instapHoldT > nu) return true;
  return !!(v.halteStaat && v.halteStaat.fase === 'staan' && (v.stuckFor || 0) < BUS_HALTE_MAX_S && (v.waitFor || 0) < BUS_HALTE_MAX_S);
}

export function manageBusPopulation(world, { target = 4, spawnMin = 90, spawnMax = 220, despawnDist = 300 } = {}) {
  const { map, vehicles } = world;
  const player = hoofdspeler(world);
  // zonder live-bron rijden alle bussen hun eigen dienst: laat het label vallen (#922)
  if (!liveBussen) for (const v of vehicles) if (v.liveId != null) v.liveId = null;
  // echte lijnen (busroutes.js, zodra de lijndata geladen is): een bus begint op zijn lijn en rijdt hem
  const near = busLines.length ? linesNear(busLines, player.x, player.y, spawnMax) : [];
  const line = near[0] || null;
  for (let i = vehicles.length - 1; i >= 0; i--) {
    const v = vehicles[i];
    // F3r (#1460): een missiebus (Edzo in de colonne van M23) is geen lijnbus; hij verdween zodra hij 63 m van je af reed bij een buslijn
    if (!v.isBus || v.driver === 'player' || v.missionCar) continue;
    const blijft = busBlijft(v);   // #1605: een bus die meewacht blijft staan (maar een bus ver weg gaat wel mee in de gewone opruiming)
    // buses spawned before the line data had loaded (or before the player came near a line) have no line:
    // out of sight they make room for the line's own buses (#160), else they fill the quota for ever
    if (!blijft && line && !v.busRun && !v.wrecked && Math.hypot(v.x - player.x, v.y - player.y) > spawnMin * 0.7) { vehicles.splice(i, 1); continue; }
    if ((!blijft && stuckClearable(world, v, host.focusAfstand(world, v, player))) || (host.focusAfstand(world, v, player) > despawnDist && !(v.rideLine || v.sideJob || v.busBediend))) vehicles.splice(i, 1);
    // de bron kent deze bus niet meer (bron weg of lang verouderd): gewone spelbus (#922)
    else if (v.isBus && v.liveId != null && liveBussen && !liveBussen.positie(v.liveId)) detachLiveBus(v);
  }

  let count = 0;
  for (const v of vehicles) if (v.isBus && !v.wrecked && v.driver !== 'player' && (!line || v.busRun)) count++;

  // live bussen (#395, #922): een echte bus op een eigen lijn, binnen bereik van de speler en nog niet in de wereld, rijdt mee.
  // Eerst overnemen: rijdt er al een bus van de eigen dienst op dezelfde lijn en in dezelfde richting in de buurt van de echte
  // bus, dan wordt die de live bus (hij haalt de echte plek vloeiend in, vehicle/traffic.js). Zo verschijnt of verdwijnt er
  // niets in beeld als de bron terugkomt. Anders verschijnt hij buiten beeld in de ring [spawnMin, spawnMax].
  if (line && liveBussen) {
    for (const lb of liveBussen.kandidaten(player.x, player.y, 0, despawnDist, LIVE_NABIJ_MAX)) {
      if (vehicles.some((q) => q.liveId === lb.id)) continue;
      const over = overTeNemen(vehicles, lb);
      if (over) { over.liveId = lb.id; continue; }
      if (lb.d < spawnMin || lb.d > spawnMax || count >= target + 2) continue;
      const rp = busSpawnPoint(map, lb.line, lb.x, lb.y);
      if (!rp) continue;
      // De echte bus is de waarheid: staat er een bus van de eigen dienst (een andere lijn of zonder lijn) op dezelfde plek,
      // dan gaat die weg in plaats van de live bus, maar alleen buiten beeld (nooit een bus die voor je ogen verdwijnt).
      // Anders kwam een live bus nooit in beeld als er net een dienstbus stond (#332).
      let spotBus = null;
      for (const q of vehicles) {
        if (!q.isBus || q.wrecked || q.driver === 'player' || q.liveId != null) continue;
        if (Math.hypot(q.x - lb.x, q.y - lb.y) < 24 && (!spotBus || Math.hypot(q.x - lb.x, q.y - lb.y) < Math.hypot(spotBus.x - lb.x, spotBus.y - lb.y))) spotBus = q;
      }
      if (spotBus && host.spawnWouldPop(world, spotBus)) continue;
      // al een andere bus van deze lijn hier: geen live bus, en de dienstbus blijft staan (eerst controleren, daarna pas weghalen)
      if (lijnBezet(vehicles.filter((q) => q !== spotBus), lb.line, projectOnLine(lb.line, rp.x, rp.y).s, lb.dir)) continue;
      if (spotBus) { vehicles.splice(vehicles.indexOf(spotBus), 1); count = Math.max(0, count - 1); }
      const v = host.spawnVehicleOnRoad(map, rp.road, false, Math.random, false, true, rp, false, null, lb.angle);
      if (Math.abs(normalizeAngle(v.angle - lb.angle)) > LIVE_HOEK_MAX || !host.spawnSpotFree(vehicles, v) || host.spawnWouldPop(world, v)) {
        if (spotBus) vehicles.push(spotBus); // past hij toch niet, dan blijft de dienstbus staan
        continue;
      }
      v.busRun = makeRunner(lb.line, projectOnLine(lb.line, v.x, v.y).s, lb.dir);
      v.liveId = lb.id;
      vehicles.push(v);
      count++;
    }
  }
  // route a7 (golf3-p27 voor auto's en fietsen, nu ook hier): een beurt die niets oplevert (blocked, wrongWay) kostte tot 12 ms in één frame;
  // de lus stopt na SPAWN_MAX_MS en de volgende beurt probeert het opnieuw
  const spawnT0 = performance.now();
  for (let tries = 0; line && count < target && tries < 4; tries++) {
    if (tries > 0 && host.spawnGiveUp && host.spawnGiveUp(spawnT0, tries)) break;
    const line = near[Math.floor(Math.random() * near.length)];
    const pr = projectOnLine(line, player.x, player.y);
    let dir = Math.random() < 0.5 ? 1 : -1;
    let sStart = Math.max(0, Math.min(line.length, pr.s + dir * (spawnMin + Math.random() * (spawnMax - spawnMin) * 0.6)));
    let ritId = null;
    const echt = busDienst ? busDienst.actief(world, line) : null;
    if (echt) {
      // een rit van de dienstregeling die nu rijdt, binnen het spawnbereik langs de lijn, nog niet in de wereld
      const kand = echt.filter((e) => { const d = Math.abs(e.s - pr.s); return d >= spawnMin * 0.9 && d <= spawnMax && !vehicles.some((q) => q.busRun && q.busRun.ritId === e.id); });
      if (!kand.length) { busSpawnStats.geenRit = (busSpawnStats.geenRit || 0) + 1; continue; }
      const e = kand[Math.floor(Math.random() * kand.length)];
      dir = e.dir; sStart = Math.max(0, Math.min(line.length, e.s)); ritId = e.id;
    }
    const at = startAt(line, sStart, dir);
    busSpawnStats.tries++;
    const rp = busSpawnPoint(map, line, at.x, at.y);
    if (!rp) { busSpawnStats.noRoad++; continue; }
    const v = host.spawnVehicleOnRoad(map, rp.road, false, Math.random, false, true, rp);
    if (Math.abs(normalizeAngle(v.angle - at.angle)) > Math.PI / 2) { busSpawnStats.wrongWay++; continue; }
    const d = Math.hypot(v.x - player.x, v.y - player.y);
    if (d < spawnMin || d > spawnMax || !host.spawnSpotFree(vehicles, v) || host.spawnWouldPop(world, v) || lijnBezet(vehicles, line, projectOnLine(line, v.x, v.y).s, dir)) { busSpawnStats.blocked++; continue; }
    busSpawnStats.spawned++;
    v.busRun = makeRunner(line, projectOnLine(line, v.x, v.y).s, dir);
    if (ritId) v.busRun.ritId = ritId;     // de rit van de dienstregeling die deze bus rijdt (geen tweede bus voor dezelfde rit)
    vehicles.push(v);
    count++;
  }
  // #922: geen willekeurige bussen meer op hoofdwegen zonder dienst. Elke bus
  // hoort een echte lijn te volgen (de eigen dienst, of een live bus); zonder
  // lijndata in de buurt rijdt er hier geen bus in plaats van een verzonnen een.
}

