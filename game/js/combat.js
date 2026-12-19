import { normalizeAngle, isInWater, WATER_Y, closestPointOnSegment, frameDecay } from './util.js';
import { noteKnal } from './knal.js'; // #1627: dieren horen een schot
import { requestRespawn } from './world.js';
import { recordStarSafe } from './reputationlive.js'; // golf4-g2: elke ster raakt je naam, ook die van een getuige, een inbraak of een aangevallen agent
import { damageTakenFactor } from './difficulty.js'; // #1169
import { surfaceUnder } from './vehicle.js';
import { wallOnPath } from './wallpath.js';
import { wreckVehicle } from './vehiclewreck.js';
export { wallOnPath, wreckVehicle };
import { knockDown } from './ragdoll.js';
import { bloodSpray, bleedPed } from './gore3d.js';
import { DEAD_DURATION } from './pedconst.js';
import { WEAPONS, WEAPON_KEYS, SLOTS, isMeleeWeapon, isRangedWeapon, isGunWeapon, shotCooldown } from './weapons.js';
import { gunfireCounts, gunfireDue, gunfireSeverity, GUNFIRE } from './gunfirerules.js'; // G47: guns bring stars faster
import { activeStage } from './missionquery.js';
import { weaponShop } from './weapons.js';
import { SHOP_TYPES } from './shopdata.js'; // G47: where an empty weapon's rounds are sold
import { setCombatEffect, getCombatEffect } from './combateffect.js';
export { getCombatEffect };
import { propOnBulletPath, shootProp } from './breakables.js';
import { reportCrime } from './crime.js';
import { markPlayerHit, meleeSparesVehicle } from './meleecrime.js'; // alleen een echte treffer telt als misdrijf (#1356)
import { gunShotFx, gunImpactFx } from './gunfx3d.js';
import { updateAim, aimFireAngle, aimedTargetDistance } from './aimassist.js';
import { scopeShot } from './scopeaim.js';
import { propsInRadius } from './breakables.js';
import { getSettings } from './settings.js';
import { assistDamage } from './assistlive.js';
import { squirtWater, throwExplosive, updateThrowables } from './throwables.js';
import { noteWantedWhy } from './wantedwhy.js';
import { dropWeapon } from './weapondrops.js'; // een neergeslagen agent laat zijn dienstpistool vallen (policedrop.js, besluit eigenaar 11-12)
import { copDropsWeapon, POLICE_WEAPON } from './policedrop.js';
import { gastAanval, gastLichamen } from './coopbestuur.js';
import { pvpSlag, pvpKogel } from './multiplayerpvpwereld.js'; // spelers tegen elkaar, alleen als beiden niet op passief staan (#447)
import { wantedVan, zetWantedVan } from './coopgezocht.js';
import { hoofdspeler } from './spelersregister.js'; // de speler achter dit scherm (#446); politie en gezocht blijven per speler
import { nieuweCombo, comboSlag, comboUitslag } from './meleecombo.js'; // de melee-reeks (#492)
import { nieuweBlok, blokkeer, herstel, blokActief, schadeNaBlok } from './blockregels.js'; // blokkeren met een slagwapen (#492)
import { requestRiderOff } from './bikerider.js'; // een fietser van de fiets slaan (#944)
import { sfxEvent } from './sfx/haken.js'; // het wapen wisselt: een kort klikje op de eigen UI-bus
import { steadiness, kickFactor, makeHitMark, markHit } from './combatfeel.js'; // stance steadies or widens a shot; hit confirmation for the local player
import { maakAanvalsbuffer } from './attackbuffer.js'; // A023: een tik tijdens de afkoeltijd telt zodra het wapen weer kan
import { pedBeschermd } from './kindveilig.js'; // kinderen en tieners zijn nooit te raken (#1460)
import { kindSchrik } from './pedestrians.js';
import { wielWapens, terugvalWapen, slotMessage } from './ammorules.js'; // het wiel slaat lege wapens over; na het laatste stuk een ander wapen

export { WEAPONS, WEAPON_KEYS, isMeleeWeapon, isRangedWeapon, isGunWeapon };

// Een wapen is van jou zodra je het hebt gekocht of gevonden, ook als de patronen op zijn (#437): de sleutel staat dan in world.ammo (met 0).
export function hasWeapon(world, key) {
  const w = WEAPONS[key];
  return !!w && (w.ammo === Infinity || Number.isFinite(world.ammo[key]));
}

// Er zit nog iets in om mee te schieten of te slaan.
export function hasAmmo(world, key) {
  const w = WEAPONS[key];
  return !!w && (w.ammo === Infinity || (world.ammo[key] || 0) > 0);
}


let fireTimer = 0;
const aanvalsbuffer = maakAanvalsbuffer();
let punchSide = -1; // alternates left/right jabs // {type:'muzzle'|'melee'|'squirt'|'throw', angle, until} — local fx state, not shared on world
let pendingSwing = null;
let lockedPed = null; // the soft-locked target, reachable a step further than the swing


// Number key n: the owned weapons of slot n; pressing it again cycles them.
function selectWeaponSlot(world, slot) {
  const own = WEAPON_KEYS.filter((k) => WEAPONS[k].slot === slot && hasWeapon(world, k));
  if (!own.length) return false;
  world.weapon = own[(own.indexOf(world.weapon) + 1) % own.length];
  return true;
}

// Mouse wheel cycles through the weapons you have ammo for (fists always).
// Trackpads send many small deltas, so it steps once per WHEEL_STEP of
// scroll with a short cooldown instead of once per event.
const WHEEL_STEP = 60;
const WHEEL_COOLDOWN = 0.12;
let wheelAcc = 0;
let wheelCooldown = 0;

