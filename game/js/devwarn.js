// Dev-only diagnostic warnings for recovered errors (coding-standards.md).
// Silent in production, story tests and autoplay so player error logs and
// automated test runs stay clean; deduplicated per scope and message.
import { DEV, STORY_TEST, AUTOPLAY } from './devflags.js';

const MAX_SEEN = 200;
const seen = new Set();

// #1653: een opgevangen fout laat altijd een spoor: de teller per scope loopt ook in productie en tijdens tests (zonder tekst,
// dus zonder gegevens van de speler). Het foutrapport (errorlog.js) toont de telling, zodat een rapport weer iets zegt.
const MAX_SCOPES = 120;
const counts = new Map();
export const recoveredCounts = () => [...counts.entries()].sort((a, b) => b[1] - a[1]);
export const resetRecoveredCounts = () => counts.clear();

export function devWarn(scope, err, active = DEV && !STORY_TEST && !AUTOPLAY) {
  const sc = String(scope);
  if (counts.has(sc) || counts.size < MAX_SCOPES) counts.set(sc, (counts.get(sc) || 0) + 1);
  if (!active) return false;
  const detail = err && typeof err === 'object' && 'message' in err ? String(err.message) : String(err ?? '');
  const key = `${scope}:${detail}`;
  if (seen.has(key)) return false;
  if (seen.size >= MAX_SEEN) seen.delete(seen.values().next().value);
  seen.add(key);
  if (typeof console !== 'undefined' && typeof console.warn === 'function') {
    console.warn(`[dev:${scope}]`, err);
  }
  return true;
}
