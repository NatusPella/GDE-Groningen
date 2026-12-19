// Samen met de trein (#492): de eerste gast is conducteur, de volgende passagiers; ze hangen aan een wagen (ook als de trein
// rijdt), worden er niet uit geduwd en stappen bij stilstand weer uit. Stoppen, wegvallen en late instap ruimen de crew op.
// De conducteur bedient O (deuren) en K (waakzaamheid) via de host; elk crewlid krijgt de beloning van de dienst.
//   node scripts/cooptrein_test.mjs
import fs from 'node:fs';
import './node3d.mjs';

let fails = 0, n = 0;
const ok = (c, m, i = '') => { n++; if (!c) { fails++; console.log(`FAIL ${m}${i !== '' ? ' (' + i + ')' : ''}`); } };

const C = await import('../game/js/cooptrein.js');
const T = await import('../game/js/treincoop.js');
const N = await import('../game/js/coopnet.js'); // de host-haak van de conducteur en de beloning per crewlid (#492)
const M = await import('../game/js/machinist.js'); // dienstBeloning: de gastheer en de crew (#492)
const L = await import('../game/js/treinlayout.js'); // de indeling, de reizigers en het lopen (#492)
const LL = await import('../game/js/loopbaanlive.js'); // het loon en de punten van de conducteur (#492)
const TC = await import('../game/js/treincontrole.js'); // de rust na een ronde (#492)
const LB = await import('../game/js/loopbaan.js');
const G = await import('../game/js/groepsbonus.js');
const { createLink } = await import('../game/js/net/memtransport.js');

// een trein zoals railway.js hem maakt: twee wagens, een machinist aan de knoppen (state 'player')
const newTrein = () => ({
  state: 'player', v: 0, dir: 1, cfg: { label: 'GTW', height: 3.2 }, halfLen: 26,
  cars: [{ x: 0, y: 0, angle: 0, len: 17, z: 0 }, { x: -18.5, y: 0, angle: 0, len: 17, z: 0 }],
});
const newWorld = (berichten) => ({
  trainDriving: null, player: { x: 0, y: 0, gz: 0, z: 0, radius: 0.35, character: 'tammo' },
  companion: { x: 0, y: 0, gz: 0, z: 0, vx: 0, vy: 0, radius: 0.35, state: 'ok' },
  coop: { remote: false }, coopFigures: { 1: { slot: 1, x: 0, y: 0, gz: 0, z: 0, vx: 0, vy: 0, input: null } }, map: { escapeBuilding: (x, y) => [x, y] }, // (#516) plek 1 is de eigen figuur van de gast
  time: 0, addMessage() {}, audioEvents: [], particles: [], vehicles: [], pedestrians: [],
  coopMeld: (slot, tekst) => berichten.push({ slot, tekst }),
  coopTreinMeld: (slot, aan, rol) => berichten.push({ slot, aan, rol }),
});

// --- zonder gastheer in de trein gebeurt er niets
{
  const b = [], w = newWorld(b), t = newTrein();
  w.coopFigures[1].x = 1;
  ok(C.treinGebruik(w, 1).gedaan === false, 'zonder gastheer in de trein stapt een gast niet in');
  ok(C.lichaamPlek(w, 1) === null, 'en er is geen wagen om aan te hangen');
  w.trainDriving = t;
  w.coopFigures[1].x = 60; // ver van de trein
  ok(C.treinGebruik(w, 1).gedaan === false && t.crew == null, 'ver van de trein is E geen instappen');
  t.v = 12;
  ok(C.treinGebruik(w, 1).gedaan === false, 'een rijdende trein ver weg claimt E niet: E blijft voor een auto of het meerijden');
}

// --- instappen: de gastheer is de machinist, de eerste gast conducteur en de tweede passagier (#492)
const b1 = [], w = newWorld(b1), t = newTrein();
w.trainDriving = t;
w.coopFigures[1].x = 3; w.coopFigures[1].y = 0;
const r1 = C.treinGebruik(w, 1);
ok(r1.gedaan === true && r1.rol === 'conducteur', 'de eerste gast stapt in als conducteur');
ok(T.roleOf(t.crew, 0) === 'machinist', 'de gastheer is de machinist');
ok(T.roleOf(t.crew, 1) === 'conducteur', 'de gast is conducteur');
ok(b1.some((m) => m.slot === 1 && m.aan === true && m.rol === 'conducteur'), 'de gast hoort dat hij conducteur is');
ok(b1.some((m) => m.slot === 1 && m.tekst === C.TREIN_TEKST.conducteur), 'met de uitleg van O en K');
ok(w.coopFigures[1].coopTrein === true, 'zijn lichaam hangt aan de wagen');
const plek0 = C.lichaamPlek(w, 1);
ok(plek0 && Math.hypot(w.coopFigures[1].x - plek0.x, w.coopFigures[1].y - plek0.y) < 1e-9, 'meteen op de wagen');
ok(t.crew.conducteur === 1, 'de crew kent hem als conducteur');
// de tweede gast: de conducteurplek is bezet, dus passagier
w.coopFigures[2] = { slot: 2, x: 3, y: 0, gz: 0, z: 0, vx: 0, vy: 0 };
const r1b = C.treinGebruik(w, 2);
ok(r1b.gedaan === true && r1b.rol === 'passagier', 'de tweede gast is passagier');
ok(T.roleOf(t.crew, 2) === 'passagier' && T.roleOf(t.crew, 1) === 'conducteur', 'de conducteur blijft conducteur');
ok(b1.some((m) => m.slot === 2 && m.rol === 'passagier'), 'de tweede gast hoort zijn rol');

// --- 60 tikken meerijden met een rijdende trein: het lichaam blijft bij de wagen, zonder eigen snelheid
w.player.x = 500; w.player.y = 500; // het lichaam van de gastheer staat in de cabine, niet op de wagen van de gast
let vorige = w.coopFigures[1].x, maxAf = 0;
for (let k = 0; k < 60; k++) {
  for (const car of t.cars) car.x += 0.2; // 12 m/s bij 60 beelden
  t.v = 12;
  C.treinTick(w);
  const p = C.lichaamPlek(w, 1);
  maxAf = Math.max(maxAf, Math.hypot(w.coopFigures[1].x - p.x, w.coopFigures[1].y - p.y));
}
ok(maxAf <= 2, '60 tikken: het lichaam blijft binnen 2 m van de wagen', maxAf.toFixed(2));
ok(w.coopFigures[1].x - vorige > 10, 'het lichaam rijdt mee met de trein', (w.coopFigures[1].x - vorige).toFixed(1));
ok(w.coopFigures[1].vx === 0 && w.coopFigures[1].vy === 0, 'zonder eigen snelheid');
ok(w.player.x === 500 && w.player.y === 500, 'de gastheer zelf blijft waar hij is');
ok(C.treinTick(w) === 2, 'treinTick telt de meerijders');
ok(T.roleOf(t.crew, 0) === 'machinist' && w.coopFigures[1].coopTrein === true, 'de gastheer blijft machinist');

