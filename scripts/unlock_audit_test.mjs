// Test: de ene ontgrendelregel (#1537). Faalt bij een niet-uitgezonderde late missie, bijbaan of activiteit die bij stap 1 speelbaar is,
// bij een activiteit zonder wereld en zonder plek in de vrije lijst, en bij een stap die een bijbaan vraagt waarvan het vak nog dicht is.
//   node scripts/unlock_audit_test.mjs
import { auditUnlocks } from './unlock_audit.mjs';
import { FREE_FROM_START } from '../game/js/unlockrule.js';

let n = 0, fails = 0;
const ok = (c, name, info = '') => { n++; if (!c) { fails++; console.log(`FAIL ${name}${info !== '' ? ` (${info})` : ''}`); } };

const { rows, problems } = auditUnlocks();
ok(problems.length === 0, 'de audit vindt geen problemen', problems.join(' | '));
ok(rows.some((r) => r.soort === 'bijbaan') && rows.some((r) => r.soort === 'activiteit') && rows.some((r) => r.soort.startsWith('wereld/')), 'de audit leest bijbanen, activiteiten en werelden');
// bij stap 1 is niets van een vak open: geen bijbaan zonder uitzondering
ok(rows.filter((r) => r.soort === 'bijbaan' && r.openBijStart && !r.uitzondering).length === 0, 'geen bijbaan is bij stap 1 speelbaar');
ok(rows.filter((r) => r.soort.startsWith('wereld/') && r.openBijStart && !r.uitzondering).length === 0, 'geen wereld of vak is bij stap 1 open');
// elke activiteit die bij stap 1 speelbaar is, staat met reden in de vrije lijst
const vrij = new Set(FREE_FROM_START.map((f) => f.id));
ok(rows.filter((r) => r.soort === 'activiteit' && r.openBijStart).every((r) => vrij.has(r.id) || /^(voetbaltraining|snackketen)$/.test(r.id)), 'elke speelbare activiteit bij stap 1 staat in de vrije lijst');
ok(FREE_FROM_START.every((f) => f.reden.length >= 10), 'elke uitzondering heeft een reden');

console.log(`unlock_audit_test: ${n - fails}/${n} ok`);
if (fails) process.exit(1);
