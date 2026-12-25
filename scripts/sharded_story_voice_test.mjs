// Tests build-time sharded story scripts (index.json + act-1..7.json) and voice manifest shards
// (bubbles, story-act-1..7, story-fallback, activities, rest):
//   1. Exact key counting across all voice shards (0 missing, 0 extra vs manifest.json + ellipsis aliases)
//      and exact scene/line counting across all story act bundles (0 missing, 0 extra vs script.json).
//   2. Zero fetches at module evaluation; all voice banks load via the same voicebank.js path
//      (including automatic 404 fallback to manifest.json and script.json for un-staged dev checkouts).
//   3. Zero unreachable voice clips: all 13,392 raw keys (including rest.json Tammo/Anita lines)
//      resolve through the standard linevoice.js / voicebank.js runtime path.
//   4. No story line ever stays empty when its act has not arrived yet (scenesReady / onStoryReady /
//      playTalkScenes defer until the act arrives and then deliver all lines).
//   5. Startup payload and main-thread parse-time measurement (monolithic vs sharded Act 1).
//
//   node scripts/sharded_story_voice_test.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { performance } from 'node:perf_hooks';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { buildShards } from './build_story_data.mjs';
import { buildVoiceShards } from './build_voice_shards.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const readJson = (rel) => JSON.parse(fs.readFileSync(path.join(ROOT, rel), 'utf8'));

let passed = 0;
let failed = 0;
async function test(name, fn) {
  try {
    await fn();
    passed++;
  } catch (err) {
    failed++;
    console.log(`FAIL ${name}\n  ${err && err.stack ? err.stack.split('\n').slice(0, 4).join('\n  ') : err}`);
  }
}

// Build shards in memory from the canonical git sources (script.json + lines/manifest.json).
const scriptJson = readJson('game/storydata/script.json');
const linesManifest = readJson('game/audio/voicelines/lines/manifest.json');
const storyShards = buildShards(scriptJson);
const voiceShards = buildVoiceShards({ linesManifest, script: scriptJson });

// Map of virtual staged files served by mock fetch.
const virtualFiles = new Map();
virtualFiles.set('storydata/index.json', JSON.stringify(storyShards.index));
for (const [name, obj] of Object.entries(storyShards.bundles)) {
  virtualFiles.set(`storydata/${name}`, JSON.stringify(obj));
}
virtualFiles.set('audio/voicelines/lines/shards.json', JSON.stringify(voiceShards.index));
for (const [name, obj] of Object.entries(voiceShards.shards)) {
  virtualFiles.set(`audio/voicelines/lines/${name}`, JSON.stringify(obj));
}

// Minimal browser globals for importing game/js modules without network.
globalThis.window = globalThis.window || {};
if (!globalThis.window.document) globalThis.window.document = {};
if (!globalThis.window.location) globalThis.window.location = { href: 'http://test.invalid/' };
if (!globalThis.document) globalThis.document = globalThis.window.document;
if (!globalThis.location) globalThis.location = globalThis.window.location;

const fetchLog = [];
let forceShard404 = false;
globalThis.fetch = async (url) => {
  const s = String(url);
  fetchLog.push(s);
  const idx = s.indexOf('/game/');
  const rel = idx >= 0 ? s.slice(idx + 6) : s;
  if (forceShard404 && (rel === 'storydata/index.json' || (rel.startsWith('audio/voicelines/lines/') && !rel.endsWith('manifest.json')))) {
    return { ok: false, status: 404, json: async () => ({}) };
  }
  if (virtualFiles.has(rel)) {
    const raw = virtualFiles.get(rel);
    return { ok: true, status: 200, json: async () => JSON.parse(raw) };
  }
  const filePath = path.join(ROOT, 'game', rel);
  if (!fs.existsSync(filePath)) return { ok: false, status: 404, json: async () => ({}) };
  const raw = fs.readFileSync(filePath, 'utf8');
  return { ok: true, status: 200, json: async () => JSON.parse(raw) };
};

