// CI-rapport (#1505): leest één of meer JSON-bestanden van `node scripts/run_tests.mjs --json=<bestand>` (of mappen
// daarmee) en schrijft een Markdown-samenvatting: totalen, de mislukte tests met hun foutuittreksel en de trage tests.
// Gebruik: node scripts/ci/test_summary.mjs <bestand|map>... [--titel=<tekst>]
// Schrijft naar stdout; in CI: ... >> "$GITHUB_STEP_SUMMARY". Exit 1 als er een FAIL of TIMEOUT in staat of niets te lezen was.
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

export function leesRapporten(paden) {
  const bestanden = [];
  const loop = (p) => {
    if (!existsSync(p)) return;
    if (statSync(p).isDirectory()) { for (const n of readdirSync(p).sort()) loop(join(p, n)); } else if (/\.json$/.test(p)) bestanden.push(p);
  };
  paden.forEach(loop);
  return bestanden.map((f) => ({ f, ...JSON.parse(readFileSync(f, 'utf8')) }));
}

export function samenvatting(rapporten, titel = 'Testrapport') {
  const alle = rapporten.flatMap((r) => (r.resultaten || []).map((x) => ({ ...x, bron: r.f })));
  const telt = (s) => alle.filter((x) => x.status === s).length;
  const fout = alle.filter((x) => x.status === 'FAIL' || x.status === 'TIMEOUT');
  const flaky = alle.filter((x) => x.flaky);
  const regels = [`## ${titel}`, '', `${rapporten.length} deelrapport(en): **${telt('PASS')}** geslaagd, **${telt('FAIL')}** mislukt, **${telt('TIMEOUT')}** timeout, ${telt('SKIP')} overgeslagen.`, ''];
  if (fout.length) {
    regels.push('### Mislukt', '');
    for (const x of fout) regels.push(`<details><summary><b>${x.status}</b> ${x.name} (${x.secs}s)</summary>`, '', '```', String(x.out || '').trim().slice(-1200), '```', '</details>', '');
  } else regels.push('Geen mislukte tests.', '');
  if (flaky.length) regels.push('### Flaky (bij herkansing geslaagd)', '', ...flaky.map((x) => `- ${x.name}`), '');
  const traag = [...alle].sort((a, b) => b.secs - a.secs).slice(0, 8);
  regels.push('### Traagste tests', '', '| test | s | status |', '|---|---:|---|', ...traag.map((x) => `| ${x.name} | ${x.secs} | ${x.status} |`), '');
  return { tekst: regels.join('\n'), fouten: fout.length };
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const args = process.argv.slice(2);
  const titel = (args.find((a) => a.startsWith('--titel=')) || '').slice(8) || 'Testrapport';
  const r = leesRapporten(args.filter((a) => !a.startsWith('--')));
  const s = samenvatting(r, titel);
  console.log(s.tekst);
  process.exit(s.fouten || !r.length ? 1 : 0);
}
