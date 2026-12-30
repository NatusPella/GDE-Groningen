// #735: de definitieve opnamelijst en het runbook. Deze test bewaakt dat het runbook
// bestaat, de opnamecommando's noemt, geen echte sleutel bevat en dat de generator van de
// opnamelijst nog werkt (zonder op te nemen).
//   node scripts/opnameronde_test.mjs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const lees = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8');
let n = 0;
const ok = (c, m, extra = '') => { n++; if (!c) { console.log('FAIL ' + m + (extra ? ' (' + extra + ')' : '')); process.exitCode = 1; } };

const doc = lees('docs/verhaal/OPNAMERONDE-735.md');
ok(/Opnameronde #735/.test(doc), 'docs/verhaal/OPNAMERONDE-735.md bestaat');
ok(/OPENROUTER_API_KEY/.test(doc), 'het runbook noemt de OpenRouter-sleutel (als eigenaarsstap)');
ok(/opgenomen|sleutel/.test(doc), 'het runbook noemt de opname of de sleutelstap');
for (const cmd of ['node scripts/tts_lines_list.mjs', 'python scripts/tts_lines.py --dry-run', 'python scripts/tts_lines.py --budget', 'node scripts/build_story_data.mjs', 'node scripts/voice_coverage.mjs --quiet', 'node scripts/opnamelijst.mjs', 'node scripts/audio_herkomst.mjs']) {
  ok(doc.includes(cmd), `het runbook noemt ${cmd}`);
}
ok(!/sk-[A-Za-z0-9]{20,}/.test(doc), 'er staat geen echte sleutel in het runbook');
ok(/Wat alleen de eigenaar kan/.test(doc), 'de resterende eigenaarsstap staat erin');
// de meting in het runbook moet bij de bron horen, niet bij een oud getal
// #776: tel een lijst én een JSON-object (de bronnen kunnen beide zijn), met een duidelijke
// melding als het type niet klopt in plaats van "undefined jobs".
const tel = (waarde) => {
  if (Array.isArray(waarde)) return waarde.length;
  if (waarde && typeof waarde === 'object') return Object.keys(waarde).length;
  return NaN;
};
const jobs = JSON.parse(lees('scripts/tts_lines.json'));
const wacht = JSON.parse(lees('scripts/tts_waiting.json'));
const nJobs = tel(jobs), nWacht = tel(wacht);
ok(Number.isInteger(nJobs), 'scripts/tts_lines.json is een lijst of object (anders is het aantal jobs niet te tellen)', typeof jobs);
ok(Number.isInteger(nWacht), 'scripts/tts_waiting.json is een lijst of object (anders is het aantal wachtende regels niet te tellen)', typeof wacht);
ok(Number.isInteger(nJobs) && new RegExp(`\\*\\*${nJobs}\\*\\* jobs`).test(doc), `de actuele meting staat erin (${nJobs} jobs)`);
ok(Number.isInteger(nWacht) && new RegExp(`\\*\\*${nWacht}\\*\\* regels`).test(doc), `de actuele meting staat erin (${nWacht} wachtende regels)`);

// de generator werkt; het bestand is lokaal en gitignored
const gen = lees('scripts/opnamelijst.mjs');
ok(/docs', 'verhaal', 'OPNAMELIJST\.md|OPNAMELIJST\.md/.test(gen), 'de generator schrijft de opnamelijst');
const ignore = lees('.gitignore');
ok(/OPNAMELIJST\.md/.test(ignore), 'de opnamelijst staat in .gitignore (lokaal)');
const verhaal = lees('docs/verhaal/README.md');
ok(/OPNAMERONDE-735/.test(verhaal), 'de verhaal-ingang noemt het runbook');

console.log(process.exitCode ? 'opnameronde_test: FAIL' : `opnameronde_test: ${n} controles ok`);
