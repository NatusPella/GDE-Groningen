// Gewone dagen, flashbacks en stadsreacties (#1370, #1371): voorwaarden, geen herhaling, geen vooruitlopen op het verhaal,
// aankondiging voor wijziging, per speler. node scripts/dayroutine_test.mjs
import {
  GEWONE_DAGEN, FLASHBACKS, DAGDELEN, NAME_INTRO, LATE_WORDS, readDagen, kandidaten, kiesDagdeel, speelDagdeel,
  rijpeFlashback, speelFlashback, flashbackDagboek, voorbijStap, dagdeelBijUur, loadDagenSave, getDagenSave, runDagdeel, runFlashback,
} from '../game/js/dayroutine.js';
import { VERANDERINGEN, checkStad, stadZinnen } from '../game/js/citystate.js';
import { STEPS } from '../game/js/storyarc.js';

let n = 0, fails = 0;
const ok = (c, name, info = '') => { n++; if (!c) { fails++; console.log(`FAIL ${name}${info !== '' ? ` (${info})` : ''}`); } };
const ids = STEPS.map((s) => s.id);
const idx = (id) => ids.indexOf(id);
const tekstVan = (f) => (f.regels || []).map((r) => r.join(' ')).join(' ');

// de data
ok(GEWONE_DAGEN.length >= 24, 'minstens 24 gewone-dagenfragmenten', GEWONE_DAGEN.length);
ok(FLASHBACKS.length >= 6, 'minstens 6 flashbacks', FLASHBACKS.length);
ok(VERANDERINGEN.filter((v) => v.soort !== 'thuis').length >= 12, 'minstens 12 stadsreacties', VERANDERINGEN.filter((v) => v.soort !== 'thuis').length);
ok(new Set([...GEWONE_DAGEN, ...FLASHBACKS].map((f) => f.id)).size === GEWONE_DAGEN.length + FLASHBACKS.length, 'alle ids zijn uniek');
for (const d of DAGDELEN) ok(GEWONE_DAGEN.filter((f) => f.deel === d).length >= 5, `dagdeel ${d} heeft genoeg fragmenten`);
ok(GEWONE_DAGEN.every((f) => DAGDELEN.includes(f.deel) && idx(f.na) >= 0 && f.regels.length >= 2 && f.regels.every((r) => r.length === 2 && r[0] && r[1])), 'elk fragment heeft een bestaand dagdeel, een bestaande stap en regels');
ok(FLASHBACKS.every((f) => idx(f.na) >= 0 && f.regels.length >= 4 && f.regels.length <= 8 && f.dagboek && f.titel), 'elke flashback is kort, heeft een stap en een dagboekregel');
ok(GEWONE_DAGEN.filter((f) => f.deel === 'verzoek').every((f) => f.verzoek && f.verzoek.plek && f.verzoek.geld > 0 && f.verzoek.geld <= 50), 'een verzoekje heeft een plek en een kleine beloning');
ok([...GEWONE_DAGEN, ...FLASHBACKS].every((f) => !/winter|sneeuw|vorst/i.test(tekstVan(f))), 'altijd zomer');

