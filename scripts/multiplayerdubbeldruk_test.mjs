// De dubbele druk bij vertraging (F3w, #1460): een gast drukt E (of O), ziet het gevolg door de vertraging van het net nog niet en
// drukt nog eens. Die tweede druk komt bij de gastheer aan als het al gebeurd is. Hij mag de actie niet terugdraaien (instappen en
// meteen weer uitstappen, de deuren open en meteen weer dicht) en ook niet de volgende stap doen (na het laden of het laatste kaartje
// meteen uitstappen). Elke wisselactie gaat over memtransport met 400 ms vertraging en een tweede druk na 0,7 s, zoals de testbank en
// een speler doen. Na de dempingstijd (coopgast.js INSTAP_DEMPING_S plus de rtt) is een druk weer een nieuwe druk.
//   node scripts/multiplayerdubbeldruk_test.mjs
import './node3d.mjs';
import assert from 'node:assert/strict';

const opslagSchrijfsels = [];
{
  const mem = globalThis.localStorage, schrijf = mem.setItem.bind(mem);
  mem.setItem = (k, v) => { if (/^gde-(save-v1|settings|prestaties-v1)/.test(String(k))) { opslagSchrijfsels.push(String(k)); return; } schrijf(k, v); };
}

const { Player } = await import('../game/js/player.js'); // three.js: pas na de laadhaak van node3d.mjs
const V = await import('../game/js/vehicle.js');
const B = await import('../game/js/coopbestuur.js');
const N = await import('../game/js/coopnet.js');
const G = await import('../game/js/coopgast.js');
const T = await import('../game/js/treincoop.js');
const BUS = await import('../game/js/coopbus.js');
const { wachtend, nieuweHalte } = await import('../game/js/buscoop.js');
const { makeBediening } = await import('../game/js/busbestuur.js');
const { createLink } = await import('../game/js/net/memtransport.js');

let groepen = 0;
const t = (naam, f) => { f(); groepen++; console.log(`  ok  ${naam}`); };

function zetHaken() {
  B.zetBestuurHaken({
    vind: V.findEnterableVehicle, vindProp: null, rijProp: null, trekUit: null, misdaad: null,
    enter: (l, v, w) => Player.prototype.enterVehicle.call(l, v, w),
    exit: (l, map, w, th) => Player.prototype.exitVehicle.call(l, map, w, th),
    drive: (l, dt, inv, map, w) => Player.prototype.driveVehicle.call(l, dt, inv, map, w),
    stap: (l, v, map, uit) => Player.prototype.stapNaastDeur.call(l, v, map, uit),
  });
}
const sedan = (x, y, angle = 0) => new V.Vehicle(x, y, angle, V.TRAFFIC_MODELS().find((m) => m.name === 'sedan'));
const INFO = N.handshakeInfo({ tiles: 'abc', story: 'oud' });
const leegInvoer = () => ({ axis: () => [0, 0], isDown: () => false, wasPressed: () => false });
const VERTRAGING = 0.4; // s, één kant op: de gast ziet zijn druk pas na zo'n 0,8 s
const TWEEDE = 0.7;     // s tot de tweede druk: hij ziet nog niets

function sessie(vertraging = VERTRAGING) {
  zetHaken();
  const map = { buildingsNear: () => [], escapeBuilding: (x, y) => [x, y] };
  const host = {
    player: null, companion: null, coop: { local: true }, vehicles: [], pedestrians: [], wildlife: [], map,
    money: 0, wanted: 0, time: 0, clock: 12, paused: false, camYaw: 0, coopFigures: {}, messages: [], audioEvents: [], meldingen: [],
    addMessage(m) { this.messages.push(m); }, coopMeld(slot, m) { this.meldingen.push([slot, m]); },
  };
  host.player = new Player(0, 0, host); host.player.character = 'tammo';
  N.startHost(host, INFO, { seed: 5 });
  const link = createLink({ latency: vertraging, jitter: 0.02, seed: 7 });
  N.addGuest(host, link.a);
  const gw = {
    player: { x: 0, y: 0, angle: 0, character: 'anita', vx: 0, vy: 0, inVehicle: null }, companion: null,
    coop: { local: true }, coopFigures: {}, vehicles: [], pedestrians: [], money: 0, wanted: 0,
    time: 0, clock: 12, camYaw: 0, paused: false, messages: [], input: leegInvoer(), addMessage(m) { this.messages.push(m); },
  };
  N.startClient(gw, link.b, INFO, {});
  const s = { host, gw, map };
  s.stap = (secs) => {
    for (let k = 0; k < Math.round(60 * secs); k++) {
      N.tickCoopNet(host, 1 / 60); if (gw.coopNet) N.tickCoopNet(gw, 1 / 60);
      link.advance(1 / 60); host.time += 1 / 60; gw.time += 1 / 60;
    }
  };
  for (let k = 0; k < 900 && !(gw.coopNet && gw.coopNet.joined && host.coopFigures[1]); k++) s.stap(1 / 60);
  s.stap(3); // de rtt is gemeten
  s.figuur = () => host.coopFigures[1];
  s.demping = () => G.INSTAP_DEMPING_S + G.gastRtt(host, 1) + 0.2; // een bewuste druk later
  // E drukken, na 0,7 s nog eens (hij ziet nog niets), dan wachten tot alles binnen is
  s.dubbelE = (voor = () => {}, tweede = TWEEDE) => { N.gastGebruik(gw); s.stap(tweede); voor(); N.gastGebruik(gw); s.stap(2.5); };
  s.stop = () => { N.stopCoopNet(host); N.stopCoopNet(gw); };
  return s;
}

