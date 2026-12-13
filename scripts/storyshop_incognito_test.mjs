// Het verhaal vraagt zwart incognito: de kledingwinkel moet dat ook echt tellen (golf4-g2-npc, storyshop.js).
import fs from 'node:fs';
const src = fs.readFileSync(new URL('../game/js/storyshop.js', import.meta.url), 'utf8');
const m = /heist: \{[^\n]*ok: \(id\) => ([^\n]*?) \},/.exec(src);
let n = 0, fails = 0;
const ok = (c, name) => { n++; if (!c) { fails++; console.log('FAIL', name); } };
ok(!!m, 'de heist-eis staat in storyshop.js');
const f = m && new Function('id', 'return ' + m[1].replace(/\/\/.*$/, ''));
ok(f && f('cs-tammo:incognito') && f('cs-anita:incognito'), 'de set van Tammo en Tessa uit de kledingwinkel telt');
ok(f && f('r-sloep') && !f('cs-tammo:stadjer'), 'een huurboot telt, een andere set niet');
console.log(`storyshop_incognito_test: ${n - fails}/${n}`);
process.exit(fails ? 1 : 0);
