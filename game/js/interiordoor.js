// De deur van een betreedbaar pand op scharnieren (epic Gebouwen en interieurs, #1554): geen lineaire teleport van dicht naar open maar een
// hoekversnelling met demping (veer), een zwaaiboog die stopt voor wie in de weg staat, en een geluid per deurtype.
// Puur, zonder three.js, zonder wereld: interiors.js geeft de hoek door aan de pivot. scripts/interior_door_test.mjs.
//
// Een deur is een staaf van lengte W om het scharnier; haar hoek `a` is een grootte (0 dicht .. OPEN_ANGLE open), het teken en de draairichting
// volgen uit de pivot (rotation.y = -side * a). Samen spelen: lokaal per speler; wie elders loopt ziet de deur op zijn eigen scherm, de
// wereld verandert er niet door (geen netwerkstate).

export const OPEN_ANGLE = 1.75;      // rad (100 graden)
export const LEAF_CLEAR = 0.05;      // m: ruimte tussen het blad en wie in de zwaaiboog staat
export const PUSH_THROUGH_S = 1.2;   // s: wie zo lang in de weg blijft staan, wordt door de deur heen geduwd (nooit een softlock)
const ANGLE_STEP = 0.05;             // rad: de stapgrootte van de zwaaiboogtest

// Het deurtype: bepaalt de zwaarte (veerstijfheid en demping), het geluid en de grootte van de stoot. Een winkeldeur is licht (glas in alu),
// een voordeur van een woning zwaar hout, een bedrijfsdeur ertussen.
export function doorType(plan) {
  if (!plan) return 'hout';
  if (plan.shop) return 'glas';
  if (plan.kind === 'woning') return 'hout';
  return 'bedrijf';
}
const PARAMS = {
  glas: { k: 95, damp: 0.78, bounce: 0.1 },    // veerstijfheid (1/s2) en dempingsfactor (1 = kritisch); een lichte deur zwaait sneller uit
  hout: { k: 48, damp: 0.86, bounce: 0.22 },   // zwaar: trager, bijna kritisch gedempt, een zachte klap bij het dicht gaan
  bedrijf: { k: 66, damp: 0.82, bounce: 0.16 },
};
export const doorParams = (type) => PARAMS[type] || PARAMS.hout;

// Geluiden die er al zijn (sfx/fxbank.js): de houten deur open en dicht, de winkelbel. Een deurtype zonder eigen bestand gebruikt het
// houten geluid; een glazen deur heeft alleen de bel bij het openen (de bel hangt aan de deur) en klapt hout-dicht zacht dicht.
export const DOOR_SOUNDS = {
  glas: { open: 'shop_bell', close: 'door_wood_close' },
  hout: { open: 'door_wood_open', close: 'door_wood_close' },
  bedrijf: { open: 'door_wood_open', close: 'door_wood_close' },
};
export const doorSounds = (type) => DOOR_SOUNDS[type] || DOOR_SOUNDS.hout;

export const makeDoorState = () => ({ a: 0, v: 0, blockedT: 0, blocked: false, hit: 0 });

// De veer-demper: a'' = k (doel - a) - c a', met c = 2 damp sqrt(k). Vaste substappen (1/120 s) zodat een langzaam frame niets overschiet.
// limit: de grootste hoek die de zwaaiboog nu toelaat (door freeAngle). Een aanslag (dicht of open of limit) neemt de snelheid mee en geeft
// een kleine terugslag (bounce) in plaats van een harde stop. Teruggave: de toestand (muteert) en `hit`: de heftigheid van de laatste aanslag.
export function stepDoor(st, target, dt, params, limit = OPEN_ANGLE) {
  const k = params.k, c = 2 * params.damp * Math.sqrt(k);
  const n = Math.max(1, Math.ceil(dt * 120));
  const h = dt / n;
  st.hit = 0;
  const max = Math.min(OPEN_ANGLE, limit);
  for (let i = 0; i < n; i++) {
    const acc = k * (target - st.a) - c * st.v;
    st.v += acc * h;
    st.a += st.v * h;
    if (st.a < 0) { st.hit = Math.max(st.hit, -st.v); st.a = 0; st.v = -st.v * params.bounce; if (Math.abs(st.v) < 0.05) st.v = 0; }
    else if (st.a > max) { st.hit = Math.max(st.hit, st.v); st.a = max; st.v = -Math.abs(st.v) * params.bounce * 0.5; }
  }
  // de deur komt tot rust: geen eeuwig trillen vlak bij het doel
  if (Math.abs(target - st.a) < 0.004 && Math.abs(st.v) < 0.02) { st.a = Math.min(target, max); st.v = 0; }
  return st;
}

