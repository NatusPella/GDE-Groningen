// Coöp fase 4 (#95): protocol bovenop de codec. Handshake-controle en een
// kleine betrouwbare laag (volgnummers, bevestiging, herhaling) voor
// gebeurtenissen, zodat het ook werkt op een onbetrouwbaar kanaal met verlies
// en omwisseling. Pure logica, geen DOM, geen netwerk.

import { T, encodeJson, decodeJson, encodeSimple, readHeader } from './codec.js';

export const PROTO = 2; // 2: voertuigstaat en uiterlijk in de snapshot (codec 2, #428) plus bericht EXTRA (coopextra.js: voetgangers, dieren, verkeerslichten, objecten); oude en nieuwe versies weigeren elkaar

// Volgnummers zijn u16 met omslag: a is eerder dan b?
export const seqDiff = (a, b) => ((a - b) << 16) >> 16; // >0: a is nieuwer dan b
export const seqNewer = (a, b) => seqDiff(a, b) > 0;

// The identity of the loaded world (tileworld.js worldTilesId: the hashes of every tile, so also of the relief in them, #269): '-' until
// a world is loaded (the waiting room before loading). handshakeInfo (coopnet.js) sends it instead of '-'.
let worldTilesNow = '-';
export const setWorldTiles = (id) => { worldTilesNow = id ? String(id) : '-'; };
export const worldTiles = () => worldTilesNow;

// De host weigert een gast met een ander spel, andere tegels of ander verhaal.
// local en remote: { game, proto, version, tiles, story }. tiles '-' is een wereld die nog niet geladen is: dan telt alleen de versie
// (een andere wereldbouw met hetzelfde reliëf of zonder valt pas op als beide kanten hun wereld kennen).
export function checkHandshake(local, remote) {
  if (!remote || remote.game !== local.game) return { ok: false, reason: 'spel' };
  if (remote.proto !== local.proto) return { ok: false, reason: 'protocol' };
  if (remote.version !== local.version) return { ok: false, reason: 'versie' };
  if (remote.tiles !== local.tiles && remote.tiles !== '-' && local.tiles !== '-') return { ok: false, reason: 'tegels' };
  if (remote.story !== local.story) return { ok: false, reason: 'verhaal' };
  return { ok: true, reason: null };
}
// Nederlandse melding voor het lobbyscherm.
export const REASON_TEXT = {
  spel: 'Dit is niet hetzelfde spel.',
  protocol: 'De ander speelt een andere versie van samen spelen. Installeer allebei dezelfde versie, het liefst de nieuwste, en probeer het opnieuw.',
  versie: 'Andere versie van het spel. Installeer allebei dezelfde versie, het liefst de nieuwste, en probeer het opnieuw.',
  tegels: 'De wereldbestanden zijn verschillend. Werk beide spellen bij.',
  verhaal: 'Het verhaal is verschillend. Kies op beide kanten hetzelfde verhaal.',
  vol: 'De sessie zit al vol.',
  token: 'Deze verbinding kan niet hervat worden.',
  wachtwoord: 'Deze sessie heeft een wachtwoord. Vraag het aan wie het spel opende en probeer het opnieuw.',
  verbod: 'Je bent uit deze sessie verwijderd. Je kunt niet terugkomen.',
  gesloten: 'De verbinding is gesloten. Zit het spel vol, of is het spel gestopt?',
  'time-out': 'De ander antwoordt niet. Staat het spel open en is het klaar met laden? Probeer het over een halve minuut opnieuw.',
};

export const RTO_TRAAG = 2; // s tussen herhalingen bij een weggevallen gast

