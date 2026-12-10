import { noteMoney } from './finance.js'; // #1460: elke post met een naam in het kasboek
import { hoofdspeler } from './players.js';
// Hooks the travel beats (reisbeats.js, reiskeuze.js) into the story director (#97).
// Behind ?reizen and only in the new arc. story.js calls tickStoryTravel() once a
// frame for the current step; everything it decides is in the pure functions below.
//
// A beat is offered once per step (flag 'reis:<id>' in the save's story flags, so
// no new storage key): when the step has a beat, the player is more than a jump
// away from where it starts, and nothing else holds the screen. A step that is
// already near its start is marked as handled without asking.
import { REISBEATS, beatFor } from './reisbeats.js';
import { needsBeat } from './reistijd.js';
import { arrival, travelOptions, RIDES } from './reiskeuze.js';
import { reisPlace } from './storyreis.js';
import { klokSprongMag, meerSpelers } from './coopgroep.js';
import { warpGasten } from './groepwarp.js';
import { sfxEvent } from './sfx/haken.js';

// where the trip ends: the travel step's own place; the guide can point somewhere else for a moment ("first to your garage", #311)
export const destOf = (step, g) => (step && step.goal && step.goal.type === 'reis' && step.goal.at ? reisPlace(step) : g);

export const REIS_FLAG = (id) => `reis:${id}`;

// #947: the travel panel opened right after a mission, while the player still
// stood next to Tessa. A travel beat belongs to a deliberate travel action: the
// player got into a moving vehicle or has already covered part of the way to
// the goal. Until then the question waits; the map ("Reis erheen") keeps working.
export const TRAVEL_START_M = 60;
export const TRAVEL_MOVING_SPEED = 2; // m/s

// 'vraag' | 'sla-over' | 'wacht' | null
export function decideTravel({ on, beat, handled, busy, dist, progress = 0, moving = false }) {
  if (!on || !beat || handled) return null;
  if (busy || !(dist >= 0)) return null;
  if (!needsBeat(dist)) return 'sla-over';
  if (!moving && !(progress >= TRAVEL_START_M)) return 'wacht';
  return 'vraag';
}

// What the world does for a choice. Pure over a small world-like object:
// { player, companion, clock, money, addMessage } -> returns the effects it applied.
export function applyTravel(w, beat, choice, dest) {
  const a = arrival(beat, choice);
  if (!a) return null;
  // driving yourself runs on the game clock; the others add the real time
  if (choice !== 'zelf' && typeof w.clock === 'number' && klokSprongMag(w)) w.clock = (w.clock + a.clockMinutes / 60) % 24; // met meer spelers springt de klok niet (#452)
  if (choice !== 'zelf' && dest) { placeParty(w, dest); sfxEvent(w, 'ui_travel_whoosh'); }   // SFX ronde 6: het scherm wisselt (UI-bus, lokaal: elke speler reist in zijn eigen spel)
  return a;
}

// The player, their vehicle and the companion stand at dest (travel beats, and the retry prompt of missions.js, #214).
export function placeParty(w, dest) {
  const p = hoofdspeler(w);
  p.x = dest.x; p.y = dest.y; p.vx = 0; p.vy = 0;
  // the vehicle comes along (#97): it stands at the goal with you
  if (p.inVehicle) { p.inVehicle.x = dest.x; p.inVehicle.y = dest.y; p.inVehicle.speed = 0; }
  const c = w.companion;
  if (c && c.state !== 'dead' && !meerSpelers(w)) { c.x = dest.x + 1.5; c.y = dest.y; c.vx = 0; c.vy = 0; }
  warpGasten(w, dest, { meeVoertuig: p.inVehicle || null }); // Samen spelen: de gasten reizen mee; wie in het voertuig zit, zit al goed
}

// reward for driving yourself is paid on arrival (within `AT_M` of the start)
export const AT_M = 120;
export function selfArrivalMoney(a, dist) {
  return a && a.money > 0 && dist <= AT_M ? a.money : 0;
}

// tickStoryTravel calls ride(option, dest); the ride scene (reisrit.js) wants (world, option, dest): bind the world.
// Passed bare, the ride threw on its first line and a chosen 'Met de trein' did nothing at all (speeltestlus).
export const rideWith = (world, startRide) => (option, dest) => startRide(world, option, dest);