// De richting van het blad bij een rotatie r om de y-as, zoals three.js hem draait: (x, z) -> (x cos r + z sin r, -x sin r + z cos r).
// rest: de richting van het gesloten blad in wereldvlak (frame.tx, frame.ty).
export function leafDir(rest, r) {
  const c = Math.cos(r), s = Math.sin(r);
  return [rest[0] * c + rest[1] * s, -rest[0] * s + rest[1] * c];
}

function segCircle(hx, hy, dx, dy, W, cx, cy) {
  const t = Math.max(0, Math.min(W, (cx - hx) * dx + (cy - hy) * dy));
  return Math.hypot(hx + dx * t - cx, hy + dy * t - cy);
}

// De verste hoek (grootte) waar het blad van from naar to (omhoog of omlaag) kan zwaaien zonder een obstakel te raken.
//   hinge [x, y], rest [tx, ty] (het gesloten blad), side (+1/-1: rotation.y = -side * a), W: de bladbreedte,
//   obstacles: [{ x, y, r }] (mensen, de metgezel, medespelers; een prop is een obstakel met zijn straal).
// Staat een obstakel al in het blad bij from, dan komt het blad niet verder (het duwt hem niet weg en gaat niet erdoorheen).
export function freeAngle(hinge, rest, side, W, obstacles, from, to, clear = LEAF_CLEAR) {
  if (!obstacles || !obstacles.length || to === from) return to;
  const hit = (a) => {
    const d = leafDir(rest, -side * a);
    for (const o of obstacles) if (segCircle(hinge[0], hinge[1], d[0], d[1], W, o.x, o.y) < o.r + clear) return true;
    return false;
  };
  if (hit(from)) return from;
  const dir = to > from ? 1 : -1;
  let last = from;
  for (let a = from + dir * ANGLE_STEP; dir > 0 ? a < to + ANGLE_STEP * 0.5 : a > to - ANGLE_STEP * 0.5; a += dir * ANGLE_STEP) {
    const aa = dir > 0 ? Math.min(a, to) : Math.max(a, to);
    if (hit(aa)) return last;
    last = aa;
  }
  return to;
}

// Eén tik van de deur in het spel: doel (open/dicht), obstakels, dt. Houdt de tijd bij dat de deur geblokkeerd is; na PUSH_THROUGH_S wordt het
// obstakel genegeerd (de deur gaat verder: een NPC die in de deuropening blijft staan is geen softlock voor de speler).
// Teruggave: { open: 0..1, blocked, hit } voor de rest van het spel (loopcollision, deur-cue, geluid).
export function tickDoor(st, wantOpen, dt, o) {
  const { params, hinge, rest, side, W, obstacles } = o;
  const target = wantOpen ? OPEN_ANGLE : 0;
  const reach = target === st.a ? target : freeAngle(hinge, rest, side, W, obstacles, st.a, target);
  const blockedNow = Math.abs(reach - target) > 1e-6;
  st.blockedT = blockedNow ? st.blockedT + dt : 0;
  st.blocked = blockedNow && st.blockedT < PUSH_THROUGH_S;
  const goal = st.blocked ? reach : target;
  stepDoor(st, goal, dt, params, st.blocked && target > st.a ? reach : OPEN_ANGLE);
  if (st.blocked && target < st.a && st.a < reach) { st.a = reach; st.v = Math.max(0, st.v); } // dicht gaan: niet door het obstakel heen
  return { open: st.a / OPEN_ANGLE, blocked: st.blocked, hit: st.hit };
}
