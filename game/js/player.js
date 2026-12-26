import { devWarn } from './devwarn.js';
import { koppelToets } from './koppelen.js';
import { stepBuk, maakBuk } from './bukken.js'; // #1616
import { passantHaak } from './passanthulp.js'; // #1679
import { ademWaarschuwing, duikHudModel, duikGeluiden, makeDuikTikker } from './duikstatus.js'; // #1637, #1689
import { simHudTik } from './simhud.js'; // de ademmeter staat in de gedeelde strook (#1689)
import { startLocked } from './startlock.js';
import { swimDepth } from './swimcam.js';
import { makeDive, stepDive, maxDiveDepth, DIVE } from './dive.js'; // vrij duiken (#1578)
import { lookTurn, turnAngle } from './cammotion.js';
import { camJumpLog } from './camjumplog.js';
import { closestPointOnSegment, normalizeAngle, pointInPolygon, isInWater, inMapWater, WATER_Y, clamp } from './util.js';
import { heeftAutoPortier } from './sfx/samples.js';
import { wallAhead, solidAhead } from './countrywalls.js';
import { planBaleAhead } from './countryplan.js';
import { countryRailAhead } from './countryrails.js';
import { waterClearance, pushOutOfWaterObstacles, insideWaterObstacle, swimmerCanLeave } from './waterindex.js';
import { findEnterableVehicle, lookAngles, ENTER_REACH, findBlockedVehicle, STILL_SPEED, canEnterVehicle, distToVehicleBody, resolveBoomCollisions, resolveVehicleBuildingCollision, drivePlayerBoat, pushCircleOutOfVehicle, reportImpact, tickSinkingVehicles, speedCap, detachLiveBus } from './vehicle.js';
import { meerijTik, meerijStap } from './meerijhost.js';
import { hornAt } from './movablebridges.js';
import { hornSluis } from './sluizen.js';
import { waterAt, surfaceLiftAt, boatDeck } from './waterlevels.js';
import { MOPED_LEGAL_SPEED } from './motomodels.js';
import { findRideableProp, rideFirstFree } from './rideprops.js';
import { zetRecht } from './vehicledamage.js'; // #1018: een omgevallen fiets rechtzetten
import { playAutoGejatLine } from './audio.js';
import { requestRespawn } from './world.js';
import { roadGrip } from './weather.js';
import { windAlong, localWindGag, stepWindGag } from './bikefeel.js';
import { isMissionActive } from './missionquery.js';
import { getSettings } from './settings.js';
import { polsStap, zweefStap } from './bewegenlive.js'; // #1667: polsstok en zweven
import { firstPersonOn } from './firstperson.js';
import { makeJumpAssist, jumpStep } from './gamefeel.js';
import { steerScale } from './steerscale.js';
import { pedalThrottle, isAnalogSteer } from './pedalfeel.js';
import { assistDamage } from './assistlive.js';
import { kissOrHighFive, gestureHeal, gestureMessage } from './romancepace.js';
import { ALGAE } from './eventrules.js';
import { knockDown, isKnockedDown } from './ragdoll.js';
import { resolveBuildingCollisions, resolveWalker, findExitSpot, EXIT_LEFT_FIRST, EXIT_RIGHT_FIRST } from './collision.js';
import { resolveWalkerProps, propAhead } from './breakables.js';
import { railingAhead } from './bridgerails.js';
import { lowWallAhead } from './elevation.js';
import { drunkMove, drunkSteer } from './drunk.js';
import { vaultDecision, vehicleHeight, roofSpot, onRoof, ledgeOfSolid, ledgeOfProp, ledgeSpot, onLedge, localToWorld, worldToLocal as worldToLocalV, standable, PERCH_SLIP_SPEED, PERCH_RIDE_MAX, perchThrown, perchCarryVelocity } from './vaultkit.js';

import { inHomeFlat, lobbyDoorFirst } from './home.js';
import { flyHeli, heliExitBlock, heliRoofExitSpot } from './heliflight.js';
import { flyPlane } from './planeflight.js';
import { planeExitBlock } from './planecontrol.js';
import { MODS } from './cheatmods.js';
import { toggleChoice } from './difficulty.js'; // #1169: Rij-assist per save
import { reportCrime } from './crime.js';
import { shift as shiftGear } from './gearbox.js';
import { wielInvoer } from './coopgast.js';
import { driveTaps } from './multiplayerdrivebuttons.js';
import { buildingAt } from './tileplace.js';
import { isMissieVoertuig } from './missievoertuig.js';
import { bedienTrekker } from './voertuigbediening.js';
import { roadUnder as roadUnderForHold } from './trafficlaw.js';
import { getBewegingsBonus } from './bewegingsbonus.js';
import { cruiseTik } from './werkcruise.js'; // #1633: op het veld houdt dezelfde knop de werksnelheid van het werktuig
import { toggleHold, holdThrottle, limitHold } from './snelheidhouden.js'; // golf4-g1 (vracht 7, boerderij 1): snelheid vasthouden op 0
import { slotNodig, slotStap, rolAlarm, ALARM_TEKST } from './autoslot.js'; // golf4-g1 (B9)
import { seatedOf } from './occupants.js';
import { instapDeurRuim, heeftInstapdeur, uitstapPunt, deurBijSpeler, deurNaam, openDeurVoor, openDeurVoorRol, trekPunt, TREK_BEREIK, TREK_SPEED } from './vehicledoors.js';
import { ejectPassenger } from './pedestrians.js';
import { isPassief } from './cooppvp.js';
import { noteSeated } from './garageknown.js'; // instappen telt als ontdekt voor de garage (22-11)
import { makeSputter, sputterStep } from './enginesputter.js'; // een beschadigde motor sputtert (22-11)
import { stepWalkVelocity } from './footfeel.js'; // on-foot weight: ease into and out of the pace
import { createNitro, nitroStep, nitroCapacity } from './vehicle/nitro.js'; // Bruis: Shift in een auto, ook voor het lichaam van een gast bij de host
import { hoofdspeler } from './players.js'; // G49: de windopmerking alleen voor wie hier zelf fietst
import { instapVast } from './instapketen.js'; // #1533: het voertuig wacht tot de instapper zit
import { makeBreath, stepBreath, sprintPace, stumbleMul } from './police/copfoot.js'; // golf5-h5: de sprintadem tijdens gezocht en de struikeling na een greep
export { resolveBuildingCollisions };

const BIKE_SPRINT_S = 2.5;
const BIKE_SPRINT_REST_S = 4;
const HORSE_GALLOP_S = 5;
const RADIUS = 0.35;
const WALK_SPEED = 3.0; // the default pace: a light jog
const RUN_SPEED = 6.8;
const WADE_PACE = 0.55;
const STROLL_SPEED = 1.5; // the stick pushed only a little
const STROLL_STICK = 0.55;
const CROUCH_SPEED = 1.4; // just quicker than a patrolling guard (heist.js)
const KNOCKDOWN_CLOSING = 5.5; // m/s a car has to hit you with to floor you
const FACE_TURN_RATE = 12; // rad/s the body turns toward its movement direction
const MOUSE_TURN_PER_PX = 0.0025; // rad per px of mouse motion, camera orbit
const KISS_DIST = 1.8;
const KISS_COOLDOWN = 3;
let kissReadyAt = 0;
const JUMP_SPEED = 3.45; // ~0.6 m at GRAVITY
export const GRAVITY = 9.8;
const SHOVE_DECAY = 6; // 1/s
const MAX_SHOVE = 7; // m/s
export const SWIM_SPEED = 1.8;
const SWIM_SPRINT = 3.0;
const SWIM_TILT_MOVING = -0.85;
const SWIM_TILT_IDLE = -0.25;
const SWIM_EXHAUSTED_AFTER = 150; // s in the water before it starts to hurt
const EXHAUST_RATE = 2; // health/sec
export const CLIMB_TIME = 0.6;
const CLIMB_REACH = 1.3;
const CLIMB_SCAN_INTERVAL = 0.15;
const CLIMB_GRACE_S = 0.7;   // s na het klimmen dat je niet direct het water weer in loopt (#958)
const SPLASH_LIFE = 1.1;
// the hedges and fences: countryside.js, which lets a vault over them
const WALK_OPTS = { byPlayer: true, noWalls: true };
const SWIM_OPTS = { kick: false };
const SWIM_EDGE_CLEAR = 0.7;

// Vaulting: SPACE right in front of a railing, hedge, fence or parked bike
// swings you over it, in front of a car you climb onto its roof (the rules:
// vaultkit.js). A jump that runs into one turns into the vault too.
const VAULT_REACH = 1.05;
const VAULT_RUN_REACH = 0.45; // extra reach when sprinting at it
const VAULT_TIME = 0.5;
const CLIMB_UP_TIME = 0.55;
const JUMP_VAULT_WINDOW = 0.45; // s after take-off a jump can still become a vault
const ROOF_WALK = 2.2;
// Spatie op een dak of dek is een afstapje, geen tweede sprong (#434): het dak
// zelf is al 1,45 m hoog, dus de gewone sprong (0,58 m) erbovenop gaf ruim 2 m
// boven de straat en leek veel hoger dan een sprong op de grond.
const PERCH_HOP_SPEED = 1.5;

const FALL_HURT_SPEED = 8.5; // m/s landing speed (a ~3.7 m drop at GRAVITY) above which a fall hurts
const BAIL_SPEED = 6; // m/s (22 km/h): getting out faster than this is a dive with a tumble
const BLAST_HURT = 60; // health lost when your own car explodes around you
const SUBSTEP = 1.2; // m: fast cars are integrated in steps this long (no tunnelling)
const LOCK_CRACK_S = 0.7; // a bike locked to a rack or railing takes a quick jiggle first
const CRACK_REACH = 2.2;

export class Player {
  constructor(x, y) {
    this.x = x;
    this.y = y;
    this.angle = 0;
    this.vx = 0;
    this.vy = 0;
    this.moving = false;
    this.radius = RADIUS;
    this.inVehicle = null;
    this.character = 'tammo'; // 'tammo' | 'anita' - cosmetic only, 3D layer reads this to pick a model preset
    this.z = 0; // on-foot jump height above ground, meters - vehicles ignore this entirely
    this.vz = 0;
    this.gz = 0; // absolute height of the ground under the player (ring viaducts / cuttings)
    this.crouching = false;
    this.shoveX = 0; // m/s of push-back from bumping into cars/people, decays
    this.shoveY = 0;
    this.water = null; // null | 'fall' | 'swim' | 'climb'
    this.swimming = false;
    this.swimTilt = 0;
    this.swimStamina = 1;
    this.dive = makeDive(); // zakken, adem en diepte onder water (dive.js)
    this.diveDepth = 0; this.duikTik = null;
    this.waterTime = 0;
    this.canClimbOut = false;
    this.climb = null;
    this.climbSpot = null;
    this.climbGraceUntil = 0;
    this.climbScanAt = 0;
  }

