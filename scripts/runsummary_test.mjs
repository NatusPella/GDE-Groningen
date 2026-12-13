// Run-samenvatting en de regels van de invarianten-overlay (QA 13-12):  node scripts/runsummary_test.mjs
// Het pure model van game/js/runsummary.js: oordeel, sleutel (alleen iets nieuws geeft een nieuwe regel), Markdown en de regels
// van het paneel. De koppeling aan de pagina (initRunSummary, invariantoverlay.js) is niet in beeld bekeken door deze test.
import assert from 'node:assert/strict';
import { buildRunSummary, summaryVerdict, summaryKey, summaryMarkdown, overlayLines, initRunSummary } from '../game/js/runsummary.js';
import { createInvariantWatch } from '../game/js/invariants.js';
import { createFrameGuard } from '../game/js/framesafe.js';

let n = 0, fails = 0;
const ok = (name, fn) => { n++; try { fn(); } catch (e) { fails++; console.log(`FAIL ${name}: ${e.message}`); } };
const fout = { level: 'error', msg: 'TypeError: x is undefined', stack: 'TypeError: x\n    at updateRadio (radio.js:12:3)', count: 3, step: 'M04' };
const waarsch = { level: 'warn', msg: 'traag', stack: '', count: 1 };

ok('een lege run is schoon', () => {
  const s = buildRunSummary({ versie: '0.73.0', seconden: 61.4 });
  assert.equal(s.oordeel, 'schoon'); assert.equal(s.seconden, 61); assert.equal(s.fouten.length, 0);
  assert.match(summaryMarkdown(s), /SCHOON/); assert.match(summaryMarkdown(s), /1 min 1 s/);
});
ok('een fout, een falend systeem of een gebroken invariant maakt het oordeel fout; alleen waarschuwingen is let-op', () => {
  assert.equal(buildRunSummary({ errors: [fout] }).oordeel, 'fout');
  assert.equal(buildRunSummary({ errors: [waarsch] }).oordeel, 'let-op');
  const g = createFrameGuard(); g.fail('updateHud', new Error('boem'));
  assert.equal(buildRunSummary({ guard: g.snapshot() }).oordeel, 'fout');
  const w = createInvariantWatch(); w.check({ money: NaN }, {}, 1);
  const s = buildRunSummary({ inv: w.totals() });
  assert.equal(s.oordeel, 'fout'); assert.equal(s.invarianten[0].id, 'nan-geld'); assert.equal(s.keuringen, 1);
  const w2 = createInvariantWatch(); const wereld = { money: 1, cameraOverride: {} }; for (let i = 0; i < 30; i++) w2.check(wereld, {}, 1);
  assert.equal(summaryVerdict(buildRunSummary({ inv: w2.totals() })), 'let-op');
});
ok('de samenvatting noemt de fout met aantal, stap en plek', () => {
  const s = buildRunSummary({ errors: [fout, waarsch] });
  assert.deepEqual(s.fouten[0], { tekst: 'TypeError: x is undefined', n: 3, stap: 'M04', plek: 'at updateRadio (radio.js:12:3)' });
  assert.equal(s.waarschuwingen, 1);
  const md = summaryMarkdown(s);
  assert.match(md, /3x TypeError: x is undefined \(stap M04\)/); assert.match(md, /updateRadio/);
});
ok('de sleutel verandert bij iets nieuws, niet door de klok of een hogere teller', () => {
  const a = buildRunSummary({ seconden: 10, errors: [{ ...fout, count: 2 }] }), b = buildRunSummary({ seconden: 500, errors: [{ ...fout, count: 90 }] });
  assert.equal(summaryKey(a), summaryKey(b));
  assert.notEqual(summaryKey(a), summaryKey(buildRunSummary({ errors: [fout, { ...fout, msg: 'andere fout' }] })));
  assert.notEqual(summaryKey(buildRunSummary({})), summaryKey(a));
});
ok('initRunSummary schrijft alleen een regel als er iets nieuws is', () => {
  const regels = []; const log = console.log; console.log = (t) => regels.push(String(t));
  try {
    const errors = [];
    const r = initRunSummary({}, { versie: 'x', getErrors: () => errors, guard: createFrameGuard(), watch: createInvariantWatch(), staat: () => ({ x: 1 }) });
    r.tick(); r.tick(); r.tick();
    assert.equal(regels.length, 1, 'de eerste keer en daarna niets');
    errors.push(fout); r.tick(); r.tick();
    assert.equal(regels.length, 2);
    assert.ok(regels[1].startsWith('[run-samenvatting] ')); assert.equal(JSON.parse(regels[1].slice(19)).oordeel, 'fout');
  } finally { console.log = log; }
});
ok('de regels van het paneel: nu geschonden, eerder gezien, en niets als alles klopt', () => {
  const w = createInvariantWatch();
  assert.equal(overlayLines([], w.totals())[0], 'Nu geschonden: niets');
  const nu = w.check({ money: NaN, wanted: 9 }, {}, 1);
  const r1 = overlayLines(nu, w.totals());
  assert.equal(r1[0], 'Nu geschonden: 2'); assert.ok(r1.some((l) => /^FOUT {2}nan-geld/.test(l)));
  const later = w.check({ money: 5, wanted: 0 }, {}, 1);
  const r2 = overlayLines(later, w.totals());
  assert.equal(r2[0], 'Nu geschonden: niets'); assert.ok(r2.includes('Eerder in deze run:')); assert.ok(r2.some((l) => /nan-geld: 1x/.test(l)));
});

console.log(`${n - fails}/${n} runsummary`);
process.exit(fails ? 1 : 0);
