import { noteMoney } from './finance.js'; // #1460: elke post met een naam in het kasboek
import { hoofdspeler, isGast } from './players.js';
import { spelerNeer } from './spelerneer.js'; // #1605
import { Pedestrian, isSpawnHidden } from './pedestrians.js';
import { isInsideBuilding } from './pedgeom.js';
import { walkPed } from './sidejobkit.js';
import { wijkProfileAt } from './trafficfleet.js';
import { isInWater } from './util.js';
import { showCard, cardsBusy } from './hudcards.js';
import { isCinematicActive } from './cinematics.js';
import { isMissionActive } from './missionquery.js';
import { isActivityActive } from './activities.js';
import { inHomeFlat } from './home.js';
import { MUG, MUG_TEXT, mayMug, riskLevel, hazard, warnsOn, riskWhy, stolenAmount, caught, escaped, nightFactor, lootReached, lootGone } from './muggingrules.js';
import { getProfiel, getIndeling } from './gebiedenlive.js';
import { veroverdOp } from './gebieden.js';
import { buurtGroetHook } from './buurtgroet.js'; // #1679: de straat groet een veroverde buurt
import { playerBusy } from './busy.js';
import { defineMachine } from './statemachine.js';
import { onReset } from './lifecycle.js';

// #888: een veroverde wijk is niet gevaarlijk meer. De vraag kost een
// punt-in-polygoon en de takenlijst, dus het antwoord blijft een paar seconden
// staan en wordt alleen opnieuw gevraagd als de speler in een andere wijk is.
const CONQUERED_MS = 4000;
// #1679: de groet van passanten (pedestrians.js) vraagt of de buurt van de speler veroverd is, zonder gebieden.js te importeren
buurtGroetHook.veroverd = (x, y) => { try { const ind = getIndeling(); return !!ind && (veroverdOp(getProfiel(), ind, x, y, 'buurt') || veroverdOp(getProfiel(), ind, x, y, 'wijk')); } catch (e) { return false; } };
let conquered = { wijk: null, at: -1e9, val: false };
function isConquered(w) {
  const p = hoofdspeler(w), wijk = wijkOf(w);
  const now = (typeof performance !== 'undefined' ? performance.now() : Date.now());
  if (conquered.wijk === wijk && now - conquered.at < CONQUERED_MS) return conquered.val;
  let val = false;
  try {
    const ind = getIndeling();
    if (ind && p) val = veroverdOp(getProfiel(), ind, p.x, p.y, 'buurt') || veroverdOp(getProfiel(), ind, p.x, p.y, 'wijk');
  } catch (e) { val = false; }
  conquered = { wijk, at: now, val };
  return val;
}

// Berovingen (rules in muggingrules.js): in the wijken that are busy or empty
// after dark a wallet can be snatched: you lose a share of your money, no
// violence anywhere, and you get it back by running the thief down. A card
// warns when you walk into such a wijk at night. Text only, nothing saved.
// `window.__muggings` debug.
// The phases as a table (statemachine.js): rust -> approach -> chase -> rust. Each phase has a limit as a safety net on
// top of the rules (approachMax, giveUpAfter), and leaving a phase always clears what belongs to it: the thief, the
// marker on the map and the money in flight. A chase can therefore never end with world.walletInFlight still set.
const M = defineMachine({
  name: 'beroving', initial: 'rust', track: true,
  states: {
    rust: { waitsForPlayer: true },
    approach: { maxS: MUG.approachMax + 10, onTimeout: 'rust', exit: (w, to) => { if (to === 'rust') clearChase(w); } },
    chase: { maxS: MUG.giveUpAfter + 30, onTimeout: 'rust', exit: (w) => clearChase(w) },
  },
  transitions: [
    ['rust', 'start', 'approach'], ['approach', 'snatch', 'chase'], ['approach', 'abort', 'rust'],
    ['chase', 'caught', 'rust'], ['chase', 'escaped', 'rust'], ['chase', 'abort', 'rust'], ['*', 'reset', 'rust'],
  ],
});
const S = { get phase() { return M.state === 'rust' ? null : M.state; }, ped: null, lost: 0, t: 0, since: 1e9, approach: 0, warned: new Set() };
function clearChase(w) {
  S.ped = null;
  if (w) { w.muggerChase = null; w.walletInFlight = 0; }
}
// Samen spelen (#1160): a guest does not run the simulation, so he is mugged on his own screen against his own
// money (w.money is his own wallet): no thief body, the wallet lies at a spot on the map (w.muggerChase).
const G = { spot: null, lost: 0, t: 0, age: 0 };
let world = null;
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const pick = (a) => a[Math.floor(Math.random() * a.length)];

