// Wegen volgens de echte wereld (#1460, docs/WEGEN-REALISME.md): een audit zonder beeld op een gebouwde wereld (alleen lezen).
//
//   node scripts/world/wegen_realisme_audit.mjs [--world=<game/world>] [--src=<data/cache/province>] [--json=<uit.json>] [--strict]
//
// Wat hij meet (alle getallen per wereldindex: stad = index.json, provincie = index-provincie.json):
//   bron       per autoweg met een OSM-id: eenrichting, rijstroken en maximumsnelheid gelijk aan de bron (de OSM-extract)
//   limiet     aandeel autowegen met een eigen limiet (vmax), met een bebouwde kom (kom), met een wegdek uit OSM (surf)
//   pijlen     turn:lanes: aantal pijlen per richting = aantal rijstroken (de markering tekent een pijl per strook)
//   zebra      voetpad-over-rijbaan-punten: hoeveel krijgen een zebra met de nieuwe regel (alleen op een gemapte oversteek) en
//              hoeveel daarvan staan echt op een gemapte oversteek (moet 100 % zijn)
//   overweg    per overweg: hoogteverschil weg en spoor op het kruispunt (< 3 cm), en hoeveel OSM-overwegen de wereld mist
//   brug       per brugeinde: hoogteverschil met de weg die erop aansluit (< 5 cm); doorrijhoogte onder een wegbrug
//              (>= roadrules.js clearanceNeeded: 4,2 m, snelweg 4,6 m, fietspad 2,5 m, of de echte maxheight)
//   breedte    stadstraten zonder trottoir in OSM (steeg, woonerf, voetgangersgebied): de vrije ruimte tussen de gevels tegenover
//              de getekende breedte (Weeshuisgang)
// --strict laat hem falen op de harde regels (zebra niet op een oversteek, overweg >= 3 cm, aansluiting >= 5 cm). De rest is
// een meting: hij zegt hoe ver de wereld van de bron is, en na een nieuwe wereldbouw hoort `bron.limiet` te stijgen.
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import * as G from '../../game/js/gdt.js';
import { parseMaxspeed, roadLimitKmh, clearanceNeeded } from '../../game/js/roadrules.js';
import '../node3d.mjs'; // (roadsurface.js laadt three van de CDN: de lader van de tests)
import { SpatialGrid } from '../../game/js/spatialgrid.js';
const { mappedCrossingIn } = await import('../../game/js/roadsurface.js');

const args = Object.fromEntries(process.argv.slice(2).map((a) => { const m = /^--([^=]+)(?:=(.*))?$/.exec(a); return m ? [m[1], m[2] ?? true] : [a, true]; }));
const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1')), '..', '..');
const WORLD = args.world || process.env.GAME_WORLD || path.join(ROOT, 'game', 'world');
const SRC = args.src || path.join(ROOT, 'data', 'cache', 'province');
const CAR = new Set(['major', 'normal', 'minor']);
const pct = (a, b) => (b ? Math.round((1000 * a) / b) / 10 : null);

// ------------------------------------------------------------------ lezen

