// Invariants of the game state (audit state machines 13-12, docs/STATEMACHINE-FIXES-13-12.md and
// docs/INVARIANTEN-FUZZ-13-12.md). A list of pure predicates over `world`: each one is a rule that held in every
// finding of the audit until a bug broke it (money in flight without a thief, a vote without voters, a pause nobody
// owns). Dev mode checks them once per frame (invariantslive.js); the state fuzz test of the QA squad runs them after
// every step. Pure: no DOM, no THREE, no game modules besides the two pure helpers below, so it loads in plain node.
//
//   const checker = createInvariantChecker();
//   const broken = checker.check(world, ctx);   // [{ id, detail, holders }]
//
// `ctx` carries what is not on the world object (all optional):
//   player      the body of this device (players.js hoofdspeler); default world.player
//   screens     { pauzemenu, kaart, winkel, wachtscherm, wiel }: which modal screens are open
//   cinematic   a cutscene is playing
//   machines    live machines of statemachine.js (default: trackedMachines())
// A rule that may be false for a moment (a value set one frame before its partner) has a `grace`: the number of
// consecutive checks it must fail before it is reported. The checker keeps those counters; the predicates are pure.
// Samen spelen: every rule is about this device's own world object. On a guest the vehicles and the vote live with
// the host, so the rules that need them say nothing there.
import { hoofdspeler } from './players.js';
import { pauseHolders } from './holds.js';
import { trackedMachines, overLimit } from './statemachine.js';

const playerOf = (w, ctx) => (ctx && ctx.player) || hoofdspeler(w);
const isGuest = (w) => !!(w && w.coopNet && w.coopNet.role === 'client') || (w && w.coopRole === 'client');
const guests = (n) => (n && n.hub && n.hub.roster && Array.isArray(n.hub.roster.spelers) ? n.hub.roster.spelers.filter((s) => s.slot !== 0 && s.verbinding !== 'lost') : []);
// a handover that is switching sessions: the pause stands while there is no session for a moment (coophostwissel.js wisselBezig)
const handoverBusy = (w, ctx) => (ctx && ctx.wisselBezig !== undefined ? !!ctx.wisselBezig : !!(w && w.coopWissel && (w.coopWissel.pauze || w.coopWissel.val || w.coopWissel.verbindt || w.coopWissel.overname)));

