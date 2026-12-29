// Version numbers and the release address for the release scripts, without the game (ADR 0112). The game keeps its own
// copy in game/js/updatecheck.js as long as it exists; scripts/releaseversion_test.mjs holds the two against each other.
export const RELEASE_PREFIX = 'https://github.com/NatusPella/GDE-Groningen/releases/';

// "0.69.0", "v0.69.0" or "0.69.0-beta": [0, 69, 0]; anything else null (also 'dev').
export function parseVersie(s) {
  const m = /^v?(\d{1,4})\.(\d{1,4})\.(\d{1,4})(?:[-+][0-9A-Za-z.-]*)?$/.exec(String(s == null ? '' : s).trim());
  return m ? [Number(m[1]), Number(m[2]), Number(m[3])] : null;
}

// true when a is newer than b; unreadable never counts as newer.
export function isNieuwer(a, b) {
  const x = parseVersie(a),
    y = parseVersie(b);
  if (!x || !y) return false;
  for (let i = 0; i < 3; i++) if (x[i] !== y[i]) return x[i] > y[i];
  return false;
}