function cycleWeaponByWheel(dt, world, input) {
  wheelCooldown = Math.max(0, wheelCooldown - dt);
  wheelAcc += input.mouse.wheel || 0;
  if (Math.abs(wheelAcc) < WHEEL_STEP || wheelCooldown > 0) {
    if (!input.mouse.wheel) wheelAcc *= frameDecay(0.9, dt); // forget a half-finished scroll, at the same pace at any frame rate (#1285)
    return;
  }
  const dir = wheelAcc > 0 ? 1 : -1;
  wheelAcc = 0;
  wheelCooldown = WHEEL_COOLDOWN;
  const usable = wielWapens(WEAPON_KEYS, (k) => hasWeapon(world, k), (k) => hasAmmo(world, k), world.weapon);
  if (usable.length < 2) return;
  const i = Math.max(0, usable.indexOf(world.weapon));
  const volgende = usable[(i + dir + usable.length) % usable.length];
  if (volgende !== world.weapon) sfxEvent(world, 'ui_item_equip');
  world.weapon = volgende;
}

// De blokstand van de speler achter dit scherm (#492). Hij staat in de wereld zodat een geblokkeerde slag ook bij een gast
// te zien is (multiplayerpvpwereld.js) en de tests hem kunnen zetten.
export function blokVan(world) {
  return world.blok || (world.blok = nieuweBlok());
}

export function updateCombat(dt, world) {
  fireTimer = Math.max(0, fireTimer - dt);

  const { input } = world;
  // a minigame (padel, the fuse box) owns the mouse buttons and number keys
  if (world.padelGame || world.minigameUntil > world.time) { world.scoped = false; pendingSwing = null; if (world.blok) herstel(world.blok, world.time || 0); return; }
  if (!hasWeapon(world, world.weapon)) world.weapon = 'fists';
  for (let i = 1; i <= SLOTS; i++) {
    if (input.wasPressed(String(i))) {
      const vorig = world.weapon;
      const gelukt = selectWeaponSlot(world, i);
      const leeg = gelukt && !hasAmmo(world, world.weapon);
      if (gelukt && world.weapon !== vorig) sfxEvent(world, 'ui_item_equip');
      const tekst = slotMessage(i, gelukt, leeg && world.weapon !== vorig, (SHOP_TYPES[weaponShop(world.weapon)] || SHOP_TYPES.wapens).chain);
      if (tekst && world.addMessage) world.addMessage(tekst, 2);
    }
  }
  cycleWeaponByWheel(dt, world, input);
  const p = hoofdspeler(world);
  // a swing still winding up does not land once the player is down (dead or arrested) or got into a vehicle (#1285)
  if (pendingSwing && (world.health <= 0 || world.pendingRespawn || p.inVehicle)) pendingSwing = null;
  const weapon = WEAPONS[world.weapon];
  world.scoped = !!weapon.scope && !p.inVehicle && !p.swimming && !!input.mouse.rightDown && !world.paused;
  // De blokstand (#492): met een slagwapen in de hand blokkeert de rechtermuisknop; met een vuurwapen blijft rechts richten.
  // In een voertuig of in het water gaat het niet en in een menu staat de wereld stil.
  const kanBlokkeren = weapon.kind === 'melee' && !p.inVehicle && !p.swimming && !world.paused;
  blokkeer(blokVan(world), world.time || 0, kanBlokkeren && !!input.mouse.rightDown);
  // from a car window only guns (and the water pistol) work
  const usable = !p.inVehicle || weapon.kind === 'gun' || weapon.kind === 'water';
  updateAim(dt, world, usable && weapon.kind !== 'melee' ? weapon.range : 0);

  if (pendingSwing && world.time >= pendingSwing.at) {
    const s = pendingSwing;
    pendingSwing = null;
    meleeHit(world, s.angle, s.weapon, s.key);
  }

  if (!aanvalsbuffer.wil(!!input.mouse.down, world.time || 0) || fireTimer > 0 || !usable || !hasWeapon(world, world.weapon)) return;
  aanvalsbuffer.verbruik();
  if (!hasAmmo(world, world.weapon)) {
    // leeg: alleen het klikje, het wapen blijft in je hand en in je bezit
    fireTimer = 0.5;
    weaponSound(world, { sub: 'empty', weapon: world.weapon, x: p.x, y: p.y });
    return;
  }

  // aim = current facing: on foot player.js turns the body to the camera
  // heading while the mouse button is held; driving, the car's heading
  let angle = p.inVehicle ? p.inVehicle.angle : p.angle;
  fireTimer = shotCooldown(world, world.weapon); // G47: the dubbelloops reloads after its second barrel

  if (weapon.kind === 'melee') {
    meleeAttack(world, angle, weapon);
    return;
  }
  // through the scope the shot goes exactly where the crosshair is: the
  // camera's heading, no aim assist
  const scoped = world.scoped && weapon.kind === 'gun' && !p.inVehicle;
  angle = scoped ? world.camYaw ?? angle : aimFireAngle(world, angle, weapon);
  if (weapon.kind === 'gun') fireGun(world, angle, weapon, scoped);
  else if (weapon.kind === 'water') {
    setCombatEffect({ type: 'squirt', angle, until: world.time + 0.06, start: world.time, weapon: world.weapon });
    squirtWater(world, angle, weapon);
  } else {
    setCombatEffect({ type: 'throw', angle, until: world.time + 0.3, start: world.time, weapon: world.weapon });
    throwExplosive(world, world.weapon, angle, weapon, aimedTargetDistance(world));
  }
  world.ammo[world.weapon]--;
  // het laatste stuk van iets wat je gooit of leegspuit: je hand blijft niet leeg met een klikje, het volgende wapen komt erin
  if (weapon.kind !== 'gun' && world.ammo[world.weapon] <= 0) world.weapon = terugvalWapen(WEAPON_KEYS, (k) => hasWeapon(world, k), (k) => hasAmmo(world, k), world.weapon);
  // the last round: the dry click of an empty magazine
  if (weapon.kind === 'gun' && world.ammo[world.weapon] <= 0) weaponSound(world, { sub: 'empty', weapon: world.weapon, x: p.x, y: p.y });
}

