// De pure regels van het carbidschieten (#1460): het gas per scheut water, het verloop van het gas en de medailles
// per stand (game/js/carbidrules.js, gebruikt door carbid.js).
//   node scripts/carbid_test.mjs
import { MEDAL_AT, peakFor, gasAt, medalOf } from '../game/js/carbidrules.js';

let bad = 0, n = 0;
const check = (naam, ok, info = '') => { n++; if (!ok) { bad++; console.log('FAIL', naam, info); } };
const near = (a, b, eps = 1e-9) => Math.abs(a - b) <= eps;

// --- water en gas: het beste rond 0,65, te veel water verdrinkt het carbid ---
check('zonder water nog een beetje gas', near(peakFor(0), 0.2));
check('op 0,65 water de volle top', near(peakFor(0.65), 1));
check('tot 0,65 loopt het gas op', peakFor(0.3) < peakFor(0.5) && peakFor(0.5) < peakFor(0.65));
check('te veel water geeft minder gas', peakFor(0.8) < peakFor(0.65) && peakFor(1) < peakFor(0.8));
check('een verzopen bus geeft nooit minder dan 0,3', near(peakFor(1), 0.335) && peakFor(5) === 0.3, String(peakFor(1)));

// --- het verloop van het gas na het deksel ---
const g = { peak: 0.9, rise: 2 };
check('op t = 0 nog geen gas', near(gasAt(g, 0), 0));
check('halverwege de stijging de helft (smoothstep)', near(gasAt(g, 1), 0.45));
let stijgt = true;
for (let t = 0.1; t < 2; t += 0.1) if (gasAt(g, t) < gasAt(g, t - 0.1)) stijgt = false;
check('het gas stijgt tot de top', stijgt);
check('op de top blijft het even vast', near(gasAt(g, 2), 0.9) && near(gasAt(g, 3), 0.9));
check('daarna zakt het langzaam weg', gasAt(g, 4) < 0.9 && near(gasAt(g, 4), 0.9 - 0.28 * 0.9));
check('en nooit onder nul', gasAt(g, 100) === 0);

// --- medailles: 45, 80, 120 punten op Standaard ---
check('de drempels', MEDAL_AT.join() === '0,45,80,120');
check('onder brons niets', medalOf(44) === 0 && medalOf(0) === 0);
check('brons, zilver en goud op de drempel', medalOf(45) === 1 && medalOf(80) === 2 && medalOf(120) === 3 && medalOf(500) === 3);
check('Ontspannen is niet strenger dan Standaard', [45, 80, 120].every((v) => medalOf(v, 'ontspannen') >= medalOf(v)));
check('Uitdagend is niet milder dan Standaard', [45, 80, 120].every((v) => medalOf(v, 'uitdagend') <= medalOf(v)));
check('een onbekende stand rekent als Standaard', [44, 45, 80, 120].every((v) => medalOf(v, 'xyz') === medalOf(v)));

if (bad) { console.log(`carbid_test: ${bad} van ${n} controles FOUT`); process.exit(1); }
console.log(`carbid_test: ${n} controles ok`);
