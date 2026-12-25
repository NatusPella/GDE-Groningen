// Optionele bouwstap, fase 3 van #1072 (ADR 0066): het statische deel van main.js bundelen met esbuild, in een paar grote chunks.
// Wat eigen bestand blijft: de workers en worklets (new URL('./x.js', import.meta.url), die laadt de browser los) en wat alleen via
// import() wordt geladen (esbuild maakt daar vanzelf een eigen chunk van: interieurs, streaming en andere lazy delen blijven apart).
// 'three' en 'three/addons/' blijven extern: de importmap in index.html wijst ze naar de CDN.
//
// import.meta.url: een module die een asset of stylesheet naast zich zoekt (new URL('./hud_panel.css', import.meta.url)) zit na het bundelen
// in een chunk. Daarom vervangt een plugin import.meta.url in zo'n module door een markering met het oorspronkelijke pad, en schrijft
// de nabewerking daar new URL('<pad vanaf deze uitvoer>', import.meta.url).href van: dezelfde plek als voorheen, ook in een chunk.
import fs from 'node:fs';
import path from 'node:path';

const MARK = 'GDEURL:';
const posix = (p) => p.split(path.sep).join('/');
const walk = (d, o = []) => { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, e.name); e.isDirectory() ? walk(p, o) : o.push(p); } return o; };

// Bestanden die de browser als apart bestand laadt: new URL('./x.js', import.meta.url) (Worker) en audioWorklet.addModule(...).
// Alleen .js-doelen; css en modellen zijn assets en blijven staan waar ze staan.
export function standaloneEntries(jsDir, files = null) {
  const out = new Set();
  const re = /new URL\(\s*['"]([^'"]+\.m?js)['"]\s*,\s*import\.meta\.url\s*\)/g;
  for (const f of files || walk(jsDir).filter((x) => /\.m?js$/.test(x))) {
    let text;
    try { text = fs.readFileSync(f, 'utf8'); } catch { continue; }
    if (!text.includes('import.meta.url')) continue;
    for (const m of text.matchAll(re)) {
      const t = path.resolve(path.dirname(f), m[1]);
      if (fs.existsSync(t)) out.add(t);
    }
  }
  return [...out];
}

function metaUrlPlugin(jsDir) {
  return {
    name: 'gde-meta-url',
    setup(build) {
      build.onLoad({ filter: /\.m?js$/ }, (args) => {
        if (!posix(args.path).startsWith(posix(jsDir) + '/')) return null;
        const text = fs.readFileSync(args.path, 'utf8');
        if (!text.includes('import.meta.url')) return null;
        const rel = posix(path.relative(path.dirname(jsDir), args.path)); // js/hud_panel.js
        return { contents: text.split('import.meta.url').join(JSON.stringify(MARK + rel)), loader: 'js' };
      });
    },
  };
}

