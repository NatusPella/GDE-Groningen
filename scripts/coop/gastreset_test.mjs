// Samen spelen, wegvallen (golf 4 g4, audit samenspelen B1): valt de host weg tijdens een les, dienst of rit van een gast, dan blijft de gast
// niet hangen. Netsessie van gastheer en gast (in-memory transport); de gast zit in een vliegles en de sessie eindigt voor hem: bord, markeringen
// en les zijn weg, hij kan opnieuw starten. Dezelfde opruimhaak (gastreset.js) ruimt de vluchtdienst, de kadedienst en de Hogelandrit op.
//   node scripts/coop/gastreset_test.mjs
import '../node3d.mjs';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const opslagSchrijfsels = [];
{
  const mem = globalThis.localStorage, schrijf = mem.setItem.bind(mem);
  mem.setItem = (k, v) => { if (/^gde-/.test(String(k))) opslagSchrijfsels.push(String(k)); schrijf(k, v); };
}
// de lesplekken (game/vliegplekken.json) komen in het spel via fetch; hier uit het bestand
const plekkenJson = fs.readFileSync(new URL('../../game/vliegplekken.json', import.meta.url), 'utf8');
// de gast tekent een bord (minigamekit.js createBoard): onder Node een DOM die alles slikt
const slik = () => new Proxy(function () {}, { get: (t, k) => (k === Symbol.toPrimitive ? () => '' : slik()), apply: () => slik(), set: () => true });
{ const d = globalThis.document; d.body = slik(); d.createElement = () => slik(); d.getElementById = () => slik(); d.querySelector = () => slik(); }
globalThis.location = globalThis.location || { href: 'http://localhost/index.html' };
globalThis.fetch = async () => ({ ok: true, json: async () => JSON.parse(plekkenJson) });

const { Player } = await import('../../game/js/player.js');
const V = await import('../../game/js/vehicle.js');
const B = await import('../../game/js/coopbestuur.js');
const N = await import('../../game/js/coopnet.js');
const VS = await import('../../game/js/vliegschool.js');
const R = await import('../../game/js/vliegschoolrules.js');
const { makeStrip } = await import('../../game/js/planecontrol.js');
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

const map = { buildingsNear: () => [], escapeBuilding: (x, y) => [x, y], groundHeightAt: () => 0 };
const INFO = N.handshakeInfo({ tiles: 'abc', story: 'oud' });
const leeg = () => ({ axis: () => [0, 0], isDown: () => false, wasPressed: () => false, consume() {}, reset() {} });

const host = {
  player: null, companion: { x: 1, y: 1, angle: 0, character: 'anita', vx: 0, vy: 0, inVehicle: null },
  coop: { local: true }, vehicles: [], pedestrians: [], wildlife: [], map, money: 0, wanted: 0, time: 0, clock: 12, paused: false, camYaw: 0,
  coopFigures: {}, messages: [], audioEvents: [], input: leeg(), addMessage(m) { this.messages.push(m); },
};
host.planeStrip = makeStrip({ x: 1700, y: 9900, heading: 0.4, length: 520, width: 34 }); // de baan van Eelde (planeflight.js zet hem in het spel)
host.player = new Player(0, 0, host); host.player.character = 'tammo';
N.startHost(host, INFO, { seed: 5 });
const link = createLink({ latency: 0.03, jitter: 0.01, seed: 2 });
N.addGuest(host, link.a);
const gw = {
  player: { x: 0, y: 0, angle: 0, character: 'anita', vx: 0, vy: 0, inVehicle: null },
  companion: { x: 1, y: 1, angle: 0, character: 'tammo', vx: 0, vy: 0, radius: 0.4, inVehicle: null },
  coop: { local: true }, coopFigures: {}, vehicles: [], pedestrians: [], money: 0, wanted: 0, time: 0, clock: 12, camYaw: 0, paused: false,
  messages: [], input: leeg(), map, addMessage(m) { this.messages.push(m); },
};
N.startClient(gw, link.b, INFO, {});
const stap = (secs) => {
  for (let k = 0; k < Math.round(60 * secs); k++) {
    N.tickCoopNet(host, 1 / 60); if (gw.coopNet) N.tickCoopNet(gw, 1 / 60);
    VS.VLIEGSCHOOL.tick(1 / 60, host);   // de gastheer: lopende gastlessen (zet ook de haken van coopnet.js)
    VS.VLIEGSCHOOL.tick(1 / 60, gw);     // de gast: zet zijn haak voor berichten
    link.advance(1 / 60); host.time += 1 / 60; gw.time += 1 / 60;
  }
};

