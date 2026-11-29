// Chunk cache for the AI diff review (ADR 0054). A second run only reviews chunks whose diff text,
// models or instructions changed; everything else comes from disk. Entries hold the full answers of
// both passes plus the final findings of the chunk. They never hold the API key: put() refuses text
// that looks like one. The default folder is git-ignored.
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

export const CACHE_VERSION = 1;
const KEY_PATTERN = /sk-ant-[A-Za-z0-9_-]{8,}/;

// Key of one chunk: its diff text, the models, both role prompts and the shared project rules.
// Change one of those and the chunk is reviewed again.
export function chunkCacheKey(chunk, { model, verifyModel, verify, reviewRole, verifyRole, rules }) {
  const h = crypto.createHash('sha256');
  h.update(JSON.stringify([CACHE_VERSION, chunk.text, model, verify ? verifyModel : null, reviewRole, verify ? verifyRole : null, rules]));
  return h.digest('hex');
}

export function createCache({ dir = null } = {}) {
  const mem = new Map();
  const file = (key) => path.join(dir, `${key}.json`);
  return {
    dir,
    get(key) {
      if (mem.has(key)) return mem.get(key);
      if (!dir) return null;
      try {
        const e = JSON.parse(fs.readFileSync(file(key), 'utf8'));
        if (e && e.v === CACHE_VERSION && Array.isArray(e.findings)) { mem.set(key, e); return e; }
      } catch { /* miss */ }
      return null;
    },
    put(key, entry) {
      const e = { v: CACHE_VERSION, ts: new Date().toISOString(), ...entry };
      const text = JSON.stringify(e);
      if (KEY_PATTERN.test(text)) throw new Error('cache weigert een antwoord dat op een API-sleutel lijkt');
      mem.set(key, e);
      if (dir) {
        fs.mkdirSync(dir, { recursive: true });
        fs.writeFileSync(file(key), `${text}\n`);
      }
    },
    size: () => mem.size,
  };
}

// A cached finding without the per-run fields (id, chunk), ready to be numbered again.
export const stripRunFields = ({ id, chunk, ...rest }) => rest;
