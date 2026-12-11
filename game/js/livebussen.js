// Live bussen (#395, #922): bussen rijden waar ze in het echt rijden, als OPTIE. Het spel haalt alleen publieke
// buslocaties op (een gewone leesopvraag, GET, eens per minuut of minder) en deelt niets van de speler: geen
// id, naam, opslagsleutel, cookie of account. Constitutie 4 (AGENTS.md, besluit eigenaar 24-10 en 11-12).
//
// Bron: de open GTFS-Realtime-feed van OVapi / openOV (voertuigposities van het Nederlandse openbaar vervoer).
// Zonder account of sleutel, openbaar als protobuf-bestand (ca. 0,5 MB), CC0 volgens openOV. Opgenomen antwoord
// (ingekort tot het gebied rond Groningen): scripts/fixtures/livebussen/*.pb, zie scripts/livebussen_test.mjs.
//
// Wat de bron per voertuig geeft (gezien in het opgenomen antwoord van 11-12): het entiteit-id
// "datum:VERVOERDER:planlijn:rit" (vast per rit), de rit met route_id en direction_id, de plek (lat/lon, GEEN
// richting en GEEN snelheid), de tijd van de plek, de halte-volgorde en de status (bij een halte of onderweg).
// Het voertuig-id ontbreekt; alleen een label (wagennummer). Het lijnnummer staat in het planlijnnummer: "g510"
// is stadslijn 10 (planlijnen 501..519 zijn de stadslijnen 1..19), "g171" is lijn 171. De naam van de vervoerder
// komt nergens in beeld (constitutie 2): het spel gebruikt alleen het nummer om de juiste eigen lijn te kiezen.
//
// Een voertuig telt alleen als het op een lijn van het spel rijdt (busroutes.js, OSM-relaties) met hetzelfde
// nummer: dan klopt het nummer en de bestemming op het bord. Een voertuig op een lijn die het spel niet heeft,
// telt niet (geen verkeerd nummer op een bus).
//
// Alles faalt zacht: bij een fout, time-out, te groot of ongeldig bestand, een lege feed of een bron die weg
// is, rijden de bussen hun eigen dienst. Puur: geen THREE, geen DOM; fetch komt van buiten (in tests een
// nep-fetch). Het ritme, de stand, het gladstrijken en de uitzetter staan in buslive.js.
// Tests: scripts/livebussen_test.mjs.

import { project, pointAt } from './busroutes.js';

export const LIVE_BRON = {
  url: 'https://gtfs.ovapi.nl/nl/vehiclePositions.pb',
  interval: 90000,       // ms tussen twee opvragen (minimaal; bij fouten langer). De bron weigerde (429) al bij eens per 75 s (gemeten 11-12)
  maxInterval: 600000,   // ms: de uitstel bij herhaalde fouten
  timeout: 6000,         // ms: daarna de eigen dienst (binnen enkele seconden, nooit een hangende bus)
  maxBytes: 3 * 1024 * 1024,
  maxVoertuigen: 300,    // na het filteren op het gebied
  verouderd: 180000,     // ms: een stand ouder dan dit telt niet meer als live (busbron.js)
  spreiding: 0.15,       // +-15% willekeurig op elk interval, zodat niet alle spelers op dezelfde seconde bij de bron aankloppen
};
// alleen het gebied rond (de provincie) Groningen
export const GEBIED = { latMin: 52.95, latMax: 53.50, lonMin: 6.05, lonMax: 7.30 };
export const MAX_KOPPEL_AFSTAND = 35;   // m van een eigen lijn met hetzelfde nummer (gps en kaart wijken een paar meter af)
export const MAX_LIVE_NABIJ = 3;        // live bussen tegelijk dichtbij de speler

// --- GTFS-RT lezen (minimale protobuf-lezer: alleen wat we nodig hebben) ---------------------------------
// Snel: per voertuig eerst de plek; teksten worden alleen gelezen voor een voertuig in het gebied. Het hele
// Nederlandse bestand (3500 voertuigen) kost zo een paar ms, één keer per minuut.
const o = { p: 0 };
function varint(b) {
  let r = 0, mul = 1, n = 0;
  for (;;) {
    if (o.p >= b.length || n++ > 9) throw new Error('varint');
    const c = b[o.p++];
    r += (c & 0x7f) * mul;
    if (!(c & 0x80)) return r;
    mul *= 128;
  }
}
// sla een veld over (de sleutel is al gelezen)
function slaOver(b, soort, tot) {
  if (soort === 0) varint(b);
  else if (soort === 5) o.p += 4;
  else if (soort === 1) o.p += 8;
  else if (soort === 2) { const len = varint(b); o.p += len; }   // eerst de lengte lezen: "o.p += varint(b)" telt de lengtebytes niet mee
  else throw new Error('soort');
  if (o.p > tot) throw new Error('lengte');
}
const dec = typeof TextDecoder === 'function' ? new TextDecoder() : null;
const tekst = (b, a, e) => (a >= 0 && e > a && dec ? dec.decode(b.subarray(a, e)) : '');
const f32 = (b, p) => new DataView(b.buffer, b.byteOffset + p, 4).getFloat32(0, true);