export function initMuggings(w) {
  world = w;
  M.reset(w); S.ped = null; S.since = 1e9; S.warned.clear();
  G.spot = null; G.lost = 0; G.t = 0; G.age = 0;
  conquered = { wijk: null, at: -1e9, val: false };
  window.__muggings = {
    state: () => ({ phase: S.phase, guestSpot: G.spot, lost: S.lost, since: S.since, wijk: wijkOf(w), level: levelNow(w), thief: !!S.ped }),
    // forces a mugging right now (tests): returns true when the thief is on the way
    mug: () => { w.__forceMug = true; return isGast(w) ? snatchGuest(w) : start(w, true); },
    abort: () => abort(w, true),
  };
}

function wijkOf(w) {
  const p = hoofdspeler(w);
  return w.map && p ? wijkProfileAt(w.map, p.x, p.y).wijk : '';
}

const hourOf = (w) => ((w.clock % 24) + 24) % 24;
const levelNow = (w) => riskLevel(wijkOf(w), hourOf(w));

function busy(w) {
  return playerBusy(w, ['cinematic', 'mission', 'sideJob', 'activity', 'challenge', 'race', 'padel']).busy
    || (typeof document !== 'undefined' && document.body.classList.contains('hud-call-on'));
}

function abort(w, silent = false) {
  if (S.ped && w.pedestrians.includes(S.ped) && S.ped.state !== 'dead') {
    if (S.phase === 'approach') w.pedestrians.splice(w.pedestrians.indexOf(S.ped), 1);
    else { S.ped.state = 'wander'; S.ped.mugger = false; S.ped.walletThiefUntil = w.time + 1; }
  }
  if (S.phase) M.send('abort', w); else clearChase(w);
  if (!silent) S.since = 0;
}

// A loaded save (lifecycle.js, savegame.js applySaveRaw): the chase belongs to the state before the load. The save
// holds the stolen money already (money + walletInFlight, #1296), so the thief and the money in flight must go;
// without this every F5/F9 round during a chase paid the stolen amount once more (audit state machines 13-12, nr. 1).
// Samen spelen: a guest cannot load during a session; his own wallet spot (G) is cleared here for the load after it.
export function resetMuggings(w) {
  const ped = S.ped, ran = !!S.phase || !!G.spot;
  if (ped && w && Array.isArray(w.pedestrians)) { const i = w.pedestrians.indexOf(ped); if (i >= 0) w.pedestrians.splice(i, 1); }
  M.reset(w);
  clearChase(w);
  S.lost = 0; S.t = 0; S.approach = 0;
  G.spot = null; G.lost = 0; G.t = 0;
  if (ran) S.since = 0;
}
onReset('load', 'muggings', resetMuggings);

function spawnThief(w) {
  const p = hoofdspeler(w), map = w.map;
  for (let tries = 0; tries < 14; tries++) {
    const a = Math.random() * Math.PI * 2, r = MUG.spawnDist[0] + Math.random() * (MUG.spawnDist[1] - MUG.spawnDist[0]);
    const [x, y] = map.escapeBuilding(p.x + Math.cos(a) * r, p.y + Math.sin(a) * r, 0.4);
    if (isInsideBuilding(map, x, y) || isInWater(map, x, y) || dist({ x, y }, p) < 6) continue;
    if (!w.__forceMug && !isSpawnHidden(w, x, y) && tries < 10) continue;
    const ped = new Pedestrian(x, y, Math.atan2(p.y - y, p.x - x));
    ped.clothing = '#e0b82c';
    ped.look = { top: 'hoodie', hat: 'cap', hatColor: 0x2a2a2c };
    ped.hasBag = false;
    ped.state = 'guard';
    ped.guard = { x, y, angle: ped.angle };
    ped.mugger = true;
    w.pedestrians.push(ped);
    return ped;
  }
  return null;
}

