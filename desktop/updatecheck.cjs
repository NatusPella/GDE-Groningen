// Nieuwe versie melden (ADR 0058): de ene leesopvraag naar update/latest.json op GitHub, gedaan door het main-proces (een renderer op de
// eigen pagina mag zonder CORS-koppen niet lezen). Alleen de vaste url hieronder, alleen GET, zonder cookies, account of gegevens van de
// speler (ook de eigen versie gaat niet mee); een time-out, een maximum aan bytes en geen omleiding. De renderer kan geen andere url meegeven.
// De url en de grenzen staan ook in game/js/updatecheck.js (scripts/updatecheck_test.mjs controleert dat ze gelijk zijn).
const UPDATE_URL = 'https://raw.githubusercontent.com/NatusPella/GDE-Groningen/main/update/latest.json';
const TIMEOUT = 8000;
const MAX_BYTES = 16 * 1024;

// fetchImpl is in tests een nep; geeft { ok, status, tekst } en gooit nooit
async function haalUpdateBestand(fetchImpl = globalThis.fetch) {
  const ac = new AbortController();
  const timer = setTimeout(() => ac.abort(), TIMEOUT);
  try {
    const res = await fetchImpl(UPDATE_URL, { method: 'GET', credentials: 'omit', cache: 'no-store', referrerPolicy: 'no-referrer', redirect: 'error', signal: ac.signal, headers: { Accept: 'application/json' } });
    if (!res.ok) return { ok: false, status: res.status, tekst: '' };
    const delen = []; let n = 0;
    const rd = res.body.getReader();
    for (;;) {
      const { done, value } = await rd.read();
      if (done) break;
      n += value.length;
      if (n > MAX_BYTES) { ac.abort(); return { ok: false, status: 0, tekst: '' }; }
      delen.push(value);
    }
    return { ok: true, status: res.status, tekst: Buffer.concat(delen.map((d) => Buffer.from(d))).toString('utf8') };
  } catch {
    return { ok: false, status: 0, tekst: '' };
  } finally {
    clearTimeout(timer);
  }
}

module.exports = { haalUpdateBestand, UPDATE_URL, TIMEOUT, MAX_BYTES };
