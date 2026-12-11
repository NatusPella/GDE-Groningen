// G45 (#1460): neergaan heet "Flauwgevallen", nooit "DOOD" (constitutie 6: satire, geen leed). De melding, de titel van het moment,
// de sting in audio.js en het weglaten als kaartje in hudcards.js lezen dezelfde tekst; een gast die neergaat ook (coopgastneer.js).
// PvP houdt bewust zijn eigen woord: "neergeslagen" (cooppvp.js), ook geen dood.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { requestRespawn } from '../game/js/world.js';
import { NEER_MELDING, NEER_TITEL } from '../game/js/economy.js';
import { gastSchade } from '../game/js/coopgastneer.js';
import { PVP_TEKST } from '../game/js/cooppvp.js';

const JS = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'game', 'js');
const lees = (f) => fs.readFileSync(path.join(JS, f), 'utf8');
let n = 0;
const t = (name, f) => { try { f(); n++; } catch (e) { console.error('FOUT: ' + name); throw e; } };

t('de tekst zelf', () => {
  assert.equal(NEER_MELDING, 'Flauwgevallen');
  assert.equal(NEER_TITEL, NEER_MELDING.toUpperCase());
});
t('requestRespawn: flauwvallen zegt Flauwgevallen, opgepakt blijft OPGEPAKT', () => {
  const mk = () => ({ wanted: 0, money: 100, player: { x: 0, y: 0 }, messages: [], addMessage(m) { this.messages.push(m); } });
  const w = mk(); requestRespawn(w);
  assert.deepEqual(w.messages, ['Flauwgevallen']);
  const b = mk(); requestRespawn(b, { busted: true });
  assert.deepEqual(b.messages, ['OPGEPAKT']);
});
t('een gast die neergaat ziet dezelfde melding', () => {
  const w = { health: 10, messages: [], addMessage(m) { this.messages.push(m); } };
  gastSchade(w, 50, () => {});
  assert.deepEqual(w.messages, ['Flauwgevallen']);
});
t('nergens in game/js staat nog de speltekst DOOD', () => {
  const fout = [];
  for (const f of fs.readdirSync(JS)) {
    if (!f.endsWith('.js')) continue;
    if (/['"`]DOOD['"`]/.test(lees(f))) fout.push(f);
  }
  assert.deepEqual(fout, []);
});
t('audio, kaartjes en het moment lezen dezelfde tekst', () => {
  assert.ok(/m\.text === NEER_MELDING \|\| m\.text === 'OPGEPAKT'/.test(lees('audio.js')), 'audio.js: de sting bij flauwvallen');
  assert.ok(/\^\(Flauwgevallen\|OPGEPAKT\)\$/.test(lees('hudcards.js')), 'hudcards.js: geen dubbel kaartje naast het moment');
  assert.equal((lees('cinematics.js').match(/'OPGEPAKT' : NEER_TITEL/g) || []).length, 2, 'cinematics.js: beide momenten');
});
t('PvP zegt bewust neergeslagen, zonder dood', () => {
  for (const v of Object.values(PVP_TEKST)) {
    const s = typeof v === 'function' ? v('Iemand', 'Iemand anders') : v;
    assert.ok(!/\bdood\b/i.test(s), s);
  }
  assert.ok(/neergeslagen/.test(PVP_TEKST.neergeslagen('X')));
});

console.log(`flauwgevallen_test: ${n} tests ok`);
