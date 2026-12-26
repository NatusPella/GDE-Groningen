// De kleine suite (QA 13-12): wat bij ELKE push draait, in minder dan tien minuten en in één job.
//   node scripts/ci/kleine_suite.mjs [--from=<basis>] [--budget=420] [--max=150] [--jobs=2] [--timeout=120] [--json=<bestand>] [--lijst]
// Vier delen, de goedkoopste eerst:
//   1. syntaxcheck van de gewijzigde JS (niet van alle 5000 bestanden: dat doet de volledige suite);
//   2. de poorten uit scripts/ci/kleine_suite.json (de ratel van de testdekking, regels en design op de diff, coop-dekking, specs);
//   3. de vaste kern uit hetzelfde bestand (de toestands-fuzz, opslag, vangnet, de kern van Samen spelen);
//   4. de tests die de wijziging raken, de dichtstbijzijnde eerst (scripts/lib/testgraaf.mjs), tot het tijdsbudget op is.
// Wat door het budget niet meer draait staat als NIET GEDRAAID in de uitvoer (nooit stil groen); de volledige suite
// (scripts/run_tests.mjs, test.yml) blijft de poort voor main en de integratiebranch. Zonder basis (--from, GDE_RULES_BASE of de
// merge-base met origin/main) draaien alleen de delen 2 en 3.
// De JSON heeft de vorm van run_tests --json, zodat scripts/ci/test_summary.mjs hem leest. Exit 1 bij een FAIL of TIMEOUT.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { runProces, pool, laadBehoeften, skipReden, wereldAanwezig, dataCacheAanwezig, SERIE } from '../lib/testloop.mjs';
import { heeftVendorCache } from '../lib/vendorcache.mjs';

const HIER = path.dirname(fileURLToPath(import.meta.url));
export const ROOT = path.resolve(HIER, '..', '..');
export const leesPlan = (bestand = path.join(HIER, 'kleine_suite.json')) => JSON.parse(fs.readFileSync(bestand, 'utf8'));

// De volgorde van de tests: eerst de kern, dan wat de wijziging raakt op afstand (0, 1, 2, ..., 99 = alleen tekst), zonder dubbelen.
// -> [{ test, reden }], hooguit max. Puur.
export function kiesTests(kern, geraakt, { max = 150, uitgesloten = new Set() } = {}) {
  const uit = [], gezien = new Set();
  const zet = (test, reden) => { if (gezien.has(test) || uitgesloten.has(path.posix.basename(test))) return; gezien.add(test); uit.push({ test, reden }); };
  for (const t of kern) zet(t, 'kern');
  for (const g of geraakt) { if (uit.length >= max) break; zet(g.test, g.afstand === 0 ? 'gewijzigd' : g.afstand === 99 ? `leest ${g.via}` : `afstand ${g.afstand} tot ${g.via}`); }
  return uit;
}

// Zelfde oordeel als run_tests: een SKIP-regel met exit 0 is geen PASS.
export function status(res) {
  if (res.timedOut) return 'TIMEOUT';
  if (res.code === 3 && /niets te toetsen/.test(res.out || '')) return 'SKIP'; // rules_audit op een diff zonder toegevoegde regels, zoals run_tests
  if (res.code === 0) return /^SKIP\b/m.test(res.out || '') ? 'SKIP' : 'PASS';
  return 'FAIL';
}

export function samenvatting(resultaten) {
  const tel = (s) => resultaten.filter((r) => r.status === s).length;
  return { pass: tel('PASS'), fail: tel('FAIL'), timeout: tel('TIMEOUT'), skip: tel('SKIP'), nietGedraaid: tel('NIET GEDRAAID'), rood: tel('FAIL') + tel('TIMEOUT') > 0 };
}

