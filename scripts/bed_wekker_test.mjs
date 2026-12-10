// Slapen in het eigen bed (#1460): om 14:00 naar bed gaan gaf "Middagdutje tot de volgende ochtend" en kostte de rest van
// de dag. Overdag opent het bed nu de keuze van de Sloapstee (ochtend, middag, avond, nacht); 's avonds en 's nachts slaap
// je meteen door tot de ochtend.
//   node scripts/bed_wekker_test.mjs
import './node3d.mjs';
import fs from 'node:fs';
const { bedVraagtWekker } = await import('../game/js/furniture.js');

let bad = 0, n = 0;
const check = (naam, ok, info = '') => { n++; if (!ok) { bad++; console.log('FAIL', naam, info); } };

check('om 14:00 vraagt het bed hoe laat je wakker wilt worden', bedVraagtWekker(14));
check('ook om 9:00 en 18:59', bedVraagtWekker(9) && bedVraagtWekker(18.99));
check('om 22:00, 2:00 en 7:30 slaap je meteen door', !bedVraagtWekker(22) && !bedVraagtWekker(2) && !bedVraagtWekker(7.5));
check('een kapotte klok vraagt niets', !bedVraagtWekker(NaN) && !bedVraagtWekker(undefined));

const home = fs.readFileSync(new URL('../game/js/home.js', import.meta.url), 'utf8');
check('het bed thuis opent overdag de wekkerkeuze', /if \(bedVraagtWekker\(.*\)\) openSleepMenu\(w, api\); else sleep\(w\);/.test(home));
const meubel = fs.readFileSync(new URL('../game/js/furniture.js', import.meta.url), 'utf8');
check('de keuze heeft tot de avond', /\['avond', 'Tot de avond'/.test(meubel));

if (bad) { console.log(`bed_wekker_test: ${bad} van ${n} FOUT`); process.exit(1); }
console.log(`bed_wekker_test: ${n} controles ok`);