// { id, grace?, test(world, ctx) -> '' | detail }. A detail string means the rule is broken.
export const INVARIANTS = Object.freeze([
  {
    // p.inVehicle and v.driver say the same thing (finding 37): a seat without a driver, or a driver without a seat
    id: 'bestuurder-en-stoel',
    grace: 2,
    test(w, ctx) {
      const p = playerOf(w, ctx);
      if (!p || isGuest(w) || !Array.isArray(w.vehicles)) return '';
      for (const v of w.vehicles) {
        const drives = v.driver === 'player', sits = p.inVehicle === v;
        if (drives && !sits) return 'een voertuig heeft de speler als bestuurder, maar de speler zit er niet in';
        // the other way round only without any driver: a heli run, a trailer shot or a given-away wheel (Samen spelen) seat the player next to another driver
        if (sits && !drives && v.driver == null && !w.heliRun && w.coopWielSlot == null && !(ctx && ctx.cinematic)) return 'de speler zit in een voertuig zonder bestuurder';
      }
      return '';
    },
  },
  {
    id: 'voertuig-en-zwemmen',
    grace: 2,
    test(w, ctx) { const p = playerOf(w, ctx); return p && p.inVehicle && p.swimming ? 'de speler zit in een voertuig en zwemt tegelijk' : ''; },
  },
  {
    // a minigame does not go on while the player is down (finding 13)
    id: 'activiteit-en-neer',
    grace: 3,
    test(w) { return w.activityGame && w.pendingRespawn ? `de activiteit '${w.activityGame}' loopt door terwijl de speler neer is` : ''; },
  },
  {
    id: 'duif-en-voertuig',
    grace: 2,
    test(w, ctx) { const p = playerOf(w, ctx); return w.pigeonMode && p && p.inVehicle ? 'duifstand terwijl de speler in een voertuig zit' : ''; },
  },
  {
    // no health without the respawn flow (finding 11): "dood zonder dood" lasted eight seconds
    id: 'dood-zonder-respawn',
    grace: 3,
    test(w) { return Number.isFinite(w.health) && w.health <= 0 && !w.pendingRespawn && !w.pigeonMode ? 'gezondheid 0 zonder pendingRespawn' : ''; },
  },
  {
    // a pause has an owner with a name (findings 7 and 37)
    id: 'pauze-zonder-houder',
    grace: 2,
    test(w, ctx) {
      if (!w.paused) return '';
      const named = pauseHolders(w, ctx && ctx.screens);
      return named.length || w.uiPaused ? '' : 'world.paused zonder houder';
    },
  },
  {
    id: 'pauze-houder-zonder-pauze',
    grace: 3,
    // a load hold that nobody turns into a pause: the screen that set it is gone, or phone.js does not run (finding 37)
    test(w) { return !w.paused && !w.uiPaused && Object.keys(w.loadHolds || {}).length ? `houder zonder pauze: ${Object.keys(w.loadHolds).join(', ')}` : ''; },
  },
  {
    // the wait screen belongs to a session (findings 8 and 28)
    id: 'wachtscherm-zonder-sessie',
    grace: 3,
    test(w, ctx) { return w.coopHold && !w.coopNet && !handoverBusy(w, ctx) ? 'world.coopHold zonder sessie' : ''; },
  },
  {
    // money in flight means a thief on the run (finding 1)
    id: 'geld-onderweg-zonder-jacht',
    grace: 4,
    test(w, ctx) {
      if (!(w.walletInFlight > 0)) return '';
      const chase = ctx && ctx.mugging !== undefined ? !!ctx.mugging : !!w.muggerChase;
      return chase ? '' : `walletInFlight ${w.walletInFlight} zonder lopende jacht`;
    },
  },
  {
    id: 'jacht-zonder-geld',
    grace: 4,
    test(w) { return w.muggerChase && !(w.walletInFlight > 0) ? 'een dief op de kaart zonder geld onderweg' : ''; },
  },
  {
    // one modal screen at a time (findings 10 and 21)
    id: 'twee-schermen',
    grace: 2,
    test(w, ctx) {
      const open = Object.entries((ctx && ctx.screens) || {}).filter(([, v]) => v).map(([k]) => k);
      return open.length > 1 ? `tegelijk open: ${open.join(', ')}` : '';
    },
  },
  {
    // a vote needs voters and ends within its limit (finding 3)
    id: 'stemming-zonder-gasten',
    grace: 3,
    test(w) {
      const n = w.coopNet;
      if (!n || n.role !== 'host' || !(n.stem || n.kick)) return '';
      if (!guests(n).length) return 'een stemming loopt zonder gasten';
      const st = (n.stem || n.kick).st;
      return st && Number.isFinite(st.rest) && st.rest < -2 ? 'een stemming loopt voorbij haar tijd' : '';
    },
  },
  {
    // the question of the host is the vote that runs (finding 3: the question stayed after the vote)
    id: 'stemvraag-zonder-stemming',
    grace: 3,
    test(w) {
      const n = w.coopNet, q = w.coopStem;
      return q && q.host && !(n && (n.stem || n.kick)) ? 'de stemvraag van wie het spel opende staat er zonder stemming' : '';
    },
  },
  {
    // session state does not outlive the session (finding 28)
    id: 'sessieresten',
    grace: 3,
    test(w, ctx) {
      if (w.coopNet || handoverBusy(w, ctx)) return '';
      const left = ['coopWachtOp', 'coopStem', 'coopGastVraag', 'coopKeuze', 'coopUitnodiging'].filter((k) => w[k]);
      return left.length ? `zonder sessie staat nog: ${left.join(', ')}` : '';
    },
  },
  {
    // no machine longer in a state than its limit (statemachine.js)
    id: 'machine-over-tijd',
    grace: 2,
    test(w, ctx) {
      const over = ((ctx && ctx.machines) || trackedMachines()).filter(overLimit);
      return over.length ? over.map((m) => `${m.name}:${m.state} ${m.since.toFixed(1)} s > ${m.maxS} s`).join(', ') : '';
    },
  },
]);

// One check without memory: every rule that is broken right now, grace ignored.
export function brokenNow(world, ctx = null, rules = INVARIANTS) {
  const out = [];
  if (!world) return out;
  for (const r of rules) {
    let detail = '';
    try { detail = r.test(world, ctx) || ''; } catch (e) { detail = `de regel zelf gooide: ${e && e.message}`; }
    if (detail) out.push({ id: r.id, detail });
  }
  return out;
}

// The checker with the grace counters. check() returns the rules that have been broken for at least their grace,
// each with the holders of the pause at that moment (who keeps the world still).
export function createInvariantChecker(rules = INVARIANTS) {
  const streak = new Map();
  return {
    check(world, ctx = null) {
      const now = new Map(brokenNow(world, ctx, rules).map((b) => [b.id, b.detail]));
      const out = [];
      for (const r of rules) {
        if (!now.has(r.id)) { streak.delete(r.id); continue; }
        const n = (streak.get(r.id) || 0) + 1;
        streak.set(r.id, n);
        if (n >= (r.grace || 1)) out.push({ id: r.id, detail: now.get(r.id), holders: pauseHolders(world, ctx && ctx.screens), checks: n });
      }
      return out;
    },
    reset() { streak.clear(); },
  };
}

// For a log line: at most once per `everyS` seconds per rule (the dev checker).
export function createThrottle(everyS = 1) {
  const last = new Map();
  return (id, nowS) => { const t = last.get(id); if (t !== undefined && nowS - t < everyS) return false; last.set(id, nowS); return true; };
}
