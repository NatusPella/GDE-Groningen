// Verifies lazy, sharded story script (storydata/index.json + act-*.json) and
// category-sharded voice manifests (audio/voicelines/lines/*.json):
//   1. Zero network fetches on module evaluation of storytext.js and linevoice.js.
//   2. Entering Act 1 fetches only index, Act 1, and active voice shards (>75% smaller than monolithic).
//   3. Mid-campaign Act 4 load fetches Act 4 and prefetches Act 5 in the background.
//   4. All 53 leading-ellipsis aliases resolve identically without running withEllipsisAliases at runtime.
//   5. appSchedule, allScenes (konMinderCount), cardKeys, radioContacts, and banterExchanges work across acts.
//   node scripts/sharded_story_voice_test.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { performance } from 'node:perf_hooks';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const GAME_DIR = path.join(ROOT, 'game');

let n = 0;
let fails = 0;
async function test(name, fn) {
  n++;
  try {
    await fn();
  } catch (e) {
    fails++;
    console.log(`FAIL ${name}: ${e.message || e}`);
  }
}

// Install a minimal browser-like environment with a local-file-backed fetch spy.
const fetchLog = [];
globalThis.window = globalThis.window || {};
globalThis.window.document = globalThis.window.document || {};
globalThis.window.location = globalThis.window.location || { href: pathToFileURL(path.join(GAME_DIR, 'index.html')).href };
globalThis.document = globalThis.window.document;
globalThis.location = globalThis.window.location;

globalThis.fetch = async (url) => {
  const rel = url.startsWith('file://')
    ? path.relative(GAME_DIR, fileURLToPath(url)).replace(/\\/g, '/')
    : url;
  const diskPath = path.join(GAME_DIR, rel);
  const exists = fs.existsSync(diskPath);
  const bytes = exists ? fs.statSync(diskPath).size : 0;
  fetchLog.push({ rel, bytes, ok: exists });
  if (!exists) return { ok: false, status: 404, json: async () => ({}) };
  const raw = fs.readFileSync(diskPath, 'utf8');
  return { ok: true, status: 200, json: async () => JSON.parse(raw) };
};

// 1. Module evaluation must trigger zero network fetches.
const storytext = await import(pathToFileURL(path.join(GAME_DIR, 'js', 'storytext.js')).href);
const voicebank = await import(pathToFileURL(path.join(GAME_DIR, 'js', 'voicebank.js')).href);
const creditsstats = await import(pathToFileURL(path.join(GAME_DIR, 'js', 'creditsstats.js')).href);

