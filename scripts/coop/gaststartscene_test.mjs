// Samen spelen (besluit eigenaar 13-12: niets alleen de host): een GAST start een scène. De koppeling is de echte (coopnet.js: gastheer en twee gasten
// in één proces over een in-memory transport, zoals bestuurflow_test.mjs). Gast 1 start een scène (cutscenehost.js zou cutGastStartDeel aanroepen);
// de host krijgt hem als 'cutdeel', speelt hem mee en geeft hem door; gast 2 krijgt hem als gewoon 'cut' met de afzender; gast 1 (de afzender) krijgt hem niet
// nog eens terug. Elke kopie loopt op zijn eigen klok (geen host-tijd), en de host die overslaat stopt de kopie van een gast niet.
//
//   node scripts/coop/gaststartscene_test.mjs
import '../node3d.mjs';
import assert from 'node:assert/strict';

const opslagSchrijfsels = [];
{
  const mem = globalThis.localStorage, schrijf = mem.setItem.bind(mem);
  mem.setItem = (k, v) => { if (/^gde-/.test(String(k))) opslagSchrijfsels.push(String(k)); schrijf(k, v); };
}

const N = await import('../../game/js/coopnet.js');
const C = await import('../../game/js/coopcut.js');
const { createLink } = await import('../../game/js/net/memtransport.js');

let checks = 0;
const ok = (c, m) => { checks++; assert.ok(c, m); };
const spoor = (w, wat) => (w.coopCutSpoor || []).filter((r) => r[1] === wat);

const INFO = N.handshakeInfo({ tiles: 'abc', story: 'oud' });
const leeg = () => ({ axis: () => [0, 0], isDown: () => false, wasPressed: () => false });
const lichaam = (naam) => ({ x: 0, y: 0, angle: 0, character: naam, vx: 0, vy: 0, inVehicle: null });
const wereld = (naam) => ({
  player: lichaam(naam), companion: { ...lichaam('tammo'), x: 1, y: 1, radius: 0.4 }, coop: { local: true }, coopFigures: {}, vehicles: [], pedestrians: [], wildlife: [],
  map: { buildingsNear: () => [], escapeBuilding: (x, y) => [x, y] }, money: 0, wanted: 0, time: 0, clock: 12, paused: false, camYaw: 0, messages: [], audioEvents: [], input: leeg(),
  addMessage(m) { this.messages.push(m); },
});

const host = wereld('tammo');
N.startHost(host, INFO, { seed: 5 });
const l1 = createLink({ latency: 0.03, jitter: 0.01, seed: 2 }), l2 = createLink({ latency: 0.03, jitter: 0.01, seed: 3 });
N.addGuest(host, l1.a); N.addGuest(host, l2.a);
const g1 = wereld('anita'), g2 = wereld('anita');
N.startClient(g1, l1.b, INFO, {}); N.startClient(g2, l2.b, INFO, {});
const stap = (secs) => {
  for (let k = 0; k < Math.round(60 * secs); k++) {
    N.tickCoopNet(host, 1 / 60); N.tickCoopNet(g1, 1 / 60); N.tickCoopNet(g2, 1 / 60);
    l1.advance(1 / 60); l2.advance(1 / 60);
    host.time += 1 / 60; g1.time += 1 / 60; g2.time += 1 / 60;
  }
};
stap(3);
ok(g1.coopNet && g1.coopNet.joined && g2.coopNet && g2.coopNet.joined, 'beide gasten zijn binnen');

const pak = { def: { id: 'gast-scene', beats: [] }, lines: [{ speaker: 'Tessa', text: 'Hoi', at: 0, dur: 2 }], duration: 4, anchor: { x: 1, y: 2, facing: 0, z: 0 }, cine: {} };

// 1. gast 1 start een scène
ok(C.cutGastStartDeel(g1, pak) === true, 'gast 1 deelt zijn scène');
stap(2);
await new Promise((r) => setTimeout(r, 500)); // cutGastSpeel laadt cutscenehost.js lui
ok(spoor(host, 'gast-rol').length + spoor(host, 'gast-wacht').length >= 1, 'de host heeft de scène van de gast gekregen en speelt mee');
ok(spoor(g2, 'gast-compleet').length === 1, 'gast 2 krijgt de scène van gast 1 (via de host)');
ok(spoor(g1, 'gast-compleet').length === 0 && spoor(g1, 'gast-rol').length === 0, 'gast 1 krijgt zijn eigen scène niet nog eens terug');

// 2. elke kopie loopt op zijn eigen klok: geen tijdberichten van een host voor een scène van een gast
ok(!g2.coopCutHost, 'gast 2 volgt geen host-tijd voor de scène van een gast');

// 3. overslaan is lokaal: de 'cutend' van de host (overslaan) stopt de kopie van een gast niet
g2.coopCutBezig = 1000001; g2.coopCutHost = { id: 1000001, t: 1, at: Date.now() };
ok(C.cutGastDoorspelen(g2, 1000001) === true && g2.coopCutBezig === 1000001 && !g2.coopCutHost, 'overslaan bij een ander stopt mijn scène niet');

const echt = opslagSchrijfsels.filter((k) => ['gde-save-v1', 'gde-settings', 'gde-prestaties-v1'].includes(k)); // de opslag is in het geheugen (node3d.mjs); de drie echte sleutels blijven onaangeroerd
ok(echt.length === 0, 'geen echte opslag beschreven: ' + echt.join(','));
console.log(`gaststartscene_test: ${checks} ok`);
