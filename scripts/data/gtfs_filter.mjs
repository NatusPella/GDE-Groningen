// Volledige dienstregeling Groningen (en de Drentse rand) uit de open GTFS van OVapi (CC0) naar game/data/dienstregeling_groningen.json (gz-grootte alleen gerapporteerd: de server comprimeert).
//
//   node scripts/data/gtfs_filter.mjs --gtfs=<map met uitgepakte gtfs-nl.zip> [--uit=game/data/dienstregeling_groningen.json]
//        [--werk=20270818 --za=20270821 --zo=20270822]
//
// Alleen bij het BOUWEN (ontwikkeling): het spel haalt de grote GTFS nooit op. Ophalen en uitpakken, in een eigen lege map buiten git:
//   curl -A "GDE-Groningen-dev/1.0" -o gtfs-nl.zip https://gtfs.ovapi.nl/nl/gtfs-nl.zip   (ca. 230 MB, CC0-1.0)
// Wat er in het bestand komt (alleen openbare dienstregeling, geen persoonsgegevens): haltenamen en posities, lijnnummers, bestemmingen,
// tijden. Geen vervoerder, geen kleur van een vervoerder (constitutie 2). De regels staan in gtfs_filter_lib.mjs.
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import readline from 'node:readline';
import {
  splitCsv, secVan, schoonNaam, dienstenOp, soortVan, inBox, GEBIED, RAND, DAGSOORTEN, STANDAARD_DAGEN, BUS_DAGEN, RoosterBouwer,
} from './gtfs_filter_lib.mjs';

const arg = (k, d) => { const a = process.argv.find((x) => x.startsWith(`--${k}=`)); return a ? a.slice(k.length + 3) : d; };
const MAP = arg('gtfs');
if (!MAP) { console.error('Gebruik: node scripts/data/gtfs_filter.mjs --gtfs=<map met uitgepakte GTFS>'); process.exit(2); }
const UIT = arg('uit', 'game/data/dienstregeling_groningen.json');
// Per soort eigen dagen: de busdienstregeling van de grote stadsvervoerder staat in de feed alleen tot half maart 2027 (de zomerdienst is er nog niet),
// dus de bussen volgen een gewone werkdag, zaterdag en zondag van begin maart 2027; de treinen een zomerdag (zie docs/ECHTE-DATA-VERKEER.md).
const DAGEN = {
  trein: { werk: arg('trein-werk', STANDAARD_DAGEN.werk), za: arg('trein-za', STANDAARD_DAGEN.za), zo: arg('trein-zo', STANDAARD_DAGEN.zo) },
  bus: { werk: arg('bus-werk', BUS_DAGEN.werk), za: arg('bus-za', BUS_DAGEN.za), zo: arg('bus-zo', BUS_DAGEN.zo) },
};

async function regels(f, cb) {
  const rl = readline.createInterface({ input: fs.createReadStream(path.join(MAP, f)), crlfDelay: Infinity });
  let kop = null;
  for await (const l of rl) {
    if (!l) continue;
    const a = splitCsv(l);
    if (!kop) { kop = Object.fromEntries(a.map((k, i) => [k, i])); continue; }
    cb(a, kop);
  }
}

// 1. diensten per dagsoort
const kalender = [];
await regels('calendar_dates.txt', (a, k) => kalender.push([a[k.service_id], a[k.date], a[k.exception_type]]));
const diensten = { trein: {}, bus: {} };
for (const soort of ['trein', 'bus']) for (const d of DAGSOORTEN) diensten[soort][d] = dienstenOp(kalender, DAGEN[soort][d]);
console.log('diensten:', ['trein', 'bus'].map((s) => DAGSOORTEN.map((d) => `${s} ${d} ${DAGEN[s][d]}: ${diensten[s][d].size}`).join(', ')).join('; '));
kalender.length = 0;

// 2. routes (bus en trein) en haltes in de rand
const routes = new Map();
await regels('routes.txt', (a, k) => { const s = soortVan(a[k.route_type]); if (s) routes.set(a[k.route_id], { nr: a[k.route_short_name], soort: s }); });
const haltes = new Map();   // stop_id -> { naam, lat, lon, binnen }
await regels('stops.txt', (a, k) => {
  const lat = +a[k.stop_lat], lon = +a[k.stop_lon];
  if (!inBox(RAND, lat, lon)) return;
  haltes.set(a[k.stop_id], { naam: a[k.stop_name], lat, lon, binnen: inBox(GEBIED, lat, lon) });
});
console.log('routes:', routes.size, 'haltes in de rand:', haltes.size);

