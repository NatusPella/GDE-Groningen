// De boot of brommer van een gast in een duel van Jelle (golf2 p22b), voor de ANDERE spelers.
// De gast vaart of rijdt in zijn eigen spel (eigen physics, coopduel.js); de gastheer houdt per gast een volger bij in
// zijn eigen voertuigenlijst. Die volger gaat mee in de gewone snapshot (zo zien alle spelers het voertuig, ook de host),
// en telt voor de brug mee zoals elke boot (movablebridges.js kijkt in world.vehicles). Dezelfde regels voor iedereen.
// Zonder three.js: coopnet.js importeert dit bestand, en elke Node-test die coopnet laadt mag geen https-import binnenhalen. Het echte
// voertuig bouwt postgame.js (zetVolgerMaker); zonder maker maken we een kaal object.
let volgerMaker = null;
export const zetVolgerMaker = (f) => { volgerMaker = typeof f === 'function' ? f : null; };

export const DUEL_SOORTEN = ['skutsje', 'moped', 'snackwagen'];
export const POSE_EVERY_S = 0.1;
export const POSE_TTL_S = 2.5;
const RAND = 30000; // een plek buiten de kaart is een verzonnen bericht

const fin = (n) => typeof n === 'number' && Number.isFinite(n);

// Het bericht van de gast: de eigen pose, of s = 0 als het voertuig weg is.
export const duelPoseEvent = (soort, x, y, angle, speed) => (DUEL_SOORTEN.includes(soort)
  ? { k: 'duelpose', s: soort, x: Math.round(x * 10) / 10, y: Math.round(y * 10) / 10, a: Math.round(angle * 100) / 100, v: Math.round(speed * 10) / 10 }
  : { k: 'duelpose', s: 0 });
export function leesDuelPose(b) {
  if (!b || b.k !== 'duelpose') return null;
  if (!b.s) return { weg: true };
  if (!DUEL_SOORTEN.includes(b.s) || !fin(b.x) || !fin(b.y) || !fin(b.a) || Math.abs(b.x) > RAND || Math.abs(b.y) > RAND) return null;
  return { weg: false, soort: b.s, x: b.x, y: b.y, a: b.a, v: fin(b.v) ? Math.max(-60, Math.min(60, b.v)) : 0 };
}

function maakVolger(soort, x, y, a) {
  const v = volgerMaker ? volgerMaker(soort, x, y, a) : { x, y, angle: a, speed: 0, isBoat: soort === 'skutsje', isScooter: soort === 'moped', isFoodtruck: soort === 'snackwagen' };
  v.scripted = true; v.missionCar = true; v.ghost = true; v.driver = 'moored'; // geen verkeer, geen overname, geen botsing met de host
  return v;
}

const staat = (world) => world.coopDuelVolgers || (world.coopDuelVolgers = {});

// Gastheer: een pose van een gast. Geeft de volger terug (of null als hij weg is of niet klopt).
export function duelPoseHost(world, slot, body, nu = 0) {
  if (!(slot >= 1) || !world) return null;
  const q = leesDuelPose(body); if (!q) return null;
  const st = staat(world);
  if (q.weg) { duelVolgerWeg(world, slot); return null; }
  let e = st[slot];
  if (e && e.soort !== q.soort) { duelVolgerWeg(world, slot); e = null; }
  if (!e) {
    const v = maakVolger(q.soort, q.x, q.y, q.a);
    v.coopDuelVolger = slot;
    world.vehicles.push(v);
    e = st[slot] = { v, soort: q.soort, t: nu };
  }
  e.t = nu;
  const v = e.v; v.x = q.x; v.y = q.y; v.angle = q.a; v.speed = q.v; v.wrecked = false;
  return v;
}

export function duelVolgerWeg(world, slot) {
  const st = world && world.coopDuelVolgers, e = st && st[slot];
  if (!e) return false;
  const i = world.vehicles ? world.vehicles.indexOf(e.v) : -1;
  if (i >= 0) world.vehicles.splice(i, 1);
  delete st[slot];
  return true;
}

// Gastheer, voor elke snapshot: een volger zonder pose van de laatste POSE_TTL_S seconden gaat weg (gast weggevallen, verbinding stil).
export function duelVolgersOpruim(world, nu) {
  const st = world && world.coopDuelVolgers; if (!st) return 0;
  let n = 0;
  for (const s of Object.keys(st)) if (nu - st[s].t > POSE_TTL_S) { duelVolgerWeg(world, Number(s)); n++; }
  return n;
}

// Gast: de host stuurt zijn eigen volger ook mee terug in de snapshot; dat is dit voertuig zelf. Het huis-exemplaar niet nog eens tekenen:
// de dichtstbijzijnde host-entiteit van dezelfde soort binnen DUBBEL_M van zijn eigen voertuig.
export const DUBBEL_M = 9;
export function zonderEigenVolger(voertuigen, eigen) {
  if (!eigen || !fin(eigen.x) || !fin(eigen.y) || !Array.isArray(voertuigen)) return voertuigen;
  const soort = eigen.isBoat ? 'boot' : eigen.isScooter ? 'scooter' : eigen.isBike ? 'fiets' : eigen.isFoodtruck ? 'bakkie' : null; // de snackwagen (5,4 m) is voor het net een bakkie
  if (!soort) return voertuigen;
  let beste = -1, d = DUBBEL_M;
  voertuigen.forEach((q, i) => { if (q.soort !== soort) return; const dd = Math.hypot(q.x - eigen.x, q.y - eigen.y); if (dd < d) { d = dd; beste = i; } });
  return beste < 0 ? voertuigen : voertuigen.filter((_, i) => i !== beste);
}

// Gast: staat er een skûtsje van de host bij de kade (zijn eigen aanlegplek), dan hoeft de gast de zijne niet nog eens aan te leggen (zelfde eigenaar, één boot).
export function hostSkutsjeBij(voertuigen, x, y, straal = 25) {
  return (voertuigen || []).some((q) => q && q.soort === 'boot' && fin(q.x) && fin(q.y) && Math.hypot(q.x - x, q.y - y) < straal);
}
