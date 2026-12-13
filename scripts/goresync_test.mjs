// Bloed en gore voor iedereen (#944, goresync.js): de host meldt, een gast tekent met zijn eigen instelling.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { meldGore, verzamelGore, codeerGore, leesGore, nieuweGore, GORE_SPRAY, GORE_PLAS, GORE_GIB, MAX_GORE } from '../game/js/goresync.js';
import { MISC_GORE, MISC_INSTAP, MISC_BUSSEN, MISC_DRESSING } from '../game/js/coopextra.js';

let n = 0;
const t = (naam, f) => { f(); n++; };

t('meld, codeer en lees geven dezelfde gebeurtenis terug', () => {
  const w = { time: 10 };
  meldGore(w, GORE_SPRAY, 123.5, -45.25, 2.5, -1.25, 0.6);
  meldGore(w, GORE_PLAS, 10, 20, 0, 0, 1.3);
  meldGore(w, GORE_GIB, 1, 2, 3, 4, 5);
  const l = leesGore(codeerGore(verzamelGore(w)));
  assert.equal(l.length, 3);
  assert.equal(l[0].soort, GORE_SPRAY); assert.equal(l[0].x, 123.5); assert.equal(l[0].y, -45.25);
  assert.equal(l[0].a, 2.5); assert.equal(l[0].b, -1.25); assert.ok(Math.abs(l[0].c - 0.6) < 0.06);
  assert.ok(Math.abs(l[1].c - 1.3) < 0.06);
  assert.equal(l[2].soort, GORE_GIB);
});

t('een gast past elke gebeurtenis een keer toe, ook als de host hem herhaalt', () => {
  const w = { time: 0 };
  for (let i = 0; i < 3; i++) meldGore(w, GORE_PLAS, i, 0, 0, 0, 1);
  const stand = { laatste: null };
  assert.equal(nieuweGore(stand, leesGore(codeerGore(verzamelGore(w)))).length, 3);
  assert.equal(nieuweGore(stand, leesGore(codeerGore(verzamelGore(w)))).length, 0);
  meldGore(w, GORE_PLAS, 9, 9, 0, 0, 1);
  assert.equal(nieuweGore(stand, leesGore(codeerGore(verzamelGore(w)))).length, 1);
});

t('volgnummers lopen rond over 16 bits zonder dat er iets wegvalt of dubbel komt', () => {
  const w = { time: 0, goreSeq: 0xfffe };
  meldGore(w, GORE_PLAS, 0, 0, 0, 0, 1); meldGore(w, GORE_PLAS, 1, 0, 0, 0, 1); meldGore(w, GORE_PLAS, 2, 0, 0, 0, 1);
  const stand = { laatste: 0xfffd };
  assert.deepEqual(nieuweGore(stand, leesGore(codeerGore(verzamelGore(w)))).map((r) => r.x), [0, 1, 2]);
});

t('oude gebeurtenissen vallen uit het bericht en het aantal is begrensd', () => {
  const w = { time: 0 };
  meldGore(w, GORE_PLAS, 0, 0, 0, 0, 1);
  w.time = 10;
  assert.equal(verzamelGore(w).length, 0);
  for (let i = 0; i < 20; i++) meldGore(w, GORE_SPRAY, i, 0, 0, 0, 0.5);
  assert.equal(verzamelGore(w).length, MAX_GORE);
});

t('rommel en onbekende soorten geven geen fout', () => {
  assert.equal(leesGore(new Uint8Array(0)), null);
  assert.equal(leesGore(Uint8Array.of(3, 1, 2)), null);
  const b = codeerGore([{ seq: 1, soort: 9, x: 0, y: 0, a: 0, b: 0, c: 0 }]);
  assert.deepEqual(leesGore(b), []);
  assert.equal(meldGore({ time: 0 }, GORE_PLAS, NaN, 0), null);
});

t('de tag is nieuw en uniek', () => {
  assert.equal(new Set([MISC_GORE, MISC_INSTAP, MISC_BUSSEN, MISC_DRESSING]).size, 4);
});

t('gore3d meldt alleen op host of solo, tekent met de eigen instelling (bron)', () => {
  const s = readFileSync(new URL('../game/js/gore3d.js', import.meta.url), 'utf8');
  assert.ok((s.match(/world\.coopRole !== 'client'\) meldGore/g) || []).length >= 3);
  assert.ok(/export function speelGore\(world, r\) \{\n  if \(!r \|\| !goreOn\(\)\) return;/.test(s));
  const c = readFileSync(new URL('../game/js/coopentities3d.js', import.meta.url), 'utf8');
  assert.ok(/speelGore\(world, r\)/.test(c));
});

console.log(`goresync_test: ${n} groepen ok`);