function start(w, force = false) {
  if (S.phase) return false;
  const ped = spawnThief(w);
  if (!ped) return false;
  M.send('start', w);
  S.ped = ped;
  S.approach = 0;
  S.t = 0;
  w.__forceMug = false;
  return true;
}

function snatch(w) {
  const lost = stolenAmount(w.money);
  if (!(lost > 0)) { abort(w); return; }
  noteMoney('Beroofd');
  w.money -= lost;
  w.walletInFlight = lost; // a save during the chase keeps this money (savegame.js): closing the game is not an escape (#1296)
  S.lost = lost;
  M.send('snatch', w);
  S.t = 0;
  const ped = S.ped;
  ped.guard = null;
  ped.jobPed = false;
  ped.state = 'flee';
  ped.walletThiefUntil = Infinity; // hitting him now is getting your wallet back, not a crime (meleecrime.js)
  ped.fleeFrom = null;
  ped.fleeJitter = (Math.random() - 0.5) * 0.8;
  ped.fleeSpeed = MUG.fleeSpeed;
  ped.stateUntil = w.time + MUG.giveUpAfter + 4;
  ped.speechText = pick(MUG_TEXT.thiefBark);
  ped.speechUntil = w.time + 2.4;
  w.addMessage(MUG_TEXT.snatch(lost), 6, { kind: 'gevaar', key: 'beroving' });
}

// the warning card, once per wijk and night
function warn(w, wijk, hour, own, level, time) {
  if (level > 0 && warnsOn(wijk, hour, own) && !S.warned.has(wijk) && !busy(w) && !cardsBusy() && !inHomeFlat() && time > 20) {
    S.warned.add(wijk);
    showCard(w, { kind: 'tip', kicker: 'Waarschuwing', title: MUG_TEXT.warnTitle(wijk), body: MUG_TEXT.warnBody(riskWhy(wijk)), key: 'beroving-' + wijk, voice: false });
  }
  if (nightFactor(hour) === 0 && S.warned.size) S.warned.clear();
}

export function updateMuggings(dt, w) {
  if (!dt || w.paused || !hoofdspeler(w) || !w.map) return;
  world = w;
  if (G.spot) { noteMoney('Beroofd'); w.money += G.lost; G.spot = null; w.muggerChase = null; w.walletInFlight = 0; } // a guest who became the opener (host change) gets his wallet back
  S.since += dt;
  // the safety net of the table: a phase that outlived its limit ends like a thief who got away
  const thief = S.ped;
  if (M.tick(dt, w)) {
    const i = thief ? w.pedestrians.indexOf(thief) : -1;
    if (i >= 0) w.pedestrians.splice(i, 1);
    S.since = 0;
    return;
  }
  const p = hoofdspeler(w);
  const hour = hourOf(w);
  const wijk = wijkOf(w);
  const own = isConquered(w);
  const level = riskLevel(wijk, hour, own);

  warn(w, wijk, hour, own, level, w.time || 0);

  if (S.phase === 'approach') {
    const ped = S.ped;
    S.approach += dt;
    if (!ped || !w.pedestrians.includes(ped) || ped.state === 'dead' || busy(w) || p.inVehicle || S.approach > MUG.approachMax) { abort(w); return; }
    if (walkPed(w, ped, p.x, p.y, MUG.approachSpeed, dt, MUG.snatchReach)) snatch(w);
    return;
  }
  if (S.phase === 'chase') {
    const ped = S.ped;
    S.t += dt;
    if (!ped || !w.pedestrians.includes(ped)) { w.addMessage(MUG_TEXT.gone(S.lost), 5); M.send('escaped', w); S.since = 0; return; }
    w.muggerChase = { x: ped.x, y: ped.y };
    const d = dist(p, ped);
    if (ped.state === 'dead' || caught(d, S.t)) {
      noteMoney('Beroofd');
      w.money += S.lost;
      w.addMessage(MUG_TEXT.back(S.lost), 5, { kind: 'geld', key: 'beroving-terug' });
      ped.walletThiefUntil = w.time + 1; // the blow that stopped him is seen a frame later (pedestrians.js)
      if (ped.state !== 'dead') { ped.state = 'wander'; ped.mugger = false; ped.speechText = 'Au! Hier, pak maar.'; ped.speechUntil = w.time + 2.4; }
      M.send('caught', w); S.since = 0;
      return;
    }
    if (escaped(d, S.t)) {
      const i = w.pedestrians.indexOf(ped);
      if (i >= 0) w.pedestrians.splice(i, 1);
      w.addMessage(MUG_TEXT.gone(S.lost), 5);
      M.send('escaped', w); S.since = 0;
    }
    return;
  }
  if (level <= 0) return;
  if (!mayMug({ onFoot: !p.inVehicle && !p.swimming && !w.pigeonMode && !w.heliRun, busy: busy(w) || inHomeFlat(), dead: spelerNeer(w, p), wanted: w.wanted || 0, since: S.since, time: w.time || 0, money: w.money })) return;
  if (Math.random() < hazard(level) * dt) start(w);
}

