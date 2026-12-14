// treinrit van de vorige stand niet in de geladen stand doorloopt. scripts/laden_sessietoestand_test.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
const bron = (f) => fs.readFileSync(new URL('../game/js/' + f, import.meta.url), 'utf8');
for (const [f, naam] of [['banter.js', 'banter'], ['radio.js', 'radio'], ['stationtravel.js', 'stationtravel'], ['speech.js', 'spraak']]) {
  const s = bron(f);
}
assert.ok(/st = fresh\(\)/.test(bron('banter.js')) && /heard/.test(bron('banter.js')), 'banter begint schoon maar houdt wat je hoorde');
assert.ok(/trip = null; lastArrival = null; tripsDone = 0/.test(bron('stationtravel.js')));
console.log('laden_sessietoestand_test: ok');

// #1604 (20): laadBewaard bindt aan de plek van de save, niet aan de gedeelde actieve plek (twee vensters)
{
  const sg = bron('savegame.js');
  assert.ok(sg.includes('export function bindSlot(n) { boundSlot = Number.isInteger(n) && n > 0 ? n : activeSlot();'), 'bindSlot neemt een expliciete plek');
  const lb = sg.slice(sg.indexOf('export async function laadBewaard'), sg.indexOf('// Snel laden (F9'));
  assert.equal((lb.match(/bindSlot\(r\.n\)/g) || []).length, 2, 'beide laadwegen binden aan r.n');
  console.log('laden_sessietoestand_test: bindSlot ok');
}
