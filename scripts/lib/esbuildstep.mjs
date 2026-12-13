// Optionele bouwstap (#1072, ADR 0066): de spelmodules per bestand verkleinen met esbuild, zonder te bundelen.
// esbuild is geen afhankelijkheid van de repo: de release-Actions installeren hem los (npm install --no-save in .tools) en een lokale
// bouw zonder esbuild valt terug op wat er al was (web/strip.mjs of niets). Geen enkele bouw faalt omdat esbuild ontbreekt.
//
// Wat deze stap doet en niet doet:
//   - elk bestand blijft een eigen module met dezelfde importpaden en dezelfde exportnamen (import.meta.url, workers en de 72
//     dynamische import()-aanroepen blijven werken; lazy-geladen delen als interieurs en streaming blijven eigen bestanden);
//   - stand 'veilig' (standaard): spaties, commentaar en syntax korter; geen enkele naam verandert;
//   - stand 'namen': ook de lokale namen binnen een module korter (de geëxporteerde namen blijven). Eerst met de Electron-rookproef
//     bekijken (GDE_MINIFY=namen) voordat hij de standaard wordt;
//   - echt bundelen (een paar grote chunks voor het statische deel van main.js) komt pas na een laadmeting in Electron
//     (scripts/perf/loadcheck.sh of fpslaad.mjs, __loadMarks); zie ADR 0066 voor de volgorde.
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';

// Zoekt esbuild: gewoon geïnstalleerd, of in een .tools-map (web/.tools, desktop/.tools, <repo>/.tools) of via GDE_ESBUILD_DIR.
// Geeft de module terug of null.
export async function loadEsbuild(root) {
  const dirs = [process.env.GDE_ESBUILD_DIR, path.join(root, '.tools'), path.join(root, 'web', '.tools'), path.join(root, 'desktop', '.tools'), root].filter(Boolean);
  for (const d of dirs) {
    try {
      const req = createRequire(path.join(path.resolve(d), 'x.js'));
      const file = req.resolve('esbuild');
      const mod = await import(pathToFileURL(file).href);
      const api = mod.default && mod.default.transform ? mod.default : mod;
      if (typeof api.transform === 'function') return api;
    } catch { /* volgende map */ }
  }
  try {
    const mod = await import('esbuild');
    const api = mod.default && mod.default.transform ? mod.default : mod;
    if (typeof api.transform === 'function') return api;
  } catch { /* niet geïnstalleerd */ }
  return null;
}

// 'uit' | 'veilig' | 'namen' uit een argumentenlijst en omgeving. --minify, --minify=veilig, --minify=namen, --no-minify; GDE_MINIFY=0|1|veilig|namen.
export function minifyMode(argv = process.argv, env = process.env) {
  if (argv.includes('--no-minify') || env.GDE_MINIFY === '0') return 'uit';
  const a = argv.find((v) => v === '--minify' || v.startsWith('--minify='));
  const v = a ? (a.includes('=') ? a.slice(a.indexOf('=') + 1) : 'veilig') : (env.GDE_MINIFY || '');
  if (v === 'namen') return 'namen';
  if (v === 'veilig' || v === '1') return 'veilig';
  return 'auto'; // niet gevraagd: de aanroeper beslist (het web gebruikt esbuild als hij er is)
}

// Fase 3 (#1072): bundelen vraagt om --bundle of GDE_BUNDLE=1 (de release-Actions zetten dat; lokaal is het uit).
export function bundleRequested(argv = process.argv, env = process.env) {
  return argv.includes('--bundle') || env.GDE_BUNDLE === '1';
}

export function transformOptions(mode) {
  return { format: 'esm', target: 'es2022', legalComments: 'none', minifyWhitespace: true, minifySyntax: true, minifyIdentifiers: mode === 'namen', keepNames: false };
}

// Verkleint de gegeven bestanden ter plekke. Een bestand dat esbuild niet snapt blijft zoals het was (en wordt gemeld).
// Geeft { n, rawBytes, outBytes, skipped: [pad] }.
export async function minifyFiles(esbuild, files, mode = 'veilig', { concurrency = 8 } = {}) {
  const opts = transformOptions(mode);
  const res = { n: 0, rawBytes: 0, outBytes: 0, skipped: [] };
  let i = 0;
  await Promise.all(Array.from({ length: concurrency }, async () => {
    while (i < files.length) {
      const f = files[i++];
      const src = fs.readFileSync(f, 'utf8');
      try {
        const out = (await esbuild.transform(src, { ...opts, sourcefile: path.basename(f) })).code;
        fs.writeFileSync(f, out);
        res.n++; res.rawBytes += src.length; res.outBytes += out.length;
      } catch (e) {
        res.skipped.push(f + ': ' + String(e.message || e).split('\n')[0]);
      }
    }
  }));
  return res;
}
