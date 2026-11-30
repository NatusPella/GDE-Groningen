// De hints van de ontspannen cockpit (game/js/planecockpit.js): toetstokens worden toetsnamen, nooit ruwe {W} in beeld (AI-review 30-11).
//   node scripts/planecockpit_test.mjs
import './node3d.mjs';
import { toetsTekst } from '../game/js/planecockpit.js';
import { physicalKey, keyName, tokenKey } from '../game/js/controls.js';

let n = 0, fails = 0;
const ok = (c, msg, info = '') => { n++; if (!c) { fails++; console.log('FAIL', msg, info); } };
const naam = (k) => keyName(physicalKey({}, tokenKey(k)));

ok(toetsTekst('Gas terug met {S}, neus iets omhoog', naam) === 'Gas terug met ' + naam('S') + ', neus iets omhoog', 'een token wordt de toetsnaam');
ok(!/[{}]/.test(toetsTekst('Overslaan: {BACKSPACE}. Houd {A} of {D} vast, {SPACE}, {CTRL}, {W}', naam)), 'geen accolades meer in de hint');
ok(toetsTekst('Overslaan: {BACKSPACE}') === 'Overslaan: BACKSPACE', 'zonder naamfunctie blijft alleen het token, zonder accolades');
ok(toetsTekst(undefined, naam) === '' && toetsTekst(null) === '', 'geen tekst geeft een lege regel');
ok(toetsTekst('Gas terug met {S}', () => 'Pijl omlaag') === 'Gas terug met Pijl omlaag', 'een eigen toetskeuze komt door');

// de echte hints van de landingshulp en de uitleg lopen zonder accolades door de omzetting
for (const h of ['De baan ligt rechts: draai met {D}', 'De baan ligt links: draai met {A}', 'Gas terug met {S}, neus iets omhoog', 'Te hoog: neus omlaag met {CTRL}, gas terug', 'Te laag: gas erbij met {W}, neus omhoog', 'Stap 2 van 3: optrekken. Trek bij 70 km/u de neus omhoog met {SPACE}. Overslaan: {BACKSPACE}']) {
  ok(!/\{\w+\}/.test(toetsTekst(h, naam)), 'omgezet: ' + h);
}

if (fails) { console.log(`${fails} van ${n} fout`); process.exit(1); }
console.log(`planecockpit_test: ${n} controles ok`);