// (#516) Een gast in de trein is een eigen figuur: zijn invoer laat hem lopen, maar treinTick zet hem elke frame terug
// op de wagen. De oude tak via world.companion (de metgezel als gast) bestaat niet meer.
w.coopFigures[1].input = { mx: 1, my: 0, buttons: 0, yaw: 0 };
const xVoor = w.coopFigures[1].x, yVoor = w.coopFigures[1].y;
N.stepFigures(w, 1 / 60);
ok(Math.hypot(w.coopFigures[1].x - xVoor, w.coopFigures[1].y - yVoor) > 1e-6, 'zijn invoer laat de figuur lopen');
C.treinTick(w);
const plekTerug = C.lichaamPlek(w, 1);
ok(Math.abs(w.coopFigures[1].x - plekTerug.x) < 1e-9 && Math.abs(w.coopFigures[1].y - plekTerug.y) < 1e-9, 'en treinTick zet hem terug op de wagen');

// --- uitstappen: niet bij snelheid, wel bij bijna stilstand (naast de wagen)
const r2 = C.treinGebruik(w, 1);
ok(r2.gedaan === true && T.roleOf(t.crew, 1) === 'conducteur', 'bij snelheid blijft de gast zitten');
ok(b1.some((m) => m.slot === 1 && m.tekst === C.TREIN_TEKST.wacht), 'met de melding: wacht tot de trein stilstaat');
t.v = 0;
const carUit = t.cars[0];
const r3 = C.treinGebruik(w, 1);
ok(r3.gedaan === true && !T.roleOf(t.crew, 1), 'bij stilstand stapt de gast uit');
ok(w.coopFigures[1].coopTrein === false, 'zijn lichaam hangt niet meer aan de wagen');
ok(b1.some((m) => m.slot === 1 && m.aan === false), 'de gast hoort dat hij niet meer meerijdt');
const afUit = Math.hypot(w.coopFigures[1].x - carUit.x, w.coopFigures[1].y - carUit.y);
ok(Math.abs(w.coopFigures[1].y - carUit.y) > 1.4 || Math.abs(w.coopFigures[1].x - carUit.x) > carUit.len / 2, 'hij staat naast de wagen, niet erin', `${w.coopFigures[1].x.toFixed(1)},${w.coopFigures[1].y.toFixed(1)}`);
ok(T.roleOf(t.crew, 0) === 'machinist', 'de gastheer is nog steeds machinist');

// --- weer instappen (de conducteurplek is vrij) en dan stopt de gastheer: de crew gaat weg
w.coopFigures[1].x = carUit.x; w.coopFigures[1].y = carUit.y;
ok(C.treinGebruik(w, 1).gedaan === true && T.roleOf(t.crew, 1) === 'conducteur', 'weer ingestapt als conducteur');
ok(C.treinStop(w, t) === 2 && t.crew === null, 'de gastheer stopt: de crew is opgeruimd');
ok(w.coopFigures[1].coopTrein === false, 'de gast staat weer naast de wagen');
ok(b1.some((m) => m.slot === 1 && m.aan === false), 'en hij hoort het');
ok(C.treinTick(w) === 0, 'zonder crew hangt er niemand aan de trein');

// --- late instap: de dienst loopt al
{
  const b = [], w2 = newWorld(b), t2 = newTrein();
  w2.trainDriving = t2; t2.v = 0;
  t2.crew = T.newCrew(); T.board(t2.crew, 0); T.board(t2.crew, 1, 'conducteur'); t2.crew.service = true; // 1 zit al als conducteur
  w2.coopFigures[2] = { slot: 2, x: 1, y: 0, gz: 0, z: 0, vx: 0, vy: 0 };
  const r = C.treinGebruik(w2, 2);
  ok(r.gedaan === true && !T.roleOf(t2.crew, 2), 'een late gast stapt niet in tijdens een dienst');
  ok(b.some((m) => m.slot === 2 && m.tekst === C.TREIN_TEKST.dienst), 'met de melding dat de dienst bezig is');
  // de echte dienstvlag staat op de trein (machinist.js), niet alleen op de testcrew
  t2.crew.service = false; t2.service = true;
  const rv = C.treinGebruik(w2, 2);
  ok(rv.gedaan === true && !T.roleOf(t2.crew, 2), 'de dienstvlag op de trein weigert de late gast ook');
  t2.service = false;

  // --- de gast valt weg: hij gaat uit de crew en staat naast de wagen
  t2.crew.service = false;
  ok(C.treinGebruik(w2, 2).gedaan === true && T.roleOf(t2.crew, 2) === 'passagier', 'zonder dienst stapt hij wel in');
  ok(w2.coopFigures[2].coopTrein === true, 'de figuur hangt aan de wagen');
  C.treinTick(w2);
  const p2 = C.lichaamPlek(w2, 2);
  ok(p2 && Math.hypot(w2.coopFigures[2].x - p2.x, w2.coopFigures[2].y - p2.y) < 1e-9, 'de figuur staat op zijn eigen wagen');
  ok(C.treinUit(w2, 2) === true && !T.roleOf(t2.crew, 2), 'de gast valt weg: uit de crew');
  ok(w2.coopFigures[2].coopTrein === false, 'en zijn figuur staat weer naast de wagen');
  ok(T.roleOf(t2.crew, 0) === 'machinist' && T.roleOf(t2.crew, 1) === 'conducteur', 'de anderen blijven aan boord');
}