  update(dt, world) {
    const { input, map, vehicles } = world;
    if (world.camYaw == null) world.camYaw = this.angle;
    // on foot the mouse orbits the camera (world.camYaw, the horizontal
    // direction it looks in); in a vehicle scene3d.js owns the orbit
    if (!this.inVehicle && !this.inVeh && input.lookActive()) {
      world.camYaw = turnAngle(world.camYaw, lookTurn(input.mouse.dx, MOUSE_TURN_PER_PX, getSettings().mouseSensitivity, world.scoped ? 0.3 : 1)); // #1553: een glitch-delta draait de camera nooit in één frame ver weg
    }
    if (!this.inVehicle && !world.cameraOverride && !world.paused) camJumpLog.track(world.camYaw, { mouseDx: input.mouse.dx, locked: input.mouse.locked, dt }, 'voet'); else camJumpLog.reset(); // #1553: een sprong boven 30 graden per beeld wordt lokaal genoteerd
    tickSinkingVehicles(world);
    if (this.ragdoll) {
      this.vault = null;
      this.perch = null;
      this.vx = 0; this.vy = 0;
      this.moving = false;
      this.crouching = false;
      this.crack = null;
      world.promptHold = 0;
      isKnockedDown(this, world);
      if (this.ragdoll) return;
    }
    if (meerijTik(world, this, input)) return; // Samen spelen (#1565): passagier bij een gast, niets anders te doen dan uitstappen
    if ((input.wasPressed('e') || input.wasPressed('f')) && !this.crack) {
      if (this.water) {
        if (this.water === 'swim' && !this.inVehicle) this.swimInteract(world);
      } else if (this.inVehicle) this.tryEnterExit(map, vehicles, world);
      else if (!inHomeFlat()) this.interact(world);
    }
    // Space (A) climbs out of the water; E stays for boarding a boat
    if (input.wasPressed(' ') && this.water === 'swim' && !this.inVehicle && this.climbSpot && this.dive.depth <= DIVE.surfaceBand) this.startClimb(this.climbSpot);
    // kissing has its own key (K): E next to a car used to kiss instead of
    // getting in whenever the companion stood close
    if (input.wasPressed('k') && !this.inVehicle && !this.water) this.tryKiss(world);
    // other clothes (6): the next outfit from the wardrobe, on foot or in a vehicle (shops.js cycleOutfit via world.cycleOutfit; clothing.js presets)
    if (input.wasPressed('6') && !this.water && world.cycleOutfit) world.cycleOutfit(1); // ook in een voertuig: de auto is je pashokje
    if (this.crack) {
      const c = this.crack;
      c.t += dt;
      world.promptHold = Math.min(1, c.t / LOCK_CRACK_S);
      if (this.inVehicle || this.water || Math.hypot(c.prop.x - this.x, c.prop.y - this.y) > CRACK_REACH || !c.prop.cell) {
        this.crack = null;
        world.promptHold = 0;
      } else if (c.t >= LOCK_CRACK_S) {
        this.crack = null;
        world.promptHold = 0;
        this.takeProp(world, c.prop);
      } else {
        this.vx = 0; this.vy = 0; this.moving = false;
        this.angle = Math.atan2(c.prop.y - this.y, c.prop.x - this.x);
        return;
      }
    }

    if (this.inVehicle) {
      const v = this.inVehicle;
      this.vault = null;
      this.perch = null;
      if (v.sinking) { this.x = v.x; this.y = v.y; this.angle = v.angle; return; }
      if (v.wrecked) { this.exitVehicle(map, world); if (v.blewUp && !v.isBike && !v.isScooter) this.blownOut(world, v); }
      else { // samen spelen (#291): een gast heeft het stuur; zijn invoer staat op zijn eigen figuur (#502)
        const stuur = world && world.coopWielSlot != null && world.coopFigures ? world.coopFigures[world.coopWielSlot] : null;
        this.driveVehicle(dt, stuur && stuur.inVeh === v ? wielInvoer(stuur.input, (stuur.wielTaps = driveTaps(stuur.wielKeep || (stuur.wielKeep = {}), stuur.input && stuur.input.buttons, { extra: stuur.input && stuur.input.extra }))) : input, map, world); this.gz = v.z || 0; return; }
    }

    // Het dek van een boot is solide: wie erop staat is boven water, niet erin
    // (#434). De perch gaat daarom voor de waterregel; stapt hij eraf, dan
    // begint de val meteen bij het dek (leavePerch) en handelt updateWater hem af.
    if (!this.perch && (this.water || isInWater(map, this.x, this.y, this.gz + this.z))) {
      if (!this.water) this.startWaterFall();
      this.updateWater(dt, world);
      return;
    }

    if (this.vault) { this.updateVault(dt, world); return; }
    if (!this.perch && polsStap(this, world, dt, cameraRelativeMove(input, world.camYaw))) { this.updateVault(dt, world); return; }   // #1667: de polsstok
    if (this.perch) {
      if (this.updatePerch(dt, world)) return;
      if (this.water) { this.updateWater(dt, world); return; }
    }
    // jump/crouch - on foot only; SPACE is also "remmen" while driving
    // (handled in driveVehicle, never reached here). Crouching slows you
    // down and plays the crouch pose; collision stays 2D (x/y) anyway
    // a minigame (fuse box, padel…) can claim Space for itself
    const spaceFree = !(world.minigameUntil > world.time);
    // sprongbuffer en coyote time (#216): iets te vroeg gedrukt of net van de rand telt nog
    const jumpNow = spaceFree && jumpStep(this.jumpAssist || (this.jumpAssist = makeJumpAssist()), world.time, input.wasPressed(' '), this.z <= 0);
    if (jumpNow) {
      if (this.tryVault(world, true)) return;
      this.vz = JUMP_SPEED;
      this.jumpAt = world.time;
    } else if (this.z > 0.1 && this.vz > -2 && world.time - (this.jumpAt ?? -9) < JUMP_VAULT_WINDOW && spaceFree) {
      // a jump taken a step too early still goes over the fence it meets
      if (this.tryVault(world, false)) return;
    }
    const z0 = this.z;
    this.vz -= GRAVITY * MODS.grav * dt;
    zweefStap(this, world, dt, cameraRelativeMove(input, world.camYaw));   // #1667: Spatie vasthouden in de lucht dempt de val
    this.z = Math.max(0, this.z + this.vz * dt);
    if (this.vz < 0 && z0 > 0.2 && this.landOnVehicle(world, z0)) return;
    if (this.z <= 0) {
      // landing after a drop off a viaduct / into a cutting
      if (this.vz < -FALL_HURT_SPEED && world) this.hurtByFall(world, -this.vz);
      this.vz = 0;
    }
    this.crouching = stepBuk(this.bukState || (this.bukState = maakBuk()), getSettings().bukMode, input.isDown('control'), dt, this.z > 0 || input.isDown('shift') || this.vz > 1) && this.z <= 0; // #1616: ook met een tik (bukken.js)

    // Modern third-person style: WASD moves relative to the camera, the body turns to face
    // the movement; while attacking/aiming the body faces the camera instead
    // this.carrying: speed factor while hauling a side-job load (sidejobs.js)
    const stick = input.padAxis ? Math.hypot(input.padAxis[0], input.padAxis[1]) : 0;
    const hunted = (world.wanted | 0) > 0, breath = this.copBreath || (this.copBreath = makeBreath());
    stepBreath(breath, input.isDown('shift') && this.moving, hunted, dt);
    const pace = input.isDown('shift') ? sprintPace(breath, hunted, RUN_SPEED * getBewegingsBonus().loop) : stick > 0 && stick < STROLL_STICK ? STROLL_SPEED : WALK_SPEED;
    // wading through a ditch or the shallow edge of open water
    // (waterlevels.js waterAt, the one water rule): slower, ankle to knee deep
    const wq = world && world.map && !this.water && this.z <= 0 ? waterAt(world.map, this.x, this.y) : null;
    this.wade = wq && wq.wade && wq.body < 0 ? Math.min(0.45, wq.depth * 0.6) : 0;
    // world.hungerWalk: licht honger (hungerlive.js, G38): na een lange dag zonder eten wat trager, na een snack even vlotter
    const speed = (this.crouching ? CROUCH_SPEED : pace) * (this.carrying || 1) * ((world && world.hurtWalk) || 1) * ((world && world.hungerWalk) || 1) * (this.wade ? WADE_PACE : 1) * stumbleMul(this, world.time);
    const aiming = input.mouse.down || input.mouse.rightDown;
    // eerste persoon (#833): het lichaam draait mee met de kijkrichting, zoals bij het richten,
    // zodat E en gebruiken vooruit blijven wijzen
    const firstPerson = firstPersonOn(world);
    const dir = drunkMove(world, cameraRelativeMove(input, world.camYaw), dt);
    this.moving = !!dir;
    if (aiming || firstPerson) this.angle = world.camYaw;
    else if (dir) this.angle = turnToward(this.angle, dir.angle, FACE_TURN_RATE * dt);
    // weight (footfeel.js): the body eases toward its pace and comes to a stop over a short step
    if (this.zweeft) { /* #1667: de zweefvlucht stuurt zijn eigen snelheid (bewegenlive.js zweefStap) */ } else if (dir) stepWalkVelocity(this, Math.cos(dir.angle) * speed, Math.sin(dir.angle) * speed, dt);
    else stepWalkVelocity(this, 0, 0, dt);

    // a single step longer than the radius can tunnel past a thin wall edge
    const steps = Math.max(1, Math.ceil(Math.hypot(this.vx, this.vy) * dt / (this.radius * 0.9)));
    const sdt = dt / steps;
    for (let s = 0; s < steps; s++) {
      let nextX = this.x + this.vx * sdt;
      let nextY = this.y + this.vy * sdt;
      if (!inHomeFlat()) [nextX, nextY] = resolveWalker(nextX, nextY, this.radius, map, this.vx, this.vy, WALK_OPTS, this.gz + this.z, this.z);
      // (#958) vlak na het uit het water klimmen loop je niet meteen weer de kant af: wie de richting van het water blijft vasthouden
      // wisselde 4 s lang tussen klimmen en vallen. Na het klimmen staat de waterkant even dicht; daarna mag je er weer in.
      if (this.climbGraceUntil > world.time && isInWater(map, nextX, nextY, this.gz + this.z)) { this.vx = 0; this.vy = 0; break; }
      this.x = nextX;
      this.y = nextY;
      this.followGround(map);
      if (isInWater(map, nextX, nextY, this.gz + this.z)) { this.startWaterFall(); return; }
    }
    this.resolveBodyContacts(dt, world);
  }

