// Samen met de trein (#492): een gast stapt bij de gastheer in en rijdt als conducteur of passagier mee. De rollen en de
// regels staan in treincoop.js (puur); dit bestand koppelt het lichaam van de gast aan een wagen van de trein die de
// gastheer bestuurt.
// Puur: geen THREE, geen DOM, geen netwerk, zodat scripts/cooptrein_test.mjs het kan doorlopen.
// De gastheer is de machinist: hij rijdt de trein al met traindrive.js (world.trainDriving). De eerste gast wordt conducteur
// (O de deuren, K de waakzaamheid), de volgende gasten passagier (#492). Een gast stapt alleen in of uit bij stilstand en
// zijn lichaam is van de gastheer (coopbestuur.js lichaamVan; elke gast is een eigen figuur, #502). De gastheer zet dat lichaam
// elke frame op de wagen (treinTick), zodat het met de trein meebeweegt in plaats van eruit geduwd te worden. Alleen bij het
// stoppen van de gastheer, het wegvallen van de gast of het einde van de sessie gaat de crew weg en staat de gast naast de
// wagen. Late instap blijft geweigerd door board() zelf (een dienst die al loopt).
// De conducteur loopt met T door de wagen (treinlayout.js: walkMove, carPoint, passengers) en controleert met E bij een
// zittende reiziger een kaartje; na vijf reizigers volgt loon en XP in zijn eigen loopbaan (treincontrole.js, #492).
// Zijn looppositie gaat met het bestaande trein-bericht (a:'walk') naar de gastheer, die het lichaam in de wagen zet.
import { newCrew, board, leave, roleOf, members, TREIN_HALF_WID } from './treincoop.js';
import { lichaamVan } from './coopbestuur.js';
import { carPoint, trainLayout, walkMove, canStand, passengers, WALK_SPEED } from './treinlayout.js';
import { beginControle, controleer, reset } from './treincontrole.js';
import { loopbaanVerdien } from './loopbaanlive.js';
import { isInWater } from './util.js';
import { hoofdspeler } from './spelersregister.js';
import { onthoudDruk } from './coopgast.js'; // een tweede E vlak na de in- of uitstap is dezelfde druk (F3w, coopnet.js gebruikGast)

export const TREIN_INSTAP_M = 7;   // m: van het lichaam tot de zijkant van een wagen
export const TREIN_STIL_V = 0.5;   // m/s: harder dan dit stapt niemand in of uit (zoals DOOR_STAND_V in traindrive.js)
export const TREIN_UIT_M = TREIN_HALF_WID + 0.9; // m: de plek naast de wagen waar de gast weer staat
export const TREIN_CONTROLE_M = 1.6; // m: zo dichtbij moet de conducteur bij een zittende reiziger staan
const TREIN_WALK_MUIS = 0.0025;     // rad per pixel, zoals de volgcamera en traindrive.js
const TREIN_WALK_DRAAI = 1.8;       // rad/s met de pijltjes links en rechts
const TREIN_WALK_ZEND_S = 0.1;      // s: zo vaak gaat de looppositie naar de gastheer

export const TREIN_TEKST = {
  in: 'Je rijdt mee als passagier. {E} bij stilstand: uitstappen.',
  conducteur: 'Je bent conducteur: {O} de deuren, {K} de waakzaamheid. {E} bij stilstand: uitstappen.',
  uit: 'Je stapt uit de trein.',
  wacht: 'Wacht tot de trein stilstaat.',
  dienst: 'De dienst is al bezig: halverwege stapt niemand meer in.',
  geenRol: 'Alleen de machinist en de conducteur bedienen de deuren en de waakzaamheid.', // een passagier mag het niet (#492)
  lopen: 'Je loopt door de trein: {WASD} lopen, {E} bij een zittende reiziger, {T} terug naar je plek.', // de conducteur (#492)
  stoppen: 'Je staat weer op je plek.',
  geenConducteur: 'Alleen de conducteur loopt door de trein en controleert kaartjes.',
  geenReiziger: 'Loop naar een zittende reiziger om een kaartje te controleren.',
  rust: 'Even bijkomen: de volgende ronde begint zo.',
  geenInterieur: 'In deze trein kun je niet rondlopen.',
  geenTrein: 'De trein van de ander is er even niet.',
};

// De trein van de gastheer: alleen als hij hem zelf bestuurt (traindrive.js zet world.trainDriving). Zonder gastheer in de
// trein gebeurt er niets: een gast kan niet bij een lege dienstregelingstrein instappen.
export const treinVan = (world) => {
  const t = world && world.trainDriving;
  return t && t.state === 'player' ? t : null;
};

// Alle treinen die een speler bestuurt (#1584): die van de host en die van elke gast die zelf rijdt (treinrijders.js zet
// world.coopRijderTreinen). Meerijden kan in elk daarvan; de trein is van niemand alleen.
export function alleTreinen(world) {
  const lijst = [];
  const t = treinVan(world);
  if (t) lijst.push(t);
  if (world && typeof world.coopRijderTreinen === 'function') for (const q of world.coopRijderTreinen()) if (q && q.state === 'player' && !lijst.includes(q)) lijst.push(q);
  return lijst;
}
// De trein waar deze speler aan boord van is (machinist, conducteur of passagier), of null.
export const treinVanSlot = (world, slot) => alleTreinen(world).find((t) => t.crew && roleOf(t.crew, slot)) || null;

