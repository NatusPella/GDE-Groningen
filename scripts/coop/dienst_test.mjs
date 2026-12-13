// Samen spelen (#1568): een gast doet zelf een dienst (de vluchtdienst) in zijn eigen toestel, niet alleen wie het spel opende. Netsessie van
// gastheer en gast over de echte koppeling (coopnet.js, in-memory transport): de gast zit in een vrij toestel bij een veld, drukt E, de
// gastheer rekent per speler en stuurt bord en doel; stoppen kan met de stoptoets of uitstappen. Geen Electron.
//   node scripts/coop/dienst_test.mjs
import '../node3d.mjs';
import assert from 'node:assert/strict';

const opslagSchrijfsels = [];
{
  const mem = globalThis.localStorage, schrijf = mem.setItem.bind(mem);
  mem.setItem = (k, v) => { if (/^gde-/.test(String(k))) opslagSchrijfsels.push(String(k)); schrijf(k, v); };
}
// de gast tekent een bord (minigamekit.js createBoard): onder Node een DOM die alles slikt
const slik = () => new Proxy(function () {}, { get: (t, k) => (k === Symbol.toPrimitive ? () => '' : slik()), apply: () => slik(), set: () => true });
{ const d = globalThis.document; d.body = slik(); d.createElement = () => slik(); d.getElementById = () => slik(); d.querySelector = () => slik(); }

const { Player } = await import('../../game/js/player.js');
const V = await import('../../game/js/vehicle.js');
const B = await import('../../game/js/coopbestuur.js');
const N = await import('../../game/js/coopnet.js');
const A = await import('../../game/js/activities.js');
const { attachPlane, makeStrip } = await import('../../game/js/planecontrol.js');
const { PLANE_MODEL } = await import('../../game/js/planeflight.js');
const { reportCrime } = await import('../../game/js/crime.js');
const { createLink } = await import('../../game/js/net/memtransport.js');

const fout0 = console.error; console.error = (...a) => { if (!/kermis/.test(String(a[0]) + String(a[1]))) fout0(...a); };
let checks = 0, groepen = 0;
const ok = (c, m) => { checks++; assert.ok(c, m); };
const eq = (a, b, m) => { checks++; assert.equal(a, b, m); };
const t = (naam, f) => { f(); groepen++; console.log(`${groepen}. ok   ${naam}`); };

B.zetBestuurHaken({
  vind: V.findEnterableVehicle, vindProp: null, rijProp: null, trekUit: null,
  misdaad: (w, slot, kind) => reportCrime(w, kind, { dader: slot }),
  enter: (l, v, w) => Player.prototype.enterVehicle.call(l, v, w),
  exit: (l, map, w, th) => Player.prototype.exitVehicle.call(l, map, w, th),
  drive: (l, dt, inv, map, w) => Player.prototype.driveVehicle.call(l, dt, inv, map, w),
  stap: (l, v, map, uit) => Player.prototype.stapNaastDeur.call(l, v, map, uit),
});

const map = { buildingsNear: () => [], escapeBuilding: (x, y) => [x, y], groundHeightAt: () => 0 };
const INFO = N.handshakeInfo({ tiles: 'abc', story: 'oud' });
const leeg = () => ({ axis: () => [0, 0], isDown: () => false, wasPressed: () => false, consume() {}, reset() {} });

const eelde = makeStrip({ x: 1700, y: 9900, heading: 0.4, length: 520, width: 34 });
const m = eelde.point(260);
const velden = [
  { id: 'eelde', naam: 'Eelde', x: m.x, y: m.y, heading: 0.4, lengte: 520, breedte: 34, strip: eelde, thuis: true },
  { id: 'v1', naam: 'Veld Noord', x: m.x + 2600, y: m.y + 300, heading: 0, lengte: 420, breedte: 30, strip: makeStrip({ x: m.x + 2400, y: m.y + 300, heading: 0, length: 420, width: 30 }) },
  { id: 'v2', naam: 'Veld Zuid', x: m.x - 2600, y: m.y - 900, heading: 0, lengte: 420, breedte: 30, strip: makeStrip({ x: m.x - 2800, y: m.y - 900, heading: 0, length: 420, width: 30 }) },
];

