// Streamingmeting per scenario op de tegellaag (golf 3, F7): wat de speler merkt van het streamen, zonder GPU.
// De echte tegels van schijf, de echte TileStore, TileWorld en streamplanner, een virtuele klok (elk beeld `--frame` ms) en een
// latentiemodel voor lezen en decoderen (de werker); het rijenwerk op de hoofdthread is echte tijd. Zeven scenario's:
//   ring      rechte rit over de zuidelijke ring op topsnelheid (55 m/s)
//   stadin    van het platteland (Zuidbroek) de stad in (33 m/s)
//   vlucht    laag over de stad vliegen (110 m/s, de tegelstraal van flightview.js)
//   trein     Groningen - Delfzijl over het echte spoor (39 m/s, met warmRoute zoals de reisrit)
//   reis      snel reizen: sprong naar Delfzijl achter het laadscherm (laadbudget) tot de aankomstring compleet is
//   save      een save laden in Winschoten: koude start buiten de stad
//   omkeer    heen en weer over 4 km (hysterese: hoe vaak wordt een tegel opnieuw geladen)
// Per scenario: tijd van "gewenst" tot "rijen compleet" per tegel, de afstand van de speler tot de tegel op dat moment, gaten (de speler
// in of bij een tegel zonder botsers), tegelwerk per beeld tegen het toegekende budget, de berichtkosten (het deserialiseren van wat uit
// de decoder-werker komt: valt buiten de klok van follow), piekgeheugen en herladingen.
//   node scripts/perf/streamscenario.mjs <map met world/ of de wereldmap zelf> [--only=ring,vlucht] [--frame=16.7] [--druk=1]
//        [--decoder=clone|delen] [--json=uit.json] [--md] [--runs=1]
// --druk: het deel van hun toekenning dat de andere plannerklassen (gebouwen, wegen, ...) opmaken (1 = alles: het zwaarste geval voor tegels).
// --decoder: clone = de tegel komt in één bericht uit de werker (het gedrag tot en met 0.73, ?perfoff=tegeldelen);
//   delen = in begrensde delen die follow() binnen het tegelbudget trekt (tileparts.js). Elk bericht wordt met v8.serialize en
//   v8.deserialize over de "draad" gestuurd; de tijd van deserialiseren is de berichtkost.
// De uitkomst is een meting, geen test: het script eindigt altijd met 0 (behalve bij een fout in het script zelf).
import '../node3d.mjs';
import fs from 'node:fs';
import path from 'node:path';
import v8 from 'node:v8';

const argv = process.argv.slice(2);
const flag = (k, d) => { const a = argv.find((v) => v.startsWith(`--${k}=`)); return a ? a.slice(k.length + 3) : d; };
const has = (k) => argv.includes(`--${k}`);
let dir = path.resolve(argv.find((a) => !a.startsWith('--')) || process.env.GAME_WORLD || 'game/world');
if (!fs.existsSync(path.join(dir, 'index.json')) && fs.existsSync(path.join(dir, 'world', 'index.json'))) dir = path.join(dir, 'world');
if (!fs.existsSync(path.join(dir, 'index.json')) || !fs.existsSync(path.join(dir, 'index-provincie.json'))) { console.log(`SKIP streamscenario: geen wereld met provincie in ${dir} (geef de map mee of zet GAME_WORLD)`); process.exit(0); }
const FRAME = Number(flag('frame', 16.7)), DRUK = Number(flag('druk', 1)), DECODER = flag('decoder', 'delen'), RUNS = Math.max(1, Number(flag('runs', 1)));
const ONLY = flag('only', '') ? flag('only', '').split(',') : null;
const READ_MS = Number(flag('lees', 6));               // een bereikverzoek op een lokale schijf of gde://
const DECODE_MS_PER_MB = Number(flag('decodeer', 90)); // inflate + decoderen in de werker, per MB ruwe bytes (gemeten in node: 23 ms voor 0,23 MB)
const WIRE_MS = 0.3;                                   // een bericht tussen werker en hoofdthread

const TW = await import('../../game/js/tileworld.js');
const { TILE_M, tileOrigin, SECTION } = await import('../../game/js/gdt.js');
const { createFramePlanner } = await import('../../game/js/streamplanner.js');
const { tileFocus } = await import('../../game/js/tilefocus.js');
const { flightPrefetchRadius } = await import('../../game/js/flightview.js');
const { decodeCompressed } = await import('../../game/js/tilestore.js');
const P = await import('../../game/js/tileparts.js');
const ASIDE = [SECTION.BUILDINGS, SECTION.ROADS, SECTION.WATER, SECTION.GREEN, SECTION.TREES, SECTION.RAILS, SECTION.CANOPIES, SECTION.PASSAGES, SECTION.FURNITURE, SECTION.PARCELS];

