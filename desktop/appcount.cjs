// Anonieme telling van de app (ADR 0059): één pixelverzoek (GET) per start van de desktop-app, gedaan door het main-proces.
// Alleen de vaste url hieronder: pad "/desktop" en de vaste titel; geen cookies, geen referrer, geen versie, instellingen, save of id.
// De renderer kan geen andere url meegeven. De url staat ook in game/js/appcount.js (scripts/appcount_test.mjs controleert dat ze gelijk zijn).
const COUNT_URL = 'https://natuspella.goatcounter.com/count?p=/desktop&t=GDE%20Groningen';
const TIMEOUT = 8000;

// fetchImpl is in tests een nep; geeft true/false en gooit nooit
async function stuurAppTelling(fetchImpl = globalThis.fetch) {
  const ac = new AbortController();
  const timer = setTimeout(() => ac.abort(), TIMEOUT);
  try {
    const res = await fetchImpl(COUNT_URL, { method: 'GET', credentials: 'omit', cache: 'no-store', referrerPolicy: 'no-referrer', redirect: 'error', signal: ac.signal });
    return !!(res && res.ok);
  } catch {
    return false;
  } finally {
    clearTimeout(timer);
  }
}

module.exports = { stuurAppTelling, COUNT_URL, TIMEOUT };
