// Anonieme telling van de app (ADR 0059): één pixelverzoek (GET) per start van de desktop-app, gedaan door het main-proces.
// Alleen vaste urls: pad "/desktop/windows", "/desktop/macos" of "/desktop/linux" (het kanaal volgt uit process.platform, niet uit
// gegevens van de speler) en de vaste titel; geen cookies, geen referrer, geen versie, instellingen, save of id.
// De renderer kan geen andere url meegeven. De urls staan ook in game/js/appcount.js (scripts/appcount_test.mjs controleert dat ze gelijk zijn).
const BASE_URL = 'https://natuspella.goatcounter.com/count?p=';
const TITLE_QUERY = '&t=GDE%20Groningen';
const PLATFORM_PATHS = { win32: '/desktop/windows', darwin: '/desktop/macos', linux: '/desktop/linux' };
/** The fixed count url for a process.platform value; null for a platform without a channel path. */
function countUrlFor(platform = process.platform) {
  const p = PLATFORM_PATHS[platform];
  return p ? BASE_URL + p + TITLE_QUERY : null;
}
const COUNT_URL = countUrlFor();
const TIMEOUT = 8000;

// fetchImpl is in tests een nep; geeft true/false en gooit nooit
async function stuurAppTelling(fetchImpl = globalThis.fetch, platform = process.platform) {
  const url = countUrlFor(platform);
  if (!url) return false;
  const ac = new AbortController();
  const timer = setTimeout(() => ac.abort(), TIMEOUT);
  try {
    const res = await fetchImpl(url, { method: 'GET', credentials: 'omit', cache: 'no-store', referrerPolicy: 'no-referrer', redirect: 'error', signal: ac.signal });
    return !!(res && res.ok);
  } catch {
    return false;
  } finally {
    clearTimeout(timer);
  }
}

module.exports = { stuurAppTelling, countUrlFor, COUNT_URL, PLATFORM_PATHS, TIMEOUT };
