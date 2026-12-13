// Shared mutable game state. Every system (vehicles, pedestrians, combat,
// police, missions, hud) receives this same object and reads/writes the
// arrays and fields it owns. See ARCHITECTURE.md for the full contract.
import { noteMoney } from './finance.js';
import { START_MONEY, deathFine, NEER_MELDING } from './economy.js';
import { scaleFine } from './difficulty.js';
import { hoofdspeler } from './players.js'; // de speler van dit apparaat (#500)
import { isMissionActive } from './missionquery.js';
import { missionFailFine } from './missioncheckpoint.js';
import { runReset } from './lifecycle.js';
import { placeNear, herplaats } from './placenear.js'; // P28: plaatsing die op de tegels wacht

export const STAT_DEFAULTS = { kills: 0, pedKills: 0, copKills: 0, missionsDone: 0, playerWrecks: 0, heistsDone: 0, racesWon: 0, inbraken: 0, inbraakBuit: 0, inbraakGesprek: 0 };

// The counters a loaded save gives: the defaults, then the save's own values; a
// counter the save lacks is 0, not whatever this session had reached.
export function statsFromSave(saved) {
  const out = { ...STAT_DEFAULTS };
  for (const k of Object.keys(out)) {
    const v = saved && saved[k];
    out[k] = typeof v === 'number' && Number.isFinite(v) ? Math.max(0, v) : STAT_DEFAULTS[k];
  }
  return out;
}

export class World {
  constructor(map, input, player) {
    this.map = map;
    this.input = input;
    this.player = player;

    this.vehicles = [];
    this.pedestrians = [];
    this.bullets = [];
    this.particles = [];

    this.wanted = 0; // 0-5, any system may increase it; police.js owns decay + spawns
    this.wantedDecayTimer = 0; // police.js's own bookkeeping, other systems don't touch this
    this.money = START_MONEY; // starting budget: a first pistol or a few snacks
    this.health = 100;
    this.armor = 0;
    this.weapon = 'fists';
    this.ammo = {};
    this.mission = null; // {type, label, timeLeft, ...} for hud.js to render
    this.stats = { ...STAT_DEFAULTS };
    this.onRespawn = []; // (world, {busted}) callbacks, run at the end of respawnPlayer

    this.spawnPoint = { x: player.x, y: player.y };
    this.time = 0;
    this.messages = []; // {text, key, until}: recent messages, read by audio.js for its reaction lines
    this.cardSink = null; // hudcards.js: shows them as HUD cards
  }

  // A short message for the player. It shows as a HUD card (hudcards.js
  // picks a category, drops redundant ones and says a few out loud) and
  // stays in world.messages for the audio reactions. opts.kind forces a
  // category (missie, bijbaan, geld, politie, gevaar, prestatie, tip),
  // opts.key replaces an earlier message with the same key (toggles,
  // counters; identical texts always replace each other), opts.exact keeps
  // the caller's duration (countdowns, shown big in the middle).
  addMessage(text, duration = 3, opts = {}) {
    const key = opts.key || text;
    this.messages = this.messages.filter((m) => (m.key || m.text) !== key);
    const d = opts.exact ? duration : Math.max(duration, readingSeconds(text));
    this.messages.push({ text, key, until: this.time + d, kind: opts.kind || null, kicker: opts.kicker || null }); // kind en kicker: de UI-geluiden (sfx/uitaal.js) kiezen er een geluid mee
    while (this.messages.length > MAX_MESSAGES) this.messages.shift();
    if (this.cardSink) this.cardSink(text, d, opts);
  }
}

const MAX_MESSAGES = 4;

// Comfortable on-screen time for a line of HUD text.
export function readingSeconds(text) {
  return Math.max(3, 1.2 + 0.06 * String(text || '').length);
}