// Waar de gast op de trein staat: elke gast een eigen wagen (plek 1 de eerste wagen, plek 2 de tweede; elke gast is een
// figuur, #502), in het midden van de vloer. Geeft { car, x, y, angle, z, lx, lz } of null. Ook voor de tests en de
// tekenaar: niets wordt bewaard.
export function lichaamPlek(world, slot) {
  const t = treinVanSlot(world, slot) || treinVan(world);
  return t ? plekOpTrein(t, slot) : null;
}

function plekOpTrein(t, slot) {
  const sta = staPlek(t, slot === 0 ? 8 : slot); // plek 0 krijgt een eigen rij, niet die van de eerste gast
  if (!sta) return null;
  const car = t.cars[sta.car];
  const p = carPoint(car, sta.lx, sta.lz);
  return { car: sta.car, x: p.x, y: p.y, angle: car.angle || 0, z: car.z || 0, lx: sta.lx, lz: sta.lz, vloer: sta.vloer };
}

// F4e (#1460): de vaste plek van een gast in zijn wagen, in het wagenframe: midden in het gangpad van de coupé (daar zit
// en staat geen reiziger, treinlayout.js passengers), met de hoogte van de vloer boven het spoor. Eerst stond het lichaam
// in het midden van de wagen op de grond, onder de vloer: de gastheer zag de gast nooit in de trein en de volgcamera van
// de gast werd door de romp tegen de buitenkant gedrukt. Een wagen zonder binnenste (goederentrein): het midden, op de grond.
// De eerste gast staat in de wagen van de cabine (achter de wand van de machinist), de volgende in de wagens erachter.
// De gast rekent dezelfde plek uit met de wagen waar de gastheer zijn lichaam neerzet (gastWagen), zonder extra veld in het
// trein-bericht: de cabinekant van de trein van de gastheer kent de gast niet.
// F4n (#1460): "de wagens erachter" zijn de rijtuigen met een coupé. Bij de stoptrein (rijtuig, motorwagen, rijtuig) stond de
// tweede gast in de korte motorwagen tussen de twee rijtuigen; nu in het rijtuig erachter. Zijn er meer gasten dan rijtuigen,
// dan staat de volgende in hetzelfde rijtuig een stuk verder in het gangpad (rij), zodat twee figuren nooit op elkaar staan.
export const TREIN_RIJ_M = 1.6; // m: de afstand tussen twee gasten in hetzelfde gangpad
export function staPlek(t, slot) {
  const cars = t && t.cars;
  if (!cars || !cars.length) return null;
  const k = Math.max(0, (Number(slot) || 1) - 1);
  const volgorde = cars.map((_, i) => (t.cab < 0 ? cars.length - 1 - i : i)); // vanaf de cabine
  const layout = t.cfg && Array.isArray(t.cfg.segments) ? trainLayout(t.cfg) : null;
  const wagens = layout ? volgorde.filter((i) => layout[i] && layout[i].kind === 'car') : [];
  if (!wagens.length) return staPlekIn(t, volgorde[k % volgorde.length]);
  return staPlekIn(t, wagens[k % wagens.length], Math.floor(k / wagens.length));
}
export function staPlekIn(t, i, rij = 0) {
  const cars = t && t.cars;
  if (!cars || !cars[i]) return null;
  const cl = t.cfg && Array.isArray(t.cfg.segments) ? trainLayout(t.cfg)[i] : null;
  if (!cl) return { car: i, lx: 0, lz: 0, vloer: 0 };
  const mid = (cl.saloon[0] + cl.saloon[1]) / 2;
  // rij 1, 2, ...: om en om achter en voor het midden, zolang het gangpad daar is
  for (let r = rij; r >= 0; r--) {
    const lx = mid + (r % 2 ? -1 : 1) * Math.ceil(r / 2) * TREIN_RIJ_M;
    if (canStand(cl, lx, 0)) return { car: i, lx, lz: 0, vloer: cl.floorY };
  }
  return { car: i, lx: 0, lz: 0, vloer: cl.floorY };
}

// F4n (#1460): rijdt deze gast mee in de trein van de gastheer? Dan hoort het vertrekbord van het perron (stationlife.js) niet
// over zijn beeld, net als bij de machinist (main.js: driving). Het bord lag over de buitencamera (C) van de gast.
export const gastRijdtMee = (world) => !!(world && ((world.coopTrein && world.coopTrein.aan) || hoofdspeler(world)?.coopTrein)); // ook de opener als meerijder (#1565)

// Het lichaam van een speler bij wie het spel opende: plek 0 is hij zelf, elke andere plek een figuur (#1565).
const lijfVan = (world, slot) => (slot === 0 ? hoofdspeler(world) : lichaamVan(world, slot));

// --- de conducteur loopt zelf door de trein (#492) ------------------------------------------------------
// Een gast heeft geen world.trainDriving (dat is de trein van de gastheer); zijn trein komt uit de snapshot van de
// gastheer. main.js geeft de spoorwegen door (zetTreinBron), zodat dit bestand zonder railway.js en THREE blijft en
// scripts/cooptrein_test.mjs het kan doorlopen. `coopTrein.treinId` is de route-index uit het trein-bericht.
let treinBron = null;
export function zetTreinBron(f) { treinBron = typeof f === 'function' ? f : null; }

