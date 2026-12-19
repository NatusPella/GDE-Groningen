// De twaalf zijmissies van golf 3 (game/js/missionsdata_zij2.js): vorm, veiligheid (nooit falen, nooit geweld) en wiring.
// Draai: node scripts/missionsdata_zij2_test.mjs
import fs from 'node:fs';
import { buildZij2Defs, ZIJ2_DEFS, ZIJ2_PLEKKEN } from '../game/js/missionsdata_zij2.js';
import { ZIJ_DEFS } from '../game/js/missionsdata_zij.js';
import { ZIJ_GEBIED2_DEFS } from '../game/js/missionsdata_zij_gebied2.js';

let n = 0, bad = 0;
const ok = (c, m, info = '') => { n++; if (!c) { bad++; console.log(`FAIL ${m}${info ? ` (${info})` : ''}`); } };

const walk = (x, y) => ({ x, y, road: null });
const defs = buildZij2Defs({ map: {}, walk });
ok(defs.length === ZIJ2_DEFS.length && defs.length >= 10 && defs.length <= 15, '10 tot 15 nieuwe zijmissies', String(defs.length));
ok(defs.map((d) => d.mid).join() === ZIJ2_DEFS.join(), 'de volgorde van ZIJ2_DEFS is die van de defs');
ok(new Set([...ZIJ_DEFS, ...ZIJ2_DEFS]).size === ZIJ_DEFS.length + ZIJ2_DEFS.length, 'alle zijmissie-id\'s zijn uniek');
const SOORTEN = ['goto', 'hold', 'choice', 'timing'];
const VERBODEN = /\b(moord|dood|doodgeschoten|bloed|geweld|wapen|winter|sneeuw|ijs|schaats|kerst)\b/i;
const MERKEN = /\b(McDonald|KFC|Burger King|Domino|HEMA|Jumbo|Albert Heijn|Google|Facebook|Instagram|Netflix|Coca|Heineken|Ajax|Feyenoord|NS|ProRail)\b/;
const tags = new Set();
for (const z of defs) {
  const m = z.mid;
  ok(z.side === true && z.type === 'stages' && z.onFoot === true, m + ': een zijmissie te voet');
  ok(Number.isFinite(z.reward) && z.reward >= 100 && z.reward <= 200, m + ': een kleine beloning', String(z.reward));
  ok(Number.isFinite(z.start.x) && Number.isFinite(z.start.y), m + ': een start');
  ok(Array.isArray(z.intro) && z.intro.length === 2 && z.intro.every((t) => t.length > 40) && z.outro.length > 30 && z.timeUp.length > 20 && z.costRow.length === 2, m + ': intro, outro, timeUp en costRow');
  ok(z.stages.length >= 2 && z.stages.length <= 4 && z.stages.every((q) => SOORTEN.includes(q.kind)), m + ': bekende stapsoorten', z.stages.map((q) => q.kind).join());
  ok(z.stages[0].kind === 'goto' && z.stages[0].mode === 'foot', m + ': begint met naar de plek lopen');
  ok(z.stages.some((q) => q.kind === 'timing' || q.kind === 'choice'), m + ': minstens één actieve stap');
  ok(z.stages.every((q) => q.label.length > 8 && q.say.length > 20 && q.target !== null), m + ': elke stap heeft doel en hint');
  ok(z.stages.filter((q) => q.kind === 'timing').every((q) => q.failAt === undefined && q.rounds.length === 3 && z.tagRows[q.tagGood] && z.tagRows[q.tagLow]), m + ': een timing faalt nooit, beide uitslagen hebben een rij');
  ok(z.stages.filter((q) => q.kind === 'choice').every((q) => q.rounds.every((r) => r.options.length === 3 && r.options.every((o) => o.ok !== false && !o.tag && o.reply.length > 10))), m + ': een keuze is nooit fout');
  for (const k of Object.keys(z.tagRows)) { ok(!tags.has(k), m + ': tag uniek ' + k); tags.add(k); }
  const t = JSON.stringify(z);
  ok(!VERBODEN.test(t) && !MERKEN.test(t) && !/\bde Grunn\b/.test(t), m + ': geen geweld, winter, merk of "de Grunn"');
}
// de plekken liggen in de provincie Groningen (RD-grens, ruim)
for (const [k, [la, lo]] of Object.entries(ZIJ2_PLEKKEN)) ok(la > 52.8 && la < 53.5 && lo > 6.1 && lo < 7.3, k + ': ligt in de provincie', `${la},${lo}`);
// verspreid: minstens zes verschillende plekken buiten de stad (lengtegraad of breedtegraad ver van de binnenstad)
const buiten = Object.values(ZIJ2_PLEKKEN).filter(([la, lo]) => Math.hypot((la - 53.2194) * 111, (lo - 6.5665) * 66) > 6);
ok(buiten.length >= 6, 'verspreid over de provincie', String(buiten.length));
// de wiring: missions.js voegt ze toe, missionicons kent ze in dezelfde volgorde
const mis = fs.readFileSync(new URL('../game/js/missions.js', import.meta.url), 'utf8');
ok(/buildZij2Defs\(\{ map, walk \}\)/.test(mis) && mis.indexOf('buildZijDefs({ map, walk })') < mis.indexOf('buildZij2Defs({ map, walk })'), 'missions.js voegt ze achter de eerste drie toe');
const ic = fs.readFileSync(new URL('../game/js/missionicons.js', import.meta.url), 'utf8');
const blok = ic.slice(ic.indexOf('const ZIJ_ICONS'), ic.indexOf('const ZIJ_IDS'));
const ids = [...blok.matchAll(/^  ([a-z]+): \{/gm)].map((x) => x[1]);
ok(ids.join() === [...ZIJ_DEFS, ...ZIJ2_DEFS, ...ZIJ_GEBIED2_DEFS].join(), 'missionicons heeft een icoon per zijmissie, in dezelfde volgorde', ids.join());
console.log(bad ? `${bad} van ${n} mislukt` : `missionsdata_zij2_test: ${n} controles ok`);
process.exit(bad ? 1 : 0);
