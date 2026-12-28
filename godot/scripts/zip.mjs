// Makes a zip with `zip`, or with the tar of Windows (bsdtar) where there is no `zip` (Git Bash has none).
// Usage: node zip.mjs <base folder> <zip> <level 1-9> <folder in base> [folders to leave out...]
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

/** Every file below `dir` as a path relative to `base`, with forward slashes. */
export function listFiles(base, dir, skip = []) {
  return fs
    .readdirSync(path.join(base, dir), { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) => path.relative(base, path.join(entry.parentPath, entry.name)).replaceAll('\\', '/'))
    .filter((file) => !skip.some((folder) => file.startsWith(`${folder}/`)))
    .sort();
}

/** Zips `files` (relative to `base`, in this order) into `target`. */
export function zipFiles(base, target, files, level) {
  const out = path.resolve(target);
  const run = (program, args) =>
    spawnSync(program, args, { cwd: base, input: `${files.join('\n')}\n`, stdio: ['pipe', 'inherit', 'inherit'] });
  let result = run('zip', ['-q', `-${level}`, '-X', out, '-@']);
  if (result.error?.code === 'ENOENT' && process.platform === 'win32') {
    result = run(path.join(process.env.SystemRoot, 'System32', 'tar.exe'), [
      '--format',
      'zip',
      '--options',
      `zip:compression-level=${level},zip:hdrcharset=UTF-8`,
      '-cf',
      out,
      '-T',
      '-',
    ]);
  }
  if (result.status !== 0) throw new Error(`zip failed for ${out}`);
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const [base, target, level, dir, ...skip] = process.argv.slice(2);
  if (!dir) throw new Error('usage: zip.mjs <base folder> <zip> <level> <folder> [left out...]');
  zipFiles(base, target, listFiles(base, dir, skip), Number(level));
}