t('de rtt van de gast telt mee in de demping (400 ms vertraging)', () => {
  const s = sessie();
  const rtt = G.gastRtt(s.host, 1);
  assert.ok(rtt > 0.6 && rtt <= G.DEMPING_RTT_MAX_S, `rtt ${rtt}`);
  assert.equal(G.gastRtt(s.host, 9), 0, 'een onbekende plek: geen rtt');
  s.stop();
});

t('bestuurder: een dubbele E bij het instappen zet hem er niet weer uit (400 en 600 ms)', () => {
  for (const [vertraging, tweede] of [[VERTRAGING, TWEEDE], [0.6, 1.3]]) { // bij 600 ms ziet hij na 1,3 s nog niets: de oude rust van 1,2 s was te kort
    const s = sessie(vertraging), f = s.figuur(), v = sedan(f.x + 1.4, f.y); s.host.vehicles.push(v);
    s.dubbelE(() => assert.notEqual(s.gw.coopInVoertuig, true, 'bij de tweede E ziet de gast zijn instap nog niet'), tweede);
    assert.equal(v.coopBestuurder, 1, `hij bestuurt de auto nog (${vertraging * 1000} ms)`);
    assert.equal(s.figuur().inVeh, v);
    assert.equal(s.gw.coopInVoertuig, true, 'en ziet dat ook');
    s.stop();
  }
});

t('bestuurder: een dubbele E bij het uitstappen zet hem er niet weer in; daarna kan hij weer instappen', () => {
  const s = sessie(), f = s.figuur(), v = sedan(f.x + 1.4, f.y); s.host.vehicles.push(v);
  N.gastGebruik(s.gw); s.stap(s.demping());
  assert.equal(v.coopBestuurder, 1);
  v.speed = 0;
  s.dubbelE(() => assert.equal(s.gw.coopInVoertuig, true, 'bij de tweede E ziet de gast zijn uitstap nog niet'));
  assert.equal(v.coopBestuurder, null, 'hij staat buiten');
  assert.equal(s.figuur().inVeh, null);
  assert.equal(s.gw.coopInVoertuig, false);
  s.stap(s.demping());
  N.gastGebruik(s.gw); s.stap(2);
  assert.equal(v.coopBestuurder, 1, 'een bewuste E later: weer instappen');
  s.stop();
});

t('meerijden: een dubbele E bij het uitstappen zet hem er niet weer in', () => {
  const s = sessie(), hw = s.host, v = sedan(hw.player.x, hw.player.y + 2);
  hw.vehicles.push(v); hw.player.enterVehicle(v, hw); s.stap(0.3);
  const f = s.figuur(); f.x = v.x + 1.4; f.y = v.y; f.vx = 0; f.vy = 0;
  N.gastGebruik(s.gw); s.stap(s.demping());
  assert.equal(s.figuur().inVeh, v, 'hij rijdt mee');
  v.speed = 0;
  s.dubbelE(() => assert.equal(s.gw.coopInVoertuig, true, 'bij de tweede E ziet de gast zijn uitstap nog niet'));
  assert.equal(s.figuur().inVeh, null, 'hij staat buiten en blijft buiten');
  assert.equal(s.gw.coopInVoertuig, false);
  s.stop();
});

t('trein: een dubbele E bij het instappen en bij het uitstappen draait niets terug', () => {
  const s = sessie(), hw = s.host;
  const trein = { state: 'player', v: 0, dir: 1, cfg: { label: 'GTW', height: 3.2 }, halfLen: 26, cars: [{ x: 40, y: 0, angle: 0, len: 17, z: 0 }, { x: 21.5, y: 0, angle: 0, len: 17, z: 0 }] };
  hw.trainDriving = trein;
  const f = s.figuur(); f.x = 40; f.y = 3; f.vx = 0; f.vy = 0;
  s.dubbelE();
  assert.equal(T.roleOf(trein.crew, 1), 'conducteur', 'na de dubbele E zit hij nog in de trein');
  s.stap(s.demping());
  s.dubbelE();
  assert.ok(!T.roleOf(trein.crew, 1), 'na de dubbele E bij het uitstappen staat hij nog buiten');
  hw.trainDriving = null;
  s.stop();
});

