// Stages the game for the desktop app: copies ../game to build/game, vendors
// every CDN module (three.js + the addons it pulls in, crawled recursively)
// and the Google fonts, rewrites the URLs to local paths and stamps the
// version. Downloads are cached in vendor-cache/ so rebuilds work offline.
import crypto from 'crypto';
import { spawnSync } from 'child_process';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { BUILD_ONLY, DEV_ONLY } from '../scripts/lib/buildonly.mjs';
import { checkWorld, checkAudio, checkOffline, checkModularRigs, formatProblems } from '../scripts/lib/stagecheck.mjs';
import { withModulePreload, reachableFromMain } from '../web/preload.mjs';
import { loadEsbuild, minifyMode, minifyFiles, bundleRequested } from '../scripts/lib/esbuildstep.mjs';
import { bundleGame, verifyBundle } from '../scripts/lib/esbuildbundle.mjs';
import { assertStageOut } from '../scripts/lib/stageout.mjs';
import { opusDieet } from '../scripts/lib/opusstep.mjs';
import { loadLock, lockProblem, serializeLock, sha256, LOCK_FILE } from '../scripts/lib/vendorlock.mjs';
import { writeStoryShards } from '../scripts/build_story_data.mjs';
import { writeVoiceShards } from '../scripts/build_voice_shards.mjs';

// Zet game/wasm/gde-kernels.wasm in de stage. Bron: de gebouwde .wasm van deze checkout (scripts/wasm_build.mjs); de stage bouwt hem als hij
// ontbreekt of niet bij wasm/src past en cargo er is. GDE_WASM=0: niet; GDE_WASM=1: verplicht (de releasestage).
function stageWasm(out) {
  const mode = process.env.GDE_WASM;
  if (mode === '0') return;
  const root = path.join(HERE, '..');
  const script = path.join(root, 'scripts', 'wasm_build.mjs');
  if (!fs.existsSync(path.join(root, 'wasm', 'Cargo.toml')) || !fs.existsSync(script)) { if (mode === '1') throw new Error('wasm: wasm/ ontbreekt'); return; }
  const have = path.join(root, 'game', 'wasm', 'gde-kernels.wasm');
  const check = spawnSync(process.execPath, [script, '--check'], { stdio: 'ignore' });
  if (check.status !== 0) spawnSync(process.execPath, [script, ...(mode === '1' ? ['--require'] : [])], { stdio: 'inherit', cwd: root });
  const fresh = spawnSync(process.execPath, [script, '--check'], { stdio: 'ignore' }).status === 0;
  if (!fresh) {
    if (mode === '1') throw new Error('wasm: de .wasm ontbreekt of is verouderd (GDE_WASM=1 eist hem)');
    console.log('wasm: geen verse .wasm, de stage gebruikt de JS-terugval');
    fs.rmSync(path.join(out, 'wasm'), { recursive: true, force: true });
    return;
  }
  fs.mkdirSync(path.join(out, 'wasm'), { recursive: true });
  for (const f of ['gde-kernels.wasm', 'gde-kernels.json']) fs.copyFileSync(path.join(root, 'game', 'wasm', f), path.join(out, 'wasm', f));
  console.log('wasm: ' + fs.statSync(have).size + ' bytes in de stage');
}


const HERE = path.dirname(fileURLToPath(import.meta.url));
import { createRequire } from 'module';
import { stageMoved } from '../scripts/lib/gamedata.mjs';
createRequire(import.meta.url)('./envcompat.js'); // GTE_* -> GDE_*
// GDE_STAGE_SRC / GDE_STAGE_OUT stage another checkout (perf runs against main)
const SRC = process.env.GDE_STAGE_SRC || path.join(HERE, '..', 'game');
const VIADUCTS = process.env.GDE_VIADUCTS !== '0'; // province tiles with height profiles for bridges and viaducts (#235, #300); GDE_VIADUCTS=0 builds them flat
const OUT = path.resolve(process.env.GDE_STAGE_OUT || path.join(HERE, 'build', 'game'));
const CACHE = path.join(HERE, 'vendor-cache');
const LOCK_PATH = path.join(HERE, LOCK_FILE);
const LOCK = loadLock(LOCK_PATH);
const UPDATE_LOCK = process.env.GDE_UPDATE_VENDOR_LOCK === '1';
const usedVendor = new Map();
// --no-world / GDE_NO_WORLD=1: vendor three.js and the fonts but skip the map tiles. The CI test
// runner has no data/cache/province (a Geofabrik extract, not in git) and needs no world: the 3D
// tests only ask for the vendored modules, and the world-bound tests skip themselves (#500-ci).
const NO_WORLD = process.argv.includes('--no-world') || process.env.GDE_NO_WORLD === '1';
const CDN = 'https://cdn.jsdelivr.net/npm/';
const THREE = CDN + 'three@0.160.0/build/three.module.js';
const ADDONS = CDN + 'three@0.160.0/examples/jsm/';
// Bebas Neue for the UI, Big Shoulders Display for the logo (one variable font)
const FONT_CSS = 'https://fonts.googleapis.com/css2?family=Bebas+Neue&family=Big+Shoulders+Display:wght@700;800;900&display=swap';
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36';
// GDE_STAGE_RELATIVE=1 (the web build): vendor paths relative to each file,
// so the folder works from any sub path (itch.io, GitHub Pages)
const RELATIVE = process.env.GDE_STAGE_RELATIVE === '1';
const { version } = JSON.parse(fs.readFileSync(path.join(HERE, 'package.json'), 'utf8'));

