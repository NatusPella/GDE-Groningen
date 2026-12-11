// (29-11, #1393: toont ook hoofdlijn, loopbaanverdieping per loopbaan en bedrijf/bezig, en alles samen; de 40 uur gelden voor alles samen)
// Speelduurrapport (#1392, 40-uurbrief 29-11): telt de hoofdlijn plus ALLE nieuwe stappen van alle agents (voorvoegsels h6x, h7x, h13y, ...) automatisch bij elkaar
// uit het stappenmodel en toont het totaal (min / typisch / max), de afwijking van het 40-uurdoel en de mijlpalen. Rood (exitcode 1) onder 40 uur typisch voor het
// verhaal uitspelen (de hoofdlijn H1 tot en met H16, zonder nazomer). Model, geen speelmeting: zie docs/SPEELDUUR-29-11.md.
//   node scripts/playtime_report.mjs            rapport
//   node scripts/playtime_report.mjs --json     ruwe cijfers
//   node scripts/playtime_report.mjs --no-fail  altijd exitcode 0 (voor een tussenstand)
import { loadLive } from './lib/playtime_live.mjs';
import { summarizeStory, summarizeTracks, rowsWithoutChains, chapterTotals, CHAPTER_ORDER, prefixOf, milestoneGaps } from './lib/playtime_model.mjs';
import { CHAIN_STEPS, CHAIN_LOOPBANEN } from '../game/js/career_chains_data.js';
import { HOOFDLIJN_STREEF_UUR, trafficLight } from './lib/playtime_targets.mjs';

const { table } = loadLive();
const sum = summarizeStory(table);
const totals = chapterTotals(table);
const { PACE_MILESTONES: paceMilestones } = await import('../game/js/story_pace.js');
const gaps = milestoneGaps(table, paceMilestones);
const { ELECTIVE_STEP_IDS } = await import('../game/js/storyarc_nieuw.js');
const tracks = summarizeTracks(table, CHAIN_STEPS, ELECTIVE_STEP_IDS);
const gapsHoofd = milestoneGaps(rowsWithoutChains(table, CHAIN_STEPS, ELECTIVE_STEP_IDS), paceMilestones.filter((m) => !m.keten));

if (process.argv.includes('--json')) { console.log(JSON.stringify({ ...sum, tracks, chapters: totals, gaps: gaps && { max: gaps.maxGap, list: gaps.gaps } }, null, 1)); process.exit(0); }

