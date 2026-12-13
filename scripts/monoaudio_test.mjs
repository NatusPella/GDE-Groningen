// Mono-geluid (#1617, J018): de laatste trap van de audiograaf mengt links en rechts samen als de speler dat wil.
//   node scripts/monoaudio_test.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { zetMono } from '../game/js/monoaudio.js';
let n = 0;
const ok = (c, m) => { assert.ok(c, m); n++; };
const node = { channelCount: 2, channelCountMode: 'max', channelInterpretation: 'speakers' };
ok(zetMono(node, true) === true && node.channelCount === 1 && node.channelCountMode === 'explicit' && node.channelInterpretation === 'speakers', 'aan: een kanaal, expliciet, speakers-interpretatie (L en R gemiddeld)');
ok(zetMono(node, false) === false && node.channelCount === 2 && node.channelCountMode === 'max', 'uit: weer stereo');
ok(zetMono(null, true) === false, 'geen node: geen fout');
const lees = (p) => fs.readFileSync(new URL('../' + p, import.meta.url), 'utf8');
const audio = lees('game/js/audio.js'), set = lees('game/js/settings.js'), regels = lees('game/js/settingsrules.js'), menu = lees('game/js/pausemenu.js');
ok(/monoStage\.connect\(eind\)/.test(audio) && /outNode = monoStage/.test(audio), 'alle uitgangen lopen via de monotrap');
ok(/zetMono\(monoStage, st\.monoAudio\)/.test(audio), 'een wijziging in Instellingen werkt meteen');
ok(/monoAudio: false/.test(set), 'standaard uit');
ok(/'soundCaptions', 'monoAudio'\]/.test(regels) && /monoAudio:/.test(regels), 'op het tabblad Geluid en vindbaar in het zoeken');
ok(/toggle\('monoAudio', 'Mono-geluid'/.test(menu), 'schakelaar in Instellingen, Geluid');
console.log(`monoaudio_test: ${n} ok`);
