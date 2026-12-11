// Test of the pure parts of the act 5 convoy (game/js/convoyrules.js): the leader's trail, the goals and the lag rule.
import './node3d.mjs'; // convoy.js laadt de voertuigmodellen via three (net als het spel)
import { CONVOY, pushTrail, trailAlong, trailPointAt, convoyChain, memberCruise, memberTop, regroupStep, regroupAlong, behindAlong, lagStep, pointBeforeEnd, skipAheadDue, SKIP_AHEAD } from '../game/js/convoyrules.js';
import fs from 'node:fs';

let n = 0, bad = 0;
const ok = (c, m) => { n++; if (!c) { bad++; console.log('FAIL ' + m); } };

const trail = [];
pushTrail(trail, 0, 0);
pushTrail(trail, 3, 0);
ok(trail.length === 1, 'a short move adds no trail point');
for (let x = 8; x <= 80; x += 8) pushTrail(trail, x, 0);
ok(trail.length === 11, 'every trailStep adds a point');
ok(trailPointAt(trail, 0).x === 80 && trailPointAt(trail, 16).x === 64, 'trailPointAt: metres behind the leader');
ok(trailPointAt(trail, 500).x === 0 && trailPointAt([], 0) === null, 'never off the start of the trail; no trail, no point');
ok(trailAlong(trail, 80, 0, 40, 0) === 40, 'trailAlong: metres behind the leader along his trail');
ok(trailAlong(trail, 80, 0, 40, 6) === 46, 'a member next to the trail counts its distance to it');
const retour = []; for (let x = 0; x <= 80; x += 8) pushTrail(retour, x, 0); for (let x = 72; x >= 40; x -= 8) pushTrail(retour, x, 0.5);
ok(trailAlong(retour, 40, 0.5, 56, 0) < 20, 'the leader drove back over his own road: the newer pass counts, not the old one');
ok(trailAlong([], 0, 0, 3, 4) === 5, 'without a trail: the straight distance');

// F3r (#1460): de regels per schakel; zes vrienden op hun volgafstand zijn samen een lijn zonder waarschuwing
const ch = convoyChain([30, 60, 90, 120, 150, 180]);
ok(ch.near === 6 && ch.link.every((l) => l === 30), 'six members 30 m apart: one line, every link 30 m (the old rule to the leader warned at the fourth)');
ok(ch.ahead.join() === '-1,0,1,2,3,4', 'each follows the one in front, the first the leader');
const gap = convoyChain([30, 60, 200, 230]);
ok(gap.near === 2 && gap.link[2] === 140, 'a long link breaks the line: who is behind it does not count');
const off = convoyChain([30, 140], [{ x: -30, y: 0 }, { x: -60, y: 0 }], { x: 0, y: 0 });
ok(off.link[1] === 30 && off.near === 2, 'a link is never longer than the straight distance (a member on a road next to the trail)');
ok(convoyChain([Infinity, 30]).near === 1 && convoyChain([Infinity, 30]).ahead[1] === -1, 'a member that is gone is skipped');
ok(CONVOY.linkGap < CONVOY.warnGap && CONVOY.warnGap < CONVOY.maxGap, 'linkGap < warnGap < maxGap');

// de rubber-band
ok(memberCruise(10, CONVOY.linkGap, 12) === 10, 'on its link: the speed of the one in front');
ok(memberCruise(10, CONVOY.linkGap + 10, 20) === 13, 'behind: faster, catchUp per metre');
ok(memberCruise(10, 200, 12) === 12, 'never above its top');
ok(memberCruise(0, 10, 12) === CONVOY.holdCruise, 'close behind one that stands still: it waits (no creeping round the leader)');
ok(memberCruise(0, 10, 12, false) === CONVOY.minCruise, 'behind another member it never waits (two waiting members stood still for good)');
ok(memberCruise(0, 40, 12) >= CONVOY.minCruise, 'further behind one that stands still: it closes up');
ok(memberTop(12, 15, 10) === 12, 'in sight of the leader: its own top');
ok(memberTop(12, 15, 100) === Math.min(CONVOY.boostMax, 15 + CONVOY.boostMargin), 'out of sight: the leader plus a margin');
ok(memberTop(12, 3, 100) === 12, 'the boost never lowers its own top');

// terugzetten op het spoor
const g = {};
let back = false;
for (let t = 0; t <= CONVOY.stuckSecs + 1; t += 1) back = regroupStep(g, 5, 5, t, 1, 60, 200, true) || back;
ok(back, 'stuck out of sight: put back on the trail');
const g2 = {};
back = false;
for (let t = 0; t <= CONVOY.stuckSecs + 1; t += 1) back = regroupStep(g2, 5, 5, t, 1, 60, 40, true) || back;
ok(!back, 'stuck in sight of the leader: not put back (nobody vanishes in front of the player)');
const g3 = {};
back = false;
for (let t = 0; t <= CONVOY.lostSecs + 1; t += 1) back = regroupStep(g3, t * 10, 0, t, 1, CONVOY.warnGap + 20, 200, false, 14) || back;
ok(!back, 'far behind the leader who drives away: not put back (who drives away, splits the column)');
const g4 = {};
back = false;
for (let t = 0; t <= CONVOY.lostSecs + 1; t += 1) back = regroupStep(g4, t * 10, 0, t, 1, CONVOY.warnGap + 20, 200, true) || back;
ok(back, 'lost far behind another member: put back');
ok(regroupAlong(20) === CONVOY.regroupView + 10 && regroupAlong(150) === 150 + CONVOY.linkGap, 'put back behind the one in front, out of sight');
const road = [[0, 0], [50, 0], [100, 0]];
const bk = behindAlong(road, 80, 0, 0, 30);
ok(bk && bk.x === 50 && Math.abs(bk.angle) < 1e-9, 'behindAlong: behind the leader on his road, facing his way');
const bk2 = behindAlong(road, 80, 0, Math.PI, 15);
ok(bk2 && bk2.x === 95 && Math.abs(Math.abs(bk2.angle) - Math.PI) < 1e-9, 'behind against the order of the road');
ok(behindAlong(road, 20, 0, 0, 30) === null, 'null when the road ends first');

