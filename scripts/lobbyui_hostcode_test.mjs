// Samen spelen (#1844): wie het spel opent bewaart de kamercode, net als een gast. Uitnodigen en Spelers lezen die.
//   node scripts/lobbyui_hostcode_test.mjs
import assert from 'node:assert/strict';

const pcs = []; const sockets = []; let kanaalOpen = false;
globalThis.WebSocket = class {
  constructor(url) { this.url = url; this.sent = []; this.readyState = 0; sockets.push(this); setTimeout(() => { this.readyState = 1; if (this.onopen) this.onopen(); }, 0); }
  send(t) { this.sent.push(t); } close() { this.readyState = 3; }
};
globalThis.RTCPeerConnection = class {
  constructor() { this.closed = false; this.iceGatheringState = 'complete'; pcs.push(this); }
  createDataChannel() { return { readyState: 'connecting', send() {}, close() {}, addEventListener() {} }; }
  async createOffer() { return { type: 'offer', sdp: 'v=0 aanbod' }; }
  async setRemoteDescription() {}
  async createAnswer() { return { type: 'answer', sdp: 'v=0 antwoord' }; }
  async setLocalDescription(d) { this.localDescription = d; if (kanaalOpen && this.ondatachannel) setTimeout(() => { const ch = { readyState: 'open', send() {}, close() {} }; this.ondatachannel({ channel: ch }); if (ch.onopen) ch.onopen(); }, 5); }
  addEventListener() {} removeEventListener() {}
  close() { this.closed = true; }
};
globalThis.window = globalThis;
globalThis.navigator ??= {};

const CONFIG = await import('../game/js/net/netconfig.js');
CONFIG.TIMEOUTS.connect = 400; CONFIG.TIMEOUTS.fallbackAfter = 60000;
const { mountLobby } = await import('../game/js/lobbyui.js');
const tick = (ms = 20) => new Promise((r) => setTimeout(r, ms));
const root = { innerHTML: '', handlers: [], querySelector: () => null, contains: () => true, addEventListener(ev, f) { this.handlers.push(f); } };
root.click = (act) => root.handlers.forEach((h) => h({ target: { closest: () => ({ dataset: { act } }) } }));
const codes = [];
const hub = { roster: { max: 4, spelers: [] }, vrijePlekken: 0 };
const hooks = { startHost: () => hub, addGuest() {}, startClient() {}, setMax: (m) => m, onCode: (c) => codes.push(c) };
const lobby = mountLobby(root, hooks);
root.click('kies-host'); root.click('route-kamer'); await tick(); root.click('akkoord');
for (let i = 0; i < 100 && !lobby.state().code; i++) await tick(20);
assert.ok(lobby.state().code, 'wie het spel opent krijgt een code: ' + JSON.stringify([lobby.state().step, lobby.state().error]));
assert.deepEqual(codes, [lobby.state().code], 'en die code wordt bewaard');
lobby.close();
console.log('lobbyui_hostcode_test: ok');
process.exit(0);