  // deliberate: a fresh SPACE press on the ground (not a jump that met the
  // obstacle mid-air) - only that may take you over into the water
  tryVault(world, deliberate) {
    // upstairs in the flat every prop and railing is down on the street
    if (inHomeFlat()) return false;
    const { map, input } = world;
    const dir = cameraRelativeMove(input, world.camYaw);
    const a = dir ? dir.angle : this.angle;
    const dx = Math.cos(a), dy = Math.sin(a);
    const sprint = !!dir && input.isDown('shift');
    const reach = VAULT_REACH + (sprint ? VAULT_RUN_REACH : 0);
    let ob = propAhead(this.x, this.y, dx, dy, reach, this.radius * 0.6);
    if (ob && ob.prop && ob.prop.top != null && this.gz + this.z > ob.prop.top - 0.3) ob = null;
    // (#959) a fixed object with a flat top (a crate, a cable drum) can be climbed on; loose props cannot
    if (ob && ob.prop && ob.prop.top != null) ob.ledge = ledgeOfProp(ob.prop);
    const rail = railingAhead(map, this.x, this.y, dx, dy, reach);
    if (rail && (!ob || rail.dist < ob.dist)) ob = rail;
    // the hedges and wire fences of the Ommeland fields
    const fence = this.gz < 0.5 ? wallAhead(this.x, this.y, dx, dy, reach, this.radius * 0.6) : null;
    if (fence && (!ob || fence.dist < ob.dist)) ob = fence;
    // (#959) de leuningen van de polderbruggen: 1,15 m, net als een brugleuning over te stappen
    const polderRail = this.gz < 0.5 ? countryRailAhead(this.x, this.y, dx, dy, reach) : null;
    if (polderRail && (!ob || polderRail.dist < ob.dist)) ob = polderRail;
    // (#959) lage keermuren en perronwanden uit het hoogtemodel: alleen van de lage
    // kant en alleen als de wall zelf laag genoeg is; landingAt keurt de overkant.
    const lowWall = map.elev && map.elev.has ? lowWallAhead(map.elev, this.x, this.y, dx, dy, reach, this.gz + this.z) : null;
    if (lowWall && (!ob || lowWall.dist < ob.dist)) ob = lowWall;
    // (#959) hooibalen: 1,5 m hoog en rond; te hoog om over te stappen, wel om op te klimmen
    // (the bales on the farm yards: countryplan circles with a height)
    const bale = this.gz < 0.5 ? solidAhead(this.x, this.y, dx, dy, reach, this.radius * 0.6) || planBaleAhead(this.x, this.y, dx, dy, reach, this.radius * 0.6) : null;
    if (bale && (!ob || bale.dist < ob.dist)) { ob = bale; ob.ledge = ledgeOfSolid(bale.cx, bale.cy, bale.rad, bale.h); }
    const car = this.vehicleAhead(world, dx, dy, reach);
    if (car && (!ob || car.dist < ob.dist)) ob = car;
    // already above it (hopping off a car roof): nothing to vault
    if (!ob || this.z >= ob.h - 0.1) return false;
    const over = ob.dist + ob.depth + this.radius + 0.3;
    const tx = this.x + dx * over, ty = this.y + dy * over;
    const kind = vaultDecision(ob.h, { top: !!(car && ob === car && car.roof), landing: this.landingAt(world, tx, ty), deliberate, sprint, ledge: !!ob.ledge });
    if (kind === 'vault') this.vault = { t: 0, time: VAULT_TIME, fx: this.x, fy: this.y, tx, ty, h: ob.h, z0: this.z };
    else if (kind === 'climb') {
      const v = car.vehicle, spot = roofSpot(v, this.x + dx * car.dist, this.y + dy * car.dist);
      this.vault = { t: 0, time: CLIMB_UP_TIME, climb: v, fx: this.x, fy: this.y, z0: this.z, gz0: this.gz, lx: spot.lx, ly: spot.ly };
    } else if (kind === 'ledge') {
      const L = ob.ledge, spot = ledgeSpot(L, this.x, this.y);
      this.vault = { t: 0, time: CLIMB_UP_TIME, ledge: L, fx: this.x, fy: this.y, z0: this.z, tx: spot.x, ty: spot.y };
    } else return false;
    this.angle = a;
    this.crouching = false;
    this.vz = 0;
    if (world.audioEvents) world.audioEvents.push({ kind: 'whoosh', x: this.x, y: this.y, strength: 0.25 });
    return true;
  }

  // Nearest standing vehicle along (dx, dy) within reach: { dist, h, depth, vehicle, roof }.
  vehicleAhead(world, dx, dy, reach) {
    let best = null;
    for (const v of world.vehicles || []) {
      if (v.isBoat || v.driver === 'player' || v.wrecked || v.sinking || Math.abs(v.speed) > 3) continue;
      if (Math.abs(v.x - this.x) > v.halfLen + reach + 1 || Math.abs(v.y - this.y) > v.halfLen + reach + 1) continue;
      if (Math.abs((v.z || 0) - this.gz) > 1) continue;
      for (let s = 0; s <= reach; s += 0.1) {
        if (!pushCircleOutOfVehicle(this.x + dx * s, this.y + dy * s, this.radius * 0.6, v)) continue;
        if (best && s >= best.dist) break;
        let e = s;
        while (e < s + v.halfLen * 2 + 1 && pushCircleOutOfVehicle(this.x + dx * e, this.y + dy * e, 0.05, v)) e += 0.1;
        best = { dist: s, h: vehicleHeight(v), depth: Math.max(0.2, e - s), vehicle: v, roof: standable(v) };
        break;
      }
    }
    return best;
  }

  // Where a vault over something would come down: { blocked, water, drop }.
  landingAt(world, tx, ty) {
    const { map } = world;
    const [rx, ry] = resolveWalker(tx, ty, this.radius, map, 0, 0, WALK_OPTS, this.gz, 0);
    let blocked = Math.hypot(rx - tx, ry - ty) > 0.2;
    for (const v of world.vehicles || []) {
      if (blocked) break;
      if (!v.isBoat && Math.abs(v.x - tx) < v.halfLen + 1 && Math.abs(v.y - ty) < v.halfLen + 1 && Math.abs((v.z || 0) - this.gz) < 2 && pushCircleOutOfVehicle(tx, ty, this.radius, v)) blocked = true;
    }
    const drop = map.elev && map.elev.has ? this.gz - map.groundHeightAt(tx, ty, this.gz) : 0;
    return { blocked, water: isInWater(map, tx, ty, this.gz) || isInWater(map, (this.x + tx) / 2, (this.y + ty) / 2, this.gz), drop };
  }

  updateVault(dt, world) {
    const V = this.vault;
    V.t += dt;
    const u = Math.min(1, V.t / V.time);
    const e = u * u * (3 - 2 * u);
    this.moving = true;
    this.airPose = Math.sin(Math.PI * u);
    this.vaultU = u;
    if (V.ledge) {
      // (#959) onto a bale or crate: up and in, then stand on it
      const up = Math.sin(Math.min(1, u * 1.4) * Math.PI / 2);
      this.x = V.fx + (V.tx - V.fx) * e;
      this.y = V.fy + (V.ty - V.fy) * e;
      this.z = V.z0 + (V.ledge.h - V.z0) * up;
      this.vx = (V.tx - V.fx) / V.time;
      this.vy = (V.ty - V.fy) / V.time;
      if (u < 1) return;
      this.vault = null;
      this.startLedgePerch(V.ledge, V.tx, V.ty);
      return;
    }
    if (V.climb) {
      const v = V.climb;
      if (v.wrecked || v.sinking || v.driver === 'player' || Math.abs(v.speed) > PERCH_SLIP_SPEED || !world.vehicles.includes(v)) {
        this.vault = null;
        this.airPose = 0;
        return;
      }
      const [tx, ty] = localToWorld(v, V.lx, V.ly);
      const top = (v.z || 0) + vehicleHeight(v) - V.gz0;
      const up = Math.sin(Math.min(1, u * 1.4) * Math.PI / 2);
      this.x = V.fx + (tx - V.fx) * e;
      this.y = V.fy + (ty - V.fy) * e;
      this.z = V.z0 + (top - V.z0) * up;
      this.vx = (tx - V.fx) / V.time;
      this.vy = (ty - V.fy) / V.time;
      if (u < 1) return;
      this.vault = null;
      this.startPerch(world, v, V.lx, V.ly);
      return;
    }
    this.x = V.fx + (V.tx - V.fx) * e;
    this.y = V.fy + (V.ty - V.fy) * e;
    this.z = V.z0 * (1 - e) + Math.sin(Math.PI * u) * (V.h + 0.2);
    this.vx = (V.tx - V.fx) / V.time;
    this.vy = (V.ty - V.fy) / V.time;
    if (u < 1) return;
    this.vault = null;
    this.airPose = 0;
    this.z = 0;
    this.vz = 0;
    this.vx = 0;
    this.vy = 0;
    if (!inHomeFlat()) [this.x, this.y] = resolveWalker(this.x, this.y, this.radius, world.map, 0, 0, WALK_OPTS, this.gz);
    this.followGround(world.map);
    if (isInWater(world.map, this.x, this.y, this.gz + this.z)) this.startWaterFall();
  }

  // Falling feet-first onto a car roof (or the deck of a boat): stand on it.
  landOnVehicle(world, z0) {
    const feet0 = this.gz + z0, feet = this.gz + this.z;
    for (const v of world.vehicles || []) {
      const p = standPlek(v, world.map);
      if (!p || v.driver === 'player' || Math.abs(v.speed) > PERCH_RIDE_MAX) continue; // #1023: een rijdende auto voert je mee
      if (Math.abs(v.x - this.x) > v.halfLen + 0.5 || Math.abs(v.y - this.y) > v.halfLen + 0.5) continue;
      if (feet0 < p.top - 0.05 || feet > p.top + 0.02) continue;
      const [lx, ly] = worldToLocalV(v, this.x, this.y);
      if (!onRoof(v, lx, ly)) continue;
      this.startPerch(world, v, lx, ly);
      return true;
    }
    return false;
  }

  startPerch(world, v, lx, ly) {
    const p = standPlek(v, world.map) || { base: v.z || 0, top: (v.z || 0) + vehicleHeight(v) };
    this.perch = { v, lx, ly, ang: v.angle };
    this.gz = p.base;
    this.z = p.top - p.base;
    this.vz = 0;
    this.airPose = 0;
    this.jumpAt = -9;
  }

  // (#959) Standing on a fixed object (hay bale, crate): the perch has no vehicle,
  // only the footprint. Local to this player, like the roof perch.
  startLedgePerch(L, x, y) {
    this.perch = { ledge: L };
    this.x = x;
    this.y = y;
    this.z = L.h;
    this.vx = 0;
    this.vy = 0;
    this.vz = 0;
    this.airPose = 0;
    this.jumpAt = -9;
  }

  // Walk around on the ledge; SPACE hops off, walking past the edge steps down.
  updateLedge(dt, world) {
    const L = this.perch.ledge, { input } = world;
    if (input.wasPressed(' ') && !(world.minigameUntil > world.time)) {
      this.vz = PERCH_HOP_SPEED;
      this.jumpAt = world.time;
      this.leavePerch(world);
      return false;
    }
    const dir = cameraRelativeMove(input, world.camYaw);
    this.moving = !!dir;
    this.crouching = false;
    this.airPose = 0;
    this.vx = 0;
    this.vy = 0;
    if (dir) {
      this.angle = turnToward(this.angle, dir.angle, FACE_TURN_RATE * dt);
      this.vx = Math.cos(dir.angle) * ROOF_WALK;
      this.vy = Math.sin(dir.angle) * ROOF_WALK;
      this.x += this.vx * dt;
      this.y += this.vy * dt;
    }
    this.z = L.h;
    this.vz = 0;
    if (!onLedge(L, this.x, this.y)) { this.leavePerch(world); return false; }
    return true;
  }

  // Van een dak of dek af (afstapje, over de rand, of eraf gegooid): boven water
  // begint de val daar waar je stond, niet op de straat eronder (#434).
  leavePerch(world) {
    this.perch = null;
    if (isInWater(world.map, this.x, this.y, this.gz + this.z)) this.startWaterFall();
  }