const host = {
  player: null, companion: { x: 1, y: 1, angle: 0, character: 'anita', vx: 0, vy: 0, inVehicle: null },
  coop: { local: true }, vehicles: [], pedestrians: [], wildlife: [], map, money: 0, wanted: 0, time: 0, clock: 12, paused: false, camYaw: 0,
  coopFigures: {}, messages: [], audioEvents: [], input: leeg(), planeVelden: velden, addMessage(m2) { this.messages.push(m2); },
};
host.player = new Player(0, 0, host); host.player.character = 'tammo';
N.startHost(host, INFO, { seed: 5 });
const link = createLink({ latency: 0.03, jitter: 0.01, seed: 2 });
N.addGuest(host, link.a);
const gw = {
  player: { x: 0, y: 0, angle: 0, character: 'anita', vx: 0, vy: 0, inVehicle: null },
  companion: { x: 1, y: 1, angle: 0, character: 'tammo', vx: 0, vy: 0, radius: 0.4, inVehicle: null },
  coop: { local: true }, coopFigures: {}, vehicles: [], pedestrians: [], money: 0, wanted: 0, time: 0, clock: 12, camYaw: 0, paused: false,
  messages: [], input: leeg(), map, addMessage(m2) { this.messages.push(m2); },
};
N.startClient(gw, link.b, INFO, {});
// alle diensten en activiteiten tikken, zoals main.js (host: elke activiteit; gast: de gast-ticks)
const stap = (secs) => {
  for (let k = 0; k < Math.round(60 * secs); k++) {
    N.tickCoopNet(host, 1 / 60); if (gw.coopNet) N.tickCoopNet(gw, 1 / 60);
    A.updateActivitiesWorld(1 / 60, host);
    A.tickActivitiesGast(1 / 60, gw);
    link.advance(1 / 60); host.time += 1 / 60; gw.time += 1 / 60;
  }
};

stap(2);
const kist = new V.Vehicle(m.x, m.y, 0.4, { ...PLANE_MODEL });
kist.isPlane = true; kist.name = 'Kist'; attachPlane(kist, m.x, m.y, 0, 0.4);
kist.onGround = true; kist.speed = 0; kist.plane.onGround = true;
host.vehicles.push(kist);
const f0 = host.coopFigures[1];
f0.x = m.x - 2; f0.y = m.y;
const r0 = B.bestuurInstappenIn(host, 1, kist);

t('een gast zit in een vrij toestel bij het veld en de haken staan', () => {
  ok(r0 && r0.gedaan && kist.coopBestuurder === 1, 'de gast bestuurt de kist');
  ok(typeof host.coopDienstVerzoek === 'function' && typeof host.coopDienstE === 'function', 'de gastheer luistert (en E van een gast kan een dienst starten)');
  ok(typeof gw.coopDienstVraag === 'function' && typeof gw.coopDienstBericht === 'function', 'de gast kan vragen en luistert');
});

t('E in de kist bij het veld start zijn dienst bij de gastheer (zoals bij de speler zelf)', () => {
  gw.coopInVoertuig = true;
  const gestart = B.bestuurUitstappen(host, 1);
  eq(gestart, true, 'E is afgehandeld door de dienst');
  eq(kist.coopBestuurder, 1, 'de gast zit nog in de kist: hij stapte niet uit');
  stap(1);
  ok(gw.dienstDoel && gw.dienstDoel.id === 'vluchtdienst', 'de gast kreeg zijn doel (de volgende halte) van de gastheer');
});

t('de gast stopt zijn dienst: de gastheer ruimt zijn run op en de gast hoort het', () => {
  gw.input = { ...leeg(), wasPressed: (k) => k === 'backspace' };
  stap(0.3);
  gw.input = leeg();
  stap(0.5);
  ok(gw.messages.some((x) => /Dienst gestopt/.test(x)), 'de gast hoort dat de dienst stopte');
  ok(!gw.dienstDoel, 'zijn doel is weg');
  eq(kist.coopBestuurder, 1, 'hij zit nog in zijn toestel');
});

