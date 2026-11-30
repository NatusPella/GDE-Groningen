// Zoekt wegen waar een auto niet langs kan (door een gebouw zonder doorgang, door open water zonder brug, de gevel binnen
// een halve autobreedte van de hartlijn) en die toch voor auto's in het routeernet staan (#1049), en maakt daar de lijst
// game/js/roadclosuresdata.js van. Een weg gaat alleen op de lijst als dat niemand afsluit: een afsluiting splitst het
// open net niet en laat geen woning of belangrijke plek zonder open weg achter.
//   node scripts/world/road_closure_scan.mjs [--r=900] [--write] [--quiet] [--near=x,y] [--spot=naam,x,y ...]
// Zonder --write alleen een tabel. Gebruikt game/world (ook een junction naar een prebuilt wereld); zonder wereld: SKIP.
import fs from 'node:fs';
import '../node3d.mjs';
import { SCAN_SPOTS, SCAN_R } from '../lib/closure_scan_areas.mjs';
const argv = process.argv.slice(2);
const flag = (n) => argv.includes(n);
const arg = (n, d) => { const a = argv.find((x) => x.startsWith(n + '=')); return a ? a.slice(n.length + 1) : d; };
const R = +arg('--r', SCAN_R);
Math.random = (() => { let s = 777; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; })();
await import('../../game/js/player.js');
const { loadGameWorld, loadArea } = await import('../worldload.mjs');
const T = await loadGameWorld();
if (!T) { console.log('SKIP road_closure_scan: geen game/world'); process.exit(0); }
const map = T.world;
const { roadClearance } = await import('../../game/js/vehicle/roadfit.js');
const { roadAllowed } = await import('../../game/js/roadaccess.js');
const { STEPS } = await import('../../game/js/storyarc_nieuw.js');
const { wgsToWorld } = await import('../../game/js/rdnew.js');
const { setClosures } = await import('../../game/js/roadclosures.js');
setClosures([]); // de scan kijkt naar de wereld zoals hij is, zonder de bestaande lijst

const CAR_WID = 1.9;
const SPOTS = [...SCAN_SPOTS];
for (const a of argv.filter((x) => x.startsWith('--spot='))) { const [n, x, y] = a.slice(7).split(','); SPOTS.push([n, +x, +y]); }

const carRoad = (r) => r.cat !== 'foot' && r.cat !== 'cycle' && !r.busOnly && roadAllowed(r, 'auto') !== false;
const flatRoad = (r) => !r.bridge && !r.tunnel && !(r.z && r.z.some((z) => Math.abs(z) > 3));
const len = (p) => { let l = 0; for (let i = 0; i < p.length - 1; i++) l += Math.hypot(p[i + 1][0] - p[i][0], p[i + 1][1] - p[i][1]); return l; };
const nk = (p) => Math.round(p[0] * 2) + ',' + Math.round(p[1] * 2);
const endKey = (r) => nk(r.pts[0]) + '>' + nk(r.pts[r.pts.length - 1]);

// 1. de autowegen van de plekken
const rows = [];
const seenKey = new Set();
for (const [, sx, sy] of SPOTS) {
  await loadArea(T, [sx - R, sy - R, sx + R, sy + R]);
  for (const r of map.roadsNear(sx, sy, R * 1.2)) {
    if (!r.pts || r.pts.length < 2 || !carRoad(r)) continue;
    const k = endKey(r) + ':' + r.pts.length;
    if (seenKey.has(k)) continue;
    seenKey.add(k);
    rows.push(r);
  }
}
if (arg('--near', '')) {
  const [nx, ny] = arg('--near', '').split(',').map(Number);
  await loadArea(T, [nx - 100, ny - 100, nx + 100, ny + 100]);
  for (const r of map.roadsNear(nx, ny, 60)) {
    if (!r.pts || r.pts.length < 2) continue;
    const f = roadClearance(map, r);
    console.log(`${r.name || '-'} ${r.type} cat${r.cat} w${r.width} l${len(r.pts).toFixed(1)} c${f.c.toFixed(2)} wet${f.wet} room${f.endRoom.map((v) => v.toFixed(1))} a${r.pts[0].map((v) => v.toFixed(1))} b${r.pts[r.pts.length - 1].map((v) => v.toFixed(1))}`);
  }
}

