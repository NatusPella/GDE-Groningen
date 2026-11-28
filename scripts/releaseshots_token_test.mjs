// TileWorld.releaseShots(token) laat alleen de eigen registratie los (AI-review 28-11: het menu gaf de tegels van de openingsmontage vrij).
//   node scripts/releaseshots_token_test.mjs
import './node3d.mjs';
import assert from 'node:assert/strict';
const { TileWorld } = await import('../game/js/tileworld.js');
const mk = (token) => { const log = []; return { log, _shotKeys: new Set(['a', 'b']), _shotToken: token, store: { unpin: (k) => log.push('unpin ' + k), cancel: (t) => log.push('cancel ' + t) } }; };
let n = 0;
const t = (name, f) => { n++; try { f(); } catch (e) { console.log('FAIL', name, '\n  ', String(e.stack || e.message).split('\n').slice(0, 3).join(' | ')); process.exitCode = 1; } };
t('het menu laat de eigen tegels los', () => { const m = mk('menu:3'); TileWorld.prototype.releaseShots.call(m, 'menu'); assert.equal(m._shotKeys, null); assert.deepEqual(m.log, ['unpin a', 'unpin b', 'cancel menu:3']); });
t('het menu laat de tegels van een andere registratie staan', () => { const m = mk('shots:7'); TileWorld.prototype.releaseShots.call(m, 'menu'); assert.equal(m._shotKeys.size, 2); assert.deepEqual(m.log, []); });
t('zonder token gaat alles los, zoals altijd', () => { const m = mk('shots:7'); TileWorld.prototype.releaseShots.call(m); assert.equal(m._shotKeys, null); assert.equal(m.log.length, 3); });
if (!process.exitCode) console.log(`releaseshots_token_test: ${n}/${n} ok`);
