// #655, #1298, #1587: configuratietest voor STATE_CHECK_S. Het gedrag van de detector (een sectie per tik,
// elke wijziging binnen een ronde, geld apart) staat in savecheck_test.mjs; de bedrading in savegame_test.mjs.
import fs from 'node:fs';

let n = 0, fails = 0;
const ok = (c, name, info = '') => { n++; if (!c) { fails++; console.log(`FAIL ${name}${info !== '' ? ` (${info})` : ''}`); } };

const src = fs.readFileSync(new URL('../game/js/savegame.js', import.meta.url), 'utf8');
const m = src.match(/const STATE_CHECK_S = (\d+);/);
ok(!!m && m[1] === '2', 'interval 2 s', m && m[1]);
ok(/STATE_CHECK_S \/ STATE_SECTIONS\.length/.test(src), 'een volle ronde van secties duurt STATE_CHECK_S');
ok(/markDirty\(\);/.test(src), 'markDirty blijft de directe invalidatie');
console.log(`#1587: een tik serialiseert een sectie; een volle ronde duurt ${m && m[1]} s; markDirty() blijft meteen`);
console.log(`${n - fails}/${n} statecheck`);
process.exit(fails ? 1 : 0);
