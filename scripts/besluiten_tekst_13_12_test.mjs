// Besluiten 4, 5 en 6 van 13-12 (docs/BESLUITEN-NODIG-13-12.md): geen mogelijk echte namen op sticker en flyer,
// geen merk in de meldknop, geen Engels toetswoord ENTER op een toetsplaatje.
import fs from 'node:fs';
import { MELD_TEKST } from '../game/js/reportlink.js';
import { keyName } from '../game/js/controls.js';
let fail = 0;
const ok = (c, m) => { if (!c) { fail++; console.log('FOUT: ' + m); } };
const lees = (p) => fs.readFileSync(new URL('../game/js/' + p, import.meta.url), 'utf8');
const clutter = lees('streetclutter.js');
ok(!/'FCG'/.test(clutter), 'sticker FCG (echte clubnaam) staat nog in streetclutter.js');
ok(!/b: 'Vera'/.test(clutter), 'flyer Vera staat nog in streetclutter.js');
ok(/t: 'DNL'/.test(clutter) && /b: 'Marit'/.test(clutter), 'verzonnen sticker en flyernaam ontbreken');
for (const [naam, tekst] of Object.entries(MELD_TEKST)) ok(!/GitHub/i.test(tekst), `MELD_TEKST.${naam} noemt GitHub: ${tekst}`);
ok(MELD_TEKST.regel === 'Fout of idee? Meld het ons', 'de meldregel is "Fout of idee? Meld het ons"');
for (const f of ['hoofdmenu.js', 'pausemenu.js', 'gpudiag.js', 'reportlink.js']) {
  ok(!/Meld(en)? (het )?op GitHub/.test(lees(f)), `${f} bevat nog "Meld(en) op GitHub"`);
}
ok(keyName('enter') === 'Enter', `keyName(enter) is ${keyName('enter')}`);
ok(keyName(' ') === 'SPATIE', 'spatie blijft Nederlands');
// besluit 16: AGENTS.md volgt de huidige situatie (repo publiek, Pages aan), nergens meer "privé"
const agents = fs.readFileSync(new URL('../AGENTS.md', import.meta.url), 'utf8');
ok(/De repo is publiek en GitHub Pages staat aan/.test(agents), 'constitution 8 noemt niet dat de repo publiek is en Pages aan staat');
ok(!/repo is privé/i.test(agents), 'AGENTS.md zegt nog dat de repo privé is');
if (fail) process.exit(1);
console.log('besluiten_tekst_13_12_test OK');