  // Standing on a car roof or a boat deck: walk around on it (the vehicle
  // carries you along), SPACE hops off, walking past the edge steps down.
  // Returns false once you are off it, so the normal on-foot update takes over
  // this frame.
  updatePerch(dt, world) {
    if (this.perch.ledge) return this.updateLedge(dt, world);
    const P = this.perch, v = P.v, { input } = world;
    const p = standPlek(v, world.map);
    const [ex, ey] = localToWorld(v, P.lx, P.ly);
    // teleported (respawn, cutscene, mission start), the car or boat is gone, or
    // someone else took the wheel
    if (!p || v.driver === 'player' || !world.vehicles.includes(v) || Math.hypot(ex - this.x, ey - this.y) > 1.5) { this.leavePerch(world); return false; }
    // #1023: de snelheid van een beeld eerder en de draaisnelheid voor de worprregel
    const prevSp = P.prevSpeed ?? v.speed; P.prevSpeed = v.speed;
    const yawRate = normalizeAngle(v.angle - (P.prevAngle ?? v.angle)) / Math.max(1e-3, dt); P.prevAngle = v.angle;
    // het snelheidsverlies van de laatste ~0,3 s (vervalt): een stop vanaf een paar m/s gooit je er niet af
    P.lost = (P.lost || 0) * Math.exp(-dt / 0.3) + Math.max(0, Math.abs(prevSp) - Math.abs(v.speed));
    if (perchThrown({ speed: v.speed, yawRate }, prevSp, dt, P.lost)) {
      // thrown off sideways by a car (or a boat) pulling away or braking hard
      const side = P.ly >= 0 ? 1 : -1;
      const [ox, oy] = localToWorld(v, Math.max(-v.halfLen, Math.min(v.halfLen, P.lx)), side * (v.halfWid + this.radius + 0.15));
      this.perch = null;
      [this.x, this.y] = resolveWalker(ox, oy, this.radius, world.map, 0, 0, null, this.gz);
      this.shoveX = Math.cos(v.angle) * v.speed * 0.4 - Math.sin(v.angle) * side * 2;
      this.shoveY = Math.sin(v.angle) * v.speed * 0.4 + Math.cos(v.angle) * side * 2;
      if (isInWater(world.map, this.x, this.y, this.gz + this.z)) this.startWaterFall();
      return false;
    }
    if (input.wasPressed(' ') && !(world.minigameUntil > world.time)) {
      const cv = perchCarryVelocity({ speed: v.speed, angle: v.angle, yawRate: 0 }, P.lx, P.ly); // #1023: je houdt de snelheid van de auto bij het afstappen
      this.shoveX = cv.x * 0.6; this.shoveY = cv.y * 0.6;
      this.vz = PERCH_HOP_SPEED; // een afstapje, geen sprong van een halve meter extra (#434)
      this.jumpAt = world.time;
      this.leavePerch(world);
      return false;
    }
    this.angle = normalizeAngle(this.angle + v.angle - P.ang);
    P.ang = v.angle;
    const dir = cameraRelativeMove(input, world.camYaw);
    this.moving = !!dir;
    this.crouching = false;
    this.airPose = 0;
    let wx = 0, wy = 0;
    if (dir) {
      this.angle = turnToward(this.angle, dir.angle, FACE_TURN_RATE * dt);
      wx = Math.cos(dir.angle) * ROOF_WALK;
      wy = Math.sin(dir.angle) * ROOF_WALK;
      const c = Math.cos(v.angle), s = Math.sin(v.angle);
      P.lx += (wx * c + wy * s) * dt;
      P.ly += (-wx * s + wy * c) * dt;
    }
    this.vx = wx;
    this.vy = wy;
    [this.x, this.y] = localToWorld(v, P.lx, P.ly);
    this.gz = p.base;
    this.z = p.top - p.base;
    this.vz = 0;
    if (!onRoof(v, P.lx, P.ly)) { this.leavePerch(world); return false; }
    return true;
  }

  // Keep gz on the surface underfoot; walking off an edge turns the drop
  // into jump height so gravity takes over (and hurts on landing).
  followGround(map) {
    if (!map.elev || !map.elev.has) { this.gz = 0; return; }
    // the walker's layer (map.surfaceAt): it keeps to the deck it is on
    let g;
    if (map.surfaceAt) {
      const st = this.surf || (this.surf = { z: 0, ribbon: null, kind: 'ground' });
      st.z = this.gz + this.z;
      g = map.surfaceAt(this.x, this.y, st).z;
    } else g = map.groundHeightAt(this.x, this.y, this.gz + this.z);
    if (g < this.gz - 0.4) this.z += this.gz - g;
    this.gz = g;
  }

  hurtByFall(world, speed) {
    const dmg = assistDamage(Math.min(100, (speed - FALL_HURT_SPEED) * 9));
    if (world.armor > 0) {
      const a = Math.min(world.armor, dmg * 0.5);
      world.armor -= a;
      world.health -= dmg - a;
    } else world.health -= dmg;
    reportImpact(world, this.x, this.y, speed, true);
    if (world.health <= 0) { world.health = 0; requestRespawn(world); }
  }

  startWaterFall() {
    // Een zwemmer rekent in z boven de straat (de zwemdiepte, util.js WATER_Y):
    // stap je van een dek (of een viaduct) het water in, dan is de val de hoogte
    // boven de straat, niet die boven het dek waar je af stapte (#434)
    this.z += this.gz;
    this.gz = 0;
    this.vault = null;
    this.perch = null;
    this.airPose = 0;
    this.water = 'fall';
    this.swimming = true;
    this.crouching = false;
    this.waterTime = 0;
    this.shoveX = 0;
    this.shoveY = 0;
  }

  enterSwim(z = WATER_Y) {
    this.water = 'swim';
    this.swimming = true;
    this.crouching = false;
    this.z = Math.min(this.z, z);
    this.vz = 0;
    this.vx = 0;
    this.vy = 0;
    this.waterTime = 0;
    this.climbScanAt = 0;
  }

  leaveWater() {
    this.water = null;
    this.swimming = false;
    this.z = 0;
    this.vz = 0;
    this.swimTilt = 0;
    this.dive = makeDive(); this.diveDepth = 0; this.duikTik = null;
    this.canClimbOut = false;
    this.climb = null;
    this.climbSpot = null;
    this.waterTime = 0;
  }

  // Called by vehicle.js when the bike/scooter/car the player sits in goes
  // under; drops them into the water next to it.
  ejectIntoWater(v, world) {
    if (this.inVehicle !== v) return;
    v.driver = null;
    v.horn = false;
    v.throttle = 0;
    this.inVehicle = null;
    const nx = -Math.sin(v.angle), ny = Math.cos(v.angle);
    const off = (v.halfWid || 0.5) + 0.5;
    this.x = v.x; this.y = v.y;
    for (const s of EXIT_LEFT_FIRST) {
      const ex = v.x + nx * off * s, ey = v.y + ny * off * s;
      if (inMapWater(world.map, ex, ey)) { this.x = ex; this.y = ey; break; }
    }
    this.angle = v.angle;
    const top = WATER_Y + surfaceLiftAt(world.map, this.x, this.y);
    this.z = v.sinking ? v.sinking.z : top;
    this.enterSwim(top);
  }

  updateWater(dt, world) {
    const { map, input } = world;
    if (this.water !== 'climb' && !inMapWater(map, this.x, this.y)) { this.leaveWater(); return; }

    if (this.water === 'fall') {
      const z0 = this.z;
      this.vz -= GRAVITY * dt;
      this.z += this.vz * dt;
      const nx = this.x + this.vx * dt, ny = this.y + this.vy * dt;
      if (inMapWater(map, nx, ny) && !insideWaterObstacle(map, nx, ny)) { this.x = nx; this.y = ny; } else { this.vx = 0; this.vy = 0; }
      // het dek van een boot vangt je op als je van de kade af stapt (#434)
      const dek = this.vz < 0 ? dekOnder(world, this.x, this.y, this.z, z0) : null;
      if (dek) {
        this.water = null;
        this.swimming = false;
        this.waterTime = 0;
        this.swimTilt = 0;
        this.canClimbOut = false;
        this.startPerch(world, dek.v, dek.lx, dek.ly);
        return;
      }
      // (a lake at its own peil, the Lauwersmeer, lies above the boezem's water: #299)
      const top = WATER_Y + surfaceLiftAt(map, this.x, this.y);
      if (this.z <= top) {
        world.particles.push({ kind: 'splash', x: this.x, y: this.y, until: world.time + SPLASH_LIFE });
        const keepZ = this.z;
        this.enterSwim(top);
        this.z = keepZ;
      }
      this.canClimbOut = false;
      return;
    }

    if (this.water === 'climb') {
      const c = this.climb;
      c.t += dt;
      const k = Math.min(1, c.t / CLIMB_TIME);
      const e = k * k * (3 - 2 * k);
      const lift = Math.min(1, k / 0.6);
      const slide = Math.max(0, (k - 0.45) / 0.55);
      this.x = c.fromX + (c.toX - c.fromX) * slide * slide * (3 - 2 * slide);
      this.y = c.fromY + (c.toY - c.fromY) * slide * slide * (3 - 2 * slide);
      this.z = c.fromZ + (0.15 - c.fromZ) * Math.sin(lift * Math.PI / 2) - 0.15 * e;
      this.swimTilt = -0.9 * (1 - e);
      this.vx = 0; this.vy = 0;
      this.canClimbOut = false;
      if (k >= 1) { this.leaveWater(); this.climbGraceUntil = world.time + CLIMB_GRACE_S; [this.x, this.y] = resolveBuildingCollisions(this.x, this.y, this.radius, map); }
      return;
    }

    const dir = cameraRelativeMove(input, world.camYaw);
    if (dir) this.angle = turnToward(this.angle, dir.angle, FACE_TURN_RATE * 0.6 * dt);
    const throttle = dir ? 1 : 0;
    const sprint = input.isDown('shift') && throttle > 0 && this.swimStamina > 0;
    if (input.isDown('shift') && throttle > 0 && this.swimStamina <= 0 && input.wasPressed && input.wasPressed('shift')) world.addMessage('Buiten adem: zwem even rustig door.', 2, { kind: 'tip' }); // (#435)
    this.swimStamina = clamp(this.swimStamina + (sprint ? -dt / 6 * getBewegingsBonus().adem : dt / 5), 0, 1); // #1641: vondsten geven adem
    const algae = world.algaeAt && world.algaeAt(this.x, this.y);
    if (algae) this.swimStamina = clamp(this.swimStamina - dt * 0.32, 0, 1);
    const speed = (sprint ? SWIM_SPRINT : SWIM_SPEED) * throttle * (algae ? ALGAE.speed : 1);
    const k = Math.min(1, dt * 3);
    this.vx += (Math.cos(this.angle) * speed - this.vx) * k;
    this.vy += (Math.sin(this.angle) * speed - this.vy) * k;
    this.moving = throttle !== 0;

    let blocked = false;
    const nx = this.x + this.vx * dt, ny = this.y + this.vy * dt;
    // stay clear of the quay walls and houseboats, sliding along them; a
    // swimmer already inside the band may still move away from the wall
    const here = waterClearance(map, this.x, this.y, SWIM_EDGE_CLEAR + 1);
    const free = (x, y) => { const d = waterClearance(map, x, y, SWIM_EDGE_CLEAR + 1); return d >= SWIM_EDGE_CLEAR || (d > 0 && d >= here); };
    if (free(nx, ny)) { this.x = nx; this.y = ny; }
    else {
      blocked = true;
      if (free(nx, this.y)) this.x = nx;
      else if (free(this.x, ny)) this.y = ny;
      else if (here < SWIM_EDGE_CLEAR && !swimmerCanLeave(free, this.x, this.y, Math.hypot(this.vx, this.vy) * dt)) {
        // a ditch narrower than the band: nowhere is 'away from the wall', so just swim on
        const d = waterClearance(map, nx, ny, SWIM_EDGE_CLEAR + 1);
        if (d > 0.05) { this.x = nx; this.y = ny; }
      }
    }
    this.resolveSwimContacts(world);

    const tiltTarget = this.moving ? SWIM_TILT_MOVING : SWIM_TILT_IDLE;
    this.swimTilt += (tiltTarget - this.swimTilt) * Math.min(1, dt * 4);
    // duiken (#1578): Ctrl zakt, Spatie stijgt; waterdiepte uit waterlevels.js, adem is arcade
    const wq = waterAt(map, this.x, this.y), maxD = maxDiveDepth(wq);
    if (maxD > 0 && !this.diveHinted) { this.diveHinted = true; world.addMessage('{CTRL}: onder water duiken, {SPACE}: stijgen', 3.5, { kind: 'tip' }); }
    const dv = this.dive, ademVoor = dv.air;
    for (const e of stepDive(dv, { down: input.isDown('control'), up: input.isDown(' ') && dv.depth > DIVE.surfaceBand }, maxD, dt)) {
      if (e.type === 'dive') world.particles.push({ kind: 'splash', x: this.x, y: this.y, until: world.time + SPLASH_LIFE });
      else if (e.type === 'breathless') world.addMessage('Adem op: je komt vanzelf boven.', 2.5, { kind: 'tip' });
    }
    const ademTip = ademWaarschuwing(ademVoor, dv.air); // #1637: de klok van de duik hoorbaar in tekst, op de helft en bij een kwart
    if (ademTip) world.addMessage(ademTip, 2.5, { kind: 'tip' });
    for (const k of duikGeluiden(this.duikTik || (this.duikTik = makeDuikTikker()), dv, dt, { waarschuwing: !!ademTip })) (world.audioEvents || (world.audioEvents = [])).push({ kind: k, x: this.x, y: this.y }); // #1637: geluid onder water, alleen op het eigen scherm
    this.diveDepth = dv.depth;
    const duikModel = duikHudModel(dv);   // #1689: ademmeter en diepte, alleen onder water; alleen op het eigen scherm
    if (duikModel) { simHudTik(0, duikModel); this.duikHudAan = true; } else if (this.duikHudAan) { simHudTik(0, null); this.duikHudAan = false; }
    this.z += (swimDepth(this.swimTilt, world.time, 0, surfaceLiftAt(map, this.x, this.y)) - dv.depth - this.z) * Math.min(1, dt * 5);

    if (world.time >= this.climbScanAt) {
      this.climbScanAt = world.time + CLIMB_SCAN_INTERVAL;
      this.climbSpot = findClimbSpot(map, this.x, this.y, this.angle);
    }
    this.canClimbOut = !!this.climbSpot && dv.depth <= DIVE.surfaceBand;
    if (this.climbSpot && dv.depth <= DIVE.surfaceBand && this.climbSpot.bank && blocked && throttle > 0) this.startClimb(this.climbSpot);

    this.waterTime += dt;
    if (this.waterTime > SWIM_EXHAUSTED_AFTER) {
      if (!this.exhaustWarned) { this.exhaustWarned = true; world.addMessage('Je raakt uitgeput, klim eruit!', 3); }
      world.health = Math.max(0, world.health - EXHAUST_RATE * dt);
      if (world.health <= 0) { this.leaveWater(); requestRespawn(world); }
    } else this.exhaustWarned = false;
  }

