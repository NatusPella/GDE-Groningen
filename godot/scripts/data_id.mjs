// A label for the files in a folder: the same files give the same label on every system (ADR 0126). package.sh puts
// it next to the program and into the data itself, so a game sees without the network whether the data it finds is
// that of its own build. Usage: node data_id.mjs <folder> <label file>...
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

export async function dataId(folder) {
  const files = fs.readdirSync(folder, { recursive: true, withFileTypes: true })
    .filter((e) => !e.isDirectory() && !e.name.endsWith('.id'))
    .map((e) => path.relative(folder, path.join(e.parentPath, e.name)).split(path.sep).join('/'))
    .sort();
  if (!files.length) throw new Error(`geen bestanden in ${folder}`);
  const all = createHash('sha256');
  for (const file of files) {
    const hash = createHash('sha256');
    for await (const chunk of fs.createReadStream(path.join(folder, file))) hash.update(chunk);
    all.update(`${hash.digest('hex')}  ${file}\n`);
  }
  return all.digest('hex');
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const [folder, ...targets] = process.argv.slice(2);
  if (!folder || !targets.length) throw new Error('usage: data_id.mjs <folder> <label file>...');
  const id = await dataId(folder);
  for (const target of targets) fs.writeFileSync(target, `${id}\n`);
  console.log(`${folder}: ${id.slice(0, 16)}`);
}
