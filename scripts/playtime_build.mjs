// Bouwt de speelduurtabel (scripts/lib/playtime_table.json) uit het stappenmodel, de scenes en de missiegegevens, en print de tabellen
// voor docs/SPEELDUUR-29-11.md. Geen wereld nodig: de missiegegevens staan in scripts/lib/playtime_missions.json (playtime_extract.mjs).
//   node scripts/playtime_build.mjs            toon de tabellen (Markdown)
//   node scripts/playtime_build.mjs --write    schrijf ook scripts/lib/playtime_table.json
//   node scripts/playtime_build.mjs --json     ruwe cijfers
import fs from 'node:fs';
import './node3d.mjs';
import { STEPS } from '../game/js/storyarc.js';
import { STORY_STEPS, CHAPTERS } from '../game/js/storysteps.js';
import { wgsToWorld } from '../game/js/rdnew.js';
import { FLAT_AT } from '../game/js/flat_location.js';
import { sceneSecondsByStep, buildTable, chapterTotals, CHAPTER_ORDER } from './lib/playtime_model.mjs';
import { extraContent } from './lib/playtime_extra.mjs';
import { simulateMoney, PROFILES, wishlist, sideRatePerHour, COST_PER_HOUR } from './lib/playtime_money.mjs';

const { VEHICLE_STOCK } = await import('../game/js/shopdata.js');
const { PERCELEN } = await import('../game/js/percelen.js');

const root = new URL('../', import.meta.url);
const read = (f) => JSON.parse(fs.readFileSync(new URL(f, root), 'utf8'));
const script = read('game/storydata/script.json');
const manifests = {};
for (const m of ['story', 'lines', 'banter']) {
  const p = new URL(`game/audio/voicelines/${m}/manifest.json`, root);
  manifests[m] = fs.existsSync(p) ? JSON.parse(fs.readFileSync(p, 'utf8')) : {};
}
const voiceOf = (l) => {
  const v = !l.textOnly && l.rec && manifests[l.rec] && manifests[l.rec][(l.voice || l.speaker) + '|' + l.text];
  return v && v.dur ? v.dur : 0;
};
const sceneSec = sceneSecondsByStep(script, voiceOf);
const missions = read('scripts/lib/playtime_missions.json');

const posOf = (step) => {
  if (step.kind === 'mission') { const m = missions[step.mission]; return m && m.start ? { x: m.start.x, y: m.start.y } : null; }
  const g = step.goal || {};
  if ((g.type === 'reis' || g.type === 'dienst') && g.at) { const [x, y] = wgsToWorld(g.at[0], g.at[1]); return { x, y }; }
  if (g.type === 'home') { const [x, y] = wgsToWorld(FLAT_AT[0], FLAT_AT[1]); return { x, y }; }
  return null;
};

export const table = buildTable({ steps: STEPS, planSteps: STORY_STEPS, sceneSec, missions, posOf });
const totals = chapterTotals(table);
const extra = extraContent();

const hrs = (m) => Math.round((m / 60) * 10) / 10;
const sum = (k) => Object.values(totals).reduce((t, c) => t + c[k], 0);
const story = { min: hrs(sum('min')), typ: hrs(sum('typ')), max: hrs(sum('max')) };
const sumExtra = (k, which) => Math.round(extra.reduce((t, e) => t + e[which][k], 0) * 10) / 10;
const extraTyp = { min: sumExtra('min', 'typisch'), typ: sumExtra('typ', 'typisch'), max: sumExtra('max', 'typisch') };
const extraAll = { min: sumExtra('min', 'volledig'), typ: sumExtra('typ', 'volledig'), max: sumExtra('max', 'volledig') };

const wish = wishlist({ VEHICLE_STOCK, PERCELEN });
const money = PROFILES.map((p) => simulateMoney({ steps: STEPS, rows: table, profile: p, wish }));
const moneyWorst = PROFILES.map((p) => simulateMoney({ steps: STEPS, rows: table, profile: p, wish, rewardKey: 'minReward' }));

if (process.argv.includes('--write')) {
  const out = { note: 'Gegenereerd door scripts/playtime_build.mjs --write; niet met de hand bewerken. Minuten per stap: min/typ/max. Zie docs/SPEELDUUR-29-11.md.', rows: table };
  fs.writeFileSync(new URL('scripts/lib/playtime_table.json', root), JSON.stringify(out, null, 1) + '\n');
}
if (process.argv.includes('--json')) {
  console.log(JSON.stringify({ story, extraTyp, extraAll, totals, extra, money: money.map(({ timeline, ...r }) => r), rate: { vrij: Math.round(sideRatePerHour()), kosten: Math.round(COST_PER_HOUR) } }, null, 1));
  process.exit(0);
}

