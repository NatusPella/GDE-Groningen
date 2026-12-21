// #1610: Samen spelen grijs in de Android-app en volledig scherm in de browser.
// node scripts/android_web_levering_test.mjs
import assert from 'node:assert/strict';
import { isAndroidApp, ANDROID_SAMEN_UITLEG } from '../game/js/platformnaam.js';
import { menuItems } from '../game/js/hoofdmenu.js';
import { webSchermvullendKan, isWebSchermvullend, zetWebSchermvullend } from '../game/js/schermvullend.js';

assert.ok(isAndroidApp({ Capacitor: {} }) && isAndroidApp({ gdeAndroid: {} }) && !isAndroidApp({ navigator: { userAgent: 'Android Chrome' } }), 'alleen de app, niet de browser op Android');
const samen = (o) => menuItems(o).find((x) => x.id === 'samen');
assert.equal(samen({ android: true }).uit, ANDROID_SAMEN_UITLEG);
assert.equal(samen({}).uit, undefined);
let stand = null;
const doc = { fullscreenEnabled: true, get fullscreenElement() { return stand; }, documentElement: { requestFullscreen: () => { stand = 'html'; return Promise.resolve(); } }, exitFullscreen: () => { stand = null; return Promise.resolve(); } };
assert.ok(webSchermvullendKan(doc) && !webSchermvullendKan({ documentElement: {} }) && !webSchermvullendKan(null));
zetWebSchermvullend(true, doc); assert.ok(isWebSchermvullend(doc));
zetWebSchermvullend(false, doc); assert.ok(!isWebSchermvullend(doc));
assert.equal(zetWebSchermvullend(true, {}), false);
console.log('android_web_levering_test: ok');
