// Samen spelen (#95): WebRTC-datakanaal via een kamercode. De host maakt een
// aanbod, versleutelt het met de kamercode (sigcrypto.js) en zet het op de
// openbare brokers (brokers.js); de gast haalt het op, antwoordt versleuteld en
// het kanaal gaat direct tussen de twee spelers, met openbare STUN-servers om
// door routers heen te komen (netconfig.js). Werkt in browser en Electron.
// Dit wordt alleen gestart na de toestemming van de speler (net/consent.js).
// pcFactory en signaler worden meegegeven, zodat tests geen echt netwerk raken.

import { encryptBlob, decryptBlob, topicFor } from './sigcrypto.js';
import { ICE_SERVERS, TIMEOUTS } from './netconfig.js';
import { devWarn } from '../devwarn.js';

export const rtcSupported = () => typeof RTCPeerConnection !== 'undefined';
const MAX_SDP = 20000;
// #589: een datachannel kan in theorie grote frames aan; alles wat groter is dan een snapshot of
// EXTRA-bericht hoeft nooit in het spel te komen. Te grote frames worden stil weggegooid.
export const MAX_CHANNEL_BYTES = 65536;

export const defaultPc = (iceServers) => new RTCPeerConnection({ iceServers, iceCandidatePoolSize: 0 });
const GEEN_RTC = 'Een kamercode werkt niet op dit apparaat. Gebruik het IP-adres, of probeer een andere computer.';
const maakPc = (pcFactory, iceServers) => { try { return pcFactory(iceServers); } catch (e) { throw new Error(GEEN_RTC); } }; // zonder dit kwam een Engelse systeemmelding bij de speler

function waitGathered(pc, ms) {
  return new Promise((resolve) => {
    if (pc.iceGatheringState === 'complete') return resolve();
    let t;
    const done = () => { pc.removeEventListener('icegatheringstatechange', on); clearTimeout(t); resolve(); };
    const on = () => { if (pc.iceGatheringState === 'complete') done(); };
    t = setTimeout(done, ms);
    pc.addEventListener('icegatheringstatechange', on);
  });
}

// Transport met de vorm van memtransport: send(bytes), onmessage, isOpen(), close().
function wrapChannel(ch, pc) {
  ch.binaryType = 'arraybuffer';
  const tr = {
    onmessage: null, onstate: null, dispose() {},
    isOpen: () => ch.readyState === 'open',
    buffered: () => ch.bufferedAmount || 0, // #1592: de wachtrij van het kanaal, voor de snapshotlus
    send(bytes) { if (ch.readyState !== 'open') return false; try { ch.send(bytes); return true; } catch (e) { return false; } },
    close() { try { ch.close(); pc.close(); } catch (e) { devWarn('rtcroom', e); } },
  };
  ch.onmessage = (e) => {
    const d = e.data;
    const n = typeof d === 'string' ? d.length : (d && d.byteLength) || 0;
    if (n > MAX_CHANNEL_BYTES) return; // #589: geen enorme frame doorgeven aan de codec
    if (tr.onmessage) tr.onmessage(typeof d === 'string' ? new TextEncoder().encode(d) : new Uint8Array(d));
  };
  ch.onopen = () => { if (tr.onstate) tr.onstate('open'); };
  ch.onclose = () => { if (tr.onstate) tr.onstate('closed'); };
  return tr;
}

function readSdp(text, type) {
  let o; try { o = JSON.parse(text); } catch (e) { return null; }
  if (!o || o.type !== type || typeof o.sdp !== 'string' || o.sdp.length > MAX_SDP) return null;
  return o;
}

