// Schrijft de sha256 van een releasebestand in de vorm die `sha256sum -c` verwacht:
//   node scripts/release_hashes.mjs <bestand> [...]
// Uitvoer: "<hex>  <naam>" per bestand, naar stdout. Geen netwerk, geen staat.
import { createHash } from 'node:crypto';
import { createReadStream, statSync } from 'node:fs';
import { basename } from 'node:path';
import { pathToFileURL } from 'node:url';

export const hashOf = (file) => new Promise((resolve, reject) => {
  const h = createHash('sha256');
  createReadStream(file).on('data', (c) => h.update(c)).on('end', () => resolve(h.digest('hex'))).on('error', reject);
});

export async function formatHashLine(file) {
  return `${await hashOf(file)}  ${basename(file)}`;
}

export async function main(argv = process.argv.slice(2)) {
  if (!argv.length) { console.error('gebruik: node scripts/release_hashes.mjs <bestand> [...]'); return 2; }
  let code = 0;
  for (const f of argv) {
    if (!statSync(f, { throwIfNoEntry: false })) { console.error('bestaat niet: ' + f); code = 1; continue; }
    console.log(await formatHashLine(f));
  }
  return code;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  process.exitCode = await main();
}