// elke naam is ingeleid vóór het fragment (geen vooruitlopen)
const NAAM = { Tammo: /Tammo/, Tessa: /Tessa/, Veldkamp: /Veldkamp/, Rikus: /Rikus/, Berend: /Berend/, Beppe: /Beppe/, Bert: /\bBert\b/, Trijntje: /Trijntje/, Sjoerd: /Sjoerd/, Geesje: /Geesje/, Dries: /Dries/, Wassink: /Wassink/ };
for (const f of [...GEWONE_DAGEN, ...FLASHBACKS]) {
  const t = tekstVan(f);
  for (const [sleutel, re] of Object.entries(NAAM)) if (re.test(t)) ok(idx(NAME_INTRO[sleutel]) <= idx(f.na), `${f.id} noemt ${sleutel} niet vóór de inleiding`, `${NAME_INTRO[sleutel]} > ${f.na}`);
  for (const [woord, stap] of Object.entries(LATE_WORDS)) ok(!new RegExp(woord, 'i').test(t) || idx(stap) <= idx(f.na), `${f.id} loopt niet vooruit met ${woord}`);
  ok((f.wie || []).every((w) => w in NAME_INTRO), `${f.id}: wie is bekend`);
}
// stadsreacties: elke genoemde naam is ingeleid vóór de trigger (een loopbaantrigger valt ruim na het begin)
const trigStappen = (t) => (t.alle || t.een ? (t.alle || t.een).flatMap(trigStappen) : t.naStap ? [t.naStap] : []);
for (const v of VERANDERINGEN) {
  const t = `${v.aankondiging} ${v.dagboek} ${v.van} ${JSON.stringify(v.dressing)}`;
  const st = trigStappen(v.trigger);
  if (!st.length) continue;
  const eerste = Math.min(...st.map(idx));
  for (const [sleutel, re] of Object.entries(NAAM)) if (re.test(t) && v.soort !== 'thuis') ok(idx(NAME_INTRO[sleutel]) <= eerste, `stadsreactie ${v.id} noemt ${sleutel} niet vóór de inleiding`);
  for (const [woord, stap] of Object.entries(LATE_WORDS)) ok(!new RegExp(woord, 'i').test(t) || idx(stap) <= eerste, `stadsreactie ${v.id} loopt niet vooruit met ${woord}`);
}
// aankondiging vóór de wijziging; de wijziging is dressing of bevolking, geen geometrie
ok(VERANDERINGEN.every((v) => v.aankondiging && ['krant', 'telefoon', 'kaartje', 'bord'].includes(v.kanaal)), 'elke stadsreactie heeft een aankondiging op een bekend kanaal');
ok(VERANDERINGEN.every((v) => !('geometrie' in v) && !('tegel' in v.dressing) && !('bouw' in v.dressing)), 'een stadsreactie is dressing of bevolking, geen geometrie');
ok(VERANDERINGEN.filter((v) => v.dressing.zin).length >= 2, 'minstens twee NPC-zinnen als stadsreactie');

// voorwaarden
ok(!voorbijStap('M01', { stapId: 'M01' }) && voorbijStap('M01', { stapId: 'M02' }) && !voorbijStap('M01', {}), 'voorbijStap: pas ná de stap');
ok(kandidaten(null, 'ochtend', { stapId: 'M00' }).length === 0, 'tijdens stap M00 zelf nog geen fragment (het verhaal is er nog niet voorbij)');
ok(kandidaten(null, 'ochtend', { stapId: 'M01' }).map((f) => f.id).join() === 'o_koffie_flat', 'na M00: alleen het koffieritueel');
ok(kandidaten(null, 'ochtend', { stapId: 'M01', rustig: false }).length === 0, 'in een missie of scène geen fragment');
ok(kandidaten(null, 'buurt', { stapId: 'M00' }).length === 0, 'vóór de eerste stap van het verhaal geen buurtpraatje');
for (const f of GEWONE_DAGEN) ok(kandidaten(null, f.deel, { stapId: f.na }).every((k) => idx(k.na) < idx(f.na)), `bij stap ${f.na} zijn er geen fragmenten van latere stappen`);
ok(!kandidaten(null, 'buurt', { stapId: 'M02' }).some((f) => f.id === 'b_bert_dak'), 'Bert komt pas ná zijn inleiding');
ok(!kandidaten(null, 'verzoek', { stapId: 'M02' }).some((f) => f.id === 'v_bert_ring'), 'het verzoekje van Bert komt pas ná zijn inleiding');

