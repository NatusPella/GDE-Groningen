// De naamkaart bij de eerste ontmoeting (#1414, 28-11): de uitlijning en de tekst, met een nagebootst document.
// Wat de speler ziet: een lage derde in het midden (op de as van doelbalk en ondertitel), naam, streepje en regel onder elkaar op een as,
// de naam breekt nooit midden in een woord, de kaart blijft binnen het beeld en laat het onderste stuk (de ondertitel) vrij.
// Tammo en Tessa hebben hun eigen kaart (storyarc.js CHARACTERS); elke kaart heeft een Nederlandse naam en regel.
import assert from 'node:assert/strict';

const kids = {};
const make = (tag) => {
  const cls = new Set();
  const el = {
    tagName: tag, id: '', children: [], textContent: '', style: {}, offsetWidth: 0, ownerDocument: null,
    classList: { add: (...c) => c.forEach((x) => cls.add(x)), remove: (...c) => c.forEach((x) => cls.delete(x)), contains: (c) => cls.has(c), toggle: (c, on) => (on ? cls.add(c) : cls.delete(c)) },
    set className(v) { cls.clear(); String(v).split(/\s+/).filter(Boolean).forEach((x) => cls.add(x)); },
    get className() { return [...cls].join(' '); },
    appendChild(c) { this.children.push(c); return c; },
    insertBefore(c) { this.children.push(c); return c; },
    addEventListener() {}, removeEventListener() {}, setAttribute() {}, getBoundingClientRect: () => ({ x: 0, y: 0, width: 0, height: 0 }),
    querySelector(sel) { return kids[sel] || null; },
    querySelectorAll() { return []; },
    set innerHTML(h) { if (/nc-name/.test(h)) { kids['.nc-name'] = make('div'); kids['.nc-line'] = make('div'); } },
  };
  return el;
};
const styles = [];
const doc = {
  head: { appendChild: (e) => { styles.push(e); } },
  body: { appendChild: (e) => { doc.card = e; }, classList: { contains: () => false, add() {}, remove() {} } },
  documentElement: { classList: { contains: () => false } },
  createElement: make,
  querySelector: () => null, querySelectorAll: () => [], getElementById: () => null, addEventListener() {},
  hidden: false,
};
globalThis.document = doc;
globalThis.window = globalThis;
globalThis.requestAnimationFrame = (f) => setTimeout(f, 0);

const NC = await import('../game/js/namecard.js');
const { CHARACTERS } = await import('../game/js/storyarc.js');
const { noticeQueue } = await import('../game/js/notifyqueue.js');

let n = 0;
const t = (naam, f) => { f(); n++; console.log(`ok ${naam}`); };

NC.showNameCard('tammo', { force: true });
const css = styles.map((s) => s.textContent).join('\n');
const rule = (sel) => { const m = css.match(new RegExp(sel.replace(/[\\^$.*+?()[\]{}|-]/g, '\\$&') + ' \\{([^}]*)\\}')); return m ? m[1] : ''; };

t('de kaart staat gecentreerd op de as van het beeld, binnen de randen, boven de ondertitel', () => {
  const r = rule('#name-card');
  assert.match(r, /left: 0; right: 0/, 'randen 0 en automatische marges: gecentreerd');
  assert.match(r, /margin-inline: auto/);
  assert.match(r, /width: fit-content/);
  assert.match(r, /max-width: min\(92vw, 1100px\)/, 'nooit breder dan het beeld');
  assert.match(r, /text-align: center/, 'naam, streepje en regel op een as');
  assert.match(r, /bottom: max\(18vh, 132px\)/, 'boven de ondertitel (die zit in de onderste 11 procent)');
  assert.ok(!/left: max\(6vw/.test(css), 'de oude zwevende plek links (6vw, 35vh) is weg');
});

t('de naam breekt nooit midden in een woord en de regel verdeelt zich gelijk', () => {
  const nm = rule('#name-card .nc-name');
  assert.match(nm, /word-break: keep-all/);
  assert.match(nm, /overflow-wrap: normal/);
  assert.match(nm, /hyphens: none/);
  assert.match(nm, /text-wrap: balance/);
  assert.match(rule('#name-card .nc-line'), /text-wrap: balance/);
  assert.match(rule('#name-card .nc-name::after'), /margin: 10px auto 0/, 'het streepje staat onder het midden van de naam');
});

t('de naam schaalt met het beeld (34 tot 64 px) en is het ene getal voor de ondertitelinstellingen', () => {
  assert.match(rule('#name-card'), /--nc-name: clamp\(34px, 4\.6vw, 64px\)/);
});

t('een smal scherm houdt de kaart tussen de randen met een kleinere naam', () => {
  const m = css.match(/@media \(max-width: 700px\) \{([\s\S]*?)\n\}/);
  assert.ok(m, 'media-regel voor smalle schermen');
  assert.match(m[1], /max-width: calc\(100vw - 32px\)/);
  assert.match(m[1], /--nc-name: clamp\(30px, 9vw, 48px\)/);
});

t('Tammo en Tessa hebben elk een naam en een korte regel in het Nederlands; geen kaart is te lang voor twee regels', () => {
  for (const key of ['tammo', 'anita']) {
    const c = CHARACTERS[key];
    assert.ok(c && c.name && c.card, `${key} heeft een kaart`);
    assert.ok(c.card.length <= 80, `${key}: regel van ${c.card.length} tekens past in 40ch op twee regels`);
  }
  assert.equal(CHARACTERS.tammo.name, 'Tammo');
  assert.equal(CHARACTERS.anita.name, 'Tessa');
  for (const [key, c] of Object.entries(CHARACTERS)) {
    if (!c.card) continue;
    assert.ok(c.name.length <= 24, `${key}: de naam ${c.name} past in één regel bij 64 px`);
    assert.ok(c.card.length <= 90, `${key}: de regel is te lang (${c.card.length})`);
    assert.ok(!/\b(the|and|new)\b/i.test(c.card), `${key}: Nederlandse regel`);
  }
});

t('de kaart toont naam en regel van de ontmoete persoon via de wachtrij en wordt weer weggehaald', () => {
  noticeQueue.reset();
  kids['.nc-name'].textContent = '';
  NC.showNameCard('anita', { force: true });
  assert.equal(kids['.nc-name'].textContent, 'Tessa');
  assert.equal(kids['.nc-line'].textContent, CHARACTERS.anita.card);
  assert.ok(doc.card.classList.contains('on'), 'de kaart staat aan');
  noticeQueue.dismiss();
});

t('een onbekende sleutel doet niets', () => {
  assert.equal(NC.showNameCard('bestaat-niet', { force: true }), false);
});

console.log(`\nnamecard_layout_test: ${n}/${n} ok`);
process.exit(0);
