// Ijkingsrapport van het speelduurmodel (29-11): voor en na, per hoofdstuk, waar de uren heen gaan, de vergelijking met de proefspeler en de gaten tot het streven.
// Zie docs/SPEELDUUR-IJKING-29-11.md. Model, geen speelmeting.
//   node scripts/playtime_ijking.mjs          Markdown-tabellen
//   node scripts/playtime_ijking.mjs --json   ruwe cijfers
import './node3d.mjs';
import { loadLive } from './lib/playtime_live.mjs';
import { CAL_OLD, CAL_NEW, CORRECTIES } from './lib/playtime_calibration.mjs';
import { summarizeTracks, rowsWithoutChains, chapterTotals, CHAPTER_ORDER } from './lib/playtime_model.mjs';
import { CHAIN_STEPS } from '../game/js/career_chains_data.js';
import { CHAPTERS } from '../game/js/storysteps.js';
import { HOOFDLIJN_STREEF_UUR, TOTAAL_STREEF_UUR, CHAPTER_STREEF_UUR, trafficLight } from './lib/playtime_targets.mjs';

// de proefspeler (mens-modus, snelheid 1, na een sprong naar de missie: dus zonder reis ernaartoe) uit docs/PROEFSPELER-DOORLOOP-20-11.md, alleen de missies die hij haalde
export const BOT_SECONDS = { M01: 151, M02: 532, M03: 30, M04: 56, M07: 702, M08: 180, M10: 400, M13: 187, M15: 443, M21: 151, M24: 199, M25: 47, M27: 135 };

const old = loadLive(CAL_OLD), cur = loadLive(CAL_NEW);
const f1 = (x) => (Math.round(x * 10) / 10).toString().replace('.', ',');
const hr = (m) => m / 60;
const tOld = summarizeTracks(old.table, CHAIN_STEPS), tNew = summarizeTracks(cur.table, CHAIN_STEPS);
const hOld = chapterTotals(rowsWithoutChains(old.table, CHAIN_STEPS)), hNew = chapterTotals(rowsWithoutChains(cur.table, CHAIN_STEPS));
const aOld = chapterTotals(old.table), aNew = chapterTotals(cur.table);
const CH = CHAPTER_ORDER.filter((c) => c !== 'nazomer');

// samenstelling: waar gaan de uren heen
const kindOf = (id) => {
  const st = cur.STEPS.find((s) => s.id === id);
  if (st.kind === 'mission') return 'Missie';
  const t = st.goal && st.goal.type;
  if (t === 'reis') return /^T\d$/.test(id) ? 'Treinreis' : 'Gaan naar een plek (scene)';
  if (t === 'sideJob') return 'Bijbaanronde';
  if (t === 'dienst') return 'Loopbaandienst';
  if (t === 'home' || t === 'shop') return 'Thuis en winkel';
  if (t === 'landmarks' || t === 'egg' || t === 'padel' || t === 'kermis') return 'Verkennen, eierballen, padel, kermis';
  return 'Opening, afscheid, slot';
};
const comp = {};
for (const [id, r] of Object.entries(cur.table)) {
  if (!r.live || r.ch === 'nazomer') continue;
  const k = kindOf(id);
  const c = comp[k] || (comp[k] = { steps: 0, scene: 0, travel: 0, action: 0, other: 0, typ: 0 });
  c.steps++; c.scene += r.scene; c.travel += r.travel; c.action += r.action; c.typ += r.typ; c.other += r.typ - r.scene - r.travel - r.action;
}
const botRows = Object.entries(BOT_SECONDS).map(([id, s]) => ({ id, bot: s, model: cur.table[id].action * 60 })).map((r) => ({ ...r, ratio: r.bot / r.model }));
const sorted = botRows.map((r) => r.ratio).sort((a, b) => a - b);
const median = sorted[Math.floor(sorted.length / 2)];

if (process.argv.includes('--json')) { console.log(JSON.stringify({ oud: tOld, nieuw: tNew, comp, botRows, median }, null, 1)); process.exit(0); }

