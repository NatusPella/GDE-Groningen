// Flakiness-detector (QA 13-12): kiest verdachte tests, draait elk een aantal keer en schrijft een rapport.
//   node scripts/flaky_scan.mjs [bestanden...] [--bekend] [--bron] [--diff=<basis>] [--rapport=<run_tests.json>]
//        [--n=5] [--max=30] [--jobs=2] [--timeout=120] [--md=<bestand>] [--json=<bestand>] [--streng] [--lijst]
// Kandidaten (te combineren; zonder keuze: --bekend en --bron):
//   --bekend           de bekende flakes (KNOWN_FLAKES in scripts/lib/testloop.mjs)
//   --bron             tests die naar hun bron te oordelen van de klok, toeval, timers, poorten of andere processen afhangen
//   --diff=<basis>     de tests die sinds <basis> gewijzigd zijn of een gewijzigde module direct laden
//   --rapport=<json>   wat in een eerdere run (run_tests --json) FLAKY, TIMEOUT of FAIL was
// Uitslag per test: STABIEL (alle runs groen), FLAKY (wisselend), KAPOT (alle runs rood), en daarnaast WISSELT-IN-DUUR als de
// traagste run meer dan drie keer de snelste is en boven 5 s komt (een time-out in de maak). Bouwt op scripts/flaky_herhaal.mjs.
// Exit 0, ook met flakes: een meting maakt een nachtrun niet rood (docs/ACTIONS.md). Met --streng is een FLAKY exit 1.
// Tests die de wereld nodig hebben en die niet vinden, worden overgeslagen (zoals run_tests). Geen Electron.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { oordeel } from './flaky_herhaal.mjs';
import { KNOWN_FLAKES, SERIE, runProces, pool, laadBehoeften, skipReden, wereldAanwezig, dataCacheAanwezig } from './lib/testloop.mjs';
import { heeftVendorCache } from './lib/vendorcache.mjs';

const HIER = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HIER, '..');

