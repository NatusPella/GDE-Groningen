// Invariants of the game state (QA, 13-12): the rules that must hold at every frame, whatever the player did.
// Pure (no DOM, no THREE; it only reads the player through players.js), so the same rules run in the state fuzz (scripts/toestand_fuzz.mjs), the dev overlay
// (invariantoverlay.js), the run summary (runsummary.js) and the bot. A rule is { id, ernst, tekst }: 'fout' is a broken
// state (NaN, two exclusive modes, a counter that went back), 'waarschuwing' is a state that lasts too long without an
// owner (a camera override nobody holds, input blocked without a menu).
// Samen spelen: local per device; every player checks his own world, nothing is sent, no host right.
//   const watch = createInvariantWatch();
//   const list = watch.check(world, { busy, cinematic, menuOpen, progress }, dt);   // [] when everything holds
//   watch.noteLoad();   // after a load, a new game or joining a session: counters may start lower

import { hoofdspeler } from './players.js';
export const MODES = Object.freeze(['pigeonMode', 'heliRun', 'balloonRide', 'padelGame', 'activityGame', 'trainDriving']);
export const LIMITS = Object.freeze({
  hangS: 20,        // s: a camera override, blocked input or a pause without an owner
  respawnS: 40,     // s: safety.js forces a pending respawn after 25 s
  worldM: 2e6,      // m: further than this from the origin is not in the province
  underM: -60,      // m: safety.js rescues at -16
  moneyJump: 5e6,   // euro in one check
  vehicles: 3000, pedestrians: 3000, particles: 30000, bullets: 5000,
});

const fin = (v) => typeof v === 'number' && Number.isFinite(v);
const numOrMissing = (v) => v === undefined || v === null || fin(v);

// The rules that need no history. ctx: { busy, cinematic, menuOpen } as the game knows them (all optional).
export function checkState(w, ctx = {}, out = []) {
  const add = (id, tekst, ernst = 'fout') => { out.push({ id, ernst, tekst }); };
  if (!w) return out;
  const p = hoofdspeler(w);
  if (p) {
    for (const k of ['x', 'y', 'angle']) if (!fin(p[k])) add('nan-speler', `speler.${k} is ${p[k]}`);
    for (const k of ['z', 'vx', 'vy', 'vz']) if (!numOrMissing(p[k])) add('nan-speler', `speler.${k} is ${p[k]}`);
    if (fin(p.x) && fin(p.y) && (Math.abs(p.x) > LIMITS.worldM || Math.abs(p.y) > LIMITS.worldM)) add('buiten-wereld', `speler op ${Math.round(p.x)}, ${Math.round(p.y)}`);
    if (fin(p.z) && p.z < LIMITS.underM) add('onder-wereld', `speler op hoogte ${Math.round(p.z)}`);
    const v = p.inVehicle;
    if (v) {
      for (const k of ['x', 'y', 'angle', 'speed']) if (!fin(v[k])) add('nan-voertuig', `eigen voertuig.${k} is ${v[k]}`);
      if (p.water === 'swim') add('voertuig-en-zwemmen', 'de speler zit in een voertuig en zwemt tegelijk');
      if (p.ragdoll) add('voertuig-en-liggen', 'de speler zit in een voertuig en ligt tegelijk op de grond');
      if (Array.isArray(w.vehicles) && !w.vehicles.includes(v) && !v.special && !v.isTrain && !ctx.vehicleElsewhere) add('spookvoertuig', 'het voertuig van de speler staat niet in de wereld', 'waarschuwing');
    }
  }
  if (!fin(w.money)) add('nan-geld', `geld is ${w.money}`);
  else if (w.money < 0) add('geld-negatief', `geld is ${w.money}`);
  if (w.health !== undefined && (!fin(w.health) || w.health < 0 || w.health > 1000)) add('gezondheid', `gezondheid is ${w.health}`);
  if (w.armor !== undefined && (!fin(w.armor) || w.armor < 0)) add('pantser', `pantser is ${w.armor}`);
  if (w.wanted !== undefined && (!fin(w.wanted) || w.wanted < 0 || w.wanted > 5)) add('gezocht', `gezocht is ${w.wanted}`);
  if (w.clock !== undefined && (!fin(w.clock) || w.clock < 0 || w.clock > 24.001)) add('klok', `klok is ${w.clock}`);
  if (w.time !== undefined && !fin(w.time)) add('nan-tijd', `tijd is ${w.time}`);
  const active = MODES.filter((m) => !!w[m]);
  if (active.length > 1) add('dubbele-modus', `twee modi tegelijk: ${active.join(' en ')}`);
  if (Array.isArray(w.vehicles)) {
    if (w.vehicles.length > LIMITS.vehicles) add('list-groeit', `${w.vehicles.length} voertuigen`, 'waarschuwing');
    let bad = 0;
    for (let i = 0; i < w.vehicles.length && i < 600; i++) { const v = w.vehicles[i]; if (v && !(fin(v.x) && fin(v.y) && numOrMissing(v.angle) && numOrMissing(v.speed))) bad++; }
    if (bad) add('nan-voertuig', `${bad} voertuigen met een niet-eindige waarde`);
  }
  for (const k of ['pedestrians', 'particles', 'bullets']) if (Array.isArray(w[k]) && w[k].length > LIMITS[k]) add('list-groeit', `${w[k].length} ${k}`, 'waarschuwing');
  if (w.stats) for (const k of Object.keys(w.stats)) if (typeof w.stats[k] === 'number' && (!fin(w.stats[k]) || w.stats[k] < 0)) add('teller', `stats.${k} is ${w.stats[k]}`);
  return out;
}

