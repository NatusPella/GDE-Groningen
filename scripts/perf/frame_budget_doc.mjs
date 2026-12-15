// Zet docs/PERF-BUDGETS.md gelijk aan scripts/perf/frame_budget.json (#1321).
//   node scripts/perf/frame_budget_doc.mjs          toont het document
//   node scripts/perf/frame_budget_doc.mjs --write  schrijft docs/PERF-BUDGETS.md
// De tabel komt uit de data; de uitleg eromheen staat hier. Pure functie `renderBudgetDoc`, getest in perf_budgets_doc_test.mjs.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadBudget } from './frame_budget_rules.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
export const DOC_FILE = path.join(ROOT, 'docs', 'PERF-BUDGETS.md');
export const GROEPEN = ['render', 'physics', 'ai', 'audio', 'rest'];
const NAAM = { render: 'Tekenen en streamen', physics: 'Wereld en botsingen', ai: 'Verkeer en voetgangers', audio: 'Geluid', rest: 'Overig' };
const fmt = (n) => String(n).replace('.', ',');

// som van de gemiddelde budgetten per groep
export function groepSom(budget) {
  const som = Object.fromEntries(GROEPEN.map((g) => [g, 0]));
  for (const s of Object.values(budget.systems)) som[s.groep] += s.avgMs;
  return som;
}

export function renderBudgetDoc(budget) {
  const som = groepSom(budget);
  const totaal = GROEPEN.reduce((a, g) => a + som[g], 0);
  const rijen = Object.entries(budget.systems).map(([naam, s]) => `| ${naam} | ${NAAM[s.groep]} | ${fmt(s.avgMs)} | ${fmt(s.maxMs)} | ${s.match.map((m) => `\`${m}\``).join(', ')} |`);
  const groepRijen = GROEPEN.map((g) => `| ${NAAM[g]} | ${fmt(budget.doel[g])} | ${fmt(Math.round(som[g] * 10) / 10)} | ${fmt(Math.round((som[g] - budget.doel[g]) * 10) / 10)} |`);
  return `# Framebudgetten per systeem (#1321)

Dit bestand wordt gemaakt uit \`scripts/perf/frame_budget.json\` met \`node scripts/perf/frame_budget_doc.mjs --write\`; \`node scripts/perf_budgets_doc_test.mjs\` faalt als de twee uit elkaar lopen. Pas de getallen dus in de data aan, niet hier.

## Doel en stand

Het doel is 60 beelden per seconde: ${fmt(budget.doel.totaalMs)} ms per frame. Het budget in de data is wat een route nu mag kosten voordat de waakhond (\`scripts/perf/frame_budget.mjs\`, ook in \`norm_check\`) faalt. Dat is nog **niet** het doel: de getallen zijn gemeten op een belaste machine en naar boven afgerond (zie [PERF-BUDGET-29-11.md](<PERF-BUDGET-29-11.md>)). Op een stille machine moeten ze omlaag.

| Groep | Doel (ms) | Budget nu (ms, som van gemiddelden) | Kloof (ms) |
|---|---:|---:|---:|
${groepRijen.join('\n')}
| **Totaal** | **${fmt(budget.doel.totaalMs)}** | **${fmt(Math.round(totaal * 10) / 10)}** | **${fmt(Math.round((totaal - budget.doel.totaalMs) * 10) / 10)}** |

De groepen zijn grof: een systeem hoort bij de groep waar het grootste deel van zijn kosten naartoe gaat. De som van de gemiddelden is een bovengrens (de systemen zijn niet allemaal tegelijk op hun duurst).

## Budget per systeem

De tolerantie is ${fmt(budget.tolerance)}: de waakhond faalt bij een gemiddelde boven \`avgMs\` maal de tolerantie of een enkel frame boven \`maxMs\`. Een sectie die in geen systeem past wordt gemeld.

| Systeem | Groep | Gemiddeld (ms) | Langste frame (ms) | Secties (probe.mark) |
|---|---|---:|---:|---|
${rijen.join('\n')}

## Hoe je het meet

- \`node scripts/perf/frame_budget.mjs <run.json> --table\` op een run met \`--hitch\` op een stille machine (geen andere agents, geen release-build).
- Een run op een belaste machine of een deelrun geeft alleen LET OP; overschrijdingen zijn dan geen bewijs.
- Meten in de releasegate (CI): de workflow \`perf-metingen.yml\` (onderdeel haperen) kalibreert de getallen op de runner. Software-GL op een runner geeft bruikbare verlopen en A/B, geen absolute fps.

## Samen spelen

Dezelfde budgetten gelden voor een gast. Elke speler draait zijn eigen frame lokaal; het budget is per speler en niet iets van wie het spel opende.

## Wat er nog niet is

Gegarandeerde 60 fps is niet aangetoond. Zolang de kloof hierboven positief is, is dit document de afspraak en de data de maat; de kloof dichten vraagt een stille meetmachine.
`;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const text = renderBudgetDoc(loadBudget());
  if (process.argv.includes('--write')) { fs.writeFileSync(DOC_FILE, text); console.log('geschreven:', DOC_FILE); }
  else process.stdout.write(text);
}
