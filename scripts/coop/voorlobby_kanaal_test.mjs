// Samen spelen (#1719, Electron k2-opening-fix): de gast ging 2 s na de overdracht uit de wachtkamer op 'lost' en kwam nooit terug.
// Oorzaak (gemeten): main.js -> voorTick -> ruim() sluit de wachtkamer van de gast (lobbyui.js close -> cleanup -> annuleerWachtend). Dat
// breekt een join-handvat af als zijn transport niet open is, maar het handvat van net/rtcroom.js joinRoom noemde geen transport: elk
// join-handvat leek 'wachtend' en pc.close() sloot de open verbinding van de gast (host: ICE disconnected op hetzelfde moment). Het wachtscherm
// (coophold.js) herstelde de verbinding, maar sloot hem bij 'hervat' opnieuw op dezelfde manier: een lus van verbinden en verbreken.
// Deze test draait de echte lobbyui.js (wachtkamer van de gast), de echte joinRoom (alleen de peerconnection en de signalering zijn nep),
// de echte stroom (multiplayerprelobbyflow.js), session.js, hub.js en coopnet.js in de volgorde van de logs.
//   node scripts/coop/voorlobby_kanaal_test.mjs
import assert from 'node:assert/strict';

globalThis.WebSocket = class { constructor() { this.readyState = 1; } send() {} close() { this.readyState = 3; } };
globalThis.window = globalThis; globalThis.addEventListener ??= () => {}; globalThis.removeEventListener ??= () => {};
globalThis.navigator ??= {};
globalThis.RTCPeerConnection = class { close() {} }; // rtcSupported(): de lobby biedt de kamercode alleen met WebRTC; de echte verbinding komt uit pcFactory
const geheugen = new Map();
globalThis.localStorage = { getItem: (k) => (geheugen.has(k) ? geheugen.get(k) : null), setItem: (k, v) => geheugen.set(k, String(v)), removeItem: (k) => geheugen.delete(k) }; // nooit de echte opslag

const { mountLobby } = await import('../../game/js/lobbyui.js');
const { joinRoom } = await import('../../game/js/net/rtcroom.js');
const { createLink, makeRng } = await import('../../game/js/net/memtransport.js');
const N = await import('../../game/js/coopnet.js');
const { maakVoorStroom } = await import('../../game/js/multiplayerprelobbyflow.js');
const { FASE } = await import('../../game/js/multiplayerprelobby.js');
const { setGate } = await import('../../game/js/coopgate.js');

let n = 0;
const t = async (naam, f) => { await f(); n++; };
const slaap = (ms) => new Promise((r) => setTimeout(r, ms));
const INFO = N.handshakeInfo({ tiles: '-', story: 'nieuw' });
const mkWorld = () => ({ player: { x: 0, y: 0, angle: 0, character: 'anita', vx: 0, vy: 0 }, companion: { x: 1, y: 1, angle: 0, character: 'tammo' }, coop: { local: true }, money: 0, wanted: 0, camYaw: 0.5, time: 0, messages: [], addMessage(m) { this.messages.push(m); }, input: { axis: () => [0, 0], isDown: () => false } });
function fakeRoot() {
  const r = { innerHTML: '', listeners: {} };
  r.querySelector = () => null; r.querySelectorAll = () => []; r.contains = () => true;
  r.addEventListener = (ev, f) => { (r.listeners[ev] || (r.listeners[ev] = [])).push(f); };
  return r;
}

// Een nep-peerconnection met één datakanaal over een geheugentransport: pc.close() sluit het kanaal aan beide kanten, zoals in Chromium.
function nepVerbinding(l) {
  const ch = { readyState: 'open', bufferedAmount: 0, onmessage: null, onopen: null, onclose: null, gesloten: 0,
    send(b) { if (this.readyState !== 'open') throw new Error('dicht'); l.b.send(new Uint8Array(b)); },
    close() { if (this.readyState === 'closed') return; this.readyState = 'closed'; this.gesloten++; l.cut(); if (this.onclose) this.onclose(); } };
  l.b.onmessage = (bytes) => { if (ch.onmessage) ch.onmessage({ data: bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) }); };
  const pc = { ondatachannel: null, connectionState: 'connected', iceGatheringState: 'complete', addEventListener() {}, removeEventListener() {}, close() { ch.close(); } };
  return { ch, pc };
}