// The rules over time: counters that only go up, and states that may not last without an owner.
export function createInvariantWatch(limits = {}) {
  const L = { ...LIMITS, ...limits };
  let prev = null, timers = {}, seen = new Map(), checks = 0;
  const hold = (key, on, dt) => { timers[key] = on ? (timers[key] || 0) + dt : 0; return timers[key]; };
  return {
    noteLoad() { prev = null; timers = {}; },
    reset() { prev = null; timers = {}; seen = new Map(); checks = 0; },
    check(w, ctx = {}, dt = 0) {
      const out = checkState(w, ctx, []);
      if (!w) return out;
      checks++;
      const add = (id, tekst, ernst = 'fout') => { out.push({ id, ernst, tekst }); };
      const d = fin(dt) && dt > 0 ? dt : 0;
      const progress = fin(ctx.progress) ? ctx.progress : null;
      if (prev) {
        if (fin(w.time) && fin(prev.time) && w.time < prev.time - 1e-6) add('tijd-terug', `tijd ging van ${prev.time.toFixed(2)} naar ${w.time.toFixed(2)}`);
        if (w.stats && prev.stats) for (const k of Object.keys(prev.stats)) if (fin(w.stats[k]) && w.stats[k] < prev.stats[k]) add('teller-terug', `stats.${k} ging van ${prev.stats[k]} naar ${w.stats[k]}`);
        if (progress !== null && prev.progress !== null && progress < prev.progress) add('voortgang-terug', `voortgang ging van ${prev.progress} naar ${progress}`);
        if (fin(w.money) && fin(prev.money) && Math.abs(w.money - prev.money) > L.moneyJump) add('geld-sprong', `geld sprong van ${prev.money} naar ${w.money}`, 'waarschuwing');
      }
      const owner = !!ctx.busy || !!ctx.cinematic || !!w.paused || !!ctx.menuOpen || MODES.some((m) => !!w[m]) || !!w.pendingRespawn || !!w.ritBezig;
      const h1 = hold('camera', !!w.cameraOverride && !owner, d);
      if (h1 > L.hangS) add('camera-hangt', `een camera-override zonder eigenaar staat al ${Math.round(h1)} s`, 'waarschuwing');
      const h2 = hold('invoer', !!(w.input && w.input.blocked) && !w.paused && !ctx.menuOpen, d);
      if (h2 > L.hangS) add('invoer-hangt', `de invoer is al ${Math.round(h2)} s geblokkeerd zonder menu`, 'waarschuwing');
      const h3 = hold('pauze', !!w.paused && ctx.menuOpen === false && !ctx.cinematic, d);
      if (h3 > L.hangS) add('pauze-hangt', `het spel staat al ${Math.round(h3)} s op pauze zonder menu`, 'waarschuwing');
      const h4 = hold('respawn', !!w.pendingRespawn, d);
      if (h4 > L.respawnS) add('respawn-hangt', `een herstart wacht al ${Math.round(h4)} s`);
      const h5 = hold('vast', !!w.challengeHoldPlayer && !w.challenge && !ctx.busy, d);
      if (h5 > L.hangS) add('speler-vastgehouden', `de speler wordt al ${Math.round(h5)} s vastgehouden zonder uitdaging`, 'waarschuwing');
      prev = { time: w.time, money: w.money, stats: w.stats ? { ...w.stats } : null, progress };
      for (const v of out) { const e = seen.get(v.id); if (e) { e.n++; e.laatst = v.tekst; } else seen.set(v.id, { id: v.id, ernst: v.ernst, n: 1, eerst: v.tekst, laatst: v.tekst, bij: fin(w.time) ? Math.round(w.time) : null }); }
      return out;
    },
    // everything seen since the start (or reset), for the run summary
    totals() { return { checks, list: [...seen.values()].sort((a, b) => (a.ernst === b.ernst ? b.n - a.n : a.ernst === 'fout' ? -1 : 1)) }; },
  };
}

export const fouten = (list) => list.filter((v) => v.ernst === 'fout');