  // Swimmers can't pass through houseboats (building footprints in the water),
  // hulls, or viaduct piers.
  resolveSwimContacts(world) {
    const { map } = world;
    let [x, y] = resolveWalkerProps(this.x, this.y, this.radius, 0, 0, SWIM_OPTS);
    const hb = pushOutOfWaterObstacles(map, x, y, this.radius);
    if (hb) [x, y] = hb;
    for (const v of world.vehicles) {
      if (!v.isBoat || v.sinking || Math.abs(v.x - x) > v.halfLen + 1 || Math.abs(v.y - y) > v.halfLen + 1) continue;
      const push = pushCircleOutOfVehicle(x, y, this.radius, v);
      if (push) { x = push.x; y = push.y; }
    }
    [x, y] = resolveBuildingCollisions(x, y, this.radius, map);
    if (inMapWater(map, x, y)) { this.x = x; this.y = y; }
  }

  swimInteract(world) {
    const boat = findEnterableVehicle(this.x, this.y, world.vehicles, 1.4);
    if (boat && boat.isBoat) {
      this.leaveWater();
      this.enterVehicle(boat, world);
      return;
    }
    // no boat in reach: E still climbs out, as it used to
    if (this.climbSpot) this.startClimb(this.climbSpot);
  }

  startClimb(spot) {
    this.water = 'climb';
    this.climb = { t: 0, fromX: this.x, fromY: this.y, fromZ: this.z, toX: spot.x, toY: spot.y };
    this.angle = Math.atan2(spot.y - this.y, spot.x - this.x);
    this.canClimbOut = false;
  }

  // On foot the player is solid against vehicles and people: pushed out of
  // their footprint, with a shove that scales with how fast they were moving.
  // Boats too (#434): the hull and the deck are solid like a car's body and roof.
  resolveBodyContacts(dt, world) {
    const { map } = world;
    for (const v of world.vehicles) {
      if (Math.abs(v.x - this.x) > v.halfLen + 1 || Math.abs(v.y - this.y) > v.halfLen + 1) continue;
      const feet = this.gz + this.z;
      if (basisVan(v, map) - feet > 2 || feet >= topVan(v, map) - 0.1) continue;
      const push = pushCircleOutOfVehicle(this.x, this.y, this.radius, v);
      if (!push) continue;
      [this.x, this.y] = resolveWalker(push.x, push.y, this.radius, map, 0, 0, null, this.gz + this.z);
      const closing = (Math.cos(v.angle) * v.speed + v.driftX) * push.nx + (Math.sin(v.angle) * v.speed + v.driftY) * push.ny;
      // Een boot die langsvaart duwt je hooguit opzij: wie op de kade staat
      // wordt niet omver gereden door een schip in het water (#434)
      if (closing > 1 && !v.isBoat) {
        const fresh = Math.hypot(this.shoveX, this.shoveY) < 1;
        const kick = Math.min(MAX_SHOVE, 1 + closing * 0.6);
        this.shoveX += push.nx * kick;
        this.shoveY += push.ny * kick;
        if (fresh) reportImpact(world, this.x, this.y, closing * 0.6, true);
        if (closing > KNOCKDOWN_CLOSING && ((!v.isBike && !v.isScooter) || v._mount === 'horse') && !this.ragdoll) this.knockedByVehicle(world, v, push, closing);
      }
    }
    const c = world.companion;
    const bodies = world.pedestrians || [];
    for (let i = -1; i < bodies.length; i++) {
      const p = i < 0 ? c : bodies[i];
      // a ragdoll is simulated by ragdoll.js; people in a car or the water are elsewhere
      if (!p || p.state === 'dead' || p.ragdoll || p.inVehicle || p.water) continue;
      const dx = this.x - p.x, dy = this.y - p.y;
      const min = this.radius + (p.radius || 0.35);
      const d2 = dx * dx + dy * dy;
      if (d2 >= min * min || d2 < 1e-8) continue;
      const d = Math.sqrt(d2), nx = dx / d, ny = dy / d, overlap = min - d;
      this.x += nx * overlap * 0.5; this.y += ny * overlap * 0.5;
      [p.x, p.y] = resolveWalker(p.x - nx * overlap * 0.5, p.y - ny * overlap * 0.5, p.radius || 0.35, map);
      this.shoveX += nx * 6 * dt; this.shoveY += ny * 6 * dt;
      if (i >= 0 && passantHaak.duw) passantHaak.duw(world, this, p, Math.hypot(this.vx, this.vy)); // #1679: hard tegen een passant op is duwen
    }
    const sh = Math.hypot(this.shoveX, this.shoveY);
    if (sh > MAX_SHOVE) { this.shoveX *= MAX_SHOVE / sh; this.shoveY *= MAX_SHOVE / sh; }
    if (sh > 0.05) {
      [this.x, this.y] = resolveWalker(this.x + this.shoveX * dt, this.y + this.shoveY * dt, this.radius, map);
      const decay = Math.exp(-SHOVE_DECAY * dt);
      this.shoveX *= decay;
      this.shoveY *= decay;
    } else {
      this.shoveX = 0;
      this.shoveY = 0;
    }
  }

  // Still inside when the fire reached the tank: thrown clear, badly hurt.
  blownOut(world, v) {
    let dmg = BLAST_HURT;
    if (world.armor > 0) { const a = Math.min(world.armor, dmg * 0.5); world.armor -= a; dmg -= a; }
    world.health = Math.max(0, world.health - dmg);
    const a = Math.atan2(this.y - v.y, this.x - v.x);
    knockDown(this, world, { kind: 'blast', dead: world.health <= 0, vx: Math.cos(a) * 7, vy: Math.sin(a) * 7, vz: 5, lieFor: 2.5 });
    if (world.health <= 0) requestRespawn(world);
  }

  // Bailing out above BAIL_SPEED: an action-movie dive onto the tarmac with a
  // tumble; the car keeps rolling without you.
  diveOut(world, v, vx, vy) {
    const speed = Math.hypot(vx, vy);
    const side = -Math.sin(v.angle), sideY = Math.cos(v.angle);
    const s = (this.x - v.x) * side + (this.y - v.y) * sideY > 0 ? 1 : -1;
    // a bike or step jumped off at speed goes down on its side
    if (v.isBike || v.isScooter) { v.riderOff = true; v.riderOffAt = world.time; v.riderOffSide = -s; v.speed *= 0.6; }
    let dmg = Math.round(Math.min(45, (speed - BAIL_SPEED) * 2.2 + 3));
    if (world.armor > 0) { const a = Math.min(world.armor, dmg * 0.5); world.armor -= a; dmg -= a; }
    world.health = Math.max(0, world.health - dmg);
    knockDown(this, world, {
      kind: 'hit', startPose: 'ride', dead: world.health <= 0,
      vx: vx * 0.75 + side * s * 2.5, vy: vy * 0.75 + sideY * s * 2.5, vz: 1.4 + speed * 0.06, lieFor: 1.2 + Math.min(1.5, speed * 0.05),
    });
    reportImpact(world, this.x, this.y, Math.min(14, speed * 0.6), true);
    if (world.health <= 0) requestRespawn(world);
  }

  knockedByVehicle(world, v, push, closing) {
    let dmg = Math.round((closing - 4) * 3);
    if (world.armor > 0) { const a = Math.min(world.armor, dmg); world.armor -= a; dmg -= a; }
    world.health = Math.max(0, world.health - dmg);
    const vvx = Math.cos(v.angle) * v.speed + (v.driftX || 0), vvy = Math.sin(v.angle) * v.speed + (v.driftY || 0);
    knockDown(this, world, {
      kind: 'hit', dead: world.health <= 0,
      vx: vvx * 0.8 + push.nx * closing * 0.3, vy: vvy * 0.8 + push.ny * closing * 0.3, vz: 1 + closing * 0.2,
    });
    this.shoveX = 0; this.shoveY = 0;
    if (world.health <= 0) requestRespawn(world);
  }

  // K near your companion (on foot, both out of any vehicle): a kiss once the story has reached the first real kiss (after M26; M16 is only a near-kiss), before that a
  // high five (romancepace.js: a friendly gesture, never an error). It shows a heart (kiss) or a star (high five)
  // above them and heals both of them: you (world.health) and your companion. It used to heal only the companion, whose health
  // hardly ever drops, so the reward of K landed on the wrong one (kwaliteitsronde 0.70, S11). Returns true if it fired, so
  // tryEnterExit is skipped for this keypress.
  tryKiss(world) {
    const c = world.companion;
    if (!c || c.state === 'dead' || this.inVehicle || c.inVehicle) return false;
    if (Math.hypot(c.x - this.x, c.y - this.y) > KISS_DIST) return false;
    if (world.time < kissReadyAt) return false;
    const gesture = kissOrHighFive(!!world.kissUnlocked);
    const heal = gestureHeal(gesture);
    kissReadyAt = world.time + KISS_COOLDOWN;
    c.health = Math.min(100, c.health + heal);
    if (Number.isFinite(world.health)) world.health = Math.min(100, world.health + heal);
    world.particles.push({
      x: (this.x + c.x) / 2,
      y: (this.y + c.y) / 2,
      until: world.time + 1.4,
      kind: gesture === 'kus' ? 'kiss' : 'highfive',
    });
    const name = c.character === 'tammo' ? 'Tammo' : 'Tessa';
    world.addMessage(gestureMessage(gesture, name, heal), 2.5);
    return true;
  }

  tryEnterExit(map, vehicles, world = null) {
    if (this.inVehicle) {
      if (this.inVehicle.sinking && this.inVehicle.sinking.phase === 'fall') return;
      const why = heliExitBlock(this.inVehicle) || planeExitBlock(this.inVehicle);
      // in a moving plane E is the rudder (planecontrol.js): no "Eerst landen" tip on every rudder tap (kwaliteitsronde 0.70)
      if (why) { if (world && !this.inVehicle.plane) world.addMessage(why, 2.5, { kind: 'tip' }); return; }
      this.exitVehicle(map, world);
      return;
    }
    const v = findEnterableVehicle(this.x, this.y, this.sameLevel(vehicles), ENTER_REACH, lookAngles(this, world));
    if (v && this.deurVrij(v, world)) this.enterVehicle(v, world);
  }

