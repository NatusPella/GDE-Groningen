// Live bussen (#395, #922): de ene leesopvraag naar de open buslocaties, gedaan door het main-proces (een renderer op
// gde:// mag zonder CORS-koppen niet lezen). Alleen de vaste url hieronder, alleen GET, zonder cookies, account of
// gegevens van de speler; een time-out en een maximum aan bytes. De renderer kan geen andere url meegeven.
// De url en de grenzen staan ook in game/js/livebussen.js (scripts/livebussen_test.mjs controleert dat ze gelijk zijn).
//
// Het hele Nederlandse bestand is ca. 0,5 MB met 3500 voertuigen; het spel gebruikt alleen de 200 rond Groningen.
// Het main-proces knipt het daarom eerst bij (knipFeed: de kop plus de voertuigen in het gebied, zelfde protobuf-
// formaat), zodat de renderer een paar kB leest in plaats van 0,5 MB (ca. 0,3 ms in plaats van 4 tot 11 ms, één
// keer per opvraag). Lukt knippen niet (een kapot bestand), dan gaat het bestand ongeknipt door en beslist de
// renderer (livebussen.js leesFeed) dat het ongeldig is.
const LIVE_URL = 'https://gtfs.ovapi.nl/nl/vehiclePositions.pb';
const TIMEOUT = 6000;
const MAX_BYTES = 3 * 1024 * 1024;
const GEBIED = { latMin: 52.95, latMax: 53.50, lonMin: 6.05, lonMax: 7.30 };   // gelijk aan GEBIED in game/js/livebussen.js

// --- knippen: alleen de entiteiten met een plek in het gebied ---------------------------------------------
function varint(b, o) {
  let r = 0, mul = 1, n = 0;
  for (;;) {
    if (o.p >= b.length || n++ > 9) throw new Error('varint');
    const c = b[o.p++];
    r += (c & 0x7f) * mul;
    if (!(c & 0x80)) return r;
    mul *= 128;
  }
}
function slaOver(b, o, soort) {
  if (soort === 0) varint(b, o);
  else if (soort === 5) o.p += 4;
  else if (soort === 1) o.p += 8;
  else if (soort === 2) { const len = varint(b, o); o.p += len; }
  else throw new Error('soort');
}
// het eerste bericht met nummer veld binnen b[a..e]: [begin, eind] of null
function bericht(b, a, e, veld) {
  const o = { p: a };
  while (o.p < e) {
    const key = varint(b, o), f = Math.floor(key / 8), s = key % 8;
    if (s === 2) { const len = varint(b, o); if (f === veld) return [o.p, o.p + len]; o.p += len; } else slaOver(b, o, s);
    if (o.p > e) throw new Error('lengte');
  }
  return null;
}
// lat (1) en lon (2) uit een Position
function plek(b, a, e) {
  const o = { p: a }; let lat = NaN, lon = NaN;
  while (o.p < e) {
    const key = varint(b, o), f = Math.floor(key / 8), s = key % 8;
    if (s === 5) { const w = Buffer.from(b.buffer, b.byteOffset + o.p, 4).readFloatLE(0); o.p += 4; if (f === 1) lat = w; else if (f === 2) lon = w; } else slaOver(b, o, s);
  }
  return [lat, lon];
}
function knipFeed(bytes, gebied = GEBIED) {
  const b = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  const delen = [];
  const o = { p: 0 };
  while (o.p < b.length) {
    const start = o.p;
    const key = varint(b, o), f = Math.floor(key / 8), s = key % 8;
    if (s !== 2) { slaOver(b, o, s); continue; }
    const len = varint(b, o), a = o.p, e = a + len;
    if (e > b.length) throw new Error('lengte');
    o.p = e;
    if (f === 1) { delen.push(b.subarray(start, e)); continue; }      // de kop (met de tijd van de feed)
    if (f !== 2) continue;
    const vp = bericht(b, a, e, 4);                                    // FeedEntity.vehicle
    const pos = vp && bericht(b, vp[0], vp[1], 2);                     // VehiclePosition.position
    if (!pos) continue;
    const [lat, lon] = plek(b, pos[0], pos[1]);
    if (lat >= gebied.latMin && lat <= gebied.latMax && lon >= gebied.lonMin && lon <= gebied.lonMax) delen.push(b.subarray(start, e));
  }
  return new Uint8Array(Buffer.concat(delen.map((d) => Buffer.from(d.buffer, d.byteOffset, d.byteLength))));
}

// fetchImpl is in tests een nep; geeft { ok, status, bytes } en gooit nooit
async function haalLiveBussen(fetchImpl = globalThis.fetch) {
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
    const alles = new Uint8Array(Buffer.concat(delen.map((d) => Buffer.from(d))));
    let bytes = alles;
    try { bytes = knipFeed(alles); } catch { bytes = alles; }   // kapot: ongeknipt door, de renderer noemt het ongeldig
    return { ok: true, status: res.status, bytes };
  } catch {
    return { ok: false, status: 0, bytes: new Uint8Array(0) };
  } finally {
    clearTimeout(timer);
  }
}

module.exports = { haalLiveBussen, knipFeed, LIVE_URL, TIMEOUT, MAX_BYTES, GEBIED };
