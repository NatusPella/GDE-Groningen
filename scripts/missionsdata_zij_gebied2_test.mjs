// De twee bogen van zes zijverhalen (game/js/missionsdata_zij_gebied2.js en zijdingen_gebied2.js, #1383 en #1384): vorm, veiligheid
// (nooit falen, nooit geweld), de plekken in het juiste gebied, het verhaal per zijmissie (omkering, hart, ding, bericht) en de wiring.
// Puur: geen wereld.   node scripts/missionsdata_zij_gebied2_test.mjs
import { ARC_MIDS } from '../game/js/sidearcs.js'; // de zijbogen per gebied komen tussen golf 3 en gebied 2
import fs from 'node:fs';
import { buildZijGebied2Defs, ZIJ_GEBIED2_DEFS, ZIJ_GEBIED2_STAD, ZIJ_GEBIED2_WK, ZIJ_GEBIED2_PLEKKEN } from '../game/js/missionsdata_zij_gebied2.js';
import { ZIJ_DEFS } from '../game/js/missionsdata_zij.js';
import { ZIJ2_DEFS } from '../game/js/missionsdata_zij2.js';
import { ZIJDINGEN, ZIJ_SOORTEN, zijVerzameling } from '../game/js/zijdingen.js';
import { ZIJDINGEN_GEBIED2 } from '../game/js/zijdingen_gebied2.js';

let n = 0, bad = 0;
const ok = (c, m, info = '') => { n++; if (!c) { bad++; console.log(`FAIL ${m}${info ? ` (${info})` : ''}`); } };

const walk = (x, y) => ({ x, y, road: null });
const defs = buildZijGebied2Defs({ map: {}, walk });
ok(ZIJ_GEBIED2_STAD.length >= 5 && ZIJ_GEBIED2_STAD.length <= 8 && ZIJ_GEBIED2_WK.length >= 5 && ZIJ_GEBIED2_WK.length <= 8, 'per gebied een boog van vijf tot acht zijverhalen');
ok(defs.map((d) => d.mid).join() === ZIJ_GEBIED2_DEFS.join(), 'de volgorde van ZIJ_GEBIED2_DEFS is die van de defs');
ok(ZIJ_GEBIED2_DEFS.every((id) => /^[a-z]+$/.test(id)), 'de id\'s zijn kleine letters (missionicons leest ze zo)');
ok(new Set([...ZIJ_DEFS, ...ZIJ2_DEFS, ...ZIJ_GEBIED2_DEFS]).size === ZIJ_DEFS.length + ZIJ2_DEFS.length + ZIJ_GEBIED2_DEFS.length, 'alle zijmissie-id\'s zijn uniek');
ok(ZIJ_GEBIED2_STAD.every((id) => id.startsWith('st')) && ZIJ_GEBIED2_WK.every((id) => id.startsWith('wk')), 'het voorvoegsel zegt het gebied (st, wk)');