// --- de trein zelf: een meerijdende gast wordt niet uit de wagen geduwd (gastTreinContact en resolveContacts)
const route = { name: 'proef', train: 'gtw', pts: Array.from({ length: 101 }, (_, i) => [i * 10, 0]), stops: [{ s: 100, name: 'A' }, { s: 500, name: 'B' }, { s: 900, name: 'C' }], crossings: [] };
const R = await import('../game/js/railway.js?cooptrein');
const rw = {
  map: { railRoutes: [route], railLifts: [], levelCrossings: [], meta: { bounds: [[0, -200], [1000, 200]] }, roadsNear: () => [] },
  vehicles: [], pedestrians: [], player: { x: 2000, y: 2000, gz: 0, z: 0, radius: 0.35 }, companion: null,
  time: 0, clock: 10, money: 200, wanted: 0, input: { isDown: () => false, wasPressed: () => false, consume() {}, reset() {} },
  onRespawn: [], audioEvents: [], particles: [], addMessage() {}, health: 100, armor: 0,
};
R.initRailway(rw);
const rt = R.getTrains()[0];
rt.state = 'run'; rt.v = 12; rt.dir = 1; rt.c = 300; rt.target = 2;
R.placeTrain(rt);
rt.gastWeg = false; // een gast speelt geen dienstregeling: de wagens staan waar de host ze heeft
const car = rt.cars[1];
const gp = rw.player;
gp.x = car.x; gp.y = car.y; gp.gz = car.z || 0; gp.z = 0;
rw.coopTrein = { aan: true, rol: 'passagier' };
ok(R.gastTreinContact(rw) === 0, 'gastTreinContact laat een meerijdende gast staan');
ok(Math.abs(gp.x - car.x) < 1e-9 && Math.abs(gp.y - car.y) < 1e-9, 'en hij staat nog op dezelfde plek');
rw.coopTrein = null;
ok(R.gastTreinContact(rw) > 0, 'zonder de crew duwt de trein hem wel opzij');

// resolveContacts (de host): een figuur met coopTrein blijft staan
rt.state = 'dwell'; rt.timer = 1e9; rt.v = 0; rt.target = 1; rt.c = 500;
R.placeTrain(rt);
const hc = rt.cars[0];
rw.player.x = 2000; rw.player.y = 2000;
rw.coopFigures = { 1: { slot: 1, x: hc.x, y: hc.y, gz: hc.z || 0, z: 0, radius: 0.35, state: 'ok', vx: 0, vy: 0, water: false, coopTrein: true } };
rw.time += 1 / 60;
R.updateRailway(1 / 60, rw);
ok(Math.abs(rw.coopFigures[1].x - hc.x) < 1e-9 && Math.abs(rw.coopFigures[1].y - hc.y) < 1e-9, 'resolveContacts laat een crew-passagier staan');
rw.coopFigures[1].coopTrein = false;
rw.time += 1 / 60;
R.updateRailway(1 / 60, rw);
ok(Math.hypot(rw.coopFigures[1].x - hc.x, rw.coopFigures[1].y - hc.y) > 0.5, 'zonder de crew duwt de wagen hem weg');

// --- O en K van de conducteur (#492): de host zet een vlag voor machinist.js en traindrive.js; een passagier mag het niet
{
  const b = [], w3 = newWorld(b), t3 = newTrein();
  w3.trainDriving = t3; w3.coopNet = { role: 'host' };
  t3.crew = T.newCrew(); T.board(t3.crew, 0); T.board(t3.crew, 1, 'conducteur'); T.board(t3.crew, 2);
  ok(N.handleEvent(w3, { k: 'trein', a: 'deur' }, 1) === true && w3.coopTreinDeur === true, 'O van de conducteur zet de deurvlag');
  // machinist.js en traindrive.js nemen die vlag over als de gewone O en K (broncheck in coopgaten_test)
  ok(!w3.coopTreinWaak && N.handleEvent(w3, { k: 'trein', a: 'waak' }, 1) === true && w3.coopTreinWaak === true, 'K van de conducteur zet de waakvlag');
  w3.coopTreinDeur = false; w3.coopTreinWaak = false;
  ok(N.handleEvent(w3, { k: 'trein', a: 'deur' }, 2) === true && w3.coopTreinDeur === false, 'een passagier mag de deuren niet');
  ok(b.some((m) => m.slot === 2 && m.tekst === C.TREIN_TEKST.geenRol), 'en hoort waarom');
  ok(N.handleEvent(w3, { k: 'trein', a: 'waak' }, 2) === true && w3.coopTreinWaak === false, 'en de waakzaamheid ook niet');
  t3.crew.conducteur = null;
  ok(N.handleEvent(w3, { k: 'trein', a: 'deur' }, 2) === true && w3.coopTreinDeur === false, 'zonder conducteur mag een passagier het nog niet');
  ok(N.handleEvent(w3, { k: 'trein', a: 'deur' }, 0) === false, 'de gastheer stuurt zijn eigen O niet als bericht');
  ok(N.handleEvent(w3, { k: 'trein', a: 'onzin' }, 1) === false, 'een onbekende actie telt niet');
  w3.trainDriving = null;
  ok(N.handleEvent(w3, { k: 'trein', a: 'deur' }, 1) === false, 'zonder trein van de gastheer gebeurt er niets');
  ok(C.treinStop(w3, t3) === 1 && w3.coopTreinDeur === false && w3.coopTreinWaak === false, 'de dienst stopt: de vlaggen zijn leeg');
}

// --- de beloning per crewlid (#492): de gastheer houdt zijn bedrag, elk crewlid krijgt het volle bedrag en de XP
{
  const gedeeld = [];
  const crew = T.newCrew(); T.board(crew, 0); T.board(crew, 1, 'conducteur'); T.board(crew, 2);
  const w4 = { trainDriving: { crew }, money: 0, addMessage() {}, coopDeel: (bedrag, info) => { gedeeld.push({ bedrag, info }); return 2; } };
  const betaald = M.dienstBeloning(w4, 120, 40);
  ok(betaald > 0 && w4.money === betaald, 'de gastheer houdt zijn eigen loopbaanVerdien-bedrag');
  ok(gedeeld.length === 1, 'één coopDeel per dienst');
  ok(gedeeld[0].bedrag === betaald, 'met het bedrag dat de gastheer kreeg');
  ok(gedeeld[0].info.vak === 'trein' && gedeeld[0].info.xp === 40 && gedeeld[0].info.basis === G.metGroepsbonus(120, 3), 'met het vak, de XP en het basisbedrag met groepsbonus');
  ok(JSON.stringify(gedeeld[0].info.slots) === '[1,2]', 'alleen de crew, zonder de gastheer', JSON.stringify(gedeeld[0].info.slots));
  ok(!gedeeld[0].info.slots.includes(0), 'de gastheer zit niet in de lijst');
  // zonder crew deelt hij niets; een gast die niet meereden heeft, komt er niet in
  const w5 = { trainDriving: { crew: null }, money: 0, addMessage() {}, coopDeel: () => { throw new Error('geen betaling zonder crew'); } };
  ok(M.dienstBeloning(w5, 120, 40) > 0 && w5.money > 0, 'zonder crew betaalt de gastheer alleen zichzelf');
}