export function gastTreinVan(world) {
  const c = world && world.coopTrein;
  if (!c || !c.aan) return null;
  const bron = treinBron ? treinBron(world) : null;
  if (!bron) return world.coopTreinTrein || null;
  const lijst = (bron && bron.treinen) || [];
  const id = c.treinId;
  if (Number.isInteger(id) && bron.routes && bron.routes[id]) {
    const route = bron.routes[id];
    // op een lijn met rooster rijden meerdere treinen (#1085): de trein die een speler bestuurt gaat voor. Bij de gast is dat de
    // trein die de snapshot volgt (railway.js zetTreinVanHost: gastVolgt); zonder die keus nam hij de eerste van de lijn, soms
    // een andere trein kilometers verderop, en sprong zijn camera daarheen (F4n, #1460)
    const kand = lijst.filter((q) => q && q.route === route && q.state !== 'mission' && q.gastWeg !== true);
    const t = kand.find((q) => q.stolen || q.state === 'player' || q.gastVolgt === true) || (kand.includes(world.coopTreinTrein) ? world.coopTreinTrein : kand[0]);
    if (t) { world.coopTreinTrein = t; return t; }
  }
  const t = world.coopTreinTrein;
  return t && lijst.includes(t) ? t : null;
}

// De eerste wagen met een binnenste; de goederenwagen en de tussenmodule hebben er geen.
function startWagen(layout) {
  for (let i = 0; i < layout.length; i++) if (layout[i] && layout[i].kind === 'car') return i;
  for (let i = 0; i < layout.length; i++) if (layout[i]) return i;
  return -1;
}

// Het zaadje van de reizigers in een wagen: hetzelfde beeld als treininterieur.js (view.paxSeed + i * 31). Zodra het
// interieur gebouwd is, staat dat zaadje op de trein (coopPaxSeed), zodat de conducteur dezelfde reizigers ziet.
export const reizigerSeed = (t, car) => {
  const basis = t && Number.isInteger(t.coopPaxSeed) ? t.coopPaxSeed : 11 + (Math.floor(Number(t && t.c) || 0) % 97);
  return basis + (Number(car) | 0) * 31;
};

// T van de conducteur: hij staat op en loopt over het gangpad. Alleen de conducteur; een passagier blijft zitten.
export function gastWalkStart(world, slot = 1) {
  const c = world && world.coopTrein;
  if (!c || !c.aan) return false;
  if (c.rol !== 'conducteur') { stoot(world, slot, TREIN_TEKST.geenConducteur); return false; }
  if (world.trainWalk) return true;
  const t = gastTreinVan(world);
  if (!t || !t.cars || !t.cars.length || !t.cfg || !Array.isArray(t.cfg.segments)) { stoot(world, slot, TREIN_TEKST.geenTrein); return false; }
  const layout = trainLayout(t.cfg);
  const i = startWagen(layout);
  if (i < 0) { stoot(world, slot, TREIN_TEKST.geenInterieur); return false; }
  world.trainWalk = { car: i, lx: 0, lz: 0, yaw: 0, pitch: 0, gast: true };
  world.trainControle = world.trainControle || beginControle(reizigerSeed(t, 0) + 7); // T opnieuw mag de teller niet gratis resetten (#492)
  const cl = layout[i];
  if (cl) {
    const lx = cl.saloon[0] + Math.min(1.2, (cl.saloon[1] - cl.saloon[0]) / 2);
    if (canStand(cl, lx, 0)) world.trainWalk.lx = lx;
  }
  stoot(world, slot, TREIN_TEKST.lopen);
  return true;
}

// T nog eens, of het einde van de rit: de walkstand gaat weg. stil: zonder melding (uitstappen, wegvallen, sessie-einde).
export function gastWalkStop(world, stil = false) {
  if (!world) return false;
  const was = !!world.trainWalk;
  world.trainWalk = null;
  world.trainCam = null;
  world.coopTreinWalkT = 0;
  const f = world.coopTreinWalkMeld;
  if (was && typeof f === 'function') { try { f(world, null); } catch (e) { /* de verbinding is er even niet */ } }
  if (was && !stil) stoot(world, 1, TREIN_TEKST.stoppen);
  return was;
}

// De gast stapt uit, valt weg of de sessie stopt: geen walkstand, geen teller en geen treincamera meer.
export function gastTreinWeg(world) {
  if (!world) return;
  gastWalkStop(world, true);
  world.trainControle = null;
  world.coopTreinTrein = null;
  world.coopTreinWalkT = 0;
  world.trainCam = null; // ook de camera van het meerijden (gastTreinCam, F4e)
  world.coopTreinKijk = null;
}

// Elke frame bij de gast (coopgastlokaal.js): T start/stopt, lopen met WASD en de muis, E controleert een kaartje.
// Geeft true zolang de gast loopt (dan doet de rest van zijn invoer niet mee).
export function gastTreinTik(world, dt = 1 / 60) {
  const input = world && world.input;
  if (!input) return false;
  const c = world.coopTrein;
  if (!c || !c.aan) { gastTreinWeg(world); return false; }
  const t = gastTreinVan(world);
  if (input.wasPressed('t')) {
    input.consume('t');
    if (world.trainWalk) gastWalkStop(world);
    else gastWalkStart(world);
  }
  const walk = world.trainWalk;
  if (!walk) {
    if (input.wasPressed('c')) { input.consume('c'); const k = kijkVan(world); k.buiten = !k.buiten; } // C: binnen of buiten, zoals de machinist (traindrive.js)
    zetGastOpPlek(world, t);
    gastTreinCam(world, t, input, dt);
    return false; // E blijft uitstappen (coopgastlokaal.js gastGebruik)
  }
  if (!t || !t.cars || !t.cars[walk.car]) { gastWalkStop(world, true); return false; }
  loopGast(dt, world, t, walk, input);
  zetGastCam(world, t, walk);
  zendGastWalk(world, walk, dt);
  if (input.wasPressed('e') || input.wasPressed('f')) {
    input.consume('e'); input.consume('f');
    gastControleer(world);
  }
  return true;
}