const f1 = (x) => (Math.round(x * 10) / 10).toString().replace('.', ',');
const lines = [];
lines.push('### Per hoofdstuk (minuten)', '', '| Hoofdstuk | Stappen | Missies | Minimum | Typisch | Maximum | Typisch, eindstand (uur) |', '|---|---|---|---|---|---|---|');
let cum = 0;
for (const ch of CHAPTER_ORDER) {
  const c = totals[ch];
  cum += c.typ;
  lines.push(`| ${ch === 'nazomer' ? 'Nazomer' : ch + '. ' + CHAPTERS[ch].title} | ${c.steps} | ${c.missions} | ${f1(c.min)} | ${f1(c.typ)} | ${f1(c.max)} | ${f1(hrs(cum))} |`);
}
lines.push(`| **Totaal (${Object.values(totals).reduce((t, c) => t + c.steps, 0)} live stappen)** | | | ${f1(sum('min'))} (${f1(story.min)} u) | ${f1(sum('typ'))} (${f1(story.typ)} u) | ${f1(sum('max'))} (${f1(story.max)} u) |`, '');
// doel van de bijbel (01-verhaal-en-personages.md par. 4.1): 2,5 uur per hoofdstuk, 40 uur in totaal; de hoofdstukken 1 tot 16
lines.push('### Tegen het doel van de bijbel (uren)', '', '| Hoofdstuk | Doel (bijbel) | Nu typisch | Tekort | Beloning (euro) | Euro per uur (alleen verhaal) |', '|---|---|---|---|---|---|');
let tgap = 0;
for (const ch of CHAPTER_ORDER.filter((c) => c !== 'nazomer')) {
  const c = totals[ch];
  const reward = STEPS.filter((s) => s.kind === 'mission' && table[s.id] && table[s.id].ch === ch).reduce((t, s) => t + (s.reward || 0), 0);
  const gap = Math.max(0, 2.5 - c.typ / 60); tgap += gap;
  lines.push(`| ${ch}. ${CHAPTERS[ch].title} | 2,5 | ${f1(hrs(c.typ))} | ${f1(Math.round(gap * 10) / 10)} | ${reward} | ${c.typ ? Math.round(reward / (c.typ / 60)) : 0} |`);
}
lines.push(`| **Totaal** | 40 | ${f1(hrs(sum('typ') - totals.nazomer.typ))} | ${f1(Math.round(tgap * 10) / 10)} | ${STEPS.reduce((t, s) => t + (s.kind === 'mission' ? s.reward || 0 : 0), 0)} | |`, '');
const sinks = Object.values(VEHICLE_STOCK).reduce((t, v) => t + (v.price || 0), 0);
lines.push(`Alle voertuigen met een prijs samen: ${sinks} euro; de twaalf vaste percelen samen: ${PERCELEN.reduce((t, p) => t + (p.koop || 0), 0)} euro; daarnaast zijn er duizenden koopbare percelen en panden (BEZIT-21-11.md: mediaan perceel 11.850 euro).`, '');
lines.push('### Per stap (minuten)', '', '| Stap | Hoofdstuk | Soort | Scene | Reizen | Actie | Min | Typisch | Max | Afstand (m) | Opmerking |', '|---|---|---|---|---|---|---|---|---|---|---|');
for (const s of STORY_STEPS) {
  const r = table[s.id];
  lines.push(`| ${s.id}${r.live ? '' : ' (gepland)'} | ${s.ch} | ${r.kind} | ${f1(r.scene)} | ${f1(r.travel)} | ${f1(r.action)} | ${f1(r.min)} | ${f1(r.typ)} | ${f1(r.max)} | ${r.dist ?? ''} | ${r.note || ''} |`);
}
lines.push('', '### Buiten het hoofdverhaal (uren)', '', '| Post | Gewone speler (min / typ / max) | Alles halen (min / typ / max) | Bron |', '|---|---|---|---|');
for (const e of extra) lines.push(`| ${e.naam} | ${f1(e.typisch.min)} / ${f1(e.typisch.typ)} / ${f1(e.typisch.max)} | ${f1(e.volledig.min)} / ${f1(e.volledig.typ)} / ${f1(e.volledig.max)} | ${e.bron} |`);
lines.push(`| **Totaal** | **${f1(extraTyp.min)} / ${f1(extraTyp.typ)} / ${f1(extraTyp.max)}** | **${f1(extraAll.min)} / ${f1(extraAll.typ)} / ${f1(extraAll.max)}** | |`, '');
lines.push('### Totalen (uren)', '', '| | Min | Typisch | Max |', '|---|---|---|---|');
lines.push(`| Het verhaal uitspelen (hoofdlijn tot en met het slot, zonder nazomer) | ${f1(hrs(sum('min') - totals.nazomer.min))} | ${f1(hrs(sum('typ') - totals.nazomer.typ))} | ${f1(hrs(sum('max') - totals.nazomer.max))} |`);
lines.push(`| Hoofdlijn plus nazomer | ${f1(story.min)} | ${f1(story.typ)} | ${f1(story.max)} |`);
lines.push(`| Verhaal plus wat een gewone speler meepakt | ${f1(story.min + extraTyp.min)} | ${f1(story.typ + extraTyp.typ)} | ${f1(story.max + extraTyp.max)} |`);
lines.push(`| 100 procent (alles halen) | ${f1(story.min + extraAll.min)} | ${f1(story.typ + extraAll.typ)} | ${f1(story.max + extraAll.max)} |`, '');
lines.push('### Geldcurve (typische speler, beloningen en prijzen uit de code)', '', `Vrij inkomen ${Math.round(sideRatePerHour())} euro per uur bruto, kosten ${Math.round(COST_PER_HOUR)} euro per uur (economiesim.mjs).`, '');
for (const [i, m] of money.entries()) {
  lines.push(`**${PROFILES[i].naam}**: ${m.uren} uur, eindsaldo ${m.eind}, laagste saldo voor een aankoop ${m.laagste}, verdiend aan het verhaal ${m.verdiendVerhaal}, vrij verdiend ${m.verdiendVrij}.`, '');
  lines.push('| Aankoop | Prijs | Na (uur) | Bij stap |', '|---|---|---|---|');
  for (const b of m.gekocht) lines.push(`| ${b.naam} | ${b.prijs} | ${b.uur} | ${b.stap} |`);
  for (const b of m.nietGekocht) lines.push(`| ${b.naam} | ${b.prijs} | na het verhaal, nog ca. ${b.extraUur} uur | |`);
  lines.push('');
}
void moneyWorst;
console.log(lines.join('\n'));