// Eén VehiclePosition (b[a..e]) in v; de teksten als bereik (begin, eind).
function leesPositie(b, a, e, v) {
  const terug = o.p;
  o.p = a;
  while (o.p < e) {
    const key = varint(b), veld = Math.floor(key / 8), soort = key % 8;
    if (soort === 2 && (veld === 1 || veld === 2 || veld === 8)) {
      const len = varint(b), s = o.p, t = s + len;
      if (t > e) throw new Error('lengte');
      while (o.p < t) {                                     // TripDescriptor (1), Position (2), VehicleDescriptor (8)
        const k2 = varint(b), f2 = Math.floor(k2 / 8), s2 = k2 % 8;
        if (veld === 2 && s2 === 5) {
          if (o.p + 4 > t) throw new Error('f32');
          const w = f32(b, o.p); o.p += 4;
          if (f2 === 1) v.lat = w; else if (f2 === 2) v.lon = w; else if (f2 === 3) v.bearing = w; else if (f2 === 5) v.speed = w;
        } else if (veld === 1 && s2 === 0 && f2 === 6) v.richting = varint(b);
        else if (s2 === 2 && ((veld === 1 && (f2 === 1 || f2 === 5)) || (veld === 8 && (f2 === 1 || f2 === 2)))) {
          const l2 = varint(b);
          if (o.p + l2 > t) throw new Error('lengte');
          if (veld === 1 && f2 === 1) { v._ta = o.p; v._te = o.p + l2; } else if (veld === 1) { v._ra = o.p; v._re = o.p + l2; } else if (f2 === 1) { v._va = o.p; v._ve = o.p + l2; } else { v._la = o.p; v._le = o.p + l2; }
          o.p += l2;
        } else slaOver(b, s2, t);
      }
      o.p = t;
    } else if (soort === 0 && (veld === 3 || veld === 4 || veld === 5)) {
      const w = varint(b);
      if (veld === 3) v.halteVolg = w; else if (veld === 4) v.status = w; else v.ts = w;
    } else slaOver(b, soort, e);
  }
  o.p = terug;
}

// Het hele bestand: { kopTs (s, de tijd van de feed), voertuigen: [...] }. Met een gebied alleen de voertuigen
// daarin. Per voertuig: id (vast per rit), lat, lon, bearing, speed (null als de bron ze niet geeft), ts (s),
// route (route_id), richting (direction_id of null), status, halteVolg, label, nummers (kandidaat-lijnnummers).
// Gooit bij een kapot bestand.
export function leesFeed(bytes, gebied = null) {
  const b = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  const uit = [];
  let kopTs = 0;
  o.p = 0;
  while (o.p < b.length) {
    const key = varint(b), veld = Math.floor(key / 8), soort = key % 8;
    if (soort !== 2) { slaOver(b, soort, b.length); continue; }
    const len = varint(b), a = o.p, e = a + len;
    if (e > b.length) throw new Error('lengte');
    if (veld === 1) {                                        // FeedHeader: de tijd (3)
      while (o.p < e) { const k = varint(b), f = Math.floor(k / 8), s = k % 8; if (f === 3 && s === 0) kopTs = varint(b); else slaOver(b, s, e); }
    } else if (veld === 2) {                                 // FeedEntity: id (1), vehicle (4)
      let ia = -1, ie = -1;
      const v = { id: '', lat: NaN, lon: NaN, bearing: null, speed: null, ts: 0, route: '', richting: null, status: null, halteVolg: null, label: '', nummers: [] };
      let heeftPositie = false;
      while (o.p < e) {
        const k = varint(b), f = Math.floor(k / 8), s = k % 8;
        if (s === 2) {
          const l = varint(b);
          if (o.p + l > e) throw new Error('lengte');
          if (f === 1) { ia = o.p; ie = o.p + l; } else if (f === 4) { leesPositie(b, o.p, o.p + l, v); heeftPositie = true; }
          o.p += l;
        } else slaOver(b, s, e);
      }
      if (heeftPositie && Number.isFinite(v.lat) && Number.isFinite(v.lon) && (!gebied || inGebied(v, gebied))) {
        const eid = tekst(b, ia, ie), trip = tekst(b, v._ta, v._te), vid = tekst(b, v._va, v._ve);
        v.label = tekst(b, v._la, v._le);
        v.route = tekst(b, v._ra, v._re);
        v.id = eid || vid || (v.label ? `wagen:${v.label}` : '') || trip;
        v.nummers = lijnNummers(eid || trip);
        delete v._ta; delete v._te; delete v._ra; delete v._re; delete v._va; delete v._ve; delete v._la; delete v._le;
        uit.push(v);
      }
    }
    o.p = e;
  }
  return { kopTs, voertuigen: uit };
}

