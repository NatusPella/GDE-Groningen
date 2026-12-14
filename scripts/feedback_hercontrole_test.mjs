// Feedback-hercontrole (#1668): kleine bronscans die vastleggen wat bij de hercontrole van de
// gesloten hertest-issues ontbrak. Pure bestandschecks, geen spel, geen Electron.
//   node scripts/feedback_hercontrole_test.mjs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const lees = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8');
let n = 0;
const ok = (c, m, info = '') => { n++; if (!c) { console.log('FAIL ' + m + (info ? ' (' + info + ')' : '')); process.exitCode = 1; } };

// 1. ADR-index compleet (#703): elk ADR-bestand staat in adr/README.md, en elke rij wijst naar een bestaand bestand.
const ADR = '.specs-fire/standards/adr';
const index = lees(ADR + '/README.md');
const adrs = fs.readdirSync(path.join(ROOT, ADR)).filter((f) => /^\d{4}-.*\.md$/.test(f));
const missend = adrs.filter((f) => !index.includes('(' + f + ')'));
ok(missend.length === 0, 'elk ADR staat in de ADR-index', missend.join(', '));
const dood = [...index.matchAll(/\]\((\d{4}-[^)\s]+\.md)\)/g)].map((m) => m[1]).filter((f) => !adrs.includes(f));
ok(dood.length === 0, 'elke ADR-indexrij wijst naar een bestaand bestand', dood.join(', '));

// 2. De solo-sessie-audit is een momentopname van vóór coopsolo.js (#701): gearchiveerd, niet meer als los doc.
ok(!fs.existsSync(path.join(ROOT, 'docs/SOLO-SESSIE-AUDIT.md')), 'SOLO-SESSIE-AUDIT staat niet meer los in docs/');
const arch = 'docs/archief/2026-11/SOLO-SESSIE-AUDIT.md';
ok(fs.existsSync(path.join(ROOT, arch)) && /Gearchiveerd/.test(lees(arch)), 'SOLO-SESSIE-AUDIT staat in het archief met archiefkop');
ok(!lees('docs/README.md').includes('| [SOLO-SESSIE-AUDIT.md]'), 'docs/README.md noemt de gearchiveerde audit niet als los doc');

// 3. COOP-TESTBANK noemt geen testpaden die niet bestaan (#701).
const tb = lees('docs/COOP-TESTBANK.md');
const paden = [...new Set([...tb.matchAll(/`(scripts\/[A-Za-z0-9_./-]+\.mjs)`/g)].map((m) => m[1]))];
const weg = paden.filter((p) => !fs.existsSync(path.join(ROOT, p)));
ok(weg.length === 0, 'COOP-TESTBANK noemt alleen bestaande testbestanden', weg.join(', '));

console.log(`feedback_hercontrole_test: ${n} controles${process.exitCode ? ' (FAIL)' : ' ok'}`);