await test('module evaluation of storytext.js and voicebank.js (and linevoice.js bank openings) triggers zero network fetches', () => {
  // Simulate linevoice.js module-top openBank calls ('lines', 'atc', 'radio')
  voicebank.openBank('lines');
  voicebank.openBank('atc');
  voicebank.openBank('radio');
  const lvSrc = fs.readFileSync(path.join(GAME_DIR, 'js', 'linevoice.js'), 'utf8');
  assert.ok(!/\bfetch\s*\(/.test(lvSrc), 'linevoice.js has no direct fetch() calls');
  assert.equal(fetchLog.length, 0, `expected 0 fetches at boot, got: ${fetchLog.map((f) => f.rel).join(', ')}`);
  assert.equal(storytext.storyDataReady(), false);
  assert.equal(window.__storytext.indexReady(), false);
});

// 2. Entering Act 1 loads only index.json, act-1.json, and active voice shards.
await test('Act 1 loads only lightweight index, Act 1 scenes, and Act 1 + bubble voice shards', async () => {
  const actListeners = [];
  const unsub = storytext.onStoryActLoaded((act) => actListeners.push(act));

  const ok = await storytext.ensureStoryAct(1, { prefetchNext: false });
  await voicebank.openBank('lines').loadShard('bubbles.json');
  unsub();

  assert.equal(ok, true);
  assert.equal(window.__storytext.indexReady(), true);
  assert.equal(storytext.storyDataReady(1), true);
  assert.equal(storytext.storyDataReady(2), false);
  assert.deepEqual(window.__storytext.loadedActs(), [1]);
  assert.deepEqual(actListeners, [1]);

  const fetched = fetchLog.map((f) => f.rel);
  assert.ok(fetched.includes('storydata/index.json'), 'fetched storydata/index.json');
  assert.ok(fetched.includes('storydata/act-1.json'), 'fetched storydata/act-1.json');
  assert.ok(fetched.includes('audio/voicelines/lines/story-act-1.json'), 'fetched story-act-1.json');
  assert.ok(fetched.includes('audio/voicelines/lines/bubbles.json'), 'fetched bubbles.json');
  assert.ok(!fetched.includes('storydata/script.json'), 'never fetched monolithic script.json');
  assert.ok(!fetched.includes('audio/voicelines/lines/manifest.json'), 'never fetched monolithic lines/manifest.json');
  assert.ok(!fetched.includes('audio/voicelines/lines/career-barks.json'), 'never fetched career-barks.json');
  assert.ok(!fetched.includes('storydata/act-2.json'), 'did not fetch act-2 when prefetchNext is false');

  const monolithicBytes = fs.statSync(path.join(GAME_DIR, 'storydata', 'script.json')).size
    + fs.statSync(path.join(GAME_DIR, 'audio', 'voicelines', 'lines', 'manifest.json')).size;
  const act1Bytes = fetchLog.reduce((sum, f) => sum + f.bytes, 0);
  const reduction = 1 - act1Bytes / monolithicBytes;
  assert.ok(reduction > 0.75, `expected >75% transfer reduction, got ${(reduction * 100).toFixed(1)}% (${(act1Bytes / 1024).toFixed(1)} KiB vs ${(monolithicBytes / 1024).toFixed(1)} KiB)`);
});

await test('Act 1 pre-extracted Naamkaart cards, talkLines, appSchedule, and credits konMinderCount work without loading other acts', () => {
  // M03.2 has Naamkaart for Jelle Terpstra and Mevrouw Hoving, without any regie array in act-1.json
  const sc = storytext.scene('M03.2');
  assert.ok(sc, 'M03.2 is loaded in Act 1');
  assert.equal(sc.regie, undefined, 'regie array is omitted from sharded act bundles');
  const lines = storytext.storyLines(['M03.2']);
  assert.ok(lines.some((l) => l[2].card === 'bewaarder'), 'Mevrouw Hoving name card resolves from pre-extracted cards');
  assert.ok(lines.some((l) => l[2].card === 'jelle'), 'Jelle name card resolves from pre-extracted cards');

  // Recorded Act 1 talk lines resolve their voice from story-act-1.json
  const talk = storytext.talkLines(['M01.4']);
  assert.ok(talk.length > 0 && talk.some((l) => l.voice && l.voice.src), 'Act 1 talkLines resolve voice recordings');

  // appSchedule works across all acts from index.json while only Act 1 is loaded
  const sched = storytext.appSchedule();
  assert.ok(sched.length >= 30, `appSchedule has all campaign entries (${sched.length})`);
  assert.ok(sched.some((a) => a.step === 'M19'), 'Act 4 app schedule entry available from index.json');

  // credits konMinderCount matches monolithic script.json while only Act 1 is loaded
  const mono = JSON.parse(fs.readFileSync(path.join(GAME_DIR, 'storydata', 'script.json'), 'utf8'));
  const monoCount = creditsstats.konMinderCount(mono.scenes, () => true);
  const indexCount = creditsstats.konMinderCount(storytext.allScenes(), () => true);
  assert.equal(indexCount, monoCount, `konMinderCount matches (${indexCount} vs ${monoCount})`);

  // Act 1 radioContacts and banterExchanges work
  const radio = storytext.radioContacts('M02', 'start');
  assert.ok(radio.length > 0 && radio[0].lines.length > 0, 'Act 1 radioContacts resolve');
  const banter = storytext.banterExchanges();
  assert.ok(banter.length > 0, 'Act 1 banterExchanges resolve');
});

// 3. Save-game load in Act 4 fetches Act 4 and prefetches Act 5 in the background.
await test('loading a save in Act 4 fetches Act 4 and prefetches Act 5 in the background', async () => {
  const ok = await storytext.ensureStoryForStep('M19');
  assert.equal(ok, true);
  assert.equal(storytext.storyDataReady(4), true);
  assert.ok(storytext.scene('M19.1'), 'Act 4 scene M19.1 is available immediately');

  // Wait briefly for the non-blocking background prefetch of Act 5 to settle.
  await new Promise((r) => setTimeout(r, 30));
  assert.equal(storytext.storyDataReady(5), true, 'Act 5 prefetched in background');
  assert.equal(storytext.storyDataReady(6), false, 'Act 6 not fetched when loading Act 4');
  assert.ok(fetchLog.some((f) => f.rel === 'audio/voicelines/lines/story-act-4.json'), 'Act 4 voice shard fetched');
  assert.ok(fetchLog.some((f) => f.rel === 'audio/voicelines/lines/story-act-5.json'), 'Act 5 voice shard prefetched');
});

// 4. All 53 ellipsis-aliased voice entries resolve identically to the monolithic manifest without withEllipsisAliases at runtime.
await test('all 53 leading-ellipsis aliases resolve identically from pre-baked voice shards', async () => {
  const raw = JSON.parse(fs.readFileSync(path.join(GAME_DIR, 'audio', 'voicelines', 'lines', 'manifest.json'), 'utf8'));
  const expectedAliases = [];
  for (const k of Object.keys(raw)) {
    const i = k.indexOf('|');
    if (i < 0 || !/^…\s*/.test(k.slice(i + 1))) continue;
    const alias = k.slice(0, i + 1) + k.slice(i + 1).replace(/^…\s*/, '');
    if (!(alias in raw)) expectedAliases.push([alias, raw[k]]);
  }
  assert.equal(expectedAliases.length, 53, `expected 53 ellipsis aliases, found ${expectedAliases.length}`);

  const shardsIdx = JSON.parse(fs.readFileSync(path.join(GAME_DIR, 'audio', 'voicelines', 'lines', 'shards.json'), 'utf8'));
  const testBank = voicebank.openBank('lines');
  for (const shard of shardsIdx.shards) await testBank.loadShard(shard);

  for (const [alias, expected] of expectedAliases) {
    const i = alias.indexOf('|');
    const sp = alias.slice(0, i);
    const txt = alias.slice(i + 1);
    const actual = testBank.entries[alias];
    assert.ok(actual, `pre-baked alias missing in shard entries: ${alias}`);
    assert.equal(actual.src, expected.src, `src mismatch for ${alias}`);
    assert.equal(actual.dur, expected.dur, `dur mismatch for ${alias}`);
    const looked = testBank.lookup(sp, txt);
    assert.ok(looked && looked.src.endsWith('/' + expected.src), `lookup resolves for ${alias}`);
  }
});

// 5. Benchmark: Act 1 sharded parse time vs monolithic parse + withEllipsisAliases + Object.assign.
await test('Act 1 sharded parse time beats monolithic parse + alias scan by >75%', () => {
  const monoScriptRaw = fs.readFileSync(path.join(GAME_DIR, 'storydata', 'script.json'), 'utf8');
  const monoLinesRaw = fs.readFileSync(path.join(GAME_DIR, 'audio', 'voicelines', 'lines', 'manifest.json'), 'utf8');
  const shardRaws = [
    fs.readFileSync(path.join(GAME_DIR, 'storydata', 'index.json'), 'utf8'),
    fs.readFileSync(path.join(GAME_DIR, 'storydata', 'act-1.json'), 'utf8'),
    fs.readFileSync(path.join(GAME_DIR, 'audio', 'voicelines', 'lines', 'bubbles.json'), 'utf8'),
    fs.readFileSync(path.join(GAME_DIR, 'audio', 'voicelines', 'lines', 'story-act-1.json'), 'utf8'),
  ];
  const median = (arr) => [...arr].sort((a, b) => a - b)[Math.floor(arr.length / 2)];
  const monoTimes = [];
  const shardTimes = [];
  for (let i = 0; i < 5; i++) {
    const t0 = performance.now();
    JSON.parse(monoScriptRaw);
    const m = JSON.parse(monoLinesRaw);
    Object.assign({}, voicebank.withEllipsisAliases(m));
    monoTimes.push(performance.now() - t0);

    const t1 = performance.now();
    for (const r of shardRaws) JSON.parse(r);
    shardTimes.push(performance.now() - t1);
  }
  const monoMed = median(monoTimes);
  const shardMed = median(shardTimes);
  const speedup = 1 - shardMed / monoMed;
  console.log(`benchmark (5-run median): monolithic ${monoMed.toFixed(2)} ms vs Act 1 shards ${shardMed.toFixed(2)} ms (${(speedup * 100).toFixed(1)}% faster)`);
  assert.ok(speedup > 0.75, `expected >75% parse time reduction, got ${(speedup * 100).toFixed(1)}%`);
});

console.log(fails ? `sharded_story_voice_test: ${fails} of ${n} failed` : `sharded_story_voice_test: ${n}/${n} ok`);
process.exit(fails ? 1 : 0);