// 2. kandidaten
const GEVEL_MAX = CAR_WID / 2; // de gevel binnen een halve autobreedte van de hartlijn: de auto past er niet langs
// een lange weg met een knelpunt blijft open (de rest is gewoon straat); de afsluiting is voor korte stukken
// (een woonstraat die doodloopt is een gewone straat met huizen: die blijft open; de stomp-regel is voor serviceweggetjes en paden)
const MAX_LEN = 100, GEVEL_MAX_LEN = 30, STOMP_MAX_LEN = 60, STOMP_ROOM = 3, STOMP_TYPES = new Set(['service', 'track']);
const cand = [];
for (const r of rows) {
  if (!flatRoad(r)) continue;
  const f = roadClearance(map, r);
  const why = [];
  if (f.c === 0) why.push('gebouw');
  if (f.wet) why.push('water');
  const l = len(r.pts);
  if ((r.width || 0) <= 7.5 && f.c > 0 && f.c < GEVEL_MAX && f.p >= CAR_WID / 2 && l <= GEVEL_MAX_LEN) why.push('gevel');
  // een stomp: een uiteinde zonder aansluiting en minder dan een draaicirkel ruimte tot de dichtstbijzijnde gevel (de auto keert niet, hij schaaft)
  if (STOMP_TYPES.has(r.type) && (r.width || 0) <= 7.5 && l <= STOMP_MAX_LEN && [0, 1].some((e) => f.endRoom[e] < STOMP_ROOM && !rows.some((o) => o !== r && o.pts.some((q) => Math.hypot(q[0] - (e ? r.pts[r.pts.length - 1][0] : r.pts[0][0]), q[1] - (e ? r.pts[r.pts.length - 1][1] : r.pts[0][1])) < 1.5)))) why.push('stomp');
  if (why.length && l <= MAX_LEN) cand.push({ r, why: why.join('+'), l, c: f.c });
}

// 3. het open net en de veiligheidstoets
const keyPts = [];
for (const st of STEPS) if (st.goal && st.goal.type === 'reis' && st.goal.at) { try { keyPts.push({ p: wgsToWorld(st.goal.at[0], st.goal.at[1]), what: 'verhaal ' + st.id }); } catch (e) { /* geen plek */ } }
const closed = new Set();
const open = () => rows.filter((r) => !closed.has(r));
// het aantal samenhangende stukken van het open net (een splitsing, ook via een tussenpunt, laat dit stijgen)
function compCount() {
  const parent = new Map();
  const find = (k) => { let p = parent.get(k); if (p === undefined) { parent.set(k, k); return k; } while (p !== parent.get(p)) { parent.set(p, parent.get(parent.get(p))); p = parent.get(p); } return p; };
  for (const r of open()) for (let i = 0; i < r.pts.length - 1; i++) { const a = find(nk(r.pts[i])), b = find(nk(r.pts[i + 1])); if (a !== b) parent.set(a, b); }
  return new Set([...parent.keys()].map(find)).size;
}
const distToRoad = (x, y, r) => { let best = Infinity; const P = r.pts; for (let i = 0; i < P.length - 1; i++) { const ax = P[i][0], ay = P[i][1], ex = P[i + 1][0] - ax, ey = P[i + 1][1] - ay, L2 = ex * ex + ey * ey; const u = L2 ? Math.max(0, Math.min(1, ((x - ax) * ex + (y - ay) * ey) / L2)) : 0; best = Math.min(best, Math.hypot(ax + ex * u - x, ay + ey * u - y)); } return best; };
const HOUSE = /^(house|detached|semidetached_house|terrace|residential|apartments|dwelling|bungalow|farm|houseboat|train_station|station|transportation|ferry_terminal|hospital|fire_station|police)$/;
function needyOf(c) {
  // wie dichtbij het stuk woont of een plek heeft, heeft nog een open weg binnen 40 m nodig
  const P = c.r.pts;
  const pts = [];
  for (let i = 0; i < P.length - 1; i++) { const n = Math.max(1, Math.ceil(Math.hypot(P[i + 1][0] - P[i][0], P[i + 1][1] - P[i][1]) / 10)); for (let k = 0; k <= n; k++) pts.push([P[i][0] + (P[i + 1][0] - P[i][0]) * k / n, P[i][1] + (P[i + 1][1] - P[i][1]) * k / n]); }
  const needy = [];
  for (const [x, y] of pts) for (const b of map.buildingsNear(x, y, 15)) {
    if (!b.pts || !HOUSE.test(b.type || '')) continue;
    if (distToRoad(b.pts[0][0], b.pts[0][1], c.r) <= 15) needy.push({ x: b.pts[0][0], y: b.pts[0][1], what: b.type });
  }
  for (const k of keyPts) if (distToRoad(k.p[0], k.p[1], c.r) <= 40) needy.push({ x: k.p[0], y: k.p[1], what: k.what });
  return needy;
}
const bbox = new Map(rows.map((r) => [r, [Math.min(...r.pts.map((p) => p[0])), Math.min(...r.pts.map((p) => p[1])), Math.max(...r.pts.map((p) => p[0])), Math.max(...r.pts.map((p) => p[1]))]]));
// heeft deze plek nog een open weg binnen 40 m?
const served = (n) => rows.some((o) => { if (closed.has(o)) return false; const b = bbox.get(o); return n.x >= b[0] - 40 && n.x <= b[2] + 40 && n.y >= b[1] - 40 && n.y <= b[3] + 40 && distToRoad(n.x, n.y, o) <= 40; });
const accepted = [];
const skipped = [];
cand.sort((p, q) => p.l - q.l);
for (const c of cand) {
  const before = compCount();
  closed.add(c.r);
  let why = null;
  if (compCount() > before) why = 'splitst het open net';
  if (!why) {
    c.needy = needyOf(c);
    const bad = c.needy.find((n) => !served(n));
    if (bad) why = 'laat ' + bad.what + ' zonder weg';
    else {
      // ook de plekken bij eerder dichtgezette stukken hebben deze weg misschien nodig
      for (const a of accepted) { const b = a.needy.find((n) => !served(n)); if (b) { why = 'laat ' + b.what + ' bij ' + (a.r.name || 'een eerder stuk') + ' zonder weg'; break; } }
    }
  }
  if (why) { closed.delete(c.r); skipped.push({ ...c, why2: why }); } else accepted.push(c);
}

