// Strict validation for incoming gde:// deep-link URIs in the Electron main process.
// Pure CommonJS module so unit tests can verify URI parsing without launching Electron.
//
// Only accepts: gde://join?kamer=XXXXX-XXXXX (or 10 chars without dash)
// Rejects unknown schemes, hosts, paths, credentials, ports, and any character outside
// the sigcrypto.js room-code alphabet (ABCDEFGHJKLMNPQRSTUVWXYZ23456789).

const INVITE_SCHEME = 'gde';
const INVITE_HOST = 'join';
const ROOM_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const ROOM_LEN = 10;
const MAX_URI_LEN = 256;

// Strict room-code pattern: 10 characters from the sigcrypto.js alphabet, with an
// optional single hyphen between the two 5-character halves.
const STRICT_ROOM_RE = new RegExp(`^[${ROOM_ALPHABET}]{5}-?[${ROOM_ALPHABET}]{5}$`);

function parseInviteUri(raw) {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > MAX_URI_LEN) return null;
  let url;
  try {
    url = new URL(trimmed);
  } catch (e) {
    return null;
  }
  if (url.protocol !== `${INVITE_SCHEME}:`) return null;
  if (url.hostname.toLowerCase() !== INVITE_HOST) return null;
  if (url.pathname !== '' && url.pathname !== '/') return null;
  if (url.username || url.password || url.port) return null;
  const kamer = url.searchParams.get('kamer');
  if (typeof kamer !== 'string') return null;
  const upper = kamer.toUpperCase();
  if (!STRICT_ROOM_RE.test(upper)) return null;
  const clean = upper.replace(/-/g, '');
  if (clean.length !== ROOM_LEN) return null;
  return `${clean.slice(0, 5)}-${clean.slice(5)}`;
}

function extractInviteFromArgv(argv) {
  if (!Array.isArray(argv)) return null;
  for (const arg of argv) {
    if (typeof arg !== 'string' || !/^gde:/i.test(arg.trim())) continue;
    const code = parseInviteUri(arg);
    if (code) return code;
  }
  return null;
}

// Wie mag gde:// aan zich koppelen? Alleen een verpakte build zonder testharnas; op Windows alleen de met het installatieprogramma
// geïnstalleerde app (niet portable, zip, win-unpacked of een ontwikkelrun: die zouden de koppeling van de geïnstalleerde app kapen).
function mayRegisterProtocol({ packaged = false, devtools = false, platform = process.platform, distro = null } = {}) {
  if (!packaged || devtools) return false;
  return platform !== 'win32' || distro === 'setup';
}

module.exports = {
  INVITE_SCHEME,
  INVITE_HOST,
  ROOM_ALPHABET,
  parseInviteUri,
  extractInviteFromArgv,
  mayRegisterProtocol,
};
