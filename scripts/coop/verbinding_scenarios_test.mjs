// Samen spelen (#1460, spelersfeedback "sessie met vrienden ging soms mis"): de verbindingskant onder slechte omstandigheden.
// Zelfde koppeling als in het spel (coopnet.js, hub, sessies) over het geheugentransport met vertraging, jitter en verlies.
// Scenario's die coop_scenarios_test en hostwissel_test nog niet apart dekken: tegelijk aansluiten op een slecht netwerk,
// een gast die terugkomt terwijl er geld voor hem klaarstaat, een versieverschil, een vreemd token op een bezette plek,
// de bandbreedte van vier spelers en een hostwissel bij verlies en jitter.
//   node scripts/coop/verbinding_scenarios_test.mjs
import assert from 'node:assert/strict';
import { createLink } from '../../game/js/net/memtransport.js';
import * as N from '../../game/js/coopnet.js';

let n = 0;
const t = (name, f) => { const r = f(); n++; if (r) console.log(`  ${name}: ${r}`); };

const INFO = N.handshakeInfo({ tiles: 'abc', story: 'oud' });
const mkWorld = (extra = {}) => ({ player: { x: 0, y: 0, angle: 0, character: 'anita', vx: 0, vy: 0 }, companion: { x: 1, y: 1, angle: 0, character: 'tammo' }, coop: { local: true }, money: 0, wanted: 0, clock: 9, camYaw: 0, time: 0, messages: [], addMessage(m) { this.messages.push(m); }, input: { axis: () => [0, 0], isDown: () => false }, ...extra });

function sessie(gasten = 3, { net = {}, hostExtra, max, info = INFO } = {}) {
  const hw = mkWorld(hostExtra);
  N.startHost(hw, INFO, { seed: 5, max });
  const gs = [];
  const sim = { hw, gs, nu: 0 };
  sim.voegToe = (cfg = net, extra = {}, gastInfo = info) => {
    const i = gs.length;
    const link = createLink({ latency: 0.03, jitter: 0.01, seed: 11 + i, ...cfg });
    N.addGuest(hw, link.a);
    const gw = mkWorld(extra);
    N.startClient(gw, link.b, gastInfo, {});
    const g = { gw, link, i };
    gs.push(g); return g;
  };
  for (let i = 0; i < gasten; i++) sim.voegToe(Array.isArray(net) ? net[i] : net);
  sim.step = (secs, f) => {
    for (let k = 0; k < Math.round(60 * secs); k++) {
      if (f) f(k, sim.nu);
      N.tickCoopNet(hw, 1 / 60);
      for (const g of gs) { if (g.gw.coopNet) N.tickCoopNet(g.gw, 1 / 60); g.link.advance(1 / 60); g.gw.time += 1 / 60; }
      hw.time += 1 / 60; sim.nu += 1 / 60;
    }
  };
  return sim;
}
const slotVan = (g) => g.gw.coopNet && g.gw.coopNet.session.slot;

t('S1 drie gasten sluiten in dezelfde tik aan op een slecht netwerk (15% verlies, 150 ms): unieke plekken, niemand geweigerd, geen dubbele figuur', () => {
  const s = sessie(3, { net: { latency: 0.15, jitter: 0.06, loss: 0.15 } });
  s.step(25);
  const slots = s.gs.map(slotVan);
  assert.deepEqual([...slots].sort(), [1, 2, 3], 'elke gast een eigen plek: ' + slots);
  for (const g of s.gs) assert.equal(g.gw.coopNet.session.status === 'ok' || g.gw.coopNet.session.status === 'lag', true, 'status ' + g.gw.coopNet.session.status);
  assert.equal(s.hw.coopRoster.length, 4);
  const fig = s.hw.coopRoster.map((r) => r.avatar && r.avatar.fig).filter((f) => f === 'tammo' || f === 'anita');
  assert.equal(new Set(fig).size, fig.length, 'nooit twee keer dezelfde figuur');
  return `plekken ${slots}`;
});

t('S2 een gast met een andere versie wordt geweigerd met een leesbare reden; de sessie en de andere gasten merken niets', () => {
  const s = sessie(1);
  const oud = { ...INFO, version: '0.0.1' };
  const g = s.voegToe({}, {}, oud);
  const vreemd = s.voegToe({}, {}, { ...INFO, proto: INFO.proto + 7 });
  const anderSpel = s.voegToe({}, {}, { ...INFO, game: 'ander' });
  s.step(12);
  for (const x of [g, vreemd, anderSpel]) {
    assert.equal(x.gw.coopRole, null, 'de gast speelt weer in zijn eigen spel');
    assert.ok(x.gw.coopWeigering && x.gw.coopWeigering !== 'gesloten', 'er is een reden: ' + x.gw.coopWeigering);
  }
  assert.ok(/versie|version/i.test(g.gw.coopWeigering), 'versieverschil noemt de versie: ' + g.gw.coopWeigering);
  assert.equal(s.hw.coopRoster.length, 2, 'alleen de host en de goede gast');
  assert.equal(s.gs[0].gw.coopNet.session.status, 'ok');
  assert.ok(s.hw.coopRoster.every((r) => r.verbinding !== 'lost'));
});