// Melee soft lock (auto-aim setting): the swing turns to the nearest person
// in front within a little more than its reach; the camera follows halfway.
function meleeLock(world, angle, weapon) {
  lockedPed = null;
  if (getSettings().autoAim === false) return angle;
  const p = hoofdspeler(world);
  const reach = weapon.range + 0.8;
  let best = null, bestScore = Infinity;
  for (const t of world.pedestrians) {
    if (t.state === 'dead' || t.scripted || t.hidden) continue;
    const dx = t.x - p.x, dy = t.y - p.y;
    if (Math.abs(dx) > reach || Math.abs(dy) > reach) continue;
    const d = Math.hypot(dx, dy);
    if (d > reach || d < 0.05) continue;
    const off = Math.abs(normalizeAngle(Math.atan2(dy, dx) - angle));
    if (off > 1.2) continue;
    const score = d + off * 2;
    if (score < bestScore) { bestScore = score; best = t; }
  }
  lockedPed = best;
  if (!best) return angle;
  const a = Math.atan2(best.y - p.y, best.x - p.x);
  if (world.camYaw != null) world.camYaw = normalizeAngle(world.camYaw + normalizeAngle(a - world.camYaw) * 0.5);
  p.angle = a;
  return a;
}

function meleeAttack(world, angle, weapon) {
  angle = meleeLock(world, angle, weapon);
  punchSide = -punchSide;
  const p = hoofdspeler(world);
  setCombatEffect({ type: 'melee', angle, until: world.time + 0.15, start: world.time, side: punchSide, weapon: world.weapon, swing: weapon.swing });
  weaponSound(world, { sub: 'swing', weapon: world.weapon, x: p.x, y: p.y });
  if (weapon.windup) pendingSwing = { at: world.time + weapon.windup, angle, weapon, key: world.weapon };
  else meleeHit(world, angle, weapon, world.weapon);
}

// Samen spelen (#434): de slag of het schot van een gast met een wapen, vanuit zijn lichaam bij wie het spel opende (coopwapen.js wapenTick).
// Geeft { fx, wacht } (het effect voor de aanvalshouding; wacht: een slag die pas na het uithalen landt) of null als het wapen niet kan.
export function gastAanvalUitvoeren(world, slot, l, key, angle, kijker = false) {
  const weapon = WEAPONS[key];
  if (!weapon || !l || !(weapon.kind === 'melee' || weapon.kind === 'gun')) return null;
  const ctx = { dader: slot, p: { x: l.x, y: l.y, gz: l.gz || 0, z: l.z || 0, crouching: !!l.crouching, inVehicle: null } };
  if (weapon.kind === 'gun') { fireGun(world, angle, weapon, !!kijker && !!weapon.scope, ctx, key); return { fx: { type: 'muzzle', swing: undefined } }; }
  weaponSound(world, { sub: 'swing', weapon: key, x: l.x, y: l.y });
  const fx = { type: 'melee', swing: weapon.swing };
  if (weapon.windup) return { fx, wacht: { at: (world.time || 0) + weapon.windup, angle, key } };
  meleeHit(world, angle, weapon, key, ctx);
  return { fx };
}
export function gastSlagLanding(world, slot, l, wacht) {
  const weapon = WEAPONS[wacht.key];
  if (!weapon || !l) return false;
  meleeHit(world, wacht.angle, weapon, wacht.key, { dader: slot, p: { x: l.x, y: l.y, gz: l.gz || 0, z: l.z || 0, crouching: !!l.crouching, inVehicle: null } });
  return true;
}

function weaponSound(world, ev) {
  const q = world.audioEvents || (world.audioEvents = []);
  if (q.length < 64) q.push({ kind: 'weapon', ...ev });
}

