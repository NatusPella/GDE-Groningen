// Samen spelen, de duifmodus (G17, #1460): een gast stuurt de duif mee, maar neemt hem niet over. Spatie en Shift tellen als de eigenaar
// of een meesturende gast ze indrukt; een gast in een voertuig of met een eigen activiteit stuurt niet mee. Eerst nam plek 1 de as,
// Spatie en Shift altijd over, ook als hij iets anders deed (coopgast.js duifMeeInvoer, pigeonmode.js duifInvoer).
//   node scripts/multiplayer_duif_invoer_test.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
const { duifMeeInvoer, wielInvoer } = await import('../game/js/coopgast.js');

let n = 0;
const ok = (c, m) => { assert.ok(c, m); n++; };
const host = (keys = [], axis = [0, 0]) => { const s = new Set(keys); return { axis: () => axis, isDown: (k) => s.has(k), wasPressed: (k) => k === 'escape', consume() {}, lookActive: () => true, look: () => 'kijk' }; };
const SPATIE = 2, SHIFT = 1;

// zonder gasten: gewoon de invoer van de eigenaar
const h0 = host();
ok(duifMeeInvoer(h0, {}, {}) === h0, 'zonder gasten verandert er niets');

// de eigenaar klapwiekt terwijl de gast niets drukt: dat telt (eerst won de lege gast)
let i = duifMeeInvoer(host([' ']), { 1: { slot: 1, input: { mx: 0, my: 0, buttons: 0 } } }, {});
ok(i.isDown(' ') === true, 'Spatie van de eigenaar telt, ook met een gast erbij');
i = duifMeeInvoer(host(['shift']), { 1: { slot: 1, input: { mx: 0, my: 0, buttons: 0 } } }, {});
ok(i.isDown('shift') === true, 'Shift van de eigenaar telt ook');

// de gast stuurt mee: zijn Spatie telt, en zijn as als de eigenaar niet stuurt
i = duifMeeInvoer(host(), { 1: { slot: 1, input: { mx: 0.8, my: 0, buttons: SPATIE } } }, {});
ok(i.isDown(' ') === true && i.isDown('shift') === false, 'Spatie van de gast telt');
ok(i.axis()[0] === 0.8, 'de as van de gast als de eigenaar niet stuurt');
i = duifMeeInvoer(host([], [-1, 0]), { 1: { slot: 1, input: { mx: 0.8, my: 0, buttons: 0 } } }, {});
ok(i.axis()[0] === -1, 'stuurt de eigenaar, dan zijn as');

// een gast die iets anders doet stuurt niet mee
i = duifMeeInvoer(host(), { 1: { slot: 1, input: { mx: 1, my: 0, buttons: SPATIE | SHIFT }, inVeh: { id: 3 } } }, {});
ok(i.isDown(' ') === false && i.axis()[0] === 0, 'een gast in een voertuig: zijn toetsen zijn van zijn voertuig');
i = duifMeeInvoer(host(), { 1: { slot: 1, input: { mx: 1, my: 0, buttons: SPATIE } } }, { 1: 'hengelen' });
ok(i.isDown(' ') === false, 'een gast die hengelt stuurt niet mee');
// een tweede gast (plek 2) mag ook meesturen als plek 1 bezig is
i = duifMeeInvoer(host(), { 1: { slot: 1, input: { mx: 0, my: 0, buttons: 0 } }, 2: { slot: 2, input: { mx: 0, my: 0.9, buttons: SHIFT } } }, { 1: 'pannenkoek' });
ok(i.isDown('shift') === true && i.axis()[1] === 0.9, 'plek 2 stuurt mee als plek 1 iets anders doet');

// kijken, stoppen en de camera blijven van de eigenaar
i = duifMeeInvoer(host(), { 1: { slot: 1, input: { buttons: 0 } } }, {});
ok(i.wasPressed('escape') === true && i.lookActive() === true && i.look() === 'kijk', 'kijken en stoppen blijven bij de eigenaar');
ok(wielInvoer({ buttons: SPATIE }).isDown(' ') === true, 'de bits van de gast zijn die van wielInvoer');

const bron = fs.readFileSync(new URL('../game/js/pigeonmode.js', import.meta.url), 'utf8');
ok(/duifMeeInvoer\(w\.input, w\.coopFigures, w\.coopBezigVan\)/.test(bron) && !/coopFigures\[1\]/.test(bron), 'pigeonmode gebruikt de meestuur-invoer, niet meer vast plek 1');

console.log(`multiplayer_duif_invoer_test: ${n}/${n} ok`);
