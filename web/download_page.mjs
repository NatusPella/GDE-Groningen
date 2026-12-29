// Puts the download page (web/start/downloads.html) on the root of an already built Pages site. The site itself may come from
// an older ref (the old JavaScript web version under play/), so the page is laid over it with the code of the current main.
//   node web/download_page.mjs <site-dir> [--manifest=<latest.json>] [--proef]
// --proef skips the check that the manifest names a Godot release, for a local look.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { START_PAGE, headTags, downloadKnoppen, noemtGodotRelease } from './seo.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));

export function downloadPage(template, manifest, { proef = false } = {}) {
  if (!proef && !noemtGodotRelease(manifest)) throw new Error('update/latest.json names no Godot release yet');
  if (!template.includes('<!--GDE_SEO-->')) throw new Error('downloads.html: <!--GDE_SEO--> not found');
  return downloadKnoppen(template, manifest).replace('<!--GDE_SEO-->', headTags({ path: '', ...START_PAGE }));
}

export function main(argv = process.argv.slice(2)) {
  const dir = argv.find((a) => !a.startsWith('--'));
  if (!dir || !fs.existsSync(path.join(dir, 'play', 'index.html'))) {
    console.error('usage: node web/download_page.mjs <built site with play/> [--manifest=<file>] [--proef]');
    return 2;
  }
  const file =
    argv.find((a) => a.startsWith('--manifest='))?.slice(11) || path.join(HERE, '..', 'update', 'latest.json');
  const html = downloadPage(
    fs.readFileSync(path.join(HERE, 'start', 'downloads.html'), 'utf8'),
    fs.readFileSync(file, 'utf8'),
    { proef: argv.includes('--proef') },
  );
  fs.writeFileSync(path.join(dir, 'index.html'), html);
  console.log(`download page written to ${path.join(dir, 'index.html')}`);
  return 0;
}

if (import.meta.url === pathToFileURL(process.argv[1] || '').href) process.exitCode = main();
