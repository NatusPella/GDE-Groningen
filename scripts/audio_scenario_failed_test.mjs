// #1606 (31, 32): een scenariotrack die niet laadt moet de vorige stoppen; een verhaalplaat tijdens een praatblok wacht op het einde (bronscan; de modules hangen aan WebAudio).
//   node scripts/audio_scenario_failed_test.mjs
import fs from 'node:fs';
const read = (p) => fs.readFileSync(new URL('../' + p, import.meta.url), 'utf8');
let n = 0, fails = 0;
const chk = (c, m) => { n++; if (!c) { fails++; console.log('FAIL', m); } };
const src = read('game/js/audio/scenario.js');
const m = /else if \(scenarioBuffers\[want\]\.failed\)\s*\{([\s\S]*?)\r?\n\s*\}/.exec(src);
chk(!!m && /want = null/.test(m[1]) && /stopScenarioTrack\(\)/.test(m[1]), 'een mislukte track laat de vorige doorlopen');
const radio = read('game/js/audio/radio.js');
const cue = /export function cueGmusicTrack\(file\) \{([\s\S]*?)\r?\n\}/.exec(radio);
chk(!!cue && /if \(inBreak\)[^\r\n]*cuedEl = el/.test(cue[1]), 'een verhaalplaat tijdens een praatblok wacht op het einde van het blok');
chk(/gmusicAnnounceOnPlay = el !== cuedEl/.test(radio), 'de wachtende plaat komt zonder aankondiging');
console.log(fails ? `${fails} van ${n} FOUT` : `${n} ok`);
process.exit(fails ? 1 : 0);