function readIndex(file) {
  const index = JSON.parse(fs.readFileSync(path.join(WORLD, file), 'utf8'));
  const fds = new Map();
  const blobOf = (t) => {
    const f = index.packs[t.pack].file;
    if (!fds.has(f)) fds.set(f, fs.openSync(path.join(WORLD, f), 'r'));
    const buf = Buffer.alloc(t.len);
    fs.readSync(fds.get(f), buf, 0, t.len, t.off);
    return G.decodeBlob(new Uint8Array(zlib.inflateRawSync(buf)));
  };
  const roads = new Map(), rails = new Map(), furniture = [], buildings = [];
  let meta = {};
  for (const k of Object.keys(index.tiles)) {
    const blob = blobOf(index.tiles[k]);
    const heights = new Map();
    for (const s of blob.sections) if (s.type === G.SECTION.HEIGHTS) for (const h of s.rows) heights.set(h.gid, h);
    for (const s of blob.sections) {
      if (s.type === G.SECTION.ROADS) for (const r of s.rows) {
        if (!r.pts || r.pts.length < 2 || roads.has(r.gid)) continue;
        const h = heights.get(r.gid);
        roads.set(r.gid, h && h.z ? { ...r, z: h.z } : r);
      } else if (s.type === G.SECTION.RAILS) for (const r of s.rows) { if (!rails.has(r.gid)) rails.set(r.gid, r); }
      else if (s.type === G.SECTION.FURNITURE) for (const f of s.rows) furniture.push(f);
      else if (s.type === G.SECTION.BUILDINGS) for (const b of s.rows) buildings.push(b);
    }
  }
  if (index.global && Number.isFinite(index.global.len)) {
    const g = index.global;
    const file = (index.packs[g.pack] && index.packs[g.pack].file) || fs.readdirSync(WORLD).find((f) => f.startsWith('global'));
    if (file) {
      const fd = fs.openSync(path.join(WORLD, file), 'r');
      const buf = Buffer.alloc(g.len);
      fs.readSync(fd, buf, 0, g.len, g.off);
      fs.closeSync(fd);
      for (const s of G.decodeBlob(new Uint8Array(zlib.inflateRawSync(buf))).sections) if (s.json) meta = { ...meta, ...s.json };
    }
  }
  // the province's level crossings live in its land file (build_province.mjs, #1712), not in a global pack
  const landFile = index.global && index.global.landFile;
  if (landFile && fs.existsSync(path.join(WORLD, landFile))) {
    const land = JSON.parse(fs.readFileSync(path.join(WORLD, landFile), 'utf8'));
    if (land.levelCrossings) meta = { ...meta, levelCrossings: (meta.levelCrossings || []).concat(land.levelCrossings) };
  }
  for (const fd of fds.values()) fs.closeSync(fd);
  return { roads: [...roads.values()], rails: [...rails.values()], furniture, buildings, meta };
}

function readSource() {
  if (!fs.existsSync(SRC)) return null;
  const ways = new Map();
  const crossings = [];
  for (const f of fs.readdirSync(SRC)) {
    if (!/^c-?\d+_-?\d+\.json\.gz$/.test(f)) continue;
    const j = JSON.parse(zlib.gunzipSync(fs.readFileSync(path.join(SRC, f))));
    for (const e of j.elements || []) {
      const t = e.tags || {};
      if (e.type === 'way' && t.highway) ways.set(e.id, t);
      else if (e.type === 'node' && t.railway === 'level_crossing') crossings.push(e.id);
    }
  }
  return { ways, levelCrossings: new Set(crossings).size };
}

// ------------------------------------------------------------------ meetkunde

const segDist = (px, py, a, b) => {
  const dx = b[0] - a[0], dy = b[1] - a[1], l2 = dx * dx + dy * dy || 1;
  const t = Math.max(0, Math.min(1, ((px - a[0]) * dx + (py - a[1]) * dy) / l2));
  return [Math.hypot(px - (a[0] + dx * t), py - (a[1] + dy * t)), t];
};
// de hoogte van een weg of spoor op het punt van de lijn dichtst bij (x, y): [afstand, z]
function zAt(row, x, y) {
  let best = [Infinity, 0];
  for (let i = 0; i < row.pts.length - 1; i++) {
    const [d, t] = segDist(x, y, row.pts[i], row.pts[i + 1]);
    if (d < best[0]) best = [d, row.z ? row.z[i] + (row.z[i + 1] - row.z[i]) * t : 0];
  }
  return best;
}
function segX(a, b, c, d) {
  const r = (b[0] - a[0]) * (d[1] - c[1]) - (b[1] - a[1]) * (d[0] - c[0]);
  if (Math.abs(r) < 1e-9) return null;
  const t = ((c[0] - a[0]) * (d[1] - c[1]) - (c[1] - a[1]) * (d[0] - c[0])) / r;
  const u = ((c[0] - a[0]) * (b[1] - a[1]) - (c[1] - a[1]) * (b[0] - a[0])) / r;
  return t > 0.01 && t < 0.99 && u > 0.01 && u < 0.99 ? [t, u] : null;
}
const key = (p) => Math.round(p[0] * 100) + ',' + Math.round(p[1] * 100);
const boundsOf = (pts) => {
  let a = Infinity, b = Infinity, c = -Infinity, d = -Infinity;
  for (const p of pts) { a = Math.min(a, p[0]); b = Math.min(b, p[1]); c = Math.max(c, p[0]); d = Math.max(d, p[1]); }
  return [a, b, c, d];
};

// ------------------------------------------------------------------ de metingen

function isOnewaySrc(t) {
  return t.junction === 'roundabout' || ['yes', '1', 'true'].includes(t.oneway) || ((t.highway === 'motorway' || t.highway === 'motorway_link') && t.oneway !== 'no');
}

