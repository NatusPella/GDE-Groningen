// Wachtwoord raden via de joinpoort wordt geremd (AI-review releasegate 18-12):  node scripts/net_joingate_raden_test.mjs
// Een gokker neemt bij elke poging een nieuwe sleutel en nonce, dus er is geen bron om op te remmen: de poort houdt één rem per
// sessie (geen IP-adressen). Na een reeks fouten geldt een blokkade die steeds langer wordt; in die tijd krijgt niemand een kamer.
import assert from 'node:assert/strict';
import { bedienKamer, maakVraag, maakNonce, joinTopic } from '../game/js/net/joingate.js';
import { maakSleutelpaar, sleutelTekst, sleutelVanTekst, gedeeldeSleutel, versleutelVoor } from '../game/js/net/sigcrypto.js';

const tik = (ms = 5) => new Promise((r) => setTimeout(r, ms));
const ID = 'abcdefghij';
const HOST = await maakSleutelpaar();
const HOST_KEY = await sleutelTekst(HOST);

function nepBroker() {
  const topics = new Map();
  return {
    topics,
    signaler: () => ({
      luister(topic, cb) { let e = topics.get(topic); if (!e) topics.set(topic, e = new Set()); e.add(cb); },
      kondig() {}, close() {},
    }),
  };
}

async function bouw() {
  const hub = nepBroker(), kamers = [];
  let klok = 1_000_000;
  const gate = bedienKamer({ id: ID, hostKeyPair: HOST, maakSignaler: hub.signaler, onKamer: async (r) => { kamers.push(r); }, wachtwoord: () => 'geheim1', nu: () => klok });
  await tik(30);
  const tv = await joinTopic(ID);
  // elke poging: eigen sleutelpaar en nonce, zoals een gokker die niets hergebruikt
  const stuur = async (ww) => {
    const paar = await maakSleutelpaar();
    const pub = await sleutelTekst(paar);
    const nonce = maakNonce();
    const s = await gedeeldeSleutel(paar, await sleutelVanTekst(HOST_KEY));
    const w = await versleutelVoor(s, ww, nonce + ':w');
    for (const cb of [...hub.topics.get(tv)]) cb(maakVraag({ id: ID, nonce, pub, nu: klok, w }));
    await tik(8);
  };
  return { gate, kamers, stuur, zet: (ms) => { klok += ms; } };
}

let n = 0;
{ // vijf foute pogingen: daarna krijgt zelfs het goede wachtwoord niets
  const s = await bouw();
  for (let i = 0; i < 5; i++) { await s.stuur('fout' + i); s.zet(500); }
  await s.stuur('geheim1');
  assert.equal(s.kamers.length, 0, 'geblokkeerd: ook het goede wachtwoord krijgt geen kamer');
  s.zet(3 * 3600 * 1000);
  await s.stuur('geheim1');
  assert.equal(s.kamers.length, 1, 'na de blokkade werkt het goede wachtwoord weer');
  s.gate.stop(); n++;
}
{ // op schaal: 1500 pogingen, één per seconde, het goede wachtwoord als laatste
  const s = await bouw();
  for (let i = 0; i < 1500; i++) { await s.stuur('gok' + i); s.zet(1000); }
  await s.stuur('geheim1');
  assert.equal(s.kamers.length, 0, 'raden op schaal levert geen kamer op (25 minuten raden = enkele tientallen pogingen)');
  s.gate.stop(); n++;
}
{ // zonder eerdere fouten werkt het goede wachtwoord meteen
  const s = await bouw();
  await s.stuur('geheim1');
  assert.equal(s.kamers.length, 1, 'het goede wachtwoord werkt zonder eerdere fouten');
  s.gate.stop(); n++;
}
console.log(`net_joingate_raden_test: ${n}/${n} ok`);
process.exit(0);
