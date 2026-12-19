// Vracht in beeld (#1687, #1630): moeBeeld (puur) en de schermen met een nagebootste document. node scripts/vrachtschermen_test.mjs
import assert from 'node:assert/strict';
import { moeBeeld, ritKaartje } from '../game/js/freighthud.js';
import { toonRitkaartje, tikVrachtschermen, ruimVrachtschermen } from '../game/js/vrachtschermen.js';   // vóór de nagebootste document: settings.js raakt document bij het laden

let n = 0; const t = (naam, f) => { f(); n++; console.log('ok ' + naam); };

t('moeBeeld: niets onder de eerste trede, groeit met de moeheid, nooit boven 0,7, geen knipperen en vast bij beperkte beweging', () => {
  assert.equal(moeBeeld(0).opaciteit, 0); assert.equal(moeBeeld(0.59).opaciteit, 0); assert.equal(moeBeeld(NaN).opaciteit, 0);
  assert.ok(moeBeeld(0.6, 0, true).opaciteit > 0);
  assert.ok(moeBeeld(0.9, 0, true).opaciteit > moeBeeld(0.65, 0, true).opaciteit);
  for (let x = 0; x <= 1.5; x += 0.05) for (let tt = 0; tt < 20; tt += 1.7) assert.ok(moeBeeld(x, tt).opaciteit <= 0.7);
  assert.equal(moeBeeld(0.9, 0, true).opaciteit, moeBeeld(0.9, 5, true).opaciteit, 'stil: geen ademhaling');
  let max = 0; for (let tt = 0; tt < 20; tt += 0.1) max = Math.max(max, Math.abs(moeBeeld(1, tt).opaciteit - moeBeeld(1, tt + 0.1).opaciteit));
  assert.ok(max < 0.02, 'de ademhaling is traag: geen sprongen');
});

// Een kleine nagebootste DOM, genoeg voor vrachtschermen.js.
function el(tag) {
  const e = { tag, children: [], style: {}, className: '', _text: '', attrs: {}, removed: false,
    appendChild(c) { this.children.push(c); return c; }, after(c) { this.next = c; }, remove() { this.removed = true; },
    setAttribute(k, v) { this.attrs[k] = v; } };
  Object.defineProperty(e, 'textContent', { get() { return this._text + this.children.map((c) => c.textContent).join(''); }, set(v) { this._text = v; if (v === '') this.children = []; } });
  return e;
}
const body = el('body');
globalThis.document = { body, createElement: el, getElementById: () => null, documentElement: { classList: { contains: () => false } } };

t('het ritkaartje komt in beeld met de rijen, verdwijnt na negen seconden en gaat weg bij het einde van de rit', () => {
  const k = ritKaartje({ what: 'bieten', tons: 20, client: 'Suikerhoek', km: 40, deadlineS: 3600, price: 900 });
  assert.equal(toonRitkaartje(k), true);
  const kaart = body.children[0];
  assert.match(kaart.textContent, /Lading:/); assert.match(kaart.textContent, /Betaling:/); assert.match(kaart.textContent, /€900/);
  tikVrachtschermen(5, 0, 0); assert.equal(kaart.style.display, '');
  tikVrachtschermen(5, 0, 0); assert.equal(kaart.style.display, 'none');
  assert.equal(toonRitkaartje(k), true, 'een tweede rit toont het kaartje opnieuw'); assert.equal(kaart.style.display, '');
  ruimVrachtschermen(); assert.equal(kaart.removed, true);
  assert.equal(toonRitkaartje({ rijen: [] }), false); assert.equal(toonRitkaartje(null), false);
});
t('de moeheidsrand bestaat pas bij vermoeidheid en gaat weg bij het einde van de rit', () => {
  const voor = body.children.length;
  tikVrachtschermen(0.1, 0.1, 0); assert.equal(body.children.length, voor, 'uitgerust: geen laag');
  tikVrachtschermen(0.1, 0.9, 0);
  const rand = body.children[body.children.length - 1];
  assert.equal(rand.className, 'vracht-moe'); assert.ok(Number(rand.style.opacity) > 0.3); assert.equal(rand.attrs['aria-hidden'], 'true');
  tikVrachtschermen(0.1, 0, 0); assert.equal(rand.style.display, 'none', 'na een pauze is de rand weg');
  ruimVrachtschermen(); assert.equal(rand.removed, true);
});
console.log(n + ' tests ok');
