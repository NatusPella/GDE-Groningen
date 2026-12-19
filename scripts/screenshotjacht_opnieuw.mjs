// De screenshotjacht opnieuw (#1284): de 549 beelden van 22-11 zijn verloren (de worktree is weg) en de run gebruikte een wereld van
// 19-11 bij JS van 22-11. Dit omhulsel doet drie dingen die toen ontbraken, en start daarna scripts/screenshotjacht.mjs:
//   1. een wereld die bij de JS past: de wereld moet gebouwd zijn NA de laatste commit die de wereldgenerator raakte, en checkWorld moet groen zijn;
//   2. een uitvoermap BUITEN een worktree die weggaat (standaard ~/gde-jacht/seed-<n>-<datum>), nooit onder .claude/worktrees of in de repo;
//   3. een beoordelingsopdracht naast de galerij (beoordeling-opdracht.md): de open punten van docs/JACHT-OORDEEL-22-11.md eerst,
//      en de regel dat de beelden direct na de run door een agent worden bekeken, niet later.
//   node scripts/screenshotjacht_opnieuw.mjs --game=<gestagede game-map> [--seed=1] [--out=<map>] [--droog] [--negeer-wereld] [-- <extra args voor screenshotjacht.mjs>]
// --droog toont alleen de controle en het commando (geen Electron). Dit script draait nooit Electron zelf behalve via screenshotjacht.mjs,
// en nooit zonder dat de controle groen is. Exit 0 klaar, 2 controle afgekeurd of verkeerd gebruik.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { checkWorld } from './lib/stagecheck.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..');

// Bestanden die de wereld bepalen: een wijziging daarin maakt een oudere wereld ongeschikt.
export const WERELD_BRONNEN = ['game/js/worldbuilder.js', 'game/js/worldgen', 'scripts/world', 'game/js/tilebuild.js'];

// De open punten uit het oordeel van 22-11, die de beoordeling als eerste moet aflopen.
export const OPEN_PUNTEN = [
  { wat: "Bourtange (0449/0450) en Hoofdstation (0548-0550): tripwire 'gelijk', schermtekst zegt 01:00 en fiets, beeld toont daglicht", doen: 'kijk of het beeld echt stilstaat of een oud capturebeeld is; leg zonuur en klokuur naast elkaar' },
  { wat: 'Coendersborg (0307): een tegel laadde 30 s niet (country placement TimeoutError, landmark kits)', doen: 'kijk of de tegel nu wel laadt met een wereld die bij de JS past' },
  { wat: 'Coendersborg (proefrun): rode kaart "Er ging iets mis" in buildBuildingMeshRaw', doen: 'controleer dat de kaart weg is' },
];

// -> { ok, redenen }: past de wereld (bouwtijd van index.json) bij de JS (tijd van de laatste commit die de wereldbronnen raakte)?
export function wereldPastBijJs({ indexMtimeMs, bronCommitMs }) {
  if (!Number.isFinite(indexMtimeMs)) return { ok: false, redenen: ['de wereld heeft geen index.json met een datum'] };
  if (!Number.isFinite(bronCommitMs)) return { ok: true, redenen: [], opmerking: 'geen git-geschiedenis voor de wereldbronnen: alleen checkWorld telt' };
  if (indexMtimeMs < bronCommitMs) return { ok: false, redenen: [`de wereld is gebouwd op ${new Date(indexMtimeMs).toISOString().slice(0, 16)}, de wereldgenerator is later gewijzigd (${new Date(bronCommitMs).toISOString().slice(0, 16)}): bouw de wereld opnieuw (stage met wereld)`] };
  return { ok: true, redenen: [] };
}

// De uitvoermap mag niet verdwijnen met een worktree of de build.
export function uitvoerProblemen(out, { repoRoot = ROOT, home = os.homedir() } = {}) {
  const abs = path.resolve(out).replace(/\\/g, '/').toLowerCase();
  const p = [];
  if (abs.includes('/.claude/worktrees/')) p.push('de uitvoermap ligt in een worktree die kan verdwijnen (zoals de 549 beelden van 22-11)');
  const repo = path.resolve(repoRoot).replace(/\\/g, '/').toLowerCase();
  if (abs === repo || abs.startsWith(repo + '/')) p.push('de uitvoermap ligt in de repo (desktop/build wordt bij een stage gewist)');
  if (!abs.startsWith(path.resolve(home).replace(/\\/g, '/').toLowerCase() + '/') && !abs.startsWith(os.tmpdir().replace(/\\/g, '/').toLowerCase())) p.push('de uitvoermap ligt niet onder je thuismap of de tijdelijke map');
  return p;
}

