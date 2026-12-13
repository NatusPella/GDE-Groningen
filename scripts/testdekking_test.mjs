// Testdekking per systeem en de testgraaf (QA 13-12):  node scripts/testdekking_test.mjs
// 1. de graaf op een nepboom: direct, indirect, alleen tekst en geen; welke tests een wijziging raken, de dichtstbijzijnde eerst;
// 2. het rapport, de systeemkeuze en de ratel (een nieuwe module zonder test is rood, de basislijn mag alleen korter);
// 3. de echte repo: de ratel is groen, en de tests van deze QA-ronde worden bij hun module gevonden.
import assert from 'node:assert/strict';
import path from 'node:path';
import { leesVerwijzingen, bouwGraaf, dekking, testsVoor, bereik } from './lib/testgraaf.mjs';
import { rapport, rapportMarkdown, ratel, systeemKiezer, ROOT, BASIS } from './testdekking.mjs';
import fs from 'node:fs';
import os from 'node:os';

let n = 0, fails = 0;
const ok = (name, fn) => { n++; try { fn(); } catch (e) { fails++; console.log(`FAIL ${name}: ${e.message}`); } };

ok('imports en tekstverwijzingen uit een bron', () => {
  const v = leesVerwijzingen(`import a from './a.js';\nimport { b,\n c } from "../game/js/b.js";\nexport * from './d.js';\nconst m = await import('../game/js/c.js');\nimport './e.mjs';\nfs.readFileSync('game/js/tekst.js'); const s = 'geen bestand'; imp('coopnet.js');`);
  assert.deepEqual(v.imports.sort(), ['../game/js/b.js', '../game/js/c.js', './a.js', './d.js', './e.mjs']);
  assert.deepEqual(v.teksten.sort(), ['coopnet.js', 'game/js/tekst.js']);
});