// What a swing connects with: people (knocked over by weapon.knock), cars
// (fists and heavy swings only) and street props (toppled or broken).
// ctx: een gast met een wapen (samen spelen, #434): { p: zijn lichaam, dader: zijn plek }; schade en misdaad tellen bij hem, geen camera-effecten.
function meleeHit(world, angle, weapon, key, ctx = null) {
  const p = ctx ? ctx.p : hoofdspeler(world);
  if (p.inVehicle) return;
  const gelockt = ctx ? null : lockedPed;
  // de melee-reeks (#492): elke aanvaller zijn eigen stand, en de slag telt pas mee als hij landt
  const dader = (ctx && ctx.dader) | 0; // plek 0 is de speler van wie het spel opende
  const nu = world.time || 0;
  const reeks = world.meleeCombos || (world.meleeCombos = new Map());
  // per aanvaller én per wapen: van wapen wisselen begint een nieuwe reeks, en de cooldowns verschillen
  const sleutel = `${dader}:${key}`;
  const stand = reeks.get(sleutel) || nieuweCombo();
  const slag = comboSlag(stand, nu);
  const schade = weapon.damage * slag.factor;
  const gewicht = { ...weapon, key, damage: schade, knock: (weapon.knock || 0) + slag.knockExtra }; // de derde slag duwt harder
  const cone = weapon.cone || Math.PI / 3;
  const ca = Math.cos(angle), sa = Math.sin(angle);
  const inReach = (x, y, extra) => {
    const dx = x - p.x, dy = y - p.y;
    if (Math.abs(dx) > weapon.range + extra || Math.abs(dy) > weapon.range + extra) return false;
    const d = Math.hypot(dx, dy);
    if (d > weapon.range + extra) return false;
    return d < 0.3 || Math.abs(normalizeAngle(Math.atan2(dy, dx) - angle)) <= cone;
  };
  let landed = null;
  for (const t of world.pedestrians) {
    if (t.state === 'dead' || t.scripted || !inReach(t.x, t.y, t === gelockt ? 0.8 : 0)) continue;
    if (pedBeschermd(t)) continue; // een kind raakt een slag nooit (kindveilig.js)
    damagePed(world, t, schade, true, ca, sa, true, gewicht, dader);
    landed = landed || 'flesh';
  }
  if (world.coopPvp) { // een andere speler (#447): blokkert hij, dan vangt hij de slag op (#492)
    const voor = world.blokTreffer;
    if (pvpSlag(world, dader, inReach, schade, key)) landed = landed || (world.blokTreffer !== voor ? 'blok' : 'flesh');
  }
  for (const v of world.vehicles) {
    if (v.wrecked || v.sinking || v.isBoat || !inReach(v.x, v.y, v.halfLen * 0.7)) continue;
    // #944: een fietser of scooterrijder sla je van zijn voertuig. Dat is een persoon, geen
    // blikschade: pedestrians.js maakt er dezelfde worp van als bij een aanrijding.
    if (requestRiderOff(v, ca, sa, gewicht, { dader, time: nu })) { landed = landed || 'flesh'; continue; }
    if ((weapon.damage >= 20 || key === 'fists') && !meleeSparesVehicle(v)) { // je eigen auto sla je niet kapot
      v.health -= schade * 0.4;
      if (v.health <= 0) wreckVehicle(world, v, !ctx);
    }
    landed = landed || 'car';
  }
  if (key !== 'fists') {
    const hx = p.x + ca * weapon.range * 0.6, hy = p.y + sa * weapon.range * 0.6;
    for (const pr of propsInRadius(hx, hy, weapon.range * 0.6 + 0.5)) {
      if (!inReach(pr.x, pr.y, 0.5)) continue;
      shootProp(pr, ca, sa, !ctx, weapon.prop || 1);
      landed = landed || 'prop';
    }
  }
  reeks.set(sleutel, comboUitslag(stand, nu, !!landed)); // een treffer telt door, een misser wist de reeks
  // een opgevangen slag heeft een eigen klank (metaal tegen metaal), geen bloed en geen dip
  if (landed === 'blok') weaponSound(world, { sub: 'hit', weapon: key, material: 'metal', on: 'blok', x: p.x + ca * weapon.range, y: p.y + sa * weapon.range });
  else if (landed) weaponSound(world, { sub: 'hit', weapon: key, material: weapon.sound, on: landed, x: p.x + ca * weapon.range, y: p.y + sa * weapon.range });
  if (!ctx && landed === 'blok') { // je slag komt terug: een korte terugslag, zonder timescale-dip
    const kick = world.camKick || (world.camKick = { pitch: 0, yaw: 0, fov: 0 });
    kick.pitch = Math.max(-0.08, kick.pitch - 0.03);
    kick.yaw += 0.014;
  } else if (!ctx && (landed === 'flesh' || landed === 'car')) {
    world.lastMeleeHit = { time: world.time };   // main.js: korte timescale-dip (#216)
    const kick = world.camKick || (world.camKick = { pitch: 0, yaw: 0, fov: 0 });
    kick.yaw += (Math.random() - 0.5) * 0.02 * weapon.knock;
    kick.fov = Math.min(3, kick.fov + weapon.knock * 1.2);
  }
}

// Base random spread of a single bullet (rad, full width) at a walk; combatfeel.js steadiness scales it:
// standing still is what it always was (0.02), crouched is tighter, a sprint is wider.
const SHOT_JITTER = 0.0267;

// Camera recoil per shot: pitch up (rad), sideways jitter, FOV punch (deg).
// G47: the revolver jumps, the karabijn climbs a little per shot, the mitrailleur shakes and the dubbelloops shoves.
const KICK = { pistol: [0.022, 0.008, 1.6], uzi: [0.009, 0.006, 0.6], shotgun: [0.05, 0.014, 3.5], jachtgeweer: [0.075, 0.01, 2.2],
  revolver: [0.05, 0.012, 2.6], karabijn: [0.014, 0.007, 0.9], mitrailleur: [0.011, 0.013, 0.8], dubbelloops: [0.062, 0.016, 4] };

// G47: a burst is an offence of its own (gunfirerules.js), once per shooter per GUNFIRE.every seconds. slot 0 = this player,
// a guest's slot counts for that guest (crime.js gastMisdaad). Not in the PvP arena and not during a mission.
// last gunfire report per shooter slot (module state, not a world key)
const GUNFIRE_AT = {};
function reportGunfire(world, weapon, slot) {
  let inMission = false;
  try { inMission = !!activeStage(); } catch (e) { inMission = false; }
  if (!gunfireCounts(world, weapon, { inMission })) return false;
  if (!gunfireDue(GUNFIRE_AT, slot, world.time || 0)) return false;
  reportCrime(world, 'gunfire', { dader: slot, severity: gunfireSeverity(weapon), maxStars: GUNFIRE.maxStars });
  return true;
}

