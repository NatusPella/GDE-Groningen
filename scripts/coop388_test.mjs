// Samen spelen, de playtest van 22-10 (#388), zonder Electron:
//   node scripts/coop388_test.mjs
// - de camera van een gast draait met de muis (hij draaide nooit: updateGameplay draait niet voor een gast)
// - de camera en besturing van een gast werken ook als wie het spel opende pauzeert of een menu opent, zonder sprong
// - een menu van de gast zelf zet alleen zijn eigen figuur stil, niet de wereld van wie het spel opende
// - niemand deelt een camera meer (het midden tussen twee spelers zette hem verder weg en scheef)
// - Tessa zat vast aan een harde lijn van 38 m (alleen terug lopen kon): nu dezelfde band als de andere spelers (80 m melding, 110 m terugzetten)
// - de pauze van wie het spel opende bevriest de gast niet meer
// - een gast gaat niet vanzelf mee als de gastheer instapt: hij leest wat hij moet doen en stapt met E in (#516: elke gast is een eigen figuur)
// - een gast kan op de kaart geen ritje of teleport doen (dat verplaatst alleen zijn eigen figuur)
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createLink } from '../game/js/net/memtransport.js';
import * as N from '../game/js/coopnet.js';
import { coopStep } from '../game/js/coopglue.js';
import { gastKijkHoek, MUIS_DRAAI_PER_PX } from '../game/js/coopgast.js';
import { LEASH_DIST } from '../game/js/coop.js';

let n = 0;
const t = (name, f) => { f(); n++; };
const bron = (p) => fs.readFileSync(new URL('../game/js/' + p, import.meta.url), 'utf8');
const INFO = N.handshakeInfo({ tiles: 'abc', story: 'oud' });
const toets = () => { const s = new Set(); return { s, wasPressed: (k) => s.delete(k), isDown: () => false, axis: () => [0, 0] }; };
const mkWorld = (extra = {}) => ({ player: { x: 0, y: 0, angle: 0, character: 'tammo', vx: 0, vy: 0 }, companion: { x: 1, y: 1, angle: 0, character: 'anita', vx: 0, vy: 0, radius: 0.4 }, coop: { local: true }, money: 0, wanted: 0, camYaw: 0, time: 0, clock: 12, messages: [], addMessage(m) { this.messages.push(m); }, input: toets(), ...extra });

// de host simuleert de figuren van de gasten in stepFigures; er is geen coopStep op de metgezel meer (#516)
function avond(gasten = 1) {
  const hw = mkWorld(), gs = [];
  N.startHost(hw, INFO, { seed: 5 });
  for (let i = 0; i < gasten; i++) {
    const link = createLink({ latency: 0.03, jitter: 0.01, loss: 0, seed: 11 + i * 7 });
    N.addGuest(hw, link.a);
    const gw = mkWorld({ player: { x: 0, y: 0, angle: 0, character: 'anita', vx: 0, vy: 0 }, companion: { x: 1, y: 1, angle: 0, character: 'tammo' } });
    N.startClient(gw, link.b, INFO, {});
    gs.push({ gw, link });
  }
  const step = (secs, f) => {
    for (let k = 0; k < Math.round(60 * secs); k++) {
      if (f) f(k);
      N.tickCoopNet(hw, 1 / 60);
      for (const g of gs) { if (g.gw.coopNet) N.tickCoopNet(g.gw, 1 / 60); g.link.advance(1 / 60); g.gw.time += 1 / 60; }
      hw.time += 1 / 60;
    }
  };
  return { hw, gs, step };
}
const aantal = (w, re) => w.messages.filter((m) => re.test(m)).length;

