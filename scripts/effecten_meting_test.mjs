// De meetvoorbereiding van dampkring, wolkenschaduw en boomwind: de commando's, het lezen van de ab.mjs-uitvoer en het budgetoordeel,
// plus dat de uitzetters en de tellers echt bestaan (de meting zou anders niets meten).   node scripts/effecten_meting_test.mjs
// Mutatiebewijs (#1298, 19-12): een plan zonder de uitzetter, een oordeel dat 'goed' zegt zonder meting en een verschil met het verkeerde teken falen elk.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { EFFECTEN, BUDGET_MS, planCommando, leesAbUitvoer, tabelRegel, oordeel } from './perf/effecten_meting.mjs';
import { perfOff } from '../game/js/devflags.js';

let n = 0;
const t = (naam, f) => { f(); n++; };
const ab = `route a7, 5 rondes naast elkaar; mcpu = CPU-tijd van de hoofdthread per frame (ms), mediaan over de rondes
variant             mcpu      avg      p50    cpu50    calls   gpuThr   frames
aan                 6.10     6.40     6.00     5.90      900        -      600
uit                 5.80     6.00     5.70     5.60      890        -      610
mcpu per ronde: aan [6.1, 6.2, 6.0, 6.1, 6.1]  uit [5.8, 5.9, 5.7, 5.8, 5.8]
uit min aan: per ronde -0.3, -0.3, -0.3, -0.3, -0.3 ms; mediaan -0.3 ms (-4.9%); sneller in 5 van 5
`;
t('het plan zet precies dit ene effect uit, naast de standaardstand', () => {
  assert.deepEqual(EFFECTEN.map((e) => e.naam), ['atmo', 'wolkschaduw', 'boomwind']);
  for (const e of EFFECTEN) {
    const c = planCommando(e.naam, { route: 'a7', rondes: 5 });
    assert.ok(c.includes(`"uit=--url-flags=perfoff=${e.naam === 'wolkschaduw' ? 'wolkschaduw' : e.naam}"`) && c.includes('"aan="') && c.includes('ab.mjs'), c);
    assert.ok(!EFFECTEN.filter((x) => x !== e).some((x) => c.includes(x.uit)), 'de variant uit raakt alleen dit effect');
  }
  assert.throws(() => planCommando('onzin'));
});
t('de uitzetters en tellers bestaan in de game (anders meet de meting niets)', () => {
  const src = (f) => fs.readFileSync(new URL('../game/js/' + f, import.meta.url), 'utf8'); // bedrading: bewust bronscan (THREE-kant draait niet in node)
  assert.ok(src('atmosphere3d.js').includes("perfOff('atmo')") && src('atmosphere3d.js').includes("perfOff('wolkschaduw')") && src('treewind3d.js').includes("perfOff('boomwind')"));
  assert.ok(src('atmosphere3d.js').includes('window.__gdeEffecten = effectStand'), 'de tellers zijn voor de meetpagina te lezen');
  assert.equal(typeof perfOff, 'function'); assert.equal(perfOff('atmo'), false, 'standaard staat alles aan');
});
t('de uitvoer van ab.mjs wordt gelezen; het verschil is aan min uit', () => {
  const m = leesAbUitvoer(ab);
  assert.deepEqual(m, { aan: 6.1, uit: 5.8, verschil: -0.3, pct: -4.9, rondes: 5 });
  assert.equal(leesAbUitvoer('rommel'), null); assert.equal(leesAbUitvoer(''), null);
  assert.equal(tabelRegel('Dampkring', 'Hoog', m), '| Dampkring | Hoog | 5.80 | 6.10 | 0.30 ms (5 rondes) |');
  assert.match(tabelRegel('Boomwind', 'Hoog', null), /niet gemeten/);
});
t('het oordeel: onbekend zolang iets ontbreekt, anders samen tegen 0,5 ms', () => {
  const m = (v) => ({ aan: 1 + v, uit: 1, verschil: -v, pct: 0, rondes: 5 });
  assert.equal(oordeel({ atmo: m(0.1), wolkschaduw: null, boomwind: m(0.1) }).staat, 'onbekend');
  assert.equal(oordeel({}).staat, 'onbekend');
  assert.equal(oordeel({ atmo: m(0.1), wolkschaduw: m(0.2), boomwind: m(0.1) }).staat, 'binnen budget');
  const boven = oordeel({ atmo: m(0.3), wolkschaduw: m(0.3), boomwind: m(0.1) });
  assert.equal(boven.staat, 'boven budget'); assert.equal(boven.totaal, 0.7); assert.match(boven.tekst, /wolkenschaduw alleen op Hoog/);
  assert.equal(BUDGET_MS, 0.5);
});
console.log(`effecten_meting_test: ${n}/${n} ok`);