// Wat een test wisselvallig kan maken, met een gewicht. Een test met een vast zaad of een eigen klok krijgt aftrek.
export const SIGNALEN = [
  ['klok', /\b(Date\.now|performance\.now|new Date\(\))/, 2],
  ['timer', /\b(setTimeout|setInterval|setImmediate)\s*\(/, 2],
  ['toeval', /\bMath\.random\s*\(/, 3],
  ['poort', /\b(createServer|\.listen\(|net\.connect|127\.0\.0\.1|localhost)/, 4],
  ['proces', /\b(spawn|spawnSync|execFile|fork)\s*\(/, 2],
  ['tijdslimiet', /\b(timeout|time-out|deadline)\b/i, 1],
  ['schijf', /\b(mkdtempSync|os\.tmpdir)\s*\(/, 1],
];
const ZAAD = /\b(mulberry|seed|zaad|seededRandom)\b/i;

// -> { score, signalen: [naam] } voor de bron van één test (puur)
export function verdacht(src) {
  let score = 0; const signalen = [];
  for (const [naam, re, gewicht] of SIGNALEN) if (re.test(src)) { score += gewicht; signalen.push(naam); }
  if (signalen.includes('toeval') && ZAAD.test(src)) score -= 2; // toeval met een zaad is herhaalbaar
  return { score: Math.max(0, score), signalen };
}

// Kiest de kandidaten. bronnen: { bekend: [naam], bron: [{ test, score, signalen }], diff: [rel], rapport: [naam], vast: [rel] }
// -> [{ test (rel pad), reden: [...], score }] ; de zekerste eerst, hooguit max
export function kies(bronnen, { max = 30, minScore = 6 } = {}) {
  const per = new Map();
  const zet = (test, reden, score) => { const e = per.get(test) || { test, reden: [], score: 0 }; if (!e.reden.includes(reden)) e.reden.push(reden); e.score += score; per.set(test, e); };
  for (const t of bronnen.vast || []) zet(t, 'gevraagd', 1000);
  for (const t of bronnen.bekend || []) zet(t, 'bekende flake', 500);
  for (const t of bronnen.rapport || []) zet(t, 'viel in een eerdere run', 300);
  for (const t of bronnen.diff || []) zet(t, 'geraakt door de wijziging', 100);
  for (const b of bronnen.bron || []) if (b.score >= minScore) zet(b.test, 'bron: ' + b.signalen.join(', '), b.score);
  return [...per.values()].sort((a, b) => b.score - a.score || a.test.localeCompare(b.test)).slice(0, max);
}

// De uitslag van één test uit zijn runs ([{ code, ms }]). -> { oordeel, groen, n, minMs, maxMs, wisseltInDuur }
export function uitslag(runs) {
  const ms = runs.map((r) => r.ms);
  const minMs = ms.length ? Math.min(...ms) : 0, maxMs = ms.length ? Math.max(...ms) : 0;
  return { oordeel: oordeel(runs), groen: runs.filter((r) => r.code === 0).length, n: runs.length, minMs, maxMs, wisseltInDuur: maxMs > 5000 && maxMs > 3 * Math.max(1, minMs) };
}

export function rapportMarkdown(rijen, { n, overgeslagen = [] } = {}) {
  const tel = (o) => rijen.filter((r) => r.oordeel === o).length;
  const r = ['# Flaky-scan', '', `${rijen.length} tests elk ${n} keer gedraaid: ${tel('STABIEL')} stabiel, ${tel('FLAKY')} flaky, ${tel('KAPOT')} kapot, ${rijen.filter((x) => x.wisseltInDuur).length} wisselen sterk in duur.`, ''];
  const tabel = (titel, lijst) => { if (!lijst.length) return; r.push(`## ${titel}`, '', '| Test | Groen | Duur (s) | Waarom gekozen | Laatste regel van een rode run |', '|---|---:|---:|---|---|'); for (const x of lijst) r.push(`| ${x.test} | ${x.groen}/${x.n} | ${(x.minMs / 1000).toFixed(1)} tot ${(x.maxMs / 1000).toFixed(1)} | ${x.reden.join('; ')} | ${String(x.fout || '').replace(/\|/g, '/').slice(0, 140)} |`); r.push(''); };
  tabel('Flaky', rijen.filter((x) => x.oordeel === 'FLAKY'));
  tabel('Kapot (alle runs rood)', rijen.filter((x) => x.oordeel === 'KAPOT'));
  tabel('Stabiel, maar de duur wisselt sterk', rijen.filter((x) => x.oordeel === 'STABIEL' && x.wisseltInDuur));
  tabel('Stabiel', rijen.filter((x) => x.oordeel === 'STABIEL' && !x.wisseltInDuur));
  if (overgeslagen.length) r.push(`Overgeslagen (${overgeslagen.length}): ${overgeslagen.map((o) => `${o.test} (${o.reden})`).join(', ')}`, '');
  return r.join('\n');
}

// Draait de kandidaten. -> rijen. Dezelfde test nooit twee keer tegelijk; tests uit SERIE alleen.
export async function scan(kandidaten, { n = 5, jobs = 2, timeoutS = 120, cwd = ROOT, meld = null } = {}) {
  const eenTest = (k) => async () => {
    const runs = []; let fout = '';
    for (let i = 0; i < n; i++) {
      const t0 = Date.now();
      const p = await runProces(process.execPath, [k.test], { ms: timeoutS * 1000, cwd });
      const code = p.timedOut ? 124 : p.code;
      runs.push({ code, ms: Date.now() - t0 });
      if (code !== 0) fout = (p.timedOut ? 'time-out na ' + timeoutS + ' s; ' : '') + String(p.out || '').trim().split(/\r?\n/).filter(Boolean).pop();
    }
    const rij = { ...k, ...uitslag(runs), runs, fout };
    if (meld) meld(rij);
    return rij;
  };
  const serie = kandidaten.filter((k) => SERIE.has(path.basename(k.test))), rest = kandidaten.filter((k) => !SERIE.has(path.basename(k.test)));
  const uit = await pool(rest.map(eenTest), jobs);
  for (const k of serie) uit.push(await eenTest(k)());
  return uit;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2);
  const arg = (k) => { const a = args.find((x) => x.startsWith('--' + k + '=')); return a ? a.slice(k.length + 3) : null; };
  const heeft = (k) => args.includes('--' + k);
  const num = (k, d) => { const v = Number(arg(k)); return arg(k) !== null && Number.isFinite(v) && v > 0 ? v : d; };
  const vast = args.filter((a) => !a.startsWith('--')).map((f) => path.relative(ROOT, path.resolve(f)).split(path.sep).join('/'));
  const zonderKeuze = !vast.length && !heeft('bekend') && !heeft('bron') && !arg('diff') && !arg('rapport');
  const { lijstBestanden, bouwGraaf, testsVoor } = await import('./lib/testgraaf.mjs');
  const alle = lijstBestanden(path.join(ROOT, 'scripts'), /_test\.mjs$/).map((f) => path.relative(ROOT, f).split(path.sep).join('/'));
  const opNaam = (naam) => alle.find((t) => path.posix.basename(t) === naam) || null;
  const bronnen = { vast };
  if (heeft('bekend') || zonderKeuze) bronnen.bekend = Object.keys(KNOWN_FLAKES).map(opNaam).filter(Boolean);
  if (heeft('bron') || zonderKeuze) bronnen.bron = alle.map((t) => ({ test: t, ...verdacht(fs.readFileSync(path.join(ROOT, t), 'utf8')) }));
  if (arg('rapport')) { const j = JSON.parse(fs.readFileSync(arg('rapport'), 'utf8')); bronnen.rapport = (j.resultaten || []).filter((r) => r.flaky || r.status === 'FLAKY' || r.status === 'TIMEOUT' || r.status === 'FAIL').map((r) => opNaam(path.basename(String(r.name)))).filter(Boolean); }
  if (arg('diff')) { const { gewijzigdSinds } = await import('./testdekking.mjs'); bronnen.diff = testsVoor(bouwGraaf(ROOT), gewijzigdSinds(arg('diff'))).filter((t) => t.afstand <= 1).map((t) => t.test); }
  const gekozen = kies(bronnen, { max: num('max', 30) });
  // wat hier niet kan draaien: zonder wereld of three.js (zoals run_tests), en de zware tests die run_tests ook uitsluit
  const { EXCLUDED } = await import('./run_tests.mjs');
  const behoeften = laadBehoeften(ROOT), omgeving = { wereld: wereldAanwezig(ROOT), three: heeftVendorCache(ROOT), data: dataCacheAanwezig(ROOT) };
  const overgeslagen = [], kandidaten = [];
  for (const k of gekozen) {
    const naam = path.posix.basename(k.test);
    const reden = EXCLUDED.has(naam) && !k.reden.includes('gevraagd') ? 'zware test, alleen op verzoek' : skipReden(naam, behoeften, omgeving).split(':')[0];
    if (reden) overgeslagen.push({ test: k.test, reden }); else kandidaten.push(k);
  }
  if (heeft('lijst')) { for (const k of kandidaten) console.log(`${k.test}  (${k.reden.join('; ')})`); console.log(`${kandidaten.length} kandidaten, ${overgeslagen.length} overgeslagen`); process.exit(0); }
  const n = num('n', 5);
  console.log(`flaky-scan: ${kandidaten.length} tests, elk ${n} keer (${overgeslagen.length} overgeslagen)`);
  const rijen = await scan(kandidaten, { n, jobs: num('jobs', 2), timeoutS: num('timeout', 120), meld: (r) => console.log(`  ${r.oordeel.padEnd(7)} ${r.groen}/${r.n}  ${(r.minMs / 1000).toFixed(1)}-${(r.maxMs / 1000).toFixed(1)} s  ${r.test}${r.wisseltInDuur ? '  (wisselt in duur)' : ''}`) });
  const md = rapportMarkdown(rijen, { n, overgeslagen });
  if (arg('md')) fs.writeFileSync(arg('md'), md);
  if (arg('json')) fs.writeFileSync(arg('json'), JSON.stringify({ n, rijen, overgeslagen }, null, 1));
  const flaky = rijen.filter((r) => r.oordeel === 'FLAKY'), kapot = rijen.filter((r) => r.oordeel === 'KAPOT');
  console.log(`flaky-scan: ${rijen.length - flaky.length - kapot.length} stabiel, ${flaky.length} flaky, ${kapot.length} kapot`);
  for (const r of [...flaky, ...kapot]) console.log(`  ${r.oordeel} ${r.test}: ${r.fout}`);
  process.exit(heeft('streng') && flaky.length ? 1 : 0);
}