function loopGast(dt, world, t, walk, input) {
  const layout = trainLayout(t.cfg);
  if (!layout[walk.car]) return;
  const mouse = input.mouse || {};
  const looking = input.lookActive ? input.lookActive() : !!mouse.locked;
  if (looking) {
    walk.yaw += (mouse.dx || 0) * TREIN_WALK_MUIS;
    walk.pitch = Math.max(-0.9, Math.min(0.9, (walk.pitch || 0) + (mouse.dy || 0) * TREIN_WALK_MUIS * 0.8));
  }
  walk.yaw += ((input.isDown('arrowright') ? 1 : 0) - (input.isDown('arrowleft') ? 1 : 0)) * TREIN_WALK_DRAAI * dt;
  const fwd = (input.isDown('w') || input.isDown('arrowup') ? 1 : 0) - (input.isDown('s') || input.isDown('arrowdown') ? 1 : 0);
  const str = (input.isDown('a') ? 1 : 0) - (input.isDown('d') ? 1 : 0); // links is +
  const sp = WALK_SPEED * (fwd && str ? 0.72 : 1) * dt;
  const co = Math.cos(walk.yaw), si = Math.sin(walk.yaw);
  walkMove(layout, walk, (co * fwd - si * str) * sp, (si * fwd + co * str) * sp);
  // het eigen lichaam staat op de vloer van de wagen, zodat de camera en de trein op dezelfde plek blijven
  const car = t.cars[walk.car], at = carPoint(car, walk.lx, walk.lz), p = hoofdspeler(world);
  if (p && !p.inVehicle) {
    p.x = at.x; p.y = at.y; p.angle = (car.angle || 0) + walk.yaw;
    p.vx = 0; p.vy = 0; p.z = layout[walk.car].floorY; p.vz = 0; p.gz = car.z || 0;
  }
}

// F4n (#1460): wie meerijdt zonder te lopen, staat elke frame op zijn eigen plek in de wagen (staPlek, waar de gastheer zijn
// figuur ook zet), net als lopend (loopGast). Anders volgde het eigen lichaam het snapshot, dat ~0,4 s achter de trein loopt:
// bij 77 km/u lag het tot 10 m achter zijn plek, soms in de motorwagen, en sprong de camera (gastWagen) mee van wagen.
function zetGastOpPlek(world, t) {
  const p = hoofdspeler(world), sta = t && t.cars ? staPlek(t, eigenSlot(world)) : null;
  const car = sta && t.cars[sta.car];
  if (!p || p.inVehicle || !car || !Number.isFinite(car.x) || !Number.isFinite(car.y)) return false;
  const cl = t.cfg && Array.isArray(t.cfg.segments) ? trainLayout(t.cfg)[sta.car] : null;
  const at = carPoint(car, sta.lx, sta.lz);
  p.x = at.x; p.y = at.y; p.vx = 0; p.vy = 0;
  p.z = cl ? cl.floorY : (p.z || 0); p.vz = 0; p.gz = car.z || 0;
  return true;
}

// F4n (#1460): elke frame NA het snapshot en de stap van de treinen (main.js, na syncExtra). updateGameplay (gastTreinTik)
// draait bij een gast vóór tickCoopNet: het snapshot zette het eigen lichaam daarna weer ~10 m achter de trein, en de trein
// reed na de camera nog een stap (het oog bleef v·dt achter). Hier staan lichaam en oog op de wagen zoals hij getekend wordt.
export function gastTreinNaNet(world) {
  const c = world && world.coopTrein;
  if (!c || !c.aan) return false;
  const t = gastTreinVan(world);
  if (!t || !t.cars) return false;
  const walk = world.trainWalk;
  if (!walk) { zetGastOpPlek(world, t); gastTreinCam(world, t, null); return true; }
  const car = t.cars[walk.car], cl = trainLayout(t.cfg)[walk.car], p = hoofdspeler(world);
  if (!car || !cl) return false;
  if (p && !p.inVehicle) { const at = carPoint(car, walk.lx, walk.lz); p.x = at.x; p.y = at.y; p.vx = 0; p.vy = 0; p.z = cl.floorY; p.vz = 0; p.gz = car.z || 0; }
  zetGastCam(world, t, walk);
  return true;
}