const G = JSON.parse(fs.readFileSync(path.join(dir, 'index-provincie.json'), 'utf8')).global;
const place = (n) => { const q = G.places.find((x) => x.name === n) || G.stations.find((x) => x.name === n || x.key === n); if (!q) throw new Error('geen plaats ' + n); return [q.x, q.y]; };
const [gx, gy] = place('Groningen');

function polyline(pts) {
  const acc = [0];
  for (let i = 1; i < pts.length; i++) acc.push(acc[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  const len = acc[acc.length - 1];
  return { len, at(s) { s = Math.max(0, Math.min(len, s)); let i = 1; while (i < acc.length - 1 && acc[i] < s) i++; const t = (s - acc[i - 1]) / ((acc[i] - acc[i - 1]) || 1); return [pts[i - 1][0] + (pts[i][0] - pts[i - 1][0]) * t, pts[i - 1][1] + (pts[i][1] - pts[i - 1][1]) * t]; } };
}
const rail = (G.routes || []).find((r) => r.id === 'spoor-delfzijl');
const hz = place('Hoogezand');
const SCENARIOS = {
  ring: { titel: 'ring, 55 m/s', start: [gx - 6000, gy + 1900], path: polyline([[gx - 6000, gy + 1900], [gx + 7000, gy + 1900]]), speed: 55 },
  stadin: { titel: 'platteland naar stad, 33 m/s', start: place('Zuidbroek'), path: polyline([place('Zuidbroek'), hz, [gx + 3000, gy + 1900], [gx, gy]]), speed: 33 },
  vlucht: { titel: 'laag vliegen, 110 m/s', start: place('Eelde'), path: polyline([place('Eelde'), [gx, gy], place('Appingedam'), place('Delfzijl')]), speed: 110, flight: { viewDist: 700, reach: 900 } },
  trein: { titel: 'trein Groningen - Delfzijl, 39 m/s', start: rail ? rail.pts[0] : [gx, gy], path: polyline(rail ? rail.pts : [[gx, gy], place('Delfzijl')]), speed: 39, warmRoute: true, maxS: 16000 },
  reis: { titel: 'snel reizen naar Delfzijl', start: [gx, gy], jumpTo: place('Delfzijl'), loading: true },
  save: { titel: 'save laden in Winschoten', start: place('Winschoten'), cold: true, loading: true },
  omkeer: { titel: 'omkeren, 4 km heen en weer (3x), 33 m/s', start: hz, path: polyline(Array.from({ length: 7 }, (_, k) => (k % 2 ? [hz[0] + 4000, hz[1]] : hz))), speed: 33 },
};

const q = (a, p) => { if (!a.length) return 0; const b = [...a].sort((x, y) => x - y); return b[Math.min(b.length - 1, Math.floor(b.length * p))]; };
const r1 = (v) => +(+v).toFixed(1), r2 = (v) => +(+v).toFixed(2);
const sum = (a) => a.reduce((x, y) => x + y, 0);
const tileRectDist = (i, j, x, y) => { const [ox, oy] = tileOrigin(i, j); const dx = Math.max(ox - x, 0, x - ox - TILE_M), dy = Math.max(oy - y, 0, y - oy - TILE_M); return Math.hypot(dx, dy); };

async function runScenario(naam, sc) {
  let clock = 0;
  const due = []; // { at, fn }: het latentiemodel van lezen, decoderen en berichten
  const later = (ms) => new Promise((res) => due.push({ at: clock + ms, fn: res }));
  const source = {
    async read(file, off, len) { if (!boot) await later(READ_MS); const fd = fs.openSync(path.join(dir, file), 'r'); const b = new Uint8Array(len); fs.readSync(fd, b, 0, len, off); fs.closeSync(fd); return b; },
    async readAll(file) { return new Uint8Array(fs.readFileSync(path.join(dir, file))); },
  };
  var boot = true; let measuring = false, msgNow = 0;
  const msgCost = []; // ms per bericht op de hoofdthread
  // de draad van werker naar hoofdthread: serialiseren (werker), reistijd, deserialiseren (hoofdthread, gemeten)
  const naarMain = (msg, neem) => { const ser = v8.serialize(msg); later(WIRE_MS).then(() => { const t = performance.now(); const m = v8.deserialize(ser); const ms = performance.now() - t; if (measuring) { msgCost.push(ms); msgNow += ms; } neem(m); }); };
  const wachtend = new Map(); // id -> resolve
  let nextId = 1;
  const flow = DECODER === 'delen' ? P.createPartFlow({ now: () => clock, onTile: (id, tile) => { const r = wachtend.get(id); wachtend.delete(id); if (r) r(tile); }, setTimer: (fn, ms) => { const t = { dood: false }; later(ms).then(() => { if (!t.dood) fn(); }); return t; }, clearTimer: (t) => { if (t) t.dood = true; } }) : null;
  const neem = (m) => { if (flow && flow.message(m.id, m)) return; const r = wachtend.get(m.id); wachtend.delete(m.id); if (r) r(m.tile); };
  const server = P.createPartServer((msg) => naarMain(msg, neem));
  const decode = async (bytes, meta, entry) => {
    const tile = await decodeCompressed(bytes, ASIDE, TW.GAME_SKIP_SECTIONS);
    if (boot) return tile;
    await later(1 + DECODE_MS_PER_MB * ((meta && meta.raw) || bytes.length) / 1e6);
    const id = nextId++;
    return new Promise((resolve) => {
      wachtend.set(id, resolve);
      if (flow) { flow.expect(id, { post: (m) => later(WIRE_MS).then(() => server.message(m)), prio: entry ? () => entry.priority : null }); server.job(id, tile); } else naarMain({ id, tile }, neem);
    });
  };
  if (flow) decode.pump = (ms, rw) => flow.pump(ms, rw);
  const { world, store } = await TW.loadTileWorld('world/', { source, pool: false, decode, now: () => clock, extra: [{ name: 'index-provincie.json' }, { name: 'index-corridor.json' }] });
  boot = false;
  const planner = createFramePlanner();
  const tick = async () => {
    clock += FRAME;
    for (let k = 0; k < 5; k++) {
      const now = due.filter((d) => d.at <= clock);
      if (now.length) { for (const d of now) due.splice(due.indexOf(d), 1); for (const d of now) d.fn(); }
      await new Promise((r) => setImmediate(r));
    }
  };

  const T = new Map(); // tegelsleutel -> { wanted, ready, done, distDone, loads }
  const rec = (k) => { let t = T.get(k); if (!t) { t = { wanted: null, ready: null, done: null, distDone: null, loads: 0 }; T.set(k, t); } return t; };
  const rowsDone = (k) => { const m = store.index.tiles[k]; return store.ready(k) && world.tileRowsDone(m.i, m.j); };
  store.on('tile', (tile, key) => { if (!measuring) return; const t = rec(key); t.loads++; t.ready = clock; t.done = null; });
  store.on('drop', (key) => { const t = T.get(key); if (t && measuring) t.wanted = null; });
  const origPrefetch = store.prefetch.bind(store);
  store.prefetch = (x, y, o) => { const want = origPrefetch(x, y, o); if (measuring) for (const k of want.keys()) { const t = rec(k); if (t.wanted === null && !rowsDone(k)) t.wanted = clock; } return want; };

  const F = { n: 0, grant: [], spent: [], over: [], msg: [], total: [] };
  const gaps = { in0: 0, in0Run: 0, in0MaxRun: 0, in150: 0, in700: 0, minDistLate: Infinity };
  const lat = [], rowsLat = [], dist = [];
  let peakRaw = 0, peakTiles = 0, bootUntil = -1;
  const state = {};

  async function frame(x, y, { flight = null, loading = false } = {}) {
    await tick();
    const tf = tileFocus({ x, y }, null, state, FRAME / 1000);
    if (flight) Object.assign(tf.opts, { radius: flightPrefetchRadius(flight.viewDist, flight.reach), ahead: 14 });
    if (tf.opts.vx === undefined) bootUntil = clock + 1500;
    planner.openFrame({ frameMs: FRAME, boost: clock < bootUntil, loading, covered: loading, pressure: DRUK > 0 ? 0.5 : 0 });
    const g = planner.grant('tile', loading ? 12 * planner.coverScale : 3);
    const t0 = performance.now();
    world.follow(tf.x, tf.y, tf.opts, g);
    const spent = performance.now() - t0;
    planner.spend('tile', spent + (world.partMs || 0));
    // de andere klassen maken (een deel van) hun toekenning op, zoals in een wijk die nog gebouwd wordt
    if (DRUK > 0) for (const [cls, want] of [['building', 4], ['road', 2.5], ['ground', 3], ['far', 2.5], ['actors', 3]]) { const gg = planner.grant(cls, want); planner.spend(cls, gg * DRUK); }
    const msg = msgNow; msgNow = 0;
    if (!measuring) return;
    F.n++; F.grant.push(g); F.spent.push(spent); F.msg.push(msg); F.total.push(spent + msg); F.over.push(Math.max(0, spent + msg - g));
    for (const [k, t] of T) if (t.ready !== null && t.done === null && rowsDone(k)) { t.done = clock; const m = store.index.tiles[k]; t.distDone = tileRectDist(m.i, m.j, x, y); if (t.wanted !== null) { lat.push(t.done - t.wanted); dist.push(t.distDone); } rowsLat.push(t.done - t.ready); }
    let own = false;
    for (const k of store.keysAround(x, y, 700)) {
      if (rowsDone(k)) continue;
      const m = store.index.tiles[k], d = tileRectDist(m.i, m.j, x, y);
      if (d > 700) continue;
      gaps.in700++;
      gaps.minDistLate = Math.min(gaps.minDistLate, d);
      if (d <= 150) gaps.in150++;
      if (d <= 0) own = true;
    }
    if (own) { gaps.in0++; gaps.in0Run++; gaps.in0MaxRun = Math.max(gaps.in0MaxRun, gaps.in0Run); } else gaps.in0Run = 0;
    peakRaw = Math.max(peakRaw, store.residentBytes); peakTiles = Math.max(peakTiles, store.residentKeys.length);
  }

  // de aanloop: de wereld rond de start staat er (zoals na het laadscherm van het spel)
  const [sx, sy] = sc.start;
  if (!sc.cold) for (let k = 0; k < 3000; k++) { await frame(sx, sy, { loading: true }); if (k > 30 && !store.loading && !world.tileQueue.items.length && !(flow && flow.open)) break; }
  measuring = true;
  const loads0 = store.stats.loads, ev0 = store.stats.evictions;
  const arrival = {};
  const ringDone = (x, y, r) => store.keysAround(x, y, r).every((k) => tileRectDist(store.index.tiles[k].i, store.index.tiles[k].j, x, y) > r || rowsDone(k));
  const tStart = clock;
  if (sc.path) {
    const len = Math.min(sc.path.len, sc.maxS || Infinity);
    if (sc.warmRoute && world.warmRoute) { const pts = []; for (let s = 0; s <= len; s += 100) pts.push(sc.path.at(s)); world.warmRoute(pts, { token: 'reis' }); }
    for (let s = 0; s < len; s += sc.speed * FRAME / 1000) { const [x, y] = sc.path.at(s); await frame(x, y, { flight: sc.flight }); }
  } else {
    // een sprong of een koude start: het laadscherm staat ervoor tot de ring van 1000 m compleet is (hoogstens 60 s)
    const [x, y] = sc.jumpTo || sc.start;
    for (let k = 0; k < 60000 / FRAME; k++) {
      await frame(x, y, { loading: sc.loading && arrival.r1000 === undefined });
      for (const r of [300, 1000, 1500]) if (arrival['r' + r] === undefined && k > 1 && ringDone(x, y, r)) arrival['r' + r] = Math.round(clock - tStart);
      if (arrival.r1500 !== undefined && !store.loading && !world.tileQueue.items.length) break;
    }
  }
  const reloads = [...T.values()].reduce((s, t) => s + Math.max(0, t.loads - 1), 0);
  const ms3 = (a) => ({ p50: Math.round(q(a, 0.5)), p95: Math.round(q(a, 0.95)), max: Math.round(q(a, 1)) });
  return {
    scenario: naam, titel: sc.titel, frameMs: FRAME, decoder: DECODER, frames: F.n, seconden: r1((clock - tStart) / 1000),
    tegels: { compleet: lat.length, compleetMs: ms3(lat), vanBinnenTotRijenMs: ms3(rowsLat), afstandBijCompleetM: { min: Math.round(dist.length ? Math.min(...dist) : 0), p5: Math.round(q(dist, 0.05)), p50: Math.round(q(dist, 0.5)) } },
    gaten: { beeldenInTegelZonderBotsers: gaps.in0, langsteMs: Math.round(gaps.in0MaxRun * FRAME), tegelbeeldenBinnen150m: gaps.in150, tegelbeeldenBinnen700m: gaps.in700, dichtsteLateTegelM: gaps.minDistLate === Infinity ? null : Math.round(gaps.minDistLate) },
    budget: { toegekendMsGem: r2(sum(F.grant) / (F.n || 1)), rijenMsGem: r2(sum(F.spent) / (F.n || 1)), rijenP95: r2(q(F.spent, 0.95)), rijenMax: r1(q(F.spent, 1)) },
    berichten: { aantal: msgCost.length, msP50: r2(q(msgCost, 0.5)), msP95: r2(q(msgCost, 0.95)), msMax: r1(q(msgCost, 1)), msTotaal: r1(sum(msgCost)), ergsteBeeldMs: r1(q(F.msg, 1)), beeldenBoven4: F.msg.filter((v) => v > 4).length, beeldenBoven8: F.msg.filter((v) => v > 8).length, beeldenBoven16: F.msg.filter((v) => v > 16.3).length, beeldenBoven33: F.msg.filter((v) => v > 33.3).length },
    samen: { msGem: r2(sum(F.total) / (F.n || 1)), p95: r2(q(F.total, 0.95)), p99: r2(q(F.total, 0.99)), ergsteBeeldMs: r1(q(F.total, 1)), beeldenBoven4: F.total.filter((v) => v > 4).length, beeldenBoven8: F.total.filter((v) => v > 8).length, beeldenBoven16: F.total.filter((v) => v > 16.3).length, beeldenBoven33: F.total.filter((v) => v > 33.3).length, bovenBudgetMsTotaal: r1(sum(F.over)) },
    geheugen: { piekTegels: peakTiles, piekRuwMB: r1(peakRaw / 1e6), heapSchattingMB: Math.round(peakRaw * 26 / 1e6), geladen: store.stats.loads - loads0, verwijderd: store.stats.evictions - ev0, herladen: reloads },
    aankomst: arrival,
  };
}

const out = [];
for (const [naam, sc] of Object.entries(SCENARIOS)) {
  if (ONLY && !ONLY.includes(naam)) continue;
  for (let r = 0; r < RUNS; r++) {
    const t0 = Date.now();
    const res = await runScenario(naam, sc);
    res.run = r; res.wandklokS = r1((Date.now() - t0) / 1000);
    out.push(res);
    console.log(`\n== ${naam} (${sc.titel}; beeld ${FRAME} ms, decoder ${DECODER}, druk ${DRUK}, run ${r + 1}/${RUNS}; ${res.seconden} s spel, ${res.wandklokS} s wandklok)`);
    for (const k of ['tegels', 'gaten', 'budget', 'berichten', 'samen', 'geheugen', 'aankomst']) console.log(`  ${k}: ${JSON.stringify(res[k])}`);
  }
}
if (flag('json', '')) { fs.mkdirSync(path.dirname(path.resolve(flag('json'))), { recursive: true }); fs.writeFileSync(flag('json'), JSON.stringify({ frameMs: FRAME, decoder: DECODER, druk: DRUK, runs: out }, null, 1)); }
if (has('md')) {
  console.log('\n| scenario | tegel compleet p50 / p95 / max (ms) | dichtste afstand bij compleet (m) | beelden in tegel zonder botsers | bericht p95 / max (ms) | ergste beeld, rijen plus berichten (ms) | beelden > 8 / > 16 / > 33 ms | piek tegels / ruw MB | herladen | aankomst 300 / 1000 / 1500 m (ms) |');
  console.log('|---|---|---:|---:|---|---:|---|---|---:|---|');
  for (const r of out) console.log(`| ${r.scenario} | ${r.tegels.compleetMs.p50} / ${r.tegels.compleetMs.p95} / ${r.tegels.compleetMs.max} | ${r.tegels.afstandBijCompleetM.min} | ${r.gaten.beeldenInTegelZonderBotsers} | ${r.berichten.msP95} / ${r.berichten.msMax} | ${r.samen.ergsteBeeldMs} | ${r.samen.beeldenBoven8} / ${r.samen.beeldenBoven16} / ${r.samen.beeldenBoven33} | ${r.geheugen.piekTegels} / ${r.geheugen.piekRuwMB} | ${r.geheugen.herladen} | ${r.aankomst.r300 ?? '-'} / ${r.aankomst.r1000 ?? '-'} / ${r.aankomst.r1500 ?? '-'} |`);
}
process.exit(0);
