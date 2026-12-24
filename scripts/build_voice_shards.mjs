#!/usr/bin/env node
// Partitions game/audio/voicelines/lines/manifest.json into minified category shards with
// leading-ellipsis aliases pre-baked at build time, eliminating the runtime key scan and
// monolithic download on startup.
//   node scripts/build_voice_shards.mjs          writes shards under game/audio/voicelines/lines/
//   node scripts/build_voice_shards.mjs --check  fails when any committed shard is stale
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { withEllipsisAliases } from '../game/js/voicebank.js';
import { collect } from './voicelines_collect.mjs';

const REPO = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const LINES_DIR = path.join(REPO, 'game', 'audio', 'voicelines', 'lines');
const LINES_MANIFEST = path.join(LINES_DIR, 'manifest.json');
const SCRIPT_FILE = path.join(REPO, 'game', 'storydata', 'script.json');

// Add an entry and its leading-ellipsis alias (if applicable and not already present in the full manifest).
function addWithAlias(target, key, val, fullManifest) {
  target[key] = val;
  const i = key.indexOf('|');
  if (i >= 0 && /^…\s*/.test(key.slice(i + 1))) {
    const alias = key.slice(0, i + 1) + key.slice(i + 1).replace(/^…\s*/, '');
    if (!(alias in fullManifest) && !(alias in target)) target[alias] = val;
  }
}

export function buildVoiceShards() {
  const rawManifest = JSON.parse(fs.readFileSync(LINES_MANIFEST, 'utf8'));
  const fullWithAliases = withEllipsisAliases({ ...rawManifest });
  const script = JSON.parse(fs.readFileSync(SCRIPT_FILE, 'utf8'));

  // 1. Identify story lines per act (keys in lines manifest referenced by script.json scenes).
  const storyActs = new Map();
  const allStoryKeys = new Set();
  for (const sc of script.scenes) {
    for (const l of sc.lines) {
      if (l.rec !== 'lines') continue;
      const k = (l.voice || l.speaker) + '|' + l.text;
      // Resolve exact key or ellipsis-aliased source key in rawManifest
      const srcKey = k in rawManifest ? k : Object.keys(rawManifest).find((rk) => {
        const i = rk.indexOf('|');
        return i >= 0 && rk.slice(0, i + 1) + rk.slice(i + 1).replace(/^…\s*/, '') === k;
      });
      if (!srcKey) continue;
      allStoryKeys.add(srcKey);
      if (!storyActs.has(sc.act)) storyActs.set(sc.act, new Set());
      storyActs.get(sc.act).add(srcKey);
    }
  }

  // 2. Identify collected fallback and activity keys from voicelines_collect.mjs.
  const storyFallbackKeys = new Set();
  const activityKeys = new Set();
  for (const e of collect()) {
    if (e.manifest !== 'lines' && e.fallback !== 'lines') continue;
    for (const sp of e.speakers) {
      const k = sp + '|' + e.text;
      if (!(k in rawManifest)) continue;
      if (e.fallback === 'lines') storyFallbackKeys.add(k);
      else activityKeys.add(k);
    }
  }

  // 3. Partition into category shards with pre-baked ellipsis aliases.
  const shards = {
    'bubbles.json': {},
  };
  const actNums = [...storyActs.keys()].sort((a, b) => a - b);
  for (const act of actNums) shards[`story-act-${act}.json`] = {};
  shards['story-fallback.json'] = {};
  shards['activities.json'] = {};
  shards['career-barks.json'] = {};

  const assigned = new Set();

  // Bubbles (~m| and ~f|)
  for (const [k, v] of Object.entries(rawManifest)) {
    if (k.startsWith('~m|') || k.startsWith('~f|')) {
      addWithAlias(shards['bubbles.json'], k, v, rawManifest);
      assigned.add(k);
    }
  }

  // Per-act story shards (a key shared by two acts is placed in each act that uses it so each act is self-contained)
  for (const act of actNums) {
    const bucket = shards[`story-act-${act}.json`];
    for (const k of storyActs.get(act)) {
      if (assigned.has(k)) continue;
      addWithAlias(bucket, k, rawManifest[k], rawManifest);
    }
  }
  for (const k of allStoryKeys) assigned.add(k);

  // Story fallback (missionstory / intromontage / rondvaart / sms fallbacks into lines)
  for (const k of storyFallbackKeys) {
    if (assigned.has(k)) continue;
    addWithAlias(shards['story-fallback.json'], k, rawManifest[k], rawManifest);
    assigned.add(k);
  }

  // Collected activities (radio proat, rondvaart sidejob, ommeland, postgame, voetbal commentary, Beppe, HUD cards, phone calls)
  for (const k of activityKeys) {
    if (assigned.has(k)) continue;
    addWithAlias(shards['activities.json'], k, rawManifest[k], rawManifest);
    assigned.add(k);
  }

  // Remaining entries (career barks and any uncollected lines)
  for (const [k, v] of Object.entries(rawManifest)) {
    if (assigned.has(k)) continue;
    addWithAlias(shards['career-barks.json'], k, v, rawManifest);
    assigned.add(k);
  }

  // Verify completeness: union of all shard keys must match fullWithAliases exactly.
  const unionKeys = new Set();
  for (const obj of Object.values(shards)) for (const k of Object.keys(obj)) unionKeys.add(k);
  for (const k of Object.keys(fullWithAliases)) {
    if (!unionKeys.has(k)) throw new Error(`missing key in voice shards: ${k}`);
  }

  const index = {
    version: 1,
    shards: Object.keys(shards),
    counts: Object.fromEntries(Object.entries(shards).map(([name, obj]) => [name, Object.keys(obj).length])),
    totalRaw: Object.keys(rawManifest).length,
    totalWithAliases: Object.keys(fullWithAliases).length,
  };

  return { index, shards };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const { index, shards } = buildVoiceShards();
  const outputs = [
    [path.join(LINES_DIR, 'shards.json'), JSON.stringify(index)],
    ...Object.entries(shards).map(([name, obj]) => [path.join(LINES_DIR, name), JSON.stringify(obj)]),
  ];
  const normalize = (t) => t.replace(/\r\n/g, '\n');
  if (process.argv.includes('--check')) {
    for (const [file, content] of outputs) {
      if (!fs.existsSync(file) || normalize(fs.readFileSync(file, 'utf8')) !== content) {
        console.log(`${path.relative(REPO, file)} is stale: run node scripts/build_voice_shards.mjs`);
        process.exit(1);
      }
    }
    console.log(`voice shards ok: ${index.shards.length} shards (${index.totalRaw} raw, ${index.totalWithAliases} with pre-baked ellipsis aliases)`);
  } else {
    for (const [file, content] of outputs) fs.writeFileSync(file, content);
    console.log(`wrote ${index.shards.length} voice shards (${index.totalRaw} raw, ${index.totalWithAliases} with pre-baked ellipsis aliases):`);
    for (const name of index.shards) {
      const kb = (Buffer.byteLength(JSON.stringify(shards[name])) / 1024).toFixed(1);
      console.log(`  ${name.padEnd(22)} ${String(index.counts[name]).padStart(5)} keys  ${kb.padStart(6)} KiB`);
    }
  }
}