// Alle voertuigposities (zonder filter): de oude ingang, voor tests en hulpscripts.
export function leesVoertuigen(bytes, gebied = null) { return leesFeed(bytes, gebied).voertuigen; }

export const inGebied = (v, g = GEBIED) => v.lat >= g.latMin && v.lat <= g.latMax && v.lon >= g.lonMin && v.lon <= g.lonMax;

// Het lijnnummer uit een rit-id: "2026-12-11:VERVOERDER:g510:44" of "VERVOERDER:g171:27" -> kandidaten ['10'] of
// ['171']. De planlijnen 501..599 zijn stadslijnen: 510 -> '10' (en '510' voor het geval een lijn echt zo heet).
// Zonder herkenbaar nummer: [] (het voertuig telt dan niet).
export function lijnNummers(ritId) {
  const delen = String(ritId || '').split(':');
  // het planlijnnummer is het eerste deel met letters en cijfers na de vervoerder; een datum (2026-12-11) slaat hij over
  for (let i = 0; i < delen.length; i++) {
    const m = /^[A-Za-z]{0,3}0*(\d{1,4})$/.exec(delen[i]);
    if (!m || i === 0 || !/[A-Za-z]/.test(delen[i - 1] || '')) continue;
    const n = Number(m[1]);
    if (!Number.isFinite(n) || n <= 0) return [];
    return n >= 500 && n < 600 ? [String(n - 500), String(n)] : [String(n)];
  }
  return [];
}

// Het nummer van een eigen lijn zoals de bron het schrijft: '027' -> '27', 'N44' blijft 'N44'.
export const lijnRef = (ref) => { const s = String(ref || '').trim(); return /^\d+$/.test(s) ? String(Number(s)) : s.toUpperCase(); };

// --- de opvraag ----------------------------------------------------------------------------------------
// Alles wat naar de dienst gaat: de vaste url en deze opties. Geen speler-id, naam, sleutel, cookie of account.
export const VERZOEK = {
  method: 'GET',
  credentials: 'omit',          // geen cookies
  cache: 'no-store',
  referrerPolicy: 'no-referrer',
  redirect: 'follow',
  headers: { Accept: 'application/x-protobuf', 'User-Agent': 'OpenDataLezer/1' },   // neutraal; een browser negeert de User-Agent zelf
};

// Een Response-achtige voor de Electron-brug (de main-process-opvraag, vanwege CORS): { ok, status, bytes }.
export function brugAlsFetch(brug) {
  return async () => {
    const r = await brug();
    if (!r || !r.bytes) throw new Error('brug');
    const buf = r.bytes instanceof ArrayBuffer ? r.bytes : r.bytes.buffer.slice(r.bytes.byteOffset, r.bytes.byteOffset + r.bytes.byteLength);
    return { ok: !!r.ok, status: r.status || 0, headers: { get: () => null }, arrayBuffer: async () => buf };
  };
}

async function leesBody(res, maxBytes) {
  const len = Number(res.headers && res.headers.get && res.headers.get('content-length'));
  if (len > maxBytes) return null;
  if (res.body && typeof res.body.getReader === 'function') {
    const rd = res.body.getReader();
    const delen = []; let n = 0;
    for (;;) {
      const { done, value } = await rd.read();
      if (done) break;
      n += value.length;
      if (n > maxBytes) { try { await rd.cancel(); } catch { /* al klaar */ } return null; }
      delen.push(value);
    }
    const uit = new Uint8Array(n); let p = 0;
    for (const d of delen) { uit.set(d, p); p += d.length; }
    return uit;
  }
  const ab = new Uint8Array(await res.arrayBuffer());
  return ab.length > maxBytes ? null : ab;
}

