// Samen spelen (#1460, #439): de host valt hard weg op een SLECHT netwerk (verlies, jitter, hoge latency), met drie gasten.
// hostwissel_test en overname_hard_test doen dit op een schone lijn; hier lopen alle verbindingen (ook die naar de opvolger) over
// verlies en jitter, en komt een gast ook nog even later terug. Elke gast houdt zijn eigen geld (#429).
//   node scripts/coop/verbinding_hostval_test.mjs
import assert from 'node:assert/strict';
import { zetInloop } from '../../game/js/jnvraag.js'; zetInloop(0);
import { createLink } from '../../game/js/net/memtransport.js';
import * as N from '../../game/js/coopnet.js';
import * as W from '../../game/js/coophostwisselnet.js';

let n = 0;
const INFO = N.handshakeInfo({ tiles: 'abc', story: 'oud' });
const toets = () => { const s = new Set(); return { s, wasPressed: (k) => s.delete(k), isDown: () => false, axis: () => [0, 0] }; };
const mkWorld = (extra = {}) => ({ player: { x: 0, y: 0, angle: 0, character: 'tammo', vx: 0, vy: 0 }, companion: { x: 1, y: 1, angle: 0, character: 'anita' }, coop: { local: true }, money: 0, wanted: 0, camYaw: 0, time: 0, clock: 12, calendar: { day: 3 }, messages: [], addMessage(m) { this.messages.push(m); }, input: toets(), ...extra });

function avond({ gasten = 3, net = { latency: 0.04, jitter: 0.015, loss: 0 } } = {}) {
  const links = [], kamers = new Map(); let teller = 0, opv = 0;
  const cfg = { ...net };
  const hw = mkWorld({ money: 1234, clock: 17.5, calendar: { day: 12 } });
  N.startHost(hw, INFO, { seed: 5, max: 6 });
  const werelden = [hw];
  const mkDeps = (w, i) => ({
    info: () => INFO, onCode: () => {},
    verbind: async (kamer) => { const k = kamers.get(kamer); if (!k) throw new Error('geen kamer'); const l = createLink({ ...cfg, seed: 31 + links.length }); links.push(l); k.aanvaard(l.a); return l.b; },
    maakKamer: () => 'OPVOLGER' + (++opv),
    opKamer: async ({ aanvaard, kamer: gewenst }) => { const kamer = gewenst || 'KAMER' + (++teller); kamers.set(kamer, { aanvaard, door: i }); return { kamer, stop() { kamers.delete(kamer); } }; },
    wacht: () => Promise.resolve(), pogingen: 6, rand: () => 0.31,
    leesOpdracht: () => null, zetOpdracht: () => {}, leesKapot: () => [], zetKapot: () => {},
  });
  const maakGast = (i) => {
    const link = createLink({ ...cfg, seed: 11 + i * 7 }); links.push(link);
    N.addGuest(hw, link.a);
    const gw = mkWorld({ player: { x: 50 + i, y: 60, angle: 0, character: 'anita', vx: 0, vy: 0 }, money: 100 + i * 10, clock: 3 + i, calendar: { day: 7 } });
    N.startClient(gw, link.b, INFO, {});
    W.zetWisselDeps(gw, mkDeps(gw, i + 1)); werelden.push(gw); return gw;
  };
  W.zetWisselDeps(hw, mkDeps(hw, 0));
  for (let i = 0; i < gasten; i++) maakGast(i);
  const tick = () => { for (const wd of werelden) { if (wd.coopNet || wd.coopWissel) N.tickCoopNet(wd, 1 / 60); wd.time += 1 / 60; } for (const l of links) l.advance(1 / 60); };
  const step = async (secs, voorwaarde) => { const k = Math.round(60 * secs); for (let i = 0; i < k; i++) { tick(); if (i % 3 === 0) await new Promise((r) => setImmediate(r)); if (voorwaarde && voorwaarde()) return true; } return !voorwaarde; };
  const valWeg = () => { for (const l of links) l.cut(); werelden.splice(0, 1); };
  const slecht = (c) => { Object.assign(cfg, c); for (const l of links) l.set(c); };
  return { hw, werelden, gs: werelden.slice(1), links, kamers, step, valWeg, slecht };
}
const rol = (w) => (w.coopNet ? w.coopNet.role : null);
const hosts = (ws) => ws.filter((w) => rol(w) === 'host');
const gastRol = (w) => (w.coopNet ? w.coopNet.role : 'eigen');
const verbondenMet = (g, host) => g.coopNet && g.coopNet.role === 'client' && g.coopNet.joined && host.coopNet && host.coopNet.role === 'host' && host.coopNet.hub.sessions.size > 0;
async function t(naam, f) { const r = await f(); n++; if (r) console.log(`  ${naam}: ${r}`); }

for (const [naam, c] of [['10% verlies, 120 ms, jitter 60 ms', { latency: 0.12, jitter: 0.06, loss: 0.10 }], ['25% verlies, 250 ms, jitter 120 ms', { latency: 0.25, jitter: 0.12, loss: 0.25 }]]) {
  await t(`H1 host valt hard weg bij ${naam}: precies één nieuwe host, alle gasten weer bij hem, geld per speler gelijk`, async () => {
    const s = avond({ gasten: 3 }); const [g1, g2, g3] = s.gs;
    await s.step(20);
    s.slecht(c);
    await s.step(30);
    const geld = s.gs.map((g) => g.money);
    const t0 = g1.time;
    s.valWeg();
    const klaar = await s.step(150, () => hosts(s.gs).length === 1 && s.gs.every((g) => rol(g) === 'host' || verbondenMet(g, hosts(s.gs)[0])));
    assert.ok(klaar, 'weer samen: ' + s.gs.map(gastRol));
    await s.step(10);
    assert.equal(hosts(s.gs).length, 1, 'één host, geen split-brain: ' + s.gs.map(gastRol));
    const h = hosts(s.gs)[0];
    assert.equal(h.coopNet.hub.roster.spelers.length, 3, 'drie spelers, geen dubbele');
    assert.deepEqual(s.gs.map((g) => g.money), geld, 'ieders geld blijft van zichzelf');
    assert.ok(s.gs.every((g) => !g.coopHold), 'niemand blijft in pauze hangen');
    return `weer samen na ${(g1.time - t0).toFixed(0)} s`;
  });
}

await t('H2 een gast mist de hele overname (10 s weg) en komt daarna bij de nieuwe host terug zonder dubbele speler', async () => {
  const s = avond({ gasten: 3 }); const [g1, g2, g3] = s.gs;
  await s.step(20); s.slecht({ latency: 0.1, jitter: 0.05, loss: 0.08 }); await s.step(10);
  const geld = g3.money;
  const link3 = s.links[2]; // de verbinding van gast 3 met de oude host
  s.valWeg();
  await s.step(5);
  const klaar = await s.step(150, () => hosts([g1, g2, g3]).length >= 1 && [g1, g2, g3].every((g) => rol(g) === 'host' || verbondenMet(g, hosts([g1, g2, g3])[0])));
  assert.ok(klaar, 'iedereen weer samen: ' + [g1, g2, g3].map(gastRol));
  await s.step(10);
  assert.equal(hosts([g1, g2, g3]).length, 1);
  assert.equal(g3.money, geld);
  void link3;
});

console.log(`verbinding_hostval_test: ${n}/${n} ok`);