const L = [];
L.push('### Voor en na (uren)', '', '| Spoor | Oud min | Oud typ | Oud max | Nieuw min | Nieuw typ | Nieuw max | Streef | Stand |', '|---|---|---|---|---|---|---|---|---|');
const row = (naam, o, n, streef) => L.push(`| ${naam} | ${f1(o.min)} | ${f1(o.typ)} | ${f1(o.max)} | ${f1(n.min)} | ${f1(n.typ)} | ${f1(n.max)} | ${streef ? streef + ' typisch' : ''} | ${streef ? trafficLight(n.typ, streef) : ''} |`);
row('Hoofdlijn (zonder ketens, zonder nazomer)', tOld.hoofdlijn, tNew.hoofdlijn, HOOFDLIJN_STREEF_UUR);
row('Loopbaanverdieping (optioneel)', tOld.verdieping, tNew.verdieping);
row('Alles samen', tOld.totaal, tNew.totaal, TOTAAL_STREEF_UUR);
L.push('', '### Per hoofdstuk (uren, typisch)', '', `Streef per hoofdstuk: hoofdlijn ${f1(CHAPTER_STREEF_UUR)} uur (${HOOFDLIJN_STREEF_UUR} uur gedeeld door 16), bijbel 2,5 uur voor alles samen.`, '', '| Hoofdstuk | Hoofdlijn oud | Hoofdlijn nieuw | Gat tot streef | Alles oud | Alles nieuw | Gat tot bijbel (2,5) | Stappen | Missies |', '|---|---|---|---|---|---|---|---|---|');
for (const ch of CH) L.push(`| ${ch}. ${CHAPTERS[ch].title} | ${f1(hr(hOld[ch].typ))} | ${f1(hr(hNew[ch].typ))} | ${f1(Math.max(0, CHAPTER_STREEF_UUR - hr(hNew[ch].typ)))} | ${f1(hr(aOld[ch].typ))} | ${f1(hr(aNew[ch].typ))} | ${f1(Math.max(0, 2.5 - hr(aNew[ch].typ)))} | ${aNew[ch].steps} | ${aNew[ch].missions} |`);
const sumG = (h) => CH.reduce((t, c) => t + h[c].typ, 0);
const gapH = CH.reduce((t, c) => t + Math.max(0, CHAPTER_STREEF_UUR - hr(hNew[c].typ)), 0);
const gapB = CH.reduce((t, c) => t + Math.max(0, 2.5 - hr(aNew[c].typ)), 0);
L.push(`| **Totaal** | ${f1(hr(sumG(hOld)))} | ${f1(hr(sumG(hNew)))} | ${f1(gapH)} | ${f1(hr(sumG(aOld)))} | ${f1(hr(sumG(aNew)))} | ${f1(gapB)} | | |`);
L.push('', '### Waar gaan de uren heen (hoofdlijn en ketens, typisch, nieuw model)', '', '| Soort stap | Stappen | Scenes (uur) | Reizen (uur) | Actie (uur) | Overhead en rest (uur) | Totaal (uur) |', '|---|---|---|---|---|---|---|');
const tot = { steps: 0, scene: 0, travel: 0, action: 0, other: 0, typ: 0 };
for (const [k, c] of Object.entries(comp).sort((a, b) => b[1].typ - a[1].typ)) { L.push(`| ${k} | ${c.steps} | ${f1(hr(c.scene))} | ${f1(hr(c.travel))} | ${f1(hr(c.action))} | ${f1(hr(c.other))} | ${f1(hr(c.typ))} |`); for (const x of Object.keys(tot)) tot[x] += c[x]; }
L.push(`| **Totaal** | ${tot.steps} | ${f1(hr(tot.scene))} | ${f1(hr(tot.travel))} | ${f1(hr(tot.action))} | ${f1(hr(tot.other))} | ${f1(hr(tot.typ))} |`);
L.push('', '### Het model tegen de proefspeler (speelduur van een missie zonder reis ernaartoe)', '', '| Missie | Proefspeler (s) | Model actie typisch (s) | Verhouding |', '|---|---|---|---|');
for (const r of botRows) L.push(`| ${r.id} | ${r.bot} | ${Math.round(r.model)} | ${f1(r.ratio)} |`);
L.push('', `Mediaan van de verhouding: ${f1(median)} (${botRows.length} missies; de proefspeler haalde er 13 van de 29). Onder 1: het model is ruimer dan de proefspeler.`);
L.push('', '### Correcties', '', '| Soort | Correctie | Oud (min / typ / max) | Nieuw (min / typ / max) | Richting | Zekerheid | Bron |', '|---|---|---|---|---|---|---|');
for (const c of CORRECTIES) L.push(`| ${c.soort} | ${c.naam} | ${c.oud} | ${c.nieuw} | ${c.richting} | ${c.zeker} | ${c.bron} |`);
console.log(L.join('\n'));
