// Mapillary-borden en -meubilair: mapping, parser, dubbelen, compacte tabel, koppeling met de bordplaatsing, audit en de afgeleide bestanden
// (schema, grootte, geen token, geen auteurs). Met voorbeeldantwoorden (mocks): geen netwerk, geen token.
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { classify, parseFeature, dedupe, recent, monthsSince2000, MAPPING } from './data/mapillary_lib.mjs';
import { buildOutputs } from './data/mapillary_borden.mjs';
import { loadMapillary, packTable, unpackTable, buildIndex, mergeSigns, auditSigns, mergeFurniture, compassToWorld } from '../game/js/mapillarysigns.js';
import { tileBbox, quarter, mapFeaturesIn, createClient } from './lib/mapillary_api.mjs';
import { wgsToWorld } from '../game/js/rdnew.js';
import { gameFile } from './lib/gamedata.mjs';

let n = 0;
const ok = (c, m) => { n++; if (!c) { console.error('MISLUKT: ' + m); process.exit(1); } };
const ROOT = path.join(path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1')), '..');

// --- mapping ---
const cases = { 'regulatory--maximum-speed-limit-30--g1': 'A1-30', 'regulatory--maximum-speed-limit-50--g2': 'A1-50', 'regulatory--no-entry--g1': 'C2', 'regulatory--stop--g1': 'B7',
  'regulatory--yield--g1': 'B6', 'regulatory--priority-road--g1': 'B1', 'information--pedestrians-crossing--g1': 'L2', 'warning--pedestrians-crossing--g1': 'J22', 'warning--traffic-signals--g1': 'J32',
  'regulatory--one-way-left--g1': 'C4-L', 'information--parking--g1': 'E4', 'complementary--except-bicycles--g1': 'OB-uitgezonderd-fiets' };
for (const [v, id] of Object.entries(cases)) ok((classify(v) || {}).id === id, `${v} -> ${id}`);
ok(Object.keys(MAPPING.borden).length >= 60, 'de mapping dekt minstens 60 klassen: ' + Object.keys(MAPPING.borden).length);
ok(classify('object--street-light').kind === 'lantaarnpaal' && classify('object--bench').kind === 'bank' && classify('object--trash-can--x') === null, 'meubilair: lantaarnpaal en bank; onbekend is null');
ok(classify('object--sign--advertisement') === null && classify('object--billboard') === null, 'reclame wordt niet bewaard');
ok(classify('regulatory--maximum-speed-limit-35--g1') === null && classify('regulatory--maximum-speed-limit-100--g1').id === 'A1-100', 'snelheid die de catalogus niet kent valt af');
ok(classify('regulatory--maximum-speed-limit-35--g1', new Set(['A1-30'])) === null, 'validIds filtert ids die de bordcatalogus niet kent');
// de catalogus (branch v077-g-borden) als hij er is: elk doel-id bestaat
const cat = path.join(ROOT, 'game/js/roadsigns/catalog.js');
if (fs.existsSync(cat)) {
  const { SIGN_INDEX } = await import('../game/js/roadsigns/catalog.js');
  const ids = new Set([...Object.values(MAPPING.borden), ...MAPPING.patronen.map((p) => p.id.replace(/\$\d/g, '30'))].filter(Boolean));
  const miss = [...ids].filter((i) => !SIGN_INDEX.has(i) && !/^(A[12]-30|C19-30)/.test(i));
  ok(miss.length === 0, 'alle doel-id\'s staan in roadsigns/catalog.js; ontbreekt: ' + miss.join(','));
}

// --- parser (voorbeeldantwoord van /map_features) ---
const [lon0, lat0] = [6.5665, 53.2194];
const sample = { data: [
  { id: '1', object_value: 'regulatory--maximum-speed-limit-30--g1', object_type: 'traffic_sign', geometry: { type: 'Point', coordinates: [lon0, lat0] }, first_seen_at: '2021-12-23T03:24:54+0000', last_seen_at: '2025-05-10T11:02:17+0000', aligned_direction: 92 },
  { id: '2', object_value: 'regulatory--maximum-speed-limit-30--g1', object_type: 'traffic_sign', geometry: { type: 'Point', coordinates: [lon0 + 0.00002, lat0] }, first_seen_at: '2019-01-01T00:00:00+0000', last_seen_at: '2025-06-01T00:00:00+0000' },
  { id: '3', object_value: 'regulatory--stop--g1', geometry: { type: 'Point', coordinates: [lon0 + 0.001, lat0] }, first_seen_at: '2010-01-01T00:00:00+0000', last_seen_at: '2012-01-01T00:00:00+0000' },
  { id: '4', object_value: 'object--bench', geometry: { type: 'Point', coordinates: [lon0 + 0.002, lat0] }, first_seen_at: '2023-01-01T00:00:00+0000', last_seen_at: '2025-01-01T00:00:00+0000' },
  { id: '5', object_value: 'object--sign--advertisement', geometry: { type: 'Point', coordinates: [lon0, lat0] }, last_seen_at: '2025-01-01T00:00:00+0000' },
  { id: '6', object_value: 'object--bench', geometry: { type: 'Point', coordinates: [0, 0] }, last_seen_at: '2025-01-01T00:00:00+0000' }] };
ok(monthsSince2000('2025-06-01T00:00:00+0000') === 25 * 12 + 5, 'maanden sinds 2000-01');
const now = 26 * 12 + 11;
const out = buildOutputs(sample.data, { nowMonths: now });
ok(out.bord.length === 1 && out.bord[0].id === 'A1-30', 'twee borden binnen 3 m worden een (de verouderde stop valt af): ' + JSON.stringify(out.bord.map((b) => b.id)));
ok(out.bord[0].first === monthsSince2000('2019-01-01T00:00:00Z') && out.bord[0].last === 25 * 12 + 5, 'dubbelen: vroegste eerste en laatste laatst gezien');
ok(out.bord[0].hdg === 92 || out.bord[0].hdg === null, 'heading blijft behouden');
ok(out.meubel.length === 1 && out.meubel[0].id === 'bank', 'meubilair: een bank, reclame en een punt buiten het gebied vallen af');
ok(!recent({ last: 10 }, now, 5) && recent({ last: now - 6 }, now, 5), 'recentheid: laatste 5 jaar');
ok(!JSON.stringify(out).match(/creator|username|sequence|organization/), 'geen bijdragergegevens in de uitvoer');

// --- compacte tabel ---
const rows = [{ rx: 233000.4, ry: 582000.1, id: 'A1-30', hdg: 92, first: 250, last: 300 }, { rx: 233100.2, ry: 582100.9, id: 'C2', hdg: null, first: 1, last: 2 }, { rx: 233000.0, ry: 582050.5, id: 'A1-30', hdg: 358, first: 3, last: 4 }];
const t = packTable(rows, ['A1-30', 'C2']);
const back = unpackTable(t);
ok(t.n === 3 && back.length === 3 && Math.abs(back[0].rx - 233000.0) < 0.06 && back.some((r) => r.id === 'C2' && r.hdg === null), 'pack/unpack rondt op 0,1 m');
ok(back.every((r) => r.hdg === null || r.hdg % 5 === 0), 'heading in stappen van 5 graden');
ok(Math.abs(compassToWorld(0) - -Math.PI / 2) < 1e-9 && Math.abs(compassToWorld(90)) < 1e-9, 'kompas 0 = noord = -y, 90 = oost = +x');

// --- koppeling met de bordplaatsing ---
const [wx, wy] = wgsToWorld(lat0, lon0);
const idxRows = [{ rx: 0, ry: 0, id: 'A1-30', hdg: 90, first: 1, last: 300 }];
const rd = (await import('../game/js/rdnew.js')).worldToRd(wx + 5, wy + 2);
idxRows[0].rx = rd[0]; idxRows[0].ry = rd[1];
idxRows.push({ rx: rd[0] + 500, ry: rd[1], id: 'B6', hdg: null, first: 1, last: 300 });
const index = buildIndex(packTable(idxRows, ['A1-30', 'B6']));
ok(index.n === 2 && Math.abs(index.items[0].x - (wx + 5)) < 0.1, 'buildIndex rekent naar wereldmeters');
const planned = [{ id: 'A1-50', x: wx, y: wy, a: 1 }, { id: 'C2', x: wx + 100, y: wy, a: 0 }];
const m = mergeSigns(planned, index, { r: 12 });
ok(m.matched === 1 && Math.abs(m.signs[0].x - (wx + 5)) < 0.1 && m.signs[0].id === 'A1-50' && m.signs[0].real, 'een echt bord binnen 12 m is leidend voor de plek (de regel houdt de limiet)');
ok(Math.abs(m.signs[0].a - compassToWorld(90)) < 1e-9, 'de echte heading wint');
ok(m.added === 1 && m.signs.some((s) => s.extra && s.id === 'B6'), 'een echt bord zonder beoogde tegenhanger komt als aanvulling');
ok(mergeSigns(planned, index, { r: 12, add: false }).added === 0, 'aanvulling uit te zetten');
const m2 = mergeSigns([{ id: 'A1-30', x: wx - 30, y: wy, a: 0 }], index, { r: 12, add: false });
ok(m2.matched === 0 && m2.signs[0].x === wx - 30, 'buiten 12 m blijft de regelplek');
const au = auditSigns(planned, index, 12);
ok(au.plannedMatched === 1 && au.pctPlanned === 50 && au.realMatched === 1 && au.pctReal === 50, 'audit: percentage beide kanten ' + JSON.stringify(au));
const mf = mergeFurniture([{ k: 'bank', x: wx + 5, y: wy + 2 }], buildIndex(packTable([{ rx: rd[0], ry: rd[1], id: 'bank', hdg: null, first: 1, last: 2 }, { rx: rd[0] + 60, ry: rd[1], id: 'bank', hdg: null, first: 1, last: 2 }], ['bank'])), { bank: 'bank' });
ok(mf.added === 1 && mf.items.length === 2, 'meubilair: dubbel met de gemeentedata valt af, de rest vult aan');
ok(JSON.stringify(mergeSigns(planned, index)) === JSON.stringify(mergeSigns(planned, index)), 'deterministisch');

// --- laden (zoals de browser het doet): gzip via fetch, zonder bestand is er gewoon geen echte data ---
const gz = zlib.gzipSync(Buffer.from(JSON.stringify(packTable(idxRows, ['A1-30', 'B6']))));
const realFetch = globalThis.fetch;
globalThis.fetch = async (u) => (String(u).includes('mapillary_borden') ? new Response(gz, { status: 200 }) : new Response('', { status: 404 }));
const loaded = await loadMapillary('http://x/', 'borden'), none = await loadMapillary('http://x/', 'meubilair');
globalThis.fetch = realFetch;
ok(loaded && loaded.n === 2 && none === null, 'loadMapillary: laadt het .json.gz, geen bestand geeft null');

// --- API-hulp ---
const tiles = tileBbox([6.48, 53.17, 6.66, 53.26], 0.01);
ok(tiles.length === 18 * 9 && tiles.every((b) => (b[2] - b[0]) * (b[3] - b[1]) <= 0.0001 + 1e-9), 'vakken van hoogstens 0,01 graden (0,0001 vierkante graden)');
ok(quarter([0, 0, 2, 2]).length === 4, 'quarter splitst in vieren');
let calls = 0;
const fake = async (u) => { calls++; return { status: 200, ok: true, headers: { get: () => null }, json: async () => ({ data: new Array(calls === 1 ? 5000 : 3).fill({}) }) }; };
const cl = createClient({ token: 'MLY|1|x', fetch: fake, sleep: async () => {} });
const all = await mapFeaturesIn(cl, [6.5, 53.2, 6.51, 53.21], { objectValues: 'x' });
ok(calls === 5 && all.length === 12, 'een vol vak (5000) wordt in vieren gesplitst: ' + calls);
let c500 = 0;
const f500 = async () => { c500++; if (c500 === 1) return { status: 400, ok: false, headers: { get: () => null }, text: async () => '{"error":{"code":100}}' }; return { status: 200, ok: true, headers: { get: () => null }, json: async () => ({ data: [{}] }) }; };
const all2 = await mapFeaturesIn(createClient({ token: 'MLY|1|x', fetch: f500, sleep: async () => {} }), [6.5, 53.2, 6.51, 53.21], { objectValues: 'x' });
ok(all2.length === 4, 'een zwaar vak (400/500) wordt in vieren gesplitst: ' + all2.length);
let sl = 0, st = 0;
const clk = createClient({ token: 'MLY|1|x', fetch: async () => ({ status: ++st < 3 ? 429 : 200, ok: st >= 3, headers: { get: () => null }, json: async () => ({ data: [] }) }), sleep: async (ms) => { sl += ms; }, now: () => 0 });
await clk.getJson('/images?bbox=1');
ok(st === 3 && sl >= 2000 + 4000, 'bij 429 exponentiele backoff (2 s, 4 s): ' + sl);

// --- afgeleide bestanden (als ze er zijn) ---
let total = 0;
for (const f of ['mapillary_borden', 'mapillary_meubilair']) {
  const p = gameFile(`data/${f}.json.gz`);
  if (!fs.existsSync(p)) continue;
  const raw = fs.readFileSync(p); total += raw.length;
  const text = zlib.gunzipSync(raw).toString('utf8'), d = JSON.parse(text);
  ok(d.v === 1 && d.n === d.x.length && d.n === d.y.length && d.n === d.t.length && d.n === d.h.length && d.n === d.f.length && d.n === d.l.length, f + ': kolommen even lang');
  ok(d.t.every((i) => i >= 0 && i < d.kinds.length) && d.h.every((h) => h >= -1 && h < 72), f + ': indexen en headings in bereik');
  ok(!/MLY\||access_token|creator|username|organization/.test(text), f + ': geen token en geen bijdragergegevens');
  ok(!/[A-Za-z0-9+/=]{40,}/.test(JSON.stringify({ ...d, x: 0, y: 0, t: 0, h: 0, f: 0, l: 0 })), f + ': geen lange base64-achtige tekst');
  if (f === 'mapillary_borden' && fs.existsSync(cat)) { const { SIGN_INDEX } = await import('../game/js/roadsigns/catalog.js'); ok(d.kinds.every((k) => SIGN_INDEX.has(k)), f + ': elke klasse is een bordcode van de catalogus'); }
}
ok(total <= 1.5 * 1024 * 1024, `samen hoogstens 1,5 MB gz: ${total}`);
console.log(`mapillary_borden_test: ${n}/${n} ok`);