// env: { pcFactory, signaler (MultiSignaler-achtig), iceServers?, timeouts?, onstate(state, info) }
// Geeft { transport, cancel() }. onstate: 'wacht' | 'verbinden' | 'open' | 'fout' (info = Nederlandse tekst).
export async function hostRoom(room, env) {
  const { pcFactory = defaultPc, signaler, iceServers = ICE_SERVERS, timeouts = TIMEOUTS, onstate = () => {} } = env;
  const pc = maakPc(pcFactory, iceServers);
  const ch = pc.createDataChannel('gde-coop', { ordered: false, maxRetransmits: 0 });
  const transport = wrapChannel(ch, pc);
  let ended = false, timer = null;
  const fail = (txt) => { if (!ended) { ended = true; onstate('fout', txt); cancel(); } };
  const cancel = () => { ended = true; clearTimeout(timer); try { signaler.close(); } catch (e) { devWarn('rtcroom', e); } try { pc.close(); } catch (e) { devWarn('rtcroom', e); } }; // #589: ook een open kanaal hoort bij het opruimen dicht
  const opened = transport.onstate;
  transport.onstate = (s) => { if (s === 'open') { ended = true; clearTimeout(timer); try { signaler.close(); } catch (e) { devWarn('rtcroom', e); } onstate('open'); } if (opened) opened(s); };
  // Eerst wachten tot een medespeler de code gebruikt (lang: tijd om de code door te geven), daarna pas de tijd om echt te verbinden.
  // Eén timer voor allebei liet de uitnodiging na 30 s verlopen, ook als de vriend de code nog moest overnemen.
  const MELDING = 'Er kwam geen verbinding tot stand. Controleer de code en probeer het opnieuw.';
  timer = setTimeout(() => fail(MELDING), timeouts.wait ?? timeouts.connect);
  let blob, topic;
  try {
    await pc.setLocalDescription(await pc.createOffer());
    await waitGathered(pc, timeouts.gather);
    blob = await encryptBlob(room, JSON.stringify({ type: 'offer', sdp: pc.localDescription.sdp }));
    topic = await topicFor(room);
  } catch (e) { fail('Het aanbod voor je medespeler kon niet worden gemaakt. Probeer het opnieuw, of gebruik het IP-adres.'); return { transport, cancel }; }
  let beantwoord = false;
  signaler.host(topic, blob, async (ablob) => {
    if (ended || beantwoord) return true; // #1059: een aanbod hoort bij één antwoord; een tweede gast op hetzelfde aanbod mag de lopende verbinding niet slopen
    let txt = null; try { txt = await decryptBlob(room, ablob); } catch (e) { txt = null; }
    const ans = txt && readSdp(txt, 'answer');
    if (!ans) return false; // verkeerde code of geknoeid bericht: negeren
    if (ended || beantwoord) return true;
    beantwoord = true;
    onstate('verbinden');
    clearTimeout(timer); timer = setTimeout(() => fail(MELDING), timeouts.connect); // het antwoord is binnen: nu telt de verbindingstijd
    try { await pc.setRemoteDescription({ type: 'answer', sdp: ans.sdp }); } catch (e) { fail('Het antwoord van je medespeler klopte niet.'); }
    return true;
  });
  onstate('wacht');
  return { transport, cancel };
}

// wat een speler zelf kan doen; een kale "lukte niet" liet hem vastzitten
const NIET_GELUKT = 'De verbinding lukte niet. Zet beide apparaten op hetzelfde netwerk (op een Mac: sta Lokaal netwerk toe voor dit spel) of kies in de wachtkamer Verbinding testen.';