// --- de echte sessie: de conducteur krijgt het volle bedrag, een gast buiten de crew niets (#492)
{
  const mkWorld = (extra = {}) => ({
    player: { x: 0, y: 0, angle: 0, character: 'tammo', vx: 0, vy: 0 }, companion: { x: 1, y: 1, angle: 0, character: 'anita' },
    coop: { local: true }, money: 0, wanted: 0, camYaw: 0, time: 0, clock: 12, messages: [], addMessage(m) { this.messages.push(m); },
    input: { wasPressed: () => false, isDown: () => false, axis: () => [0, 0] }, ...extra,
  });
  const INFO = N.handshakeInfo({ tiles: 'abc', story: 'oud' });
  const hw = mkWorld();
  N.startHost(hw, INFO, { seed: 5, max: 4 });
  const link = createLink({ latency: 0.02, jitter: 0, loss: 0, seed: 3 });
  N.addGuest(hw, link.a);
  const gw = mkWorld({ player: { x: 0, y: 0, angle: 0, character: 'anita', vx: 0, vy: 0 }, companion: { x: 1, y: 1, angle: 0, character: 'tammo' } });
  N.startClient(gw, link.b, INFO);
  const step = (secs) => { for (let k = 0; k < Math.round(60 * secs); k++) { N.tickCoopNet(hw, 1 / 60); if (gw.coopNet) N.tickCoopNet(gw, 1 / 60); link.advance(1 / 60); gw.time += 1 / 60; hw.time += 1 / 60; } };
  step(3);
  const crew = T.newCrew(); T.board(crew, 0); T.board(crew, 1, 'conducteur');
  hw.trainDriving = { state: 'player', crew };
  // de O en K van de conducteur gaan echt over de lijn naar de gastheer (#492)
  hw.coopTreinDeur = false; hw.coopTreinWaak = false;
  N.gastTrein(gw, 'deur');
  step(1);
  ok(hw.coopTreinDeur === true, 'de O van de conducteur komt bij de gastheer aan');
  N.gastTrein(gw, 'waak');
  step(1);
  ok(hw.coopTreinWaak === true, 'de K van de conducteur ook');
  hw.coopTreinDeur = false; hw.coopTreinWaak = false;
  const betaald = M.dienstBeloning(hw, 120, 40);
  step(1);
  ok(betaald > 0 && hw.money === betaald, 'de gastheer verdient de dienst');
  ok(gw.money === betaald && gw.coopVerdiend === betaald, 'de conducteur krijgt het volle bedrag in zijn eigen geld', `${gw.money} / ${betaald}`);
  const voor = gw.money;
  T.leave(crew, 1); // hij stapt uit: geen crewlid meer
  M.dienstBeloning(hw, 120, 0);
  step(1);
  ok(gw.money === voor, 'wie niet in de crew zit krijgt niets');
  ok(hw.money > betaald, 'de gastheer houdt zijn eigen bedrag');
  N.stopCoopNet(hw);
}

