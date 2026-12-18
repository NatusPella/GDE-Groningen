// #1677: de meter wordt getekend naast het lockpickbalkje (DOM-glue in inbraak.js, met een nepdocument).
import assert from 'node:assert/strict';
const els = [];
const mk = () => { const e = { hidden: false, dataset: {}, style: {}, textContent: '', children: {}, setAttribute() {}, querySelector(q) { return (this.children[q] ||= { style: {}, textContent: '' }); } }; els.push(e); return e; };
globalThis.document = { body: { appendChild() {} }, createElement: () => mk(), head: { appendChild() {} } };
const { toonMeter } = await import('../game/js/inbraakmeterui.js');
const { inbraakMeter } = await import('../game/js/inbraakmeter.js');
toonMeter(inbraakMeter({ fase: 'belt', belT: 5, zietT: 0, alert: 0 }));
const m = els.find((e) => e.id === 'inbraak-meter');
assert.ok(m && !m.hidden, 'meter zichtbaar bij belklok');
assert.equal(m.dataset.status, 'belt');
assert.match(m.children['.ib-tekst'].textContent, /belt/);
assert.match(m.children['.ib-mvul'].style.width, /%$/);
toonMeter(null);
assert.equal(m.hidden, true, 'meter weg zonder bewoner');
console.log('inbraakmeter_dom_test: ok');
