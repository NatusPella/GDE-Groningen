// #1288: de dode zone van de sticks en de stuurcurve zijn instellingen (settings.js, pausemenu.js), met de standaardwaarden van altijd.
import fs from 'node:fs';
import { stickSteerCurve } from '../game/js/pedalfeel.js';
import { radialDeadzone, DEAD } from '../game/js/padlogic.js';

let n = 0, fails = 0;
const ok = (c, m) => { n++; if (!c) { fails++; console.log('FAIL ' + m); } };
const read = (p) => fs.readFileSync(new URL('../' + p, import.meta.url), 'utf8');

ok(Math.abs(stickSteerCurve(0.5, 0)) - 0.5 === 0 || Math.abs(stickSteerCurve(0.5, 0) - 0.5) < 1e-9, 'curve 0 is lineair');
ok(stickSteerCurve(0.5, 1) < stickSteerCurve(0.5, 0.45) && stickSteerCurve(0.5, 0.45) < stickSteerCurve(0.5, 0), 'meer curve stuurt een kleine uitslag fijner');
ok(stickSteerCurve(1, 1) === 1 && stickSteerCurve(-1, 0) === -1, 'volle uitslag blijft volle slag, ook met de sterkste curve');
ok(radialDeadzone(0.1, 0, 0.05)[0] > 0 && radialDeadzone(0.1, 0, 0.35)[0] === 0, 'een grotere dode zone slikt een kleine uitslag');
ok(radialDeadzone(1, 0, 0.35)[0] === 1, 'volle uitslag blijft vol bij elke dode zone');
const st = read('game/js/settings.js');
ok(/padDeadzone: 0\.2,/.test(st) && DEAD === 0.2, 'de standaard dode zone is de oude 0,2');
ok(/padSteerCurve: 0\.45,/.test(st), 'de standaard stuurcurve is de oude 0,45');
const gp = read('game/js/gamepad.js');
ok(/radialDeadzone\(x, y, stickDead\(\)(, OUTER_DEAD)?\)/.test(gp) && /stickSteerCurve\(lx, getSettings\(\)\.padSteerCurve\)/.test(gp), 'gamepad.js leest beide instellingen');
const pm = read('game/js/pausemenu.js');
ok(/slider\('padDeadzone'/.test(pm) && /slider\('padSteerCurve'/.test(pm), 'Instellingen > Besturing heeft beide schuifregelaars');

console.log(`padinstelling_test: ${n} controles, ${fails} mislukt`);
process.exit(fails ? 1 : 0);