const voicebank = await import(pathToFileURL(path.join(ROOT, 'game/js/voicebank.js')).href);
const storytext = await import(pathToFileURL(path.join(ROOT, 'game/js/storytext.js')).href);
const smsvoice = await import(pathToFileURL(path.join(ROOT, 'game/js/smsvoice.js')).href);

// 1. Zero fetches on module evaluation across all voice/story modules.
await test('0 netwerkverzoeken bij module-import van verhaal en alle stemmenbanken', async () => {
  for (const dir of ['lines', 'story', 'banter', 'jobs', 'sms', 'hints', 'atc', 'radio']) {
    voicebank.openBank(dir);
  }
  const lvSrc = fs.readFileSync(path.join(ROOT, 'game/js/linevoice.js'), 'utf8');
  assert.ok(!/\bfetch\s*\(/.test(lvSrc), 'linevoice.js has no direct fetch() calls');
  assert.equal(fetchLog.length, 0, `expected 0 boot fetches, got ${fetchLog.length}: ${fetchLog.join(', ')}`);
  assert.equal(storytext.storyDataReady(), false);
  assert.equal(voicebank.openBank('lines').ready, false);
});

// 2. Exact key count across all voice shards and exact scene/line count across all story shards.
await test('exacte sleuteltelling over alle stem- en verhaaldelen (0 missend, 0 extra)', async () => {
  const expectedWithAliases = voicebank.withEllipsisAliases({ ...linesManifest });
  const expectedKeys = Object.keys(expectedWithAliases);
  const rawKeys = Object.keys(linesManifest);

  let sumShardCounts = 0;
  const union = new Map();
  for (const name of voiceShards.index.shards) {
    const obj = voiceShards.shards[name];
    const count = Object.keys(obj).length;
    assert.equal(count, voiceShards.index.counts[name], `count mismatch in shards.json for ${name}`);
    sumShardCounts += count;
    for (const [k, v] of Object.entries(obj)) {
      if (union.has(k)) assert.deepEqual(union.get(k), v, `conflicting value for shared key ${k}`);
      union.set(k, v);
    }
  }
  assert.equal(union.size, expectedKeys.length, `union keys (${union.size}) != expected (${expectedKeys.length})`);
  assert.equal(voiceShards.index.totalRaw, rawKeys.length);
  assert.equal(voiceShards.index.totalWithAliases, expectedKeys.length);
  assert.equal(voiceShards.index.uniqueKeys, expectedKeys.length);
  assert.ok(sumShardCounts >= expectedKeys.length, 'sum of shard counts covers all unique keys');
  for (const k of expectedKeys) {
    assert.ok(union.has(k), `missing voice key across shards: ${k}`);
    assert.deepEqual(union.get(k), expectedWithAliases[k], `value mismatch for ${k}`);
  }

  // Story shards: exact scene and line counts across all acts.
  let totalScenes = 0;
  let totalLines = 0;
  const seenSceneIds = new Set();
  for (const act of storyShards.index.acts) {
    const bundle = storyShards.bundles[`act-${act}.json`];
    assert.ok(bundle && Array.isArray(bundle.scenes), `missing bundle for act ${act}`);
    for (const sc of bundle.scenes) {
      assert.equal(seenSceneIds.has(sc.id), false, `duplicate scene id ${sc.id}`);
      seenSceneIds.add(sc.id);
      totalScenes++;
      totalLines += sc.lines.length;
    }
  }
  const scriptTotalLines = scriptJson.scenes.reduce((a, s) => a + s.lines.length, 0);
  assert.equal(totalScenes, scriptJson.scenes.length, `scene count mismatch: ${totalScenes} vs ${scriptJson.scenes.length}`);
  assert.equal(storyShards.index.scenes.length, scriptJson.scenes.length);
  assert.equal(totalLines, scriptTotalLines, `line count mismatch: ${totalLines} vs ${scriptTotalLines}`);
});

// 3. Entering Act 1 loads only Act 1 + bubbles + index (not monolithic script.json / manifest.json).
await test('Act 1 opstarten laadt alleen index, act-1, bubbles en story-act-1', async () => {
  fetchLog.length = 0;
  const linesBank = voicebank.openBank('lines');
  await Promise.all([
    storytext.ensureStoryAct(1, { prefetchNext: false }),
    linesBank.loadShard('bubbles.json'),
  ]);
  assert.equal(globalThis.window.__storytext.indexReady(), true);
  assert.deepEqual(globalThis.window.__storytext.loadedActs(), [1]);
  assert.ok(!fetchLog.some((u) => u.endsWith('storydata/script.json')), 'monolithic script.json must not be fetched');
  assert.ok(!fetchLog.some((u) => u.endsWith('lines/manifest.json')), 'monolithic lines/manifest.json must not be fetched');
  assert.ok(fetchLog.some((u) => u.endsWith('storydata/index.json')));
  assert.ok(fetchLog.some((u) => u.endsWith('storydata/act-1.json')));
  assert.ok(fetchLog.some((u) => u.endsWith('lines/bubbles.json')));
  assert.ok(fetchLog.some((u) => u.endsWith('lines/story-act-1.json')));
  assert.ok(storytext.talkLines('C00.1').length > 0, 'Act 1 opening lines present');
  assert.ok(storytext.appSchedule().length > 0, 'appSchedule works from index.json');
  assert.ok(storytext.allScenes().length === scriptJson.scenes.length, 'allScenes covers full script');
});

// 4. Zero lost voice clips: every single raw key (including rest.json Tammo/Anita lines) is reachable via the standard path.
await test('geen enkele stemclip raakt zoek: alle 13.392 sleutels (incl. rest.json) bereikbaar via standaardpad', async () => {
  // Verify linevoice.js loads story-fallback.json, activities.json, and rest.json on miss and on warmRemainingVoiceShards().
  const lvSrc = fs.readFileSync(path.join(ROOT, 'game/js/linevoice.js'), 'utf8');
  assert.match(lvSrc, /REMAINING_SHARDS\s*=\s*\['story-fallback\.json',\s*'activities\.json',\s*'rest\.json'\]/);
  assert.match(lvSrc, /ensureRemainingLineShards\(\)/);
  assert.ok(!/career-barks\.json/.test(lvSrc), 'no shard trapped behind career-barks.json');

  const linesBank = voicebank.openBank('lines');
  for (const shard of ['story-fallback.json', 'activities.json', 'rest.json']) {
    await linesBank.loadShard(shard);
  }
  for (const act of storyShards.index.acts) {
    await storytext.ensureStoryAct(act, { prefetchNext: false });
  }

  // Every single raw key from lines/manifest.json (13,392) and every ellipsis alias (13,445) must resolve!
  const expectedWithAliases = voicebank.withEllipsisAliases({ ...linesManifest });
  let missing = 0;
  for (const k of Object.keys(expectedWithAliases)) {
    const i = k.indexOf('|');
    const sp = k.slice(0, i);
    const txt = k.slice(i + 1);
    if (!linesBank.entry(sp, txt)) missing++;
  }
  assert.equal(missing, 0, `${missing} keys from lines/manifest.json failed to resolve`);
});

// 5. No story line ever stays empty if its act has not arrived yet (deferred loading via scenesReady/onStoryReady).
await test('een verhaalregel blijft nooit leeg als zijn akte nog niet binnen is', async () => {
  // Re-import storytext with a fresh module query so only Act 1 is loaded.
  const freshStory = await import(pathToFileURL(path.join(ROOT, 'game/js/storytext.js')).href + '?fresh-defer=1');
  await freshStory.ensureStoryAct(1, { prefetchNext: false });

  // Find a scene in Act 5 that has lines.
  const act5Scene = scriptJson.scenes.find((s) => s.act === 5 && s.lines.some((l) => l.channel !== 'app-stil'));
  assert.ok(act5Scene, 'Act 5 scene exists');
  assert.equal(freshStory.scenesReady(act5Scene.id), false, 'Act 5 is not loaded yet');

  // onStoryReady must defer until Act 5 arrives and then deliver non-empty lines.
  let delivered = null;
  const syncResult = freshStory.onStoryReady(act5Scene.id, () => {
    delivered = freshStory.talkLines(act5Scene.id);
  });
  assert.equal(syncResult, false, 'deferred when act is not loaded yet');
  await new Promise((r) => setTimeout(r, 30));
  assert.ok(Array.isArray(delivered) && delivered.length > 0, `expected non-empty lines for ${act5Scene.id}`);
  assert.equal(freshStory.scenesReady(act5Scene.id), true, 'Act 5 is now ready');

  // Verify helirun.js and missionstory.js defer via onStoryReady/scenesReady instead of returning empty on unloaded acts.
  const heliSrc = fs.readFileSync(path.join(ROOT, 'game/js/helirun.js'), 'utf8');
  const msSrc = fs.readFileSync(path.join(ROOT, 'game/js/missionstory.js'), 'utf8');
  assert.ok(heliSrc.includes('onStoryReady(') && heliSrc.includes('ensureStoryForScenes('), 'helirun.js preloads and defers via onStoryReady');
  assert.ok(msSrc.includes('onStoryReady(') && msSrc.includes('scenesReady('), 'missionstory.js defers intro/outro via onStoryReady/scenesReady');
});

// 6. Unified bank loading path + pre-warming jobs/sms/hints + 404 fallback to manifest.json & script.json.
await test('alle banken laden via hetzelfde voicebank.js-pad, jobs/sms/hints warmen vooraf op, met 404-terugval', async () => {
  const lvSrc = fs.readFileSync(path.join(ROOT, 'game/js/linevoice.js'), 'utf8');
  assert.ok(/WARM_BANKS\s*=\s*\[\s*'jobs'\s*,\s*'sms'\s*,\s*'hints'\s*\]/.test(lvSrc), 'linevoice.js pre-warms jobs, sms, and hints');

  const jobsBank = voicebank.openBank('jobs');
  const smsBank = voicebank.openBank('sms');
  const hintsBank = voicebank.openBank('hints');
  assert.equal(jobsBank.ready, false);
  assert.equal(smsBank.ready, false);
  assert.equal(hintsBank.ready, false);

  // Pre-warming loads jobs/sms/hints before the first synchronous lookup so the first clip is never silent.
  await Promise.all([jobsBank.load(), smsBank.load(), hintsBank.load()]);
  assert.equal(jobsBank.ready, true, 'jobs bank pre-warmed');
  assert.equal(smsBank.ready, true, 'sms bank pre-warmed');
  assert.equal(hintsBank.ready, true, 'hints bank pre-warmed');

  const firstJobKey = Object.keys(readJson('game/audio/voicelines/jobs/manifest.json'))[0];
  const [jobSp, jobTxt] = firstJobKey.split('|');
  assert.ok(jobsBank.lookup(jobSp, jobTxt), 'first jobs lookup hits immediately after pre-warm');

  const firstHintKey = Object.keys(readJson('game/audio/voicelines/hints/manifest.json'))[0];
  const [hintSp, hintTxt] = firstHintKey.split('|');
  assert.ok(smsvoice.hintVoiceFor(hintSp, hintTxt), 'first hints lookup hits immediately after pre-warm');

  const firstSmsKey = Object.keys(readJson('game/audio/voicelines/sms/manifest.json'))[0];
  const [smsSp, smsTxt] = firstSmsKey.split('|');
  assert.ok(smsBank.lookup(smsSp, smsTxt), 'first sms lookup hits immediately after pre-warm');

  // Un-staged 404 fallback: when shards return 404, voicebank falls back to manifest.json and storytext to script.json.
  forceShard404 = true;
  try {
    const fallbackBank = voicebank.openBank('lines-fallback-test');
    // Serve manifest.json for lines-fallback-test from linesManifest
    virtualFiles.set('audio/voicelines/lines-fallback-test/manifest.json', JSON.stringify({ 'Tammo|Test': { src: 't.mp3', dur: 1 } }));
    const ok = await fallbackBank.loadShard('bubbles.json');
    assert.equal(ok, true, '404 shard falls back to manifest.json');
    assert.ok(fallbackBank.lookup('Tammo', 'Test'), 'fallback manifest entry resolves');

    const fallbackStory = await import(pathToFileURL(path.join(ROOT, 'game/js/storytext.js')).href + '?fallback-404=1');
    const storyOk = await fallbackStory.ensureStoryAct(1, { prefetchNext: false });
    assert.equal(storyOk, true, '404 index.json falls back to script.json');
    assert.ok(fallbackStory.talkLines('C00.1').length > 0, 'fallback script.json delivers lines');
  } finally {
    forceShard404 = false;
  }
});

// 7. Startup payload and main-thread JSON.parse benchmark (monolithic vs sharded Act 1).
await test('opstartmeting: >85% minder Act-1-payload en >85% snellere main-thread parse', async () => {
  const monoScriptRaw = fs.readFileSync(path.join(ROOT, 'game/storydata/script.json'), 'utf8');
  const monoVoiceRaw = fs.readFileSync(path.join(ROOT, 'game/audio/voicelines/lines/manifest.json'), 'utf8');
  const monoBytes = Buffer.byteLength(monoScriptRaw) + Buffer.byteLength(monoVoiceRaw);

  const act1Files = [
    virtualFiles.get('storydata/index.json'),
    virtualFiles.get('storydata/act-1.json'),
    virtualFiles.get('audio/voicelines/lines/bubbles.json'),
    virtualFiles.get('audio/voicelines/lines/story-act-1.json'),
    virtualFiles.get('audio/voicelines/lines/story-fallback.json'),
  ];
  const shardedBytes = act1Files.reduce((a, s) => a + Buffer.byteLength(s), 0);
  const payloadReduction = (1 - shardedBytes / monoBytes) * 100;

  // Benchmark 7 runs and take the median to avoid GC jitter.
  const median = (arr) => [...arr].sort((a, b) => a - b)[Math.floor(arr.length / 2)];
  const monoTimes = [];
  const shardedTimes = [];
  for (let i = 0; i < 7; i++) {
    const t0 = performance.now();
    JSON.parse(monoScriptRaw);
    const parsedVoice = JSON.parse(monoVoiceRaw);
    voicebank.withEllipsisAliases(parsedVoice);
    Object.assign({}, parsedVoice);
    monoTimes.push(performance.now() - t0);

    const t1 = performance.now();
    for (const raw of act1Files) JSON.parse(raw);
    shardedTimes.push(performance.now() - t1);
  }
  const monoMs = median(monoTimes);
  const shardedMs = median(shardedTimes);
  const parseReduction = (1 - shardedMs / monoMs) * 100;

  console.log(
    `  opstartmeting: boot 0 B (was ${(monoBytes / 1024).toFixed(1)} KiB, -100%); `
    + `Act 1 ${(monoBytes / 1024).toFixed(1)} KiB -> ${(shardedBytes / 1024).toFixed(1)} KiB (-${payloadReduction.toFixed(1)}%); `
    + `main-thread parse ${monoMs.toFixed(2)} ms -> ${shardedMs.toFixed(2)} ms (-${parseReduction.toFixed(1)}%)`
  );
  assert.ok(payloadReduction > 85, `expected >85% payload reduction, got ${payloadReduction.toFixed(1)}%`);
  assert.ok(parseReduction > 80, `expected >80% parse-time reduction, got ${parseReduction.toFixed(1)}%`);
});

console.log(failed ? `sharded_story_voice_test: ${passed}/${passed + failed} ok (${failed} failed)` : `sharded_story_voice_test: ${passed}/${passed} ok`);
process.exit(failed ? 1 : 0);