// --- de conducteur loopt en controleert (#492): T, WASD, E bij een zittende reiziger, vijf per ronde
{
  const cfg = {
    label: 'GTW', height: 3.2, front: 'gtw', doubleDeck: false,
    segments: [{ kind: 'car', len: 17, cab: 1 }, { kind: 'car', len: 17, cab: -1 }],
  };
  const trein = () => ({
    state: 'player', v: 0, dir: 1, c: 40, route: {}, cfg, halfLen: 26,
    cars: [
      { x: 0, y: 0, angle: 0, len: 17, z: 0, seg: cfg.segments[0] },
      { x: -18.5, y: 0, angle: 0, len: 17, z: 0, seg: cfg.segments[1] },
    ],
  });
  const nepInvoer = () => {
    const pressed = new Set(), down = new Set();
    return {
      mouse: { dx: 0, dy: 0, locked: false }, lookActive: () => false,
      wasPressed: (k) => pressed.has(k), isDown: (k) => down.has(k),
      consume: (k) => pressed.delete(k), pressed, down,
    };
  };
  const gt = trein();
  const gb = [], gw = newWorld(gb);
  gw.coopTrein = { aan: true, rol: 'conducteur', treinId: 0 };
  gw.input = nepInvoer();
  gw.money = 0;
  const zendingen = [];
  gw.coopTreinWalkMeld = (w, walk) => { zendingen.push(walk); return true; };
  C.zetTreinBron(() => ({ treinen: [gt], routes: [gt.route] }));
  LL.zetProfielVoorTest(LB.nieuwProfiel(), null); // het loon van de conducteur, nooit naar de echte opslag

  // T: de conducteur staat op en ziet de wagen van binnen
  gw.input.pressed.add('t');
  ok(C.gastTreinTik(gw, 1 / 60) === true, 'T opent de loopstand voor de conducteur');
  ok(gw.trainWalk && gw.trainWalk.car === 0 && gw.trainWalk.gast === true, 'hij staat in de eerste wagen');
  ok(L.canStand(L.trainLayout(cfg)[gw.trainWalk.car], gw.trainWalk.lx, gw.trainWalk.lz), 'op een plek waar je kunt staan');
  ok(gw.trainCam && gw.trainCam.inside === true && gw.trainCam.eye && gw.trainCam.eye.interior === true, 'de camera staat binnen in de trein');
  ok(gw.trainCam.model && gw.trainCam.model.len === 17 && gw.trainCam.eye.fov === 72, 'met het model van de wagen en dezelfde kijkhoek als de machinist');
  ok(gb.some((m) => m.tekst === C.TREIN_TEKST.lopen), 'en hij hoort wat hij kan doen');

  // lopen over het gangpad: het lichaam gaat mee en de positie gaat naar de gastheer
  const lx0 = gw.trainWalk.lx;
  gw.input.down.add('w');
  for (let k = 0; k < 20; k++) C.gastTreinTik(gw, 0.1);
  gw.input.down.delete('w');
  ok(gw.trainWalk.lx > lx0 + 1, 'W loopt naar voren door het gangpad', (gw.trainWalk.lx - lx0).toFixed(2));
  ok(gw.trainWalk.lz === 0 && L.canStand(L.trainLayout(cfg)[0], gw.trainWalk.lx, gw.trainWalk.lz), 'en blijft in het gangpad');
  const eigen = L.carPoint(gt.cars[0], gw.trainWalk.lx, gw.trainWalk.lz);
  ok(Math.hypot(gw.player.x - eigen.x, gw.player.y - eigen.y) < 1e-9, 'het eigen lichaam staat op de vloer van de wagen');
  ok(zendingen.some((z) => z && z.car === 0 && Number.isFinite(z.lx)), 'de looppositie gaat naar de gastheer');
  ok(gw.trainCam.eye.position.z > 1.5, 'de ogen zitten boven de vloer', String(gw.trainCam.eye.position.z));

  // vijf reizigers controleren: elk een antwoord, de teller loopt, de vijfde betaalt één keer
  const cl = L.trainLayout(cfg)[0];
  const pax = L.passengers(cl, C.reizigerSeed(gt, 0)).seated;
  ok(pax.length >= 6, 'er zitten genoeg reizigers in de wagen', String(pax.length));
  const loon = LL.loopbaanLoon('trein', 45);
  for (let i = 0; i < 5; i++) {
    gw.trainWalk.lx = pax[i].x; gw.trainWalk.lz = pax[i].z;
    gw.input.pressed.add('e');
    C.gastTreinTik(gw, 1 / 60);
  }
  ok(gw.money === loon, 'na vijf reizigers volgt het loon in zijn eigen geld', `${gw.money} / ${loon}`);
  ok(gw.trainControle.rondes === 1, 'de ronde is geteld');
  ok(gb.some((m) => /^Treincontrole klaar: €/.test(m.tekst)), 'met een melding van het loon');
  // een zesde reiziger betaalt niet meteen opnieuw: eerst de rust
  gw.trainWalk.lx = pax[5].x; gw.trainWalk.lz = pax[5].z;
  gw.input.pressed.add('e');
  C.gastTreinTik(gw, 1 / 60);
  ok(gw.money === loon, 'de zesde controle betaalt niet nog eens');
  ok(gw.trainControle.n === 0, 'binnen de rust begint de volgende ronde niet');
  ok(gb.some((m) => m.tekst === C.TREIN_TEKST.rust), 'met de melding van de rust');
  // kwaliteitsronde 0.70: naar een andere wagen lopen omzeilt de rust niet (de ronde hoort bij de trein, niet bij de wagen)
  if (gt.cars.length > 1 && L.trainLayout(cfg)[1]) {
    const pax1 = L.passengers(L.trainLayout(cfg)[1], C.reizigerSeed(gt, 1)).seated;
    if (pax1.length) {
      gw.trainWalk.car = 1; gw.trainWalk.lx = pax1[0].x; gw.trainWalk.lz = pax1[0].z;
      gw.input.pressed.add('e');
      C.gastTreinTik(gw, 1 / 60);
      ok(gw.money === loon && gw.trainControle.n === 0, 'een andere wagen begint geen nieuwe ronde binnen de rust');
      gw.trainWalk.car = 0; gw.trainWalk.lx = pax[5].x; gw.trainWalk.lz = pax[5].z;
    }
  }
  gw.time = TC.CONTROLE_RUST_S + 1;
  gw.input.pressed.add('e');
  C.gastTreinTik(gw, 1 / 60);
  ok(gw.trainControle.n === 1, 'na de rust telt de volgende ronde vanaf één');

  // een passagier loopt niet en controleert niet
  gw.coopTrein.rol = 'passagier';
  ok(C.gastControleer(gw) === false && gw.money === loon, 'een passagier controleert geen kaartjes');
  C.gastWalkStop(gw, true);
  gw.input.pressed.add('t');
  ok(C.gastTreinTik(gw, 1 / 60) === false && !gw.trainWalk, 'en opent met T geen loopstand');
  ok(gb.some((m) => m.tekst === C.TREIN_TEKST.geenConducteur), 'met de melding dat alleen de conducteur dat doet');

  // T nog eens: terug op zijn plek; de gastheer hoort dat de walkstand weg is
  gw.coopTrein.rol = 'conducteur';
  gw.input.pressed.add('t');
  C.gastTreinTik(gw, 1 / 60);
  ok(gw.trainWalk && gw.trainCam && gw.trainCam.inside, 'de conducteur loopt weer');
  zendingen.length = 0;
  gw.input.pressed.add('t');
  C.gastTreinTik(gw, 1 / 60);
  ok(!gw.trainWalk && gw.trainCam && gw.trainCam.inside === true && gw.trainCam.gast === true, 'T nog eens: terug op zijn plek, met de camera van zijn plek (F4e)');
  ok(zendingen.length === 1 && zendingen[0] === null, 'de gastheer hoort dat de looppositie weg is');
  ok(gb.some((m) => m.tekst === C.TREIN_TEKST.stoppen), 'met een melding');

  // uitstappen of wegvallen: het trein-bericht zet de walkstand uit
  gw.input.pressed.add('t');
  C.gastTreinTik(gw, 1 / 60);
  gw.coopNet = { role: 'client' };
  ok(N.handleEvent(gw, { k: 'trein', aan: false }, 0) === true, 'de gastheer meldt dat hij uitstapt');
  ok(!gw.coopTrein && !gw.trainWalk && !gw.trainCam, 'wegvallen of uitstappen ruimt de walkstand en de camera op');

  // de gastheer ziet de conducteur in de juiste wagen
  const ht = trein();
  const hb = [], hw = newWorld(hb);
  hw.trainDriving = ht; hw.coopNet = { role: 'host' };
  ht.crew = T.newCrew(); T.board(ht.crew, 0); T.board(ht.crew, 1, 'conducteur');
  ok(N.handleEvent(hw, { k: 'trein', a: 'walk', car: 1, lx: 0.2, lz: 0.1, yaw: 1.2 }, 1) === true, 'de looppositie komt bij de gastheer aan');
  C.treinTick(hw);
  const hp = L.carPoint(ht.cars[1], 0.2, 0.1);
  ok(Math.hypot(hw.coopFigures[1].x - hp.x, hw.coopFigures[1].y - hp.y) < 1e-9, 'het lichaam staat in de wagen uit het bericht');
  ok(Math.abs(hw.coopFigures[1].angle - (ht.cars[1].angle + 1.2)) < 1e-9, 'met de kijkrichting van de conducteur');
  ok(hw.coopFigures[1].coopTrein === true, 'en hangt aan de trein');
  ok(N.handleEvent(hw, { k: 'trein', a: 'walk', car: 1, lx: 99, lz: 99, yaw: 0 }, 1) === true, 'een ongeldige plek wordt ontvangen');
  ok(hw.coopTreinWalk[1].lx === 0.2, 'maar niet overgenomen');
  ok(N.handleEvent(hw, { k: 'trein', a: 'walk', weg: 1 }, 1) === true && !hw.coopTreinWalk[1], 'de gastheer ruimt de looppositie op');
  ok(N.handleEvent(hw, { k: 'trein', a: 'walk', car: 0, lx: -2, lz: 0, yaw: 0 }, 2) === false, 'wie niet in de crew zit krijgt geen plek');
  C.treinUit(hw, 1, ht);
  ok(!hw.coopTreinWalk || !hw.coopTreinWalk[1], 'uitstappen ruimt de looppositie op');
  C.zetTreinBron(null);
  LL.zetProfielVoorTest(null, null);
}

