// Eén voordeel per woning (#1671): elk verhaalhuis heeft een eigen voordeel, het past nooit omlaag, en home.js past het toe.
// node scripts/homevoordeel_test.mjs
import fs from 'node:fs';
import { HOME_PERKS, homePerk, applyHomePerk, DEFAULT_PERK } from '../game/js/homevoordeel.js';
import { homes } from '../game/js/homebase.js';
let fails = 0, n = 0;
const ok = (c, name) => { n++; if (!c) { fails++; console.log('FAIL ' + name); } };
for (const h of homes()) ok(HOME_PERKS[h.id] && HOME_PERKS[h.id].armor > 0, 'elk verhaalhuis heeft een voordeel: ' + h.id);
ok(new Set(Object.values(HOME_PERKS).map((p) => p.id)).size === Object.keys(HOME_PERKS).length, 'elk voordeel is uniek');
ok(homePerk('onbekend') === DEFAULT_PERK, 'onbekend huis valt terug op Paddepoel');
const w = { armor: 10 };
ok(applyHomePerk(w, 'oma_keuken') !== '' && w.armor === 80, 'voordeel vult pantser en meldt');
ok(applyHomePerk(w, 'havenkantoor') === '' && w.armor === 80, 'nooit omlaag');
ok(applyHomePerk({}, 'schuur_tinus') !== '', 'zonder pantserveld werkt het');
const src = fs.readFileSync(new URL('../game/js/home.js', import.meta.url), 'utf8');
ok(/applyHomePerk\(w, /.test(src), 'home.js past het voordeel toe bij het slapen');
console.log(fails ? `${fails} van ${n} mislukt` : `OK ${n} controles`);
process.exit(fails ? 1 : 0);
