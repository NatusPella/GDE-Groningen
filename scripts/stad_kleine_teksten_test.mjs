// Kleine teksten van de stadbanen (kwaliteitsronde 0.70, #1460, bronrapport bijbanen-stad): het commentaar bij het rechtbankloon klopt met
// de code, de snackbar is altijd zomer, het vak podium heet geen promotieteam, en het fietsdepot geeft geluid bij "in het busje".
//   node scripts/stad_kleine_teksten_test.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
const bron = (p) => fs.readFileSync(new URL('../game/js/' + p, import.meta.url), 'utf8');
const { verklaringPay } = await import('../game/js/casework.js');
const L = await import('../game/js/loopbaan.js');

assert.equal(verklaringPay(0).base, 30); assert.equal(verklaringPay(3).base, 90);
assert.match(bron('casework.js'), /Pay for the statement: 30 and 20 per right answer/, 'het commentaar zegt de echte basis');
assert.ok(!/te koud/.test(bron('missie_snackbar.js')), 'altijd zomer: niets wordt te koud');
const podium = L.startVan('podium');
assert.ok(!/promotieteam/i.test(podium.plek + podium.klus), 'een academische promotie is geen promotieteam');
assert.match(podium.plek, /Academiegebouw/);
assert.match(bron('sidejob_fietsdepot.js'), /sfxEvent\(world, 'hood_slam', dropAt\.x, dropAt\.y\)/, 'in het busje klinkt');
console.log('stad_kleine_teksten_test ok');