t('boerderijmachine: na laden is de tweede E geen uitstappen', () => {
  const s = sessie(), f = s.figuur(), v = sedan(f.x + 1.4, f.y); s.host.vehicles.push(v);
  N.gastGebruik(s.gw); s.stap(s.demping());
  assert.equal(v.coopBestuurder, 1);
  v.speed = 0;
  let geladen = 0;
  s.host.coopMachineGebruik = (slot) => { if (slot !== 1 || geladen) return false; geladen++; return true; }; // de eerste E laadt; daarna is er niets te doen
  s.dubbelE();
  assert.equal(geladen, 1, 'één keer geladen');
  assert.equal(v.coopBestuurder, 1, 'de tweede E zette hem niet uit de machine');
  s.stap(s.demping());
  N.gastGebruik(s.gw); s.stap(2);
  assert.equal(v.coopBestuurder, null, 'een bewuste E later: uitstappen');
  s.stop();
});

function inBus(s) {
  const bus = sedan(30, 30); bus.isBus = true; bus.busBediend = makeBediening(); bus.speed = 0; s.host.vehicles.push(bus);
  s.host.player.enterVehicle(bus, s.host); s.stap(0.3); // de gastheer is de chauffeur, de gast het hulpje
  const f = s.figuur(); f.inVeh = bus; f.coopVoertuig = true; f.stoel = 1; f.vx = 0; f.vy = 0;
  const bc = BUS.busCoopStart(s.host, bus, 0);
  assert.ok(bc && bc.deelnemers.includes(1) && bc.chauffeur === 0, 'de gast doet mee in de dienst, de gastheer rijdt');
  s.stap(2);
  assert.equal(s.figuur().inVeh, bus, 'de gast zit in de bus');
  return { bus, bc };
}

t('bus: een dubbele O zet de deuren niet meteen weer dicht; daarna sluit O ze wel', () => {
  const s = sessie(), { bus } = inBus(s);
  N.gastBus(s.gw, 'deur'); s.stap(TWEEDE); N.gastBus(s.gw, 'deur'); s.stap(2);
  assert.equal(bus.busBediend.doorWant, true, 'de deuren staan open');
  s.stap(s.demping());
  N.gastBus(s.gw, 'deur'); s.stap(2);
  assert.equal(bus.busBediend.doorWant, false, 'een bewuste O later: dicht');
  s.stop();
});

t('bus: na het laatste kaartje is de tweede E geen uitstappen; bij meer wachtenden telt elke E', () => {
  const s = sessie(), { bus, bc } = inBus(s);
  nieuweHalte(bc, 2);
  assert.equal(wachtend(bc), 2);
  s.dubbelE();
  assert.equal(bc.gevalideerd, 2, 'twee snelle E bij twee wachtenden: twee kaartjes');
  assert.equal(s.figuur().inVeh, bus, 'en hij zit nog in de bus');
  s.stap(s.demping());
  nieuweHalte(bc, 1);
  s.dubbelE();
  assert.equal(bc.gevalideerd, 1, 'het laatste kaartje');
  assert.equal(s.figuur().inVeh, bus, 'de tweede E zette hem niet uit de bus');
  s.stop();
});

t('de helper: dezelfde druk alleen binnen de demping, per soort, en vergeten na wegvallen', () => {
  const w = { time: 10 };
  assert.equal(G.recenteDruk(w, 1), false, 'nog geen druk');
  G.onthoudDruk(w, 1);
  assert.equal(G.recenteDruk(w, 1), true);
  assert.equal(G.recenteDruk(w, 2), false, 'per gast');
  assert.equal(G.recenteDruk(w, 1, 'deur'), false, 'per soort');
  w.time += G.INSTAP_DEMPING_S + 0.01;
  assert.equal(G.recenteDruk(w, 1), false, 'na de demping een nieuwe druk');
  G.onthoudDruk(w, 1); G.vergeetDruk(w, 1);
  assert.equal(G.recenteDruk(w, 1), false, 'vergeten');
  G.onthoudDruk(w, 0); assert.equal(G.recenteDruk(w, 0), false, 'de gastheer zelf heeft geen vertraging');
});

assert.deepEqual(opslagSchrijfsels, [], 'geen schrijfactie naar echte opslag');
console.log(`multiplayerdubbeldruk_test: ${groepen} groepen ok`);