// 3. ritten van die diensten
const ritten = new Map();   // trip_id -> { route, dienst, bestemming, richting, stops: [] }
await regels('trips.txt', (a, k) => {
  const r = routes.get(a[k.route_id]);
  if (!r) return;
  const dagen = DAGSOORTEN.filter((d) => diensten[r.soort][d].has(a[k.service_id]));
  if (!dagen.length) return;
  ritten.set(a[k.trip_id], { r, dagen, best: a[k.trip_headsign], dir: a[k.direction_id] === '1' ? 1 : 0, stops: [], binnen: false });
});
console.log('ritten op de drie dagen:', ritten.size);

// 4. de halteregels van die ritten, alleen de haltes in de rand
let n = 0;
await regels('stop_times.txt', (a, k) => {
  const t = ritten.get(a[k.trip_id]);
  if (!t) return;
  const h = haltes.get(a[k.stop_id]);
  if (!h) return;
  if (a[k.pickup_type] === '1' && a[k.drop_off_type] === '1') return;     // geen in- of uitstap: geen halte voor de reiziger
  const dep = secVan(a[k.departure_time]) ?? secVan(a[k.arrival_time]);
  if (dep == null) return;
  if (h.binnen) t.binnen = true;
  t.stops.push({ seq: +a[k.stop_sequence], stop: a[k.stop_id], dep });
  n++;
});
console.log('halteregels:', n);

// 5. bouwen
const b = new RoosterBouwer();
// haltes met dezelfde naam op minder dan ~110 m (een perron aan elke kant) delen een regel
const sleutelHalte = new Map();
const idxVan = (stopId) => {
  const h = haltes.get(stopId);
  const sl = `${schoonNaam(h.naam)}|${h.lat.toFixed(3)}|${h.lon.toFixed(3)}`;
  if (!sleutelHalte.has(sl)) sleutelHalte.set(sl, b.halte(sl, h.naam, h.lat, h.lon));
  return sleutelHalte.get(sl);
};
let bewaard = 0, verworpen = 0;
for (const t of ritten.values()) {
  if (!t.binnen || t.stops.length < 2) { verworpen++; continue; }
  t.stops.sort((x, y) => x.seq - y.seq);
  const stops = [];
  for (const s of t.stops) {
    const i = idxVan(s.stop);
    if (stops.length && stops[stops.length - 1].stop === i) continue;
    stops.push({ stop: i, dep: s.dep });
  }
  if (stops.length < 2) { verworpen++; continue; }
  const lijnIdx = b.lijn(t.r.nr, t.r.soort);
  const bestIdx = b.bestemming(t.best);
  for (const d of t.dagen) if (b.voegRitToe(d, { lijnIdx, richting: t.dir, bestIdx, stops })) bewaard++;
}
console.log('ritten bewaard:', bewaard, 'verworpen:', verworpen);

const meta = {
  bron: 'OVapi gtfs-nl.zip (CC0-1.0), statische dienstregeling, gefilterd op de provincie Groningen met een rand; zie docs/ECHTE-DATA-VERKEER.md',
  feed: fs.readFileSync(path.join(MAP, 'feed_info.txt'), 'utf8').split(/\r?\n/)[1]?.split(',').slice(4, 6).join('..') || '',
  dagen: DAGEN,
  gebied: GEBIED,
};
const uit = b.uit(meta);
fs.mkdirSync(path.dirname(UIT), { recursive: true });
const json = JSON.stringify(uit);
fs.writeFileSync(UIT, json);
const gz = zlib.gzipSync(json, { level: 9 });
console.log(`geschreven: ${UIT} ${(json.length / 1024).toFixed(0)} kB, .gz ${(gz.length / 1024).toFixed(0)} kB; haltes ${uit.haltes.length}, lijnen ${uit.lijnen.length}, patronen ${uit.patronen.length}, ritten ${DAGSOORTEN.map((d) => `${d} ${uit.ritten[d].length}`).join(' ')}`);