  // Instappen bij een deur (#459), maar zonder dode zones (29-11): wie binnen de instapzone van de romp
  // staat (findEnterableVehicle), stapt in via de dichtstbijzijnde deur, ook bij de neus of de bumper.
  // Een fiets, step, boot of quad heeft geen deur. Alleen een voertuig zonder bruikbare deur blijft dicht.
  deurVrij(v, world) {
    if (!heeftInstapdeur(v) || instapDeurRuim(v, this.x, this.y)) return true;
    if (world) world.addMessage('Dit voertuig heeft geen deur om in te stappen.', 2);
    return false;
  }

  // vehicles on the player's level (not on the viaduct overhead / in the cutting below)
  sameLevel(vehicles) {
    const z = this.gz + this.z;
    return vehicles.some((v) => Math.abs((v.z || 0) - z) > 2) ? vehicles.filter((v) => Math.abs((v.z || 0) - z) <= 2) : vehicles;
  }

  // One press of E: the nearest free vehicle (driving traffic included - its
  // driver gets yanked out) or a parked bike/scooter prop, whichever is closer.
  interact(world) {
    if (lobbyDoorFirst(world)) return; // de deur van het portiek gaat voor (home.js tryHomeInteract, #1431)
    const v = findEnterableVehicle(this.x, this.y, this.sameLevel(world.vehicles), ENTER_REACH, lookAngles(this, world)); // het voertuig waar je naar kijkt of heen loopt (#1478)
    if (meerijStap(world, this)) return; // #1565: naast het voertuig van een rijdende gast is E meerijden, ook met een vrije auto vlakbij (net als voor een gast)
    const pr = findRideableProp(this.x, this.y);
    if (pr && (!v || pr.dist < distToVehicleBody(v, this.x, this.y))) {
      if (pr.prop.locked) this.crack = { prop: pr.prop, t: 0 };
      else this.takeProp(world, pr.prop);
      return;
    }
    if (v && this.deurVrij(v, world)) { if (this.slotDicht(v, world)) return; this.enterVehicle(v, world); return; }
    // 29-11: een voertuig dat niet kan zegt waarom (Bezet, Kapot, Rijdt te hard) in plaats van te zwijgen
    if (!v && !this.passagierBijDeur(world)) {
      const bl = findBlockedVehicle(this.x, this.y, this.sameLevel(world.vehicles));
      if (bl) { world.addMessage(`Instappen kan nu niet: ${bl.reason.toLowerCase()}.`, 2, { kind: 'tip' }); return; }
    }
    // een bezette auto is niet instapbaar: bij een open passagiersdeur trek je de
    // passagier eruit (#459)
    this.trekPassagier(world);
  }

  // golf4-g1 (B9): een geparkeerde auto die niet van jou is zit op slot: E morrelt, een tweede E na 1,2 s opent hem, soms met alarm
  // (autoslot.js). True: de auto is nog dicht. Een gast doet hetzelfde met zijn eigen toestand (coopbestuur.js).
  slotDicht(v, world) {
    if (!world || !slotNodig(v, !!(v.isHeroCar || v.playerOwned || v.missionCar || isMissieVoertuig(world, v, !!v.road || !!v.countryDrive)))) return false;
    const r = slotStap(this.autoslot || (this.autoslot = {}), v, world.time || 0);
    if (r !== 'open') { world.addMessage(r === 'morrel' ? ALARM_TEKST.morrel : ALARM_TEKST.bezig, 2, { kind: 'tip', key: 'autoslot' }); return true; }
    if (rolAlarm(v, world.time || 0)) {
      world.addMessage(ALARM_TEKST.alarm, 3, { key: 'autoalarm' });
      world.addMessage(ALARM_TEKST.buurman, 4, { key: 'autoburen' });
      try { reportCrime(world, 'inbraakLawaai', { seen: false }); } catch (e) { devWarn('player', e); /* de misdaadmeter mag het instappen niet breken */ }
    }
    return false;
  }

  // Een passagier uit een open deur trekken (#459): staan bij de bijrijders- of
  // achterdeur terwijl die openstaat. Een medespeler (Samen spelen) kan alleen als
  // jullie allebei niet op passief staan (#447); een AI-passagier reageert daarna
  // zoals bij een autokraak (carjackvictim.js, pedestrians.js ejectPassenger).
  trekPassagier(world) {
    if (!world) return false;
    const k = this.passagierBijDeur(world);
    if (!k) return false;
    if (!openDeurVoorRol(k.v, k.rol)) {
      // eerst de deur open: de tweede E trekt hem er dan uit
      openDeurVoor(k.v, k.rol, 3);
      world.addMessage(`Je opent de ${deurNaam(k.v, k.deur)}. Nog een keer {E} om iemand eruit te trekken.`, 3);
      return true;
    }
    const mede = this.medespelerIn(world, k.v, k.rol);
    if (mede) return this.trekMedespeler(world, k, mede);
    if (!ejectPassenger(world, k.v, k.rol)) return false;
    openDeurVoor(k.v, k.rol, 3); // de deur blijft open voor de uitstapper
    world.addMessage('Je trekt de passagier uit het voertuig.', 2.5);
    return true;
  }

  // Het voertuig en de rol van een passagier bij de deur waar je staat. Alleen een
  // stilstaand voertuig op jouw niveau; de passagiersdeur ligt rechts voor (bijrijder)
  // of achter (achterpassagier).
  passagierBijDeur(world) {
    if (!world.vehicles || !world.map) return null;
    const niveau = this.gz + this.z;
    let best = null;
    for (const v of world.vehicles) {
      if (!v.model || v.wrecked || v.sinking || v.disabled) continue;
      if (Math.abs((v.z || 0) - niveau) > 2) continue;
      if (Math.abs(v.speed || 0) > TREK_SPEED) continue;
      const d = deurBijSpeler(v, this.x, this.y, TREK_BEREIK + 0.4);
      if (!d || (d.rol !== 'bijrijder' && d.rol !== 'achter')) continue;
      if (!this.passagierIn(world, v, d.rol)) continue;
      const afstand = Math.hypot(d.x - this.x, d.y - this.y);
      if (!best || afstand < best.afstand) best = { v, rol: d.rol, deur: d.deur, afstand };
    }
    return best;
  }

  passagierIn(world, v, rol) {
    if (this.medespelerIn(world, v, rol)) return true;
    return seatedOf(v).passengers.some((p) => (rol === 'achter' ? p.slot === 'rear' : p.slot === 'front'));
  }

  // Een medespeler in dit voertuig (Samen spelen): elke gast is een figuur (#502); stoel 1 is de
  // bijrijdersstoel, 2 en hoger zitten achterin (coopnet.js vrijeStoel); wie zelf bestuurt is geen passagier.
  medespelerIn(world, v, rol = 'bijrijder') {
    for (const f of Object.values(world.coopFigures || {})) {
      if (!f || f.inVeh !== v || f.coopBestuurt) continue;
      const stoel = f.stoel == null ? (f.slot === 1 ? 1 : 2) : (f.stoel | 0);
      if (rol === 'achter' ? stoel >= 2 : stoel === 1) return { slot: f.slot, lichaam: f };
    }
    return null;
  }

  // Een medespeler uit het voertuig trekken: hij staat naast de deur, zijn stoel is
  // vrij en hij hoort het zelf. Zijn lichaam is van de gastheer (host), dus dit werkt
  // zonder nieuw netwerkbericht; de volgende snapshot laat hem buiten zien.
  trekMedespeler(world, k, mede) {
    if (world.coopPvp && (isPassief(world.coopPvp, 0) || isPassief(world.coopPvp, mede.slot))) {
      world.addMessage('Een medespeler eruit trekken kan alleen als jullie allebei niet op passief staan.', 3);
      return true;
    }
    const p = trekPunt(k.v, this.x, this.y, { rol: k.rol });
    if (!p) return false;
    const [x, y] = resolveBuildingCollisions(p.x, p.y, 0.35, world.map);
    const l = mede.lichaam;
    l.inVeh = null; l.coopVoertuig = false; l.stoel = undefined; // elke gast is een figuur (#502)
    l.x = x; l.y = y; l.vx = 0; l.vy = 0;
    openDeurVoor(k.v, k.rol, 3);
    const naam = l.naam || 'een medespeler'; // de avatar van de gast, geen verhaalnaam (#502)
    world.addMessage(`Je trok ${naam} uit het voertuig.`, 2.5);
    if (world.coopMeld && mede.slot > 0) world.coopMeld(mede.slot, 'Je bent uit het voertuig getrokken.');
    return true;
  }

  takeProp(world, prop) {
    const v = rideFirstFree(world, prop, this.x, this.y);
    if (v) this.enterVehicle(v, world);
    else world.addMessage('Deze fiets staat vast, probeer een andere.', 2.5); // #1018: geen stille mislukking meer
  }

  enterVehicle(v, world) {
    if (!canEnterVehicle(v)) return;
    // #1018: een omgevallen fiets ligt op de grond: E zet hem eerst rechtop, daarna stap je op
    if (v.fallen) { zetRecht(v); if (world) world.addMessage('Fiets rechtgezet.', 2, { kind: 'tip' }); return; }
    // wie instapt is uit het water: een speler die nog viel of zwom (in de haven naar de boot gesprongen, of een missie die je in de boot zet)
    // hield zijn waterstand, en dan deed E in de boot niets (update: this.water gaat voor uitstappen; S13, kadedienst #1478)
    if (this.water) this.leaveWater();
    const driven = !!v.road || !!v.countryDrive; // an AI driver: city traffic or an Ommeland road user
    // iemand achter het stuur (occupants.js): ook een wachtende in een geparkeerde auto
    // wordt er bij een autokraak uitgetrokken (#459), met de reacties van pedestrians.js
    const bezet = !v.isBike && !v.isScooter && !v.isBoat && !!(seatedOf(v).driver);
    // een stilstaand voertuig met een AI-bestuurder is net zo goed een autokraak (#436)
    const hadDriver = !!v.driver && v.driver !== 'player';
    const own = v.isHeroCar || v.playerOwned || v.missionCar || isMissieVoertuig(world, v, driven);
    const stolen = !own && (driven || bezet || hadDriver || v.parked || (v.isPolice && !v.hijacked));
    v.carjacked = !own && (driven || bezet || hadDriver); // its AI driver gets pulled out (pedestrians.js)
    if (hadDriver && Math.abs(v.speed || 0) <= STILL_SPEED) v.speed = 0; // 29-11: een rollend voertuig stopt als je instapt
    v.driver = 'player';
    // #922: een gekaapte live bus is vanaf nu een gewone spelbus: hij houdt zijn
    // lijn en dienst, maar volgt de echte bus niet meer.
    detachLiveBus(v, true);
    v.road = null; // player takes manual control
    v.parked = false;
    v.rollingFree = false;
    if (v.isPolice) {
      v.hijacked = true;
      // a stolen patrol car gets its full pursuit engine back
      if (v.model.name === 'police') v.model = { ...v.model, maxSpeed: Math.max(v.model.maxSpeed, 55), accel: Math.max(v.model.accel, 11) };
    }
    this.inVehicle = v;
    noteSeated(v, world, this);
    pushVehicleAudio(world, v, 'door_open', 'engine_start');
    if (world && stolen && !v.isBike && !v.isScooter && !v.isBoat) playAutoGejatLine(world);
  }

