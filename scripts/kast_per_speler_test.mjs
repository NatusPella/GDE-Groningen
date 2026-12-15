// Besluit #1639 (0.72): elke figuur heeft een eigen kast en elke speler heeft zijn eigen kast; wat Tammo koopt, heeft Tessa niet, en wat een medespeler
// draagt komt nooit in jouw kast. Een figuur kan een stuk lenen via de outfit-code, zonder dat het in de kast komt. node scripts/kast_per_speler_test.mjs
import assert from 'node:assert/strict';

const C = await import('../game/js/clothing.js');
let n = 0; const t = (naam, f) => { C.resetClothing(); f(); n++; console.log('ok ' + naam); };

t('een stuk dat Tammo koopt, heeft Tessa niet (twee kasten)', () => {
  assert.ok(C.givePiece('tammo', 'zonnebril.zwart', { fromShop: true }));
  assert.equal(C.ownsPiece('tammo', 'zonnebril.zwart'), true);
  assert.equal(C.ownsPiece('anita', 'zonnebril.zwart'), false);
  assert.equal(C.wearPiece('anita', 'zonnebril.zwart').ok, false, 'Tessa kan het niet aantrekken');
  assert.equal(C.ownedCount('anita') < C.ownedCount('tammo'), true);
});
t('de momentopname en het terugdraaien raken de kast van een ander personage niet', () => {
  C.givePiece('anita', 'hoodie.zwart');
  const snap = C.wardrobeSnapshot();
  C.givePiece('tammo', 'polo.wit', { fromShop: true });
  assert.equal(C.wardrobeRestore(snap), true);
  assert.equal(C.ownsPiece('tammo', 'polo.wit'), false);
  assert.equal(C.ownsPiece('anita', 'hoodie.zwart'), true, 'de kast van Tessa blijft zoals hij was');
});
t('een outfit van een medespeler lenen kopieert niets in jouw kast', () => {
  C.givePiece('tammo', 'hoodie.grijs');
  C.wearPiece('tammo', 'hoodie.grijs');
  const code = C.encodeOutfit(C.ownWorn('tammo'));            // wat de ander van jou te zien krijgt
  const geleend = C.decodeOutfit(C.cleanOutfitCode(code));      // wat een figuur of medespeler ervan toont
  assert.equal(geleend.top || geleend.outer, 'hoodie.grijs');
  const voor = C.ownedPieces('anita').slice();
  C.decodeOutfit(code);                                         // lenen is alleen lezen
  assert.deepEqual(C.ownedPieces('anita'), voor, 'de kast van Tessa is niet veranderd door het lenen');
  assert.equal(C.ownsPiece('anita', 'hoodie.grijs'), false);
});
t('een kapotte of te lange code van buiten komt niet door', () => {
  for (const x of ['', 'x', 'k9' + 'z'.repeat(100), null, 5]) assert.equal(C.cleanOutfitCode(x), null);
});
console.log(n + ' tests ok');
