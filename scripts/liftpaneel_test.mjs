// Het liftpaneel van een flat (#1556): openen, met R kiezen, E rijdt, weglopen sluit.
//   node scripts/liftpaneel_test.mjs
import assert from 'node:assert/strict';
import { register } from 'node:module';
register('./lib/threemock_loader.mjs', import.meta.url);
const { liftGebruik, liftTik, liftKeuze, sluitLiftPaneel } = await import('../game/js/liftpaneel.js');

const flat = {};
let r = false;
const w = { input: { wasPressed: (k) => r && k === 'r', consume: () => { r = false; } } };
const bij = { x: 10, y: 10 };
assert.equal(liftGebruik(flat, 0, 5, 10, 10), null);
assert.equal(liftKeuze(), 1, 'standaard de volgende verdieping');
r = true; liftTik(w, flat, bij);
assert.equal(liftKeuze(), 2);
assert.equal(liftGebruik(flat, 0, 5, 10, 10), 2);
assert.equal(liftKeuze(), null);
liftGebruik(flat, 4, 5, 10, 10);
assert.equal(liftKeuze(), 0, 'vanaf de bovenste naar beneden');
r = true; liftTik(w, flat, bij); r = true; liftTik(w, flat, bij); r = true; liftTik(w, flat, bij); r = true; liftTik(w, flat, bij);
assert.equal(liftKeuze(), 0, 'de eigen verdieping wordt overgeslagen');
liftTik(w, flat, { x: 20, y: 10 });
assert.equal(liftKeuze(), null, 'weglopen sluit');
liftGebruik(flat, 0, 5, 10, 10); liftTik(w, {}, bij);
assert.equal(liftKeuze(), null, 'een ander pand sluit');
sluitLiftPaneel();

// DOM semantics: named region linked to heading, floor buttons expose aria-pressed (not aria-selected)
{
  const mkEl = (tag) => {
    const attrs = new Map();
    const node = {
      tagName: tag.toUpperCase(), id: '', className: '', textContent: '', innerHTML: '', hidden: false, disabled: false,
      children: [],
      setAttribute(k, v) { attrs.set(k, String(v)); },
      getAttribute(k) { return attrs.has(k) ? attrs.get(k) : null; },
      appendChild(c) { this.children.push(c); return c; },
      addEventListener() {},
    };
    return node;
  };
  const body = mkEl('body'), head = mkEl('head');
  globalThis.document = { body, head, createElement: mkEl };
  try {
    liftGebruik(flat, 0, 3, 10, 10);
    const panel = body.children.find((c) => c.id === 'liftpaneel');
    assert.ok(panel, 'liftpaneel rendered');
    assert.equal(panel.getAttribute('role'), 'region');
    assert.equal(panel.getAttribute('aria-labelledby'), 'liftpaneel-kop');
    const kop = panel.children.find((c) => c.id === 'liftpaneel-kop');
    assert.equal(kop && kop.textContent, 'Lift');
    const btns = panel.children.filter((c) => c.tagName === 'BUTTON');
    assert.equal(btns.length, 3);
    assert.ok(btns.every((b) => b.getAttribute('aria-selected') === null), 'no aria-selected on floor buttons');
    assert.equal(btns.filter((b) => b.getAttribute('aria-pressed') === 'true').length, 1);
    sluitLiftPaneel();
  } finally {
    delete globalThis.document;
  }
}

console.log('liftpaneel_test: ok');
