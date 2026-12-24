// Builds the browser version into ../web-dist: the desktop staging with
// relative paths, every voice/music clip also as Opus (WebM), the small clips
// packed per folder (itch.io takes at most 1000 files), an audio index, the
// loader (web.js) and the service worker (sw.js).
//
//   node web/build.mjs          build web-dist/
//   node web/build.mjs --zip    and zip it for itch.io
//   GDE_WEB_OPUS_ONLY=1 (or --opus-only)  publish only the Opus clips, no mp3/wav fallback: about
//                               300 MB less; used by the Pages workflow (ADR 0048); Safari before 18.4 stays silent
import fs from 'fs';
import os from 'os';
import path from 'path';
import crypto from 'crypto';
import { execFile, execFileSync } from 'child_process';
import { shellFiles } from './precache.mjs';
import { stripJs, tokens } from './strip.mjs';
import { loadEsbuild, minifyMode, minifyFiles, bundleRequested } from '../scripts/lib/esbuildstep.mjs';
import { bundleGame, verifyBundle } from '../scripts/lib/esbuildbundle.mjs';
import { preloadStats, reachableFromMain, withModulePreload } from './preload.mjs';
import { packFiles, packList } from '../scripts/lib/modulepack.mjs';
import { fileURLToPath } from 'url';
import { cleanCounterCode } from '../game/js/webcount.js';
import { SITE_URL, START_PAGE, OG_IMAGE, OG_IMAGE_MAX_BYTES, applyToGamePage, headTags, sitemapXml, robotsTxt, directeKnoppen } from './seo.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.join(HERE, '..');
const OUT = path.join(ROOT, 'web-dist');
const CACHE = path.join(HERE, '.cache', 'opus');
const ZIP = process.argv.includes('--zip');
// GDE_PLAY_PATH=play: the Pages layout (choice page on the root, the game under play/); empty = the game on the root (itch.io, Android)
const PLAY = (process.env.GDE_PLAY_PATH || '').replace(/^\/+|\/+$/g, '');
if (PLAY && (!/^[a-z0-9-]+$/.test(PLAY) || ZIP)) throw new Error('GDE_PLAY_PATH must be a simple folder name and cannot be combined with --zip');
const OPUS_ONLY = process.argv.includes('--opus-only') || process.env.GDE_WEB_OPUS_ONLY === '1';
const { version } = JSON.parse(fs.readFileSync(path.join(ROOT, 'desktop', 'package.json'), 'utf8'));

// itch.io HTML5 limits (itch.io/docs/creators/html5)
const ITCH = { files: 1000, fileBytes: 200e6, totalBytes: 500e6 };
// a pack stays small enough to fetch whole where a server ignores Range
const PACK_MAX = 4e6;
const VOICE = ['-ac', '1', '-b:a', '32k'];
const MUSIC = ['-ac', '2', '-b:a', '96k'];
// files the loading screen counts as "the essentials"
const ESSENTIALS = ['stad.json', 'mapextras.json', 'facilities.json', 'shopplaces.json'];

const mb = (n) => (n / 1e6).toFixed(1) + ' MB';
const sha = (buf) => crypto.createHash('sha1').update(buf).digest('hex');
const rel = (p) => path.relative(OUT, p).split(path.sep).join('/');

function walk(dir, out = []) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walk(p, out); else out.push(p);
  }
  return out;
}
const sizeOf = (files) => files.reduce((a, f) => a + fs.statSync(f).size, 0);

// the G-Music tracks, the race/chase loops and the theme song; the rest is speech
const isMusic = (f) => /^audio\/(gmusic\/[^/]+|scenario\/.+|theme\/.+)\.mp3$/.test(rel(f));

function ffmpeg(src, dst, args) {
  return new Promise((res, rej) => execFile('ffmpeg', ['-v', 'error', '-y', '-i', src, '-vn', '-map_metadata', '-1', '-c:a', 'libopus', ...args, '-f', 'webm', dst],
    (err) => (err ? rej(new Error(`ffmpeg ${src}: ${err.message}`)) : res())));
}

async function pool(items, n, fn) {
  let i = 0, done = 0;
  const tick = () => { if (++done % 250 === 0 || done === items.length) process.stdout.write(`\r  opus ${done}/${items.length}`); };
  await Promise.all(Array.from({ length: n }, async () => {
    while (i < items.length) { const it = items[i++]; await fn(it); tick(); }
  }));
  process.stdout.write('\n');
}