function auditSource(roads, src) {
  const out = { wegen: 0, metBron: 0, eenrichting: { gelijk: 0, n: 0 }, stroken: { gelijk: 0, n: 0 }, limiet: { gelijk: 0, n: 0, ontbreekt: 0 } };
  for (const r of roads) {
    if (!CAR.has(r.cat)) continue;
    out.wegen++;
    const t = src && r.osm !== undefined ? src.ways.get(r.osm) : null;
    if (!t) continue;
    out.metBron++;
    // (een weg met oneway=-1 is in de wereld omgedraaid: die telt als eenrichting)
    out.eenrichting.n++;
    if (!!r.oneway === (isOnewaySrc(t) || t.oneway === '-1')) out.eenrichting.gelijk++;
    const lanes = parseInt(t.lanes, 10);
    if (Number.isFinite(lanes) && r.lanes !== undefined) { out.stroken.n++; if (lanes === r.lanes) out.stroken.gelijk++; }
    const v = parseMaxspeed(t.maxspeed);
    if (v) { out.limiet.n++; if (r.vmax === v) out.limiet.gelijk++; else if (r.vmax === undefined) out.limiet.ontbreekt++; }
  }
  for (const k of ['eenrichting', 'stroken', 'limiet']) out[k].aandeel = pct(out[k].gelijk, out[k].n);
  return out;
}

function auditFields(roads) {
  const car = roads.filter((r) => CAR.has(r.cat));
  const n = (f) => car.filter(f).length;
  const lim = new Map();
  for (const r of car) { const k = roadLimitKmh(r); lim.set(k, (lim.get(k) || 0) + 1); }
  return {
    autowegen: car.length,
    metLimiet: pct(n((r) => r.vmax || r.vmaxF || r.vmaxB), car.length),
    metKom: pct(n((r) => r.kom === 0 || r.kom === 1), car.length),
    metWegdek: pct(n((r) => !!r.surf), car.length),
    metFietsstrook: n((r) => r.cyc),
    zones: { woonerf: n((r) => r.zone === 'woonerf' || r.type === 'living_street'), fietsstraat: n((r) => r.zone === 'fietsstraat'), zone30: n((r) => r.zone === 'zone30') },
    limietVerdeling: Object.fromEntries([...lim].sort((a, b) => a[0] - b[0])),
  };
}

function auditArrows(roads) {
  let n = 0, bad = 0;
  const voorbeelden = [];
  for (const r of roads) {
    for (const [t, k] of [[r.turnFwd, r.lanesFwd], [r.turnBwd, r.lanesBwd]]) {
      if (!t) continue;
      n++;
      if (t.length !== k) { bad++; if (voorbeelden.length < 5) voorbeelden.push(`${r.name || r.gid}: ${t.length} pijlen, ${k} stroken`); }
    }
  }
  return { richtingen: n, fout: bad, voorbeelden };
}

function auditZebras(roads, furniture) {
  const grid = new SpatialGrid(100);
  for (const f of furniture) if (f.k === 'crossing' && f.pts) { const b = boundsOf(f.pts); f.bounds = b; grid.insert(f, b); }
  const at = new Map();
  for (const r of roads) for (let i = 0; i < r.pts.length; i++) { const k = key(r.pts[i]); (at.get(k) || at.set(k, []).get(k)).push([r, i]); }
  let punten = 0, oud = 0, nieuw = 0, opOversteek = 0, zonderGegevens = 0;
  for (const r of roads) {
    if (!CAR.has(r.cat)) continue;
    for (let i = 1; i < r.pts.length - 1; i++) {
      const list = at.get(key(r.pts[i])) || [];
      if (!list.some(([o, oi]) => o !== r && o.cat === 'foot' && oi > 0 && oi < o.pts.length - 1)) continue;
      punten++;
      if (r.cat !== 'minor') oud++;
      const k = mappedCrossingIn(grid, r.pts[i][0], r.pts[i][1]);
      if (k === null) { zonderGegevens++; if (r.cat !== 'minor') nieuw++; continue; }
      if (k === 'zebra') { nieuw++; opOversteek++; }
    }
  }
  return { punten, oudeRegel: oud, nieuweRegel: nieuw, opGemapteOversteek: opOversteek, zonderGegevens, gemapt: furniture.filter((f) => f.k === 'crossing').length };
}