await t('#1719: de wachtkamer van de gast sluit bij de overdracht en laat de open verbinding staan; de gast blijft ok en krijgt de wereld', async () => {
  let klok = 0;
  const host = maakVoorStroom({ info: INFO, caps: N.CAPS, naam: 'Anne', nu: () => klok, rand: makeRng(3) }); // zoals multiplayerprelobbyui.js
  host.hooks.startHost('kamer', () => {});
  const gast = maakVoorStroom({ info: INFO, caps: N.CAPS, naam: 'Bram', nu: () => klok, rand: makeRng(30) });
  const links = [], kanalen = [];
  // de echte joinRoom van net/rtcroom.js; alleen de peerconnection en de brokers zijn nep
  const seam = async (kamer, env) => {
    try { env.signaler && env.signaler.close && env.signaler.close(); } catch (e) { /* nep */ }
    const l = createLink({ latency: 0.03, seed: 40 + links.length }); links.push(l); host.hooks.addGuest(l.a);
    const v = nepVerbinding(l); kanalen.push(v.ch);
    const h = await joinRoom(kamer, { ...env, pcFactory: () => v.pc, signaler: { join() {}, close() {} }, timeouts: { connect: 60000, gather: 10 } });
    setTimeout(() => { v.pc.ondatachannel({ channel: v.ch }); if (v.ch.onopen) v.ch.onopen(); }, 5);
    return h;
  };
  const root = fakeRoot();
  const view = mountLobby(root, gast.hooks, { wizard: true, keuze: null, startGate: true, spelNaam: '', toegestemd: true, joinRoom: seam });
  const lobbyStap = (sec, dt = 0.1) => { for (let i = 0; i < sec / dt; i++) { klok += dt; host.tick(dt); gast.tick(dt); for (const l of links) l.advance(dt); } };
  const tikker = setInterval(() => lobbyStap(0.2), 5);
  const ok = await view.begin({ soort: 'code', invoer: { room: 'XCAHV-JZC7Q' } }, { pogingen: 1, pollMs: 10, maxVerbindMs: 5000 });
  clearInterval(tikker);
  assert.equal(ok, true, 'de gast is via de echte joinRoom in de wachtkamer: ' + view.state().step + ' ' + view.state().error);
  const sessie = gast.st.gast.ses;
  assert.equal(sessie.status, 'ok');
  assert.deepEqual([...sessie.caps].sort(), [...N.CAPS].sort(), 'de sessie uit de wachtkamer kent wat de wereld kent (snaptijd, pvp): ' + JSON.stringify(sessie.caps));
  host.hooks.startSpel(); gast.hooks.vraagStart(); lobbyStap(1);
  assert.equal(host.fase(), FASE.LADEN);
  const hw = mkWorld(), gw = mkWorld();
  host.bootKlaar(); setGate(false);
  host.neemOverHost((o) => N.startHost(hw, INFO, { voorHub: o.hub, laadSync: o.laadSync, seed: o.seed }));
  gast.bootKlaar(); lobbyStap(1);
  assert.equal(gast.kanOvernemenGast(), true);
  gast.neemOverGast((o) => N.startClient(gw, o.transport, INFO, { voorSessie: o.session, voorToken: o.token }));
  // voorTick (multiplayerprelobbyui.js) in het volgende beeld: de gast is overgenomen, ruim() sluit zijn wachtkamer
  view.close();
  assert.equal(kanalen[0].gesloten, 0, 'het sluiten van de wachtkamer mag de open verbinding van de gast niet sluiten');
  let kreeg = 0;
  for (let i = 0; i < 60 * 4; i++) { N.tickCoopNet(hw, 1 / 60); N.tickCoopNet(gw, 1 / 60); for (const l of links) l.advance(1 / 60); hw.time += 1 / 60; gw.time += 1 / 60; if (sessie.world && sessie.world()) kreeg++; }
  assert.equal(sessie.status, 'ok', 'gast na de overdracht: ' + sessie.status);
  assert.equal(hw.coopNet.hub.roster.spelers.find((s) => s.slot === 1).verbinding, 'ok', 'de host ziet de gast');
  assert.ok(kreeg > 30, 'de snapshots van de host komen aan (de gast bevestigde zijn wereld): ' + kreeg);
  assert.ok(!gw.coopHold && !hw.coopHold, 'geen wachtscherm');
  N.stopCoopNet(gw); N.stopCoopNet(hw);
});

await t('het join-handvat noemt zijn transport zodra het kanaal er is (lobbyui annuleerWachtend breekt alleen een wachtende verbinding af)', async () => {
  const l = createLink({ latency: 0.01, seed: 9 }); const v = nepVerbinding(l);
  const h = await joinRoom('XCAHV-JZC7Q', { pcFactory: () => v.pc, signaler: { join() {}, close() {} }, timeouts: { connect: 60000, gather: 10 } });
  assert.equal(h.transport, null, 'nog geen kanaal: wachtend');
  v.pc.ondatachannel({ channel: v.ch }); v.ch.onopen();
  assert.equal(await h.opened, h.transport, 'het handvat geeft hetzelfde transport');
  assert.equal(h.transport.isOpen(), true);
  h.cancel(); assert.equal(v.ch.gesloten, 1, 'cancel sluit nog steeds');
});

console.log(`voorlobby_kanaal_test: ${n} onderdelen groen`);
process.exit(0);