stap(0.1); // laadt de lesplekken
await new Promise((r) => setTimeout(r, 50));
stap(2);

t('de haken voor de vliegschool staan aan beide kanten', () => {
  ok(typeof host.coopVliegVerzoek === 'function' && typeof host.coopVliegNaar === 'function', 'de gastheer luistert en kan antwoorden');
  ok(typeof gw.coopVliegVraag === 'function' && typeof gw.coopVliegBericht === 'function', 'de gast kan vragen en luistert');
});

t('de baan gaat als gewone data over het net en de strip wordt herbouwd', () => {
  const env = { plekken: JSON.parse(plekkenJson), eelde: JSON.parse(plekkenJson).eelde, strip: host.planeStrip, pad: { x: 1774.8, y: 9945.8, r: 6, z: 0 }, ground: () => 0 };
  const les = R.lesVan('vt-landen');
  const baan = R.bouwBaan(les, env);
  ok(baan, 'een landingsles heeft een baan');
  const terug = VS.baanUitNet(JSON.parse(JSON.stringify(VS.baanNaarNet(baan))));
  eq(typeof terug.baan.contains, 'function', 'de strip heeft zijn methoden weer');
  eq(terug.baan.contains(terug.baan.x + 5, terug.baan.y), baan.baan.contains(baan.baan.x + 5, baan.baan.y), 'en dezelfde uitkomst');
});


const GR = await import('../../game/js/gastreset.js');

t('elke gastactiviteit met hoststand meldt een opruimfunctie aan', () => {
  const namen = GR.gastResetNamen();
  ok(namen.includes('vliegschool') && namen.includes('hogelandrit'), 'vliegschool en Hogelandrit staan erin: ' + namen.join(', '));
  ok(namen.some((x) => /^dienst-/.test(x)), 'de diensten (vluchtdienst, kadedienst) staan erin: ' + namen.join(', '));
});

t('een gast in een vliegles blijft niet hangen als de sessie voor hem eindigt', () => {
  ok(gw.coopVliegVraag({ a: 'start', id: 'vt-landen', d: 'standaard' }), 'het verzoek gaat over het net');
  stap(0.5);
  eq(VS.gastFase(), 'gvlucht', 'de gast zit in zijn les');
  ok(VS.gastFase() !== null, 'de vliegschool is actief: de spellus draait de activiteit');
  N.stopCoopNet(gw); // de host is weg
  eq(VS.gastFase(), null, 'de les is weg: de speler is weer aan zet');
  ok(gw.messages.some((m) => /les is gestopt/i.test(m)), 'de gast hoort waarom');
  ok(!gw.coopVliegVraag, 'de haken van de sessie zijn weg');
});

t('de opruimfuncties zijn veilig zonder lopende activiteit en een kapotte haak houdt de rest niet tegen', () => {
  GR.gastResetAlles(gw); GR.gastResetAlles(gw); // twee keer: niets kapot
  let geroepen = 0;
  GR.registreerGastReset('proef-kapot', () => { throw new Error('kapot'); });
  GR.registreerGastReset('proef-goed', () => { geroepen++; });
  const kapot = GR.gastResetAlles(gw);
  ok(kapot.includes('proef-kapot') && geroepen === 1, 'de rest draait door');
});

t('stopCoopNet roept de opruiming voor een gast aan en de modules registreren zich', () => {
  const src = fs.readFileSync(new URL('../../game/js/coopnet.js', import.meta.url), 'utf8');
  ok(/gastResetAlles\(world/.test(src), 'coopnet.js roept gastResetAlles aan');
  for (const f of ['vliegschool', 'activities', 'streekuitdaginglive']) ok(/registreerGastReset\(/.test(fs.readFileSync(new URL(`../../game/js/${f}.js`, import.meta.url), 'utf8')), f + ' registreert zich');
});

const beschermd = opslagSchrijfsels.filter((k) => /^gde-(save-v1|settings|prestaties-v1)$/.test(k));
eq(beschermd.length, 0, 'de suite schrijft nooit naar de save, de instellingen of de prestaties');
console.log(`
coop/gastreset_test: ${groepen} stromen, ${checks} controles ok`);
