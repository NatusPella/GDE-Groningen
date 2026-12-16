// De opzet van de spelbotdoorloop per fase (#1392, scripts/bot/doorloop_plan.mjs): de blokken vullen het hele verhaal in volgorde zonder gat of
// overlap, elk blok heeft een begin- en eindstap die bestaan, een budget binnen de grenzen, een commando met alleen vlaggen die run.mjs kent,
// en een Samen-variant die alleen een suite noemt als het blok alleen missies van die suite speelt. vergelijk() zet een run naast de tabel.
//   node scripts/doorloop_plan_test.mjs
import './node3d.mjs';
import fs from 'node:fs';
import assert from 'node:assert/strict';
const D = await import('./bot/doorloop_plan.mjs');
const A = await import('../game/js/storyarc.js');
const table = JSON.parse(fs.readFileSync(new URL('./lib/playtime_table.json', import.meta.url), 'utf8')).rows;

let n = 0, fails = 0;
const t = (naam, fn) => { n++; try { fn(); } catch (e) { fails++; console.log('FAIL ' + naam + '\n  ' + String(e.message).split('\n').slice(0, 5).join('\n  ')); } };
const plan = await D.maakPlan();
const ids = A.STEPS.map((s) => s.id);

t('de blokken vullen alle stappen in de live volgorde, zonder gat of overlap', () => {
  let k = 0;
  for (const f of plan) {
    assert.equal(ids[k], f.eerste, `${f.fase} begint op ${f.eerste}, verwacht ${ids[k]}`);
    k += f.stappen;
    assert.equal(ids[k - 1], f.laatste, `${f.fase} eindigt op ${f.laatste}`);
  }
  assert.equal(k, ids.length, 'alle stappen zijn gedekt');
});
t('elk blok heeft een eigen naam, een echte begin- en eindstap en een duur uit de tabel', () => {
  assert.equal(new Set(plan.map((f) => f.fase)).size, plan.length, 'dubbele blok-namen');
  for (const f of plan) {
    assert.ok(ids.includes(f.eerste) && ids.includes(f.laatste), f.fase);
    assert.ok(f.minuten.typisch > 0 && f.minuten.snel <= f.minuten.typisch && f.minuten.typisch <= f.minuten.traag, `${f.fase}: ${JSON.stringify(f.minuten)}`);
    assert.deepEqual(f.zonderDuur, [], `${f.fase}: stappen zonder duur`);
  }
  const som = plan.reduce((s, f) => s + f.minuten.typisch, 0), tabel = ids.reduce((s, id) => s + (table[id] ? table[id].typ : 0), 0);
  assert.ok(Math.abs(som - tabel) < plan.length, `de blokken tellen ${som} minuten, de tabel ${tabel.toFixed(0)}`);
});
t('een blok speelt hooguit BLOK_MIN typische minuten, behalve een enkele lange stap, en het budget blijft binnen de grenzen', () => {
  for (const f of plan) {
    const stapLang = f.stappen === 1;
    assert.ok(stapLang || f.minuten.typisch <= D.BLOK_MIN + 1, `${f.fase}: ${f.minuten.typisch} typische minuten`);
    assert.ok(f.budget.maxGameS >= D.MIN_BUDGET_S && f.budget.maxGameS <= D.MAX_BUDGET_S, `${f.fase}: ${f.budget.maxGameS} s`);
    assert.ok(f.budget.maxGameS >= Math.min(D.MAX_BUDGET_S, f.minuten.typisch * 60), `${f.fase}: budget onder de typische tijd`);
    assert.ok(f.budget.maxWallS < f.budget.maxGameS + 900, `${f.fase}: de muurtijd is korter dan de speeltijd plus een kwartier`);
  }
});
t('het commando gebruikt alleen vlaggen die run.mjs kent en een bestaande eind- en beginstap', () => {
  const bekend = D.bekendeVlaggen();
  for (const f of plan) {
    const c = D.commando(f);
    assert.deepEqual(c.slice(0, 2), ['node', 'scripts/bot/run.mjs']);
    for (const a of c.slice(2)) { const m = /^--([a-z-]+)(=(.*))?$/.exec(a); assert.ok(m, `${f.fase}: ${a}`); assert.ok(bekend.has(m[1]), `${f.fase}: run.mjs kent --${m[1]} niet`); }
    const until = c.find((a) => a.startsWith('--until=')).slice(8), from = c.find((a) => a.startsWith('--from='));
    assert.ok(ids.includes(until));
    if (f.eerste === 'M00') assert.equal(from, undefined); else assert.ok(from && ids.includes(from.slice(7)), `${f.fase}: --from`);
    assert.ok(c.find((a) => a.startsWith('--out=')).includes('.tmp-qa/'), 'de uitvoer staat binnen de werkboom (.tmp-qa)');
  }
  assert.ok(D.commando(plan[0], { mens: true }).includes('--mens'));
});
t('de Samen-variant noemt alleen een suite als het blok alleen missies van die suite speelt', () => {
  for (const f of plan) {
    if (f.samen.suite) assert.ok(f.missies.length > 0 && f.missies.every((m) => D.VERHAAL_SUITE.includes(m)), `${f.fase}: ${f.missies}`);
    else assert.ok(/nog geen/.test(f.samen.dekking), `${f.fase}: zegt niet dat er geen suite is`);
    assert.ok(f.samen.controle.length >= 3 && f.samen.gasten >= 1);
  }
  const suite = new Set(); for (const f of plan) if (f.samen.suite) suite.add(f.samen.suite);
  assert.deepEqual([...suite], ['verhaal']);
  assert.ok(plan.some((f) => f.samen.suite) && plan.some((f) => !f.samen.suite), 'de dekking is deels: sommige fasen hebben er nog geen');
  // de suite bestaat echt in de testbank
  assert.ok(/verhaal/.test(fs.readFileSync(new URL('./coop/testbank.mjs', import.meta.url), 'utf8').slice(0, 4000)));
});
t('elke mijlpaal (hoofdstuk 1 tot 16) valt in precies één blok', () => {
  const mp = plan.filter((f) => f.mijlpaal);
  const per = new Map(); for (const f of mp) per.set(f.mijlpaal.stap, (per.get(f.mijlpaal.stap) || 0) + 1);
  for (const [stap, k] of per) assert.equal(k, 1, `${stap} staat in ${k} blokken`);
  assert.ok(per.size >= 14, `${per.size} mijlpalen in het plan`);
});
t('vergelijk() zet de gemeten speeltijd per stap naast de tabel', () => {
  const f = plan[0];
  const ev = [{ t: 0, stap: 'M00' }, { t: 5 * 60, stap: 'h1x-flat' }, { t: 13 * 60, stap: 'h1-vismarkt' }, { t: 14 * 60, kind: 'ruis' }];
  const r = D.vergelijk(f, ev, table);
  assert.deepEqual(r.rijen.map((x) => x.id), ['M00', 'h1x-flat', 'h1-vismarkt']);
  assert.equal(r.rijen[0].gemeten, 5);
  assert.equal(r.rijen[1].gemeten, 8);
  assert.equal(r.rijen[2].gemeten, 1);
  assert.equal(r.rijen[0].tabel, table.M00.typ);
  assert.ok(Math.abs(r.rijen[0].factor - 5 / table.M00.typ) < 0.01);
  assert.equal(r.totaal.gemeten, 14);
});
t('blokken() splitst nooit midden in een stap en laat een lege lijst leeg', () => {
  const tab = { a: { typ: 50 }, b: { typ: 50 }, c: { typ: 200 }, d: { typ: 10 } };
  assert.deepEqual(D.blokken(['a', 'b', 'c', 'd'], tab, 80), [['a'], ['b'], ['c'], ['d']]);
  assert.deepEqual(D.blokken(['a', 'd'], tab, 80), [['a', 'd']]);
  assert.deepEqual(D.blokken([], tab), []);
});

console.log(`doorloop_plan_test: ${n - fails}/${n} ok (${plan.length} blokken)`);
process.exit(fails ? 1 : 0);