  // Zet de speler naast de deur van zijn stoel (#459), ter hoogte van die deur in plaats
  // van het midden van de flank. Gebouwen en water laten hem daar niet: dan de gewone
  // uitstapplek (findExitSpot). geeft true als het punt ingenomen is.
  stapNaastDeur(v, map, uit) {
    if (!uit) return false;
    const nx = -Math.sin(v.angle), ny = Math.cos(v.angle);
    const off = v.halfWid + 0.7;
    const ex = v.x + nx * off * uit.kant + Math.cos(v.angle) * uit.langs;
    const ey = v.y + ny * off * uit.kant + Math.sin(v.angle) * uit.langs;
    if (buildingAt(map, ex, ey) || isInWater(map, ex, ey)) return false;
    [this.x, this.y] = resolveBuildingCollisions(ex, ey, this.radius, map);
    return true;
  }

  exitVehicle(map, world = null, thrown = false) {
    const v = this.inVehicle;
    // Geen voertuig: dan valt er niets uit te stappen (spelerscrash 31-10, 0.54.0: `null.sinking`). Een gast
    // bij de gastheer is een figuur (#502) en zijn lichaam kan naast de wagen staan terwijl een oude
    // bestuurdersregel hem nog wil uitstappen; niets doen is dan het enige juiste antwoord.
    if (!v) return;
    if (v.sinking && world) { this.ejectIntoWater(v, world); return; }
    const vx = Math.cos(v.angle) * v.speed + (v.driftX || 0), vy = Math.sin(v.angle) * v.speed + (v.driftY || 0);
    const bail = !!world && !thrown && !v.isBoat && !v.wrecked && Math.hypot(vx, vy) > BAIL_SPEED;
    v.driver = null;
    v.horn = false;
    v.handbrake = false;
    v.throttle = 0;
    this.inVehicle = null;
    pushVehicleAudio(world, v, v.wrecked || v.disabled || bail ? null : 'engine_stop', bail ? null : 'door_close');
    if (bail || v.disabled) v.rollingFree = true;
    else stopVehicle(v);
    // uitstappen aan de kant van je stoel (#459): bij de deur van die stoel in plaats van
    // altijd links; een bus en trein hebben hun deuren rechts
    const uit = uitstapPunt(v, 'bestuurder');
    const kant = uit ? uit.kant : -1;
    const eerste = kant > 0 ? EXIT_RIGHT_FIRST : EXIT_LEFT_FIRST;
    const tweede = kant > 0 ? EXIT_LEFT_FIRST : EXIT_RIGHT_FIRST;
    // Een gast is bij de gastheer een eigen figuur (#502) en geen Player: die heeft stapNaastDeur niet.
    // Bestaat de methode niet, dan de gewone uitstapplek in plaats van een crash halverwege het uitstappen
    // (spelerscrash 31-10, 0.54.0: `this.stapNaastDeur is not a function`).
    if (!this.stapNaastDeur || !this.stapNaastDeur(v, map, uit)) [this.x, this.y] = findExitSpot(v, this.radius, map, eerste);
    this.angle = v.angle;
    this.z = 0;
    this.vz = 0;
    this.gz = v.z || 0;
    if (map.elev && map.elev.has) {
      // never step out over the barrier of a viaduct or into the cutting
      let g = map.groundHeightAt(this.x, this.y, this.gz);
      if (Math.abs(g - this.gz) > 0.8) {
        [this.x, this.y] = findExitSpot(v, this.radius, map, [tweede[0]]);
        g = map.groundHeightAt(this.x, this.y, this.gz);
        if (Math.abs(g - this.gz) > 0.8) { this.x = v.x; this.y = v.y; g = this.gz; }
      }
      this.gz = g;
    }
    // a broken heli on a roof (heliExitBlock lets you out there): down the fire escape to the ground next to the building
    const omlaag = heliRoofExitSpot(v, map);
    if (omlaag) {
      this.x = omlaag.x; this.y = omlaag.y;
      this.gz = map.groundHeightAt ? map.groundHeightAt(omlaag.x, omlaag.y, 0) || 0 : 0;
      if (world) world.addMessage('Je klimt via de brandtrap naar beneden.', 3, { kind: 'tip' });
    }
    if (bail) this.diveOut(world, v, vx, vy);
  }

  driveVehicle(dt, input, map, world = null) {
    const v = this.inVehicle;
    // Geen voertuig: er valt niets te besturen (spelerscrash 31-10, 0.54.0: `null.isPlane`). De tick van
    // coopbestuur.js komt hier ook als een gast naast zijn wagen staat (#502); stil niets doen, dan ruimt
    // de tick zijn bestuurdersregel zelf op.
    if (!v) return;
    if (v.isPlane && world) {
      flyPlane(v, dt, world);
      this.x = v.x; this.y = v.y; this.angle = v.angle;
      return;
    }
    if (v.isHeli && world) {
      flyHeli(v, dt, world);
      this.x = v.x; this.y = v.y; this.angle = v.angle;
      return;
    }
    const [ax, ay] = input.axis();
    // race countdown (world.startLockUntil) or a snackwagen shift (v.shiftParked):
    // engine idles, handbrake on, no creeping over the line
    const held = !!v.shiftParked || startLocked(world, v) || instapVast(v); // ook: een instapper is nog niet klaar (#1533)
    // a key gives 1 or -1 as before; an analog trigger feathers the gas and the brake (pedalfeel.js)
    let throttle = v.disabled || held ? 0 : pedalThrottle(ay, v.speed, speedCap(v));
    const brake = held || input.isDown(' ');
    // werkcruise (#1633): een machine van het erf op het veld houdt het midden van de werkband; buiten het veld doet de knop wat hij altijd deed
    let cruiseKnop = false;
    if (v.farm && world && typeof world.boerWerkBand === 'function') {
      const wb = world.boerWerkBand(v);
      const c = cruiseTik(v, { druk: !!(input.wasPressed && input.wasPressed('-')), band: wb ? wb.band : null, opVeld: wb ? wb.opVeld : false, throttle, brake: brake || throttle < 0 ? 1 : 0 });
      throttle = c.throttle; cruiseKnop = c.gebruikt;
      if (c.tekst) world.addMessage(c.tekst, 2.5, { kind: 'tip', key: 'werkcruise' });
    }
    // snelheid vasthouden (0): een zachte gas houdt de snelheid, meer gas of de rem laat los (snelheidhouden.js); alleen een rijdend voertuig op de grond
    if ((v.hold || (input.wasPressed && input.wasPressed('-'))) && map && !v.isBoat && (v._limitT = (v._limitT || 0) - dt) <= 0) { v._limitT = 0.25; const rw = roadUnderForHold(map, v); v.limitMs = rw && rw.speed > 0 && !v.farm ? rw.speed : 0; } // de limiet van de weg: de begrenzer van het vasthouden (speedlimit.js)
    if (!cruiseKnop && input.wasPressed && input.wasPressed('-') && !v.isBoat && !v.disabled) { const t = toggleHold(v, v.limitMs || 0); if (t && world) world.addMessage(t, 2, { kind: 'tip', key: 'snelheidhouden' }); }
    if (v.hold) {
      limitHold(v, v.limitMs || 0);
      const h = holdThrottle(v, throttle, { brake });
      throttle = h.throttle;
      if (h.released && world) world.addMessage('Snelheid vasthouden los', 1.8, { key: 'snelheidhouden' });
    }
    if (held) { v.speed = 0; v.driftX = 0; v.driftY = 0; }
    v.handbrake = brake;
    v.throttle = throttle;
    v.horn = input.isDown('h') && !v.disabled;
    bedienTrekker(v, input, world);
    if (world && !v.farm && input.wasPressed('x')) { const m = koppelToets(world, v); if (m) world.addMessage(m, 2.5, { key: 'koppelen' }); } // kar of oplegger (#1887)
    // a tuned-up moped over the legal 45 km/h: heat from the police, once in a while
    if (world && v.isScooter && v.model.moped && Math.abs(v.speed) > MOPED_LEGAL_SPEED * 1.04) {
      v._copHeatT = (v._copHeatT ?? 4) - dt;
      if (v._copHeatT <= 0) {
        v._copHeatT = 5;
        if (!v._copHint) { v._copHint = true; world.addMessage('Opgevoerde brommer: de politie let op je', 4, { kind: 'tip', key: 'moped-tuned' }); }
        reportCrime(world, 'tunedMoped', { vehicle: v });
      }
    }
    v.gripK = world && !v.isBoat ? roadGrip(world, v.x, v.y, v.surface) * MODS.grip : 1;
    // G49: de wind langs de fiets (bikefeel.js): tegenwind iets trager, en af en toe een droge opmerking (de running gag)
    if (v.isBike && !v._mount) {
      const wt = world && world.weather;
      v.windAlong = wt ? windAlong(wt.windAngle, wt.windStrength, v.angle) : 0;
      // alleen voor wie hier zelf fietst: het lichaam van een gast (coopbestuur.js) rijdt ook hier, maar zijn opmerking hoort niet op dit scherm
      if (world && hoofdspeler(world) === this && typeof world.addMessage === 'function') {
        const gag = localWindGag();
        const zin = stepWindGag(gag, { along: v.windAlong, speed: v.speed, dt, time: world.time, pedal: throttle > 0, quiet: !!world.uiPaused || isMissionActive() });
        if (zin) world.addMessage(zin, 4, { kind: 'reis', kicker: v.windAlong < 0 ? 'Tegenwind' : 'Wind mee', key: 'fietswind' });
      }
    } else v.windAlong = 0;
    // bikes: Shift gives a short sprint, then a breather before the next one
    if (v.isBike) {
      v.sprintT = Math.max(0, (v.sprintT || 0) - dt);
      v.sprintRest = Math.max(0, (v.sprintRest || 0) - dt);
      if (input.isDown('shift') && throttle > 0 && !v.sprintRest && !v.disabled) {
        // a horse gallops for longer than a cyclist can sprint
        const burst = v._mount === 'horse' ? HORSE_GALLOP_S : BIKE_SPRINT_S;
        v.sprintT = burst;
        v.sprintRest = burst + BIKE_SPRINT_REST_S;
      } else if (world && v.sprintRest > 0 && !v.sprintT && throttle > 0 && input.wasPressed && input.wasPressed('shift')) {
        // Shift terwijl de sprint nog niet terug is: zeg waarom er niets gebeurt (#435)
        world.addMessage(v._mount === 'horse' ? 'Je paard hijgt nog: even uitrusten voor de volgende galop.' : 'Even uitpuffen: je sprint is nog niet terug.', 2, { kind: 'tip' });
      }
    }
    // Bruis (vehicle/nitro.js): alleen auto's; de balk is van het voertuig en wie erin rijdt, de gast drukt zijn eigen Shift
    if (!v.isBike && !v.isScooter && !v.isBoat && !v.isBus && !v._mount && !v.disabled) {
      if (!v.nitro) v.nitro = createNitro(nitroCapacity(v.tuning));
      nitroStep(v.nitro, { press: input.isDown('shift') && throttle > 0, speed: v.speed, slip: v.slipAngle || 0, dt });
    }
    const steerIn = world ? Math.max(-1, Math.min(1, ax + (v.coopBestuurder ? 0 : drunkSteer(world, v)))) : ax; // een gast die stuurt (coopbestuur.js) is niet dronken van wat de host dronk
    const st = getSettings();
    // #801: Stuurgevoeligheid onder Besturing; geldt voor de speler, niet voor bots of gasten
    const steerS = steerScale(steerIn, st.steerSensitivity);
    v.steerAnalog = isAnalogSteer(ax, input.padAxis ? input.padAxis[0] : 0); // #1288: the wheel follows a stick more directly than a key (pedalfeel.js)
    // golf4-g1 (B1): een gast aan het stuur rijdt niet op de schakelstand van de host: automaat, tot hij zelf schakelt (coopbestuur.js)
    v.shiftMode = v.coopBestuurder ? (v.coopHandmatig ? 'manual' : 'auto') : st.shiftMode;
    v.driftAssist = toggleChoice('driveAssist', st.driftAssist);
    v.bikeAssist = toggleChoice('driveAssist', st.bikeAssist);
    v.clutchIn = v.shiftMode === 'clutch' && input.isDown('j');
    // motorbikes: Shift pops a wheelie on the throttle or a stoppie on the brake
    // (a pedal bike: Ctrl lifts the front wheel, bewegingrules.js)
    v.trick = v.model && v.model.motorbike ? input.isDown('shift') : !!v.isBike && input.isDown('control');
    const motoSpeed = v.model && v.model.motorbike ? Math.abs(v.speed) : 0;
    if (v.gb && v.shiftMode !== 'auto' && !held) {
      const dir = input.wasPressed('.') ? 1 : input.wasPressed(',') ? -1 : 0;
      if (dir) {
        const res = shiftGear(v.gb, dir, Math.abs(v.speed) / speedCap(v));
        if (world && res !== 'none') (world.audioEvents || (world.audioEvents = [])).push({ kind: 'gear-' + res, x: v.x, y: v.y });
      }
    }
    if (v.isBoat) {
      // the horn in front of a movable bridge: it opens (movablebridges.js)
      if (v.horn && !v._hornWas) { hornAt(v.x, v.y, v); hornSluis(v); }
      v._hornWas = v.horn;
      drivePlayerBoat(v, map, dt, throttle, steerS, brake && v.speed !== 0);
    }
    else {
      const n = Math.min(4, Math.max(1, Math.ceil(Math.abs(v.speed) * dt / SUBSTEP)));
      for (let i = 0; i < n; i++) {
        v.applyControls(dt / n, throttle, steerS, brake && v.speed !== 0);
        resolveVehicleBuildingCollision(v, map, dt / n);
      }
    }
    if (motoSpeed && world && !v.wrecked) {
      // a hard hit or a low-side throws the rider off, tumbling like a bail-out (diveOut)
      const lost = motoSpeed - Math.abs(v.speed);
      if (v.crashed || (lost > 6.5 && motoSpeed > 11)) {
        v.crashed = false;
        v.speed = Math.sign(v.speed || 1) * Math.max(motoSpeed * 0.8, 12);
        v.pitch = 0;
        this.exitVehicle(map, world);
        return;
      }
    }
    if (v.gb) {
      if (v.gb.stalled && !v._stallSnd && world) (world.audioEvents || (world.audioEvents = [])).push({ kind: 'engine_stall', x: v.x, y: v.y });
      v._stallSnd = v.gb.stalled;
    }
    if (world && v.driver === 'player') {
      const sp = v._sputter || (v._sputter = makeSputter());
      if (sputterStep(sp, dt, v, Math.random())) (world.audioEvents || (world.audioEvents = [])).push({ kind: 'engine_sputter', x: v.x, y: v.y });
    }
    if (world) resolveBoomCollisions(v, world);
    this.x = v.x;
    this.y = v.y;
    this.angle = v.angle;
  }
}

