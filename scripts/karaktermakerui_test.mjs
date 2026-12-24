// Karaktermaker (19-12): het scherm laadt, een testrun slaat de kaart over en Escape/Backspace sluiten de optionele kaart netjes.
//   node scripts/karaktermakerui_test.mjs
import assert from 'node:assert/strict';
import '../scripts/node3d.mjs';

const luisteraars = [];
globalThis.window = globalThis;
globalThis.addEventListener = (ev, f) => { if (ev === 'keydown') luisteraars.push(f); };
globalThis.removeEventListener = (ev, f) => { const i = luisteraars.indexOf(f); if (i >= 0) luisteraars.splice(i, 1); };

const UI = await import('../game/js/karaktermakerui.js');
const KM = await import('../game/js/karaktermaker.js');
assert.equal(typeof UI.askNewGameLook, 'function');
assert.equal(typeof UI.openCharacterMaker, 'function');
assert.equal(await UI.askNewGameLook({ testmodus: true }), false, 'een testrun slaat de karaktermaker over en kiest niets');

function nepDom() {
  const knoppen = [{ dataset: { k: 'huid', rij: 'huid' }, focus() { document.activeElement = this; } }];
  const el = {
    id: '', className: '', innerHTML: '', weg: false,
    remove() { el.weg = true; },
    querySelector: (s) => (s === '.km-rechts' ? { scrollTop: 0 } : null),
    querySelectorAll: () => knoppen,
    addEventListener() {},
  };
  globalThis.document = {
    body: { appendChild() {} },
    head: { appendChild() {} },
    activeElement: null,
    getElementById: () => ({}),
    createElement: () => el,
  };
  return {
    el,
    toets(key) { const e = { key, repeat: false, metaKey: false, ctrlKey: false, altKey: false, preventDefault() {}, stopPropagation() {} }; luisteraars.slice().forEach((f) => f(e)); },
  };
}

for (const toets of ['Escape', 'Backspace']) {
  KM.wistWachtend();
  const d = nepDom();
  const p = UI.openCharacterMaker({ overMenu: true });
  assert.match(d.el.className, /dk-over-menu/, 'optionele kaart opent boven het menu');
  d.toets(toets);
  const res = await p;
  assert.deepEqual(res, { geannuleerd: true }, `${toets} sluit de optionele karaktermaker terug zonder te starten`);
  assert.equal(KM.heeftWachtend(), false, `${toets} bewaart geen wachtende wijziging`);
  assert.equal(d.el.weg, true);
  assert.equal(luisteraars.length, 0);
}

console.log('karaktermakerui_test: ok');
