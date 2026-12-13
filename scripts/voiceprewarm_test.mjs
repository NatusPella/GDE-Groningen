// Stemmen vooraf laden (audio-audit 13-12, nr. 6): de pure kern van game/js/voiceprewarm.js en de aansluiting in de scènes.
// node scripts/voiceprewarm_test.mjs
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { upcomingVoiceSrcs, createVoicePreloader } from '../game/js/voiceprewarm.js';
const src = (p) => readFileSync(new URL(p, import.meta.url), 'utf8');

const lines = [{ voice: 'a.ogg' }, { text: 'zonder opname' }, { voice: 'b.ogg' }, { voice: 'c.ogg' }, { voice: 'b.ogg' }];
assert.deepEqual(upcomingVoiceSrcs(lines, 0, 2), ['a.ogg', 'b.ogg'], 'regels zonder opname worden overgeslagen');
assert.deepEqual(upcomingVoiceSrcs(lines, 3, 5), ['c.ogg', 'b.ogg']);
assert.deepEqual(upcomingVoiceSrcs(lines, 99, 2), []);
assert.deepEqual(upcomingVoiceSrcs(null, 0), []);
assert.deepEqual(upcomingVoiceSrcs([{ voice: { src: 'x' } }], 0), [], 'standaard alleen een tekst als bestand');
assert.deepEqual(upcomingVoiceSrcs([{ voice: { src: 'x.ogg' } }, { voice: { src: 'y.ogg' } }], -3, 1, (l) => l.voice.src), ['x.ogg'], 'srcOf en een negatieve start');

const gemaakt = [], vrij = [];
const p = createVoicePreloader((s) => { const e = { s }; gemaakt.push(s); return e; }, (e) => vrij.push(e.s), { cap: 3 });
assert.equal(p.preload(['a', 'b']), 2);
assert.equal(p.preload(['a', 'b']), 0, 'een bestand dat al klaarstaat wordt niet nog eens gemaakt');
p.preload(['c', 'd']);
assert.equal(p.size(), 3);
assert.deepEqual(vrij, ['a'], 'de oudste gaat eruit boven de grens');
assert.ok(!p.has('a') && p.has('d'));
p.preload(['b']); // b is recent gebruikt: achteraan, dus c gaat eerst
p.preload(['e']);
assert.deepEqual(vrij, ['a', 'c']);
assert.equal(p.preload([null, '', 5, 'f']), 1, 'rommel wordt genegeerd');
p.clear();
assert.equal(p.size(), 0);
assert.equal(createVoicePreloader(() => null, () => {}).preload(['x']), 0, 'een fabriek die niets maakt telt niet');
assert.equal(createVoicePreloader(() => { throw new Error('nee'); }, () => {}).preload(['x']), 0, 'een falende fabriek gooit niet');

// aansluiting: de scènes vragen om de eerstvolgende opnames, audio.js doet het alleen met geluid aan
const cine = src('../game/js/cinematics.js'), ms = src('../game/js/missionstory.js'), au = src('../game/js/audio.js');
assert.ok(/preloadVoices\(upcomingVoiceSrcs\(active\.lines, 0, 2\)\)/.test(cine) && /preloadVoices\(upcomingVoiceSrcs\(lines, idx \+ 1, 2\)\)/.test(cine), 'cinematics.js laadt de eerste en de volgende opnames');
assert.equal((ms.match(/preloadVoices\(upcomingVoiceSrcs\(lines, 0, 2, voiceSrcOf\)\)/g) || []).length, 2, 'missionstory.js laadt bij beide scènestarts de eerste opnames');
assert.equal((ms.match(/preloadVoices\(upcomingVoiceSrcs\(lines, lines\.indexOf\(cur\) \+ 1, 2, voiceSrcOf\)\)/g) || []).length, 2, 'en bij elke nieuwe regel de volgende');
assert.ok(/export function preloadVoices\(srcs\) \{\s*if \(!ctx \|\| muted\) return 0;/.test(au), 'audio.js laadt niets vooruit zonder geluid');
console.log('voiceprewarm_test: ok');
