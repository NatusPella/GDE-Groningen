// Bezit en boerderij staan naast de save in de opslag (savescope.js). Een aankoop of verkoop die geld verschuift moet daarom meteen
// vastliggen: eerst Bezit en de boerderij in de opslag, dan de save. Anders hield wie in het pauzemenu kocht en daarna dezelfde save
// laadde het bezit én het geld (audit bezit 0.70, #1460).   node scripts/bezit_vastleggen_test.mjs
// Schrijft nooit naar echte opslag: de opslag is een nepobject en de save is een nepfunctie via savehook.js.
import assert from 'node:assert/strict';
import * as L from '../game/js/bezitlive.js';
import * as BL from '../game/js/boerderijlive.js';
import * as PC from '../game/js/percelen.js';
import { registerSaveGame } from '../game/js/savehook.js';
import { KEYS } from '../game/js/storagekeys.js';
import { normalizeBezit } from '../game/js/bezit.js';

let n = 0, fails = 0;
const t = (name, fn) => { n++; try { fn(); } catch (e) { fails++; console.log('FAIL', name, '\n  ', String(e.message).split('\n')[0]); } };
const st = { m: new Map(), getItem(k) { return this.m.has(k) ? this.m.get(k) : null; }, setItem(k, v) { this.m.set(k, String(v)); }, removeItem(k) { this.m.delete(k); } };
L.initBezit({ opslag: st }); BL.initBoerderij({ opslag: st });
L.setIndexForTest({ v: 1, kinds: ['w', 'a', 'b'], access: ['weg'], places: [['Winsum', 0, 0, 800]], rows: [] }, { v: 1, types: ['retail'], rows: [[111, 10, 10, 400, 0, 6, 0]] });

// de nep-save legt vast wat er op het moment van bewaren in de opslag staat
const saves = [];
registerSaveGame((w, opts) => { saves.push({ money: w.money, bezit: st.getItem(KEYS.bezit), boer: st.getItem(KEYS.boerderij), opts }); return true; });
const w = { money: 1e6, addMessage() {} };

t('een pand kopen: de save komt meteen, en op dat moment staat het pand al in de opslag van Bezit', () => {
  const voor = saves.length;
  const r = L.koopPand(w, 111); assert.ok(r.ok, r.text);
  assert.equal(saves.length, voor + 1, 'één save na de aankoop');
  const s = saves.at(-1);
  assert.equal(s.money, w.money); assert.equal(s.opts.toast, false);
  assert.ok(normalizeBezit(JSON.parse(s.bezit)).buildings.has(111), 'het pand staat al in de opslag als de save het lagere geld bewaart');
});
t('een pand verkopen: ook meteen vast, het pand is uit de opslag', () => {
  const voor = saves.length;
  assert.ok(L.verkoopPand(w, 111).ok);
  assert.equal(saves.length, voor + 1);
  assert.equal(saves.at(-1).money, w.money);
  assert.equal(normalizeBezit(JSON.parse(saves.at(-1).bezit)).buildings.has(111), false);
});
t('een machine kopen en verkopen, een lening: meteen vast met de boerderij in de opslag', () => {
  let voor = saves.length;
  const k = BL.koopMachineCat(w, 'trekker-klein', PC.START_ERF); assert.ok(k.ok);
  assert.equal(saves.length, voor + 1);
  assert.ok(saves.at(-1).boer.includes(k.uid), 'de machine staat al in de opslag van de boerderij');
  voor = saves.length;
  assert.ok(BL.verkoopMachineCat(w, k.uid).ok); assert.equal(saves.length, voor + 1);
  assert.ok(!saves.at(-1).boer.includes(k.uid));
  voor = saves.length;
  assert.ok(BL.leenGeld(w, 500).ok); assert.equal(saves.length, voor + 1); assert.equal(saves.at(-1).money, w.money);
});
t('een mislukte aankoop bewaart niets; een gast bewaart niet via deze weg (saveGuestEarnings)', () => {
  const voor = saves.length;
  assert.equal(L.koopPand({ money: 0, addMessage() {} }, 111).ok, false);
  assert.equal(BL.koopMachineCat({ money: 0 }, 'trekker-klein', PC.START_ERF).ok, false);
  const gast = { money: 1e6, coopRole: 'client', addMessage() {} };
  assert.ok(BL.koopMachineCat(gast, 'trekker-klein', PC.START_ERF).ok);
  assert.equal(saves.length, voor);
});
t('zonder geregistreerde save (tests, vroeg in de boot) gaat een aankoop gewoon door', () => {
  registerSaveGame(null);
  assert.ok(BL.koopMachineCat({ money: 1e6 }, 'trekker-klein', PC.START_ERF).ok);
});

console.log(`bezit_vastleggen_test: ${n - fails}/${n} ok`);
process.exit(fails ? 1 : 0);
