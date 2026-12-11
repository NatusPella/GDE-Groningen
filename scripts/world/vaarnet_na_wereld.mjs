// Na een nieuwe wereld (--world, een nieuwe provincie-extract of een andere tegelbouw) horen drie stappen bij elkaar (G2, #1460):
//   1. node scripts/world/vaarnet.mjs --fixes          gaten, verbindingen en zee in game/vaarnet_fixes.json opnieuw uit de tegels
//   2. node scripts/world/vaarnet_graph.mjs --write    de vaargraaf game/vaarnet.json opnieuw (leest de fixes van stap 1)
//   3. node scripts/world/gaten_paden_audit.mjs        geen watergat over een fiets- of voetpad op maaiveld (F3y)
// Ze stonden alleen als losse regels in de docs. Dit script draait ze in die volgorde:
//   node scripts/world/vaarnet_na_wereld.mjs           schrijven (daarna de twee json-bestanden committen)
//   node scripts/world/vaarnet_na_wereld.mjs --check   rekenen, vergelijken en de bestanden terugzetten; exit 1 als ze achterlopen
// --check draait in test_all --fase=zwaar (en zo in de wereldfase van de releasegate). Zonder data/cache/province (alleen op de
// machine die de provincie bouwt) melden de vaarnetscripts SKIP; dan meldt dit script SKIP met exit 0 en draait alleen de audit.
// De pure delen (STAPPEN, vergelijk) test scripts/vaarnet_na_wereld_test.mjs.
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
export const BESTANDEN = ['game/vaarnet_fixes.json', 'game/vaarnet.json'];
export const STAPPEN = [
  ['vaarnet --fixes', 'scripts/world/vaarnet.mjs', ['--fixes'], 'node_opts'],
  ['vaarnet_graph --write', 'scripts/world/vaarnet_graph.mjs', ['--write'], 'node_opts'],
  ['gaten_paden_audit', 'scripts/world/gaten_paden_audit.mjs', ['--max=0']],
];
const norm = (s) => s.replace(/\r\n/g, '\n');
// welke bestanden anders zijn dan voor de run (regeleinde telt niet)
export function vergelijk(voor, na) {
  return Object.keys(voor).filter((k) => norm(voor[k] ?? '') !== norm(na[k] ?? ''));
}

function main() {
  const check = process.argv.includes('--check');
  const lees = () => Object.fromEntries(BESTANDEN.map((f) => [f, fs.existsSync(path.join(ROOT, f)) ? fs.readFileSync(path.join(ROOT, f), 'utf8') : null]));
  const voor = lees();
  let overgeslagen = false;
  try {
    for (const [naam, script, args, opts] of STAPPEN) {
      if (overgeslagen && naam !== 'gaten_paden_audit') continue;
      const node = opts ? ['--max-old-space-size=8192'] : [];
      const r = spawnSync(process.execPath, [...node, script, ...args], { cwd: ROOT, encoding: 'utf8', maxBuffer: 1 << 28 });
      const uit = (r.stdout || '') + (r.stderr || '');
      const laatste = uit.trim().split(/\r?\n/).slice(-2).join(' | ');
      console.log(`${naam}: ${r.status === 0 ? 'ok' : 'exit ' + r.status} ${laatste}`);
      if (r.status !== 0) { process.exitCode = 1; return; }
      if (/^SKIP/m.test(uit) && naam !== 'gaten_paden_audit') overgeslagen = true;
    }
    if (overgeslagen) { console.log('SKIP vaarnet_na_wereld: geen data/cache/province hier; alleen de padenaudit gedraaid'); return; }
    const anders = vergelijk(voor, lees());
    if (check && anders.length) {
      console.log(`FAIL vaarnet_na_wereld: ${anders.join(', ')} loopt achter op de wereld; draai node scripts/world/vaarnet_na_wereld.mjs en commit`);
      process.exitCode = 1;
    } else console.log(`vaarnet_na_wereld: ${anders.length ? anders.join(', ') + ' bijgewerkt (committen)' : 'vaarnet al bij de wereld'}`);
  } finally {
    if (check) for (const f of BESTANDEN) if (voor[f] !== null) fs.writeFileSync(path.join(ROOT, f), voor[f]);
  }
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main();
