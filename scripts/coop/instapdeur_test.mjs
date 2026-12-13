// Samen spelen (#1533): een gast stapt in en uit, en de deur gaat voor iedereen open en dicht (geen hostrecht). Netsessie van
// gastheer en gast over de echte koppeling (coopnet.js, in-memory transport), de echte haken van main.js; geen Electron.
// Wat de gastheer meldt (world.instapGasten -> verzamelInstappers) gaat door de echte codering van het EXTRA-bericht (MISC_INSTAP)
// en een gast leest er het deurmasker uit dat coopentities3d.js gebruikt.
//   node scripts/coop/instapdeur_test.mjs
import '../node3d.mjs';
import assert from 'node:assert/strict';

const opslagSchrijfsels = [];
{
  const mem = globalThis.localStorage, schrijf = mem.setItem.bind(mem);
  mem.setItem = (k, v) => { if (/^gde-/.test(String(k))) opslagSchrijfsels.push(String(k)); schrijf(k, v); };
}

const { Player } = await import('../../game/js/player.js');
const V = await import('../../game/js/vehicle.js');
const B = await import('../../game/js/coopbestuur.js');
const N = await import('../../game/js/coopnet.js');
const X = await import('../../game/js/coopextra.js');
const K = await import('../../game/js/instapketen.js');
const { voertuigId } = await import('../../game/js/coopworld.js');
const { reportCrime } = await import('../../game/js/crime.js');
const { createLink } = await import('../../game/js/net/memtransport.js');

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

const map = { buildingsNear: () => [], escapeBuilding: (x, y) => [x, y] };
const INFO = N.handshakeInfo({ tiles: 'abc', story: 'oud' });
const leeg = () => ({ axis: () => [0, 0], isDown: () => false, wasPressed: () => false });
const rem = () => ({ axis: () => [0, 0], isDown: (k) => k === ' ', wasPressed: () => false });

const host = {
  player: null, companion: { x: 1, y: 1, angle: 0, character: 'anita', vx: 0, vy: 0, inVehicle: null },
  coop: { local: true }, vehicles: [], pedestrians: [], wildlife: [], map, money: 0, wanted: 0, time: 0, clock: 12, paused: false, camYaw: 0,
  coopFigures: {}, messages: [], audioEvents: [], addMessage(m) { this.messages.push(m); },
};
const auto = new V.Vehicle(0, 0, 0, V.TRAFFIC_MODELS().find((m) => m.name === 'sedan'));
host.vehicles.push(auto);
host.player = new Player(0, 0, host); host.player.character = 'tammo';
N.startHost(host, INFO, { seed: 5 });
const link = createLink({ latency: 0.03, jitter: 0.01, seed: 2 });
N.addGuest(host, link.a);
const gw = {
  player: { x: 0, y: 0, angle: 0, character: 'anita', vx: 0, vy: 0, inVehicle: null },
  companion: { x: 1, y: 1, angle: 0, character: 'tammo', vx: 0, vy: 0, radius: 0.4, inVehicle: null },
  coop: { local: true }, coopFigures: {}, vehicles: [], pedestrians: [], money: 0, wanted: 0, time: 0, clock: 12, camYaw: 0, paused: false,
  messages: [], input: leeg(), addMessage(m) { this.messages.push(m); },
};
N.startClient(gw, link.b, INFO, {});
const stap = (secs) => {
  for (let k = 0; k < Math.round(60 * secs); k++) {
    N.tickCoopNet(host, 1 / 60); if (gw.coopNet) N.tickCoopNet(gw, 1 / 60);
    link.advance(1 / 60); host.time += 1 / 60; gw.time += 1 / 60;
  }
};
// wat een andere speler ziet: de lijst van de gastheer door de echte codering van MISC_INSTAP
const alsGastZietHet = () => X.instapDeurMasker(X.leesInstappers(X.codeerInstappers(X.verzamelInstappers(host))));