let asking = false;
const pendingSelf = new Map();
// #947: the distance to the goal when this step began, per step: the difference
// is the real trip the player has already made.
const tripStart = new Map();

// The scene option for riding along: reisrit.js plays it (skip with space).
// Without a stops list the subtitles say "Instappen"/"Onderweg" only.
export function rideOption(beat) {
  const o = travelOptions(beat).options.find((x) => x.id === 'meerijden');
  const ride = RIDES[beat.ride] || RIDES.lift;
  return {
    id: ride.mode === 'auto' ? 'auto' : beat.ride, label: ride.label, etaS: o.clockS, price: 0, lines: [],
    stops: [{ name: beat.from || '', kind: 'halte' }, { name: beat.to || '', kind: 'halte' }],
  };
}

// per frame. ctx: { on, step, state.flags, busy, world, ask(beat)->Promise (optional, #1091: without it no panel opens), ride(optie,dest)->Promise, script }
export function tickStoryTravel(ctx) {
  const { on, step, flags, world: w, ask, script } = ctx;
  if (!on || !step || step.end) return;
  const beat = beatFor(step.id, script);
  const g = destOf(step, w.storyGuide);
  // reward when the self-driven trip arrives
  const pend = pendingSelf.get(step.id);
  if (pend && g) {
    const d = Math.hypot(g.x - hoofdspeler(w).x, g.y - hoofdspeler(w).y);
    const m = selfArrivalMoney(pend, d);
    if (m) { noteMoney('Reizen'); w.money += m; w.addMessage(`Zelf gereden: €${m}`, 3, { kind: 'geld' }); pendingSelf.delete(step.id); }
  }
  if (asking || !beat || !g) return;
  const dist = Math.hypot(g.x - hoofdspeler(w).x, g.y - hoofdspeler(w).y);
  // #947: the first time this step is far enough away, remember how far the goal
  // was. The travel beat only asks once the player is really travelling.
  let start = tripStart.get(step.id);
  if (start === undefined && dist >= 0) { start = dist; tripStart.set(step.id, start); }
  const p = hoofdspeler(w);
  const moving = !!(p.inVehicle && Math.abs(p.inVehicle.speed || 0) > TRAVEL_MOVING_SPEED);
  const progress = start === undefined ? 0 : Math.max(0, start - dist);
  const d = decideTravel({ on, beat, handled: flags.has(REIS_FLAG(step.id)), busy: ctx.busy, dist, progress, moving });
  if (d === 'sla-over') { flags.add(REIS_FLAG(step.id)); tripStart.delete(step.id); return; }
  if (d !== 'vraag') return;
  // #1091: zonder ask() geen keuzescherm met 1, 2 en 3: de stap is afgehandeld en de lichte hint (ovhintlive.js) wijst op taxi en OV;
  // de bewuste keuze blijft op de kaart (Reis erheen). Zelf rijden of lopen is gewoon het spel.
  if (typeof ask !== 'function') { flags.add(REIS_FLAG(step.id)); tripStart.delete(step.id); return; }
  asking = true;
  Promise.resolve(ask(beat)).then((choice) => {
    flags.add(REIS_FLAG(step.id));
    tripStart.delete(step.id);
    if (choice === 'meerijden' && ctx.ride) {
      // een rit die faalt (fout in de scène) is geen vastloper: dan komt de speler direct aan, zoals zonder scène
      return Promise.resolve().then(() => ctx.ride(rideOption(beat), { x: g.x, y: g.y, name: beat.to })).catch(() => null).then((r) => {
        if (r && r.aangekomen) return;
        applyTravel(w, beat, choice, g); // no scene possible: arrive directly
        w.addMessage(`Aangekomen in ${beat.to}`, 4, { kind: 'reis' });
      });
    }
    const a = applyTravel(w, beat, choice, g);
    if (!a) return;
    if (choice === 'zelf') pendingSelf.set(step.id, a);
    else {
      for (const l of a.subtitles) w.addMessage(l, 4);
      w.addMessage(`Aangekomen in ${beat.to}`, 4, { kind: 'reis' });
    }
  }).finally(() => { asking = false; });
}

export const hasBeat = (id) => !!REISBEATS[id];