async function cached(url, key) {
  const file = path.join(CACHE, key);
  // #593: de lock is de waarheid. Zonder update flag moet elk bestand (vers gedownload of
  // uit de cache) exact de gecommitte sha256 hebben; een oude of aangepaste cache wordt
  // één keer opnieuw opgehaald en daarna alsnog geweigerd als de bytes afwijken.
  const accept = (buf) => {
    usedVendor.set(key, { url, sha256: sha256(buf) });
    if (UPDATE_LOCK) return;
    const probleem = lockProblem(LOCK, key, buf, url);
    if (probleem) throw new Error('vendorcontrole: ' + probleem);
  };
  if (fs.existsSync(file)) {
    const buf = fs.readFileSync(file);
    const probleem = UPDATE_LOCK ? null : lockProblem(LOCK, key, buf, url);
    if (!probleem) { accept(buf); return buf; }
    console.warn(`vendor-cache wijkt af van ${LOCK_FILE}; opnieuw downloaden: ${key}`);
  }
  const res = await fetch(url, { headers: { 'user-agent': UA } });
  if (!res.ok) throw new Error(`download failed ${res.status}: ${url}`);
  const buf = Buffer.from(await res.arrayBuffer());
  accept(buf);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, buf);
  return buf;
}

function walk(dir, out = []) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walk(p, out); else out.push(p);
  }
  return out;
}