async function main() {
  const args = process.argv.slice(2);
  const arg = (k) => { const a = args.find((x) => x.startsWith('--' + k + '=')); return a ? a.slice(k.length + 3) : null; };
  const num = (k, d) => { const v = Number(arg(k)); return arg(k) !== null && Number.isFinite(v) && v > 0 ? v : d; };
  const t0 = Date.now(), budgetMs = num('budget', 420) * 1000, timeoutMs = num('timeout', 120) * 1000;
  const plan = leesPlan();
  const { resolveRulesBase, EXCLUDED, slowFactor } = await import('../run_tests.mjs');
  const basis = arg('from') || resolveRulesBase();
  const { bouwGraaf, testsVoor } = await import('../lib/testgraaf.mjs');
  const { gewijzigdSinds } = await import('../testdekking.mjs');
  let gewijzigd = [];
  if (basis) { try { gewijzigd = gewijzigdSinds(basis, ROOT); } catch (e) { console.log(`geen diff tegen ${basis}: ${e.message}`); } }
  const graaf = bouwGraaf(ROOT);
  const geraakt = gewijzigd.length ? testsVoor(graaf, gewijzigd) : [];
  const tests = kiesTests(plan.kern, geraakt, { max: num('max', 150), uitgesloten: EXCLUDED });
  console.log(`kleine suite: basis ${basis ? basis.slice(0, 12) : '(geen)'}, ${gewijzigd.length} gewijzigde bestanden, ${geraakt.length} tests geraakt, ${tests.length} gekozen (kern ${plan.kern.length}), budget ${budgetMs / 1000} s`);
  if (args.includes('--lijst')) { for (const t of tests) console.log(`  ${t.test}  (${t.reden})`); return 0; }
  const resultaten = [];
  const noteer = (name, st, secs, out = '', detail = '') => { resultaten.push({ name, status: st, secs: Math.round(secs * 10) / 10, detail, out: st === 'PASS' ? '' : String(out).slice(-1500) }); console.log(`${st.padEnd(8)} ${name}${secs ? ` (${secs.toFixed(1)} s)` : ''}${detail ? '  ' + detail : ''}`); if (st === 'FAIL' || st === 'TIMEOUT') console.log(String(out).trim().split(/\r?\n/).slice(-12).map((l) => '    ' + l).join('\n')); };

  // 1. syntax van de gewijzigde JS
  const { checkSyntax, isCdpSnippet } = await import('../lib/syntaxcheck.mjs');
  const js = gewijzigd.filter((f) => /\.(js|mjs|cjs)$/.test(f) && !/\.page\.js$/.test(f) && fs.existsSync(path.join(ROOT, f)));
  const kapot = [];
  for (const f of js) { try { const r = checkSyntax(path.join(ROOT, f)); if (r && !r.ok) kapot.push(`${f}: ${String(r.out || '').trim().split(/\r?\n/).slice(0, 3).join(' ')}`); } catch (e) { if (!isCdpSnippet(path.join(ROOT, f))) kapot.push(`${f}: ${e.message}`); } }
  noteer(`syntaxcheck (${js.length} gewijzigde bestanden)`, kapot.length ? 'FAIL' : 'PASS', 0, kapot.join('\n'));

  // 2. de poorten
  for (const p of plan.poorten || []) {
    if (p.basisNodig && !basis) { noteer(p.naam, 'SKIP', 0, '', 'geen basis voor de diff'); continue; }
    const r = await runProces(process.execPath, p.args.map((a) => a.replace('{basis}', basis)), { ms: timeoutMs * 2, cwd: ROOT });
    noteer(p.naam, status(r), r.secs, r.out);
  }

  // 3 en 4. de tests, tot het budget op is
  const behoeften = laadBehoeften(ROOT), omgeving = { wereld: wereldAanwezig(ROOT), three: heeftVendorCache(ROOT), data: dataCacheAanwezig(ROOT) };
  const een = (t) => async () => {
    const naam = path.posix.basename(t.test);
    const skip = skipReden(naam, behoeften, omgeving);
    if (skip) { noteer(t.test, 'SKIP', 0, '', skip.split(':')[0]); return; }
    if (t.reden !== 'kern' && Date.now() - t0 > budgetMs) { noteer(t.test, 'NIET GEDRAAID', 0, '', `budget op (${t.reden})`); return; }
    const r = await runProces(process.execPath, [t.test], { ms: timeoutMs * slowFactor(naam), cwd: ROOT });
    noteer(t.test, status(r), r.secs, r.out, t.reden === 'kern' ? '' : t.reden);
  };
  const serie = tests.filter((t) => SERIE.has(path.posix.basename(t.test))), rest = tests.filter((t) => !SERIE.has(path.posix.basename(t.test)));
  await pool(rest.map(een), num('jobs', 2));
  for (const t of serie) await een(t)();

  const s = samenvatting(resultaten);
  console.log(`\nKleine suite in ${((Date.now() - t0) / 1000).toFixed(0)} s: ${s.pass} geslaagd, ${s.fail} mislukt, ${s.timeout} timeout, ${s.skip} overgeslagen, ${s.nietGedraaid} niet gedraaid (budget)`);
  if (arg('json')) fs.writeFileSync(arg('json'), JSON.stringify({ suite: 'klein', basis, gewijzigd: gewijzigd.length, three: omgeving.three, wereld: omgeving.wereld, seconden: Math.round((Date.now() - t0) / 1000), resultaten }, null, 1));
  return s.rood ? 1 : 0;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main().then((c) => process.exit(c), (e) => { console.error(e && e.stack ? e.stack : e); process.exit(2); });
