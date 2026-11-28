// De stopvraag van de minigames (game/js/minigamekit.js stopPressed) neemt alleen Tab af; de pijltjes gaan door naar het spel (AI-review 28-11).
// Met een minimale nep-DOM.   node scripts/stopvraag_toetsen_test.mjs
import assert from 'node:assert/strict';
const listeners = [];
const mkEl = () => { const e = { children: [], style: {}, dataset: {}, className: '', isConnected: true, setAttribute() {}, addEventListener() {}, remove() { e.isConnected = false; }, contains: (x) => x === e || e.btns.includes(x), closest: () => null, focus() { doc.activeElement = e; }, btns: [], querySelectorAll: () => e.btns, querySelector: () => e.btns[0] || null };
  Object.defineProperty(e, 'innerHTML', { set() { e.btns = [mkBtn('door'), mkBtn('stop')]; } }); return e; };
const mkBtn = (d) => { const b = { dataset: { do: d }, focus() { doc.activeElement = b; }, click() {}, closest: () => b }; return b; };
const doc = { activeElement: null, createElement: mkEl, body: { appendChild() {}, classList: { toggle() {}, add() {}, remove() {}, contains: () => false }, style: {}, dataset: {} }, addEventListener() {} };
globalThis.document = doc;
globalThis.window = { addEventListener: (t, f) => { if (t === 'keydown') listeners.push(f); }, removeEventListener: (t, f) => { const i = listeners.indexOf(f); if (i >= 0) listeners.splice(i, 1); }, matchMedia: () => ({ matches: false }) };
const { stopPressed } = await import('../game/js/minigamekit.js');
const { STOP_VRAAG } = await import('../game/js/stopconventie.js');
const input = { wasPressed: (k) => k === STOP_VRAAG && !input.done, consume() { input.done = true; } };
let n = 0;
const t = (name, f) => { n++; try { f(); } catch (e) { console.log('FAIL', name, '\n  ', String(e.stack || e.message).split('\n').slice(0, 3).join(' | ')); process.exitCode = 1; } };
const key = (k, extra = {}) => { const e = { key: k, shiftKey: false, defaultPrevented: false, stopped: false, preventDefault() { e.defaultPrevented = true; }, stopPropagation() { e.stopped = true; }, ...extra }; for (const f of [...listeners]) f(e); return e; };
t('de stopvraag opent en luistert naar toetsen', () => { assert.equal(stopPressed(input), false); assert.equal(listeners.length, 1); });
t('pijl links en rechts blijven voor het spel', () => { for (const k of ['ArrowLeft', 'ArrowRight']) { const e = key(k); assert.equal(e.stopped, false, k); assert.equal(e.defaultPrevented, false, k); } });
t('Tab wisselt van knop binnen de vraag', () => { const e = key('Tab'); assert.equal(e.stopped, true); assert.equal(doc.activeElement.dataset.do, 'stop'); });
if (!process.exitCode) console.log(`stopvraag_toetsen_test: ${n}/${n} ok`);
process.exit(process.exitCode || 0);