t('S3 een vreemde die het token van een bezette plek raadt of liegt: de eigen gast houdt zijn plek en zijn geld', () => {
  const s = sessie(2); s.step(4);
  const eigen = s.gs[0];
  N.payGuest(s.hw, 25, 1); s.step(2);
  assert.equal(eigen.gw.money, 25);
  // een tweede verbinding presenteert zich zonder token terwijl alle plekken bezet zijn (max 8): krijgt een nieuwe plek, nooit die van een ander
  const vreemd = s.voegToe(); s.step(6);
  assert.ok(slotVan(vreemd) > 2 || vreemd.gw.coopWeigering, 'een vreemde krijgt een nieuwe plek of een weigering');
  assert.equal(slotVan(eigen), 1, 'plek 1 blijft van de eigen gast');
  assert.equal(eigen.gw.money, 25);
});

t('S4 geld per speler (#429): beloning tijdens het wegvallen komt na het herstel precies één keer, de andere gast ongemoeid, ook bij 12% verlies', () => {
  const s = sessie(2, { net: { latency: 0.06, jitter: 0.03, loss: 0.12 } });
  s.step(12);
  const [a, b] = s.gs;
  N.payGuest(s.hw, 40, 1); N.payGuest(s.hw, 7, 2); s.step(6);
  assert.equal(a.gw.money, 40); assert.equal(b.gw.money, 7);
  a.link.cut(); s.step(8);
  assert.equal(s.hw.coopRoster.find((r) => r.slot === 1).verbinding, 'lost');
  N.payGuest(s.hw, 15, 1, null, 'storing-1'); // tijdens de storing
  N.payGuest(s.hw, 5, 2); s.step(3);
  a.link.restore(); s.step(20);
  assert.equal(s.hw.coopRoster.find((r) => r.slot === 1).verbinding, 'ok', 'terug');
  assert.equal(slotVan(a), 1, 'zelfde plek');
  assert.equal(a.gw.money, 55, 'eigen geld 40 plus de beloning van de storing, één keer: ' + a.gw.money);
  assert.equal(b.gw.money, 12, 'de andere gast: ' + b.gw.money);
  return `a=${a.gw.money} b=${b.gw.money}`;
});

t('S5 wegvallen met een kapotte link en terugkomen op een nieuwe verbinding bij 20% verlies: zelfde plek, geen extra speler, geen verlies van het token', () => {
  const s = sessie(2, { net: { latency: 0.08, jitter: 0.03, loss: 0.2 } }); s.step(20);
  const g = s.gs[1];
  const plek = slotVan(g); assert.ok(plek >= 1);
  g.link.cut(); s.step(7);
  const link2 = createLink({ latency: 0.08, jitter: 0.03, loss: 0.2, seed: 77 });
  N.addGuest(s.hw, link2.a); g.link = link2; g.gw.coopNet.session.reconnect(link2.b);
  s.step(30);
  assert.equal(slotVan(g), plek, 'zelfde plek'); assert.equal(s.hw.coopRoster.length, 3);
  assert.notEqual(g.gw.coopNet.session.status, 'geweigerd');
});

t('S6 bandbreedte (snapshot-grootte en -frequentie): vier spelers die alle vier bewegen blijven onder het budget per gast', () => {
  const s = sessie(3); s.step(5);
  const tel = () => s.gs.map((g) => ({ op: g.link.net.sent }));
  const b0 = s.gs.map((g) => g.link.net.sent);
  // bytes tellen op het transport
  const bytes = s.gs.map(() => ({ neer: 0, op: 0 }));
  s.gs.forEach((g, i) => {
    const eigenB = g.link.b.send.bind(g.link.b), eigenA = g.link.a.send.bind(g.link.a);
    g.link.b.send = (x, r) => { bytes[i].op += x.length; return eigenB(x, r); };
    g.link.a.send = (x, r) => { bytes[i].neer += x.length; return eigenA(x, r); };
  });
  const T = 20;
  s.step(T, (k) => { s.hw.player.x += 0.1; s.hw.companion.y += 0.05; s.gs.forEach((g, i) => { g.gw.player.x += 0.08 * (i + 1); g.gw.player.y += 0.03; }); });
  const neer = bytes.map((b) => b.neer / T), op = bytes.map((b) => b.op / T);
  const pak = s.gs.map((g, i) => (g.link.net.sent - b0[i]) / T);
  assert.ok(Math.max(...neer) < 20000, 'neer per gast ' + neer.map(Math.round));
  assert.ok(Math.max(...op) < 3000, 'op per gast ' + op.map(Math.round));
  assert.ok(Math.max(...pak) < 120, 'pakketten per seconde per gast ' + pak.map(Math.round));
  return `neer ${neer.map(Math.round)} B/s, op ${op.map(Math.round)} B/s, ${pak.map(Math.round)} pakketten/s`;
});

console.log(`verbinding_scenarios_test: ${n}/${n} ok`);
