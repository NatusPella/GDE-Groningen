// Merges newly uploaded release file hashes into an existing SHA256SUMS.txt file.
// Exact basename matches are replaced, existing entries for other platforms/files are preserved,
// and output lines are deterministically sorted in `sha256sum -c` / `shasum -a 256 -c` format:
//   node scripts/release/update_sha256sums.mjs --sums=<SHA256SUMS.txt> <file> [...]
import fs from 'node:fs';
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

export async function main(argv = process.argv.slice(2)) {
  let sumsFile = '';
  const files = [];

  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg.startsWith('--sums=')) {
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

  if (!sumsFile || !files.length) {
    console.error('gebruik: node scripts/release/update_sha256sums.mjs --sums=<SHA256SUMS.txt> <bestand> [...]');
    return 2;
  }

  try {
    await updateSha256Sums({ sumsFile, files });
    return 0;
  } catch (err) {
    console.error(err && err.message ? err.message : String(err));
    return 1;
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  process.exitCode = await main();
}
