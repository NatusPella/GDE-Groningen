// Tammo en Tessa praten af en toe tijdens vrij rijden over plekken waar je langs rijdt (G41, besluit eigenaar 11-12): eens per paar
// minuten, niet tijdens actie, alleen met bestaande opnames. game/js/banterpacing.js (puur), de bedrading in banter.js en de pool
// van plek-, wijk- en situatiepraat tegen het echte manifest van de opnames (geen nieuwe TTS: de pool moet genoeg opgenomen praat hebben).
//   node scripts/banterpacing_test.mjs
import fs from 'node:fs';
import { FREE_TALK_GAP_S, freeTalkKind, freeTalkOk, fullyVoiced } from '../game/js/banterpacing.js';
import { FAST_MS } from '../game/js/freeplayphone.js';
import { BANTER } from '../game/js/banterlines.js';

let n = 0, fails = 0;
const ok = (c, name, info = '') => { n++; if (!c) { fails++; process.exitCode = 1; console.log('FAIL', name, info === '' ? '' : `(${info})`); } };

ok(FREE_TALK_GAP_S >= 120 && FREE_TALK_GAP_S <= 300, 'eens per paar minuten', FREE_TALK_GAP_S);
ok(freeTalkKind('place:Martinitoren') && freeTalkKind('wijk:Paddepoel') && freeTalkKind('situation:rain') && freeTalkKind('idle'), 'plek, wijk, situatie en kletspraat zijn vrije praat');
ok(!freeTalkKind('after:M04:pass') && !freeTalkKind('story:M05') && !freeTalkKind(''), 'nabespreking en verhaalstap niet');
ok(!freeTalkOk({ since: FREE_TALK_GAP_S - 1, fast: false }), 'niet binnen de pauze');
ok(freeTalkOk({ since: FREE_TALK_GAP_S, fast: false }), 'na de pauze wel');
ok(!freeTalkOk({ since: 9999, fast: true }), 'niet als je hard rijdt (actie)');
const stem = (l) => (l[1] === 'stil' ? null : { src: 'x' });
ok(fullyVoiced({ lines: [['T', 'a'], ['A', 'b']] }, stem), 'alle regels opgenomen');
ok(!fullyVoiced({ lines: [['T', 'a'], ['A', 'stil']] }, stem) && !fullyVoiced({ lines: [] }, stem) && !fullyVoiced(null, stem) && !fullyVoiced({ lines: [['T', 'a']] }, null), 'één regel zonder opname: niet');

// de pool tegen het echte manifest (audio/voicelines/banter): zo blijft er genoeg opgenomen praat over plekken over
const manifest = JSON.parse(fs.readFileSync(new URL('../game/audio/voicelines/banter/manifest.json', import.meta.url), 'utf8'));
const entries = manifest.entries || manifest;
const KEY = { T: 'Tammo', A: 'Anita' };
const echt = (l) => entries[(l[4] || KEY[l[0]] || l[0]) + '|' + l[1]] || null;
const vrij = BANTER.filter((ex) => freeTalkKind(ex.trigger) && ex.trigger !== 'idle');
const opgenomen = vrij.filter((ex) => fullyVoiced(ex, echt));
const plekken = new Set(opgenomen.filter((ex) => /^place:/.test(ex.trigger)).map((ex) => ex.trigger));
ok(opgenomen.length >= vrij.length * 0.9, 'vrijwel alle plek-, wijk- en situatiepraat is opgenomen', `${opgenomen.length}/${vrij.length}`);
ok(plekken.size >= 10, 'opgenomen praat over minstens 10 plekken', plekken.size);

// bedrading in banter.js
const b = fs.readFileSync(new URL('../game/js/banter.js', import.meta.url), 'utf8').replace(/\r\n/g, '\n');
ok(/from '\.\/banterpacing\.js'/.test(b), 'banter.js gebruikt de regels');
ok(/!free \|\| fullyVoiced\(ex, banterLineVoice\)/.test(b), 'vrije praat alleen met opname');
ok(/!playerBusy\(w\)\.busy/.test(b) && /w\.wanted === 0/.test(b), 'niet tijdens actie of met sterren');
ok(/const fast = Math\.abs\(v\.speed \|\| 0\) > FAST_MS;\n\s+if \(!freeTalkOk\(\{ since, fast \}\)\)/.test(b), 'pauze en snelheid vóór de plekpraat');
ok(b.indexOf('if (!freeTalkOk(') < b.indexOf('for (const l of placeList())'), 'de plekpraat staat achter de pauze');
ok(FAST_MS > 0, 'dezelfde snelheidsgrens als de telefoon');

console.log(`banterpacing_test: ${n - fails}/${n} (${opgenomen.length} opgenomen vrije gesprekken over ${plekken.size} plekken)`);
