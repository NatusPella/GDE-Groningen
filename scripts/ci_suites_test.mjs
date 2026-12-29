// De kleine suite en de nachtsuite (QA 13-12):  node scripts/ci_suites_test.mjs
// De pure delen (welke tests in welke volgorde, het oordeel, het zaad van de nacht, wat rood mag zijn) en de twee workflows
// tegen het beleid van docs/ACTIONS.md: weinig jobs, alleen Linux, een nieuwe push annuleert de vorige, artifacts 7 dagen,
// geen geheimen, de kleine suite niet waar de volledige al draait, en een meting die niet rood wordt.
// Niet gedekt: een echte run op Actions.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { kiesTests, status, samenvatting, leesPlan } from './ci/kleine_suite.mjs';
import { zaadVan, taken, oordeel, kernRegels } from './ci/nacht.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const lees = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8').split(String.fromCharCode(13)).join('');
let n = 0, fails = 0;
const ok = (name, fn) => { n++; try { fn(); } catch (e) { fails++; console.log(`FAIL ${name}: ${e.message}`); } };

ok('kleine suite: eerst de kern, dan wat de wijziging raakt op afstand, zonder dubbelen en zonder de zware tests', () => {
  const geraakt = [{ test: 'scripts/b_test.mjs', afstand: 0, via: 'scripts/b_test.mjs' }, { test: 'scripts/kern_test.mjs', afstand: 1, via: 'game/js/x.js' }, { test: 'scripts/c_test.mjs', afstand: 1, via: 'game/js/x.js' }, { test: 'scripts/zwaar_test.mjs', afstand: 1, via: 'game/js/x.js' }, { test: 'scripts/d_test.mjs', afstand: 99, via: 'game/js/main.js' }];
  const t = kiesTests(['scripts/kern_test.mjs'], geraakt, { uitgesloten: new Set(['zwaar_test.mjs']) });
  assert.deepEqual(t.map((x) => `${x.test.slice(8)}|${x.reden}`), ['kern_test.mjs|kern', 'b_test.mjs|gewijzigd', 'c_test.mjs|afstand 1 tot game/js/x.js', 'd_test.mjs|leest game/js/main.js']);
  assert.equal(kiesTests(['k'], geraakt, { max: 2 }).length, 2);
});
ok('kleine suite: het oordeel is dat van run_tests, en wat niet draaide telt apart (nooit stil groen)', () => {
  assert.equal(status({ code: 0, out: '3/3 ok' }), 'PASS'); assert.equal(status({ code: 0, out: 'SKIP needs-world' }), 'SKIP');
  assert.equal(status({ code: 1, out: '' }), 'FAIL'); assert.equal(status({ code: null, timedOut: true }), 'TIMEOUT');
  assert.equal(status({ code: 3, out: 'niets te toetsen: de diff bevat geen toegevoegde regels.' }), 'SKIP'); assert.equal(status({ code: 3, out: '' }), 'FAIL');
  assert.deepEqual(samenvatting([{ status: 'PASS' }, { status: 'SKIP' }, { status: 'NIET GEDRAAID' }]), { pass: 1, fail: 0, timeout: 0, skip: 1, nietGedraaid: 1, rood: false });
  assert.equal(samenvatting([{ status: 'PASS' }, { status: 'TIMEOUT' }]).rood, true);
});
ok('kleine suite: het plan noemt alleen bestanden die bestaan, met de toestands-fuzz in de kern', () => {
  const plan = leesPlan();
  for (const t of plan.kern) assert.ok(fs.existsSync(path.join(ROOT, t)), t);
  for (const p of plan.poorten) assert.ok(fs.existsSync(path.join(ROOT, p.args[0])), p.args[0]);
  assert.ok(plan.kern.includes('scripts/toestand_fuzz_test.mjs') && plan.kern.length <= 15);
});
ok('nacht: elke nacht een ander zaad dat terug te vinden is; de taken; een bevinding is niet rood', () => {
  assert.equal(zaadVan('', '17'), 17000); assert.equal(zaadVan('123', '17'), 123); assert.equal(zaadVan('', ''), 1); assert.equal(zaadVan('x', '3'), 3000);
  const f = taken('fuzz', { zaad: 17000, uit: 'r' });
  assert.deepEqual(f.map((t) => t.naam), ['fuzz solo', 'fuzz samen']); assert.ok(f[0].args.includes('--seed=17000') && f[0].args.includes('--runs=400'));
  assert.ok(taken('flaky', {})[0].args.includes('--n=5')); assert.ok(taken('dekking', {})[0].args.includes('--check'));
  for (const taak of ['fuzz', 'flaky', 'dekking']) { for (const t of taken(taak, {})) assert.ok(fs.existsSync(path.join(ROOT, t.args[0])), t.args[0]); assert.ok(taken(taak, {}).reduce((s, t) => s + t.minuten, 0) <= 45, taak + ' past in de job'); }
  assert.throws(() => taken('iets', {}));
  assert.equal(oordeel({ code: 0 }), 'schoon'); assert.equal(oordeel({ code: 1 }), 'bevinding'); assert.equal(oordeel({ code: 2 }), 'kapot'); assert.equal(oordeel({ code: null, timedOut: true }), 'kapot');
  assert.deepEqual(kernRegels('solo: 5 runs\nrun 1 ok\n  NIEUW zaad 7: nan-speler\nbereikt: film (5)'), ['solo: 5 runs', 'NIEUW zaad 7: nan-speler', 'bereikt: film (5)']);
});