// Dezelfde binnencamera als traindrive.js eyePose: de ogen van de conducteur tussen de stoelen.
function zetGastCam(world, t, walk) {
  const layout = trainLayout(t.cfg), cl = layout[walk.car];
  if (!cl) return;
  const car = t.cars[walk.car], at = carPoint(car, walk.lx, walk.lz);
  const h = (car.z || 0) + cl.floorY + 1.62;
  const pitch = walk.pitch || 0, hd = (car.angle || 0) + walk.yaw, cp = Math.cos(pitch);
  const cam = world.trainCam || (world.trainCam = { angle: 0, speed: 0, z: 0, model: { len: 9, wid: 3 } });
  cam.inside = true;
  cam.angle = car.angle || 0;
  cam.speed = (Number(t.v) || 0) * (t.dir === -1 ? -1 : 1);
  cam.z = (car.z || 0) + (Number(t.cfg && t.cfg.height) || 3.2) * 0.75;
  cam.model = { len: car.len, wid: 2.9 };
  cam.eye = {
    position: { x: at.x, y: at.y, z: h },
    lookAt: { x: at.x + Math.cos(hd) * cp * 10, y: at.y + Math.sin(hd) * cp * 10, z: h + Math.sin(pitch) * 10 },
    fov: 72, cut: true, interior: true,
  };
}

// F4e (#1460): de camera van een gast die in de trein van de gastheer meerijdt en niet rondloopt. Eerst had hij er geen:
// de gewone volgcamera stond achter zijn lichaam, dat midden in de wagen op de grond stond, en de romp drukte de camera
// tegen de buitenkant van het rijtuig. Nu kijkt hij standaard vanaf zijn plek in het gangpad (staPlek, dezelfde plek
// waar de gastheer zijn figuur zet), met de muis om zich heen; met C kiest hij de volgcamera van buiten om de trein,
// dezelfde als de machinist bij de gastheer (traindrive.js syncRider zonder cabine). Puur: zet alleen world.trainCam.
const kijkVan = (world) => world.coopTreinKijk || (world.coopTreinKijk = { yaw: 0, pitch: 0, buiten: false });
const eigenSlot = (world) => { const n = world && world.coopNet; return (n && n.session && n.session.slot) || 1; };
// De wagen van de gast: waar de gastheer zijn lichaam neerzet (het snapshot zet het eigen lichaam in die wagen). Nog geen
// lichaam in een wagen (het eerste snapshot na het instappen): de wagen uit de plek, zoals bij de gastheer.
export function gastWagen(t, body, slot = 1) {
  const cars = t && t.cars;
  if (!cars || !cars.length) return -1;
  if (body && Number.isFinite(body.x) && Number.isFinite(body.y)) {
    let best = -1, bd = Infinity;
    for (let i = 0; i < cars.length; i++) {
      const car = cars[i]; if (!car || !Number.isFinite(car.x)) continue;
      const a = car.angle || 0, dx = body.x - car.x, dy = body.y - car.y;
      const langs = Math.abs(dx * Math.cos(a) + dy * Math.sin(a)), dwars = Math.abs(-dx * Math.sin(a) + dy * Math.cos(a));
      if (langs <= (car.len > 0 ? car.len : 17) / 2 + 0.5 && dwars <= TREIN_HALF_WID + 0.2 && Math.hypot(dx, dy) < bd) { bd = Math.hypot(dx, dy); best = i; }
    }
    if (best >= 0) return best;
  }
  const sta = staPlek(t, slot);
  return sta ? sta.car : -1;
}

export function gastTreinCam(world, t, input = null, dt = 1 / 60) {
  if (!world) return null;
  const wagen = t && t.cars ? gastWagen(t, hoofdspeler(world), eigenSlot(world)) : -1;
  const eigen = wagen >= 0 ? staPlek(t, eigenSlot(world)) : null; // dezelfde plek als waar de gastheer de figuur zet (ook de rij)
  const sta = wagen < 0 ? null : eigen && eigen.car === wagen ? eigen : staPlekIn(t, wagen);
  const car = sta && t.cars[sta.car];
  if (!car || !Number.isFinite(car.x) || !Number.isFinite(car.y)) { world.trainCam = null; return null; }
  const k = kijkVan(world);
  const mouse = input && input.mouse;
  const looking = input && (input.lookActive ? input.lookActive() : !!(mouse && mouse.locked));
  if (!k.buiten && looking && mouse) {
    k.yaw = normHoek(k.yaw + (mouse.dx || 0) * TREIN_WALK_MUIS);
    k.pitch = Math.max(-0.9, Math.min(0.9, k.pitch + (mouse.dy || 0) * TREIN_WALK_MUIS * 0.8));
  }
  if (!k.buiten && input && input.isDown) k.yaw = normHoek(k.yaw + ((input.isDown('arrowright') ? 1 : 0) - (input.isDown('arrowleft') ? 1 : 0)) * TREIN_WALK_DRAAI * dt);
  const cl = t.cfg && Array.isArray(t.cfg.segments) ? trainLayout(t.cfg)[sta.car] : null;
  const binnen = !k.buiten && !!cl;
  const cam = world.trainCam || (world.trainCam = { angle: 0, speed: 0, z: 0, model: { len: 9, wid: 3 } });
  const voor = (car.angle || 0) + (t.cab < 0 || (t.cab == null && t.dir === -1) ? Math.PI : 0); // naar de kop van de trein
  cam.angle = voor;
  cam.speed = Number(t.v) || 0;
  cam.z = (car.z || 0) + (Number(t.cfg && t.cfg.height) || 3.2) * 0.75;
  cam.car = sta.car; // treininterieur.js bouwt het binnenste van deze wagen en de buren
  cam.gast = true;
  if (binnen) {
    cam.model = { len: car.len, wid: 2.9 };
    const at = carPoint(car, sta.lx, sta.lz), h = (car.z || 0) + cl.floorY + 1.62;
    const hd = voor + k.yaw, cp = Math.cos(k.pitch);
    cam.inside = true;
    cam.eye = {
      position: { x: at.x, y: at.y, z: h },
      lookAt: { x: at.x + Math.cos(hd) * cp * 10, y: at.y + Math.sin(hd) * cp * 10, z: h + Math.sin(k.pitch) * 10 },
      fov: 72, cut: true, interior: true,
    };
  } else {
    cam.model = { len: 9, wid: 3 }; // zoals de machinist: de volgcamera om de trein heen
    cam.inside = false;
    cam.eye = null;
  }
  return cam;
}
const normHoek = (a) => Math.atan2(Math.sin(a), Math.cos(a));