function fireGun(world, angle, weapon, scoped = false, ctx = null, key = world.weapon) {
  if (!ctx) setCombatEffect({ type: 'muzzle', angle, until: world.time + 0.06, start: world.time, weapon: world.weapon });
  const p = ctx ? ctx.p : hoofdspeler(world);
  const v = p.inVehicle;
  const shots = weapon.pellets || 1;
  const steady = steadiness(Math.hypot(p.vx || 0, p.vy || 0), p.crouching, !!v);
  const base = v ? v.z || 0 : (p.gz || 0) + (p.z || 0);
  const muzzleZ = base + (v ? 1.2 : p.crouching ? 0.95 : 1.38);
  const aimZ = base + (v ? 1.1 : p.crouching ? 0.8 : 1.2);
  // right hand: a little to the right of the body line
  const rx = -Math.sin(angle) * 0.2, ry = Math.cos(angle) * 0.2;
  if (scoped && shots === 1) {
    const s = scopeShot(p, angle, base, weapon.speed);
    world.bullets.push({ ...s, damage: weapon.damage, owner: 'player', range: weapon.range, traveled: 0, pellet: false, _shotFx: true, ...(ctx ? { dader: ctx.dader } : {}) });
  }
  for (let i = scoped && shots === 1 ? shots : 0; i < shots; i++) {
    const a = angle + (weapon.spread ? (Math.random() - 0.5) * weapon.spread : 0) + (Math.random() - 0.5) * SHOT_JITTER * steady;
    world.bullets.push({
      x: p.x + Math.cos(a) * 0.4 + rx,
      y: p.y + Math.sin(a) * 0.4 + ry,
      z: aimZ + (Math.random() - 0.5) * (shots > 1 ? 0.35 : 0.18),
      vx: Math.cos(a) * weapon.speed,
      vy: Math.sin(a) * weapon.speed,
      damage: weapon.damage,
      owner: 'player',
      range: weapon.range,
      traveled: 0,
      pellet: shots > 1,
      _shotFx: true,
      ...(ctx ? { dader: ctx.dader } : {}),
    });
  }
  // the shot is its own audio event: a bullet that hits on its first step
  // (a wall in front, a near target) is gone before audio.js sees it
  weaponSound(world, { sub: 'shot', weapon: key, x: p.x, y: p.y });
  noteKnal(world, p.x, p.y); // de dieren in de buurt rennen weg, voor elke schutter
  // a revolver keeps its casings in the cylinder; the dubbelloops drops its two when it is broken open (sfx/foley.js)
  gunShotFx({ x: p.x + Math.cos(angle) * 0.7 + rx, y: p.y + Math.sin(angle) * 0.7 + ry, z: muzzleZ, angle, weapon: key, owner: 'player', casing: !v && key !== 'revolver' && key !== 'dubbelloops' });
  reportGunfire(world, weapon, ctx ? ctx.dader | 0 : 0);
  if (ctx) return; // een gast: de camera van wie het spel opende schudt niet
  const [kp, ky, kf] = KICK[key] || KICK.pistol;
  const kick = world.camKick || (world.camKick = { pitch: 0, yaw: 0, fov: 0 });
  const kf2 = kickFactor(steady); // crouched and still: a calmer view; sprinting: a little wilder
  kick.pitch = Math.min(0.12, kick.pitch + kp * kf2 * (0.85 + Math.random() * 0.3));
  kick.yaw += (Math.random() - 0.5) * 2 * ky * kf2;
  kick.fov = Math.min(6, kick.fov + kf);
}

// Bullets fly flat at their own height (b.z). Each step is swept from the
// previous position, so the exact point and surface of what they hit (a
// wall, a car's side, a prop) is known for the impact effects.
export function updateBullets(dt, world) {
  const { map } = world;
  const remaining = [];
  for (const b of world.bullets) {
    const x0 = b.x, y0 = b.y;
    if (b.z === undefined) b.z = 1.25;
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    b.traveled += Math.hypot(b.vx, b.vy) * dt;

    const wall = wallOnPath(map, x0, y0, b.x, b.y);
    const prop = propOnBulletPath(x0, y0, b.x, b.y, b.z);
    const car = vehicleOnPath(world, b, x0, y0);
    // the nearest of wall / prop / car along this step takes the bullet
    let first = wall ? 'wall' : null, t = wall ? wall.t : 2;
    if (prop && prop.t < t) { first = 'prop'; t = prop.t; }
    if (car && car.t < t) first = 'car';
    if (first === 'wall') { wallImpact(world, b, wall); continue; }
    if (first === 'prop') { propImpact(world, b, prop); continue; }
    if (first === 'car') { vehicleImpact(world, b, car); continue; }
    if (hitPedestrians(world, b, x0, y0)) continue;
    if (b.owner !== 'player' && (hitPlayer(world, b, x0, y0) || hitGast(world, b, x0, y0))) continue;
    if (b.owner === 'player' && world.coopPvp && pvpKogel(world, b)) { hitConfirm(world, b, b.x, b.y, 'doel'); sound(world, b.x, b.y, 'flesh', 0.6); continue; } // geen bloed, alleen het geluid (#447)
    if (b.traveled > b.range) { groundImpact(world, b); continue; }

    remaining.push(b);
  }
  world.bullets = remaining;
  if (world.particles.length) world.particles = world.particles.filter((p) => p.until === undefined || p.until > world.time); // no new array per frame for an empty list (#1287)
  updateThrowables(dt, world);
}