// A guest's wallet lies at a spot: the loss comes off his own money at once, he gets it back by reaching the spot in time.
function snatchGuest(w) {
  const p = hoofdspeler(w), map = w.map;
  if (!p || !map || G.spot) return false;
  const lost = stolenAmount(w.money);
  if (!(lost > 0)) return false;
  for (let tries = 0; tries < 14; tries++) {
    const a = Math.random() * Math.PI * 2, r = MUG.guestSpot[0] + Math.random() * (MUG.guestSpot[1] - MUG.guestSpot[0]);
    const [x, y] = map.escapeBuilding(p.x + Math.cos(a) * r, p.y + Math.sin(a) * r, 0.4);
    if (isInsideBuilding(map, x, y) || isInWater(map, x, y) || dist({ x, y }, p) < 6) continue;
    noteMoney('Beroofd');
    w.money -= lost;
    w.walletInFlight = lost; // see snatch
    G.spot = { x, y }; G.lost = lost; G.t = 0;
    S.since = 0; w.__forceMug = false;
    w.addMessage(MUG_TEXT.guestSnatch(lost), 6, { kind: 'gevaar', key: 'beroving' });
    return true;
  }
  return false;
}

// The guest side of updateMuggings (main.js calls it where a guest runs updateGastLokaal).
export function updateMuggingsGast(dt, w) {
  const p = hoofdspeler(w);
  if (!dt || w.paused || !p || !w.map) return;
  world = w;
  S.since += dt;
  G.age += dt;
  const hour = hourOf(w);
  const wijk = wijkOf(w);
  const own = isConquered(w);
  const level = riskLevel(wijk, hour, own);
  warn(w, wijk, hour, own, level, G.age);
  if (G.spot) {
    G.t += dt;
    w.muggerChase = { x: G.spot.x, y: G.spot.y };
    if (lootReached(dist(p, G.spot))) {
      noteMoney('Beroofd');
      w.money += G.lost;
      w.addMessage(MUG_TEXT.guestBack(G.lost), 5, { kind: 'geld', key: 'beroving-terug' });
      G.spot = null; w.muggerChase = null; w.walletInFlight = 0; S.since = 0;
    } else if (lootGone(G.t)) {
      w.addMessage(MUG_TEXT.guestGone(G.lost), 5);
      G.spot = null; w.muggerChase = null; w.walletInFlight = 0; S.since = 0;
    }
    return;
  }
  if (level <= 0) return;
  if (!mayMug({ onFoot: !p.inVehicle && !p.swimming && !w.pigeonMode && !w.heliRun, busy: busy(w) || inHomeFlat(), dead: spelerNeer(w, p), wanted: w.wanted || 0, since: S.since, time: G.age, money: w.money })) return;
  if (Math.random() < hazard(level) * dt) snatchGuest(w);
}