// De camera van wie het spel opende als meerijder in de trein van een gast (#1565, meerijhost.js): altijd de volgcamera om de trein.
export function meerijCamTrein(world, t, q = null) {
  world.trainCam = t && q ? { angle: q.angle, speed: Number(t.v) || 0, z: q.z, model: { len: 9, wid: 3 }, car: q.car, inside: false, eye: null } : null;
}

// De looppositie naar de gastheer (world.coopTreinWalkMeld, coopnet.js): geen nieuw bericht, alleen het bestaande
// trein-bericht met a:'walk'. Een paar keer per seconde is genoeg; de gastheer zet het lichaam soepel op de wagen.
function zendGastWalk(world, walk, dt) {
  const f = world.coopTreinWalkMeld;
  if (typeof f !== 'function') return false;
  world.coopTreinWalkT = (world.coopTreinWalkT || 0) + Math.max(0, dt);
  if (world.coopTreinWalkT < TREIN_WALK_ZEND_S) return false;
  world.coopTreinWalkT = 0;
  try { return !!f(world, { car: walk.car, lx: walk.lx, lz: walk.lz, yaw: walk.yaw }); } catch (e) { return false; }
}

// E in de walkstand: de dichtstbijzijnde zittende reiziger in deze wagen. De uitkomst en de teller zijn puur
// (treincontrole.js); hier komen het antwoord, de melding en na vijf reizigers het loon via loopbaanVerdien.
export function gastControleer(world) {
  const c = world && world.coopTrein;
  if (!c || !c.aan) return false;
  if (c.rol !== 'conducteur') { stoot(world, 1, TREIN_TEKST.geenConducteur); return false; }
  const walk = world.trainWalk;
  if (!walk) return false;
  const t = gastTreinVan(world);
  if (!t || !t.cars || !t.cars[walk.car]) return false;
  const cl = trainLayout(t.cfg)[walk.car];
  if (!cl) return false;
  const seed = reizigerSeed(t, walk.car);
  const pax = passengers(cl, seed, t.coopPaxFill).seated;
  // de ronde hoort bij de trein (het zaadje van wagen 0), niet bij de wagen: naar een andere wagen lopen wiste anders de teller en de rust
  const ronde = reizigerSeed(t, 0) + 7;
  const st = world.trainControle || (world.trainControle = beginControle(ronde));
  // een halte wisselt de reizigers: het zaadje verandert en de teller begint schoon, zonder de rust te omzeilen
  if (st.seed !== (ronde >>> 0)) { const rust = st.rustTot; reset(st, ronde); st.rustTot = rust; }
  let best = null, bd = TREIN_CONTROLE_M;
  for (let i = 0; i < pax.length; i++) {
    if (st.gedaan.has(walk.car + ':' + i)) continue;
    const d = Math.hypot(pax[i].x - walk.lx, pax[i].z - walk.lz);
    if (d <= bd) { bd = d; best = i; }
  }
  if (best == null) { stoot(world, 1, TREIN_TEKST.geenReiziger); return false; }
  const r = controleer(st, walk.car, best, world.time || 0);
  if (r.rust) { stoot(world, 1, TREIN_TEKST.rust); return false; }
  if (!r.ok) return false;
  stoot(world, 1, r.tekst);
  if (r.klaar && r.beloning) {
    const betaald = loopbaanVerdien(world, 'trein', r.beloning.euro, { xp: r.beloning.xp, deel: false, rubriek: 'Overig inkomsten' });
    stoot(world, 1, `Treincontrole klaar: €${betaald}. De volgende ronde begint zo.`); // G17: een eigen naam naast de Perroncontrole op het perron (kaartjescontrole.js)
  }
  return true;
}

// De gastheer zet het lichaam van de conducteur op de plek uit het trein-bericht (coopnet.js handleEvent). Alleen
// leden van de crew, en alleen op een plek waar je kunt staan; een ongeldige plek laat het lichaam waar het is.
export function treinLoopPlek(world, slot, m) {
  if (!world || !(slot > 0) || !m) return false;
  const t = treinVanSlot(world, slot), crew = t && t.crew;
  if (!crew || !roleOf(crew, slot)) return false;
  const walk = treinWalkPlek(t, m);
  if (!walk) return false;
  (world.coopTreinWalk || (world.coopTreinWalk = {}))[slot] = walk;
  return true;
}
export function treinLoopWeg(world, slot) {
  if (world && world.coopTreinWalk && (slot > 0)) delete world.coopTreinWalk[slot];
  return true;
}

