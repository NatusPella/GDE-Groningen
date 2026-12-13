// #1388: de rondeverdeling van de TTS-opdrachten (scripts/tts_rondes.mjs).
//   node scripts/tts_rondes_test.mjs
import { maakRondes, faseVan, dialectVan, MAX_RONDE } from './tts_rondes.mjs';

let bad = 0;
const check = (n, ok, info = '') => { if (!ok) { bad++; console.log('FAIL', n, info); } };
const job = (area, out = 'lines', style = '', i = 0) => ({ key: `${area}|${i}`, area, out, style, text: 'Een regel van tien tekens.' });

const jobs = [];
for (let i = 0; i < 900; i++) jobs.push(job('M' + (i % 30), 'lines', i % 7 ? 'spoken in standard Dutch' : 'spoken in Gronings dialect (Grunnegs)', i));
for (let i = 0; i < 40; i++) jobs.push(job('Hints (Tammo/Tessa)', 'hints', 'Frisian', 1000 + i));
for (let i = 0; i < 20; i++) jobs.push(job('F3', 'lines', '', 2000 + i));
const rondes = maakRondes(jobs);
check('geen ronde boven het maximum', rondes.every((r) => r.regels <= MAX_RONDE), rondes.map((r) => r.regels).join());
check('elke opdracht zit in precies een ronde', rondes.reduce((a, r) => a + r.jobs.length, 0) === jobs.length && new Set(rondes.flatMap((r) => r.jobs.map((j) => j.key))).size === jobs.length);
check('een kleine fase schuift bij een ronde met ruimte (geen ronde onder 300 behalve de laatste)', rondes.slice(0, -1).every((r) => r.regels >= 300), rondes.map((r) => r.regels).join());
check('kosten en spraak zijn berekend', rondes.every((r) => r.kosten > 0 && r.spraakSeconden > 0));
check('fasen', faseVan(job('F3')) === '5 Het slot' && faseVan(job('M12')) === '4 Hoofdverhaal en missies' && faseVan(job('x', 'hints')) === '7 Hints en HUD');
check('dialect', dialectVan(job('M1', 'lines', 'spoken in Gronings dialect (Grunnegs)')) === 'Gronings' && dialectVan(job('M1', 'lines', 'Dutch, Frysk')) === 'Fries' && dialectVan(job('M1')) === null);
check('dialecttelling per ronde', rondes.some((r) => r.dialect.Gronings > 0) && rondes.some((r) => r.dialect.Fries > 0));

console.log(bad ? `${bad} mislukt` : 'tts_rondes_test: alles goed');
process.exit(bad ? 1 : 0);
