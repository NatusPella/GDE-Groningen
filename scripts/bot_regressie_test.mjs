// De regressieset van de spelbot (QA 13-12), zonder Electron:  node scripts/bot_regressie_test.mjs
// De set zelf (routes, bijbanen die bestaan, stappen die bestaan), het oordeel per route op nagemaakte events (de borging plus de
// invarianten en de stappenteller), het paginascript (ontleedbaar, met de wacht en het slot) en de argumenten voor run.mjs.
// Niet gedekt: een echte run in het spel (die vraagt een gestagede build en een Electron).
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { leesSet, keurRoute, regelVan, rapportMarkdown, paginaVoor, botArgs, grenzenVan, WACHT, SLOT } from './bot/regressie.mjs';
import { keurBorging, GRENZEN } from './bot/borging_keur.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
let n = 0, fails = 0;
const ok = (name, fn) => { n++; try { fn(); } catch (e) { fails++; console.log(`FAIL ${name}: ${e.message}`); } };

const set = leesSet();
const route = (id) => set.routes.find((r) => r.id === id);
const stap = (id, event, outcome) => ({ type: 'step', event, id, ...(outcome ? { outcome } : {}) });
const fps = { type: 'fps-hist', h: [[16, 900], [17, 80]], n: 980 };
const ronde = (id) => ({ type: 'bijbaan-ronde', id, gestart: true, geldWinst: 22, herstart: true });
const schoon = { type: 'invarianten', checks: 400, lijst: [] };

ok('de set: drie routes met een eigen id, een vast zaad en bijbanen en stappen die in het spel bestaan', () => {
  assert.deepEqual(set.routes.map((r) => r.id), ['opening', 'bijbanen', 'halfuur']);
  const arc = ['storyarc_nieuw.js', 'storysteps.js', 'first_days_data.js'].map((f) => fs.readFileSync(path.join(ROOT, 'game/js', f), 'utf8')).join(' ');
  for (const r of set.routes) {
    assert.ok(Number.isInteger(r.seed), r.id + ' zaad');
    for (const b of r.bijbaan) assert.ok(fs.readFileSync(path.join(ROOT, `game/js/sidejob_${b}.js`), 'utf8').includes(`id: '${b}'`), `bijbaan ${b}`);
    for (const m of [...r.missies, ...(r.tot ? [r.tot] : [])]) assert.ok(arc.includes(`'${m}'`), `stap ${m}`);
    assert.ok(r.opTijd || r.tot, r.id + ' stopt op een stap of op tijd');
  }
  assert.deepEqual({ ...grenzenVan(route('opening')), id: 0, titel: 0, maxInvariantFouten: 0 }, { ...GRENZEN, bijbaan: ['verhuizing'], id: 0, titel: 0, maxInvariantFouten: 0 }, 'opening = de borging');
  assert.ok(set.routes.reduce((t, r) => t + r.bijbaan.length, 0) >= 5 && route('halfuur').maxGameS === 1800);
});