const RED = process.stdout.isTTY ? '\x1b[31m' : '', GREEN = process.stdout.isTTY ? '\x1b[32m' : '', YELLOW = process.stdout.isTTY ? '\x1b[33m' : '', OFF = process.stdout.isTTY ? '\x1b[0m' : '';
const f = (x) => String(x).replace('.', ',').padStart(5);
const lines = [];
lines.push('Speelduur van het verhaal (model, uren)', '');
lines.push('| Onderdeel | Stappen | Min | Typisch | Max |', '|---|---|---|---|---|');
lines.push(`| Hoofdlijn H1 tot en met H16 | ${sum.main.steps} | ${f(sum.main.min)} | ${f(sum.main.typ)} | ${f(sum.main.max)} |`);
lines.push(`|   waarvan de hoofdlijn zelf (zonder agent-voorvoegsel) | ${sum.base.steps} | ${f(sum.base.min)} | ${f(sum.base.typ)} | ${f(sum.base.max)} |`);
for (const [k, v] of Object.entries(sum.byPrefix)) lines.push(`|   waarvan ${k}- | ${v.steps} | ${f(v.min)} | ${f(v.typ)} | ${f(v.max)} |`);
lines.push(`| Nazomer | ${sum.nazomer.steps} | ${f(sum.nazomer.min)} | ${f(sum.nazomer.typ)} | ${f(sum.nazomer.max)} |`);
lines.push(`| Totaal met nazomer | ${sum.main.steps + sum.nazomer.steps} | ${f(sum.all.min)} | ${f(sum.all.typ)} | ${f(sum.all.max)} |`, '');
lines.push('Hoofdlijn, loopbaanverdieping en totaal (de speler kiest zelf hoe diep hij de loopbanen in gaat; zie docs/LOOPBAAN-KEUZE.md):', '');
lines.push('| Spoor | Stappen | Min | Typisch | Max |', '|---|---|---|---|---|');
lines.push(`| Hoofdlijn (verhaal zonder 'dieper' en zonder kan-stappen, zonder nazomer) | ${tracks.hoofdlijn.steps} | ${f(tracks.hoofdlijn.min)} | ${f(tracks.hoofdlijn.typ)} | ${f(tracks.hoofdlijn.max)} |`);
lines.push(`| Kan-stappen (optioneel, middenstuk M10-M12 en M15-M07) | ${tracks.kan.steps} | ${f(tracks.kan.min)} | ${f(tracks.kan.typ)} | ${f(tracks.kan.max)} |`);
lines.push(`| Loopbaanverdieping (optioneel, alle ketens) | ${tracks.verdieping.steps} | ${f(tracks.verdieping.min)} | ${f(tracks.verdieping.typ)} | ${f(tracks.verdieping.max)} |`);
for (const l of CHAIN_LOOPBANEN) { const v = tracks.perLoopbaan[l.id]; lines.push(`|   waarvan ${l.soort === 'rubriek' ? 'rubriek ' : ''}${l.id} (${l.naam}) | ${v ? v.steps : 0} | ${f(v ? v.min : 0)} | ${f(v ? v.typ : 0)} | ${f(v ? v.max : 0)} |`); }
lines.push(`| Totaal, alles samen | ${tracks.totaal.steps} | ${f(tracks.totaal.min)} | ${f(tracks.totaal.typ)} | ${f(tracks.totaal.max)} |`, '');
lines.push('Per hoofdstuk (typisch, uur): ' + CHAPTER_ORDER.filter((c) => c !== 'nazomer').map((c) => `H${c} ${(totals[c].typ / 60).toFixed(1).replace('.', ',')}`).join(', '));
if (gaps) lines.push(`Mijlpalen: ${paceMilestones.length}; grootste gat ${gaps.maxGap.toString().replace('.', ',')} uur (grens 3,5).`);
if (gapsHoofd) lines.push(`Mijlpalen in de hoofdlijn: grootste gat ${gapsHoofd.maxGap.toString().replace('.', ',')} uur (grens 3,5).`);
const dev = sum.deviation;
const verdict = `Doel ${sum.target} uur typisch voor alles samen; nu ${sum.main.typ} uur: ${dev >= 0 ? '+' : ''}${dev} uur (${sum.ok ? 'GROEN' : 'ROOD'}). Verdieping ${tracks.verdieping.typ} uur.`;
// streefwaarde van de eigenaar (29-11): de hoofdlijn alleen minstens 30 uur typisch; rood/geel/groen, geen exitcode
const hl = trafficLight(tracks.hoofdlijn.typ, HOOFDLIJN_STREEF_UUR);
const hlGap = Math.round((tracks.hoofdlijn.typ - HOOFDLIJN_STREEF_UUR) * 10) / 10;
const verdictHoofd = `Streef hoofdlijn alleen minstens ${HOOFDLIJN_STREEF_UUR} uur typisch; nu ${tracks.hoofdlijn.typ} uur: ${hlGap >= 0 ? '+' : ''}${hlGap} uur (${hl}; geel vanaf 80 procent; alleen een streefwaarde, geen exitcode).`;
const hlColor = hl === 'GROEN' ? GREEN : hl === 'GEEL' ? YELLOW : RED;
console.log(lines.join('\n') + '\n' + (sum.ok ? GREEN : RED) + verdict + OFF + '\n' + hlColor + verdictHoofd + OFF);
void prefixOf;
process.exit(sum.ok || process.argv.includes('--no-fail') ? 0 : 1);