// Waar je op een voertuig staat (#434): het dak van een auto (op de weg) of het
// dek van een boot (op het water). base: de hoogte onder je voeten, top: het dak
// of dek zelf. null: geen staanplek (fiets, scooter, heli, paard, lege boot).
function standPlek(v, map) {
  if (!v || !v.model || v.wrecked || v.sinking) return null;
  const dek = v.isBoat ? boatDeck(v.model.kind) : null;
  if (dek != null) {
    const base = WATER_Y + (map ? surfaceLiftAt(map, v.x, v.y) : 0);
    return { base, top: base + dek };
  }
  if (!standable(v)) return null;
  const base = v.z || 0;
  return { base, top: base + vehicleHeight(v) };
}

// De bovenkant van een voertuig: het dek van een boot, het dak van een auto.
// A hull without a deck to stand on (a barge, a skiff) is measured from the water, not from street level: a bridge deck or
// quay (feet at street level) lies above it, so a ship under a bridge is no wall for someone walking over it (29-11).
export function topVan(v, map) {
  const p = standPlek(v, map);
  if (p) return p.top;
  return v && v.isBoat ? basisVan(v, map) + vehicleHeight(v) : (v.z || 0) + vehicleHeight(v);
}

// Waar het voertuig zelf staat: het water onder een boot, de weg onder een auto.
export function basisVan(v, map) {
  if (v && v.isBoat) return WATER_Y + (map ? surfaceLiftAt(map, v.x, v.y) : 0);
  return v ? v.z || 0 : 0;
}

// Het dek van een boot onder (x, y) waar je voeten op rusten (#434): het dek is
// solide als een autodak, dus je staat erop, je komt erop neer of je valt er
// vanaf de kade op in plaats van in het water. feet: je voeten nu, from: die van
// de vorige stap. Geeft { v, lx, ly, base, top } of null.
function dekOnder(world, x, y, feet, from = feet) {
  for (const v of world.vehicles || []) {
    if (!v || !v.isBoat || !v.model) continue;
    if (Math.abs(v.x - x) > v.halfLen + 0.6 || Math.abs(v.y - y) > v.halfLen + 0.6) continue;
    const p = standPlek(v, world.map);
    if (!p) continue;
    const [lx, ly] = worldToLocalV(v, x, y);
    if (!onRoof(v, lx, ly)) continue;
    const staat = feet >= p.top - 0.05 && feet <= p.top + 0.75; // erop staan (of een sprong erboven)
    const valt = from >= p.top - 0.05 && feet <= p.top + 0.02;   // er in deze stap op neerkomen
    if (staat || valt) return { v, lx, ly, base: p.base, top: p.top };
  }
  return null;
}

// WASD relative to the camera heading: W away from the camera, A/D strafe.
// (-sin, cos) is the right-hand side of a heading (three.z = world.y).
function cameraRelativeMove(input, camYaw) {
  const [ax, ay] = input.axis();
  if (!ax && !ay) return null;
  const c = Math.cos(camYaw), s = Math.sin(camYaw);
  const mx = c * -ay - s * ax, my = s * -ay + c * ax;
  return { angle: Math.atan2(my, mx) };
}

function turnToward(from, to, maxStep) {
  const d = normalizeAngle(to - from);
  return normalizeAngle(from + Math.max(-maxStep, Math.min(maxStep, d)));
}

// Door/engine cues for audio.js; bikes and steps have neither.
function pushVehicleAudio(world, v, first, second) {
  if (!world || v.isBike || v.isScooter) return;
  const q = world.audioEvents || (world.audioEvents = []);
  const door = !v.isBoat;
  // a sailing boat has no engine to start
  if (v.isBoat && v.model && (v.model.sail || v.model.zeil)) { first = first && first.startsWith('engine') ? null : first; second = second && second.startsWith('engine') ? null : second; }
  const auto = heeftAutoPortier(v); // de opname van het portier (sfx/samples.js, #460): auto, bestelwagen, taxi
  if (first && (door || !first.startsWith('door'))) q.push({ kind: first, x: v.x, y: v.y, auto });
  if (second && (door || !second.startsWith('door'))) q.push({ kind: second, x: v.x, y: v.y, auto });
  // SFX ronde 6: instappen in een auto, bestelwagen of taxi: de gordel klikt (alleen bij starten van de motor, niet bij uitstappen)
  if (auto && second === 'engine_start' && q.length < 64) q.push({ kind: 'fx', name: 'seatbelt_click', x: v.x, y: v.y });
}

export function stopVehicle(v) {
  v.speed = 0;
  v.driftX = 0;
  v.driftY = 0;
}

// Mesh-origin height that keeps the head just above the surface at a given
// forward lean, with a gentle bob.
export { swimDepth }; // staat in swimcam.js (puur, zonder THREE) zodat de zwemcamera-test hem kan laden

const CLIMB_DIRS = 16;
// Nearest dry, walkable spot along the waterline within reach, preferring
// the direction the swimmer faces. `bank` marks park/grass banks, which
// are low enough to just walk out of.
//
// (#958) De klimplek ligt op de oever zelf: we lopen vanuit de zwemmer tot het eerste
// droge punt (de waterkant) en zetten de plek daar 0,4 m achter. Vroeger zocht de regel
// een droog punt binnen 1,3 m en schoof dat nog eens 0,5 m naar binnen, waardoor de
// speler bij een kade meters landinwaarts omhoogklom en door de kademuur heen ging.
// Nu klimt hij bij de rand omhoog, en de kade blijft een echte rand.
const CLIMB_LAND = 0.4;   // m voorbij de waterkant
//
// (#958, vervolg) Een plek op droog land is nog geen plek waar je kunt staan: achter de
// waterkant kan een kademuur, een hek, een afzetting, een gebouw of een scheepje liggen,
// en de klim schuift je recht naar de plek. Daarom keurt de regel de plek eerst: het pad
// van de waterkant naar de plek en de plek zelf moeten vrij zijn voor een lopende speler
// (resolveWalker laat ze onaangeroerd), anders probeert hij de volgende richting.
const CLIMB_BODY = 0.3;   // m: straal van het lichaam bij de controle
const CLIMB_TOL = 0.04;   // m: zoveel mag de botsingsregel een punt verschuiven
export function climbPathClear(map, ex, ey, sx, sy) {
  if (insideWaterObstacle(map, sx, sy) || insideWaterObstacle(map, ex, ey)) return false;
  const len = Math.hypot(sx - ex, sy - ey), n = Math.max(1, Math.ceil(len / 0.1));
  for (let i = 0; i <= n; i++) {
    const px = ex + (sx - ex) * (i / n), py = ey + (sy - ey) * (i / n);
    const [rx, ry] = resolveWalker(px, py, CLIMB_BODY, map, 0, 0, null, 0, 0);
    if (Math.hypot(rx - px, ry - py) > CLIMB_TOL) return false;
  }
  return true;
}

export function findClimbSpot(map, x, y, angle, reach = CLIMB_REACH) {
  const step = 0.15;
  const cands = [];
  for (let i = 0; i < CLIMB_DIRS; i++) {
    const a = (i / CLIMB_DIRS) * Math.PI * 2;
    const cx = Math.cos(a), cy = Math.sin(a);
    // de waterkant: het eerste droge punt op deze koers (binnen klimbereik)
    let edge = -1;
    for (let d = 0.2; d <= reach + 1e-6; d += step) {
      if (!inMapWater(map, x + cx * d, y + cy * d)) { edge = d; break; }
    }
    if (edge < 0) continue;
    const ex = x + cx * edge, ey = y + cy * edge;
    const sx = x + cx * (edge + CLIMB_LAND), sy = y + cy * (edge + CLIMB_LAND);
    if (inMapWater(map, sx, sy) || isInsideBuilding(map, sx, sy)) continue;
    // de plek zelf moet ook vrij staan (een huis op de kade telt niet als oever)
    if (isInsideBuilding(map, ex, ey)) continue;
    cands.push({ x: sx, y: sy, ex, ey, score: Math.cos(normalizeAngle(a - angle)) - edge * 0.08 });
  }
  // beste score eerst; de eerste plek met een vrij pad wint (de controle is duur, dus lui)
  cands.sort((p, q) => q.score - p.score);
  let best = null;
  for (const c of cands) {
    if (climbPathClear(map, c.ex, c.ey, c.x, c.y)) { best = { x: c.x, y: c.y }; break; }
  }
  if (!best) return null;
  best.bank = map.greenNear(best.x, best.y, 0.5).some((g) => pointInPolygon(best.x, best.y, g.pts));
  return best;
}

function isInsideBuilding(map, x, y) {
  return !!buildingAt(map, x, y);
}

// findExitSpot and the exit sides live in collision.js (pedestrians.js uses them without importing the player, #108)
export { findExitSpot, EXIT_LEFT_FIRST, EXIT_RIGHT_FIRST };