const IMPORT_RE = /(?:import|export)\s[^'"]*?from\s*['"]([^'"]+)['"]|import\s*\(\s*['"]([^'"]+)['"]\s*\)|import\s+['"]([^'"]+)['"]/g;

function resolveSpec(spec, base) {
  if (spec === 'three') return THREE;
  if (spec.startsWith('three/addons/')) return ADDONS + spec.slice('three/addons/'.length);
  if (spec.startsWith('https://')) return spec;
  if (spec.startsWith('.') && base) return new URL(spec, base).href;
  return null;
}

// GDE_PREBUILT_WORLD=<dir>: take the staged map tiles of an earlier build as they are (a CI runner has no
// data/cache for the province, .github/workflows/mac-release.yml)
function packWorld() {
  const root = path.dirname(SRC);
  if (NO_WORLD) {
    console.log('map tiles: overgeslagen (--no-world; de tests hebben geen wereld nodig)');
    return;
  }
  if (process.env.GDE_PREBUILT_WORLD) {
    const dir = path.resolve(process.env.GDE_PREBUILT_WORLD);
    if (!fs.existsSync(path.join(dir, 'index.json'))) throw new Error('GDE_PREBUILT_WORLD has no index.json: ' + dir);
    fs.rmSync(path.join(OUT, 'world'), { recursive: true, force: true });
    fs.cpSync(dir, path.join(OUT, 'world'), { recursive: true });
    bakeGroundColor(path.join(OUT, 'world'), root); // #1168: idempotent, also on a prebuilt world
    // the stage bakes the ground itself, also for a world from another machine
    bakeTerrain(path.join(OUT, 'world'), root);
    // a world from another machine is only as good as its index: check it before it goes into the app (#496)
    const check = checkWorld(path.join(OUT, 'world'));
    if (!check.ok) throw new Error('GDE_PREBUILT_WORLD is incomplete:\n' + formatProblems(check.problems));
    console.log(`map tiles: ${check.packs} packs, ${check.tiles} tiles (prebuilt)`);
    return;
  }
  const packer = path.join(root, 'scripts', 'world', 'pack_tiles.mjs');
  if (!fs.existsSync(packer) || !fs.existsSync(path.join(SRC, 'js', 'gdt.js'))) { console.log('no tile packer in this checkout: JSON map only'); return; }
  const h = crypto.createHash('sha1');
  for (const f of ['stad.json', 'mapextras.json', 'js/gdt.js', 'js/mapdata.js', 'js/elevation.js', 'js/passages.js', 'js/museumplan.js', 'js/util.js', 'js/worldbuilder.js', 'js/roadrules.js', 'js/derive.js', 'js/spatialgrid.js', 'js/treeclear.js', 'js/waterdupes.js', 'js/poisections.js', 'js/waterlevels.js']) h.update(fs.readFileSync(path.join(SRC, f)));
  h.update(fs.readFileSync(packer));
  // STAD_LAAG (#90): de stadslagen uit de OSM-bouw maken een andere wereld
  h.update(String(process.env.STAD_LAAG || ''));
  if (process.env.GDE_RELIEF === '0') h.update('relief-off'); // a flat test world (#269, perf A/B) is another world than the one with the relief
  for (const f of ['stad_bomen.json', 'binnenplaatsen.json', 'stadsmeubilair_groningen.json.gz']) { const q = path.join(root, 'godot', 'data-src', 'city', f); if (fs.existsSync(q)) h.update(fs.readFileSync(q)); }
  const stadLaag = path.join(root, 'scripts', 'world', 'stad_laag.mjs');
  if (fs.existsSync(stadLaag)) h.update(fs.readFileSync(stadLaag));
  // wegen en spoor van de stad uit OSM (stad_wegen.mjs en wat het aanroept): de oplossers en het ringprofiel bepalen de stadswegen
  for (const f of ['stad_wegen.mjs', 'stad_spoor.mjs', 'ring_elevation.mjs', 'profile.mjs', 'terrain.mjs', 'relief.mjs', 'reliefmask.mjs', 'railprofile.mjs', 'stad_cache.mjs', 'stad_na.mjs', 'stad_bomen.mjs', 'gemeente_meubilair.mjs', 'road_seams.mjs']) { const q = path.join(root, 'scripts', 'world', f); if (fs.existsSync(q)) h.update(fs.readFileSync(q)); }
  // de dekking van de stadskaart (stad.json): bepaalt welke OSM-rijen de stad krijgt
  const stadCover = path.join(root, 'scripts', 'world', 'citycover.mjs');
  if (fs.existsSync(stadCover)) h.update(fs.readFileSync(stadCover));
  // what else goes into the rows when the checkout has it: the height chain,
  // the profiles, junctions and routes, the building attributes, the 3D BAG
  // extract and fetched AHN rasters
  const extra = ['js/buildingheights.js', 'js/roadprofile.js', 'js/junctions.js', 'js/navgraph.js', 'js/roadgraph.js', 'js/corridorrail.js'].map((f) => path.join(SRC, f))
    .concat(['data/world/building_attrs.json.gz', 'data/world/3dbag.json.gz', 'data/world/ahn/index.json'].map((f) => path.join(root, f)));
  for (const f of extra) if (fs.existsSync(f)) h.update(fs.readFileSync(f));
  const ahn = path.join(root, 'data', 'world', 'ahn');
  if (fs.existsSync(ahn)) for (const f of fs.readdirSync(ahn).sort()) if (f.endsWith('.bin')) h.update(fs.readFileSync(path.join(ahn, f)));
  // the proefstrook (scripts/world/build_corridor.mjs): its scripts and caches
  const corridor = path.join(root, 'scripts', 'world', 'build_corridor.mjs');
  const corInputs = fs.existsSync(corridor) ? [corridor, path.join(root, 'scripts', 'world', 'corridor.mjs'), path.join(root, 'scripts', 'world', 'cityroutes.mjs'), path.join(root, 'scripts', 'world', 'cityroutes_src.json'), path.join(root, 'scripts', 'world', 'farprops.mjs'), path.join(SRC, 'js', 'navgraph.js'),
    path.join(root, 'data', 'ommeland_raw.json.gz'), path.join(root, 'data', 'facilities_raw.json.gz')] : [];
  const corDir = path.join(root, 'data', 'world', 'corridor');
  if (corInputs.length && fs.existsSync(corDir)) for (const f of fs.readdirSync(corDir).sort()) corInputs.push(path.join(corDir, f));
  for (const f of corInputs) if (fs.existsSync(f)) h.update(fs.readFileSync(f));
  // the whole province (godot/tools/Gde.WorldBuilder, ADR 0119) from the Geofabrik
  // extract's caches in data/cache/province* (extract_province.py), when there
  const province = path.join(root, 'godot', 'tools', 'Gde.WorldBuilder');
  const cacheDir = path.join(root, 'data', 'cache');
  const provDirs = fs.existsSync(province) && fs.existsSync(path.join(cacheDir, 'province', 'province.json.gz'))
    ? fs.readdirSync(cacheDir).filter((d) => d === 'province' || d.startsWith('province-')).sort().map((d) => path.join(cacheDir, d)) : [];
  if (provDirs.length) {
    // the C# sources of the province build (and the two it links from Gde.Baker) and the data beside them
    const sources = fs.readdirSync(province, { recursive: true }).map(String).filter((f) => f.endsWith('.cs') && !/(^|[\\/])(bin|obj)[\\/]/.test(f)).sort().map((f) => path.join(province, f));
    const linked = ['JsMath.cs', 'SpeedLimit.cs'].map((f) => path.join(root, 'godot', 'tools', 'Gde.Baker', f));
    const own = path.join(root, 'godot', 'data-src', 'world');
    for (const f of [...sources, path.join(province, 'Gde.WorldBuilder.csproj'), ...linked, ...fs.readdirSync(own).sort().map((f) => path.join(own, f))]) if (fs.existsSync(f) && fs.statSync(f).isFile()) h.update(fs.readFileSync(f));
    h.update(VIADUCTS ? 'viaducts' : 'flat');
    const bagP = path.join(root, 'data', 'world', '3dbag_province.json.gz');
    if (fs.existsSync(bagP)) h.update(fs.readFileSync(bagP));
    for (const d of provDirs) for (const f of fs.readdirSync(d).filter((q) => q.endsWith('.json.gz')).sort()) { h.update(f); h.update(fs.readFileSync(path.join(d, f))); }
  }
  const WCACHE = path.join(HERE, '.world-cache');
  const cache = path.join(WCACHE, 'world-' + h.digest('hex').slice(0, 16));
  // a cache counts as done only when its packs are all there: an interrupted
  // build (or a second builder in the same folder) leaves an index without the
  // packs it names, and that world used to be reused for every next stage (#496)
  const cachedWorld = checkWorld(cache);
  if (!cachedWorld.ok) {
    if (fs.existsSync(path.join(cache, 'index.json'))) console.log('map tiles: cache incomplete, rebuilding\n' + formatProblems(cachedWorld.problems));
    fs.rmSync(cache, { recursive: true, force: true });
    // stad.json is de handlaag: water, groen, bomen en gebouwen van de stad komen uit de OSM-tegelbouw (data/cache/province)
    if (!provDirs.length) throw new Error('the city layers come from the OSM tile build: run scripts/world/extract_province.py (data/cache/province), or set GDE_PREBUILT_WORLD');
    const t = Date.now();
    const r = spawnSync(process.execPath, [packer, '--game', SRC, '--out', cache], { stdio: 'inherit', cwd: root });
    if (r.status !== 0) { fs.rmSync(cache, { recursive: true, force: true }); throw new Error('packing the map tiles failed'); }
    if (corInputs.length) {
      const c = spawnSync(process.execPath, [corridor, '--out', cache, '--city', path.join(cache, 'index.json')], { stdio: 'inherit', cwd: root });
      if (c.status !== 0) { fs.rmSync(cache, { recursive: true, force: true }); throw new Error('building the corridor tiles failed'); }
    }
    if (provDirs.length) {
      // build-province also merges the overlays into the city's tiles and writes the property index
      const c = spawnSync('dotnet', ['run', '--project', province, '-c', 'Release', '--', 'build-province', '--root', root, '--out', cache, '--city', path.join(cache, 'index.json'), ...(VIADUCTS ? [] : ['--flat']), ...(fs.existsSync(path.join(root, 'data', 'world', 'ahn', 'index.json')) ? ['--terrain'] : [])], { stdio: 'inherit', cwd: root });
      if (c.status !== 0) { fs.rmSync(cache, { recursive: true, force: true }); throw new Error('building the province tiles failed'); }
    }
    for (const d of fs.readdirSync(WCACHE)) if (path.join(WCACHE, d) !== cache) fs.rmSync(path.join(WCACHE, d), { recursive: true, force: true });
    console.log(`packed the map tiles in ${((Date.now() - t) / 1000).toFixed(0)} s`);
  }
  // replace, never merge: a game/world from the checkout or an earlier stage has
  // pack names from another generation and would stay next to the new ones
  fs.rmSync(path.join(OUT, 'world'), { recursive: true, force: true });
  fs.cpSync(cache, path.join(OUT, 'world'), { recursive: true });
  // the ground colour from the aerial photo (#1168), when its cache is there
  bakeGroundColor(path.join(OUT, 'world'), root);
  // bake the terrain ground before the final check that ships it
  bakeTerrain(path.join(OUT, 'world'), root);
  const check = checkWorld(path.join(OUT, 'world'));
  if (!check.ok) throw new Error('the staged world is incomplete:\n' + formatProblems(check.problems));
  console.log(`map tiles: ${check.packs} packs, ${check.tiles} tiles`);
}

// The ground colour per tile from the open aerial photo and the paving per road from the BGT (scripts/world/groundcolor_bake.mjs,
// #1168): a BLOB 'gk1' and a field `srf` on the road rows of the staged tiles. Development data only: without the caches
// (scripts/world/aerialphoto.mjs --fetch, scripts/world/bgt_fetch.mjs --fetch) the tiles stay as they are and the game keeps its own
// ground and paving. GDE_GROUNDCOLOR=0 skips it; only the streamed province tiles by default (the pinned city tiles load at start,
// web too), GDE_GROUNDCOLOR_CITY=1 adds them; their BGT paving and fences (~50 kB in all) come by default, GDE_BGT_CITY=0 leaves them out.
function bakeGroundColor(worldDir, root) {
  const dir = process.env.GDE_AERIAL_DIR || path.join(root, 'data', 'cache', 'luchtfoto');
  const bgt = process.env.GDE_BGT_DIR || path.join(root, 'data', 'cache', 'bgt');
  const script = path.join(root, 'scripts', 'world', 'groundcolor_bake.mjs');
  if (process.env.GDE_GROUNDCOLOR === '0' || !fs.existsSync(script) || (!fs.existsSync(dir) && !fs.existsSync(bgt))) {
    console.log('ground colour: skipped (no aerial photo or BGT cache; scripts/world/aerialphoto.mjs --fetch --province)');
    return;
  }
  const r = spawnSync(process.execPath, [script, '--world=' + worldDir, '--quiet', ...(process.env.GDE_GROUNDCOLOR_CITY === '1' ? ['--city'] : []), ...(process.env.GDE_BGT_CITY === '0' ? ['--no-city-bgt'] : [])], { stdio: 'inherit', cwd: root });
  if (r.status !== 0) throw new Error('baking the ground colour failed (set GDE_GROUNDCOLOR=0 to stage without it)');
}

// The terrain ground as a build artefact (scripts/world/bake_terrain.mjs). The
// game reads world/terrain.bin at boot (tileworld.js, scene3d.js) and builds the
// ground itself only when the file is missing or does not fit the world; the
// build fails rather than shipping half a cache.
function bakeTerrain(worldDir, root) {
  if (process.env.GDE_TERRAIN_CACHE === '0') {
    console.log('terrain: cache skipped (GDE_TERRAIN_CACHE=0); the game builds the ground itself');
    return;
  }
  const script = path.join(root, 'scripts', 'world', 'bake_terrain.mjs');
  if (!fs.existsSync(script)) {
    console.log('terrain: no baker in this checkout; the game builds the ground itself');
    return;
  }
  const r = spawnSync(process.execPath, [script, '--world=' + worldDir, '--quiet'], { stdio: 'inherit', cwd: root });
  if (r.status !== 0) throw new Error('baking the terrain failed (set GDE_TERRAIN_CACHE=0 to stage without a cache)');
  const file = path.join(worldDir, 'terrain.bin');
  console.log(`terrain: baked (${(fs.statSync(file).size / 1e6).toFixed(1)} MB, ${path.relative(root, file)})`);
}

async function main() {
  console.log(`staging GDE Groningen ${version}`);
  // nooit de repo, de bron of een gebruikersmap recursief wissen (#593 punt 6)
  assertStageOut(OUT, { repoRoot: path.join(HERE, '..'), desktopDir: HERE });
  if (process.env.GDE_STAGE_OUT) console.log('stage: vervangt ' + OUT);
  fs.rmSync(process.env.GDE_STAGE_OUT ? OUT : path.join(HERE, 'build'), { recursive: true, force: true });
  // tts.json records how each voice clip was made; the game never reads it
  // build-only modules of game/js (scripts/lib/buildonly.mjs) stay out of the app
  const skipJs = new Set(BUILD_ONLY.map((f) => path.join(SRC, 'js', f)));
  // #1614: een spelersbouw (release.sh, de webbouw, Actions op een tag) levert de ontwikkelpagina's niet mee
  const spelersbouw = process.env.GDE_RELEASE_BUILD === '1' || /^refs\/tags\//.test(process.env.GITHUB_REF || '');
  if (spelersbouw) for (const f of DEV_ONLY) skipJs.add(path.join(SRC, ...f.split('/')));
  fs.cpSync(SRC, OUT, { recursive: true, filter: (p) => path.basename(p) !== 'tts.json' && !skipJs.has(p) });
  stageMoved(OUT); // gegevens die ook de wereldbouw leest, staan buiten game/
  // Generate sharded story bundles and voice manifest shards at build time (never committed to git).
  {
    const scriptPath = path.join(SRC, 'storydata', 'script.json');
    const linesManifestPath = path.join(SRC, 'audio', 'voicelines', 'lines', 'manifest.json');
    const scriptData = JSON.parse(fs.readFileSync(scriptPath, 'utf8'));
    const storyRes = writeStoryShards(path.join(OUT, 'storydata'), scriptData);
    const linesManifest = JSON.parse(fs.readFileSync(linesManifestPath, 'utf8'));
    const voiceRes = writeVoiceShards(path.join(OUT, 'audio', 'voicelines', 'lines'), { linesManifest, script: scriptData });
    console.log(`shards: ${storyRes.index.acts.length} story acts, ${voiceRes.index.shards.length} voice shards (${voiceRes.index.totalWithAliases} keys)`);
  }
  // de Rust-rekenkernen (ADR 0076): bouw de .wasm als cargo er is (GDE_WASM=0 slaat over, GDE_WASM=1 eist hem) en zet hem naast het spel;
  // zonder .wasm draait het spel op de JS-terugval (game/js/wasm/loader.js), dus een stage zonder cargo is geen fout
  stageWasm(OUT);
  // the start screen's "Wat is er nieuw" panel reads the changelog
  fs.copyFileSync(path.join(HERE, '..', 'CHANGELOG.md'), path.join(OUT, 'CHANGELOG.md'));
  // the vendored three.js and fonts must ship with their licence texts
  fs.copyFileSync(path.join(HERE, '..', 'NOTICE.md'), path.join(OUT, 'NOTICE.md'));
  fs.cpSync(path.join(HERE, '..', 'licenses'), path.join(OUT, 'licenses'), { recursive: true });
  // de mensen (ADR 0050): zonder de twee rigs valt het hele spel stil terug op de oude procedurele mensen; een stage of release
  // zonder die bestanden is stuk, dus stoppen in plaats van stil bouwen (controle coördinator 24-11, #1330)
  { const rigs = checkModularRigs(OUT); if (!rigs.ok) throw new Error('de mensen ontbreken in de stage: ' + formatProblems(rigs.problems)); }

  // 1. which CDN modules does the game use?
  const texts = walk(OUT).filter((f) => /\.(js|mjs|html)$/.test(f));
  const queue = new Set([THREE]);
  for (const f of texts) {
    const src = fs.readFileSync(f, 'utf8');
    for (const m of src.matchAll(/https:\/\/cdn\.jsdelivr\.net\/npm\/[^'"\s)]+\.js/g)) queue.add(m[0]);
    for (const m of src.matchAll(/['"](three\/addons\/[^'"]+)['"]/g)) queue.add(resolveSpec(m[1]));
  }

  // 2. download them and everything they import
  const done = new Set();
  const todo = [...queue];
  while (todo.length) {
    const url = todo.pop();
    if (done.has(url) || !url.startsWith(CDN)) continue;
    done.add(url);
    const rel = url.slice(CDN.length);
    // forward slashes: de lock moet op Windows en Linux dezelfde sleutels hebben (#593)
    const buf = await cached(url, 'npm/' + rel);
    const dst = path.join(OUT, 'vendor', 'npm', rel);
    fs.mkdirSync(path.dirname(dst), { recursive: true });
    fs.writeFileSync(dst, buf);
    for (const m of buf.toString('utf8').matchAll(IMPORT_RE)) {
      const next = resolveSpec(m[1] || m[2] || m[3], url);
      if (next && !done.has(next)) todo.push(next);
    }
  }
  console.log(`vendored ${done.size} modules`);

  // 3. the fonts. De CSS staat vast in desktop/vendor-fonts.css: Google serveert twee
  // varianten van zijn CSS (met /s/- of /l/font?-URL's), dus een lock op de opgehaalde CSS
  // of op index-genummerde bestanden zou per build verschillen. De vijf vaste
  // gstatic-URL's uit die CSS moeten aan de sha256-lock voldoen (#593).
  let css = fs.readFileSync(path.join(HERE, 'vendor-fonts.css'), 'utf8');
  const fontUrls = [...new Set([...css.matchAll(/url\((https:\/\/fonts\.gstatic\.com\/[^)]+)\)/g)].map((m) => m[1]))];
  for (const [i, u] of fontUrls.entries()) {
    const name = `font-${i}${path.extname(new URL(u).pathname) || '.woff2'}`;
    const buf = await cached(u, 'fonts/' + name);
    fs.mkdirSync(path.join(OUT, 'vendor', 'fonts'), { recursive: true });
    fs.writeFileSync(path.join(OUT, 'vendor', 'fonts', name), buf);
    css = css.split(u).join(RELATIVE ? name : `/vendor/fonts/${name}`);
  }
  fs.writeFileSync(path.join(OUT, 'vendor', 'fonts', 'fonts.css'), css);
  console.log(`vendored fonts (${fontUrls.length} files)`);
  // #593: de lock hoort bij de bytes die zojuist zijn gecontroleerd; bewust bijwerken mag,
  // stil meeschuiven nooit.
  if (UPDATE_LOCK) {
    fs.writeFileSync(LOCK_PATH, serializeLock(Object.fromEntries(usedVendor)));
    console.log(`vendor-lock bijgewerkt: ${usedVendor.size} bestanden -> ${LOCK_FILE}`);
  } else {
    const ongebruikt = Object.keys(LOCK.files).filter((k) => !usedVendor.has(k));
    if (ongebruikt.length) console.warn(`vendor-lock noemt ${ongebruikt.length} bestand(en) die deze build niet (meer) haalt: ${ongebruikt.join(', ')}`);
  }

  // 4. point the game at the local copies
  const vendorDir = (f) => {
    if (!RELATIVE) return '/vendor/';
    const rel = path.relative(path.dirname(f), path.join(OUT, 'vendor')).split(path.sep).join('/');
    return (rel.startsWith('.') ? rel : './' + rel) + '/';
  };
  for (const f of texts) {
    let src = fs.readFileSync(f, 'utf8');
    const before = src;
    const vendor = vendorDir(f);
    src = src.split(CDN).join(vendor + 'npm/');
    if (f.endsWith('index.html')) {
      src = src.replace(/<link[^>]+rel="preconnect"[^>]*>\s*/g, '');
      src = src.split(FONT_CSS.replace(/&/g, '&amp;')).join(vendor + 'fonts/fonts.css').split(FONT_CSS).join(vendor + 'fonts/fonts.css');
    }
    if (src !== before) fs.writeFileSync(f, src);
  }

  // 5. version stamp (shown in the main menu)
  // BUILD_DEV (display only, VERSION stays the release number for saves and Samen spelen): an untagged commit that release.sh did not build is a development build
  const releaseBuild = process.env.GDE_RELEASE_BUILD === '1' || /^refs\/tags\//.test(process.env.GITHUB_REF || '') || spawnSync('git', ['describe', '--tags', '--exact-match', 'HEAD'], { cwd: HERE, stdio: 'ignore' }).status === 0;
  fs.writeFileSync(path.join(OUT, 'js', 'version.js'), `export const VERSION = '${version}';\nexport const BUILD_DEV = ${!releaseBuild};\nexport const DEV_PAGES = ${!spelersbouw};\n`);

  // 5-bis. optioneel (#1072, ADR 0066): de spelmodules per bestand verkleinen met esbuild (--minify of GDE_MINIFY=1|veilig|namen). Geen
  // bundel: elk bestand blijft een eigen module. Zonder esbuild blijft de stage zoals hij was. web/build.mjs doet dit zelf (GDE_MINIFY=0 hier).
  {
    const mode = minifyMode();
    if (mode === 'veilig' || mode === 'namen') {
      const esbuild = await loadEsbuild(path.join(HERE, '..'));
      if (!esbuild) console.warn('minify: esbuild niet gevonden (npm install --no-save --prefix desktop/.tools esbuild); de stage blijft onverkleind');
      else if (bundleRequested()) { /* fase 3: stap 5d, na de controles van 5c en 6 (zij lezen de losse modules) */ } else {
        const files = walk(OUT).filter((f) => /\.m?js$/.test(f) && path.relative(OUT, f).split(path.sep).join('/').startsWith('js/'));
        const r = await minifyFiles(esbuild, files, mode);
        console.log(`minify (${mode}): ${r.n} modules, ${(r.rawBytes / 1e6).toFixed(2)} -> ${(r.outBytes / 1e6).toFixed(2)} MB${r.skipped.length ? `; ${r.skipped.length} overgeslagen: ${r.skipped.slice(0, 3).join(' | ')}` : ''}`);
      }
    }
  }

  // 5b. the map as .gdt tiles (scripts/world/pack_tiles.mjs): a build artifact,
  // cached by the content of its inputs
  packWorld();

  // 5c. the music that js/audio.js names: a missing loop is a 404 at the first
  // menu (the menu loop did that in 0.50.0, #496)
  const audio = checkAudio(OUT);
  if (!audio.ok) throw new Error('the stage is missing audio:\n' + formatProblems(audio.problems));
  console.log(`audio files present (${audio.files})`);
  // #1644: het geluid van de desktop-app kleiner, alleen in deze kopie (zonder ffmpeg overgeslagen met een melding)
  if (process.env.GDE_AUDIO_OPUS === '1' && !RELATIVE) await opusDieet(path.join(OUT, 'audio'));

  // 6. nothing may still come from the internet at load time (#593: a failure, not a warning)
  const offline = checkOffline(OUT);
  if (!offline.ok) throw new Error('de stage laadt bij het starten nog van internet:\n' + formatProblems(offline.problems) + '\nVendor het bestand of voeg een uitzondering met reden toe in scripts/lib/stagecheck.mjs.');
  console.log(`offline check: geen externe load-time-URL's in ${offline.files} bestanden`);

  // 5d. optioneel (#1072 fase 3, ADR 0066): het statische deel van main.js bundelen; workers en lazy delen blijven eigen bestanden.
  // Pas hier, want de audio- en offlinecontrole hierboven lezen de losse modules.
  if (bundleRequested() && (minifyMode() === 'veilig' || minifyMode() === 'namen')) {
    const esbuild = await loadEsbuild(path.join(HERE, '..'));
    if (!esbuild) console.warn('bundel: esbuild niet gevonden; de stage blijft uit losse modules bestaan');
    else {
      const mode = minifyMode();
      const r = await bundleGame(esbuild, OUT, { mode });
      const bad = verifyBundle(OUT);
      if (bad.length) throw new Error('bundel: ontbrekende paden: ' + bad.slice(0, 5).join(', '));
      console.log(`bundel (${mode}): ${r.entries} ingangen, ${r.outputs} bestanden (${r.chunks} chunks), ${r.removed} losse modules weg, ${(r.rawBytes / 1e6).toFixed(2)} -> ${(r.outBytes / 1e6).toFixed(2)} MB`);
      const off2 = checkOffline(OUT);
      if (!off2.ok) throw new Error('de bundel laadt nog van internet:\n' + formatProblems(off2.problems));
    }
  }

  // 5a. modulepreload-hints voor de gewone modules (zoals web/build.mjs, #757): de ~1000 modules gaan in één
  // parallelle golf i.p.v. via de ontdekkingswaterfall van losse imports
  {
    const html = path.join(OUT, 'index.html');
    const rels = walk(OUT).map((f) => path.relative(OUT, f).split(path.sep).join('/'));
    const reachable = reachableFromMain(rels, (f) => fs.readFileSync(path.join(OUT, f), 'utf8')); // review 22-11 N1
    fs.writeFileSync(html, withModulePreload(fs.readFileSync(html, 'utf8'), rels, null, { reachable }));
  }
}

main().catch((e) => { console.error(e); process.exit(1); });
