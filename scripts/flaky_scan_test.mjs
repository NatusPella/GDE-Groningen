// De flakiness-detector (QA 13-12):  node scripts/flaky_scan_test.mjs
// De pure delen (verdachte bron, kandidaten kiezen, uitslag, rapport) en één echte scan op drie wegwerptests in een tijdelijke map:
// een stabiele, een die om de beurt slaagt en een die altijd faalt.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { verdacht, kies, uitslag, rapportMarkdown, scan } from './flaky_scan.mjs';

let n = 0, fails = 0;
const ok = async (name, fn) => { n++; try { await fn(); } catch (e) { fails++; console.log(`FAIL ${name}: ${e.message}`); } };

await ok('de bron verraadt klok, toeval, timers en poorten; toeval met een zaad telt minder', () => {
  assert.deepEqual(verdacht('const a = 1 + 1;'), { score: 0, signalen: [] });
  const tcp = verdacht(`const s = net.createServer(); s.listen(0); setTimeout(() => {}, 100); const t = Date.now();`);
  assert.deepEqual(tcp.signalen, ['klok', 'timer', 'poort']); assert.equal(tcp.score, 8);
  assert.equal(verdacht('const x = Math.random();').score, 3);
  assert.equal(verdacht('const R = mulberry(7); Math.random();').score, 1);
});
await ok('kandidaten: gevraagd en bekend eerst, de bron alleen boven de drempel, hooguit max, redenen samengevoegd', () => {
  const k = kies({ vast: ['scripts/a_test.mjs'], bekend: ['scripts/b_test.mjs'], rapport: ['scripts/c_test.mjs', 'scripts/b_test.mjs'], diff: ['scripts/d_test.mjs'],
    bron: [{ test: 'scripts/e_test.mjs', score: 9, signalen: ['poort', 'klok'] }, { test: 'scripts/f_test.mjs', score: 3, signalen: ['toeval'] }, { test: 'scripts/d_test.mjs', score: 7, signalen: ['timer'] }] });
  assert.deepEqual(k.map((x) => x.test), ['scripts/a_test.mjs', 'scripts/b_test.mjs', 'scripts/c_test.mjs', 'scripts/d_test.mjs', 'scripts/e_test.mjs']);
  assert.deepEqual(k[1].reden, ['bekende flake', 'viel in een eerdere run']);
  assert.deepEqual(k[3].reden, ['geraakt door de wijziging', 'bron: timer']);
  assert.equal(kies({ bron: Array.from({ length: 50 }, (_, i) => ({ test: `t${i}`, score: 6 + i, signalen: ['klok'] })) }, { max: 7 }).length, 7);
});
await ok('de uitslag: stabiel, flaky, kapot en wisselend in duur', () => {
  assert.equal(uitslag([{ code: 0, ms: 100 }, { code: 0, ms: 120 }]).oordeel, 'STABIEL');
  const f = uitslag([{ code: 0, ms: 100 }, { code: 1, ms: 120 }, { code: 124, ms: 9000 }]);
  assert.equal(f.oordeel, 'FLAKY'); assert.equal(f.groen, 1); assert.equal(f.wisseltInDuur, true);
  assert.equal(uitslag([{ code: 1, ms: 5 }, { code: 1, ms: 5 }]).oordeel, 'KAPOT');
  assert.equal(uitslag([{ code: 0, ms: 2000 }, { code: 0, ms: 4900 }]).wisseltInDuur, false, 'onder de 5 s is een verschil geen signaal');
});

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'gde-flakyscan-'));
try {
  const teller = path.join(dir, 'teller.txt');
  fs.writeFileSync(path.join(dir, 'stabiel_test.mjs'), `console.log('1/1 stabiel');`);
  fs.writeFileSync(path.join(dir, 'wissel_test.mjs'), `import fs from 'node:fs';const p=${JSON.stringify(teller)};const n=fs.existsSync(p)?Number(fs.readFileSync(p,'utf8')):0;fs.writeFileSync(p,String(n+1));if(n%2){console.log('FAIL soms');process.exit(1);}console.log('goed');`);
  fs.writeFileSync(path.join(dir, 'kapot_test.mjs'), `console.log('FAIL altijd');process.exit(1);`);
  const gezien = [];
  const rijen = await scan(['stabiel_test.mjs', 'wissel_test.mjs', 'kapot_test.mjs'].map((t) => ({ test: t, reden: ['gevraagd'], score: 1 })), { n: 4, jobs: 2, timeoutS: 30, cwd: dir, meld: (r) => gezien.push(r.test) });
  await ok('een echte scan: elk van de drie tests krijgt zijn oordeel na vier runs', () => {
    const per = Object.fromEntries(rijen.map((r) => [r.test, r]));
    assert.equal(per['stabiel_test.mjs'].oordeel, 'STABIEL'); assert.equal(per['stabiel_test.mjs'].groen, 4);
    assert.equal(per['wissel_test.mjs'].oordeel, 'FLAKY'); assert.equal(per['wissel_test.mjs'].groen, 2); assert.equal(per['wissel_test.mjs'].fout, 'FAIL soms');
    assert.equal(per['kapot_test.mjs'].oordeel, 'KAPOT'); assert.equal(per['kapot_test.mjs'].fout, 'FAIL altijd');
    assert.equal(gezien.length, 3);
  });
  await ok('het rapport noemt de flaky en de kapotte test met hun laatste regel', () => {
    const md = rapportMarkdown(rijen, { n: 4, overgeslagen: [{ test: 'x_test.mjs', reden: 'needs-world' }] });
    assert.match(md, /3 tests elk 4 keer gedraaid: 1 stabiel, 1 flaky, 1 kapot/);
    assert.match(md, /## Flaky\n\n[^\n]*\n[^\n]*\n\| wissel_test\.mjs \| 2\/4 /); assert.match(md, /FAIL altijd/); assert.match(md, /Overgeslagen \(1\): x_test\.mjs \(needs-world\)/);
  });
} finally { fs.rmSync(dir, { recursive: true, force: true }); }

console.log(`${n - fails}/${n} flaky_scan`);
process.exit(fails ? 1 : 0);