// geen herhaling, één per dagdeel per dag
const st0 = readDagen(null);
const r = speelDagdeel(st0, 'ochtend', { stapId: 'M02', dag: 1 });
ok(r.fragment && r.fragment.deel === 'ochtend', 'een ochtendfragment speelt');
ok(Object.keys(st0.gedaan).length === 0, 'de invoer verandert niet');
ok(kiesDagdeel(r.state, 'ochtend', { stapId: 'M02', dag: 1 }) === null, 'op dezelfde dag geen tweede ochtend');
const seen = new Set([r.fragment.id]);
let state = r.state;
for (let dag = 2; dag < 40; dag++) {
  const x = speelDagdeel(state, 'ochtend', { stapId: 'M30', dag });
  if (!x.fragment) break;
  ok(!seen.has(x.fragment.id), 'geen fragment tweemaal', x.fragment.id);
  seen.add(x.fragment.id);
  state = x.state;
}
ok(seen.size === GEWONE_DAGEN.filter((f) => f.deel === 'ochtend').length, 'alle ochtendfragmenten komen aan bod, daarna niets meer');
ok(kiesDagdeel(state, 'ochtend', { stapId: 'M30', dag: 99 }) === null, 'op is op: daarna geen herhaling');
ok(kiesDagdeel(null, 'ochtend', { stapId: 'M30', dag: 5 }) === kiesDagdeel(null, 'ochtend', { stapId: 'M30', dag: 5 }), 'de keuze is deterministisch');
ok(kiesDagdeel(null, 'nacht', { stapId: 'M30', dag: 1 }) === null, 'een onbekend dagdeel geeft niets');
ok(dagdeelBijUur(8) === 'ochtend' && dagdeelBijUur(12) === 'buurt' && dagdeelBijUur(20) === 'avond' && dagdeelBijUur(3) === null && dagdeelBijUur(10, ['ochtend']) === 'verzoek', 'dagdelen bij het uur');

// flashbacks: ontgrendelen op een mijlpaal, één keer
ok(rijpeFlashback(null, { stapId: 'M00' }) === null, 'bij de start nog geen flashback');
const fb1 = rijpeFlashback(null, { stapId: 'M03' });
ok(fb1 && idx(fb1.na) < idx('M03'), 'een flashback ontgrendelt na zijn mijlpaal', fb1 && fb1.id);
ok(rijpeFlashback(null, { stapId: 'M03', rustig: false }) === null, 'niet tijdens een missie');
const f1 = speelFlashback(null, { stapId: 'M03', dag: 3 });
ok(f1.flashback && f1.state.flash[f1.flashback.id] === 3, 'een flashback speelt en wordt onthouden');
const na1 = rijpeFlashback(f1.state, { stapId: 'M03' });
ok(!na1 || na1.id !== f1.flashback.id, 'dezelfde flashback komt niet terug');
let fs = null;
const vol = new Set(), volgorde = [];
for (let i = 0; i < 20; i++) {
  const x = speelFlashback(fs, { stapId: 'M30', dag: i });
  if (!x.flashback) break;
  ok(!vol.has(x.flashback.id), 'flashback tweemaal');
  vol.add(x.flashback.id); volgorde.push(idx(x.flashback.na)); fs = x.state;
}
ok(vol.size === FLASHBACKS.length, 'alle flashbacks spelen uiteindelijk, elk één keer');
ok(flashbackDagboek(fs).length === FLASHBACKS.length && flashbackDagboek(fs).every((d) => d.tekst), 'het dagboek bewaart de flashbacks');
ok(volgorde.every((v, i) => i === 0 || v >= volgorde[i - 1]), 'flashbacks komen in verhaalvolgorde');

