// Wadplaten (#1460): deterministisch, binnen het vlak, niet bij een vaargeul, hoogtes en grondvast. Gewone node.
import { wadplatenVoor, platenGrond, plaatHoogteNap, plaatKans, PLAAT_MAX_PER_VLAK, PLAAT_MAX_AFSTAND } from '../game/js/wadplaten.js';
import { pointInPolygon } from '../game/js/polygon.js';
import { zeeOpstuwing } from '../game/js/getij.js';
let fails = 0;
const ok = (c, m) => { if (!c) { fails++; console.error('MIS: ' + m); } };

// een vierkant zeevlak van 1 km; de kust ligt op x = 0 (afstand = x), zee voor x > 0
const poly = { pts: [[0, 0], [1000, 0], [1000, 1000], [0, 1000]] };
const kust = (x) => (x > 0 ? x : null);
const a = wadplatenVoor(poly, kust);
const b = wadplatenVoor(poly, kust);
ok(JSON.stringify(a) === JSON.stringify(b), 'deterministisch');
ok(a.length > 0 && a.length <= PLAAT_MAX_PER_VLAK, 'aantal binnen het budget: ' + a.length);
ok(a.every((p) => pointInPolygon(p.x, p.y, poly.pts)), 'alle platen liggen in het zeevlak');
ok(a.every((p) => p.r >= 30 && p.r <= 85), 'straal 30 tot 85 m');
const verderaf = wadplatenVoor({ pts: poly.pts.map(([x, y]) => [x + 4000, y]) }, kust);
ok(verderaf.length === 0, 'geen platen verder dan ' + PLAAT_MAX_AFSTAND + ' m van de kust');
const geul = wadplatenVoor(poly, kust, (x) => x < 500);
ok(geul.every((p) => p.x >= 500), 'geen platen bij een vaargeul');
ok(wadplatenVoor(poly, () => null).length === 0, 'geen platen op land');

// hoogte: hoger bij de kust dan ver weg; kans neemt af met de afstand
ok(plaatHoogteNap(100, 0.5) > plaatHoogteNap(2000, 0.5), 'de plaat ligt hoger bij de kust');
ok(plaatKans(500) > plaatKans(2400) && plaatKans(0) === 0 && plaatKans(3000) === 0, 'kans neemt af met de afstand');

// laag water legt platen droog, hoog water zet ze onder: zeeOpstuwing is de maat
const hoog = a.filter((p) => zeeOpstuwing(p.h) > zeeOpstuwing(-1.5)); // droog bij het laagste laagwater (-1,5 NAP)
ok(hoog.length > 0, 'bij laag water steekt minstens een plaat boven de zee uit');
ok(a.some((p) => zeeOpstuwing(p.h) < zeeOpstuwing(1.2)), 'bij hoog water liggen platen onder water');

// grondvast: alleen op een plaat, en alleen als er te weinig water boven staat
const p0 = a[0];
ok(platenGrond(a, p0.x, p0.y, p0.h - 0.5, 0.6) === p0, 'zit vast bij water onder de plaat');
ok(platenGrond(a, p0.x, p0.y, p0.h + 2, 0.6) === null, 'vaart over de plaat bij diep water');
ok(platenGrond(a, -500, -500, -1.5, 0.6) === null, 'op open water nooit vast');
if (fails) { console.error(fails + ' fouten'); process.exit(1); }
console.log('wadplaten_test: ok (' + a.length + ' platen)');