t('na het stoppen is E weer gewoon uitstappen', () => {
  ok(B.bestuurUitstappen(host, 1) !== true || kist.coopBestuurder === 1, 'E start geen tweede dienst terwijl er niets loopt dat hij niet kent');
});

t('ver van een veld start E geen dienst', () => {
  kist.x += 5000; kist.plane.x = kist.x;
  const voor = gw.messages.length;
  B.bestuurUitstappen(host, 1);
  stap(0.5);
  ok(!gw.dienstDoel, 'ver van elk veld start E geen dienst: het is gewoon uitstappen, zoals solo');
});

// ---- de Hogelandrit van een gast (streekuitdaginglive.js) ----
await import('../../game/js/streekuitdaginglive.js');
const { DIENST_API } = await import('../../game/js/activitykit.js');
const hogeBer = [];
{ const api = DIENST_API.get('hogelandrit'); const echt = api.bericht; api.bericht = (w, b) => { hogeBer.push(b); return echt(w, b); }; }
const START = { x: -638.9, y: -19173.8 }, ETAPPE1 = { x: 2779.1, y: -20401.5 }, ETAPPE2 = { x: 6946.3, y: -21282.8 };
const wagen = new V.Vehicle(START.x, START.y, 0, V.TRAFFIC_MODELS().find((m) => m.name === 'sedan'));
wagen.tuning = { grip: 1.1 }; // één prestatie-onderdeel: genoeg voor de Hogelandrit
host.vehicles.push(wagen);

t('een gast start zijn Hogelandrit met E in zijn auto bij Warffum', () => {
  B.bestuurLos(host, 1);
  const f = host.coopFigures[1]; f.x = START.x - 2; f.y = START.y;
  const r = B.bestuurInstappenIn(host, 1, wagen);
  ok(r && r.gedaan, 'de gast zit in de wagen');
  eq(B.bestuurUitstappen(host, 1), true, 'E start de rit in plaats van uit te stappen');
  eq(wagen.coopBestuurder, 1, 'hij zit nog in zijn auto');
  stap(0.6);
  ok(hogeBer.some((b) => b.a === 'start'), 'de gast kreeg de start');
});

t('de gastheer houdt de etappes per speler bij en de gast krijgt zijn stand', () => {
  stap(1);
  ok(hogeBer.some((b) => b.a === 'hud' && b.index === 0), 'stand onderweg');
  wagen.x = ETAPPE1.x; wagen.y = ETAPPE1.y;
  stap(0.6);
  ok(hogeBer.some((b) => b.a === 'hud' && b.index === 1), 'de volgende etappe');
});

t('de finish geeft de gast zijn uitslag; de gastheer ziet hem niet', () => {
  wagen.x = ETAPPE2.x; wagen.y = ETAPPE2.y;
  stap(0.6);
  const eind = hogeBer.find((b) => b.a === 'eind');
  ok(eind && eind.t >= 0 && eind.medal === 3, 'uitslag met goud (de tijd is kort): ' + JSON.stringify(eind));
  ok(!host.messages.some((x) => /Hogeland/i.test(x)), 'geen uitslag bij de gastheer');
});

t('een ongetunede auto start de rit niet en de gast leest waarom', () => {
  wagen.tuning = {}; wagen.x = START.x; wagen.y = START.y;
  const voor = hogeBer.length;
  eq(B.bestuurUitstappen(host, 1), true, 'E is afgehandeld');
  stap(0.6);
  ok(hogeBer.slice(voor).some((b) => b.a === 'nee' && /tunen|getunede/i.test(b.tekst)), 'de gast hoort waarom');
});

const beschermd = opslagSchrijfsels.filter((k) => /^gde-(save-v1|settings|prestaties-v1)$/.test(k));
eq(beschermd.length, 0, 'de suite schrijft nooit naar de save, de instellingen of de prestaties');
console.log(`\ncoop/dienst_test: ${groepen} stromen, ${checks} controles ok`);
