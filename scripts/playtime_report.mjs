// Speelduurrapport (#1392, 40-uurbrief 29-11): telt de hoofdlijn plus ALLE nieuwe stappen van alle agents (voorvoegsels h6x, h7x, h13y, ...) automatisch bij elkaar
// uit het stappenmodel en toont het totaal (min / typisch / max), de afwijking van het 40-uurdoel en de mijlpalen. Rood (exitcode 1) onder 40 uur typisch voor het
// verhaal uitspelen (de hoofdlijn H1 tot en met H16, zonder nazomer). Model, geen speelmeting: zie docs/SPEELDUUR-29-11.md.
//   node scripts/playtime_report.mjs            rapport
//   node scripts/playtime_report.mjs --json     ruwe cijfers
//   node scripts/playtime_report.mjs --no-fail  altijd exitcode 0 (voor een tussenstand)
import { loadLive } from './lib/playtime_live.mjs';
import { summarizeStory, chapterTotals, CHAPTER_ORDER, prefixOf, milestoneGaps } from './lib/playtime_model.mjs';

const { table } = loadLive();
const sum = summarizeStory(table);
const totals = chapterTotals(table);
const { PACE_MILESTONES: paceMilestones } = await import('../game/js/story_pace.js');
const gaps = milestoneGaps(table, paceMilestones);

if (process.argv.includes('--json')) { console.log(JSON.stringify({ ...sum, chapters: totals, gaps: gaps && { max: gaps.maxGap, list: gaps.gaps } }, null, 1)); process.exit(0); }

const RED = process.stdout.isTTY ? '\x1b[31m' : '', GREEN = process.stdout.isTTY ? '\x1b[32m' : '', OFF = process.stdout.isTTY ? '\x1b[0m' : '';
const f = (x) => String(x).replace('.', ',').padStart(5);
const lines = [];
lines.push('Speelduur van het verhaal (model, uren)', '');
lines.push('| Onderdeel | Stappen | Min | Typisch | Max |', '|---|---|---|---|---|');
lines.push(`| Hoofdlijn H1 tot en met H16 | ${sum.main.steps} | ${f(sum.main.min)} | ${f(sum.main.typ)} | ${f(sum.main.max)} |`);
lines.push(`|   waarvan de hoofdlijn zelf (zonder agent-voorvoegsel) | ${sum.base.steps} | ${f(sum.base.min)} | ${f(sum.base.typ)} | ${f(sum.base.max)} |`);
for (const [k, v] of Object.entries(sum.byPrefix)) lines.push(`|   waarvan ${k}- | ${v.steps} | ${f(v.min)} | ${f(v.typ)} | ${f(v.max)} |`);
lines.push(`| Nazomer | ${sum.nazomer.steps} | ${f(sum.nazomer.min)} | ${f(sum.nazomer.typ)} | ${f(sum.nazomer.max)} |`);
lines.push(`| Totaal met nazomer | ${sum.main.steps + sum.nazomer.steps} | ${f(sum.all.min)} | ${f(sum.all.typ)} | ${f(sum.all.max)} |`, '');
lines.push('Per hoofdstuk (typisch, uur): ' + CHAPTER_ORDER.filter((c) => c !== 'nazomer').map((c) => `H${c} ${(totals[c].typ / 60).toFixed(1).replace('.', ',')}`).join(', '));
if (gaps) lines.push(`Mijlpalen: ${paceMilestones.length}; grootste gat ${gaps.maxGap.toString().replace('.', ',')} uur (grens 3,5).`);
const dev = sum.deviation;
const verdict = `Doel ${sum.target} uur typisch; nu ${sum.main.typ} uur: ${dev >= 0 ? '+' : ''}${dev} uur (${sum.ok ? 'GROEN' : 'ROOD'}).`;
console.log(lines.join('\n') + '\n' + (sum.ok ? GREEN : RED) + verdict + OFF);
void prefixOf;
process.exit(sum.ok || process.argv.includes('--no-fail') ? 0 : 1);