function auditLevelCrossings(meta, roads, rails, src) {
  const lcs = meta.levelCrossings || [];
  const out = { inWereld: lcs.length, inBron: src ? src.levelCrossings : null, maxVerschilCm: 0, boven3cm: 0, gemeten: 0, voorbeelden: [] };
  for (const c of lcs) {
    for (const lr of c.roads || []) {
      const near = roads.filter((r) => CAR.has(r.cat) && r.pts.some((p) => Math.hypot(p[0] - lr.x, p[1] - lr.y) < 60));
      let road = null, bd = Infinity, rz = 0;
      for (const r of near) { const [d, z] = zAt(r, lr.x, lr.y); if (d < bd) { bd = d; road = r; rz = z; } }
      let rail = null, sd = Infinity, sz = 0;
      for (const s of rails) { if (!s.z) continue; const [d, z] = zAt(s, lr.x, lr.y); if (d < sd) { sd = d; rail = s; sz = z; } }
      if (!road || !rail || bd > 3 || sd > 3) continue;
      out.gemeten++;
      const cm = Math.round(Math.abs(rz - sz) * 100);
      out.maxVerschilCm = Math.max(out.maxVerschilCm, cm);
      if (cm >= 3) { out.boven3cm++; if (out.voorbeelden.length < 5) out.voorbeelden.push(`${lr.name || 'weg'} bij (${lr.x}, ${lr.y}): ${cm} cm`); }
    }
  }
  return out;
}

function auditBridges(roads) {
  const ends = new Map();
  for (const r of roads) {
    if (!r.z) continue;
    for (const i of [0, r.pts.length - 1]) { const k = key(r.pts[i]); (ends.get(k) || ends.set(k, []).get(k)).push([r, i]); }
    for (let i = 1; i < r.pts.length - 1; i++) { const k = key(r.pts[i]); (ends.get(k) || ends.set(k, []).get(k)).push([r, i]); }
  }
  const out = { brugeinden: 0, aansluitingBoven5cm: 0, maxAansluitingCm: 0, voorbeeldenAansluiting: [], kruisingen: 0, teLaag: 0, voorbeeldenLaag: [] };
  for (const r of roads) {
    if (!r.bridge || !r.z) continue;
    for (const i of [0, r.pts.length - 1]) {
      const others = (ends.get(key(r.pts[i])) || []).filter(([o]) => o !== r && (o.layer || 0) === (r.layer || 0));
      if (!others.length) continue;
      out.brugeinden++;
      const cm = Math.max(...others.map(([o, oi]) => Math.round(Math.abs(o.z[oi] - r.z[i]) * 100)));
      out.maxAansluitingCm = Math.max(out.maxAansluitingCm, cm);
      if (cm >= 5) { out.aansluitingBoven5cm++; if (out.voorbeeldenAansluiting.length < 8) out.voorbeeldenAansluiting.push(`${r.name || r.gid} (gid ${r.gid}) bij (${r.pts[i].map((v) => v.toFixed(0)).join(', ')}): ${cm} cm`); }
    }
  }
  // doorrijhoogte: een brug die een andere weg kruist zonder gedeeld punt
  const grid = new SpatialGrid(100);
  for (const r of roads) { r.bounds = r.bounds || boundsOf(r.pts); grid.insert(r, r.bounds); }
  for (const r of roads) {
    if (!r.bridge || !r.z || !CAR.has(r.cat)) continue;
    const [a, b, c, d] = r.bounds;
    for (const o of grid.query(a, b, c, d)) {
      if (o === r || o.bridge || o.tunnel || (o.layer || 0) >= (r.layer || 1)) continue;
      for (let i = 0; i < r.pts.length - 1; i++) for (let j = 0; j < o.pts.length - 1; j++) {
        const x = segX(r.pts[i], r.pts[i + 1], o.pts[j], o.pts[j + 1]);
        if (!x) continue;
        out.kruisingen++;
        const zr = r.z[i] + (r.z[i + 1] - r.z[i]) * x[0];
        const zo = o.z ? o.z[j] + (o.z[j + 1] - o.z[j]) * x[1] : 0;
        // (de onderkant van het dek ligt ca. 1 m onder het wegdek erop)
        const clear = zr - 1.0 - zo, need = clearanceNeeded(o);
        if (clear < need - 0.05) { out.teLaag++; if (out.voorbeeldenLaag.length < 8) out.voorbeeldenLaag.push(`${r.name || r.gid} over ${o.name || o.type}: ${clear.toFixed(2)} m, nodig ${need} m`); }
      }
    }
  }
  return out;
}

