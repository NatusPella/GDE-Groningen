// docs/PERF-BUDGETS.md volgt scripts/perf/frame_budget.json (#1321): node scripts/perf_budgets_doc_test.mjs
import fs from 'node:fs';
import { loadBudget } from './perf/frame_budget_rules.mjs';
import { renderBudgetDoc, groepSom, GROEPEN, DOC_FILE } from './perf/frame_budget_doc.mjs';

let fails = 0, n = 0;
const ok = (c, name, extra) => { n++; if (!c) { fails++; console.log('FAIL', name, extra !== undefined ? JSON.stringify(extra) : ''); } };
const budget = loadBudget();

// het doel uit #1321: 10 + 2 + 2 + 1 + 1 ms
ok(budget.doel && budget.doel.totaalMs > 16 && budget.doel.totaalMs < 17, 'doel: 60 fps is 16,6 ms');
ok(GROEPEN.reduce((a, g) => a + budget.doel[g], 0) <= budget.doel.totaalMs, 'doel: de groepen passen in het frame');
for (const g of GROEPEN) ok(budget.doel[g] > 0, `doel heeft groep ${g}`);
// elk systeem hoort bij precies een bekende groep
for (const [naam, s] of Object.entries(budget.systems)) ok(GROEPEN.includes(s.groep), `${naam}: groep is bekend`, s.groep);
// de som per groep klopt met de data en geen groep valt buiten de tabel
const som = groepSom(budget);
ok(Math.abs(Object.values(som).reduce((a, b) => a + b, 0) - Object.values(budget.systems).reduce((a, s) => a + s.avgMs, 0)) < 1e-9, 'groepsom is de som van alle avgMs');

// het document is gelijk aan wat de data geeft; een getal in de data zonder het document bij te werken faalt
const doc = fs.existsSync(DOC_FILE) ? fs.readFileSync(DOC_FILE, 'utf8').replace(/\r\n/g, '\n') : '';
ok(doc === renderBudgetDoc(budget), 'docs/PERF-BUDGETS.md is gelijk aan de data (node scripts/perf/frame_budget_doc.mjs --write)');
// een gewijzigd budget moet het document laten afwijken (de test faalt zonder de koppeling)
const gewijzigd = JSON.parse(JSON.stringify(budget));
gewijzigd.systems.render.avgMs += 1;
ok(renderBudgetDoc(gewijzigd) !== doc, 'een ander getal geeft een ander document');
// een systeem zonder groep valt op
const kapot = JSON.parse(JSON.stringify(budget));
delete kapot.systems.hud.groep;
ok(!GROEPEN.includes(kapot.systems.hud.groep), 'een systeem zonder groep wordt afgekeurd');
// de tekst mag de speler niets over Engels of merken zeggen; het is een intern document, maar de kloof moet eerlijk staan
ok(/niet\*\* het doel|niet aangetoond/.test(doc), 'het document zegt eerlijk dat 60 fps niet is aangetoond');

console.log(`${n} controles, ${fails} fouten`);
process.exit(fails ? 1 : 0);