const m = {};
let r = lagStep(m, CONVOY.warnGap + 1, 1);
ok(r.warn && !r.split, 'a warning when a member falls behind');
r = lagStep(m, CONVOY.warnGap + 1, 1);
ok(!r.warn, 'the warning comes once');
for (let i = 0; i < CONVOY.lagSecs; i++) r = lagStep(m, CONVOY.maxGap + 10, 1);
ok(!r.split, 'exactly lagSecs far behind is not yet a split');
r = lagStep(m, CONVOY.maxGap + 10, 1);
ok(r.split, 'further behind for longer than lagSecs: the column falls apart');
const mw = {};
lagStep(mw, CONVOY.warnGap + 1, 1); lagStep(mw, 10, 1);
ok(!lagStep(mw, CONVOY.warnGap + 1, 1).warn, 'not again within warnEvery, even after closing up');
for (let i = 0; i < CONVOY.warnEvery; i++) lagStep(mw, 10, 1);
ok(lagStep(mw, CONVOY.warnGap + 1, 1).warn, 'after warnEvery the next warning comes');
const m2 = { lagT: 8 };
lagStep(m2, 10, 3);
ok(m2.lagT === 2, 'catching up lets the lag run out');

// --- de colonne volgt een meespeler (#525): de teller telt vanaf zijn lichaam ------------------------
const { convoyStatus } = await import('../game/js/convoy.js');
const state = { members: [{ v: { x: 0, y: 0 } }, { v: { x: 10, y: 0 } }, { v: { x: 200, y: 0 } }] };
const w = { player: { x: 0, y: 0, inVehicle: null } };
const host = convoyStatus(w, state);
ok(host.total === 3 && host.near === 2, 'vanaf de hoofdspeler tellen de twee dichtbij');
const guest = { x: 200, y: 0, inVehicle: null };
ok(convoyStatus(w, state, guest).near === 1, 'vanaf een gast in de missieauto telt de colonne bij hem');

// Besluit eigenaar 11-12 (M23 korter): de doorrit. Het punt keep meter voor het eind van de route, met de rijrichting; zonder genoeg route niets.
{
  const pad = [[0, 0], [1000, 0], [1000, 3000]];
  const p = pointBeforeEnd(pad, 1800);
  ok(p && Math.abs(p.x - 1000) < 1e-6 && Math.abs(p.y - 1200) < 1e-6 && Math.abs(p.angle - Math.PI / 2) < 1e-9 && p.along === 2200, 'doorrit: 1800 m voor het eind, in de rijrichting');
  const q = pointBeforeEnd(pad, 3500);
  ok(q && Math.abs(q.x - 500) < 1e-6 && q.y === 0 && q.angle === 0, 'doorrit: om de hoek terug');
  ok(pointBeforeEnd(pad, 4000 - SKIP_AHEAD.minRest + 1) === null, 'doorrit: een te korte route wordt niet ingekort');
  ok(pointBeforeEnd(null, 100) === null && pointBeforeEnd([[0, 0]], 100) === null && pointBeforeEnd(pad, 0) === null, 'doorrit: zonder route niets');
  const s = { t: 80, after: 75, near: 5, total: 6, speed: 9, inCar: true, ready: true, distLead: 3000, distPoint: 1500 };
  ok(skipAheadDue(s), 'doorrit: na de tijd, bij elkaar, onderweg, tegels er, nog ver voor het punt');
  ok(!skipAheadDue({ ...s, t: 60 }), 'doorrit: niet voor after');
  ok(!skipAheadDue({ ...s, near: 3 }), 'doorrit: niet als de colonne uit elkaar ligt');
  ok(!skipAheadDue({ ...s, speed: 0.5 }), 'doorrit: niet stilstaand');
  ok(!skipAheadDue({ ...s, inCar: false }), 'doorrit: alleen in de snackwagen');
  ok(!skipAheadDue({ ...s, ready: false }), 'doorrit: pas als de tegels er zijn');
  ok(!skipAheadDue({ ...s, distLead: 1800 }), 'doorrit: niemand wordt teruggezet (de leider is al bijna bij het punt)');
  ok(!skipAheadDue(null), 'doorrit: zonder stand niets');
  // de drie etappes van M23 hebben een doorrit, en missions.js gebruikt hem
  const a5 = fs.readFileSync(new URL('../game/js/missions_akte5.js', import.meta.url), 'utf8');
  ok((a5.match(/skipAhead: \{ after: \d+, keep: \d+, text: 'De colonne rijdt door\./g) || []).length === 3, 'M23: elke etappe een doorrit');
  const m = fs.readFileSync(new URL('../game/js/missions.js', import.meta.url), 'utf8');
  ok(/if \(st\.skipAhead && !S\.skipDone && skipAhead\(world, st, S, v, lead, c\)\) return null;/.test(m), 'missions.js: de etappe doet de doorrit');
  ok(/warpGasten\(world, \{ x: v\.x, y: v\.y \}, \{ meeVoertuig: v \}\)/.test(m.slice(m.indexOf('function skipAhead('))), 'Samen spelen: de gasten reizen mee');
}

console.log(`${n - bad}/${n} convoy checks passed`);
process.exit(bad ? 1 : 0);
