// Live treinen (#1085): de ene leesopvraag naar de open vertragingen van de treinen, gedaan door het main-proces (een renderer op
// gde:// mag zonder CORS-koppen niet lezen). Alleen de vaste url hieronder, alleen GET, zonder cookies, account of gegevens van de
// speler; een time-out en een maximum aan bytes (uitgepakt). De renderer kan geen andere url meegeven.
// De url en de grenzen staan ook in game/js/livetrains.js (scripts/livetrains_test.mjs controleert dat ze gelijk zijn).
// fetch (Node) vraagt en pakt gzip zelf uit: ca. 1 MB op de lijn, ca. 3 MB uitgepakt.
const fs = require('fs');
const path = require('path');

const LIVE_URL = 'https://gtfs.ovapi.nl/nl/trainUpdates.pb';
const TIMEOUT = 8000;
const MAX_BYTES = 8 * 1024 * 1024;

// Load the known Groningen station codes once from trainschedule.json so the main process can clip the feed.
function loadStationCodes() {
  const candidates = [
    process.env.GDE_GAME_DIR && path.join(process.env.GDE_GAME_DIR, 'trainschedule.json'),
    path.join(__dirname, '..', 'game', 'trainschedule.json'),
    path.join(__dirname, 'build', 'game', 'trainschedule.json'),
    process.resourcesPath && path.join(process.resourcesPath, 'game', 'trainschedule.json'),
  ].filter(Boolean);
  for (const file of candidates) {
    try {
      if (!fs.existsSync(file)) continue;
      const data = JSON.parse(fs.readFileSync(file, 'utf8'));
      const codes = new Set();
      for (const s of (data && data.stations) || []) {
        if (s && s.code) codes.add(String(s.code).toLowerCase());
      }
      if (codes.size) return codes;
    } catch { /* try next candidate */ }
  }
  return null;
}

const STATION_CODES = loadStationCodes();

// --- clip feed: keep only the FeedHeader and FeedEntity records matching a known station code ---
function varint(b, o, end) {
  let r = 0, mul = 1, n = 0;
  for (;;) {
    if (o.p >= end || n++ > 9) throw new Error('varint');
    const c = b[o.p++];
    r += (c & 0x7f) * mul;
    if (!(c & 0x80)) return r;
    mul *= 128;
  }
}

function skipField(b, o, wireType, end) {
  if (wireType === 0) varint(b, o, end);
  else if (wireType === 5) o.p += 4;
  else if (wireType === 1) o.p += 8;
  else if (wireType === 2) { const len = varint(b, o, end); o.p += len; }
  else throw new Error('wireType');
  if (o.p > end) throw new Error('length');
}

function stopMatchesCodes(b, start, end, codes) {
  const o = { p: start };
  while (o.p < end) {
    const key = varint(b, o, end), f = Math.floor(key / 8), s = key % 8;
    if (s === 2) {
      const len = varint(b, o, end), a = o.p, e = a + len;
      if (e > end) throw new Error('length');
      o.p = e;
      if (f === 1003) {
        const eo = { p: a };
        while (eo.p < e) {
          const ek = varint(b, eo, e), ef = Math.floor(ek / 8), es = ek % 8;
          if (es === 2) {
            const elen = varint(b, eo, e), ea = eo.p, ee = ea + elen;
            if (ee > e) throw new Error('length');
            eo.p = ee;
            if (ef === 4) {
              const code = Buffer.from(b.buffer, b.byteOffset + ea, elen).toString('utf8').toLowerCase();
              if (codes.has(code)) return true;
            }
          } else skipField(b, eo, es, e);
        }
      }
    } else skipField(b, o, s, end);
  }
  return false;
}

function tripMatchesCodes(b, start, end, codes) {
  const o = { p: start };
  while (o.p < end) {
    const key = varint(b, o, end), f = Math.floor(key / 8), s = key % 8;
    if (s === 2) {
      const len = varint(b, o, end), a = o.p, e = a + len;
      if (e > end) throw new Error('length');
      o.p = e;
      if (f === 2 && stopMatchesCodes(b, a, e, codes)) return true;
    } else skipField(b, o, s, end);
  }
  return false;
}

function entityMatchesCodes(b, start, end, codes) {
  const o = { p: start };
  while (o.p < end) {
    const key = varint(b, o, end), f = Math.floor(key / 8), s = key % 8;
    if (s === 2) {
      const len = varint(b, o, end), a = o.p, e = a + len;
      if (e > end) throw new Error('length');
      o.p = e;
      if (f === 3 && tripMatchesCodes(b, a, e, codes)) return true;
    } else skipField(b, o, s, end);
  }
  return false;
}

function knipFeed(bytes, codes = STATION_CODES) {
  const b = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  if (!codes) return b;
  const parts = [];
  const o = { p: 0 };
  while (o.p < b.length) {
    const start = o.p;
    const key = varint(b, o, b.length), f = Math.floor(key / 8), s = key % 8;
    if (s !== 2) { skipField(b, o, s, b.length); continue; }
    const len = varint(b, o, b.length), a = o.p, e = a + len;
    if (e > b.length) throw new Error('length');
    o.p = e;
    if (f === 1) { parts.push(b.subarray(start, e)); continue; }
    if (f !== 2) continue;
    if (entityMatchesCodes(b, a, e, codes)) parts.push(b.subarray(start, e));
  }
  return new Uint8Array(Buffer.concat(parts.map((d) => Buffer.from(d.buffer, d.byteOffset, d.byteLength))));
}

// fetchImpl is in tests een nep; geeft { ok, status, bytes } en gooit nooit
async function haalLiveTreinen(fetchImpl = globalThis.fetch) {
  const ac = new AbortController();
  const timer = setTimeout(() => ac.abort(), TIMEOUT);
  try {
    const res = await fetchImpl(LIVE_URL, {
      method: 'GET', credentials: 'omit', cache: 'no-store', referrerPolicy: 'no-referrer', redirect: 'error', signal: ac.signal,
      headers: { Accept: 'application/x-protobuf', 'User-Agent': 'OpenDataLezer/1' },
    });
    if (!res.ok) return { ok: false, status: res.status, bytes: new Uint8Array(0) };
    const delen = []; let n = 0;
    const rd = res.body.getReader();
    for (;;) {
      const { done, value } = await rd.read();
      if (done) break;
      n += value.length;
      if (n > MAX_BYTES) { ac.abort(); return { ok: false, status: 0, bytes: new Uint8Array(0) }; }
      delen.push(value);
    }
    const raw = new Uint8Array(Buffer.concat(delen.map((d) => Buffer.from(d))));
    let bytes = raw;
    try { bytes = knipFeed(raw); } catch { bytes = raw; }
    return { ok: true, status: res.status, bytes };
  } catch {
    return { ok: false, status: 0, bytes: new Uint8Array(0) };
  } finally {
    clearTimeout(timer);
  }
}

module.exports = { haalLiveTreinen, knipFeed, STATION_CODES, LIVE_URL, TIMEOUT, MAX_BYTES };
