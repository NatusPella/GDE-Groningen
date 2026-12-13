// A009 (golf5-h4): de muis wordt rauw gevraagd (unadjustedMovement) en valt bij NotSupportedError terug op de gewone aanvraag, zonder dat het als
// geweigerd telt. De echte input.js met een nep-canvas.  node scripts/muisrauw_test.mjs
import assert from 'node:assert/strict';

const win = new EventTarget();
globalThis.window = win;
const calls = [];
let modus = 'ok';
const canvas = {
  requestPointerLock(opt) {
    calls.push(opt && opt.unadjustedMovement ? 'rauw' : 'gewoon');
    if (modus === 'nietondersteund' && opt && opt.unadjustedMovement) return Promise.reject(Object.assign(new Error('x'), { name: 'NotSupportedError' }));
    if (modus === 'geweigerd') return Promise.reject(Object.assign(new Error('x'), { name: 'NotAllowedError' }));
    return Promise.resolve();
  },
};
const doc = Object.assign(new EventTarget(), { getElementById: (id) => (id === 'game3d' ? canvas : null), pointerLockElement: null, hidden: false, activeElement: null, body: { classList: { contains: () => true, toggle() {}, add() {}, remove() {} } } });
globalThis.document = doc;
globalThis.KeyboardEvent = class extends Event {};
const wacht = () => new Promise((r) => setTimeout(r, 5));

const { Input, lockRauwGeweigerd } = await import('../game/js/input.js');
const nieuw = () => { const i = new Input(win); i.canLock = () => true; return i; };

{ const i = nieuw(); calls.length = 0; i.tryLock(true); await wacht();
  assert.deepEqual(calls, ['rauw'], 'eerst rauw, zonder versnelling van het besturingssysteem'); assert.equal(i._lockFails, 0); }
{ const i = nieuw(); modus = 'nietondersteund'; calls.length = 0; i.tryLock(true); await wacht();
  assert.deepEqual(calls, ['rauw', 'gewoon'], 'niet ondersteund: meteen de gewone aanvraag erachteraan');
  assert.equal(i._lockFails, 0, 'dat telt niet als weigering van de speler'); assert.ok(!i.lookFallback);
  i._lockAsked = null; calls.length = 0; i.tryLock(true); await wacht();
  assert.deepEqual(calls, ['gewoon'], 'en de rest van de sessie vragen we niet opnieuw rauw'); }
{ const i = nieuw(); modus = 'geweigerd'; calls.length = 0; i.tryLock(true); await wacht();
  assert.deepEqual(calls, ['rauw'], 'een weigering van de speler wordt niet opnieuw geprobeerd'); assert.equal(i._lockFails, 1); }
assert.ok(lockRauwGeweigerd({ name: 'NotSupportedError' }) && !lockRauwGeweigerd({ name: 'NotAllowedError' }) && !lockRauwGeweigerd(null));
console.log('muisrauw_test: ok');