export function beoordelingsOpdracht({ seed, out, datum }) {
  const punten = OPEN_PUNTEN.map((x, i) => `${i + 1}. ${x.wat}\n   - ${x.doen}`).join('\n');
  return `# Beoordeling van de screenshotjacht (seed ${seed}, ${datum})

De galerij staat in ${path.join(out, 'galerij.html')} (index.json heeft de tripwires). Beoordeel de beelden DIRECT na de run, niet later:
laat een agent de galerij afgaan en elk beeld een oordeel geven (goed, vreemd, fout) met de volgnummers. Een beeld dat niemand heeft gezien, is "nog niet bekeken".

Eerst de open punten van docs/JACHT-OORDEEL-22-11.md:
${punten}

Daarna de rest: clipping, zwevende objecten, interieurmeubilair, popin, kleuren, afgekapte tekst, overlappende UI, verkeerde plaatsnaam.
Zet de uitkomst als comment op #1284 en maak een issue per echte fout (bug-label, een impact- en een kostenlabel).
`;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const args = process.argv.slice(2);
  const sep = args.indexOf('--');
  const eigen = sep >= 0 ? args.slice(0, sep) : args, extra = sep >= 0 ? args.slice(sep + 1) : [];
  const arg = (k, d = '') => { const a = eigen.find((v) => v.startsWith(`--${k}=`)); return a ? a.slice(k.length + 3) : d; };
  const flag = (k) => eigen.includes(`--${k}`);
  const game = arg('game', process.env.GDE_GAME_DIR || '');
  const seed = Number(arg('seed', 1)) || 1;
  const datum = new Date().toISOString().slice(0, 10);
  const out = path.resolve(arg('out', path.join(os.homedir(), 'gde-jacht', `seed-${seed}-${datum}`)));
  const fouten = [];
  if (!game || !fs.existsSync(path.join(game, 'index.html')) && !fs.existsSync(path.join(game, 'js'))) fouten.push('--game=<gestagede game-map> ontbreekt of is geen gestagede game (stage met wereld: cd desktop && npm run stage)');
  else if (!flag('negeer-wereld')) {
    const wereld = path.join(game, 'world');
    const cw = checkWorld(wereld);
    if (!cw.ok) fouten.push(...cw.problems.map((x) => 'wereld: ' + x));
    else {
      const git = spawnSync('git', ['log', '-1', '--format=%ct', '--', ...WERELD_BRONNEN], { cwd: ROOT, encoding: 'utf8' });
      const bronCommitMs = git.status === 0 && git.stdout.trim() ? Number(git.stdout.trim()) * 1000 : NaN;
      const pas = wereldPastBijJs({ indexMtimeMs: fs.statSync(path.join(wereld, 'index.json')).mtimeMs, bronCommitMs });
      if (!pas.ok) fouten.push(...pas.redenen);
    }
  }
  fouten.push(...uitvoerProblemen(out));
  if (fouten.length) { console.error('Jacht niet gestart:\n  ' + fouten.join('\n  ')); process.exit(2); }
  const cmd = [process.execPath, path.join(HERE, 'screenshotjacht.mjs'), `--game=${game}`, `--seed=${seed}`, `--out=${out}`, '--doel=600', ...extra];
  console.log(`Controle groen. ${flag('droog') ? 'Droog: niet gestart. ' : ''}Commando:\n  ${cmd.map((c) => (/\s/.test(c) ? `"${c}"` : c)).join(' ')}`);
  if (flag('droog')) process.exit(0);
  fs.mkdirSync(out, { recursive: true });
  fs.writeFileSync(path.join(out, 'beoordeling-opdracht.md'), beoordelingsOpdracht({ seed, out, datum }));
  const r = spawnSync(cmd[0], cmd.slice(1), { stdio: 'inherit' });
  console.log(`Klaar (exit ${r.status}). Laat de beelden nu beoordelen: ${path.join(out, 'beoordeling-opdracht.md')}`);
  process.exit(r.status || 0);
}
