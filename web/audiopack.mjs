// Builds audio packs and audio/index.json for the web build (web/build.mjs).
// Groups the eager SFX clips from game/js/sfx/samples.js into one dedicated
// eager pack (audio/packs/eager-<hash>.pack) so cold web loads fetch them in a
// single HTTP request instead of 110 Range round-trips, while keeping all lazy
// clips in folder-based packs.
import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { eagerKeys } from '../game/js/sfx/samples.js';

const sha = (buf) => crypto.createHash('sha1').update(buf).digest('hex');

export function eagerAudioPaths(manifest, keys = eagerKeys()) {
  const out = new Set();
  const entries = (manifest && manifest.geluiden) || {};
  for (const k of keys) {
    const file = entries[k] && entries[k].bestand;
    if (file) out.add(`audio/sfx/${file}`);
  }
  return out;
}

export function buildAudioIndex({
  audioFiles,
  opusOf,
  outDir,
  eagerPaths = new Set(),
  opusOnly = false,
  packMax = 4e6,
  isMusic,
  rel,
}) {
  const index = { packs: [], files: {}, music: {} };
  if (opusOnly) index.opusOnly = true;

  const eagerFiles = [];
  const byDir = new Map();
  for (const f of audioFiles) {
    const o = opusOf.get(f);
    if (o.stereo) {
      const dst = f.replace(/\.[^.]+$/, '.webm');
      fs.copyFileSync(o.file, dst);
      index.music[rel(f)] = rel(dst);
      if (opusOnly) fs.rmSync(f);
    } else if (eagerPaths.has(rel(f))) {
      eagerFiles.push(f);
    } else {
      const d = path.dirname(f);
      if (!byDir.has(d)) byDir.set(d, []);
      byDir.get(d).push(f);
    }
  }

  fs.mkdirSync(path.join(outDir, 'audio', 'packs'), { recursive: true });
  const writePack = (parts, prefix = '') => {
    const buf = Buffer.concat(parts);
    const name = `audio/packs/${prefix}${sha(buf).slice(0, 12)}.pack`;
    const known = index.packs.indexOf(name); // Ogg-only packs are the same bytes for both variants
    if (known >= 0) return known;
    fs.writeFileSync(path.join(outDir, name), buf);
    index.packs.push(name);
    return index.packs.length - 1;
  };
  const pack = (files, read, prefix = '') => {
    const out = new Map();
    const packIds = [];
    let parts = [],
      members = [],
      size = 0;
    const flush = () => {
      if (!parts.length) return;
      const p = writePack(parts, prefix);
      packIds.push(p);
      for (const [f, off, len] of members) out.set(f, [p, off, len]);
      parts = [];
      members = [];
      size = 0;
    };
    for (const f of files) {
      const buf = read(f);
      if (size && size + buf.length > packMax) flush();
      members.push([f, size, buf.length]);
      parts.push(buf);
      size += buf.length;
    }
    flush();
    return { map: out, packIds };
  };

  if (eagerFiles.length) {
    eagerFiles.sort();
    const eagerOpus = pack(eagerFiles, (f) => fs.readFileSync(opusOf.get(f).file), 'eager-');
    if (eagerOpus.packIds.length !== 1) throw new Error(`eager Opus audio pack exceeded PACK_MAX (${packMax} bytes)`);
    const eagerOrig = opusOnly ? null : pack(eagerFiles, (f) => fs.readFileSync(f), 'eager-');
    if (eagerOrig && eagerOrig.packIds.length !== 1)
      throw new Error(`eager original audio pack exceeded PACK_MAX (${packMax} bytes)`);
    for (const f of eagerFiles) {
      index.files[rel(f)] = eagerOrig ? [...eagerOpus.map.get(f), ...eagerOrig.map.get(f)] : [...eagerOpus.map.get(f)];
      fs.rmSync(f);
    }
    index.eager = {
      opus: eagerOpus.packIds[0],
      ...(eagerOrig ? { orig: eagerOrig.packIds[0] } : {}),
      keys: eagerFiles.map(rel),
    };
  }

  for (const [, files] of [...byDir].sort((a, b) => a[0].localeCompare(b[0]))) {
    files.sort();
    const opus = pack(files, (f) => fs.readFileSync(opusOf.get(f).file));
    const orig = opusOnly ? null : pack(files, (f) => fs.readFileSync(f));
    for (const f of files) {
      index.files[rel(f)] = orig ? [...opus.map.get(f), ...orig.map.get(f)] : [...opus.map.get(f)];
      fs.rmSync(f);
    }
  }

  return index;
}