stap(2);
const f0 = host.coopFigures[1];
auto.x = f0.x + 1.4; auto.y = f0.y; auto.angle = 0; auto.speed = 0;
const id = voertuigId(auto, 0);

t('een gast stapt in: de deur gaat voor iedereen open en weer dicht', () => {
  ok(N.gastGebruik(gw), 'de E van de gast komt aan');
  stap(0.15); // direct na de druk: de deur gaat open
  eq(auto.coopBestuurder, 1, 'de gast is de bestuurder');
  const lijst = X.verzamelInstappers(host);
  eq(lijst.length, 1, 'de gastheer meldt de gast die instapt');
  eq(lijst[0].id, id, 'bij dit voertuig');
  eq(lijst[0].uit, false, 'als instapper');
  ok(['deur-open', 'instappen', 'zitten'].includes(lijst[0].fase), 'in een fase van de keten: ' + lijst[0].fase);
  const masker = alsGastZietHet();
  ok(!(lijst[0].fase === 'deur-open' || lijst[0].fase === 'instappen') || (masker.get(id) || 0) !== 0, 'een andere speler ziet de deur open');
  stap(1);
  eq(X.verzamelInstappers(host).length, 0, 'na de keten staat de lijst weer leeg: de deur is dicht');
  eq(alsGastZietHet().size, 0, 'en een andere speler ziet de deur dicht');
});

t('een gast die nog instapt trekt niet op: het voertuig wacht tot de deur dicht is (geen hostrecht)', () => {
  // opnieuw instappen met de gas open: eerst uit (het vorige blok liet de gast al zitten), dan zelf een tweede keten opwekken
  const gas = { axis: () => [0, 1], isDown: () => false, wasPressed: () => false };
  const r = host.coopRijders && host.coopRijders[1];
  ok(r && r.v === auto, 'de gast zit in de auto');
  auto.speed = 0; auto.instapHoldT = 0;
  (host.instapGasten || (host.instapGasten = [])).push({ v: auto, uit: false, t0: host.time });
  gw.input = gas;
  stap(0.3);
  ok(Math.abs(auto.speed) < 0.5, 'tijdens de keten trekt het voertuig niet op: ' + auto.speed.toFixed(2));
  stap(0.6);
  gw.input = leeg();
});

t('een gast stapt uit: ook dan gaat de deur voor iedereen open en dicht', () => {
  gw.input = rem();
  stap(3);
  ok(Math.abs(auto.speed) <= 2, 'het voertuig staat stil');
  stap(N.INSTAP_DEMPING_S);
  ok(N.gastGebruik(gw), 'de E van de gast komt aan');
  stap(0.2);
  const lijst = X.verzamelInstappers(host);
  eq(lijst.length, 1, 'de gastheer meldt de gast die uitstapt');
  eq(lijst[0].uit, true, 'als uitstapper');
  ok(['deur-open', 'uitstappen'].includes(lijst[0].fase), 'fase ' + lijst[0].fase);
  stap(1);
  eq(X.verzamelInstappers(host).length, 0, 'daarna is de keten voorbij');
});

t('de keten van een gast heeft dezelfde fasen en duur als die van de speler (instapketen.js)', () => {
  const f = K.gastKetenFase({ v: auto, uit: false, t0: 0 }, 0.05);
  ok(f && f.fase === 'deur-open' && f.deur >= 0, 'deur-open met een deurindex');
  eq(K.gastKetenFase({ v: auto, uit: false, t0: 0 }, K.GAST_KETEN_S + 0.01), null, 'afgelopen na de duur');
});

const beschermd = opslagSchrijfsels.filter((k) => /^gde-(save-v1|settings|prestaties-v1)$/.test(k));
eq(beschermd.length, 0, 'de suite schrijft nooit naar de save, de instellingen of de prestaties');
console.log(`\ncoop/instapdeur_test: ${groepen} stromen, ${checks} controles ok`);
