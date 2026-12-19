// De berichtentabel van Samen spelen (#1653): klopt met handleEvent, en elk verstuurd bericht heeft een ontvanger.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { bouw, TABEL_PAD, ALLEEN_ONTVANGST } from './berichten_tabel.mjs';

let ok = 0;
const t = (naam, f) => { f(); ok++; console.log('  ok ' + naam); };
const { tabel, zonderOntvanger } = bouw();
const opgeslagen = JSON.parse(fs.readFileSync(TABEL_PAD, 'utf8'));

t('de opgeslagen tabel is gelijk aan de code (zo niet: node scripts/coop/berichten_tabel.mjs --schrijf)', () => {
  assert.deepEqual(opgeslagen, tabel);
});
t('elk bericht dat een speler of de host stuurt heeft een ontvanger in handleEvent', () => {
  assert.deepEqual(zonderOntvanger, [], 'verstuurd zonder case in handleEvent: ' + JSON.stringify(zonderOntvanger));
});
t('elke soort in handleEvent wordt ook verstuurd, behalve de oude soorten die op de lijst staan', () => {
  const nooit = Object.keys(tabel).filter((k) => tabel[k].stuurt.length === 0 && !ALLEEN_ONTVANGST[k]);
  assert.deepEqual(nooit, [], 'ontvanger zonder afzender: ' + nooit.join(', '));
});
t('het aantal soorten is plausibel en elke bewaking is een bekende waarde', () => {
  assert.ok(Object.keys(tabel).length >= 100);
  for (const [k, v] of Object.entries(tabel)) assert.ok(['host', 'gast', 'beide', 'handler'].includes(v.bewaking), k);
});
// #1653: de dispatchtabel zelf (EVENT_HANDLERS in coopnet.js): dezelfde soorten als de tabel, en per soort precies één handler
const N = await import('../../game/js/coopnet.js');
t('de dispatchtabel in coopnet.js heeft precies de soorten van de tabel, elk één keer', () => {
  const kinds = N.eventKinds();
  assert.equal(new Set(kinds).size, kinds.length);
  assert.deepEqual([...kinds].sort(), Object.keys(tabel).sort());
});
t('een onbekende soort, een soort die geen tekst is of een geërfde naam gaat nergens heen', () => {
  const w = { coopNet: null };
  for (const k of ['bestaatniet', 'toString', 'constructor', '__proto__', 5, null]) assert.equal(N.handleEvent(w, { k }), false, String(k));
  assert.equal(N.handleEvent(w, null), false);
});
console.log(`berichten_tabel_test: ${ok}/${ok} ok`);