// --- F4e (#1460): de gast staat in het gangpad op de vloer van zijn wagen, en heeft een camera binnen (of met C buiten)
{
  const TI = await import('../game/js/treininterieur.js');
  const cfg = { label: 'GTW', height: 3.2, front: 'gtw', doubleDeck: false, segments: [{ kind: 'car', len: 17, cab: 1 }, { kind: 'car', len: 17, cab: -1 }] };
  const hoek = 0.7;
  const maakTrein = () => ({
    state: 'player', v: 0, dir: 1, cab: 1, c: 40, route: {}, cfg, halfLen: 26,
    cars: [
      { x: 100, y: 50, angle: hoek, len: 17, z: 2, seg: cfg.segments[0] },
      { x: 100 - Math.cos(hoek) * 18.5, y: 50 - Math.sin(hoek) * 18.5, angle: hoek, len: 17, z: 2, seg: cfg.segments[1] },
    ],
  });
  const lay = L.trainLayout(cfg);
  // in het wagenframe: langs (lx) en dwars (lz) ten opzichte van het midden van wagen i
  const lokaal = (t, i, x, y) => { const car = t.cars[i], dx = x - car.x, dy = y - car.y, c = Math.cos(car.angle), sn = Math.sin(car.angle); return { lx: dx * c + dy * sn, lz: -dx * sn + dy * c }; };

  // de gastheer: de figuur van de gast staat in het gangpad van de coupé, op de vloer en niet op de grond onder de wagen
  const ht = maakTrein(), hb = [], hw = newWorld(hb);
  hw.trainDriving = ht; hw.map = { escapeBuilding: (x, y) => [x, y] };
  hw.coopFigures[1].x = ht.cars[0].x + 3; hw.coopFigures[1].y = ht.cars[0].y;
  hw.coopFigures[2] = { slot: 2, x: ht.cars[1].x + 3, y: ht.cars[1].y, gz: 0, z: 0, vx: 0, vy: 0 };
  ok(C.treinGebruik(hw, 1).gedaan && C.treinGebruik(hw, 2).gedaan, 'twee gasten stappen in');
  C.treinTick(hw);
  for (const slot of [1, 2]) {
    const fig = hw.coopFigures[slot], sta = C.staPlek(ht, slot), cl = lay[sta.car];
    const loc = lokaal(ht, sta.car, fig.x, fig.y);
    ok(sta.car === slot - 1, `gast ${slot} staat in wagen ${slot}`, String(sta.car));
    ok(L.canStand(cl, loc.lx, loc.lz) && Math.abs(loc.lz) < 1e-6, `gast ${slot} staat in het gangpad, waar je kunt staan`, `${loc.lx.toFixed(2)},${loc.lz.toFixed(2)}`);
    ok(loc.lx > cl.saloon[0] && loc.lx < cl.saloon[1], `gast ${slot} staat in de coupé, niet in de cabine`, loc.lx.toFixed(2));
    ok(fig.gz === 2 && Math.abs(fig.z - cl.floorY) < 1e-9, `gast ${slot} staat op de vloer van de wagen (z met het snapshot mee)`, `gz ${fig.gz} z ${fig.z}`);
    const zit = L.passengers(cl, C.reizigerSeed(ht, sta.car), 0.55);
    ok([...zit.seated, ...zit.standing].every((q) => Math.hypot(q.x - loc.lx, q.z - loc.lz) > 0.5), `gast ${slot} staat niet in een reiziger`);
  }
  // stepFigures zet z van de figuur op zijn sprong (0); treinTick zet hem weer op de vloer, vóór het volgende snapshot
  N.stepFigures(hw, 1 / 60);
  C.treinTick(hw);
  ok(Math.abs(hw.coopFigures[1].z - lay[0].floorY) < 1e-9, 'na een tik van de figuren staat hij weer op de vloer');
  ht.v = 0; C.treinGebruik(hw, 1);
  ok(hw.coopFigures[1].z === 0 && hw.coopFigures[1].coopTrein === false, 'uitgestapt staat hij weer op de grond');

  // de gast zelf: binnen in zijn wagen, op ooghoogte, recht door het gangpad naar de kop
  const gt = maakTrein(), gb = [], gw = newWorld(gb);
  gw.coopTrein = { aan: true, rol: 'conducteur', treinId: 0 };
  gw.coopNet = { role: 'client', session: { slot: 1 } };
  const pressed = new Set();
  gw.input = { mouse: { dx: 0, dy: 0, locked: false }, lookActive: () => false, wasPressed: (k) => pressed.has(k), isDown: () => false, consume: (k) => pressed.delete(k) };
  C.zetTreinBron(() => ({ treinen: [gt], routes: [gt.route] }));
  ok(C.gastTreinTik(gw, 1 / 60) === false, 'meerijden houdt E vrij voor uitstappen');
  const tc = gw.trainCam;
  ok(tc && tc.inside === true && tc.eye && tc.eye.interior === true && tc.gast === true && tc.car === 0, 'de gast kijkt binnen vanuit zijn eigen wagen', JSON.stringify(tc && { inside: tc.inside, car: tc.car }));
  const oog = lokaal(gt, 0, tc.eye.position.x, tc.eye.position.y);
  ok(Math.abs(oog.lz) < L.AISLE && oog.lx > lay[0].saloon[0] && oog.lx < lay[0].saloon[1], 'het oog staat binnen de romp, in het gangpad', `${oog.lx.toFixed(2)},${oog.lz.toFixed(2)}`);
  ok(Math.abs(tc.eye.position.z - (2 + lay[0].floorY + 1.62)) < 1e-9, 'op ooghoogte boven de vloer', tc.eye.position.z.toFixed(2));
  const kijk = lokaal(gt, 0, tc.eye.lookAt.x, tc.eye.lookAt.y);
  ok(kijk.lx - oog.lx > 9 && Math.abs(kijk.lz - oog.lz) < 0.01, 'en kijkt door het gangpad naar de kop van de trein');
  ok(TI.wantedCars(gw, gt).includes(0), 'het binnenste van zijn wagen wordt gebouwd');
  // de muis draait de blik
  gw.input.lookActive = () => true; gw.input.mouse.dx = 400;
  C.gastTreinTik(gw, 1 / 60);
  gw.input.lookActive = () => false; gw.input.mouse.dx = 0;
  const kijk2 = lokaal(gt, 0, gw.trainCam.eye.lookAt.x, gw.trainCam.eye.lookAt.y);
  ok(Math.abs(kijk2.lz - oog.lz) > 3, 'de muis draait de blik naar het raam', kijk2.lz.toFixed(2));
  // de trein rijdt: de camera rijdt mee
  for (const car of gt.cars) { car.x += Math.cos(hoek) * 5; car.y += Math.sin(hoek) * 5; }
  gt.v = 12;
  C.gastTreinTik(gw, 1 / 60);
  const oog2 = lokaal(gt, 0, gw.trainCam.eye.position.x, gw.trainCam.eye.position.y);
  ok(Math.hypot(oog2.lx - oog.lx, oog2.lz - oog.lz) < 1e-6 && gw.trainCam.speed === 12, 'het oog rijdt mee met de wagen');
  // F4n (#1460): het snapshot zet het eigen lichaam 10 m achter de trein (de motorwagen); de gast staat toch op zijn plek en de camera blijft in zijn wagen
  {
    const lijf = gw.lokaalLichaam || gw.player, k0 = gt.cars[0];
    lijf.x = k0.x - Math.cos(hoek) * 10; lijf.y = k0.y - Math.sin(hoek) * 10;
    C.gastTreinTik(gw, 1 / 60);
    const sta = C.staPlek(gt, 1), at = L.carPoint(gt.cars[sta.car], sta.lx, sta.lz);
    ok(Math.hypot(lijf.x - at.x, lijf.y - at.y) < 1e-6 && Math.abs(lijf.z - lay[sta.car].floorY) < 1e-9, 'zittend staat het eigen lichaam elke frame op zijn plek in de wagen', `${(lijf.x - at.x).toFixed(2)},${(lijf.y - at.y).toFixed(2)}`);
    const oog3 = lokaal(gt, 0, gw.trainCam.eye.position.x, gw.trainCam.eye.position.y);
    ok(gw.trainCam.car === 0 && Math.hypot(oog3.lx - oog.lx, oog3.lz - oog.lz) < 1e-6, 'en de camera springt niet mee naar de wagen erachter');
    // daarna in dezelfde frame: het snapshot zet het lichaam terug en de trein rijdt nog 0,4 m; gastTreinNaNet zet beide op de getekende wagen
    lijf.x -= Math.cos(hoek) * 10; lijf.y -= Math.sin(hoek) * 10;
    for (const car of gt.cars) { car.x += Math.cos(hoek) * 0.4; car.y += Math.sin(hoek) * 0.4; }
    ok(C.gastTreinNaNet(gw) === true, 'na het snapshot loopt de correctie');
    const at2 = L.carPoint(gt.cars[sta.car], sta.lx, sta.lz), oog4 = lokaal(gt, 0, gw.trainCam.eye.position.x, gw.trainCam.eye.position.y);
    ok(Math.hypot(lijf.x - at2.x, lijf.y - at2.y) < 1e-6 && Math.hypot(oog4.lx - oog.lx, oog4.lz - oog.lz) < 1e-6, 'lichaam en oog staan op de wagen zoals hij getekend wordt', `${(lijf.x - at2.x).toFixed(2)} ${(oog4.lx - oog.lx).toFixed(2)}`);
    ok(C.gastTreinNaNet({ coopTrein: null }) === false, 'zonder trein doet de correctie niets');
  }
  // C: de volgcamera van buiten, zoals de machinist; nog eens C: weer binnen
  pressed.add('c');
  C.gastTreinTik(gw, 1 / 60);
  ok(!pressed.has('c') && gw.trainCam && gw.trainCam.inside === false && !gw.trainCam.eye, 'C kiest de camera van buiten');
  ok(gw.trainCam.z > 2 + 3.2 * 0.5 && Math.abs(gw.trainCam.angle - hoek) < 1e-9, 'boven de trein, met de richting van de kop', `${gw.trainCam.z} ${gw.trainCam.angle}`);
  pressed.add('c');
  C.gastTreinTik(gw, 1 / 60);
  ok(gw.trainCam.inside === true && gw.trainCam.eye, 'C nog eens: weer binnen');
  // F4n: een laat snapshot zet het lichaam in wagen 2; zittend hoort hij op zijn plek in wagen 1 (de gastheer zet hem daar ook, plekOpTrein)
  gw.coopTreinKijk.yaw = 0; gw.coopTreinKijk.pitch = 0;
  const in2 = L.carPoint(gt.cars[1], 1, 0); gw.player.x = in2.x; gw.player.y = in2.y;
  C.gastTreinTik(gw, 1 / 60);
  ok(gw.trainCam.car === 0 && TI.wantedCars(gw, gt).includes(0), 'een laat snapshot in wagen 2: de gast blijft vanuit zijn eigen wagen kijken');
  ok(C.gastWagen(gt, { x: gt.cars[0].x + 30, y: gt.cars[0].y + 30 }, 1) === C.staPlek(gt, 1).car, 'een lichaam naast de trein: de wagen uit zijn plek');
  // een trein met de cabine achteraan (cab -1): de eerste gast staat in de cabinewagen en kijkt naar die kop
  gt.cab = -1;
  ok(C.staPlek(gt, 1).car === 1 && C.staPlek(gt, 2).car === 0, 'cabine achteraan: gast 1 in de laatste wagen, gast 2 ervoor');
  C.gastTreinTik(gw, 1 / 60);
  const oog3 = lokaal(gt, 1, gw.trainCam.eye.position.x, gw.trainCam.eye.position.y), kijk3 = lokaal(gt, 1, gw.trainCam.eye.lookAt.x, gw.trainCam.eye.lookAt.y);
  ok(Math.abs(oog3.lz) < L.AISLE && Math.abs(oog3.lx) < 17 / 2, 'ook binnen zijn eigen wagen');
  ok(kijk3.lx < oog3.lx - 9, 'met de kop aan de andere kant');
  // zonder trein (de host is even weg) geen camera die ergens in de lucht hangt; uitstappen ruimt alles op
  C.zetTreinBron(() => ({ treinen: [], routes: [] })); gw.coopTreinTrein = null;
  C.gastTreinTik(gw, 1 / 60);
  ok(gw.trainCam === null, 'zonder trein geen treincamera');
  C.zetTreinBron(() => ({ treinen: [gt], routes: [gt.route] }));
  C.gastTreinTik(gw, 1 / 60);
  C.gastTreinWeg(gw);
  ok(gw.trainCam === null && gw.coopTreinKijk === null, 'uitstappen ruimt de camera en de blik op');
  C.zetTreinBron(null);
}

