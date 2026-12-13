// De politie te voet en de speler te voet (golf5-h5, audit npc-verkeer 1, 2 en 17). Pure regels zonder three.js, wereld of netwerk:
//  - waar een agent heen loopt als hij je niet ziet (de laatst geziene plek, met een route), in plaats van een burgerroutine;
//  - wanneer de rechte lijn naar je toe dicht is en hij de routeplanner nodig heeft;
//  - de greep zonder geweld: een agent die je te pakken krijgt terwijl je sprint laat je struikelen (een seconde traag), niets meer;
//  - de sprintadem: tijdens gezocht houd je het rennen niet eindeloos vol, daarna loop je even flink maar niet meer op topsnelheid;
//  - de zichtlijn van de politieboot.
// Het lichaam waarop dit werkt is een gewoon object met x, y, vx, vy; dat geldt voor de speler en voor het lichaam van een gast.
// Getest in scripts/politie_gevaar_test.mjs.

export const COPFOOT = Object.freeze({
  grabReach: 1.2,       // m: zo dichtbij moet een agent zijn om je te pakken
  grabMinSpeed: 3.6,    // m/s: wie sneller rent dan het arrestatietempo (3,4, police.js) wordt gegrepen; wie rustig loopt wordt gewoon aangehouden
  stumbleS: 1.2,        // s trager na een greep: 40% van 3,0 is onder het arrestatietempo, dus daarna houdt de agent hem aan
  stumbleMul: 0.4,      // tempofactor tijdens die seconde
  grabCooldown: 6,      // s tussen twee grepen op dezelfde speler
  breathMax: 4.5,       // s sprinten aan een stuk tijdens gezocht
  breathRegen: 0.7,     // adem per seconde terug als je niet sprint
  breathTiredRegen: 0.5,// adem per seconde terug als je moe bent (ook als je Shift vasthoudt)
  breathRecover: 2,     // adem die terug moet zijn voor je weer kunt sprinten na uitputting
  tiredPace: 4.2,       // m/s: het tempo van een uitgeputte sprinter (gewoon lopen is 3,0)
  followLimit: 25,      // m: een route naar een doel dat meer dan zoveel is opgeschoven wordt opnieuw gepland
  patrolSpread: 10,     // m: de agenten verdelen zich rond de laatst geziene plek
  jogSpeed: 3.5,        // m/s: een agent op weg naar de laatst geziene plek (pedestrians.js COP_JOG_SPEED)
  boatSee: 30,          // m: het zicht van een politieboot
});

// De plek waar een agent die je niet ziet heen loopt: de laatst geziene plek, een eindje uit elkaar gezet per agent (rnd: 0 tot 1 per as).
// Zonder laatst geziene plek (geen jacht) geeft dit null en loopt een agent gewoon zijn ronde.
export function copWalkTarget(pol, rnd = Math.random) {
  const t = pol && pol.lastSeen;
  if (!t || !Number.isFinite(t.x) || !Number.isFinite(t.y)) return null;
  return { x: t.x + (rnd() - 0.5) * 2 * COPFOOT.patrolSpread, y: t.y + (rnd() - 0.5) * 2 * COPFOOT.patrolSpread, kind: 'street', cop: true };
}

// Is de route naar een doel dat opgeschoven is nog goed? dest: waar de route heen gaat, target: waar het doel nu is.
export function routeStale(dest, target, limit = COPFOOT.followLimit) {
  if (!dest || !target) return true;
  return Math.hypot(dest.x - target.x, dest.y - target.y) > limit;
}

// Is de rechte lijn naar het doel dicht? blockedAt(x, y) zegt of een punt onbegaanbaar is (gebouw, water). Stap van 2,5 m.
export function straightBlocked(blockedAt, ax, ay, bx, by, step = 2.5) {
  const d = Math.hypot(bx - ax, by - ay);
  const n = Math.ceil(d / step);
  for (let k = 1; k < n; k++) {
    const f = k / n;
    if (blockedAt(ax + (bx - ax) * f, ay + (by - ay) * f)) return true;
  }
  return false;
}

// De greep: een agent binnen bereik van een sprintende speler te voet. Geen schade, geen vangst: alleen een struikeling.
export function grabApplies({ d, targetSpeed, onFoot = true, now, readyAt = 0, reach = COPFOOT.grabReach }) {
  return !!onFoot && d <= reach && targetSpeed >= COPFOOT.grabMinSpeed && now >= readyAt;
}
// Past de greep toe op een lichaam (speler of gast): een seconde trager, en een afkoeltijd tegen een greep in de rij.
export function applyGrab(body, now) {
  body.stumbleUntil = now + COPFOOT.stumbleS;
  body.grabReadyAt = now + COPFOOT.grabCooldown;
  return body;
}
export const stumbleMul = (body, now) => (body && now < (body.stumbleUntil || 0) ? COPFOOT.stumbleMul : 1);

// De sprintadem. Alleen tijdens gezocht (hunted) kost sprinten adem; daarbuiten is hij altijd vol.
export function makeBreath() { return { left: COPFOOT.breathMax, tired: false }; }
export function stepBreath(b, sprinting, hunted, dt) {
  if (!hunted) { b.left = COPFOOT.breathMax; b.tired = false; return b; }
  if (b.tired) {
    b.left = Math.min(COPFOOT.breathMax, b.left + COPFOOT.breathTiredRegen * dt);
    if (b.left >= COPFOOT.breathRecover) b.tired = false;
  } else if (sprinting) {
    b.left = Math.max(0, b.left - dt);
    if (b.left <= 0) b.tired = true;
  } else b.left = Math.min(COPFOOT.breathMax, b.left + COPFOOT.breathRegen * dt);
  return b;
}
// Het tempo bij ingedrukt Shift: topsnelheid, of het tempo van een uitgeputte sprinter.
export const sprintPace = (b, hunted, run) => (hunted && b && b.tired ? Math.min(run, COPFOOT.tiredPace) : run);

// De politieboot ziet je alleen binnen bereik en zonder gebouw ertussen (de agenten en auto's deden dat al).
export const boatSees = (d, lineClear, range = COPFOOT.boatSee) => d < range && !!lineClear;