const klein = lees('.github/workflows/klein.yml'), nacht = lees('.github/workflows/nacht.yml');
ok('workflows: alleen Linux, leesrechten, geen geheimen, een eigen concurrency-groep, artifacts 7 dagen, een tijdslimiet', () => {
  for (const [naam, y] of [['klein', klein], ['nacht', nacht]]) {
    assert.doesNotMatch(y, /\t/, naam + ': geen tabs');
    assert.deepEqual([...y.matchAll(/runs-on: (.+)/g)].map((m) => m[1]), ['ubuntu-latest'], naam);
    assert.match(y, /^permissions:\n {2}contents: read\n/m, naam); assert.doesNotMatch(y, /secrets\./, naam);
    assert.match(y, new RegExp(`concurrency:\\n {2}group: ${naam}-\\$\\{\\{ github\\.ref \\}\\}\\n {2}cancel-in-progress: true`), naam);
    assert.match(y, /retention-days: 7/, naam); assert.match(y, /timeout-minutes: \d+/, naam);
    for (const l of y.split('\n')) if (/^ +(node|echo|mkdir|gh) /.test(l) && l.includes('${{ inputs.')) assert.fail(`${naam}: invoer rechtstreeks in een run-regel: ${l.trim()}`);
  }
});
ok('klein.yml: bij elke push, behalve waar de volledige suite hoort te draaien; één job; onder de tien minuten begroot', () => {
  assert.match(klein, /on:\n {2}push:\n {4}branches-ignore: \[main, 'ci\/integratie', 'ci\/release-proef', 'ci\/zware-audits', 'godot\/\*\*'\]/);
  assert.doesNotMatch(klein, /matrix:/); assert.equal((klein.match(/^ {2}[a-z]+:\n {4}name:/gm) || []).length, 1);
  const budget = Number(klein.match(/kleine_suite\.mjs --budget=(\d+)/)[1]), limiet = Number(klein.match(/timeout-minutes: (\d+)/)[1]);
  assert.ok(budget <= 360, 'budget'); assert.ok(limiet <= 15, 'limiet');
});
ok('nacht.yml: drie taken, niet in een fork, het rooster uit tot de eigenaar het aanzet, en geen rode run door een meting', () => {
  assert.match(nacht, /taak: \[fuzz, flaky, dekking\]/); assert.match(nacht, /if: github.actor == github.repository_owner && github.repository_owner == 'NatusPella'/);
  assert.match(nacht, /^ {2}# schedule:/m); assert.doesNotMatch(nacht, /^ {2}schedule:/m, 'besluit 20-10: geen geplande nachtrun zonder akkoord');
  assert.match(nacht, /workflow_dispatch:/); assert.match(nacht, /node scripts\/ci\/nacht\.mjs --taak="\$TAAK"/);
  assert.doesNotMatch(nacht, /continue-on-error/, 'de taak zelf beslist: exit 0 bij een bevinding, 2 bij een kapot script');
});

console.log(`${n - fails}/${n} ci_suites`);
process.exit(fails ? 1 : 0);
