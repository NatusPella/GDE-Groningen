// Pas het framebudget per systeem toe op een bewaarde perf-run (met --hitch gemaakt):
//   node scripts/perf/frame_budget.mjs <perf-json...> [--table]
// Exit 1 bij een overschrijding; een belaste machine geeft LET OP (de cijfers zijn dan niet vergelijkbaar), net als norm_check.mjs.
import fs from 'node:fs';
import path from 'node:path';
import { loadBudget, systemCosts, budgetViolations, routeHasBudgetData, unclaimed } from './frame_budget_rules.mjs';
import { routeMap, machineBusy, MACHINE_BUSY_PCT } from './normrules.mjs';

const files = process.argv.slice(2).filter((a) => !a.startsWith('--'));
const table = process.argv.includes('--table');
if (!files.length) { console.log('gebruik: node scripts/perf/frame_budget.mjs <perf-json...> [--table]'); process.exit(2); }
const budget = loadBudget();
let fails = 0, checked = 0;
for (const file of files) {
  let json;
  try { json = JSON.parse(fs.readFileSync(file, 'utf8')); } catch { console.log(`FAIL ${file}: geen geldige json`); fails++; continue; }
  const busy = machineBusy(json.machine) || json.partial;
  if (busy) console.log(`LET OP ${path.basename(file)}: machine belast of run onvolledig (CPU > ${MACHINE_BUSY_PCT}%); overschrijdingen zijn dan geen bewijs.`);
  for (const [name, route] of Object.entries(routeMap(json))) {
    if (!route) continue;
    if (!routeHasBudgetData(route)) { console.log(`skip ${path.basename(file)}:${name} - geen hitch-secties (draai met --hitch)`); continue; }
    checked++;
    if (table) {
      const c = systemCosts(budget, route);
      console.log(`== ${name}`);
      for (const [s, v] of Object.entries(c).sort((a, b) => b[1].avg - a[1].avg)) console.log(`  ${s.padEnd(14)} gem ${v.avg.toFixed(2).padStart(6)} ms (budget ${budget.systems[s].avgMs})  langste ${v.max.toFixed(1).padStart(7)} ms (budget ${budget.systems[s].maxMs}) ${v.top || ''}`);
    }
    const holes = unclaimed(budget, route);
    if (holes.length) console.log(`LET OP ${name}: secties zonder systeem in frame_budget.json: ${holes.join(', ')}`);
    const bad = budgetViolations(budget, route, name);
    if (bad.length) { if (!busy) fails++; console.log(`${busy ? 'LET OP' : 'FAIL'} ${path.basename(file)}:${name} - ${bad.map((b) => `${b.system}: ${b.rule}`).join('; ')}`); }
    else console.log(`ok   ${path.basename(file)}:${name}`);
  }
}
console.log(`${checked} routes gecontroleerd, ${fails} overschrijdingen`);
process.exit(fails ? 1 : 0);