// 4. afzettingen: bij elk uiteinde dat op een open weg aansluit, een stuk de afgesloten weg in
const slug = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const r1 = (v) => Math.round(v * 100) / 100;
const entries = [];
for (const c of accepted) {
  const P = c.r.pts, L = c.l;
  const bars = [];
  for (const e of [0, 1]) {
    const end = e ? P[P.length - 1] : P[0];
    const joined = open().some((o) => o.pts.some((q) => Math.hypot(q[0] - end[0], q[1] - end[1]) < 1.5));
    if (!joined) continue;
    const w = Math.min(c.r.width || 4, 7);
    const d = Math.min(Math.max(w / 2 + 1, 3.5), L * 0.4);
    let acc = 0, bx = end[0], by = end[1], ang = 0;
    const seq = e ? P.slice().reverse() : P;
    for (let i = 0; i < seq.length - 1; i++) {
      const sl = Math.hypot(seq[i + 1][0] - seq[i][0], seq[i + 1][1] - seq[i][1]);
      if (acc + sl >= d || i === seq.length - 2) { const t = sl ? Math.min(1, (d - acc) / sl) : 0; bx = seq[i][0] + (seq[i + 1][0] - seq[i][0]) * t; by = seq[i][1] + (seq[i + 1][1] - seq[i][1]) * t; ang = Math.atan2(seq[i + 1][1] - seq[i][1], seq[i + 1][0] - seq[i][0]); break; }
      acc += sl;
    }
    bars.push([r1(bx), r1(by), r1(ang), r1(w)]);
  }
  const a = P[0], b = P[P.length - 1];
  entries.push({ id: (slug(c.r.name) || c.r.type || 'weg') + '_' + Math.round(a[0]) + '_' + Math.round(a[1]) + '_' + Math.round(b[0]) + '_' + Math.round(b[1]), name: c.r.name || '', why: c.why, a: [r1(a[0]), r1(a[1])], b: [r1(b[0]), r1(b[1])], bars });
}
console.log(`${rows.length} autowegen, ${cand.length} kandidaten, ${accepted.length} dicht, ${skipped.length} blijven open (veiligheidstoets)`);
if (!flag('--quiet')) {
  for (const c of accepted) console.log(`DICHT  ${c.why.padEnd(7)} ${String(c.r.name || '-').padEnd(26)} ${c.r.type.padEnd(12)} l${c.l.toFixed(1)} c${c.c.toFixed(2)} ${c.r.pts[0].map((v) => v.toFixed(0))}`);
  for (const c of skipped) console.log(`OPEN   ${c.why.padEnd(7)} ${String(c.r.name || '-').padEnd(26)} l${c.l.toFixed(1)} ${c.why2}`);
}
if (flag('--write')) {
  entries.sort((p, q) => (p.id < q.id ? -1 : 1));
  const body = entries.map((e) => `  { id: ${JSON.stringify(e.id)}, name: ${JSON.stringify(e.name)}, why: ${JSON.stringify(e.why)}, a: ${JSON.stringify(e.a)}, b: ${JSON.stringify(e.b)}, bars: ${JSON.stringify(e.bars)} },`).join('\n');
  const f = new URL('../../game/js/roadclosuresdata.js', import.meta.url);
  const head = fs.readFileSync(f, 'utf8').split('export const')[0];
  fs.writeFileSync(f, head + 'export const ROAD_CLOSURES = [\n' + body + '\n];\n');
  console.log('geschreven: game/js/roadclosuresdata.js (' + entries.length + ' regels)');
}