// Shared "player died / got busted" recovery flow — used by combat.js (health
// hits 0) and police.js (busted while wanted). Lives here (not in either
// module) so neither has to import the other.
// Death/arrest: announce it now and let cinematics.js play the FLAUWGEVALLEN /
// OPGEPAKT slow-motion shot, which calls respawnPlayer when it ends.
export function requestRespawn(world, opts = {}) {
  if (world.pendingRespawn) return;
  // Neergaan met sterren kost dezelfde boete als opgepakt worden (besluit coördinator 09-12, S1 #1475); zonder sterren de
  // ziekenhuisrekening (besluit eigenaar 11-12, G40: je mist een deel van je contant geld, spullen en wapens houd je).
  // Dood door een medespeler (PvP) loopt via multiplayerpvpwereld.js en komt hier niet langs.
  let moneyPenalty = opts.moneyPenalty;
  if (!opts.busted && !(moneyPenalty > 0)) {
    const p = hoofdspeler(world);
    moneyPenalty = scaleFine(deathFine(world.wanted, world.money, p && p.inVehicle));
  }
  // G41 (besluit eigenaar 11-12): falen tijdens een missie kost niets; de missie begint opnieuw bij de laatste stap
  const rest = { ...opts };
  delete rest.moneyPenalty;
  moneyPenalty = missionFailFine(moneyPenalty, isMissionActive());
  world.pendingRespawn = { ...rest, ...(moneyPenalty > 0 ? { moneyPenalty } : null), announced: true };
  world.addMessage(opts.busted ? 'OPGEPAKT' : NEER_MELDING, 3.5);
}

// spot: {x, y, angle?, name?} chosen by respawn.js (hospital / police
// station); without it the player comes back at a random landmark.
export function respawnPlayer(world, { busted = false, moneyPenalty = 0, announced = false, spot: at = null } = {}) {
  const p = world.player;
  if (world.pigeonMode && world.pigeonActions) world.pigeonActions.stop();
  if (p.inVehicle) {
    const v = p.inVehicle;
    v.driver = null;
    v.speed = 0;
    v.driftX = 0;
    v.driftY = 0;
    p.inVehicle = null;
  }
  p.vx = 0;
  p.vy = 0;
  p.gz = 0;
  p.z = 0;
  p.vz = 0;
  p.vault = null;
  p.perch = null;
  p.crack = null;
  if (p.water && p.leaveWater) p.leaveWater();
  p.climb = null;
  const landmarks = world.map.meta.landmarks || [];
  const pick = at || (landmarks.length ? landmarks[Math.floor(Math.random() * landmarks.length)] : world.spawnPoint);
  const spot = at || placeNear(world.map, pick.x, pick.y, { radius: 400, token: 'respawn', settled: herplaats(p) }); // P28: wacht op de tegels bij een verre herstart
  const sx = spot.x, sy = spot.y;
  p.x = sx;
  p.y = sy;
  if (at && Number.isFinite(at.angle)) p.angle = at.angle;
  // the camera starts behind the new facing, not wherever it looked before (into the bureau's wall)
  world.camYaw = p.angle;
  if (pick.name && !at) world.spawnLandmarkName = pick.name;
  world.health = 100;
  world.armor = 0;
  const hadStars = (world.wanted | 0) > 0;
  world.wanted = 0;
  world.wantedDecayTimer = 0;
  world.armorBag = 0;
  world.crimeHeat = null; // after flauwvallen or OPGEPAKT the heat of small offences starts clean too (crime.js, #1296)
  // het kasboek (finance.js) boekt de boete als Boetes, niet als Overige uitgaven; flauwgevallen zonder sterren is de ziekenhuisrekening (G40)
  if (moneyPenalty > 0) noteMoney(busted || hadStars ? 'Boetes' : 'Ziekenhuis');
  world.money = Math.max(0, world.money - moneyPenalty);
  if (!announced) world.addMessage(busted ? 'OPGEPAKT' : NEER_MELDING, 3.5);
  if (pick.name) world.addMessage(at && at.message ? at.message : `Je respawnt bij ${pick.name}`, 4);
  for (const fn of world.onRespawn) fn(world, { busted });
  runReset('respawn', world, { busted }); // what modules registered themselves (lifecycle.js): the photo mode, the wheels
}
