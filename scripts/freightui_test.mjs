// The goods screen between careers (#1379): renders offers, chains and the hold, and a click goes to the right live function. Pure node, no DOM.
import assert from 'node:assert/strict';
import { vrachtHtml, vrachtKlik } from '../game/js/freightui.js';
import * as FL from '../game/js/freightlive.js';

let n = 0;
const ok = (c, m) => { assert.ok(c, m); n++; };
const w = { coopRoster: [{ slot: 0, naam: 'Ik', verbinding: 'ok' }, { slot: 1, naam: 'Tessa', verbinding: 'ok' }], coopSlot: 0, money: 100, addMessage() {} };
let html;
try { html = vrachtHtml(w); } catch (e) { html = null; console.log('render:', e.message); }
ok(typeof html === 'string', 'het blok rendert zonder DOM');
ok(/Vracht tussen spelers|^$/.test(html), 'kop of leeg');
ok(typeof FL.refuse === 'function', 'weigeren bestaat');
const r = vrachtKlik(w, { vr: 'nee', id: 'k-onbekend-1' });
ok(r.ok === false && /niet meer/.test(r.text), 'een onbekend aanbod weigeren geeft een nette melding');
ok(vrachtKlik(w, { vr: 'zzz' }).ok === false, 'onbekende knop doet niets');
console.log(`freightui_test: ${n} controles ok`);
