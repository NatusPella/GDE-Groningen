// golf4-g1 (audit bus G3): the front door at the pole: "Mooi voor de deur" with a small bonus.
//   node scripts/bus_voordeur_test.mjs
import { voordeurFout, VOORDEUR_MARGE_M, VOORDEUR_BONUS } from '../game/js/busride.js';
import { HALTE } from '../game/js/busstop.js';
import { readFileSync } from 'node:fs';
let n = 0, fails = 0;
const ok = (c, name) => { n++; if (!c) { fails++; console.log('FAIL', name); } };
const paal = { x: 100, y: 50 };
// a bus heading east (angle 0) whose middle stops HALTE.VOORUIT past the pole: the pole is that far behind the middle
const goed = { x: 100 + HALTE.VOORUIT, y: 53, angle: 0 };
ok(voordeurFout(goed, paal) < 0.01, 'the middle exactly VOORUIT past the pole: no error');
ok(voordeurFout({ ...goed, x: goed.x + 1.5 }, paal) <= VOORDEUR_MARGE_M, 'a metre and a half too far: still fine');
ok(voordeurFout({ ...goed, x: goed.x + 6 }, paal) > VOORDEUR_MARGE_M, 'six metres too far: not at the door');
ok(voordeurFout({ ...goed, x: goed.x - 6 }, paal) > VOORDEUR_MARGE_M, 'six metres short: not at the door');
const noord = { x: 100, y: 50 + HALTE.VOORUIT, angle: Math.PI / 2 };
ok(voordeurFout(noord, paal) < 0.01, 'also when the bus heads north');
ok(voordeurFout({ x: 0, y: 0 }, paal) === null && voordeurFout(null, paal) === null, 'without a heading: no verdict (the old way)');
ok(VOORDEUR_BONUS > 0, 'a bonus');
const r = readFileSync(new URL('../game/js/busride.js', import.meta.url), 'utf8'), l = readFileSync(new URL('../game/js/sidejob_lijn.js', import.meta.url), 'utf8');
ok(r.includes('voordeurFout(bus, stopPos(ride, row))') && l.includes('Mooi voor de deur') && l.includes('bus.angle = v.angle'), 'the ride measures it and the side job says it (source scan)');
console.log(`bus_voordeur_test: ${n - fails}/${n} ok`);
process.exit(fails ? 1 : 0);
