// #1615: kleine onboardingpunten. De uitleg noemt de juiste toets voor de telefoon (Esc, niet T: T is het Samen-spelen-wiel)
// en belooft Shift+klik op de kaart alleen als iets dat je zelf aanzet (mapShiftTeleport staat standaard uit).
import { readFileSync } from 'node:fs';
import { HELP_TOPICS } from '../game/js/helpoverview.js';

let fails = 0;
const ok = (c, m) => { if (!c) { fails++; console.error('FAIL', m); } };

const uitleg = readFileSync(new URL('../game/js/uitlegdata.js', import.meta.url), 'utf8');
const blok = uitleg.slice(uitleg.indexOf("'basis-telefoon'"), uitleg.indexOf('// ---- boerderij'));
ok(blok.includes("toets: 'ESC'") && !blok.includes("toets: 'T'"), 'telefoonkaart noemt Esc, niet T');

const doel = HELP_TOPICS.find((t) => t.id === 'doel');
const regel = doel.lines.find((l) => l.includes('{SHIFT}'));
ok(regel && /Verplaatsen met de kaart/.test(regel) && /aan/.test(regel), 'Shift+klik staat als iets dat je aanzet');
ok(/^\s*mapShiftTeleport: false,/m.test(readFileSync(new URL('../game/js/settings.js', import.meta.url), 'utf8')), 'mapShiftTeleport staat standaard uit');

const html = readFileSync(new URL('../game/index.html', import.meta.url), 'utf8');
const laad = html.slice(html.indexOf('id="loading"'), html.indexOf('id="start-screen"'));
ok(/flitsende lichteffecten/.test(laad) && /Flitsen beperken/.test(laad), 'het laadscherm waarschuwt voor flitsen en noemt de instelling');

console.log(fails ? `${fails} mislukt` : 'onboarding_klein_test: alles ok');
process.exit(fails ? 1 : 0);
