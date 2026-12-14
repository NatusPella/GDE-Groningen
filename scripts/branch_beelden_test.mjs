// Test van scripts/ci/branch_beelden_check.mjs (#1304): de beeldregel bij de merge van een branch (zonder pull request).
import { checkBranch } from './ci/branch_beelden_check.mjs';
let fails = 0;
const ok = (c, m, e) => { if (!c) { fails++; console.error('FAIL', m, e === undefined ? '' : JSON.stringify(e)); } };
const vis = ['game/js/hud.js', 'scripts/x_test.mjs'], tekst = ['docs/X.md', 'scripts/foo_test.mjs'];
ok(checkBranch(tekst, []).ok, 'docs en tests: niets nodig');
ok(!checkBranch(vis, ['Hud: knop verplaatst']).ok, 'zichtbaar zonder bewijs wordt afgekeurd');
ok(!checkBranch(vis, null).ok, 'zonder berichten ook afgekeurd');
ok(checkBranch(vis, ['Hud: knop\n\nBeelden: docs/beeld-14-12/hud.png']).ok, 'commitregel Beelden:');
ok(checkBranch(vis, ['Hud: knop\n\nGeen visuele wijzigingen: alleen een test']).ok, 'commitregel Geen visuele wijzigingen met reden');
ok(!checkBranch(vis, ['Beelden:']).ok, 'lege Beelden:-regel telt niet');
ok(!checkBranch(vis, ['Geen visuele wijzigingen:   ']).ok, 'Geen visuele wijzigingen zonder reden telt niet');
ok(checkBranch([...vis, 'docs/beeld-14-12/hud.png'], ['x']).ok, 'een beeld in de diff is bewijs');
ok(checkBranch([...vis, 'docs/beeld/overzicht.html'], ['x']).ok, 'een beeldoverzicht in de diff is bewijs');
ok(!checkBranch([...vis, 'game/img/logo.png'], ['x']).ok, 'een plaatje buiten docs/ is geen bewijs');
ok(checkBranch(['game/audio/sfx/a.mp3'], []).ok, 'geluid is geen beeld');
console.log(fails ? `branch_beelden_test: ${fails} FOUT` : 'branch_beelden_test: ok');
process.exit(fails ? 1 : 0);