// Eén opvraag. Geeft { ok: true, voertuigen, kopTs } of { ok: false, reden } (netwerk, time-out, status, te-groot,
// ongeldig, leeg). Gooit nooit. Een geblokkeerde opvraag (CORS in de webversie, een firewall) is 'netwerk'.
export async function haalLiveBussen({ fetchFn, url = LIVE_BRON.url, timeout = LIVE_BRON.timeout, maxBytes = LIVE_BRON.maxBytes, maxVoertuigen = LIVE_BRON.maxVoertuigen, gebied = GEBIED, setTimer = setTimeout, clearTimer = clearTimeout } = {}) {
  if (typeof fetchFn !== 'function') return { ok: false, reden: 'netwerk' };
  const ac = typeof AbortController === 'function' ? new AbortController() : null;
  let timer;
  const klok = new Promise((_, no) => { timer = setTimer(() => { if (ac) ac.abort(); no(new Error('time-out')); }, timeout); });
  try {
    const werk = (async () => {
      const res = await fetchFn(url, { ...VERZOEK, ...(ac ? { signal: ac.signal } : {}) });
      if (!res || !res.ok) return { ok: false, reden: 'status', status: res ? res.status || 0 : 0 };
      const bytes = await leesBody(res, maxBytes);
      if (!bytes) return { ok: false, reden: 'te-groot' };
      let feed;
      try { feed = leesFeed(bytes); } catch { return { ok: false, reden: 'ongeldig' }; }
      const hier = feed.voertuigen.filter((v) => inGebied(v, gebied)).slice(0, maxVoertuigen);
      // leeg: wel een feed (een kop met tijd, of voertuigen elders), maar geen bus in het gebied; het main-proces knipt het bestand al bij
      return hier.length ? { ok: true, voertuigen: hier, kopTs: feed.kopTs } : { ok: false, reden: feed.voertuigen.length || feed.kopTs ? 'leeg' : 'ongeldig' };
    })();
    werk.catch(() => {});   // een laat falen na de time-out is geen onverwerkte fout
    return await Promise.race([werk, klok]);
  } catch (e) {
    return { ok: false, reden: e && e.message === 'time-out' ? 'time-out' : 'netwerk' };
  } finally {
    clearTimer(timer);
  }
}

// --- koppelen aan de eigen lijnen ----------------------------------------------------------------------
const hoekVerschil = (a, b) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));
// compasrichting (graden, met de klok mee vanaf noord) -> spelhoek (x oost, y zuid)
export const peilNaarHoek = (deg) => Math.atan2(-Math.cos(deg * Math.PI / 180), Math.sin(deg * Math.PI / 180));

// De lijnen per nummer en het kader van elke lijn, één keer per lijnenlijst: een opvraag koppelt zo 200 voertuigen
// in minder dan een ms (zonder index: elke lijn projecteren kostte ca. 28 ms per opvraag, gemeten 11-12).
const indexen = new WeakMap();
const CEL = 250;   // m: rastercel van de stukken van een lijn
function lijnIndex(lines) {
  let ix = indexen.get(lines);
  if (ix) return ix;
  ix = { perNummer: new Map(), kader: new Map(), raster: new Map() };
  for (const line of lines) {
    const r = lijnRef(line.ref);
    if (!ix.perNummer.has(r)) ix.perNummer.set(r, []);
    ix.perNummer.get(r).push(line);
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (const p of line.pts || []) { if (p[0] < x0) x0 = p[0]; if (p[0] > x1) x1 = p[0]; if (p[1] < y0) y0 = p[1]; if (p[1] > y1) y1 = p[1]; }
    ix.kader.set(line, [x0, y0, x1, y1]);
    // raster van de stukken (CEL m), elk stuk in alle cellen die zijn kader plus MAX_KOPPEL_AFSTAND raakt
    const raster = new Map();
    const pts = line.pts || [];
    for (let i = 0; i < pts.length - 1; i++) {
      const a = pts[i], b = pts[i + 1], m = MAX_KOPPEL_AFSTAND;
      for (let cx = Math.floor((Math.min(a[0], b[0]) - m) / CEL); cx <= Math.floor((Math.max(a[0], b[0]) + m) / CEL); cx++) {
        for (let cy = Math.floor((Math.min(a[1], b[1]) - m) / CEL); cy <= Math.floor((Math.max(a[1], b[1]) + m) / CEL); cy++) {
          const k = cx * 100003 + cy;
          let l = raster.get(k); if (!l) raster.set(k, (l = [])); l.push(i);
        }
      }
    }
    ix.raster.set(line, raster);
  }
  indexen.set(lines, ix);
  return ix;
}