t('de camera van een gast draait met de muis: rechts is met de klok mee, links ertegen, rond de cirkel', () => {
  assert.ok(Math.abs(gastKijkHoek(0, 100) - 100 * MUIS_DRAAI_PER_PX) < 1e-12);
  assert.ok(gastKijkHoek(0, -100) < 0);
  assert.ok(Math.abs(gastKijkHoek(3.1, 100)) < Math.PI, 'blijft binnen -π..π');
  assert.equal(gastKijkHoek(1, 0), 1, 'zonder beweging blijft hij staan');
  assert.equal(gastKijkHoek(NaN, 10) > 0, true, 'een onbekende hoek breekt niets'); assert.equal(gastKijkHoek(0.5, NaN), 0.5); assert.equal(gastKijkHoek(0.5, 10, NaN) > 0.5, true);
  assert.ok(Math.abs(gastKijkHoek(0, 100, 0.3) - 100 * MUIS_DRAAI_PER_PX * 0.3) < 1e-12, 'ingezoomd draait hij langzamer');
  assert.match(bron('player.js'), new RegExp(`MOUSE_TURN_PER_PX = ${MUIS_DRAAI_PER_PX}`), 'dezelfde snelheid als op de grond in player.js');
  const l = bron('coopgastlokaal.js');
  assert.match(l, /world\.camYaw = gastKijkHoek\(/, 'updateGastLokaal draait voor een gast elke frame');
  assert.match(l, /lookActive/, 'alleen als de muis de camera bestuurt');
  assert.match(l, /!world\.cameraOverride/, 'niet tijdens een filmpje');
});

t('de camera en besturing van een gast werken ook als wie het spel opende pauzeert of een menu opent', () => {
  const s = avond(2); s.step(3);
  const tessa = s.gs[0].gw, c = s.hw.coopFigures[1];
  s.hw.paused = true; // het pauzemenu, de kaart of de winkel van de gastheer (updateGameplay staat bij hem stil)
  assert.equal(N.coopWereldDoorloop(s.hw, true), true, 'de wereld van de gastheer loopt door achter zijn menu');
  tessa.camYaw = Math.PI / 2; // de gast draaide zijn camera naar +y
  tessa.input.axis = () => [0, -1]; tessa.input.isDown = (k) => k === 'shift'; // vooruit, rennend
  const x0 = c.x, y0 = c.y;
  s.step(2);
  assert.ok(c.y - y0 > 5, 'vooruit is +y, zoals zijn camera kijkt: ' + (c.y - y0).toFixed(1));
  assert.ok(Math.abs(c.x - x0) < 0.5, 'hij loopt niet opzij: de kijkhoek van de gast stuurt de looprichting');
  assert.equal(tessa.camYaw, Math.PI / 2, 'de gastheer raakt de kijkhoek van de gast niet aan');
  assert.equal(tessa.coopCam, null, 'de gast heeft zijn eigen camera, ook achter het menu van de gastheer');
  // op zijn eigen scherm komt zijn lichaam mee met de simulatie van de gastheer: geen bevriezing
  assert.ok(Math.hypot(tessa.player.x - c.x, tessa.player.y - c.y) < 2.5, 'zijn eigen lichaam loopt mee in de snapshot');
  // een andere kijkhoek: dezelfde stick gaat de andere kant op (de camera is niet losgekoppeld)
  tessa.camYaw = -Math.PI / 2; const y1 = c.y;
  s.step(1);
  assert.ok(y1 - c.y > 2, 'de andere kijkhoek draait de looprichting om: ' + (y1 - c.y).toFixed(1));
  // de gastheer hervat: geen sprong in de kijkhoek van de gast
  s.hw.paused = false; s.step(0.5);
  assert.equal(tessa.camYaw, -Math.PI / 2, 'hervatten verandert de kijkhoek niet');
});

t('de camera van een gast springt niet: veel kleine muisstappen geven dezelfde hoek als een grote', () => {
  let a = 0;
  for (let i = 0; i < 800; i++) { const b = gastKijkHoek(a, 1); assert.ok(Math.abs(b - a) < 0.01, 'geen sprong per stap'); a = b; }
  const groot = gastKijkHoek(0, 800);
  assert.ok(Math.abs(Math.atan2(Math.sin(a - groot), Math.cos(a - groot))) < 1e-9, 'dezelfde hoek na 800 kleine stappen');
  // over de naad van -π naar π geen sprong: de hoek loopt door, ook al staat hij daarna als -π + 0,01
  const voor = Math.PI - 0.001, r = gastKijkHoek(voor, 5);
  assert.ok(Math.abs(r) <= Math.PI, 'de hoek blijft binnen -π..π');
  assert.ok(Math.abs(Math.atan2(Math.sin(r - voor), Math.cos(r - voor)) - 5 * MUIS_DRAAI_PER_PX) < 1e-9, 'geen sprong van een hele cirkel');
  // een menu van de gastheer verandert de kijkhoek van de gast niet
  const s = avond(1); s.step(2);
  const g = s.gs[0].gw, hoek = g.camYaw;
  s.hw.paused = true; s.step(1);
  assert.equal(g.camYaw, hoek, 'pauzeren of een menu openen bij de gastheer zet de camera niet terug');
  // ook een terugzetting bij de groep (B, of te ver weg) draait zijn camera niet: de kijker blijft van de speler
  s.hw.paused = false; g.camYaw = 0.8;
  s.hw.player.x = 400; s.step(0.5);
  assert.equal(N.bijGroepGebaar(g), true); s.step(1);
  assert.ok(Math.hypot(s.hw.coopFigures[1].x - 400, s.hw.coopFigures[1].y - s.hw.player.y) < 5, 'hij staat weer bij de groep');
  assert.equal(g.camYaw, 0.8, 'geen sprong in de kijkhoek door het terugzetten');
});

t('niemand deelt een camera: ook Tessa en wie het spel opende hebben hun eigen', () => {
  assert.equal(N.CAMERA_DELEN, false);
  const s = avond(2); s.step(3);
  for (const w of [s.hw, ...s.gs.map((g) => g.gw)]) assert.equal(w.coopCam, null);
});

t('een gast kan verder dan 38 m: geen harde lijn; de band waarschuwt bij 80 m, zet hem bij 110 m terug en B brengt hem terug', () => {
  const s = avond(); s.step(3);
  const g = s.gs[0].gw, c = s.hw.coopFigures[1];
  assert.equal(s.hw.coop.leash, Infinity, 'de lijn staat uit in een sessie');
  s.hw.player.x = 0; s.hw.player.y = 0; c.x = 0; c.y = 0;
  g.input.axis = () => [0, -1]; // vooruit (camera yaw 0: wereld +x)
  g.input.isDown = (k) => k === 'shift'; // rennen: 5,6 m/s
  let max = 0;
  s.step(21, () => { max = Math.max(max, Math.hypot(c.x - s.hw.player.x, c.y - s.hw.player.y)); });
  assert.ok(max > LEASH_DIST * 2, 'hij loopt veel verder dan de oude 38 m: ' + max.toFixed(0));
  // (#516) plek 1 volgt nu dezelfde band als elke gast: waarschuwen bij 80 m, terugzetten bij 110 m.
  assert.ok(aantal(g, /Blijf bij de groep/) >= 1, 'de band waarschuwt bij 80 m');
  g.input.axis = () => [0, 0];
  s.step(8);
  assert.ok(Math.hypot(c.x - s.hw.player.x, c.y - s.hw.player.y) < 120, 'de band houdt hem binnen bereik: ' + c.x.toFixed(0));
  assert.equal(N.bijGroepGebaar(g), true); s.step(1);
  assert.ok(Math.hypot(c.x - s.hw.player.x, c.y - s.hw.player.y) < 5, 'B: weer bij de groep: ' + c.x);
  assert.ok(aantal(g, /Je staat weer bij de groep/) >= 1);
  // een sprong van de gastheer (snelreizen, teleport): de gast heeft dan een eigen focus en wordt niet meegehaald (#429)
  s.hw.player.x = 5000; s.hw.player.y = 0; s.step(1.2);
  assert.ok(Math.hypot(c.x - 5000, c.y) > 4000, 'de gast blijft waar hij is, niet meegehaald: ' + c.x);
  // lokaal (twee spelers op één scherm) houdt de oude lijn
  const lokaal = mkWorld({ coop: { local: true } }); lokaal.player.x = 0; lokaal.companion.x = 100; lokaal.companion.y = 0; lokaal.coop.remote = true; lokaal.coop.remoteInput = { mx: 0, my: 0, buttons: 0, yaw: 0 };
  coopStep(lokaal.companion, 1 / 60, lokaal, () => {}); assert.ok(lokaal.companion.x <= LEASH_DIST + 0.01, 'zonder sessie: de oude lijn');
});

t('de pauze van wie het spel opende bevriest de gasten niet: ze lopen door; het wachtscherm bij wegvallen pauzeert wel', () => {
  const s = avond(2); s.step(3);
  const [tessa, bram] = s.gs.map((g) => g.gw), c = s.hw.coopFigures[1], f = s.hw.coopFigures[2];
  tessa.input.axis = () => [0, -1]; bram.input.axis = () => [0, -1];
  s.hw.paused = true; // pauzemenu, kaart of winkel van de gastheer (updateGameplay staat stil)
  const c0 = c.x, f0 = f.x;
  s.step(2);
  assert.ok(c.x - c0 > 5, 'Tessa loopt door: ' + (c.x - c0).toFixed(1)); assert.ok(f.x - f0 > 5, 'en de derde speler ook');
  s.hw.coopHold = true; const c1 = c.x; s.step(1);
  assert.ok(Math.abs(c.x - c1) < 0.5, 'bij het wachtscherm wacht iedereen');
  s.hw.coopHold = false; s.hw.paused = false;
  tessa.input.axis = () => [0, 0]; s.step(1);
  assert.equal(N.stapMetgezelInPauze(s.hw, 1 / 60), false, 'zonder pauze doet de functie niets (updateGameplay stapt haar)');
  s.hw.paused = true; s.hw.coopDoorloopNu = true; assert.equal(N.stapMetgezelInPauze(s.hw, 1 / 60), false, 'loopt de wereld al door achter het menu, dan stapt updateGameplay haar (geen dubbele stap)'); s.hw.coopDoorloopNu = false;
  const c2 = { ...c }; s.hw.paused = true; s.hw.coopFigures[1].state = 'dead'; assert.equal(N.stapMetgezelInPauze(s.hw, 1 / 60), false, 'de functie is voor de computermetgezel, niet voor een gast (#516)'); assert.equal(c.x, c2.x, 'de gastfiguur blijft liggen');
});

t('een menu van de gast zelf zet alleen zijn eigen figuur stil, niet de wereld van wie het spel opende', () => {
  const s = avond(2); s.step(3);
  const [tessa, bram] = s.gs.map((g) => g.gw), c = s.hw.coopFigures[1], f = s.hw.coopFigures[2];
  // niemand zet de pauze van de een op de ander: world.paused komt alleen uit het eigen scherm (main.js)
  for (const bestand of fs.readdirSync(new URL('../game/js/', import.meta.url)).filter((b) => b.startsWith('coop') && b.endsWith('.js'))) {
    assert.doesNotMatch(bron(bestand), /world\.paused\s*=/, bestand + ' zet de pauze van de gastheer niet op de gast');
  }
  tessa.input.axis = () => [0, -1]; bram.input.axis = () => [0, -1];
  tessa.paused = true; // zijn eigen pauzemenu, kaart of winkel (main.js zet world.paused)
  const c0 = c.x, f0 = f.x;
  s.step(2);
  assert.ok(Math.abs(c.x - c0) < 0.5, 'zijn eigen figuur staat stil: ' + (c.x - c0).toFixed(2));
  assert.ok(f.x - f0 > 5, 'de andere gast loopt door: ' + (f.x - f0).toFixed(1));
  assert.ok(!s.hw.paused, 'de wereld van de gastheer staat niet stil van het menu van de gast');
  tessa.paused = false; const c1 = c.x;
  s.step(1);
  assert.ok(c.x - c1 > 2, 'na zijn menu loopt hij gewoon weer: ' + (c.x - c1).toFixed(1));
});

t('de gastheer stapt in: de gast gaat niet vanzelf mee en leest wat hij moet doen; de band houdt hem bij de groep', () => {
  const s = avond(); s.step(3);
  const g = s.gs[0].gw, c = s.hw.coopFigures[1];
  const auto = { id: 7, x: 3, y: 0, angle: 0, speed: 0, halfWid: 1, model: { len: 4 } };
  s.hw.vehicles = [auto]; s.hw.player.inVehicle = auto; s.hw.player.x = 3; s.step(1);
  assert.equal(aantal(g, /Tammo zit in een voertuig\. Druk bij het voertuig op {E} om mee te rijden\./), 1, 'één melding, voor de gast');
  assert.equal(c.inVeh, undefined, 'hij zit er niet vanzelf in'); // (#516) de gast is een figuur met inVeh
  s.step(2); assert.equal(aantal(g, /zit in een voertuig/), 1, 'niet steeds opnieuw');
  s.hw.player.inVehicle = null; s.step(0.5); s.hw.player.inVehicle = auto; s.step(0.5);
  assert.equal(aantal(g, /zit in een voertuig/), 2, 'wel bij een volgende keer instappen');
  // de host rijdt snel: de gast stapt niet vanzelf in en wordt niet door de snelheid van de host teruggezet (#429)
  auto.speed = 20; c.x = -60; c.y = 0;
  s.step(6, () => { auto.x += 20 / 60; s.hw.player.x = auto.x; });
  assert.ok(!c.inVeh, 'niet vanzelf in het voertuig'); assert.notEqual(auto.passenger, 'companion');
  assert.ok(Math.abs(c.x + 60) < 5, 'de gast wordt niet teruggezet door de snelheid van de host: ' + c.x.toFixed(1));
  // ook als de host ver wegrijdt houdt de gast zijn eigen focus (#429); niets zet hem terug door de snelheid van de host
  auto.x = 300; s.hw.player.x = 300; s.step(6, () => { auto.x += 20 / 60; s.hw.player.x = auto.x; });
  assert.ok(!c.inVeh, 'niet vanzelf in het voertuig');
  assert.ok(Math.abs(c.x + 60) < 5, 'de gast blijft los staan: ' + c.x.toFixed(1));
  c.x = 300; c.y = 0; auto.x = 500; s.hw.player.x = 500; auto.speed = 0;
  // niet geschikt (helikopter): hij blijft met zijn eigen focus staan, niet aan boord
  const heli = { id: 8, x: 500, y: 0, angle: 0, speed: 0, isHeli: true }; c.inVeh = null; auto.passenger = null; s.hw.player.inVehicle = heli; s.hw.player.x = 500; c.x = 300; c.y = 0;
  s.step(4.5); assert.equal(c.inVeh, null, 'niet in een helikopter'); assert.ok(Math.hypot(c.x - 500, c.y) > 100, 'hij loopt los (eigen focus, #429)');
  const c1 = bron('companion.js');
  // (#516) de oude E-tak voor plek 1 bestaat niet meer; de metgezel is de computermetgezel en krijgt geen gastinvoer.
  assert.doesNotMatch(c1, /coopGastGebruik\(/, 'companion.js: geen oude E-tak voor plek 1');
  assert.match(c1, /world\.coop && !world\.coop\.remote/, 'companion.js: alleen de computermetgezel loopt op invoer');
  assert.match(bron('coopnet.js'), /return figGebruik\(world, van\)/, 'E van een gast gaat naar zijn eigen figuur');
});

t('een gast teleporteert op de kaart via reisVerzoek (gratis, golf12 #1563); alleen zonder sessie blijft Alleen eigen spel', () => {
  const m = bron('mapview.js');
  assert.ok(m.includes('reisVerzoek(world, target, 0)'), 'de teleport van een gast loopt via de host');
  assert.equal((m.match(/ALLEEN_EIGEN_SPEL, 3/g) || []).length, 1, 'de melding alleen als het verzoek niet kan');
});

console.log(`coop388_test: ${n}/${n} ok`);