// F4n (#1460): op een lijn met meer treinen kiest de gast de trein die de snapshot van de gastheer volgt (gastVolgt), niet de
// eerste van de lijst; in een echte rit naar Zuidhorn sprong zijn camera anders naar een trein 17 km verderop
{
  const route = { name: 'lijn', len: 30000 };
  const ander = { route, state: 'dienst', c: 100, cars: [] }, eigen = { route, state: 'dienst', c: 17900, gastVolgt: true, cars: [] };
  const gw = { coopTrein: { aan: true, rol: 'passagier', treinId: 0 }, coopTreinTrein: null };
  C.zetTreinBron(() => ({ treinen: [ander, eigen], routes: [route] }));
  ok(C.gastTreinVan(gw) === eigen, 'de gast kiest de door de gastheer gestuurde trein (gastVolgt)');
  eigen.gastVolgt = false; // tussen twee snapshots even niet gemarkeerd: dan de laatst gekozen trein, niet de eerste van de lijn
  ok(C.gastTreinVan(gw) === eigen, 'zonder markering blijft de gast in zijn laatst gekozen trein');
  C.zetTreinBron(null);
}

// --- F4n (#1460): twee gasten in een echte stoptrein (rijtuig, motorwagen, rijtuig): gast 2 in het rijtuig erachter, niet in de
// korte motorwagen; een derde gast in hetzelfde gangpad als de eerste, een stuk verder; het vertrekbord gaat weg in de trein
{
  const R = await import('../game/js/railway.js');
  const cfg = R.TRAIN_TYPES.gtw, lay = L.trainLayout(cfg);
  const maak = (cab) => {
    const cars = []; let x = 0;
    for (const seg of cfg.segments) { cars.push({ x: x - seg.len / 2, y: 0, angle: 0, len: seg.len, z: 0, seg }); x -= seg.len + cfg.gap; }
    return { state: 'player', v: 0, dir: cab, cab, c: 40, route: {}, cfg, halfLen: 20, cars };
  };
  const t = maak(1);
  ok(lay[1].kind === 'power', 'de stoptrein heeft een motorwagen in het midden');
  ok(C.staPlek(t, 1).car === 0 && C.staPlek(t, 2).car === 2, 'gast 1 in het cabinerijtuig, gast 2 in het rijtuig erachter (niet de motorwagen)', `${C.staPlek(t, 1).car},${C.staPlek(t, 2).car}`);
  const tb = maak(-1);
  ok(C.staPlek(tb, 1).car === 2 && C.staPlek(tb, 2).car === 0, 'cabine achteraan: andersom');
  const p1 = C.staPlek(t, 1), p3 = C.staPlek(t, 3);
  ok(p3.car === p1.car && Math.abs(p3.lx - p1.lx) >= C.TREIN_RIJ_M - 1e-9 && L.canStand(lay[p3.car], p3.lx, p3.lz), 'gast 3 staat in hetzelfde gangpad, een stuk van gast 1', `${p1.lx.toFixed(2)} ${p3.lx.toFixed(2)}`);
  for (const slot of [1, 2, 3]) { const p = C.staPlek(t, slot); ok(p.lx > lay[p.car].saloon[0] && p.lx < lay[p.car].saloon[1], `gast ${slot} staat in de coupé`); }
  // de camera van gast 2 staat in zijn eigen rijtuig, op dezelfde plek als waar de gastheer de figuur zet
  const gw = newWorld([]);
  gw.coopTrein = { aan: true, rol: 'passagier', treinId: 0 }; gw.coopNet = { role: 'client', session: { slot: 2 } };
  gw.input = { mouse: { dx: 0, dy: 0, locked: false }, lookActive: () => false, wasPressed: () => false, isDown: () => false, consume: () => {} };
  const p2 = C.staPlek(t, 2), at = L.carPoint(t.cars[p2.car], p2.lx, p2.lz); gw.player.x = at.x; gw.player.y = at.y;
  C.zetTreinBron(() => ({ treinen: [t], routes: [t.route] }));
  C.gastTreinTik(gw, 1 / 60);
  ok(gw.trainCam && gw.trainCam.car === 2 && Math.hypot(gw.trainCam.eye.position.x - at.x, gw.trainCam.eye.position.y - at.y) < 1e-6, 'gast 2 kijkt vanaf zijn eigen plek in het rijtuig erachter');
  ok(C.gastRijdtMee(gw) === true && C.gastRijdtMee({ coopTrein: null }) === false && C.gastRijdtMee(null) === false, 'gastRijdtMee: alleen als de gast in de trein zit');
  C.zetTreinBron(null);
  const main = fs.readFileSync(new URL('../game/js/main.js', import.meta.url), 'utf8');
  // #1652: de gastlus is het systeemregister; de koppeling van updateStationLife in main.js geeft driving mee
  const gastLijn = main.split(/\r?\n/).find((r) => r.startsWith("bindSystem('gameplay', 'updateStationLife'"));
  ok(!!gastLijn && gastLijn.includes('driving: gastRijdtMee(w)'), 'het vertrekbord gaat weg als de gast in de trein meerijdt (main.js)');
}

console.log(`${n - fails}/${n} cooptrein ok`);
process.exit(fails ? 1 : 0);