const opening = () => [stap('M01', 'begin'), stap('M01', 'end', 'klaar'), stap('N1', 'begin'), fps, { type: 'einde', result: 'KLAAR', gameS: 600 }, ronde('verhuizing'), { type: 'vrij-rijden', s: 120, afstand: 900 }, schoon];
const res = { result: 'KLAAR', reason: 'tot stap N1', gameSeconds: 600, wallSeconds: 800 };
ok('opening: ja met de getallen van de borging plus stappen en invarianten', () => {
  const k = keurRoute(route('opening'), { events: opening(), result: res });
  assert.equal(k.ok, true, k.redenen.join('; '));
  assert.equal(k.getallen.stappen, 1); assert.equal(k.getallen.invariantChecks, 400); assert.equal(k.getallen.invariantFouten, 0);
  assert.equal(k.getallen.missies, keurBorging({ events: opening(), result: res }).getallen.missies);
  assert.match(regelVan(k), /^opening: JA; missies 1, .*invarianten 0 fout en 0 let op \(400 keer gekeurd\)$/);
});
ok('een geschonden invariant (fout) is NEE; een waarschuwing is een melding; geen wacht is NEE', () => {
  const metFout = [...opening().slice(0, -1), { type: 'invariant', id: 'nan-speler', ernst: 'fout', tekst: 'x is NaN' }, { type: 'invarianten', checks: 300, lijst: [{ id: 'nan-speler', ernst: 'fout', n: 3 }, { id: 'geld-sprong', ernst: 'waarschuwing', n: 1 }] }];
  const k = keurRoute(route('opening'), { events: metFout, result: res });
  assert.equal(k.ok, false); assert.deepEqual(k.redenen, ['invarianten: nan-speler']); assert.deepEqual(k.meldingen, ['invarianten, let op: geld-sprong']);
  assert.match(keurRoute(route('opening'), { events: opening().slice(0, -1), result: res }).redenen.join(), /de wacht heeft niets gekeurd/);
  assert.match(keurRoute(route('opening'), { events: [...opening().slice(0, -1), { type: 'invarianten', checks: 0, lijst: [], fout: 'de wacht draaide niet' }], result: res }).redenen.join(), /de wacht draaide niet/);
});
ok('bijbanen: alle vier de rondes moeten slagen; een ontbrekende of mislukte ronde is NEE met de naam erbij', () => {
  const r = route('bijbanen');
  const ev = (weg) => [fps, { type: 'einde', result: 'KLAAR', reason: 'tot stap ' + r.tot, gameS: 5 }, ...r.bijbaan.filter((b) => b !== weg).map(ronde), schoon];
  const uit = { result: 'KLAAR', reason: 'tot stap ' + r.tot, gameSeconds: 5, wallSeconds: 200 };
  const k = keurRoute(r, { events: ev(), result: uit });
  assert.equal(k.ok, true, k.redenen.join('; ')); assert.equal(k.getallen.bijbaan, 1); assert.equal(k.getallen.vrijRijdenM, null);
  assert.deepEqual(keurRoute(r, { events: ev('taxi'), result: uit }).redenen, ['bijbaan taxi: niet gespeeld']);
  const mis = keurRoute(r, { events: [...ev('vracht'), { ...ronde('vracht'), geldWinst: 0 }], result: uit });
  assert.equal(mis.getallen.bijbaan, 0); assert.match(mis.redenen[0], /^bijbaan vracht: gestart true, geld \+0/);
});
ok('halfuur stopt op de klok: geen stap nodig, de stappen worden geteld en met een ondergrens gekeurd', () => {
  const r = route('halfuur');
  const ev = [stap('M01', 'begin'), stap('M01', 'end', 'klaar'), stap('N1', 'begin'), stap('N1', 'end', 'klaar'), stap('N3', 'begin'), fps, { type: 'einde', result: 'TIJD', gameS: 1805 }, ronde('verhuizing'), { type: 'vrij-rijden', s: 120, afstand: 900 }, schoon];
  const uit = { result: 'TIJD', reason: 'max speltijd', gameSeconds: 1805, wallSeconds: 2100 };
  const k = keurRoute(r, { events: ev, result: uit });
  assert.equal(k.ok, true, k.redenen.join('; ')); assert.equal(k.getallen.stappen, 2);
  assert.match(k.meldingen.join(), /2 stappen gehaald \(nog geen ondergrens/);
  assert.deepEqual(keurRoute({ ...r, minStappen: 3 }, { events: ev, result: uit }).redenen, ['2 stappen gehaald < 3']);
  assert.equal(keurRoute({ ...r, minStappen: 2 }, { events: ev, result: uit }).ok, true);
  assert.match(keurRoute(r, { events: ev.filter((e) => e.id !== 'M01'), result: uit }).redenen.join(), /M01 niet gehaald/);
});
ok('het paginascript is ontleedbaar en bevat de wacht, de bot, elke bijbaan en het slot; run.mjs krijgt de goede vlaggen', () => {
  for (const r of set.routes) {
    const p = paginaVoor(r);
    new Function('return (async () => {' + p + '\n})');
    assert.ok(p.includes(WACHT) && p.includes(SLOT) && p.indexOf(WACHT) < p.indexOf('__borgingBot') && p.indexOf(SLOT) > p.lastIndexOf('bijbaan-ronde'));
    for (const b of r.bijbaan) assert.ok(p.includes(`r = { id: "${b}" }`), b);
    assert.equal(/vrij-rijden/.test(p), r.vrijRijdenS > 0, r.id + ' vrij rijden');
  }
  const a = botArgs(route('opening'), 'uit', 'p.js').slice(1);
  assert.deepEqual(a, ['--out=uit', '--seed=7', `--max-wall=${GRENZEN.maxWallS}`, '--invuln', '--shots=40', '--page=p.js', '--until=N1', `--max-game=${GRENZEN.maxGameS + 300}`]);
  const h = botArgs(route('halfuur'), 'uit', 'p.js');
  assert.ok(h.includes('--max-game=1800') && !h.some((x) => x.startsWith('--until')));
  assert.match(WACHT, /\/js\/invariantpanel\.js/); assert.doesNotMatch(WACHT + SLOT, /localStorage/);
});
ok('het rapport noemt per route ja of nee met de redenen', () => {
  const md = rapportMarkdown([keurRoute(route('opening'), { events: opening(), result: res }), keurRoute(route('opening'), { events: opening().slice(0, -1), result: res })]);
  assert.match(md, /1 van 2 routes ja/); assert.match(md, /- NEE: invarianten: de wacht heeft niets gekeurd/);
});

console.log(`${n - fails}/${n} bot_regressie`);
process.exit(fails ? 1 : 0);