// stegen, woonerven en voetgangersgebieden zonder trottoir: de vrije ruimte tussen de gevels tegenover de getekende breedte
function auditWidths(roads, buildings) {
  const grid = new SpatialGrid(60);
  for (const b of buildings) { if (!b.pts || b.pts.length < 3) continue; b._b = boundsOf(b.pts); grid.insert(b, b._b); }
  const ray = (mx, my, nx, ny, reach) => {
    let best = reach;
    for (const b of grid.query(mx - reach, my - reach, mx + reach, my + reach)) {
      const P = b.pts;
      for (let q = 0; q < P.length; q++) {
        const p1 = P[q], p2 = P[(q + 1) % P.length];
        const ex = p2[0] - p1[0], ey = p2[1] - p1[1];
        const den = nx * ey - ny * ex;
        if (Math.abs(den) < 1e-9) continue;
        const t = ((p1[0] - mx) * ey - (p1[1] - my) * ex) / den;
        const u = ((p1[0] - mx) * ny - (p1[1] - my) * nx) / den;
        if (t > 0 && u >= 0 && u <= 1) best = Math.min(best, t);
      }
    }
    return best;
  };
  const SHARED = new Set(['service', 'living_street', 'pedestrian']);
  let n = 0, smal = 0;
  const voorbeelden = [];
  for (const r of roads) {
    if (!SHARED.has(r.type) || r.bridge || r.tunnel || r.z) continue;
    let gap = [], w = r.width || 4;
    for (let i = 0; i < r.pts.length - 1; i++) {
      const [ax, ay] = r.pts[i], [bx, by] = r.pts[i + 1];
      const L = Math.hypot(bx - ax, by - ay);
      if (L < 4) continue;
      const nx = -(by - ay) / L, ny = (bx - ax) / L, mx = (ax + bx) / 2, my = (ay + by) / 2;
      const l = ray(mx, my, nx, ny, 12), rr = ray(mx, my, -nx, -ny, 12);
      if (l < 12 && rr < 12) gap.push(l + rr);
    }
    if (!gap.length) continue;
    n++;
    gap.sort((a, b) => a - b);
    const med = gap[Math.floor(gap.length / 2)];
    // (te smal: meer dan 1,5 m tussen de rand van de weg en de gevels samen)
    if (med - w > 1.5) { smal++; if (/weeshuis/i.test(r.name || '') || voorbeelden.length < 8) voorbeelden.push(`${r.name || r.type} (gid ${r.gid}): tussen de gevels ${med.toFixed(1)} m, getekend ${w} m`); }
  }
  return { gemeten: n, smallerDanStraat: smal, aandeel: pct(smal, n), voorbeelden: voorbeelden.slice(0, 12) };
}

// ------------------------------------------------------------------ main

const src = readSource();
const report = { wereld: WORLD, bron: src ? SRC : null, indexen: {} };
let hard = 0;
for (const file of ['index.json', 'index-provincie.json']) {
  if (!fs.existsSync(path.join(WORLD, file))) continue;
  const t0 = Date.now();
  const w = readIndex(file);
  const r = {
    wegen: w.roads.length,
    bron: auditSource(w.roads, src),
    velden: auditFields(w.roads),
    pijlen: auditArrows(w.roads),
    zebra: auditZebras(w.roads, w.furniture),
    overweg: auditLevelCrossings(w.meta, w.roads, w.rails, file === 'index.json' ? src : null),
    brug: auditBridges(w.roads),
    breedte: file === 'index.json' ? auditWidths(w.roads, w.buildings) : null,
    ms: Date.now() - t0,
  };
  if (r.zebra.nieuweRegel - r.zebra.zonderGegevens > r.zebra.opGemapteOversteek) hard++;
  if (r.overweg.boven3cm) hard++;
  if (r.brug.aansluitingBoven5cm) hard++;
  report.indexen[file] = r;
}
const txt = JSON.stringify(report, null, 1);
if (args.json) fs.writeFileSync(args.json, txt);
console.log(txt);
console.log(`wegen_realisme_audit: ${hard ? hard + ' harde regel(s) niet gehaald' : 'harde regels gehaald'}`);
if (args.strict && hard) process.exit(1);
