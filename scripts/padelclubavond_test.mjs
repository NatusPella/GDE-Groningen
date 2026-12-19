// Padel: de clubavond (#1665).
//   node scripts/padelclubavond_test.mjs
import assert from 'node:assert/strict';
import { avondStandRegels, avondPaar, avondKaart, avondParen, avondNieuw, avondVolgende, avondBoek, avondStand, avondRang, avondPrijs, avondTekst, AVOND_TEGENSTANDERS } from '../game/js/padelclubavond.js';
let n = 0;
const t = (naam, f) => { f(); n++; console.log(`ok ${naam}`); };
t('drie verschillende paren, stabiel per plek', () => {
  const p = avondParen('padel-3');
  assert.equal(p.length, AVOND_TEGENSTANDERS); assert.equal(new Set(p.map((x) => x.id)).size, 3);
  assert.deepEqual(avondParen('padel-3').map((x) => x.id), p.map((x) => x.id));
  assert.equal(avondParen(null).length, 3);
});
t('de avond loopt door drie wedstrijden en is dan klaar', () => {
  let a = avondNieuw('x');
  assert.equal(avondVolgende(a), 0);
  a = avondBoek(a, { voor: 4, tegen: 2 }); a = avondBoek(a, { voor: 1, tegen: 4 });
  assert.equal(a.klaar, false); assert.equal(avondVolgende(a), 2);
  a = avondBoek(a, { voor: 4, tegen: 3 });
  assert.equal(a.klaar, true); assert.equal(avondVolgende(a), -1);
  assert.equal(avondBoek(a, { voor: 4, tegen: 0 }).uitslagen.length, 3, 'niet meer boeken na afloop');
  assert.equal(avondBoek(a, { voor: NaN, tegen: 1 }), a);
});
t('de stand, de rang en de prijs', () => {
  let a = avondNieuw('x');
  for (const u of [[4, 1], [4, 2], [4, 0]]) a = avondBoek(a, { voor: u[0], tegen: u[1] });
  assert.equal(avondRang(a), 1); assert.equal(avondPrijs(a), 240);
  let b = avondNieuw('x');
  for (const u of [[1, 4], [2, 4], [0, 4]]) b = avondBoek(b, { voor: u[0], tegen: u[1] });
  assert.equal(avondRang(b), 4); assert.equal(avondPrijs(b), 0);
  assert.equal(avondPrijs(avondNieuw('x')), 0, 'geen prijs voor een avond die nog loopt');
  assert.equal(avondStand(a)[0].id, 'jij');
});
t('de tekst noemt de volgende tegenstander en de kantine', () => {
  const a = avondNieuw('x');
  assert.match(avondTekst(a), /Wedstrijd 1 van 3: tegen \w+ en \w+/);
  let b = a; for (let i = 0; i < 3; i++) b = avondBoek(b, { voor: 4, tegen: 0 });
  assert.match(avondTekst(b), /kantine/);
});
t('het scherm: standregels, het volgende paar en de kaart met prijs', () => {
  let a = avondNieuw('x');
  assert.equal(avondPaar(a).id, avondParen('x')[0].id);
  a = avondBoek(a, { voor: 4, tegen: 1 });
  const r = avondStandRegels(a);
  assert.equal(r.length, 4); assert.match(r[0], /^1\. Jij en je maatje: 2 pt, saldo \+3$/);
  assert.match(avondKaart(a).titel, /na wedstrijd 1 van 3/);
  a = avondBoek(avondBoek(a, { voor: 4, tegen: 0 }), { voor: 4, tegen: 2 });
  assert.equal(avondPaar(a), null);
  const k = avondKaart(a, 240);
  assert.match(k.titel, /1e/); assert.match(k.body, /€240/); assert.match(k.body, /kantine/);
});
console.log(`${n} groepen ok`);
