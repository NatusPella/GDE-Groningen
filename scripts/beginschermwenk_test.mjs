// #1610: de wenk om het spel op het beginscherm te zetten (game/js/beginschermwenk.js). scripts/beginschermwenk_test.mjs
import assert from 'node:assert/strict';
import { beginschermWenk, isBeginschermSpel, WENK_MIN_BEZOEKEN } from '../game/js/beginschermwenk.js';

const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 Version/17.0 Mobile/15E148 Safari/604.1';
const ANDROID = 'Mozilla/5.0 (Linux; Android 14; Pixel) AppleWebKit/537.36 Chrome/120.0 Mobile Safari/537.36';
const PC = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/120.0 Safari/537.36';
const win = (ua, extra = {}) => ({ navigator: { userAgent: ua, ...(extra.nav || {}) }, matchMedia: () => ({ matches: !!extra.standalone }), ...extra.win });

assert.equal(beginschermWenk(win(IPHONE), { bezoeken: 1 }), null, 'niet bij het eerste bezoek');
const i = beginschermWenk(win(IPHONE), { bezoeken: WENK_MIN_BEZOEKEN });
assert.equal(i.soort, 'ios'); assert.ok(/beginscherm/.test(i.tekst));
assert.equal(beginschermWenk(win(ANDROID), { bezoeken: 3 }).soort, 'android');
assert.equal(beginschermWenk(win(PC), { bezoeken: 9 }), null, 'niet op een computer');
assert.equal(beginschermWenk(win(IPHONE), { bezoeken: 5, gezien: true }), null, 'maar een keer');
assert.equal(beginschermWenk(win(IPHONE, { nav: { standalone: true } }), { bezoeken: 5 }), null, 'al een beginschermspel (iOS)');
assert.equal(beginschermWenk(win(ANDROID, { standalone: true }), { bezoeken: 5 }), null, 'al een beginschermspel (display-mode)');
assert.equal(beginschermWenk(win(ANDROID, { win: { Capacitor: {} } }), { bezoeken: 5 }), null, 'niet in de Android-app');
assert.equal(beginschermWenk(win(PC, { win: { gdeDesktop: { isDesktop: true } } }), { bezoeken: 5 }), null);
assert.equal(beginschermWenk(null), null); assert.equal(isBeginschermSpel(null), false);
assert.equal(beginschermWenk({ navigator: { userAgent: ANDROID }, matchMedia() { throw new Error('x'); } }, { bezoeken: 3 }).soort, 'android', 'een kapotte matchMedia stoort niet');
// iPad met desktop-UA
assert.equal(beginschermWenk(win('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) Safari/605.1.15', { nav: { maxTouchPoints: 5 } }), { bezoeken: 3 }).soort, 'ios');
// geen merknamen in de speltekst
for (const w of [win(IPHONE), win(ANDROID)]) assert.ok(!/safari|chrome|apple|google|android|iphone/i.test(beginschermWenk(w, { bezoeken: 3 }).tekst));
console.log('beginschermwenk_test: ok');