export async function joinRoom(room, env) {
  const { pcFactory = defaultPc, signaler, iceServers = ICE_SERVERS, timeouts = TIMEOUTS, onstate = () => {} } = env;
  const pc = maakPc(pcFactory, iceServers);
  let ended = false, transport = null;
  const fail = (txt) => { if (!ended) { ended = true; onstate('fout', txt); cancel(); } };
  const cancel = () => { ended = true; clearTimeout(timer); try { signaler.close(); } catch (e) { devWarn('rtcroom', e); } try { pc.close(); } catch (e) { devWarn('rtcroom', e); } }; // #589: ook een open kanaal hoort bij het opruimen dicht
  const timer = setTimeout(() => fail('Er kwam geen verbinding tot stand. Controleer de code en of het spel open staat.'), timeouts.connect);
  let failedNu = null; const failed = new Promise((resolve) => { failedNu = resolve; }); // #1059: ook een ICE-fout of een verhuisde kamer meldt zich meteen, niet pas na de hele verbindtijd
  const opened = new Promise((resolve) => {
    pc.ondatachannel = (e) => {
      transport = wrapChannel(e.channel, pc);
      const prev = transport.onstate;
      transport.onstate = (s) => { if (s === 'open') { ended = true; clearTimeout(timer); try { signaler.close(); } catch (er) { devWarn('rtcroom', er); } onstate('open'); } if (prev) prev(s); };
      resolve(transport);
    };
  });
  onstate('wacht');
  try { pc.addEventListener('connectionstatechange', () => { if (pc.connectionState === 'failed' && !ended) { ended = true; clearTimeout(timer); onstate('fout', NIET_GELUKT); failedNu({ tekst: NIET_GELUKT }); try { signaler.close(); } catch (e) { devWarn('rtcroom', e); } try { pc.close(); } catch (e) { devWarn('rtcroom', e); } } }); } catch (e) { devWarn('rtcroom', e); }
  signaler.join(await topicFor(room), async (blob, reply) => {
    if (ended) return true;
    let txt = null; try { txt = await decryptBlob(room, blob); } catch (e) { txt = null; }
    const verh = txt && leesVerhuisd(txt); // #1059: de opvolger woont in een andere kamer (verhuisd-naar)
    if (verh) { ended = true; clearTimeout(timer); try { signaler.close(); } catch (e) { devWarn('rtcroom', e); } try { pc.close(); } catch (e) { devWarn('rtcroom', e); } failedNu({ tekst: 'verhuisd', verhuisd: verh }); return true; }
    const off = txt && readSdp(txt, 'offer');
    // Een bericht dat niet te lezen is komt van een vreemde (het onderwerp is openbaar): negeren en blijven wachten op het echte aanbod, zoals de host
    // met een onleesbaar antwoord doet. De time-out meldt dan alsnog dat er geen verbinding kwam (audit 13-12).
    if (!off) return false;
    verwerkAanbod(off, reply);
    return true;
  });
  async function verwerkAanbod(off, reply) {
    try {
      onstate('verbinden');
      await pc.setRemoteDescription({ type: 'offer', sdp: off.sdp });
      await pc.setLocalDescription(await pc.createAnswer());
      await waitGathered(pc, timeouts.gather);
      reply(await encryptBlob(room, JSON.stringify({ type: 'answer', sdp: pc.localDescription.sdp })));
    } catch (e) { fail('Het aanbod klopte niet.'); }
  }
  // #1719: het handvat noemt zijn transport, net als hostRoom. lobbyui.js (annuleerWachtend) breekt alleen een verbinding af die nog niet open is; zonder
  // dit veld leek elk join-handvat 'wachtend' en sloot het sluiten van de wachtkamer (overdracht) of van het wachtscherm (hervat) de open verbinding van de gast.
  return { opened, cancel, failed, get transport() { return transport; } };
}

// #1059: `verhuisd-naar`. De opvolger die zijn afgesproken kamer niet kon openen zet onder die oude code een versleuteld bericht met de nieuwe kamer;
// wie nog bij de oude kamer zoekt (joinRoom) krijgt dat in plaats van een aanbod en volgt de verwijzing. Alleen de kamercode gaat mee, geen adres.
const KAMER_RE = /^[A-Za-z0-9_-]{4,32}$/;
export function leesVerhuisd(txt) {
  let o; try { o = JSON.parse(txt); } catch (e) { return null; }
  return o && o.type === 'moved' && typeof o.kamer === 'string' && KAMER_RE.test(o.kamer) ? o.kamer : null;
}
export async function verwijsKamer(oud, nieuw, env) {
  const { signaler } = env;
  if (!KAMER_RE.test(nieuw)) throw new Error('ongeldige kamer');
  const blob = await encryptBlob(oud, JSON.stringify({ type: 'moved', kamer: nieuw }));
  const topic = await topicFor(oud);
  signaler.host(topic, blob, () => false);
  return { stop() { try { signaler.close(); } catch (e) { devWarn('rtcroom', e); } } };
}