// Tijdperken lopen 1..255 en daarna weer 1 (Reliable.reset): a is nieuwer dan b als het hoogstens 127 stappen vooruit ligt (#1293).
export const epochNewer = (a, b) => { const d = (((a - b) % 255) + 255) % 255; return d >= 1 && d <= 127; };
// Betrouwbare gebeurtenissen: in volgorde, zonder dubbele aflevering.
export class Reliable {
  constructor({ rto = 0.2, maxPending = 32, maxAhead = 32 } = {}) {
    this.rto = rto; this.maxPending = maxPending; this.maxAhead = maxAhead; this.sendEpoch = 1; this.recvEpoch = 1;
    this.nextSend = 1; this.pending = []; // { seq, bytes, at }
    this.expected = 1; this.ahead = new Map();
    // Een tijdperk per richting: begint de zender opnieuw (hervatten, nieuwe sessie), dan krijgt de stroom een nieuw tijdperk en volgnummer 1.
    // De ontvanger stapt over op het eerste bericht (nummer 1) van een ander tijdperk en negeert de rest tot dan; een bevestiging van een ander tijdperk telt niet mee.
    // Zonder dit kon een bericht dat vóór het welkom aankwam als 'oud' worden bevestigd, waarna de zender het weggooide en de stroom voorgoed vastliep.
  }
  // geeft false als de wachtrij vol is (de ander reageert niet)
  send(body, now, emit, tick = 0) {
    if (this.pending.length >= this.maxPending) return false;
    const seq = this.nextSend; this.nextSend = (this.nextSend + 1) & 0xffff || 1;
    const bytes = encodeJson(T.EVENT, seq, tick, this.sendEpoch, body);
    this.pending.push({ seq, bytes, at: now, body });
    emit(bytes); return true;
  }
  // bevestiging: cumulatief, alles vóór `expected` is binnen
  onAck(expected, epoch = this.sendEpoch) {
    if (epoch !== this.sendEpoch) return;
    this.pending = this.pending.filter((p) => seqNewer(p.seq, expected - 1 & 0xffff));
  }
  // traag: de ander reageert niet (weggevallen): dan hoogstens eens per RTO_TRAAG, niet 5 keer per seconde 32 berichten
  tick(now, emit, traag = false) {
    const rto = traag ? RTO_TRAAG : this.rto;
    for (const p of this.pending) if (now - p.at >= rto) { p.at = now; emit(p.bytes); }
  }
  // ontvangt een EVENT; geeft de lijst nu af te leveren bodies; emit stuurt de ACK
  receive(msg, emit) {
    const out = [];
    const e = msg.epoch === undefined ? this.recvEpoch : msg.epoch;
    // #1293: een laat bericht 1 van een OUDER tijdperk (het kanaal is ongeordend, een herhaling was nog onderweg toen de zender opnieuw begon)
    // zette de ontvanger terug: dat bericht kwam dubbel aan, de bevestigingen droegen het oude tijdperk (die de zender negeert) en de nieuwe stroom
    // bleef liggen tot zijn bericht 1 opnieuw kwam (en dat werd dan ook dubbel afgeleverd). Een zender telt alleen vooruit (reset: 1..255, rond),
    // dus alleen een nieuwer tijdperk telt; recvEpoch 0 (een nieuwe sessie, session.js) neemt elk tijdperk aan.
    if (e !== this.recvEpoch && this.recvEpoch !== 0 && !epochNewer(e, this.recvEpoch)) { emit(encodeSimple(T.ACK, this.recvEpoch, 0, this.expected)); return out; }
    if (e !== this.recvEpoch) { if (msg.seq !== 1) return out; this.recvEpoch = e; this.expected = 1; this.ahead.clear(); }
    const d = seqDiff(msg.seq, this.expected);
    if (d === 0) {
      out.push(msg.body); this.expected = (this.expected + 1) & 0xffff || 1;
      while (this.ahead.has(this.expected)) {
        out.push(this.ahead.get(this.expected)); this.ahead.delete(this.expected);
        this.expected = (this.expected + 1) & 0xffff || 1;
      }
    } else if (d > 0 && d <= this.maxAhead) this.ahead.set(msg.seq, msg.body);
    // d < 0: dubbel, alleen bevestigen
    emit(encodeSimple(T.ACK, this.recvEpoch, 0, this.expected));
    return out;
  }
  // Wat nog niet bevestigd is en een `k` uit `soorten` heeft: de bodies, voor een reset die de wachtrij leegt (een beloning aan een gast die weg was mag niet verdwijnen).
  onbevestigd(soorten) { return this.pending.filter((p) => p.body && soorten.has(p.body.k)).map((p) => p.body); }
  // de zendkant helemaal opnieuw (hervatten met een nieuw welkom): nieuw tijdperk, volgnummer 1, niets meer in de wachtrij. De ontvangkant blijft zoals hij was: wat de ander nog stuurt komt gewoon aan.
  reset() { this.pending = []; this.nextSend = 1; this.sendEpoch = this.sendEpoch % 255 + 1; }
}

export { T, decodeJson, readHeader };
