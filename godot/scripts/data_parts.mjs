// Puts the game data of a package (gde/data) in zip files that each fit as an attachment of a GitHub release
// (below 2 GiB). Every player unpacks all of them into the folder of the game. The world index is in the first
// part and the manifest of the tiles in the last, so the game says that data is missing when a part is left out.
// Zips with zip.mjs. Usage: node data_parts.mjs <package folder> <output folder> <version>
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { listFiles, zipFiles } from './zip.mjs';

export const PART_BYTES = 1_800_000_000;
const FIXED_TIME = new Date('2026-01-01T00:00:00Z');

const isTileManifest = (file) => file === 'gde/data/wereld/manifest.json';
// the label of the data (data_id.mjs) last: with it the data is complete
const order = (file) => (file === 'gde/data/wereld/index.json' ? 0 : file === 'gde/data/data.id' ? 3 : isTileManifest(file) ? 2 : 1);

/** `files`: [{ file, bytes }] with paths relative to the package folder. Returns the file names per part. */
export function planParts(files, limit = PART_BYTES) {
  const sorted = [...files].sort((a, b) => order(a.file) - order(b.file) || (a.file < b.file ? -1 : 1));
  const parts = [];
  let size = limit;
  for (const { file, bytes } of sorted) {
    if (size + bytes > limit) {
      parts.push([]);
      size = 0;
    }
    parts.at(-1).push(file);
    size += bytes;
  }
  return parts;
}

function main([from, to, version]) {
  if (!from || !to || !version) throw new Error('usage: data_parts.mjs <package folder> <output folder> <version>');
  const files = listFiles(from, 'gde/data').map((file) => ({ file, bytes: fs.statSync(path.join(from, file)).size }));
  // the launcher skips a data part it already has: the same files must give the same zip, so no times of this build
  for (const { file } of files) fs.utimesSync(path.join(from, file), FIXED_TIME, FIXED_TIME);
  fs.mkdirSync(to, { recursive: true });
  for (const [i, part] of planParts(files).entries()) {
    const target = path.resolve(to, `GDE-Groningen-${version}-data-${i + 1}.zip`);
    // level 1: the tiles are compressed already
    zipFiles(from, target, part, 1);
    console.log(`${path.basename(target)}: ${part.length} files, ${fs.statSync(target).size} bytes`);
  }
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) main(process.argv.slice(2));
