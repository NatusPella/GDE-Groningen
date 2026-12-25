// Samen spelen-testbank (#983): de nep-MQTT-broker (scripts/coop/fakemqtt.mjs) met de echte LijstSignaler, Serverlijst
// en MultiSignaler van het spel. Geen echt netwerk: alleen 127.0.0.1.
//   node scripts/coop/fakemqtt_test.mjs
import assert from 'node:assert/strict';
import { startFakeMqtt } from './fakemqtt.mjs';
import { LijstSignaler, MultiSignaler, mqtt } from '../../game/js/net/brokers.js';
import { LIJST, Serverlijst, maakAankondiger } from '../../game/js/net/serverlijst.js';
import { PROTO } from '../../game/js/net/protocol.js';
import { topicFor } from '../../game/js/net/sigcrypto.js';
import { hostRoom, joinRoom, verwijsKamer } from '../../game/js/net/rtcroom.js';

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const until = async (f, ms, wat) => { const e = Date.now() + ms; while (Date.now() < e) { if (f()) return; await sleep(30); } throw new Error('time-out: ' + wat); };
let n = 0; const t = async (naam, f) => { await f(); n++; console.log('  ' + naam); };
const broker = await startFakeMqtt();
const CFG = { TRACKERS: [], MQTT_BROKERS: [`ws://127.0.0.1:${broker.port}`], PEERJS: { host: '127.0.0.1', port: 1, path: '/', key: 'x', secure: false } };
const env = { socket: (url) => { const ws = new WebSocket(url); ws.binaryType = 'arraybuffer'; return ws; } };
const TO = { connect: 5000, wait: 5000, gather: 50, broker: 3000, fallbackAfter: 3000 };
const pcReg = new Map(); let pcSeq = 0;
function makePc() {
  const id = 'pc' + ++pcSeq;
  const mkCh = () => ({ readyState: 'connecting', onmessage: null, onopen: null, onclose: null, peer: null, binaryType: '', send() {}, close() { this.readyState = 'closed'; } });
  const pc = {
    id, iceGatheringState: 'complete', ondatachannel: null, channel: null, peer: null, closed: false,
    addEventListener() {}, removeEventListener() {},
    createDataChannel() { const ch = mkCh(); pc.channel = ch; return ch; },
    async createOffer() { return { type: 'offer', sdp: `v=0 FAKE ${id} offer` }; },
    async createAnswer() { return { type: 'answer', sdp: `v=0 FAKE ${id} answer` }; },
    async setLocalDescription(d) { pc.localDescription = d; },
    async setRemoteDescription(d) {
      const other = /FAKE (pc\d+)/.exec(d.sdp)[1]; pc.peer = pcReg.get(other);
      if (d.type === 'answer') {
        pc.peer.peer = pc;
        const a = pc.channel, b = mkCh(); b.peer = a; a.peer = b; pc.peer.channel = b;
        setTimeout(() => { if (pc.peer.ondatachannel) pc.peer.ondatachannel({ channel: b }); a.readyState = 'open'; b.readyState = 'open'; a.onopen && a.onopen(); b.onopen && b.onopen(); }, 5);
      }
    },
    close() { pc.closed = true; },
  };
  pcReg.set(id, pc);
  return pc;
}
async function publishRaw(topic, payload) {
  const ws = new WebSocket(`ws://127.0.0.1:${broker.port}`);
  ws.binaryType = 'arraybuffer';
  await new Promise((resolve, reject) => { ws.onopen = resolve; ws.onerror = reject; });
  ws.send(mqtt.connect('rogue' + Math.floor(Math.random() * 1e6)));
  await new Promise((resolve) => { ws.onmessage = () => resolve(); });
  ws.send(mqtt.publish(topic, payload, false));
  await sleep(30);
  ws.close();
}
const sluit = [];
try {
  await t('een aankondiging komt in de lijst van een tweede speler, zonder IP-adres of kamercode', async () => {
    const topic = await topicFor(LIJST.sleutel);
    const host = new LijstSignaler(CFG, env, { interval: 200 }); sluit.push(host);
    host.kondig(topic, maakAankondiger({ naam: 'Testspel', versie: '0.0.1', proto: PROTO, id: 'abcd12345', hub: () => ({ spelers: 1, max: 4, hostKey: 'k'.repeat(87) }) }));
    const lijst = new Serverlijst({ proto: PROTO, versie: '0.0.1' });
    const gast = new LijstSignaler(CFG, env); sluit.push(gast);
    gast.luister(topic, (tekst) => lijst.ontvang(tekst));
    await until(() => lijst.lijst().length === 1, 5000, 'rij in de lijst');
    const r = lijst.lijst()[0];
    assert.equal(r.naam, 'Testspel'); assert.equal(r.spelers, 1); assert.equal(r.max, 4); assert.equal(r.kan, true);
    for (const g of broker.gezien) assert.doesNotMatch(g.tekst, /\d+\.\d+\.\d+\.\d+/, 'geen IP-adres in een bericht');
  });
  await t('stoppen wist de vastgehouden rij', async () => {
    sluit[0].close(); await sleep(300);
    assert.equal([...broker.retained.keys()].filter((k) => k.startsWith('gde/lijst/')).length, 0);
  });
  await t('kamer: aanbod en antwoord via de broker (MultiSignaler)', async () => {
    const h = new MultiSignaler(CFG, env), g = new MultiSignaler(CFG, env); sluit.push(h, g);
    let antwoord = null, aanbod = null;
    h.host('topicx', 'AANBOD', (a) => { antwoord = a; });
    g.join('topicx', (o, reply) => { aanbod = o; reply('ANTWOORD'); });
    await until(() => antwoord && aanbod, 5000, 'aanbod en antwoord');
    assert.equal(aanbod, 'AANBOD'); assert.equal(antwoord, 'ANTWOORD');
  });
  await t('hostRoom blijft open na ongeldig antwoord op gde/coop/<topic>/a en een echte gast verbindt daarna', async () => {
    const room = 'K3J9D8F2MN';
    const topic = await topicFor(room);
    const hostSig = new MultiSignaler(CFG, env, { fallbackAfter: 3000, brokerTimeout: 3000 }); sluit.push(hostSig);
    const host = await hostRoom(room, { pcFactory: makePc, signaler: hostSig, timeouts: TO });
    await until(() => broker.retained.has(`gde/coop/${topic}/o`), 5000, 'vastgehouden aanbod');
    await publishRaw(`gde/coop/${topic}/a`, 'invalid-answer-blob');
    await sleep(250);
    assert.equal(hostSig.done, false, 'host blijft open na ongeldig antwoord');
    assert.equal(hostSig.closed, false, 'backends blijven open na ongeldig antwoord');
    assert.equal(broker.retained.has(`gde/coop/${topic}/o`), true, 'vastgehouden aanbod blijft staan');
    const guestSig = new MultiSignaler(CFG, env, { fallbackAfter: 3000, brokerTimeout: 3000 }); sluit.push(guestSig);
    const guest = await joinRoom(room, { pcFactory: makePc, signaler: guestSig, timeouts: TO });
    const gt = await guest.opened;
    await until(() => host.transport.isOpen() && gt.isOpen(), 5000, 'verbinding met echte gast');
    await until(() => hostSig.done, 5000, 'host sluit na geldig antwoord');
    host.cancel(); guest.cancel();
  });
  await t('verwijsKamer blijft open na een los antwoord op gde/coop/<topic>/a en een gast volgt de verwijzing', async () => {
    const oud = 'OUDEKAMER9', nieuw = 'NIEUWEKAMER9';
    const topic = await topicFor(oud);
    const redirectSig = new MultiSignaler(CFG, env, { fallbackAfter: 3000, brokerTimeout: 3000 }); sluit.push(redirectSig);
    const redirect = await verwijsKamer(oud, nieuw, { signaler: redirectSig });
    await until(() => broker.retained.has(`gde/coop/${topic}/o`), 5000, 'vastgehouden verwijzing');
    await publishRaw(`gde/coop/${topic}/a`, 'stray-answer-blob');
    await sleep(200);
    assert.equal(redirectSig.done, false, 'verwijzing blijft actief na los antwoord');
    assert.equal(redirectSig.closed, false, 'backends van verwijzing blijven open');
    assert.equal(broker.retained.has(`gde/coop/${topic}/o`), true, 'vastgehouden verwijzing blijft staan');
    const guestSig = new MultiSignaler(CFG, env, { fallbackAfter: 3000, brokerTimeout: 3000 }); sluit.push(guestSig);
    const guest = await joinRoom(oud, { pcFactory: makePc, signaler: guestSig, timeouts: TO });
    const f = await Promise.race([guest.failed, sleep(5000).then(() => null)]);
    assert.ok(f && f.verhuisd === nieuw, 'gast ontvangt verwijzing na los antwoord');
    redirect.stop(); guest.cancel();
  });
} finally { for (const s of sluit) { try { s.close(); } catch (e) { /* weg */ } } broker.close(); }
console.log(`fakemqtt_test: ${n}/5 ok`);
process.exit(n === 5 ? 0 : 1);