// Zoals busroutes.js project, maar alleen binnen maxD en zonder Math.hypot of een object per stuk: een stuk
// waarvan het kader verder dan maxD ligt, slaat hij over. null: de lijn is verder weg dan maxD.
function projecteerBinnen(line, x, y, maxD, raster = null) {
  const { pts, cum } = line;
  let bestD2 = maxD * maxD, bi = -1, bt = 0;
  // met het raster alleen de stukken in de cel van het punt (geldig zolang maxD niet groter is dan de rand van het raster)
  const cel = raster && maxD <= MAX_KOPPEL_AFSTAND ? raster.get(Math.floor(x / CEL) * 100003 + Math.floor(y / CEL)) || [] : null;
  const n = cel ? cel.length : pts.length - 1;
  for (let j = 0; j < n; j++) {
    const i = cel ? cel[j] : j;
    const a = pts[i], b = pts[i + 1];
    if ((x < a[0] - maxD && x < b[0] - maxD) || (x > a[0] + maxD && x > b[0] + maxD) || (y < a[1] - maxD && y < b[1] - maxD) || (y > a[1] + maxD && y > b[1] + maxD)) continue;
    const vx = b[0] - a[0], vy = b[1] - a[1], l2 = vx * vx + vy * vy || 1;
    const t = Math.max(0, Math.min(1, ((x - a[0]) * vx + (y - a[1]) * vy) / l2));
    const dx = x - a[0] - vx * t, dy = y - a[1] - vy * t, d2 = dx * dx + dy * dy;
    if (d2 < bestD2) { bestD2 = d2; bi = i; bt = t; }
  }
  if (bi < 0) return null;
  const a = pts[bi], b = pts[bi + 1];
  const px = a[0] + (b[0] - a[0]) * bt, py = a[1] + (b[1] - a[1]) * bt;
  return { s: cum[bi] + (cum[bi + 1] - cum[bi]) * bt, x: px, y: py, d: Math.sqrt(bestD2) };
}

// De plek op één lijn binnen maxD (met het raster van de lijnenlijst), of null.
export function projecteerOp(lines, line, x, y, maxD = MAX_KOPPEL_AFSTAND) {
  return projecteerBinnen(line, x, y, maxD, lines && lines.length ? lijnIndex(lines).raster.get(line) : null);
}

// Alle eigen lijnen met een passend nummer binnen maxD: [{ line, s, x, y, d }], dichtstbij eerst. Een lijn heeft
// in de data vaak twee relaties (heen en terug) over dezelfde weg; welke de bus rijdt, volgt uit zijn beweging.
// Zonder nummers telt elke lijn (de oude koppeling op plek).
export function lijnenBij(lines, x, y, nummers = null, maxD = MAX_KOPPEL_AFSTAND) {
  const uit = [];
  if (!lines || !lines.length) return uit;
  const ix = lijnIndex(lines);
  const kandidaten = nummers && nummers.length ? nummers.flatMap((n) => ix.perNummer.get(lijnRef(n)) || []) : lines;
  for (const line of kandidaten) {
    const k = ix.kader.get(line);
    if (k && (x < k[0] - maxD || x > k[2] + maxD || y < k[1] - maxD || y > k[3] + maxD)) continue;
    const pr = projecteerBinnen(line, x, y, maxD, ix.raster.get(line));
    if (pr) uit.push({ line, s: pr.s, x: pr.x, y: pr.y, d: pr.d });
  }
  return uit.sort((a, b) => a.d - b.d);
}

// De lijn waar dit voertuig op rijdt: dichtbij genoeg, met het juiste nummer en, met een peiling, in dezelfde richting.
// Geeft { line, dir, s, x, y, d } of null (een voertuig dat niet op een van onze lijnen rijdt telt niet). dir 0: nog onbekend.
export function koppelAanLijn(lines, x, y, hoek = null, maxD = MAX_KOPPEL_AFSTAND, nummers = null) {
  let best = null;
  for (const k of lijnenBij(lines, x, y, nummers, maxD)) {
    let dir = 0;
    if (hoek != null) {
      const h = pointAt(k.line, k.s).heading;
      const verschil = hoekVerschil(hoek, h);
      if (verschil < Math.PI / 3) dir = 1; else if (verschil > Math.PI * 2 / 3) dir = -1; else continue;
    }
    // bij gelijke afstand gaat een lijn die de bus vooruit rijdt voor (dan klopt ook de volgorde van de haltes)
    if (!best || k.d < best.d - 1 || (Math.abs(k.d - best.d) <= 1 && dir > best.dir)) best = { ...k, dir };
  }
  return best;
}
