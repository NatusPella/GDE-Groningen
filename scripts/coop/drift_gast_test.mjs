// Samen spelen (#1568): een gast drift in zijn eigen auto in een driftzone, niet alleen wie het spel opende. Netsessie van gastheer en gast over
// de echte koppeling (coopnet.js): de gastheer rekent per speler (eigen sessie, ook naast de speler zelf), de gast krijgt bord en uitslag en
// boekt record en prijs in zijn eigen save. Geen Electron.
//   node scripts/coop/drift_gast_test.mjs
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


const host = {
  player: null, companion: { x: 1, y: 1, angle: 0, character: 'anita', vx: 0, vy: 0, inVehicle: null },
  coop: { local: true }, vehicles: [], pedestrians: [], wildlife: [], map, money: 0, wanted: 0, time: 0, clock: 12, paused: false, camYaw: 0,
  coopFigures: {}, messages: [], audioEvents: [], input: leeg(), addMessage(m2) { this.messages.push(m2); },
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
let voorActiviteit = null;
const stap = (secs) => {
  for (let k = 0; k < Math.round(60 * secs); k++) {
    N.tickCoopNet(host, 1 / 60); if (gw.coopNet) N.tickCoopNet(gw, 1 / 60);
    if (voorActiviteit) voorActiviteit();
    A.updateActivitiesWorld(1 / 60, host);
    A.tickActivitiesGast(1 / 60, gw);
    link.advance(1 / 60); host.time += 1 / 60; gw.time += 1 / 60;
  }
};


const { DRIFT_ZONE } = await import('../../game/js/driftzone.js');
DRIFT_ZONE.init(host);
const berichten = [];
stap(2);
{ const api = (await import('../../game/js/activitykit.js')).DIENST_API.get('drift'); const echt = api.bericht; api.bericht = (w, b) => { berichten.push(b); return echt(w, b); }; }

const auto = new V.Vehicle(1997, 666, 0, V.TRAFFIC_MODELS().find((m) => m.name === 'sedan'));
auto.tuning = { grip: 1.1, kracht: 1.1 }; // twee prestatie-onderdelen: een getunede auto (driftzone eist dat)
host.vehicles.push(auto);
const f1 = host.coopFigures[1];
f1.x = 1995; f1.y = 666;
const r0 = B.bestuurInstappenIn(host, 1, auto);
const drift = (secs, slip = 0.5) => {
  voorActiviteit = () => { auto.slipAngle = slip; auto.speed = 20; auto.health = 100; };
  stap(secs); voorActiviteit = null;
};

t('een gast zit in een getunede auto op de rotonde en de speler van de gastheer staat ver weg', () => {
  ok(r0 && r0.gedaan && auto.coopBestuurder === 1, 'de gast bestuurt de auto');
  ok(Math.hypot(host.player.x - auto.x, host.player.y - auto.y) > 500, 'de speler van de gastheer is ver weg');
});

t('driften in de zone start de run van de gast: startkaart en bord bij de gast', () => {
  drift(3);
  ok(berichten.some((b) => b.id === 'drift' && b.a === 'start'), 'de gast kreeg een start');
  const chips = berichten.filter((b) => b.id === 'drift' && b.a === 'chip' && b.d);
  ok(chips.length >= 2, 'bord-updates voor de gast: ' + chips.length);
  ok(chips.length < 40, 'maar niet elk beeld: ' + chips.length);
  ok(chips[chips.length - 1].d.pts > 0, 'de score loopt');
});

t('de run van de gast eindigt buiten de zone: uitslag bij de gast, de gastheer ziet hem niet', () => {
  auto.x = 1997 + 400;
  drift(5, 0);
  const eind = berichten.find((b) => b.id === 'drift' && b.a === 'eind');
  ok(eind && eind.pts > 100, 'een uitslag met punten: ' + JSON.stringify(eind));
  eq(eind.zone, 'oost', 'van de rotonde die hij reed');
  ok(!host.messages.some((x) => /Driftzone|Mooie slip/.test(x)), 'de gastheer ziet de uitslag van de gast niet');
});

t('een ongetunede auto levert de gast een tip in plaats van een run', () => {
  auto.tuning = {}; auto.x = 1997; auto.y = 666;
  const voor = berichten.length;
  drift(1);
  ok(berichten.slice(voor).some((b) => b.id === 'drift' && b.a === 'tip'), 'de tip komt bij de gast');
});

console.log('geschreven gde-sleutels:', [...new Set(opslagSchrijfsels)].join(','));
console.log(`\ncoop/drift_gast_test: ${groepen} stromen, ${checks} controles ok`);
