// Audit: heeft elke vliegtuigstart genoeg vrije aanloop? (29-11, melding eigenaar over de vliegtuigmissie: "richting op een sloot, je moet
// meer ruimte hebben om op te stijgen"). Voor elke plek waar een vliegtuig van de grond komt (de strook van Roelfien bij Midwolda voor
// M15, de strook bij Eelde, de gemeten velden van game/vliegplekken.json) wordt langs de startkoers gemeten hoe ver het vrij is van
// gebouwen, bomen, torens, molens en water (een sloot telt niet: een wiel rolt eroverheen), tegenover de benodigde afstand van
// game/js/planeclear.js (de echte vliegfysica, rugwind van 7 m/s, maal 1,5).
//   node scripts/world/plane_start_audit.mjs [--strict] [--json]
// Zonder game/world sluit het af met SKIP. Gedeelde lader: exports tileProbe(index, dir) voor de test.
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const imp = (p) => import(pathToFileURL(path.join(ROOT, p)).href);
await imp('scripts/node3d.mjs');
const G = await imp('game/js/gdt.js');
const C = await imp('game/js/planeclear.js');
const { findWorld } = await imp('scripts/lib/worldlocator.mjs');

const inPoly = (x, y, P) => { let c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) if ((P[i][1] > y) !== (P[j][1] > y) && x < ((P[j][0] - P[i][0]) * (y - P[i][1])) / (P[j][1] - P[i][1]) + P[i][0]) c = !c; return c; };
const bounds = (P) => { let a = Infinity, b = Infinity, c = -Infinity, d = -Infinity; for (const p of P) { if (p[0] < a) a = p[0]; if (p[0] > c) c = p[0]; if (p[1] < b) b = p[1]; if (p[1] > d) d = p[1]; } return [a, b, c, d]; };
const TOREN = { mill: 28, tower: 45, watertower: 38, church: 32, silo: 25, factory: 25, chapel: 18, castle: 25, lighthouse: 30 };

// De tegels rond een punt als probe(x, y) -> { gebouw, boom, mast, water, sloot } (planeclear.js scanRun).
export function tileProbe(worldDir, cx, cy, r) {
  const index = JSON.parse(fs.readFileSync(path.join(worldDir, 'index-provincie.json'), 'utf8'));
  const fds = new Map();
  const load = (k) => {
    const t = index.tiles[k], f = index.packs[t.pack].file;
    if (!fds.has(f)) fds.set(f, fs.openSync(path.join(worldDir, f), 'r'));
    const buf = Buffer.alloc(t.len);
    fs.readSync(fds.get(f), buf, 0, t.len, t.off);
    return G.decodeBlob(new Uint8Array(zlib.inflateRawSync(buf)));
  };
  const gebouwen = [], water = [], bomen = [], masten = [];
  const CEL = 100, cel = new Map();
  const put = (kind, o, x0, y0, x1, y1) => {
    for (let gx = Math.floor(x0 / CEL); gx <= Math.floor(x1 / CEL); gx++) for (let gy = Math.floor(y0 / CEL); gy <= Math.floor(y1 / CEL); gy++) {
      const k = gx + ',' + gy; if (!cel.has(k)) cel.set(k, []); cel.get(k).push([kind, o]);
    }
  };
  for (const k of Object.keys(index.tiles)) {
    const t = index.tiles[k];
    if (!t.n) continue;
    const [ox, oy] = G.tileOrigin(t.i, t.j);
    if (ox + index.tileM < cx - r || ox > cx + r || oy + index.tileM < cy - r || oy > cy + r) continue;
    const blob = load(k);
    for (const s of blob.sections) {
      if (s.type === G.SECTION.BUILDINGS) for (const b of s.rows) { if (!b.pts || b.pts.length < 3) continue; const bb = bounds(b.pts); const o = { pts: b.pts, b: bb, h: Number.isFinite(b.hm) ? b.hm : (b.h || 3) * 3.1 }; gebouwen.push(o); put('g', o, ...bb); }
      else if (s.type === G.SECTION.WATER) for (const w of s.rows) { if (!w.pts || w.pts.length < 3) continue; const bb = bounds(w.pts); const o = { pts: w.pts, b: bb, sloot: w.kind === 'sloot' }; water.push(o); put('w', o, ...bb); }
      else if (s.type === G.SECTION.TREES) for (const tr of s.rows) for (const p of tr.p || []) { const o = { x: p[0], y: p[1], h: (tr.h || 80) / 10 }; bomen.push(o); put('b', o, o.x - 3, o.y - 3, o.x + 3, o.y + 3); }
    }
  }
  const kits = JSON.parse(fs.readFileSync(path.join(ROOT, 'game/landmarkkits.json'), 'utf8')).items;
  for (const it of kits) if (TOREN[it.k] && Number.isFinite(it.x) && Math.hypot(it.x - cx, it.y - cy) < r) { const o = { x: it.x, y: it.y, h: TOREN[it.k] }; masten.push(o); put('m', o, o.x - 6, o.y - 6, o.x + 6, o.y + 6); }
  const probe = (x, y) => {
    const out = { gebouw: 0, boom: 0, mast: 0, water: false, sloot: false };
    for (const [kind, o] of cel.get(Math.floor(x / CEL) + ',' + Math.floor(y / CEL)) || []) {
      if (kind === 'g') { if (x >= o.b[0] && x <= o.b[2] && y >= o.b[1] && y <= o.b[3] && inPoly(x, y, o.pts)) out.gebouw = Math.max(out.gebouw, o.h); }
      else if (kind === 'w') { if (x >= o.b[0] && x <= o.b[2] && y >= o.b[1] && y <= o.b[3] && inPoly(x, y, o.pts)) { if (o.sloot) out.sloot = true; else out.water = true; } }
      else if (kind === 'b') { if (Math.hypot(x - o.x, y - o.y) < 2.5) out.boom = Math.max(out.boom, o.h); }
      else if (kind === 'm') { if (Math.hypot(x - o.x, y - o.y) < 6) out.mast = Math.max(out.mast, o.h); }
    }
    return out;
  };
  return { probe, counts: { gebouwen: gebouwen.length, water: water.length, bomen: bomen.length, masten: masten.length } };
}

