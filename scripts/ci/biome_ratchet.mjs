// Biome-ratel: gewijzigde JS en CSS mogen er niet slechter op worden. Per bestand en per regel wordt het aantal Biome-fouten
// vergeleken met de basisversie; een nieuw bestand moet foutloos zijn. Bestaande fouten blokkeren niet, dus niemand hoeft een
// heel bestand op te maken voor een kleine wijziging.
//   node scripts/ci/biome_ratchet.mjs --staged        index tegen HEAD (pre-commit-haak)
//   node scripts/ci/biome_ratchet.mjs --from=<basis>  werkboom tegen <basis> (CI)
import { execFileSync, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const REPO = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const BIOME = path.join(REPO, 'desktop', 'node_modules', '@biomejs', 'biome', 'bin', 'biome');

const git = (args, cwd) => execFileSync('git', args, { cwd, encoding: 'utf8', maxBuffer: 256 * 1024 * 1024 });

// Gewijzigde bestanden als { pad, oud } (oud is null voor een nieuw bestand).
export function gewijzigd(nameStatus) {
  const delen = nameStatus.split('\0').filter(Boolean);
  const uit = [];
  for (let i = 0; i < delen.length; ) {
    const soort = delen[i++][0];
    const oud = soort === 'R' || soort === 'C' ? delen[i++] : null;
    const pad = delen[i++];
    if (soort !== 'D' && /\.(js|mjs|cjs|css)$/.test(pad)) uit.push({ pad, oud: soort === 'A' ? null : (oud ?? pad) });
  }
  return uit;
}

// Fouten per "pad|regel" uit de uitvoer van `biome check --reporter=json`.
export function tel(json) {
  const uit = new Map();
  for (const d of json.diagnostics) {
    if (d.severity !== 'error' && d.severity !== 'fatal') continue;
    const sleutel = `${String(d.location?.path ?? '').replaceAll('\\', '/')}|${d.category}`;
    uit.set(sleutel, (uit.get(sleutel) ?? 0) + 1);
  }
  return uit;
}

function lint(config, bestanden) {
  const map = fs.mkdtempSync(path.join(os.tmpdir(), 'gde-biome-'));
  try {
    fs.writeFileSync(path.join(map, 'biome.json'), config);
    for (const [pad, inhoud] of bestanden) {
      fs.mkdirSync(path.dirname(path.join(map, pad)), { recursive: true });
      // Regeleinden gelijktrekken: een CRLF-werkkopie is geen nieuwe opmaakfout.
      fs.writeFileSync(path.join(map, pad), inhoud.replaceAll('\r\n', '\n'));
    }
    const r = spawnSync(process.execPath, [BIOME, 'check', '--reporter=json', '--max-diagnostics=none', '.'], {
      cwd: map,
      encoding: 'utf8',
      maxBuffer: 256 * 1024 * 1024,
    });
    const begin = r.stdout.indexOf('{');
    if (begin < 0) throw new Error(`geen JSON van Biome: ${r.stderr || r.error}`);
    return tel(JSON.parse(r.stdout.slice(begin)));
  } finally {
    fs.rmSync(map, { recursive: true, force: true });
  }
}

export function ratel({ cwd, staged, basis }) {
  const bereik = staged ? ['--cached'] : [basis];
  const lijst = gewijzigd(git(['diff', ...bereik, '--name-status', '-z', '-M', '--diff-filter=ACMR'], cwd));
  if (!lijst.length) return { bestanden: 0, erger: [] };
  const json = JSON.parse(fs.readFileSync(path.join(REPO, 'biome.json'), 'utf8'));
  delete json.vcs;
  const config = JSON.stringify(json);
  const nu = new Map(
    lijst.map((b) => [
      b.pad,
      staged ? git(['show', `:${b.pad}`], cwd) : fs.readFileSync(path.join(cwd, b.pad), 'utf8'),
    ]),
  );
  const toen = new Map(
    lijst.filter((b) => b.oud).map((b) => [b.pad, git(['show', `${staged ? 'HEAD' : basis}:${b.oud}`], cwd)]),
  );
  const voor = lint(config, toen);
  const erger = [];
  for (const [sleutel, n] of lint(config, nu)) {
    const was = voor.get(sleutel) ?? 0;
    if (n > was) {
      const [pad, regel] = sleutel.split('|');
      erger.push({ pad, regel, was, nu: n });
    }
  }
  return { bestanden: lijst.length, erger };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const staged = process.argv.includes('--staged');
  const basis = process.argv.find((a) => a.startsWith('--from='))?.slice(7);
  if (!staged && !basis) {
    console.error('--staged of --from=<basis> verwacht');
    process.exit(2);
  }
  if (!fs.existsSync(BIOME)) {
    console.log('biome-ratel: Biome niet geinstalleerd (npm --prefix desktop ci --ignore-scripts), overgeslagen');
    process.exit(staged ? 0 : 1);
  }
  const { bestanden, erger } = ratel({ cwd: process.cwd(), staged, basis });
  for (const e of erger) console.log(`FAIL ${e.pad}: ${e.regel} ${e.was} -> ${e.nu}`);
  console.log(`biome-ratel: ${bestanden} gewijzigde bestanden, ${erger.length} verslechtering(en)`);
  process.exit(erger.length ? 1 : 0);
}
