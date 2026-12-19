// Openingstijden van de interieurs (opdracht eigenaar 19-12): elke soort en variant heeft tijden, nachtzaken lopen over middernacht,
// politie, ziekenhuis, hotel en de bijgebouwen zijn altijd open, een eigen pand ook, de deur-cue zegt GESLOTEN en de tekst is Nederlands.
// Draai: node scripts/interioropening_test.mjs
import { OPENING, openingOf, isOpenAt, closedLine } from '../game/js/interioropening.js';
import { KIND_IDS } from '../game/js/interiorkinds.js';
import { subsFor } from './interior_fixtures.mjs';
import { doorState } from '../game/js/interiorrules.js';
import { doorCue } from '../game/js/interior_door_cue.js';

let n = 0, bad = 0;
const ok = (c, m, info = '') => { n++; if (!c) { bad++; console.error('FAIL', m + (info ? ` (${info})` : '')); } };

for (const kind of KIND_IDS) {
  if (kind === 'woning') continue;
  ok(!!OPENING[kind], `${kind}: heeft openingstijden`);
  for (const sub of subsFor(kind)) {
    const [a, b] = openingOf(kind, sub);
    ok(a >= 0 && a < 24 && b > a && b <= 48, `${kind}/${sub}: geldige tijden`, `${a}-${b}`);
    ok(isOpenAt(kind, sub, 12) || kind === 'horeca', `${kind}/${sub}: open om 12 uur (behalve een kroeg)`);
  }
}
ok(isOpenAt('horeca', 'kroeg', 1) && !isOpenAt('horeca', 'kroeg', 4) && !isOpenAt('horeca', 'kroeg', 12), 'een kroeg is na middernacht open tot 3 uur, overdag dicht');
ok(isOpenAt('winkel', 'snackbar', 0.5) && !isOpenAt('winkel', 'snackbar', 2), 'de snackbar sluit om 1 uur');
for (const sub of ['politie', 'ziekenhuis', 'hotel', 'brandweer']) ok(isOpenAt('publiek', sub, 3.5), `${sub} is altijd open`);
for (const sub of ['schuur', 'box', 'stal', 'kas']) ok(isOpenAt('garage', sub, 3.5), `een ${sub} gaat altijd open`);
ok(!isOpenAt('winkel', 'bakker', 3) && isOpenAt('winkel', 'bakker', 7), 'de bakker begint om 7 uur');
ok(isOpenAt('winkel', 'onbekend', 10) && isOpenAt('onbekend', null, 3), 'een onbekende variant volgt de soort, een onbekende soort is open');
ok(isOpenAt('winkel', null, 33) === isOpenAt('winkel', null, 9) && isOpenAt('winkel', null, NaN), 'het uur wordt rondgerekend, een ongeldig uur is middag');
ok(closedLine('winkel', 'bakker') === 'Gesloten. Open van 07:00 tot 18:00.', 'de tekst op een dichte deur', closedLine('winkel', 'bakker'));
ok(closedLine('horeca', 'kroeg') === 'Gesloten. Open van 14:00 tot 03:00.', 'een nachtzaak: de sluittijd na middernacht', closedLine('horeca', 'kroeg'));

const plan = { ok: true, kind: 'winkel', sub: 'bakker', seed: 7, door: { w: 1.2, h: 2.2 }, frame: { ox: 0, oy: 0 }, shop: true, label: 'Bakker' };
ok(doorState(plan, 3).open === false && doorState(plan, 3, true).open === true, 'doorState: dicht na sluitingstijd, een eigen pand altijd open');
const dicht = doorCue(plan, { hour: 3 }), open = doorCue(plan, { hour: 10 });
ok(dicht && dicht.sign === 'GESLOTEN' && !dicht.prompt && !dicht.glow, 'de deur-cue zegt GESLOTEN, zonder prompt of gloed');
ok(open && open.sign === 'OPEN' && open.prompt && open.prompt.label === 'Naar binnen', 'open: het bordje OPEN en de prompt Naar binnen');
const home = { ...plan, kind: 'woning', sub: null, seed: 3 };
ok(doorState(home, 3).why !== 'gesloten', 'een woning heeft geen openingstijden (slot of open huis, zoals voorheen)');

if (bad) { console.error(`interioropening_test: ${bad} van ${n} controles faalden`); process.exit(1); }
console.log(`interioropening_test: ${n} controles ok`);
