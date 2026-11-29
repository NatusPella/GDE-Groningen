// Framebudget per systeem (#1321): node scripts/frame_budget_test.mjs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadBudget, systemOf, systemCosts, budgetViolations, unclaimed, routeHasBudgetData } from './perf/frame_budget_rules.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
let fails = 0, n = 0;
const ok = (c, name, extra) => { n++; if (!c) { fails++; console.log('FAIL', name, extra !== undefined ? JSON.stringify(extra) : ''); } };
const budget = loadBudget();

// de data
ok(budget.tolerance >= 1 && budget.tolerance <= 2, 'tolerantie tussen 1 en 2');
for (const [name, s] of Object.entries(budget.systems)) {
  ok(Array.isArray(s.match) && s.match.length > 0, `${name}: match`);
  ok(s.avgMs > 0 && s.maxMs >= s.avgMs, `${name}: avgMs > 0 en maxMs >= avgMs`, s);
}
// elk systeem verwijst naar echte probe.mark-labels in de code (een hernoemde sectie laat anders een gat in het budget)
const src = [];
const walk = (d) => { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, e.name); if (e.isDirectory()) walk(p); else if (p.endsWith('.js')) src.push(fs.readFileSync(p, 'utf8')); } };
walk(path.join(ROOT, 'game', 'js'));
const all = src.join('\n');
for (const [name, s] of Object.entries(budget.systems)) for (const pat of s.match) {
  const lit = pat.endsWith('*') ? pat.slice(0, -1) : pat;
  ok(all.includes(`'${lit}`) || all.includes(`"${lit}`) || all.includes('`' + lit), `${name}: label ${pat} komt in de code voor`);
}
// geen twee systemen op hetzelfde label
const labels = ['3d:render:hoofdpas+post', '3d:render:voorpas', 'traffic', 'pop-traffic', 'peds', 't-voetgangers:sites', 'wildlife', 'hud', 'hud:minimap', '3d:roads:meubilair', '3d:grass', '3d:vehicles', 'cp-gen', 'populate-pre:voor-traffic'];
for (const l of labels) ok(systemOf(budget, l) !== null, `${l} heeft een systeem`);
ok(systemOf(budget, 'frame') === null && systemOf(budget, 'gl:draw') === null, 'frame en gl:* tellen niet mee');
ok(systemOf(budget, '3d:prewarm') === 'streaming' && systemOf(budget, 'pop-bus') === 'traffic', 'indeling');

// de regels
const route = (sections, peaks = {}) => ({ hitch: { sections, peaks } });
const rustig = route({ frame: 40, traffic: 3, 'pop-traffic': 0.1, peds: 1, '3d:render:hoofdpas+post': 10, 'gl:draw': 0.3 }, { traffic: [20, 1] });
ok(routeHasBudgetData(rustig) && !routeHasBudgetData({}) && !routeHasBudgetData({ hitch: {} }), 'zonder secties geen data');
const c = systemCosts(budget, rustig);
ok(Math.abs(c.traffic.avg - 3.1) < 1e-9 && c.traffic.max === 20 && c.traffic.top === 'traffic', 'kosten per systeem tellen de secties bij elkaar', c);
ok(budgetViolations(budget, rustig, 'foot').length === 0, 'een rustige route haalt het budget');
const trager = route({ traffic: budget.systems.traffic.avgMs * budget.tolerance + 1 });
ok(budgetViolations(budget, trager, 'foot').some((v) => v.system === 'traffic' && /gemiddeld/.test(v.rule)), 'gemiddelde boven budget faalt');
const hap = route({ traffic: 1 }, { 'pop-traffic': [budget.systems.traffic.maxMs + 1, 3] });
ok(budgetViolations(budget, hap, 'foot').some((v) => /langste frame/.test(v.rule)), 'een te lang frame faalt');
ok(budgetViolations(budget, route({ traffic: budget.systems.traffic.avgMs * 1.1 }), 'foot').length === 0, 'binnen de tolerantie geen fout');
ok(unclaimed(budget, route({ 'nieuwe-sectie': 2, klein: 0.1, frame: 50 })).join() === 'nieuwe-sectie', 'een nieuwe sectie zonder systeem wordt gemeld');
// een run met secties als lijst (oudere opslag) werkt ook
ok(systemCosts(budget, { hitch: { sections: [['traffic', 2]], peaks: {} } }).traffic.avg === 2, 'secties als lijst');

console.log(`frame_budget_test: ${n - fails}/${n} ok`);
process.exit(fails ? 1 : 0);