async function main() {
  console.log(`web build GDE Groningen ${version}`);
  execFileSync(process.execPath, [path.join(ROOT, 'desktop', 'build.mjs')], {
    stdio: 'inherit', env: { ...process.env, GDE_MINIFY: '0', GDE_BUNDLE: '0', GDE_STAGE_OUT: OUT, GDE_STAGE_RELATIVE: '1', ...(process.env.GDE_DEV_BUILD === '1' ? {} : { GDE_RELEASE_BUILD: '1' }) }, // de webversie is wat spelers openen: nooit 'ontwikkelbouw' in het menu (alleen GDE_DEV_BUILD=1 voor een eigen proefbouw)
  });
  const before = walk(OUT);
  const beforeBytes = sizeOf(before);

  // 0. #1428: the modules without comments and indentation (a third less to download); every file is
  // checked to still have exactly the same tokens. --no-strip (or GDE_WEB_NO_STRIP=1) keeps the source as it is.
  // #1072 (ADR 0066): is esbuild er (de release-Actions installeren hem los), dan verkleint hij elke module per bestand (zonder bundelen);
  // anders blijft het bij de strip hieronder. --minify=namen (of GDE_MINIFY=namen) verkort ook lokale namen; --no-minify slaat esbuild over.
  const minMode = minifyMode();
  let minified = false;
  if (bundleRequested() && minMode !== 'uit') {
    // fase 3: het statische deel van main.js in een paar chunks; workers en lazy delen blijven eigen bestanden (ADR 0066)
    const esbuild = await loadEsbuild(ROOT);
    if (!esbuild) console.warn('bundel: esbuild niet gevonden, terugval op losse modules');
    else {
      const r = await bundleGame(esbuild, OUT, { mode: minMode === 'namen' ? 'namen' : 'veilig' });
      const bad = verifyBundle(OUT);
      if (bad.length) throw new Error('bundel: ontbrekende paden: ' + bad.slice(0, 5).join(', '));
      minified = true;
      console.log(`bundel: ${r.entries} ingangen, ${r.outputs} bestanden (${r.chunks} chunks), ${r.removed} losse modules weg, ${mb(r.rawBytes)} -> ${mb(r.outBytes)}`);
    }
  }
  if (!minified && minMode !== 'uit') {
    const esbuild = await loadEsbuild(ROOT);
    if (esbuild) {
      const files = before.filter((p) => /\.m?js$/.test(p) && rel(p).startsWith('js/'));
      const r = await minifyFiles(esbuild, files, minMode === 'namen' ? 'namen' : 'veilig');
      minified = r.n > 0;
      console.log(`minify (${minMode === 'namen' ? 'namen' : 'veilig'}): ${r.n} modules, ${mb(r.rawBytes)} -> ${mb(r.outBytes)}${r.skipped.length ? `; ${r.skipped.length} overgeslagen` : ''}`);
    } else if (minMode !== 'auto') console.warn('minify: esbuild niet gevonden, terugval op strip');
  }
  if (!minified && !(process.argv.includes('--no-strip') || process.env.GDE_WEB_NO_STRIP === '1')) {
    let rawBytes = 0, strippedBytes = 0, n = 0;
    for (const f of before.filter((p) => /\.m?js$/.test(p) && rel(p).startsWith('js/'))) {
      const src = fs.readFileSync(f, 'utf8');
      const out = stripJs(src);
      const a = tokens(src), b = tokens(out);
      if (a.length !== b.length || a.some((t, k) => t !== b[k])) throw new Error('strip changed the tokens of ' + rel(f));
      fs.writeFileSync(f, out);
      rawBytes += src.length; strippedBytes += out.length; n++;
    }
    console.log(`strip: ${n} modules, ${mb(rawBytes)} -> ${mb(strippedBytes)} (comments and indentation)`);
  }

  // 1. every clip as Opus, cached by content so rebuilds are quick
  const audio = before.filter((f) => /\.(mp3|wav)$/i.test(f));
  const audioBytes = sizeOf(audio);
  fs.mkdirSync(CACHE, { recursive: true });
  const opusOf = new Map();
  await pool(audio, Math.min(4, os.cpus().length), async (f) => {
    const stereo = isMusic(f);
    const args = stereo ? MUSIC : VOICE;
    const key = sha(Buffer.concat([fs.readFileSync(f), Buffer.from(args.join(' '))]));
    const out = path.join(CACHE, key + '.webm');
    if (!fs.existsSync(out)) { await ffmpeg(f, out + '.tmp', args); fs.renameSync(out + '.tmp', out); }
    opusOf.set(f, { file: out, stereo });
  });

  // 2. music stays one file per track (<audio> plays it); short clips go into
  // packs per folder, one set of Opus packs and one of the originals (Safari
  // before 18.4 has no Opus in WebM)
  const index = { packs: [], files: {}, music: {} };
  if (OPUS_ONLY) index.opusOnly = true;
  const byDir = new Map();
  for (const f of audio) {
    const o = opusOf.get(f);
    if (o.stereo) {
      const dst = f.replace(/\.[^.]+$/, '.webm');
      fs.copyFileSync(o.file, dst);
      index.music[rel(f)] = rel(dst);
      if (OPUS_ONLY) fs.rmSync(f);
    } else {
      const d = path.dirname(f);
      if (!byDir.has(d)) byDir.set(d, []);
      byDir.get(d).push(f);
    }
  }
  fs.mkdirSync(path.join(OUT, 'audio', 'packs'), { recursive: true });
  const writePack = (parts) => {
    const buf = Buffer.concat(parts);
    const name = `audio/packs/${sha(buf).slice(0, 12)}.pack`;
    fs.writeFileSync(path.join(OUT, name), buf);
    index.packs.push(name);
    return index.packs.length - 1;
  };
  const pack = (files, read) => {
    const out = new Map();
    let parts = [], members = [], size = 0;
    const flush = () => {
      if (!parts.length) return;
      const p = writePack(parts);
      for (const [f, off, len] of members) out.set(f, [p, off, len]);
      parts = []; members = []; size = 0;
    };
    for (const f of files) {
      const buf = read(f);
      if (size && size + buf.length > PACK_MAX) flush();
      members.push([f, size, buf.length]);
      parts.push(buf);
      size += buf.length;
    }
    flush();
    return out;
  };
  for (const [, files] of [...byDir].sort((a, b) => a[0].localeCompare(b[0]))) {
    files.sort();
    const opus = pack(files, (f) => fs.readFileSync(opusOf.get(f).file));
    const orig = OPUS_ONLY ? null : pack(files, (f) => fs.readFileSync(f));
    for (const f of files) { index.files[rel(f)] = orig ? [...opus.get(f), ...orig.get(f)] : [...opus.get(f)]; fs.rmSync(f); }
  }
  fs.writeFileSync(path.join(OUT, 'audio', 'index.json'), JSON.stringify(index));

  // 2b. findability (owner feedback 29-11). With GDE_PLAY_PATH=play (the Pages workflow) the game moves to web-dist/play/ at the
  // end of the build and the root becomes the choice page (web/start/index.html, "Downloadpagina eerst"); here only the head tags
  // of the game page are filled in. GDE_SITE_URL overrides the Pages address (a fork). Without GDE_PLAY_PATH (itch.io, Android,
  // local) the build stays one game at the root, with no choice page and no tags.
  const site = (process.env.GDE_SITE_URL || SITE_URL).replace(/\/?$/, '/');
  if (PLAY) {
    const gamePage = path.join(OUT, 'index.html');
    fs.writeFileSync(gamePage, applyToGamePage(fs.readFileSync(gamePage, 'utf8'), { site }));
  }

  // 2c. #1490: the module pack (--pack or GDE_PACK=1, default off): the modules of the first wave in ONE file that the service worker
  // unpacks into its cache, so the first start asks for a few dozen files instead of ~1,800. The loose modules stay (fallback without a
  // service worker, ?nosw); the pack leaves every module byte for byte as it is (no rewriting, unlike a bundler: ADR 0066).
  let packName = '';
  if (process.argv.includes('--pack') || process.env.GDE_PACK === '1') {
    const all = walk(OUT).map(rel).sort();
    const reach = reachableFromMain(all, (f) => fs.readFileSync(path.join(OUT, f), 'utf8'));
    const list = packList(all, modulePreloadTags(all, { reachable: reach }));
    const buf = packFiles(list.map((f) => ({ path: f, data: fs.readFileSync(path.join(OUT, f)) })));
    packName = `js/modules-${sha(buf).slice(0, 12)}.pack`;
    fs.writeFileSync(path.join(OUT, packName), buf);
    console.log(`modulepak: ${list.length} modules in ${packName} (${mb(buf.length)})`);
  }

  // #1602: het volle beleid als meta in de spelpagina (GitHub Pages stuurt geen eigen koppen); vóór de cachehash, na de laatste wijziging aan de inline scripts
  { const { createRequire } = await import('node:module'); const { metVolleMeta } = createRequire(import.meta.url)('../desktop/csp.cjs'); const spel = path.join(OUT, 'index.html'); fs.writeFileSync(spel, metVolleMeta(fs.readFileSync(spel, 'utf8'))); }

  // 3. loader + service worker, stamped with the version and a content hash
  // (the cache name) so every build replaces the previous cache
  const files = walk(OUT).sort();
  const h = crypto.createHash('sha1');
  for (const f of files) h.update(rel(f) + '\0' + sha(fs.readFileSync(f)) + '\0');
  for (const f of ['web.js', 'sw.js']) h.update(fs.readFileSync(path.join(HERE, f)));
  const cacheName = `gde-${version}-${h.digest('hex').slice(0, 10)}`;
  const sizes = Object.fromEntries(ESSENTIALS.filter((f) => fs.existsSync(path.join(OUT, f))).map((f) => [f, fs.statSync(path.join(OUT, f)).size]));
  // #757: alleen de schil en de fonts in de precache van de service worker
  const shell = shellFiles(files.map(rel));
  // ADR 0055: the code of the anonymous page count comes from GDE_COUNTER_CODE (GitHub variable); empty or invalid = no counting
  const counterCode = cleanCounterCode(process.env.GDE_COUNTER_CODE || '');
  const stamp = (src) => src.split('__GDE_CACHE__').join(cacheName).split('__GDE_SIZES__').join(JSON.stringify(sizes)).split('__GDE_PRECACHE__').join(JSON.stringify(shell)).split('__GDE_COUNTER__').join(JSON.stringify(counterCode)).split('__GDE_SILENT__').join(String(OPUS_ONLY)).split('__GDE_PACK__').join(packName).split('__GDE_HOME__').join(JSON.stringify(PLAY ? '../' : ''));
  fs.writeFileSync(path.join(OUT, 'web.js'), stamp(fs.readFileSync(path.join(HERE, 'web.js'), 'utf8')));
  fs.writeFileSync(path.join(OUT, 'sw.js'), stamp(fs.readFileSync(path.join(HERE, 'sw.js'), 'utf8')));
  // #757: modulepreload-hints voor de gewone modules (dev/QA/trailer niet)
  const reachable = reachableFromMain(files.map(rel), (f) => fs.readFileSync(path.join(OUT, f), 'utf8')); // review 22-11 N1: alleen wat vanaf main.js bereikbaar is
  const stats = preloadStats(files.map(rel), (f) => fs.statSync(path.join(OUT, f)).size, { reachable });
  console.log('modulepreload: ' + stats.files + ' modules, ' + mb(stats.bytes) + ' in één golf');
  const html = path.join(OUT, 'index.html');
  // withModulePreload stript eerst de hints die de desktop-stage al zette (#1614 punt 20:
  // elke module stond twee keer in de pagina). Met een pak komen de modules uit de cache:
  // geen 1.800 hints, dus alleen strippen.
  const page = withModulePreload(fs.readFileSync(html, 'utf8'), files.map(rel), '<script src="web.js"></script>', { reachable, geenHints: !!packName });
  fs.writeFileSync(html, page);

  // 4. report and the itch.io limits
  const after = walk(OUT);
  const afterBytes = sizeOf(after);
  const opusBytes = [...opusOf.values()].reduce((a, o) => a + fs.statSync(o.file).size, 0);
  const biggest = after.reduce((a, f) => Math.max(a, fs.statSync(f).size), 0);
  console.log(`audio: ${audio.length} clips, ${mb(audioBytes)} as mp3/wav -> ${mb(opusBytes)} as Opus`);
  console.log(`web-dist: ${after.length} files, ${mb(afterBytes)} on disk (staging was ${before.length} files, ${mb(beforeBytes)})`);
  console.log(`download with Opus: ~${mb(beforeBytes - audioBytes + opusBytes)} if every clip is heard (mp3 fallback: ${mb(beforeBytes)})`);
  console.log(`cache: ${cacheName}`);
  const fits = after.length < ITCH.files && biggest < ITCH.fileBytes && afterBytes < ITCH.totalBytes;
  console.log(`itch.io: ${after.length}/${ITCH.files} files, largest ${mb(biggest)}/200 MB, total ${mb(afterBytes)}/500 MB -> ${fits ? 'fits' : 'DOES NOT FIT'}`);

  // 5. the Pages layout: everything built so far moves into web-dist/play/ (a rename, no copy), the root gets the choice page, the card
  // image, sitemap.xml, robots.txt and a sw.js that retires the old root service worker (before 29-11 the game itself lived on the
  // root; the new worker under play/ takes over and deletes the old caches). Old visitors of the root land on the choice page.
  if (PLAY) {
    const game = path.join(OUT, PLAY);
    const tmp = OUT + '.play-tmp';
    fs.mkdirSync(tmp);
    for (const e of fs.readdirSync(OUT)) if (path.join(OUT, e) !== tmp) fs.renameSync(path.join(OUT, e), path.join(tmp, e));
    fs.mkdirSync(game, { recursive: true });
    for (const e of fs.readdirSync(tmp)) fs.renameSync(path.join(tmp, e), path.join(game, e));
    fs.rmdirSync(tmp);
    const og = path.join(HERE, OG_IMAGE);
    if (fs.statSync(og).size > OG_IMAGE_MAX_BYTES) throw new Error(OG_IMAGE + ' is bigger than 150 kB');
    fs.copyFileSync(og, path.join(OUT, OG_IMAGE));
    let start = fs.readFileSync(path.join(HERE, 'start', 'index.html'), 'utf8');
    // #1614: directe downloadlinks uit update/latest.json (in de repo, geen netwerk); ontbreekt het bestand, dan blijven de knoppen naar de nieuwste uitgave wijzen
    const manifestPad = path.join(HERE, '..', 'update', 'latest.json');
    if (fs.existsSync(manifestPad)) start = directeKnoppen(start, fs.readFileSync(manifestPad, 'utf8'));
    if (!start.includes('<!--GDE_SEO-->')) throw new Error('start/index.html: <!--GDE_SEO--> not found');
    fs.writeFileSync(path.join(OUT, 'index.html'), start.split('play/').join(PLAY + '/').replace('<!--GDE_SEO-->', headTags({ site, path: '', ...START_PAGE })));
    fs.writeFileSync(path.join(OUT, 'sitemap.xml'), sitemapXml({ site, lastmod: new Date().toISOString().slice(0, 10) }));
    fs.writeFileSync(path.join(OUT, 'robots.txt'), robotsTxt({ site }));
    fs.copyFileSync(path.join(HERE, 'retire-sw.js'), path.join(OUT, 'sw.js'));
    console.log(`pages layout: choice page on the root, the game under ${PLAY}/`);
  }

  // for hosts that read a `_headers` file: the few enforced rules for every page, the full policy report-only for the pages other than the
  // game (the game page enforces it through its meta, above). GitHub Pages sends no custom headers.
  { const { createRequire } = await import('node:module'); const { CSP_AFGEDWONGEN, volBeleid } = createRequire(import.meta.url)('../desktop/csp.cjs'); const paginas = walk(OUT).filter((f) => f.endsWith('.html')).map((f) => fs.readFileSync(f, 'utf8')); fs.writeFileSync(path.join(OUT, '_headers'), `/*
  Content-Security-Policy: ${CSP_AFGEDWONGEN}
  Content-Security-Policy-Report-Only: ${volBeleid(...paginas)}
`); }

  if (ZIP) {
    if (!fits) throw new Error('not zipping: over the itch.io limits');
    const zip = path.join(ROOT, `GDE-Groningen-${version}-web.zip`);
    fs.rmSync(zip, { force: true });
    execFileSync('zip', ['-q', '-r', '-X', '-n', '.webm:.mp3:.pack:.bin:.glb:.woff2:.gdp', zip, '.'], { cwd: OUT, stdio: 'inherit' });
    console.log(`zip: ${path.relative(ROOT, zip)} (${mb(fs.statSync(zip).size)})`);
  }
}

main().catch((e) => { console.error(e); process.exit(1); });
