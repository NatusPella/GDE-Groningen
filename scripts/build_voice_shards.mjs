#!/usr/bin/env node
// Partitions game/audio/voicelines/lines/manifest.json into minified category shards with
// leading-ellipsis aliases pre-baked at build time, eliminating the runtime key scan and
// monolithic download on startup. Shards are generated at build time (desktop/build.mjs),
// never committed to git.
//   node scripts/build_voice_shards.mjs --out=<dir>  writes shards into <dir>
//   node scripts/build_voice_shards.mjs --check      verifies 100% key parity in memory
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

export function buildVoiceShards({ linesManifest = null, script = null } = {}) {
  const rawManifest = linesManifest || JSON.parse(fs.readFileSync(LINES_MANIFEST, 'utf8'));
  const fullWithAliases = withEllipsisAliases({ ...rawManifest });
  const storyScript = script || JSON.parse(fs.readFileSync(SCRIPT_FILE, 'utf8'));

  // 1. Identify story lines per act (keys in lines manifest referenced by script.json scenes).
  const storyActs = new Map();
  const allStoryKeys = new Set();
  for (const sc of storyScript.scenes) {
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
  shards['rest.json'] = {};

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

  // Remaining entries (career beats, extra Tammo/Tessa/NPC lines, nav, DJs — loaded via linevoice.js standard path)
  for (const [k, v] of Object.entries(rawManifest)) {
    if (assigned.has(k)) continue;
    addWithAlias(shards['rest.json'], k, v, rawManifest);
    assigned.add(k);
  }

  // Verify completeness: union of all shard keys must match fullWithAliases exactly (no missing, no extra).
  const unionKeys = new Set();
  for (const obj of Object.values(shards)) for (const k of Object.keys(obj)) unionKeys.add(k);
  for (const k of Object.keys(fullWithAliases)) {
    if (!unionKeys.has(k)) throw new Error(`missing key in voice shards: ${k}`);
  }
  if (unionKeys.size !== Object.keys(fullWithAliases).length) {
    throw new Error(`voice shard key count mismatch: union=${unionKeys.size}, expected=${Object.keys(fullWithAliases).length}`);
  }

  const index = {
    version: 1,
    shards: Object.keys(shards),
    counts: Object.fromEntries(Object.entries(shards).map(([name, obj]) => [name, Object.keys(obj).length])),
    totalRaw: Object.keys(rawManifest).length,
    totalWithAliases: Object.keys(fullWithAliases).length,
    uniqueKeys: unionKeys.size,
  };

  return { index, shards };
}

// Write shards.json and all shard files into a build output directory (generated at build time, never committed to git).
export function writeVoiceShards(outDir, opts = {}) {
  const { index, shards } = buildVoiceShards(opts);
  fs.mkdirSync(outDir, { recursive: true });
  fs.writeFileSync(path.join(outDir, 'shards.json'), JSON.stringify(index));
  for (const [name, obj] of Object.entries(shards)) {
    fs.writeFileSync(path.join(outDir, name), JSON.stringify(obj));
  }
  return { index, shards };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const outArg = process.argv.find((a) => a.startsWith('--out='));
  if (process.argv.includes('--check')) {
    const { index } = buildVoiceShards();
    console.log(`voice shards ok: ${index.shards.length} shards (${index.totalRaw} raw, ${index.totalWithAliases} with pre-baked ellipsis aliases)`);
  } else {
    const outDir = outArg ? path.resolve(outArg.slice(6)) : LINES_DIR;
    const { index, shards } = writeVoiceShards(outDir);
    console.log(`wrote ${index.shards.length} voice shards to ${path.relative(REPO, outDir)} (${index.totalRaw} raw, ${index.totalWithAliases} with pre-baked ellipsis aliases):`);
    for (const name of index.shards) {
      const kb = (Buffer.byteLength(JSON.stringify(shards[name])) / 1024).toFixed(1);
      console.log(`  ${name.padEnd(22)} ${String(index.counts[name]).padStart(5)} keys  ${kb.padStart(6)} KiB`);
    }
  }
}