// Hit confirmation (combatfeel.js): only for a bullet of the player behind this screen (no dader = not a guest's
// bullet); aimassist.js draws the ticks over the spot. One reused object on the world, nothing over the net.
function hitConfirm(world, b, x, y, kind) {
  if (b.owner !== 'player') return;
  if (b.dader) { if (world.coopRaak) world.coopRaak(b.dader, x, y, b.z === undefined ? 1.25 : b.z, kind); return; } // #1290: the guest who fired sees it on his own screen
  markHit(world.hitMark || (world.hitMark = makeHitMark()), world.time, x, y, b.z === undefined ? 1.25 : b.z, kind);
}

function sound(world, x, y, material, strength = 0.5) {
  const q = world.audioEvents || (world.audioEvents = []);
  if (q.length < 64) q.push({ kind: 'bullet_hit', x, y, material, strength });
}

// Window or wall: a stable per-building share of the facade is glass, and
// the building is either brick or plaster.
function wallImpact(world, b, w) {
  const seed = Math.abs(Math.sin(w.b.bounds[0] * 12.9898 + w.b.bounds[1] * 78.233) * 43758.5453) % 1;
  const glass = b.z > 0.9 && Math.random() < 0.12 + seed * 0.2;
  gunImpactFx({ surface: glass ? 'glass' : 'wall', x: w.x, y: w.y, z: b.z, nx: w.nx, ny: w.ny, color: seed < 0.62 ? 0x9a5a44 : 0xb8b0a0, pellet: b.pellet });
  sound(world, w.x, w.y, glass ? 'glass' : 'stone', b.pellet ? 0.3 : 0.6);
}

const PROP_SURFACE = { metal: 'metal', wood: 'wood', foliage: 'wood', plastic: 'wood', glass: 'glass' };

function propImpact(world, b, h) {
  const sp = Math.hypot(b.vx, b.vy) || 1;
  const p = h.prop;
  const broke = shootProp(p, b.vx / sp, b.vy / sp, b.owner === 'player' && !b.dader, b.pellet ? 0.3 : 1);
  const surface = p.burst === 'glass' && broke ? 'glass' : PROP_SURFACE[p.material] || 'metal';
  gunImpactFx({ surface, x: h.x, y: h.y, z: b.z, nx: h.nx, ny: h.ny, pellet: b.pellet });
  sound(world, h.x, h.y, surface === 'glass' ? 'glass' : surface === 'metal' ? 'metal' : 'wood', b.pellet ? 0.3 : 0.6);
}

// Range spent: the bullet drops into the street, the grass or the canal.
function groundImpact(world, b) {
  if (b.owner !== 'player' || Math.random() < 0.35) return;
  const sp = Math.hypot(b.vx, b.vy) || 1;
  const { map } = world;
  if (isInWater(map, b.x, b.y)) {
    gunImpactFx({ surface: 'water', x: b.x, y: b.y, z: WATER_Y + 0.05 });
    sound(world, b.x, b.y, 'water', 0.4);
    return;
  }
  const s = surfaceUnder(map, b.x, b.y);
  gunImpactFx({ surface: 'ground', ground: s === 'gras' ? 'gras' : s === 'klinkers' ? 'klinkers' : 'asfalt', x: b.x, y: b.y, z: 0, dirx: b.vx / sp, diry: b.vy / sp });
  sound(world, b.x, b.y, s === 'gras' ? 'dirt' : 'stone', 0.35);
}

// cars take a bit longer to shoot to a wreck than raw bullet damage implies
const BULLET_VEHICLE_SCALE = 0.6;

// Swept test against each vehicle's box in its own frame (slab method):
// { v, t, x, y, nx, ny, glass } for the first side the bullet enters.
function vehicleOnPath(world, b, x0, y0) {
  let best = null;
  for (const v of world.vehicles) {
    if (v.wrecked || v.sinking) continue;
    if (b.owner === 'police' && v.isPolice && !v.hijacked) continue;
    if (b.owner === 'player' && v.driver === 'player') continue;
    const reach = v.halfLen + 2 + Math.abs(b.x - x0) + Math.abs(b.y - y0);
    if (Math.abs(v.x - b.x) > reach || Math.abs(v.y - b.y) > reach) continue;
    const vz = v.isBoat ? WATER_Y + 0.4 : v.z || 0;
    const top = vz + (v.isBus ? 3.1 : v.isBike || v.isScooter ? 1.4 : 1.55);
    if (b.z > top || b.z < vz - 0.2) continue;
    const c = Math.cos(v.angle), sn = Math.sin(v.angle);
    const lx0 = (x0 - v.x) * c + (y0 - v.y) * sn, ly0 = -(x0 - v.x) * sn + (y0 - v.y) * c;
    const lx1 = (b.x - v.x) * c + (b.y - v.y) * sn, ly1 = -(b.x - v.x) * sn + (b.y - v.y) * c;
    const hl = v.halfLen, hw = (v.halfWid || v.model.wid / 2) + 0.05;
    let tmin = 0, tmax = 1, axis = null, sign = 0;
    const slab = (p0, p1, h, name) => {
      const d = p1 - p0;
      if (Math.abs(d) < 1e-9) return p0 >= -h && p0 <= h;
      let ta = (-h - p0) / d, tb = (h - p0) / d, s = -1;
      if (ta > tb) { const tmp = ta; ta = tb; tb = tmp; s = 1; }
      if (ta > tmin) { tmin = ta; axis = name; sign = s; }
      tmax = Math.min(tmax, tb);
      return tmin <= tmax;
    };
    if (!slab(lx0, lx1, hl, 'x') || !slab(ly0, ly1, hw, 'y')) continue;
    if (best && tmin >= best.t) continue;
    if (!axis) { axis = Math.abs(lx0) / hl > Math.abs(ly0) / hw ? 'x' : 'y'; sign = (axis === 'x' ? lx0 : ly0) > 0 ? 1 : -1; }
    // outward normal of the entered face, back in world space
    const lnx = axis === 'x' ? sign : 0, lny = axis === 'y' ? sign : 0;
    const hx = lx0 + (lx1 - lx0) * tmin;
    const carLike = !v.isBike && !v.isScooter && !v.isBoat;
    const cabin = carLike && b.z > vz + (v.isBus ? 1.1 : 0.95) && (v.isBus || axis === 'x' || Math.abs(hx) < hl * 0.45);
    best = {
      v, t: tmin, glass: cabin,
      x: x0 + (b.x - x0) * tmin, y: y0 + (b.y - y0) * tmin,
      nx: lnx * c - lny * sn, ny: lnx * sn + lny * c,
    };
  }
  return best;
}

