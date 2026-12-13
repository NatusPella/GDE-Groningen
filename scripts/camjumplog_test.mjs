// #1553: de camera-logger noteert een kijksprong boven 30 graden per beeld, en alleen dan.
import fs from 'node:fs';
import { createCamJumpLog, JUMP_DEG } from '../game/js/camjumplog.js';

let n = 0, fails = 0;
const ok = (c, naam) => { n++; if (!c) { fails++; console.log('FAIL ' + naam); } };
const rad = (d) => d * Math.PI / 180;

const l = createCamJumpLog();
ok(l.track(0) === null, 'het eerste beeld heeft niets om mee te vergelijken');
ok(l.track(rad(10)) === null, 'een gewone draai van 10 graden telt niet');
ok(l.track(rad(10 + JUMP_DEG - 1)) === null, 'net onder de grens telt niet');
const e = l.track(rad(10 + JUMP_DEG - 1 + 90), { mouseDx: 900, locked: true, plek: 'Grote Markt', dt: 0.016 });
ok(e && e.deg === 90 && e.mouseDx === 900 && e.locked, 'een sprong van 90 graden komt met zijn momentopname');
l.reset(); l.track(rad(179));
ok(l.track(rad(-179)) === null, 'over de +-180 heen is 2 graden, geen sprong van 358 (korte kant)');
l.reset(); l.track(0, {}, 'voet');
ok(l.track(rad(170), {}, 'voertuig') === null, 'een andere bron (voertuig) is een nieuwe meting, geen sprong');
ok(l.track(NaN) === null, 'een kapotte waarde breekt niets');
ok(l.entries().length === 1 && /90 graden/.test(l.lines()[0]), 'de regel voor het foutrapport noemt de sprong');
for (let i = 0; i < 40; i++) { l.reset(); l.track(0); l.track(rad(120)); }
ok(l.entries().length <= 20, 'de ringbuffer is begrensd');
const pl = fs.readFileSync(new URL('../game/js/player.js', import.meta.url), 'utf8');
ok(/camJumpLog\.track\(world\.camYaw/.test(pl), 'player.js voedt de logger met de kijkhoek van elk beeld');
const mj = fs.readFileSync(new URL('../game/js/main.js', import.meta.url), 'utf8');
ok(/addReportExtra\(\(\) => camJumpLog\.lines\(\)\)/.test(mj), 'main.js zet de sprongen in het foutrapport');

console.log(`camjumplog_test: ${n} controles, ${fails} mislukt`);
process.exit(fails ? 1 : 0);
