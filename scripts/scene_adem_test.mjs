// #1658: een scène eindigt met een adempauze en een regel kan een stilte krijgen.   node scripts/scene_adem_test.mjs
import fs from 'node:fs';
const src = fs.readFileSync(new URL('../game/js/missionstory.js', import.meta.url), 'utf8');
let fails = 0;
const ok = (c, n) => { if (!c) { fails++; console.log('FAIL', n); } };
const m = /export const SCENE_END_BREATH = ([\d.]+);/.exec(src);
ok(m && Number(m[1]) >= 0.7, 'de adempauze aan het eind is minstens 0,7 s (was een harde stop na 0,4 s)');
ok(/total: t \+ SCENE_END_BREATH/.test(src), 'de tijdlijn gebruikt de adempauze');
ok(/Number\.isFinite\(o\.pause\)/.test(src), 'een regel kan een stilte (opts.pause) krijgen');
console.log(fails ? fails + ' FAIL' : 'scene_adem_test: ok');
process.exit(fails ? 1 : 0);