// een nepboom: a (direct), b (indirect via a), c (alleen tekst), d (geen), e (via een hulpscript direct), sub/f (via imp('f.js'))
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'gde-dekking-'));
const zet = (rel, src) => { const f = path.join(dir, rel); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, src); };
zet('game/js/a.js', `import { b } from './b.js'; export const a = b;`);
zet('game/js/b.js', `export const b = 1;`);
zet('game/js/c.js', `export const c = 1;`);
zet('game/js/d.js', `export const d = 1;`);
zet('game/js/e.js', `import './b.js'; export const e = 1;`);
zet('game/js/sub/f.js', `export const f = 1;`);
zet('scripts/a_test.mjs', `import { a } from '../game/js/a.js';`);
zet('scripts/c_test.mjs', `import fs from 'node:fs'; const src = fs.readFileSync(new URL('../game/js/c.js', import.meta.url), 'utf8');`);
zet('scripts/lib/hulp.mjs', `export const E = await import('../../game/js/e.js');`);
zet('scripts/e_test.mjs', `import { E } from './lib/hulp.mjs';`);
zet('scripts/coop/f_test.mjs', `const imp = (f) => import('../../game/js/' + f); await imp('f.js');`);
try {
  const g = bouwGraaf(dir);
  ok('de graaf vindt modules, tests en hun soorten dekking', () => {
    assert.deepEqual(g.modules.sort(), ['game/js/a.js', 'game/js/b.js', 'game/js/c.js', 'game/js/d.js', 'game/js/e.js', 'game/js/sub/f.js']);
    assert.equal(g.tests.length, 4);
    const d = dekking(g);
    assert.deepEqual(Object.fromEntries([...d].map(([m, x]) => [m.replace('game/js/', ''), x.soort])), { 'a.js': 'direct', 'b.js': 'indirect', 'c.js': 'tekst', 'd.js': 'geen', 'e.js': 'direct', 'sub/f.js': 'tekst' });
    assert.equal(d.get('game/js/a.js').voorbeeld, 'scripts/a_test.mjs');
    assert.deepEqual([...bereik(g, ['scripts/a_test.mjs'])], [['scripts/a_test.mjs', 0], ['game/js/a.js', 1], ['game/js/b.js', 2]]);
  });
  ok('welke tests raken een wijziging: de test zelf, direct, via een module, via een hulpscript en als tekst', () => {
    const kort = (l) => l.map((t) => `${t.afstand}:${path.posix.basename(t.test)}`);
    assert.deepEqual(kort(testsVoor(g, ['game/js/b.js'])), ['2:a_test.mjs', '3:e_test.mjs']);
    assert.deepEqual(kort(testsVoor(g, ['game/js/a.js', 'scripts/e_test.mjs'])), ['0:e_test.mjs', '1:a_test.mjs']);
    assert.deepEqual(kort(testsVoor(g, ['scripts/lib/hulp.mjs'])), ['1:e_test.mjs']);
    assert.deepEqual(kort(testsVoor(g, ['game/js/c.js'])), ['99:c_test.mjs']);
    assert.deepEqual(testsVoor(g, ['game/js/d.js']), []);
  });
  ok('het rapport telt per systeem en noemt de modules zonder gedragstest', () => {
    const kies = systeemKiezer(dir, { specs: ['wereld'], regels: [['letters', '^[ab]\\.js$']] }, (naam) => (naam === 'wereld' ? 'De kaart staat in `game/js/c.js` en sub/f.js.' : ''));
    assert.equal(kies('game/js/a.js'), 'letters'); assert.equal(kies('game/js/c.js'), 'wereld'); assert.equal(kies('game/js/sub/f.js'), 'wereld'); assert.equal(kies('game/js/d.js'), 'overig');
    const r = rapport(dekking(g), kies);
    assert.deepEqual(r.totaal, { modules: 6, direct: 2, indirect: 1, tekst: 2, geen: 1 });
    assert.deepEqual(r.zonder.map((z) => `${z.module.replace('game/js/', '')}:${z.soort}:${z.systeem}`), ['c.js:tekst:wereld', 'd.js:geen:overig', 'sub/f.js:tekst:wereld']);
    assert.equal(r.systemen[0].naam, 'wereld', 'het slechtst gedekte systeem staat bovenaan');
    const md = rapportMarkdown(r);
    assert.match(md, /6 modules in game\/js: 2 direct/); assert.match(md, /\*\*wereld\*\* \(2\): `c\.js`, `sub\/f\.js`/);
  });
  ok('de ratel: nieuw zonder test is rood, uit de basislijn verdwenen is een hint', () => {
    const r = rapport(dekking(g), () => 'x');
    assert.deepEqual(ratel(r, { zonder: ['game/js/c.js', 'game/js/d.js', 'game/js/sub/f.js'] }), { nieuw: [], weg: [] });
    assert.deepEqual(ratel(r, { zonder: ['game/js/c.js', 'game/js/oud.js'] }), { nieuw: ['game/js/d.js', 'game/js/sub/f.js'], weg: ['game/js/oud.js'] });
    assert.deepEqual(ratel(r, null).nieuw.length, 3);
  });
} finally { fs.rmSync(dir, { recursive: true, force: true }); }

// ---------------------------------------------------------------- de echte repo
const echt = bouwGraaf(ROOT);
const dek = dekking(echt);
ok('de echte repo: de ratel is groen (geen nieuwe module zonder test)', () => {
  const x = ratel(rapport(dek, systeemKiezer()), JSON.parse(fs.readFileSync(BASIS, 'utf8')));
  assert.deepEqual(x.nieuw, [], 'schrijf een test voor deze modules, of draai node scripts/testdekking.mjs --write met een reden in het issue');
});
ok('de echte repo: de graaf is niet leeg en de bekende koppels kloppen', () => {
  assert.ok(echt.modules.length > 1500 && echt.tests.length > 1500, `${echt.modules.length} modules, ${echt.tests.length} tests`);
  for (const [m, t] of [['game/js/invariantswatch.js', 'scripts/toestand_fuzz_test.mjs'], ['game/js/runsummary.js', 'scripts/runsummary_test.mjs'], ['game/js/invariantpanel.js', 'scripts/invariantpanel_test.mjs'], ['game/js/busy.js', 'scripts/busy_test.mjs']]) {
    assert.equal(dek.get(m).soort, 'direct', m);
    assert.ok(testsVoor(echt, [m]).some((x) => x.test === t && x.afstand === 1), `${t} hoort bij ${m}`);
  }
  assert.equal(dek.get('game/js/main.js').soort, 'tekst', 'main.js wordt door geen test geladen, alleen gelezen');
});

console.log(`${n - fails}/${n} testdekking`);
process.exit(fails ? 1 : 0);