function treinWalkPlek(t, m) {
  const layout = t && t.cars && t.cfg && Array.isArray(t.cfg.segments) ? trainLayout(t.cfg) : null;
  const car = Number(m.car);
  if (!layout || !Number.isInteger(car) || !layout[car]) return null;
  const lx = Number(m.lx), lz = Number(m.lz);
  if (!Number.isFinite(lx) || !Number.isFinite(lz)) return null;
  if (!canStand(layout[car], lx, lz)) return null;
  const yaw = Number(m.yaw);
  return { car, lx, lz, yaw: Number.isFinite(yaw) ? yaw : 0 };
}

// De loopplek van een gast op de wagen, of null als hij gewoon op zijn plek staat.
function loopPlek(world, t, slot) {
  const m = world.coopTreinWalk && world.coopTreinWalk[slot];
  if (!m) return null;
  const walk = treinWalkPlek(t, m);
  if (!walk) return null;
  const car = t.cars[walk.car], p = carPoint(car, walk.lx, walk.lz);
  const cl = trainLayout(t.cfg)[walk.car];
  return { car: walk.car, x: p.x, y: p.y, angle: (car.angle || 0) + walk.yaw, z: car.z || 0, lx: walk.lx, lz: walk.lz, vloer: cl ? cl.floorY : 0 };
}

// De dichtstbijzijnde trein met een bestuurder binnen instapbereik van dit lichaam (de gastheer of een gast die rijdt).
function nabijeTrein(world, l) {
  let best = null, bd = TREIN_INSTAP_M;
  for (const t of alleTreinen(world)) { const d = afstandTotTrein(t, l); if (d <= bd) { bd = d; best = t; } }
  return best;
}

// De afstand van een lichaam tot de zijkant van de dichtstbijzijnde wagen (0 = ernaast).
export function afstandTotTrein(t, l) {
  let best = Infinity;
  for (const car of t.cars || []) {
    if (!Number.isFinite(car.x) || !Number.isFinite(car.y)) continue;
    const a = Number.isFinite(car.angle) ? car.angle : 0, ca = Math.cos(a), sa = Math.sin(a);
    const dx = l.x - car.x, dy = l.y - car.y;
    const langs = Math.max(0, Math.abs(dx * ca + dy * sa) - (car.len > 0 ? car.len : 17) / 2);
    const dwars = Math.max(0, Math.abs(-dx * sa + dy * ca) - TREIN_HALF_WID);
    best = Math.min(best, Math.hypot(langs, dwars));
  }
  return best;
}

function stoot(world, slot, tekst) {
  if (!world) return;
  if (world.coopMeld && slot !== 0) { world.coopMeld(slot, tekst); return; }
  if (world.addMessage) world.addMessage(tekst, 3); // de gast zelf (een gast heeft geen coopMeld-haak)
}
// Het bericht naar de gast: { k: 'trein', aan, rol } (coopnet.js). Alleen voor zijn eigen contact-check en de rol.
function meld(world, slot, aan, rol, t = null) {
  const f = world && world.coopTreinMeld;
  if (typeof f === 'function') f(slot, !!aan, aan ? rol || 'passagier' : null, t);
}

function zetOpWagen(l, plek) {
  l.x = plek.x; l.y = plek.y;
  l.angle = plek.angle;
  l.vx = 0; l.vy = 0;
  l.z = plek.vloer || 0; l.vz = 0; // op de vloer van de wagen (F4e): z gaat met het snapshot mee, ook naar de gast zelf
  l.gz = plek.z;
  l.coopTrein = true;
}

// E van een gast bij de gastheer (coopnet.js gebruikGast, vóór bestuurGebruik): instappen bij een stilstaande trein van de
// gastheer, of uitstappen bij bijna stilstand. Geeft { gedaan, rol? }: gedaan false betekent "niets van de trein", dan mag
// de aanroeper het gewone in- of uitstappen proberen.
export function treinGebruik(world, slot) {
  if (!(slot >= 0) || (slot === 0 && world.trainDriving)) return { gedaan: false }; // #1565: ook de opener rijdt mee in de trein van een gast
  const l = lijfVan(world, slot);
  if (!l) return { gedaan: false };
  const eigenTrein = treinVanSlot(world, slot);
  const t = eigenTrein || nabijeTrein(world, l);
  const crew = t && t.crew;
  const aanBoord = !!eigenTrein;
  if (aanBoord) { // uitstappen: alleen bij bijna stilstand
    if (t.v >= TREIN_STIL_V) { stoot(world, slot, TREIN_TEKST.wacht); return { gedaan: true }; }
    const rol = roleOf(crew, slot);
    treinUit(world, slot, t);
    onthoudDruk(world, slot);
    stoot(world, slot, TREIN_TEKST.uit);
    return { gedaan: true, rol };
  }
  if (!t) return { gedaan: false }; // niemand rijdt: de trein is van niemand
  if (l.inVehicle || l.inVeh || l.water || l.state === 'dead') return { gedaan: false };
  // eerst kijken of hij bij de trein staat: anders is E voor een auto of een ander voertuig, ook als de trein rijdt
  if (afstandTotTrein(t, l) > TREIN_INSTAP_M) return { gedaan: false };
  if (t.v >= TREIN_STIL_V) { stoot(world, slot, TREIN_TEKST.wacht); return { gedaan: true }; }
  // de gastheer is de machinist (de eerste keer dat er iemand bij komt); de eerste gast wordt conducteur als die plek vrij
  // is (#492), board() geeft een volgende gast vanzelf de rol passagier
  if (!t.crew) t.crew = newCrew();
  t.crew.service = !!(t.service || t.crew.service); // loopt de dienst al, dan weigert board() de late gast (#492)
  const eigen = (t !== treinVan(world) || board(t.crew, 0).ok) ? board(t.crew, slot, 'conducteur') : { ok: false }; // de gastheer is de machinist van zijn eigen trein; in de trein van een gast is de gast dat al
  if (!eigen.ok) { stoot(world, slot, TREIN_TEKST.dienst); return { gedaan: true }; } // late instap: board() weigert
  const plek = plekOpTrein(t, slot);
  if (plek) zetOpWagen(l, plek);
  onthoudDruk(world, slot);
  meld(world, slot, true, eigen.role, t);
  stoot(world, slot, eigen.role === 'conducteur' ? TREIN_TEKST.conducteur : TREIN_TEKST.in);
  return { gedaan: true, rol: eigen.role };
}

