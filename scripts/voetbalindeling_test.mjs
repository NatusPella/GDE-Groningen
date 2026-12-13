// Voetbal: de indeling Klassiek (#1634): J K L, de invoerbyte blijft gelijk, de hints volgen.   node scripts/voetbalindeling_test.mjs
import fs from 'node:fs';
import { INDELINGEN, cleanIndeling, leesInvoer, hintsVoor, KNOP, TOETSEN } from '../game/js/voetbalrules.js';
import { toetsGroepenHtml } from '../game/js/voetbalstatus.js';
let fails = 0; const ok = (c, n, i = '') => { if (!c) { fails++; console.log('FAIL ' + n + ' ' + i); } };
ok(INDELINGEN.standaard === TOETSEN && cleanIndeling('raar') === 'standaard' && cleanIndeling('klassiek') === 'klassiek', 'indelingen en opruimen');
const down = (...ks) => (k) => ks.includes(k);
const knop = (ind, ...ks) => leesInvoer(down(...ks), null, ind).buttons;
ok(knop('klassiek', 'j') === KNOP.PASS && knop('klassiek', 'k') === KNOP.SCHOT && knop('klassiek', 'l') === KNOP.LANG && knop('klassiek', 'u') === KNOP.TACKLE && knop('klassiek', 'i') === KNOP.WISSEL && knop('klassiek', 'shift') === KNOP.SPRINT, 'klassiek: J K L U I en shift');
ok(knop('klassiek', 'f') === 0 && knop('standaard', 'j') === 0 && knop('standaard', 'f') === KNOP.PASS, 'elke indeling luistert alleen naar zijn eigen toetsen');
// geen twee knoppen op dezelfde toets
for (const [naam, ind] of Object.entries(INDELINGEN)) ok(new Set(Object.values(ind)).size === Object.keys(ind).length, naam + ': elke toets één knop');
ok(hintsVoor('{F} pass · {E} lang · {SPATIE} schot · {CTRL} tackle · {Q} wissel', 'klassiek') === '{J} pass · {L} lang · {K} schot · {U} tackle · {I} wissel', 'hints volgen klassiek');
ok(hintsVoor('{WASD} lopen · {3} camera', 'klassiek') === '{WASD} lopen · {3} camera' && hintsVoor('{F} pass', 'standaard') === '{F} pass', 'andere hints en standaard blijven');
ok(toetsGroepenHtml((t) => t).includes('{F} pass'), 'de uitleg toont standaard de standaardletters');
const sett = fs.readFileSync(new URL('../game/js/settings.js', import.meta.url), 'utf8');
ok(/voetbalIndeling: 'standaard'/.test(sett) && /out\.voetbalIndeling !== 'klassiek'/.test(sett), 'instelling met standaard en opruimen');
ok(/picker\('voetbalIndeling'/.test(fs.readFileSync(new URL('../game/js/pausemenu.js', import.meta.url), 'utf8')), 'keuze in het pauzemenu');
ok(/zetIndeling\(getSettings\(\)\.voetbalIndeling\)/.test(fs.readFileSync(new URL('../game/js/voetbal.js', import.meta.url), 'utf8')), 'voetbal.js leest de instelling');
console.log(fails ? `voetbalindeling_test: ${fails} fout(en)` : 'voetbalindeling_test: ok'); process.exit(fails ? 1 : 0);