const SOORTEN = ['goto', 'hold', 'choice', 'timing'];
const VERBODEN = /\b(moord|dood|doodgeschoten|bloed|geweld|wapen|winter|sneeuw|ijs|schaats|kerst|klus|klusje)\b/i;
const MERKEN = /\b(McDonald|KFC|Burger King|Domino|HEMA|Jumbo|Albert Heijn|Google|Facebook|Instagram|Netflix|Coca|Heineken|Ajax|Feyenoord|FC Groningen|NS|ProRail|Arriva|Qbuzz)\b/;
const tags = new Set();
for (const z of defs) {
  const m = z.mid;
  ok(z.side === true && z.type === 'stages' && z.onFoot === true, m + ': een zijmissie te voet');
  ok(Number.isFinite(z.reward) && z.reward >= 100 && z.reward <= 200, m + ': een kleine beloning', String(z.reward));
  ok(Number.isFinite(z.start.x) && Number.isFinite(z.start.y), m + ': een start');
  ok(Array.isArray(z.intro) && z.intro.length === 2 && z.intro.every((t) => t.length > 40) && z.intro[1].startsWith('Doel: ') && z.outro.length > 30 && z.timeUp.length > 20 && z.costRow.length === 2, m + ': intro met doel, outro, timeUp en costRow');
  ok(z.stages.length >= 2 && z.stages.length <= 4 && z.stages.every((q) => SOORTEN.includes(q.kind)), m + ': bekende stapsoorten', z.stages.map((q) => q.kind).join());
  ok(z.stages[0].kind === 'goto' && z.stages[0].mode === 'foot', m + ': begint met naar de plek lopen');
  ok(z.stages.some((q) => q.kind === 'timing') && z.stages.some((q) => q.kind === 'choice'), m + ': een keuze en een timing');
  ok(z.stages.every((q) => q.label.length > 8 && q.say.length > 20 && q.target !== null), m + ': elke stap heeft doel en hint');
  ok(z.stages.filter((q) => q.kind === 'timing').every((q) => q.failAt === undefined && q.rounds.length === 3 && z.tagRows[q.tagGood] && z.tagRows[q.tagLow]), m + ': een timing faalt nooit, beide uitslagen hebben een rij');
  ok(z.stages.filter((q) => q.kind === 'choice').every((q) => q.rounds.every((r) => r.options.length === 3 && r.options.every((o) => o.ok !== false && !o.tag && o.reply.length > 10))), m + ': een keuze is nooit fout');
  for (const k of Object.keys(z.tagRows)) { ok(!tags.has(k), m + ': tag uniek ' + k); tags.add(k); }
  const t = JSON.stringify(z) + JSON.stringify(ZIJDINGEN_GEBIED2[m] || {});
  ok(!VERBODEN.test(t) && !MERKEN.test(t) && !/\bde Grunn\b/.test(t), m + ': geen geweld, winter, merk, "klus" of "de Grunn"');
  // de bijfiguur wordt in de eerste zin van de intro voorgesteld, met voor- en achternaam, en is degene die de keuze stelt
  const wie = z.stages.find((q) => q.kind === 'choice').rounds[0].who;
  ok(/^[A-Z][a-z]+ [A-Z][a-z]+$/.test(wie) && z.intro[0].includes(wie), m + ': de bijfiguur staat met naam in de intro', wie);
}
// de tags zijn uniek, ook tegenover de andere zijmissies
{
  const zij2 = fs.readFileSync(new URL('../game/js/missionsdata_zij2.js', import.meta.url), 'utf8') + fs.readFileSync(new URL('../game/js/missionsdata_zij.js', import.meta.url), 'utf8');
  for (const k of tags) ok(!zij2.includes(`'${k}'`), 'tag niet al in gebruik: ' + k);
}
// de plekken: de stad binnen 4 km van de Grote Markt, het Westerkwartier en Gorecht buiten de binnenstad en in de provincie
const afstand = ([la, lo]) => Math.hypot((la - 53.2188) * 111, (lo - 6.5665) * 66.6);
for (const [k, ll] of Object.entries(ZIJ_GEBIED2_PLEKKEN)) {
  ok(ll[0] > 52.8 && ll[0] < 53.5 && ll[1] > 6.1 && ll[1] < 7.3, k + ': ligt in de provincie', ll.join());
  if (k.startsWith('st')) ok(afstand(ll) < 4, k + ': ligt in de stad', afstand(ll).toFixed(1));
  if (k.startsWith('wk') && k !== 'wkvlieger') ok(afstand(ll) > 6, k + ': ligt buiten de stad', afstand(ll).toFixed(1));
}
ok(afstand(ZIJ_GEBIED2_PLEKKEN.wkvlieger) > 3, 'Kardinge ligt aan de rand van de stad, naar het Gorecht toe');
// het verhaal per zijmissie
for (const id of ZIJ_GEBIED2_DEFS) {
  const d = ZIJDINGEN[id];
  ok(d && d === ZIJDINGEN_GEBIED2[id], id + ': staat in ZIJDINGEN (via zijdingen_gebied2.js)');
  if (!d) continue;
  ok(ZIJ_SOORTEN[d.soort] && /\b(niet|geen|nooit)\b/i.test(d.omkering) && d.hart.length > 30 && d.bericht.tekst.length > 30, id + ': omkering, hart en bericht');
  ok(d.bericht.tekst.split(/\s+/).length <= 25, id + ': het bericht blijft kort (hoogstens 25 woorden)', String(d.bericht.tekst.split(/\s+/).length));
  const naam = defs.find((z) => z.mid === id).stages.find((q) => q.kind === 'choice').rounds[0].who.split(' ')[0];
  ok(d.bericht.van === naam, id + ': het bericht komt van de bijfiguur zelf', d.bericht.van + ' / ' + naam);
}
for (const groep of [ZIJ_GEBIED2_STAD, ZIJ_GEBIED2_WK]) ok(new Set(groep.map((id) => ZIJDINGEN[id].soort)).size >= 3, 'elke boog heeft minstens drie soorten dingen');
ok(zijVerzameling(() => false).totaal === ZIJ_DEFS.length + ZIJ2_DEFS.length + ARC_MIDS.length + ZIJ_GEBIED2_DEFS.length, 'de verzameling telt de nieuwe plekken mee');
// de wiring: missions.js voegt ze achter golf 3 toe, missionicons kent ze in dezelfde volgorde
const mis = fs.readFileSync(new URL('../game/js/missions.js', import.meta.url), 'utf8');
ok(mis.indexOf('buildZij2Defs({ map, walk })') < mis.indexOf('buildZijGebied2Defs({ map, walk })') && mis.indexOf('buildZijGebied2Defs({ map, walk })') > 0, 'missions.js voegt ze achter golf 3 toe');
const ic = fs.readFileSync(new URL('../game/js/missionicons.js', import.meta.url), 'utf8');
const blok = ic.slice(ic.indexOf('const ZIJ_ICONS'), ic.indexOf('const ZIJ_IDS'));
const ids = [...blok.matchAll(/^  ([a-z]+): \{/gm)].map((x) => x[1]);
ok(ids.slice(-ZIJ_GEBIED2_DEFS.length).join() === ZIJ_GEBIED2_DEFS.join(), 'missionicons heeft een icoon per nieuwe zijmissie, in dezelfde volgorde');
console.log(bad ? `${bad} van ${n} mislukt` : `missionsdata_zij_gebied2_test: ${n} controles ok`);
process.exit(bad ? 1 : 0);