function vehicleImpact(world, b, h) {
  const v = h.v;
  // een politicauto op vijf sterren heeft een pantser (#436)
  if (v.isPlane || v.isHeli) v.airHit = { x: h.x, y: h.y }; // de plek van de kogel: de zone van het toestel die het voelt (aircraftdamage.js)
  v.health -= b.damage * BULLET_VEHICLE_SCALE * (v.isPolice && v.driver !== 'player' && v.armor ? v.armor : 1);
  if (v.health <= 0) wreckVehicle(world, v, b.owner === 'player' && !b.dader);
  hitConfirm(world, b, h.x, h.y, 'voertuig');
  gunImpactFx({ surface: h.glass ? 'carglass' : 'metal', x: h.x, y: h.y, z: b.z, nx: h.nx, ny: h.ny, vehicle: v.wrecked ? null : v, pellet: b.pellet });
  sound(world, h.x, h.y, h.glass ? 'glass' : 'metal', b.pellet ? 0.3 : 0.6);
}

// Swept along this step (a bullet moves ~1 m per frame, more than a body is wide).
function hitPedestrians(world, b, x0, y0) {
  let ped = null, bestT = 2;
  const reach = Math.abs(b.x - x0) + Math.abs(b.y - y0) + 1;
  for (const q of world.pedestrians) {
    if (q.state === 'dead') continue;
    if (pedBeschermd(q)) continue; // een kogel gaat langs een kind: geen treffer, geen bloed (kindveilig.js)
    if (b.owner === 'police' && q.isCop) continue;
    if (Math.abs(q.x - b.x) > reach || Math.abs(q.y - b.y) > reach) continue;
    const r = q.radius + 0.12;
    const c = closestPointOnSegment(q.x, q.y, x0, y0, b.x, b.y);
    if (c.dist2 > r * r || c.t >= bestT) continue;
    ped = q; bestT = c.t;
  }
  if (ped) {
    const bl = Math.hypot(b.vx, b.vy) || 1;
    damagePed(world, ped, b.damage, b.owner === 'player', b.vx / bl, b.vy / bl, false, WEAPONS.fists, b.dader || 0);
    hitConfirm(world, b, ped.x, ped.y, 'doel');
    sound(world, ped.x, ped.y, 'flesh', b.pellet ? 0.4 : 0.7);
    return true;
  }
  return false;
}

// dader: de plek van een gast die slaat of schiet (samen spelen, #434); 0 is de speler zelf
// Besluit eigenaar 11-12: een agent die een speler neerslaat of uitschakelt, laat zijn dienstpistool naast zich vallen (één keer per agent).
// Wie het oppakt krijgt een ster erbij (weapondrops.js, policedrop.js). Er is niets aan geweld te zien: het wapen ligt op de grond.
function copWeaponFalls(world, ped, byPlayer) {
  if (!copDropsWeapon(ped, byPlayer)) return;
  ped.weaponDropped = true;
  dropWeapon(world, POLICE_WEAPON, ped.x, ped.y, ped.gz || 0, { police: true });
}