// De gast stapt uit (of valt weg): uit de crew en met zijn lichaam naast de wagen op een droge, vrije plek.
export function treinUit(world, slot, t = treinVanSlot(world, slot) || treinVan(world)) {
  const crew = t && t.crew;
  if (!crew || !(slot >= 0) || !roleOf(crew, slot)) return false;
  const plek = plekOpTrein(t, slot);
  leave(crew, slot);
  treinLoopWeg(world, slot); // de looppositie van de conducteur hoort niet meer bij de crew (#492)
  naastDeWagen(world, lijfVan(world, slot), plek);
  meld(world, slot, false, null);
  return true;
}

function naastDeWagen(world, l, plek) {
  if (!l || !plek) return;
  const q = uitstapplek(world, plek);
  l.x = q.x; l.y = q.y;
  l.angle = plek.angle;
  l.vx = 0; l.vy = 0;
  l.z = 0; l.vz = 0;
  l.gz = plek.z;
  l.coopTrein = false;
}
// Uit een trein waarvan de crew al weg is (de machinist stopte): naast de wagen van je plek (#1565, meerijhost.js).
export const stapNaastTrein = (world, t, slot) => naastDeWagen(world, lijfVan(world, slot), plekOpTrein(t, slot));

// Elke frame bij de gastheer (coopnet.js host-tick, na bestuurTick): het lichaam van elke gast op zijn wagen, zodat het
// met de trein meebeweegt. De gastheer zelf zit al in de cabine (traindrive.js syncRider). Geeft het aantal meerijders.
export function treinTick(world) {
  let n = 0;
  for (const t of alleTreinen(world)) n += treinTickVan(world, t);
  return n;
}
function treinTickVan(world, t) {
  const crew = t && t.crew;
  if (!crew) return 0;
  let n = 0;
  for (const slot of members(crew)) {
    if (slot === crew.machinist) continue; // de machinist: traindrive.js zet zijn lichaam
    const l = lijfVan(world, slot);
    const plek = l ? (loopPlek(world, t, slot) || plekOpTrein(t, slot)) : null;
    if (!plek) continue; // zijn lichaam is er even niet (nog niet aangemeld): niets aan de hand, onLeave ruimt hem op
    zetOpWagen(l, plek);
    n++;
  }
  return n;
}

// De crew opruimen: de gastheer stopt met rijden (traindrive.js stopDriving), de sessie eindigt (coopnet.js stopCoopNet)
// of de trein is weg. Elke gast staat daarna weer naast zijn wagen.
export function treinStop(world, t = treinVan(world)) {
  if (world) { world.coopTreinDeur = false; world.coopTreinWaak = false; } // een late O of K van een gast telt na de dienst niet meer (#492)
  const crew = t && t.crew;
  if (!crew) { if (world) world.coopTreinWalk = null; return 0; }
  let n = 0;
  for (const slot of members(crew)) if (slot > 0 && treinUit(world, slot, t)) n++;
  t.crew = null;
  if (world) world.coopTreinWalk = null; // geen loopposities van een dienst die niet meer loopt (#492)
  return n;
}

// Een droge, vrije plek naast de wagen (dezelfde hulpjes als traindrive.js stopDriving: de kaart en coopVrij, geen eigen
// botsingmotor). Lukt het niet, dan de eerste plek naast de wagen: altijd buiten de wagen.
function uitstapplek(world, plek) {
  const nx = -Math.sin(plek.angle), ny = Math.cos(plek.angle);
  for (const s of [1, -1]) {
    const q = droog(world, plek.x + nx * TREIN_UIT_M * s, plek.y + ny * TREIN_UIT_M * s);
    if (q) return q;
  }
  return { x: plek.x + nx * TREIN_UIT_M, y: plek.y + ny * TREIN_UIT_M };
}

function droog(world, x, y) {
  if (!Number.isFinite(x) || !Number.isFinite(y)) return null;
  const map = world && world.map;
  if (map && isInWater(map, x, y)) return null;
  const q = map && typeof map.escapeBuilding === 'function' ? map.escapeBuilding(x, y, 0.35) : null;
  const qx = q && Number.isFinite(q[0]) ? q[0] : x, qy = q && Number.isFinite(q[1]) ? q[1] : y;
  if (map && isInWater(map, qx, qy)) return null;
  if (world.coopVrij && !world.coopVrij(qx, qy, world)) return null;
  return { x: qx, y: qy };
}
