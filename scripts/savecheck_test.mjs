// #1587: de autosave-detector meet per tik één sectie. Gedragstest op savecheck.js (puur).
import assert from 'node:assert/strict';
import { basisSigs, volgendeTik } from '../game/js/savecheck.js';

let n = 0;
const ok = (c, m) => { assert.ok(c, m); n++; };

let metingen = 0;
const stand = { a: 1, b: 1, c: 1, d: 1, geld: 100 };
const secties = ['a', 'b', 'c', 'd', 'geld'].map((k) => ({ naam: k, geld: k === 'geld', sig: (w) => { metingen++; return JSON.stringify(w[k]); } }));

// de eerste ronde legt alleen de basis vast
let sigs = null, idx = 0;
const tik = (w) => { const t = volgendeTik(secties, sigs, idx, w); sigs = t.sigs; idx = t.volgende; return t.verdict; };
const ronde = (w) => secties.map(() => tik(w));
ok(ronde(stand).every((v) => v === 'geen'), 'de eerste ronde meldt niets');
metingen = 0;
ok(tik(stand) === 'geen' && metingen === 1, 'een tik serialiseert precies een sectie (niet alle vijf)');
for (let i = 0; i < 3; i++) ok(ronde(stand).every((v) => v === 'geen'), 'zonder wijziging blijft het stil, ronde ' + i);

// elke sectie: een wijziging wordt binnen een volle ronde gemeld, met het goede oordeel
for (const s of secties) {
  const w = { ...stand, [s.naam]: s.naam === 'geld' ? 250 : 2 };
  const verdicten = ronde(w).filter((v) => v !== 'geen');
  assert.deepEqual(verdicten, [s.geld ? 'geld' : 'andere'], 'wijziging in ' + s.naam);
  n++;
  Object.assign(stand, w);
  ok(ronde(stand).every((v) => v === 'geen'), 'na de melding is het weer stil (' + s.naam + ')');
}

// een wijziging in geld en een andere sectie in dezelfde ronde: allebei gemeld
{
  const w = { ...stand, geld: 999, b: 7 };
  const v = ronde(w).filter((x) => x !== 'geen').sort();
  assert.deepEqual(v, ['andere', 'geld']); n++;
  Object.assign(stand, w);
  ronde(stand);
}

// na een lading of save: basis in een keer, daarna geen valse melding
{
  const w = { ...stand, c: 55 };
  sigs = basisSigs(secties, w, sigs);
  ok(ronde(w).every((v) => v === 'geen'), 'na een nieuwe basis geen melding voor wat al bewaard is');
  Object.assign(stand, w);
}

// een sectie die gooit houdt de oude waarde en meldt niets; de rest gaat door
{
  const kapot = [{ naam: 'x', sig: () => { throw new Error('kapot'); } }, { naam: 'y', sig: (w) => String(w.y) }];
  let s2 = basisSigs(kapot, { y: 1 }, null);
  ok(s2[0] === null && s2[1] === '1', 'basis: een kapotte sectie wordt null, de rest gemeten');
  const t1 = volgendeTik(kapot, s2, 0, { y: 1 });
  ok(t1.verdict === 'geen' && t1.sigs === s2, 'een kapotte sectie meldt niets');
  const t2 = volgendeTik(kapot, s2, 1, { y: 2 });
  ok(t2.verdict === 'andere', 'de volgende sectie meldt wel');
  const s3 = basisSigs(kapot, { y: 3 }, ['oud', 'oud']);
  ok(s3[0] === 'oud', 'basis houdt de oude waarde van een kapotte sectie');
}
console.log(`savecheck_test: ${n}/${n} ok`);