function damagePed(world, ped, damage, byPlayer, dx, dy, melee, weapon = WEAPONS.fists, dader = 0) {
  if (pedBeschermd(ped)) { kindSchrik(ped, world, ped.x - dx, ped.y - dy); return; } // geen schade, geen ragdoll, geen bloed (kindveilig.js)
  ped.health -= damage;
  if (byPlayer) markPlayerHit(ped, world.time || 0, dader); // pedestrians.js: de treffer, niet de zwaai, is het misdrijf
  if (!melee) bloodSpray(world, ped.x, ped.y, dx, dy, ped.state === 'dead' ? 0.25 : 0.45);
  if (ped.state === 'dead') return;
  const shove = weapon.push || 2.6;
  if (ped.health > 0) {
    if (melee && (ped.ragdoll || Math.random() < weapon.knock)) knockDown(ped, world, { kind: 'punch', vx: dx * shove, vy: dy * shove, lieFor: 0.8 + weapon.knock + Math.random() });
    else if (melee) ped.hitReact = { t: world.time, dx, dy, k: 0.6 + weapon.knock * 0.6 };
    else if (!melee) {
      // flinch away from the shot and stumble back half a step; a heavy hit
      // sometimes floors them
      ped.hitReact = { t: world.time, dx, dy, k: Math.min(1.3, 0.6 + damage / 30) };
      if (!ped.ragdoll) { ped.x += dx * 0.18; ped.y += dy * 0.18; }
      if (!ped.ragdoll && damage >= 14 && Math.random() < 0.25) knockDown(ped, world, { kind: 'shot', vx: dx * 2, vy: dy * 2, lieFor: 1 + Math.random() });
    }
    copWeaponFalls(world, ped, byPlayer);
    if (dader > 0 && ped.isCop) gastAanval(world, dader, ped); // een agent geraakt: de politie komt, voor deze gast
    return;
  }
  ped.state = 'dead';
  ped.deadUntil = world.time + DEAD_DURATION;
  const fling = melee ? Math.max(3, shove) : damage > 60 ? 4 : 2.4;
  knockDown(ped, world, { kind: melee ? 'punch' : 'shot', dead: true, vx: dx * fling, vy: dy * fling });
  copWeaponFalls(world, ped, byPlayer);
  bleedPed(ped, world, { size: melee ? 0.7 : 1 });
  if (!byPlayer) return;
  if (dader > 0) { // een gast: zijn eigen gezocht-niveau, zijn misdaad (de teller van de speler blijft zoals hij was)
    if (ped.isCop) zetWantedVan(world, dader, wantedVan(world, dader) + 2);
    else gastAanval(world, dader, ped, { gedood: true });
    return;
  }
  world.stats.kills++;
  if (ped.isCop) {
    world.stats.copKills++;
    world.wanted = Math.min(5, world.wanted + 2);
    noteWantedWhy(world, 'copAanval');
    recordStarSafe(world);
  } else {
    world.stats.pedKills++;
    reportCrime(world, 'pedKill');
  }
}

// Samen spelen (#434): een kogel van de politie raakt ook een gast (de politie jaagt op hem, coopgezocht.js); de schade gaat als bericht naar de gast zelf.
function hitGast(world, b, x0 = b.x, y0 = b.y) {
  if (b.owner !== 'police' || !world.coopSchade) return false;
  for (const [slot, l] of gastLichamen(world)) {
    if (l.inVehicle || l.inVeh || l.state === 'dead' || !Number.isFinite(l.x)) continue;
    const r = (l.radius || 0.4) + 0.12;
    // a bullet carries its absolute height in b.z (it has no gz): compare it with the chest height of the body
    if (closestPointOnSegment(l.x, l.y, x0, y0, b.x, b.y).dist2 > r * r || Math.abs((l.gz || 0) + 1.25 - b.z) > 3) continue;
    world.coopSchade(slot, b.damage);
    const bl = Math.hypot(b.vx, b.vy) || 1;
    bloodSpray(world, l.x, l.y, b.vx / bl, b.vy / bl, 0.3);
    sound(world, l.x, l.y, 'flesh', 0.6);
    return true;
  }
  return false;
}

// Swept along this step, like hitPedestrians: tested at the end point only, a shot stepped over the body on a long frame.
function hitPlayer(world, b, x0 = b.x, y0 = b.y) {
  const p = hoofdspeler(world);
  const r = p.radius + 0.12;
  if (closestPointOnSegment(p.x, p.y, x0, y0, b.x, b.y).dist2 > r * r) return false;
  damagePlayer(world, b.damage, 'kogel'); // een kogel gaat dwars door een blokstand heen (#492)
  const bl = Math.hypot(b.vx, b.vy) || 1;
  if (!p.inVehicle) {
    p.hitReact = { t: world.time, dx: b.vx / bl, dy: b.vy / bl, k: 0.7 };
    bloodSpray(world, p.x, p.y, b.vx / bl, b.vy / bl, 0.3);
  }
  const kick = world.camKick || (world.camKick = { pitch: 0, yaw: 0, fov: 0 });
  kick.yaw += (Math.random() - 0.5) * 0.05;
  kick.pitch += 0.015;
  sound(world, p.x, p.y, 'flesh', 0.6);
  return true;
}

// Een opgevangen melee-slag (#492): een vijfde van de schade, een korte stoot en een eigen klank; geen bloed.
function blokOpgevangen(world, damage) {
  const p = hoofdspeler(world);
  if (p) weaponSound(world, { sub: 'hit', weapon: world.weapon, material: 'metal', on: 'blok', x: p.x, y: p.y });
  const kick = world.camKick || (world.camKick = { pitch: 0, yaw: 0, fov: 0 });
  kick.pitch = Math.max(-0.08, kick.pitch - 0.02);
  kick.yaw += 0.01;
  return schadeNaBlok(damage, 'melee');
}

// soort: 'melee' (een slag of stoot, de standaard) of 'kogel'; een kogel gaat ongewijzigd door een blokstand heen (#492).
export function damagePlayer(world, damage, soort = 'melee') {
  damage = assistDamage(damage) * damageTakenFactor(); // Hulp (#215): minder schade bij kogels, klappen en wegpiraten; #1169: Schade aan jezelf
  if (soort !== 'kogel' && blokActief(world.blok, world.time || 0)) damage = blokOpgevangen(world, damage);
  if (world.armor > 0) {
    const absorbed = Math.min(world.armor, damage);
    world.armor -= absorbed;
    damage -= absorbed;
  }
  world.health -= damage;
  if (world.health <= 0) {
    world.health = 0;
    requestRespawn(world);
  }
}
