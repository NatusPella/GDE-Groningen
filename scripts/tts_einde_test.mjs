// #1508: de lijst voor de TTS-ronde van het slot (scripts/tts_einde_1508.json) klopt met het document.
//   node scripts/tts_einde_test.mjs
import fs from 'node:fs';
import { parseDoc } from './tts_einde_lijst.mjs';

let bad = 0;
const check = (n, ok, info = '') => { if (!ok) { bad++; console.log('FAIL', n, info); } };
const md = fs.readFileSync(new URL('../docs/verhaal/TTS-NIEUW-11-12-einde.md', import.meta.url), 'utf8');
const rows = parseDoc(md);
check('56 regels in het document', rows.length === 56, String(rows.length));
for (const m of md.matchAll(/^## (.+?) \((\d+)\)\s*$/gm)) check(`aantal bij ${m[1]}`, rows.filter((r) => r.speaker === m[1]).length === +m[2]);
const jobs = JSON.parse(fs.readFileSync(new URL('./tts_einde_1508.json', import.meta.url), 'utf8'));
check('56 opdrachten', jobs.length === 56, String(jobs.length));
check('elke opdracht heeft stem, stijl en bestand', jobs.every((j) => j.voice && j.style && j.file && j.out === 'lines'));
check('elke documentregel heeft een opdracht', rows.every((r) => jobs.some((j) => j.text === r.text)));
check('unieke bestandsnamen', new Set(jobs.map((j) => j.file)).size === jobs.length);
const tammo = jobs.filter((j) => j.speaker === 'Tammo');
check('Tammo spreekt Nederlands (geen Gronings)', tammo.length === 18 && tammo.every((j) => j.lang === 'own' && !/Gronings|Grunnegs/.test(j.style)));
check('Tessa (stem Anita) spreekt standaard Nederlands', jobs.filter((j) => j.speaker === 'Anita').every((j) => /standard Dutch/.test(j.style)));
console.log(bad ? `${bad} mislukt` : 'tts_einde_test: alles goed');
process.exit(bad ? 1 : 0);
