// P28: kleine UI/UX-punten uit de audit (15 aria-disabled, 16 cijfertoetsen, 17 {V}, 19 vertaling, 14 vormen bij kleur).
//   node scripts/p28_ui_klein_test.mjs
import { readFileSync } from 'node:fs';
import { menuToets } from '../game/js/hoofdmenu.js';
let n = 0, fails = 0;
const ok = (c, m) => { n++; if (!c) { fails++; console.log('FAIL ' + m); } };
const r = (f) => readFileSync(new URL('../game/' + f, import.meta.url), 'utf8');
const items = [{ id: 'samen' }, { id: 'alleen' }, { id: 'melden' }, { id: 'update' }, { id: 'afsluiten' }];
ok(menuToets('2', 0, items).kies === 'alleen', 'een cijfer kiest nog steeds een gewone rij');
ok(menuToets('5', 0, items) === null && menuToets('3', 0, items) === null && menuToets('4', 0, items) === null, 'Afsluiten, Melden en Update kies je niet met een cijfer');
ok(menuToets('Enter', 4, items).kies === 'afsluiten', 'Enter op de rij met focus werkt wel');
const pm = r('js/pausemenu.js');
ok(!/'data-action="save"' \+ \(pigeon \? ' disabled'/.test(pm) && /aria-disabled="true"/.test(pm) && /else if \(a === 'save'\) \{\s*\n\s*if \(world && world\.pigeonMode\)/.test(pm), 'Nu opslaan in duifmodus: aria-disabled en de uitleg bij de klik');
ok(/filmcamera \(\{V\}\)/.test(pm) && !/filmcamera \(V\)/.test(pm), 'de toets staat als {V} in Instellingen');
ok(/\(Hallo! Welkom in Groningen/.test(r('index.html')), 'de Groningse ondertitel heeft zijn vertaling');
ok(/\.vormen-extra\) #hud \.hud-meter\.low b::before/.test(r('js/a11y.css')), 'het uitroepteken bij lage gezondheid hangt ook aan vormen-extra');
console.log(fails ? `${fails} van ${n} mislukt` : `ok: ${n} controles`);
process.exit(fails ? 1 : 0);