// Zet de markeringen in een uitvoerbestand om naar een pad vanaf de plek van dat bestand.
export function resolveMarks(code, outFile, root) {
  return code.replace(/(["'`])GDEURL:([^"'`]+)\1/g, (_m, _q, rel) => {
    const from = path.dirname(outFile);
    let r = posix(path.relative(from, path.join(root, rel)));
    if (!r.startsWith('.')) r = './' + r;
    return `new URL(${JSON.stringify(r)},import.meta.url).href`;
  });
}

// Bundelt <root>/js vanaf main.js ter plekke. root is de gestagede spelmap (bevat index.html en js/).
// mode: 'veilig' | 'namen' (zoals de losse verkleining). Geeft { entries, outputs, chunks, removed, rawBytes, outBytes }.
export async function bundleGame(esbuild, root, { mode = 'veilig', entry = 'js/main.js' } = {}) {
  const jsDir = path.join(root, 'js');
  const all = walk(jsDir).filter((f) => /\.m?js$/.test(f));
  const rawBytes = all.reduce((s, f) => s + fs.statSync(f).size, 0);
  const entryPath = path.join(root, entry);
  const bootPath = path.join(root, 'js', 'boot.js');
  const entries = [
    entryPath,
    ...(fs.existsSync(bootPath) && path.resolve(bootPath) !== path.resolve(entryPath) ? [bootPath] : []),
    ...standaloneEntries(jsDir, all),
  ];
  const result = await esbuild.build({
    entryPoints: entries, outdir: jsDir, outbase: jsDir, entryNames: '[dir]/[name]', chunkNames: 'chunk-[hash]',
    bundle: true, splitting: true, format: 'esm', target: 'es2022', platform: 'browser', allowOverwrite: true, write: false,
    external: ['three', 'three/*', 'node:*', '/vendor/*', 'http://*', 'https://*'], legalComments: 'none', metafile: true, logLevel: 'silent', absWorkingDir: root,
    minifyWhitespace: true, minifySyntax: true, minifyIdentifiers: mode === 'namen', keepNames: false,
    plugins: [metaUrlPlugin(jsDir)],
  });
  const written = new Set();
  let outBytes = 0;
  for (const o of result.outputFiles) {
    const code = resolveMarks(o.text, o.path, root);
    outBytes += Buffer.byteLength(code);
    written.add(path.resolve(o.path));
  }
  // pas na het hele bouwen schrijven en opruimen: esbuild las alle invoer al
  const inputs = Object.keys(result.metafile.inputs).map((p) => path.resolve(root, p)).filter((p) => p.startsWith(jsDir));
  for (const o of result.outputFiles) {
    fs.mkdirSync(path.dirname(o.path), { recursive: true });
    fs.writeFileSync(o.path, resolveMarks(o.text, o.path, root));
  }
  // Een bestand dat in een bundel zit mag weg, tenzij een bestand dat blijft staan (iets wat niet vanaf main.js bereikbaar was, zoals
  // een los hulpbestand) het nog via een relatief pad laadt: die blijven, met alles wat zij laden.
  const keep = new Set(), refRe = /(?:\bfrom\s*|\bimport\s*\(?\s*)["'`](\.{1,2}\/[^"'`]+\.m?js)["'`]/g;
  const queue = all.filter((f) => !inputs.includes(path.resolve(f))).map((f) => path.resolve(f));
  for (const f of written) queue.push(f);
  const seen = new Set(queue);
  for (let f; (f = queue.pop());) {
    let text = '';
    try { text = fs.existsSync(f) ? fs.readFileSync(f, 'utf8') : ''; } catch { continue; }
    if (written.has(f)) text = result.outputFiles.find((o) => path.resolve(o.path) === f)?.text || text;
    for (const m of text.matchAll(refRe)) {
      const t = path.resolve(path.dirname(f), m[1]);
      if (!seen.has(t)) { seen.add(t); queue.push(t); }
    }
  }
  let removed = 0;
  for (const f of inputs) if (!written.has(f) && !seen.has(f) && fs.existsSync(f)) { fs.rmSync(f); removed++; }  const chunks = [...written].filter((f) => path.basename(f).startsWith('chunk-')).length;
  return { entries: entries.length, outputs: written.size, chunks, removed, rawBytes, outBytes, files: [...written] };
}

// Controle op een gebundelde map: elke relatieve import en elk new URL('./x', import.meta.url)-pad moet bestaan.
export function verifyBundle(root) {
  const bad = [];
  const jsDir = path.join(root, 'js');
  const reImp = /(?:\bfrom\s*|\bimport\s*\(?\s*|\bexport\s*\*\s*from\s*)["'](\.{1,2}\/[^"']+)["']/g;
  const reUrl = /new URL\(\s*["'](\.{1,2}\/[^"']+)["']\s*,\s*import\.meta\.url\s*\)(?!\.href)/g;
  for (const f of walk(jsDir).filter((x) => /\.m?js$/.test(x))) {
    const text = fs.readFileSync(f, 'utf8');
    for (const re of [reImp, reUrl]) for (const m of text.matchAll(re)) {
      const t = path.resolve(path.dirname(f), m[1]);
      if (/\.m?js$/.test(m[1]) && !fs.existsSync(t)) bad.push(posix(path.relative(root, f)) + ' -> ' + m[1]);
    }
  }
  return bad;
}
