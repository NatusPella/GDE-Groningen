// Mergecontrole als checklist (#1505): draait de vaste poorten voor een merge op de werkboom zoals hij nu is (in Actions: na
// `git merge --no-commit <branch>` op de basis, zie .github/workflows/mergecontrole.yml) en geeft één regel per falende poort,
// zodat een agent of coördinator geen honderden logregels leest. Gebruik:
//   node scripts/ci/mergecontrole.mjs [--rules-base=<ref>] [--json=<bestand>]   (exit 1 bij een rode poort)
import { spawnSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

// naam, argumenten voor node, time-out in seconden
export const POORTEN = [
  ['spec_check', ['scripts/spec_check.mjs'], 120],
  ['voice_coverage', ['scripts/voice_coverage.mjs', '--quiet'], 120],
  ['text_audit', ['scripts/text_audit_test.mjs'], 300],
  ['tekst_kwaliteit', ['scripts/tekst_kwaliteit_audit_test.mjs'], 300],
  ['dialect', ['scripts/dialect_check.mjs'], 120],
  ['ai_tells', ['scripts/ai_tells_scan_test.mjs'], 120],
  ['coop_coverage', ['scripts/coop_coverage_audit.mjs'], 120],
  ['world_eigenaar', ['scripts/world_eigenaar_test.mjs'], 300],
  ['gfx_budget', ['scripts/gfx_budget_test.mjs'], 300],
  ['kanalen', ['scripts/kanalen_test.mjs'], 300],
];

// De laatste betekenisvolle regels van een uitvoer, op één regel (voor de samenvatting).
export function kortFout(uitvoer, max = 3) {
  const regels = String(uitvoer || '').split(/\r?\n/).map((r) => r.trim()).filter(Boolean);
  const fout = regels.filter((r) => /^(FAIL|fout|error|assert|✗)/i.test(r));
  return (fout.length ? fout : regels).slice(-max).join(' | ').slice(0, 400);
}

// Eén regel per falende poort; groen is één regel in totaal.
export function samenvatting(resultaten) {
  const rood = resultaten.filter((r) => !r.ok);
  if (!rood.length) return `Mergecontrole groen: ${resultaten.length} poorten.`;
  return [`Mergecontrole rood: ${rood.length} van ${resultaten.length} poorten.`, ...rood.map((r) => `FAIL ${r.naam}: ${r.kort}`)].join('\n');
}

function draai(poorten, regelsBasis) {
  const res = poorten.map(([naam, args, secs]) => {
    const t0 = Date.now();
    const r = spawnSync(process.execPath, args, { encoding: 'utf8', timeout: secs * 1000, maxBuffer: 32 * 1024 * 1024 });
    const ok = r.status === 0;
    return { naam, ok, secs: Math.round((Date.now() - t0) / 1000), kort: ok ? '' : (r.error ? `time-out of startfout: ${r.error.code || r.error.message}` : kortFout(`${r.stdout}\n${r.stderr}`)) };
  });
  if (regelsBasis) {
    const r = spawnSync(process.execPath, ['scripts/release/rules_audit.mjs', `--from=${regelsBasis}`], { encoding: 'utf8', timeout: 300000, maxBuffer: 32 * 1024 * 1024 });
    res.push({ naam: 'rules_audit', ok: r.status === 0, secs: 0, kort: r.status === 0 ? '' : kortFout(`${r.stdout}\n${r.stderr}`) });
  }
  return res;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const args = process.argv.slice(2);
  const arg = (n) => (args.find((a) => a.startsWith(`--${n}=`)) || '').slice(n.length + 3);
  const res = draai(POORTEN, arg('rules-base'));
  if (arg('json')) writeFileSync(arg('json'), JSON.stringify(res, null, 1));
  console.log(samenvatting(res));
  process.exit(res.every((r) => r.ok) ? 0 : 1);
}