// De starts: waar komt een vliegtuig van de grond, met welke koers?
export async function startsOf() {
  const { AIRSTRIP_SPEC } = await imp('game/js/missions_nieuw.js');
  const { makeStrip } = await imp('game/js/planecontrol.js');
  const { veldBaan } = await imp('game/js/arcadeplane.js');
  const plekken = JSON.parse(fs.readFileSync(path.join(ROOT, 'game/vliegplekken.json'), 'utf8'));
  const out = [];
  const m15 = makeStrip(AIRSTRIP_SPEC);
  out.push({ id: 'm15-midwolda', naam: 'M15 strook bij Midwolda', strip: m15, van: m15.point(30), koers: m15.heading });
  const { EELDE_STRIP } = C;
  out.push({ id: 'eelde', naam: 'Eelde (vaste strook)', strip: EELDE_STRIP, van: EELDE_STRIP.point(30), koers: EELDE_STRIP.heading });
  for (const v of plekken.velden || []) {
    const b = veldBaan(v);
    out.push({ id: v.id, naam: 'Veld ' + v.naam, strip: b, van: b.point(10), koers: b.heading });
    out.push({ id: v.id + '-terug', naam: 'Veld ' + v.naam + ' (andersom)', strip: b, van: b.point(b.length - 10), koers: b.heading + Math.PI });
  }
  return out;
}

const hoofd = process.argv[1] && pathToFileURL(path.resolve(process.argv[1])).href === import.meta.url;
if (hoofd) {
  const strict = process.argv.includes('--strict');
  const json = process.argv.includes('--json');
  const dir = findWorld(ROOT);
  if (!dir) { console.log('SKIP geen game/world met de provinciegegevens'); process.exit(0); }
  const need = C.benodigd();
  const rows = [];
  for (const st of await startsOf()) {
    const { probe } = tileProbe(dir, st.van.x, st.van.y, 1400);
    const r = C.scanRun(st.van, st.koers, probe, { lengte: 700 });
    const alle = C.bestRun(st.van, Array.from({ length: 16 }, (_, i) => (i / 16) * Math.PI * 2), probe, { voorkeur: st.koers, lengte: 700 });
    rows.push({ id: st.id, naam: st.naam, koers: Math.round(st.koers * 1000) / 1000, vrij: r.vrij, reden: r.reden, sloten: r.sloten, tekort: r.vrij < need.lengte, beste: { koers: Math.round(alle.koers * 1000) / 1000, vrij: alle.vrij, reden: alle.reden } });
  }
  if (json) console.log(JSON.stringify({ nodig: need.lengte, rows }, null, 1));
  else {
    console.log(`benodigd: ${need.lengte} m (los na ${Math.round(need.los)} m bij rugwind ${C.WIND_MAX} m/s, 15 m hoog na ${Math.round(need.klaar)} m, maal ${C.RUN_MARGE})`);
    for (const r of rows) console.log(`${r.tekort ? 'TEKORT' : 'ok    '} ${r.naam.padEnd(34)} vrij ${String(r.vrij).padStart(4)} m${r.reden ? ' (' + r.reden + ')' : ''}, sloten ${r.sloten}; beste koers ${r.beste.koers} geeft ${r.beste.vrij} m`);
  }
  const tekorten = rows.filter((r) => r.tekort);
  console.log(`${rows.length} starts, ${tekorten.length} met een tekort`);
  if (strict && tekorten.length) process.exit(1);
}
