// Merges newly uploaded release file hashes into an existing SHA256SUMS.txt file.
// Exact basename matches are replaced, existing entries for other platforms/files are preserved,
// and output lines are deterministically sorted in `sha256sum -c` / `shasum -a 256 -c` format:
//   node scripts/release/update_sha256sums.mjs --sums=<SHA256SUMS.txt> <file> [...]
//   node scripts/release/update_sha256sums.mjs --release=<tag> <file> [...]     (download, merge, upload, verify with gh)
import fs from 'node:fs';
import os from 'node:os';
import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { hashOf } from '../release_hashes.mjs';

const CHECKSUM_LINE_RE = /^([0-9a-fA-F]{64}) [ *](.+)$/;

/** Parse a single sha256sum/shasum line into `{ hash, name }`, or `null` if invalid/blank. */
export function parseChecksumLine(line) {
  const trimmed = String(line || '').replace(/\r$/, '');
  if (!trimmed.trim()) return null;
  const match = CHECKSUM_LINE_RE.exec(trimmed);
  if (!match) return null;
  return { hash: match[1].toLowerCase(), name: match[2] };
}

function compareByName(a, b) {
  if (a.name < b.name) return -1;
  if (a.name > b.name) return 1;
  if (a.hash < b.hash) return -1;
  if (a.hash > b.hash) return 1;
  return 0;
}

/**
 * Merge new `{ hash, name }` entries into existing SHA256SUMS.txt text.
 * Removes all existing lines matching any exact basename in `newEntries`,
 * deduplicates `newEntries` by basename (last wins), and sorts deterministically.
 */
export function mergeChecksums(existingContent, newEntries) {
  const replacements = new Map();
  for (const entry of newEntries) {
    const name = path.basename(entry.name);
    replacements.set(name, { hash: String(entry.hash).toLowerCase(), name });
  }

  const kept = [];
  for (const line of String(existingContent || '').split(/\r?\n/)) {
    const parsed = parseChecksumLine(line);
    if (!parsed) continue;
    if (replacements.has(parsed.name)) continue;
    kept.push(parsed);
  }

  const merged = [...kept, ...replacements.values()].sort(compareByName);
  if (!merged.length) return '';
  return merged.map((entry) => `${entry.hash}  ${entry.name}`).join('\n') + '\n';
}

/**
 * Read `sumsFile` (if present), hash `files` via `scripts/release_hashes.mjs`,
 * merge by exact basename, sort deterministically, and write `sumsFile`.
 */
export async function updateSha256Sums({ sumsFile, files }) {
  if (!sumsFile) throw new Error('Missing --sums=<path> argument');
  if (!Array.isArray(files) || !files.length) throw new Error('At least one input file is required');

  const newEntries = [];
  for (const file of files) {
    const stat = fs.statSync(file, { throwIfNoEntry: false });
    if (!stat || !stat.isFile()) {
      throw new Error(`Input file does not exist: ${file}`);
    }
    const hash = await hashOf(file);
    newEntries.push({ hash, name: path.basename(file) });
  }

  const existing = fs.existsSync(sumsFile) ? fs.readFileSync(sumsFile, 'utf8') : '';
  const merged = mergeChecksums(existing, newEntries);
  fs.mkdirSync(path.dirname(path.resolve(sumsFile)), { recursive: true });
  fs.writeFileSync(sumsFile, merged, 'utf8');
  return merged;
}

/**
 * Werk SHA256SUMS.txt op een release bij. Meerdere workflows kunnen dit tegelijk doen, dus na het uploaden wordt
 * teruggelezen: ontbreekt een eigen regel, dan opnieuw. Mislukt het ophalen van een bestaand bestand, dan wordt er
 * niets overschreven (anders verdwijnen de regels van de andere platforms).
 */
export async function updateReleaseSums({ tag, files, gh, sleep, attempts = 5 }) {
  const run = gh || ((args) => execFileSync('gh', args, { encoding: 'utf8' }));
  const wait = sleep || ((ms) => new Promise((r) => setTimeout(r, ms)));
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'gde-sums-'));
  const sumsFile = path.join(dir, 'SHA256SUMS.txt');
  const bestaat = () =>
    JSON.parse(run(['release', 'view', tag, '--json', 'assets'])).assets.some((a) => a.name === 'SHA256SUMS.txt');
  const ophalen = () => {
    fs.rmSync(sumsFile, { force: true });
    run(['release', 'download', tag, '-p', 'SHA256SUMS.txt', '-D', dir, '--clobber']);
    return fs.readFileSync(sumsFile, 'utf8');
  };
  let fout = null;
  try {
    for (let poging = 1; poging <= attempts; poging++) {
      try {
        let er = bestaat();
        // een andere run is hem misschien net aan het vervangen (--clobber verwijdert eerst)
        for (let i = 0; !er && i < 2; i++) {
          await wait(5000);
          er = bestaat();
        }
        if (er) ophalen();
        else fs.rmSync(sumsFile, { force: true });
        const eigen = (await updateSha256Sums({ sumsFile, files })).split('\n');
        const namen = new Set(files.map((f) => path.basename(f)));
        const regels = eigen.filter((l) => namen.has(parseChecksumLine(l)?.name));
        run(['release', 'upload', tag, sumsFile, '--clobber']);
        await wait(8000 + Math.floor(Math.random() * 12000));
        const terug = ophalen().split(/\r?\n/);
        if (regels.every((l) => terug.includes(l))) return;
        fout = new Error('eigen regels ontbreken na het uploaden');
      } catch (err) {
        fout = err;
        await wait(5000);
      }
    }
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
  throw new Error(`SHA256SUMS.txt van ${tag} niet bijgewerkt na ${attempts} pogingen: ${fout && fout.message}`);
}

export async function main(argv = process.argv.slice(2)) {
  let release = '';
  let sumsFile = '';
  const files = [];

  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg.startsWith('--release=')) {
      release = arg.slice('--release='.length);
    } else if (arg.startsWith('--sums=')) {
      sumsFile = arg.slice('--sums='.length);
    } else if (arg === '--sums' && i + 1 < argv.length) {
      sumsFile = argv[++i];
    } else if (arg.startsWith('--')) {
      console.error(`Onbekende optie: ${arg}`);
      return 2;
    } else {
      files.push(arg);
    }
  }

  if (!(sumsFile || release) || !files.length) {
    console.error(
      'gebruik: node scripts/release/update_sha256sums.mjs (--sums=<SHA256SUMS.txt> | --release=<tag>) <bestand> [...]',
    );
    return 2;
  }

  try {
    if (release) await updateReleaseSums({ tag: release, files });
    else await updateSha256Sums({ sumsFile, files });
    return 0;
  } catch (err) {
    console.error(err && err.message ? err.message : String(err));
    return 1;
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  process.exitCode = await main();
}
