// Mono-geluid (audit2 bevinding 11, golf5-h4): een schakelaar die de uitgang op één kanaal zet. node scripts/monoaudio_test.mjs
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { zetMono } from '../game/js/monoaudio.js';
import { defaultSettings } from '../game/js/settings.js';

const dest = (max = 2) => ({ maxChannelCount: max, channelCount: 2, channelCountMode: 'max' });
{ const d = dest(); assert.equal(zetMono(d, true), true); assert.equal(d.channelCount, 1); assert.equal(d.channelCountMode, 'explicit'); }
{ const d = dest(6); zetMono(d, true); zetMono(d, false); assert.equal(d.channelCount, 2, 'uit: gewoon stereo, ook op een 5.1-uitgang'); }
{ const d = dest(1); zetMono(d, false); assert.equal(d.channelCount, 1, 'een mono-uitgang blijft mono'); }
assert.equal(zetMono(null, true), false);
assert.equal(zetMono({ set channelCount(v) { throw new Error('nee'); } }, true), false, 'een bestemming die het weigert breekt niets');
assert.equal(defaultSettings().monoGeluid, false, 'standaard uit');
const s = readFileSync(new URL('../game/js/audio.js', import.meta.url), 'utf8');
assert.match(s, /zetMono\(ctx\.destination, !!st\.monoGeluid\)/, 'audio.js volgt de instelling terwijl je speelt');
assert.match(s, /zetMono\(ctx\.destination, !!getSettings\(\)\.monoGeluid\)/, 'en bij het opbouwen van de uitgang');
assert.match(readFileSync(new URL('../game/js/pausemenu.js', import.meta.url), 'utf8'), /toggle\('monoGeluid'/);
console.log('monoaudio_test: ok');