// tolerant lezen
ok(readDagen(undefined).v === 1 && Object.keys(readDagen(undefined).gedaan).length === 0, 'een save zonder dagen-veld leest als lege stand');
for (const slecht of [null, 5, 'kapot{', [], { gedaan: [1], flash: 'x' }, { gedaan: { a: 'x', b: NaN } }]) ok(Object.keys(readDagen(slecht).gedaan).length === 0 && Object.keys(readDagen(slecht).flash).length === 0, 'vreemde invoer geeft een lege stand', JSON.stringify(slecht));
const nieuwer = readDagen({ v: 9, gedaan: { toekomst: 4 }, flash: { toekomst2: 5 } });
ok(nieuwer.gedaan.toekomst === 4 && nieuwer.flash.toekomst2 === 5, 'onbekende ids van een nieuwere versie blijven staan');
ok(kiesDagdeel(nieuwer, 'ochtend', { stapId: 'M30', dag: 1 }), 'een onbekend id in de save breekt de keuze niet');
const rondje = readDagen({ gedaan: { o_koffie_flat: 2 }, deelDag: { ochtend: 2 }, flash: {} });
ok(JSON.stringify(readDagen(rondje)) === JSON.stringify(rondje), 'lezen is idempotent');

// per speler: twee spelers houden hun eigen stand
const a = speelDagdeel(null, 'ochtend', { stapId: 'M02', dag: 1 }).state;
const b = readDagen(null);
ok(Object.keys(a.gedaan).length === 1 && Object.keys(b.gedaan).length === 0, 'twee spelers hebben elk hun eigen gewone dagen');
loadDagenSave(undefined);
ok(Object.keys(getDagenSave().gedaan).length === 0, 'een nieuw spel start leeg');
const fr = runDagdeel('ochtend', { stapId: 'M02', dag: 1 });
const bewaard = getDagenSave();
ok(fr && bewaard.gedaan[fr.id] === 1, 'de lokale stand wordt bijgewerkt');
loadDagenSave(JSON.parse(JSON.stringify(bewaard)));
ok(JSON.stringify(getDagenSave()) === JSON.stringify(bewaard), 'bewaren en laden geeft dezelfde stand');
ok(runDagdeel('ochtend', { stapId: 'M02', dag: 1 }) === null, 'na laden speelt dezelfde dag niet nog eens');
const fbRun = runFlashback({ stapId: 'M30', dag: 1 });
ok(fbRun && getDagenSave().flash[fbRun.id] === 1, 'runFlashback bewaart de flashback');
loadDagenSave(undefined);

// stadsreacties: aankondiging vóór wijziging, per speler, met zinnen
const NIV = { bezorg: 6, bus: 6, taxi: 6 };
const sA = checkStad(null, { stapId: 'M30', niveaus: NIV, dag: 5, moment: 'normaal' });
ok(sA.zichtbaar.length === 0 && sA.aangekondigd.length > 0, 'de eerste check kondigt aan en toont niets');
let stad = sA.state;
for (let i = 0; i < 30; i++) stad = checkStad(stad, { stapId: 'M30', niveaus: NIV, dag: 6 + i, moment: 'dagwissel' }).state;
ok(VERANDERINGEN.every((v) => v.id in stad.doorgevoerd && stad.doorgevoerd[v.id] > stad.aangekondigd[v.id]), 'elke wijziging is later dan zijn aankondiging doorgevoerd');
ok(stadZinnen(stad).length >= 2 && stadZinnen(stad).every((z) => z.wie && z.tekst), 'de NPC-zinnen zijn te lezen na doorvoering');
ok(stadZinnen(sA.state).length === 0, 'een aangekondigde zin is nog niet te horen');
ok(stadZinnen(checkStad(null, { stapId: 'M02', dag: 1 }).state).length === 0, 'een nieuwe speler hoort nog geen zinnen (per speler)');
const vroeg = checkStad(null, { stapId: 'M01', dag: 1 });
ok(vroeg.aangekondigd.every((x) => x.id === 'bankje_flatplein'), 'bij M01 alleen de stadsreactie van M00 (geen vooruitlopen)', vroeg.aangekondigd.map((x) => x.id).join());

console.log(`${n} controles, ${fails} fout`);
process.exit(fails ? 1 : 0);
