// Echte posities van verkeersborden en straatmeubilair uit straatbeeld (Mapillary-bijdragers, CC BY-SA 4.0), docs/ECHTE-DATA-STRAATBEELD.md.
// Het spel haalt niets op: de data is bij de ontwikkeling afgeleid (scripts/data/mapillary_borden.mjs) en staat als klein bestand in
// game/data/mapillary_borden.json.gz en mapillary_meubilair.json.gz. Alleen feiten: positie, type, heading, eerste en laatste zien.
// Geen foto's, geen bijdragers, geen kentekens. Puur en deterministisch: elke speler rekent met dezelfde data hetzelfde (Samen spelen).
//
//   packTable(rows, kinds)  -> { v, kinds, n, x, y, t, h, f, l }   (deltakolommen; x,y in RD-decimeters)
//   unpackTable(tbl)        -> [{ rx, ry, id, hdg, first, last }]  (RD in meters, hdg 0..355 kompashoek of null, maanden sinds 2000-01)
//   buildIndex(tbl)         -> { items: [{ x, y, id, hdg, a, first, last }], near(x, y, r), n }  in wereldmeters (rdnew.js)
//   mergeSigns(planned, index, opts) -> { signs, matched, added, stats }  de regel (placement.js) wijkt voor de echte plek
//   auditSigns(planned, index, r)    -> { planned, real, plannedMatched, realMatched, pctPlanned, pctReal }
//   mergeFurniture(items, index, kindMap) -> aanvulling op de gemeentedata
import { rdToWorld } from './rdnew.js';

const MATCH_M = 12;      // een echt bord binnen 12 m van de beoogde plek is leidend
const CELL = 40;

// --- compacte tabel -----------------------------------------------------------------------------------------------------
// rows: [{ rx, ry (RD m), id (klasse), hdg (graden of null), first, last (maanden sinds 2000-01) }]
export function packTable(rows, kinds) {
  const idx = new Map(kinds.map((k, i) => [k, i]));
  const sorted = rows.filter((r) => idx.has(r.id)).slice().sort((a, b) => a.rx - b.rx || a.ry - b.ry || a.id.localeCompare(b.id));
  const t = { v: 1, kinds, n: sorted.length, x: [], y: [], t: [], h: [], f: [], l: [] };
  let px = 0, py = 0;
  for (const r of sorted) {
    const x = Math.round(r.rx * 10), y = Math.round(r.ry * 10);
    t.x.push(x - px); t.y.push(y - py); px = x; py = y;
    t.t.push(idx.get(r.id));
    t.h.push(Number.isFinite(r.hdg) ? Math.round((((r.hdg % 360) + 360) % 360) / 5) % 72 : -1);
    t.f.push(r.first | 0); t.l.push(r.last | 0);
  }
  return t;
}
export function unpackTable(t) {
  const out = [];
  let x = 0, y = 0;
  for (let i = 0; i < t.n; i++) {
    x += t.x[i]; y += t.y[i];
    out.push({ rx: x / 10, ry: y / 10, id: t.kinds[t.t[i]], hdg: t.h[i] >= 0 ? t.h[i] * 5 : null, first: t.f[i], last: t.l[i] });
  }
  return out;
}

// kompashoek (0 = noord, met de klok mee) -> wereldhoek (0 = +x, y wijst naar het zuiden). De hoek is die van de kijkrichting van het
// bord (de kant met het pictogram wijst de andere kant op dan het verkeer rijdt); de hoek van de bordnormaal is dus kompas + 180.
export const compassToWorld = (deg) => Math.atan2(-Math.cos((deg * Math.PI) / 180), Math.sin((deg * Math.PI) / 180));

export function buildIndex(tbl) {
  const items = unpackTable(tbl).map((r) => {
    const [x, y] = rdToWorld(r.rx, r.ry);
    return { x, y, id: r.id, hdg: r.hdg, a: r.hdg === null ? null : compassToWorld(r.hdg), first: r.first, last: r.last };
  });
  const grid = new Map();
  const key = (cx, cy) => cx * 100003 + cy;
  items.forEach((it, i) => { const k = key(Math.floor(it.x / CELL), Math.floor(it.y / CELL)); (grid.get(k) || grid.set(k, []).get(k)).push(i); });
  const near = (x, y, r = MATCH_M) => {
    const out = [], c0x = Math.floor((x - r) / CELL), c1x = Math.floor((x + r) / CELL), c0y = Math.floor((y - r) / CELL), c1y = Math.floor((y + r) / CELL);
    for (let cx = c0x; cx <= c1x; cx++) for (let cy = c0y; cy <= c1y; cy++) {
      const g = grid.get(key(cx, cy));
      if (g) for (const i of g) { const it = items[i]; const d = Math.hypot(it.x - x, it.y - y); if (d <= r) out.push({ it, d }); }
    }
    return out.sort((a, b) => a.d - b.d);
  };
  return { items, near, n: items.length };
}

// Kan een beoogd bord (regelgebaseerd, catalog-id) dezelfde zijn als een echt bord? Dezelfde klasse, of dezelfde reeks (A1-30 en A1-50
// zijn beide een snelheidsbord: dan geldt het echte getal; de limiet blijft uit speedlimit.js komen).
const sameKind = (a, b) => a === b || (/^A1-\d+$/.test(a) && /^A1-\d+$/.test(b));

// planned: [{ id, x, y, a, ... }] (placement.js roadSignsForMap). Per beoogd bord het dichtstbijzijnde echte bord van dezelfde soort
// binnen opts.r m: dat is leidend voor positie, hoek (als bekend) en klasse. Echte borden zonder beoogd bord, die ook niet binnen
// opts.r van een ander beoogd bord liggen, komen als aanvulling mee (opts.add, standaard aan) zolang ze van de lijst `addIds` zijn
// (standaard: alle) en niet op een rijbaan staan (opts.blocked(x, y) -> true).
export function mergeSigns(planned, index, opts = {}) {
  const g = mergeSignsSteps(planned, index, opts);
  let r;
  do r = g.next(); while (!r.done);
  return r.value;
}
// dezelfde uitkomst als generator (perf 20-12: samenvoegen kostte ~87 ms in een beeld): een yield elke SLICE_ITEMS items
const SLICE_ITEMS = 400;
export function* mergeSignsSteps(planned, index, { r = MATCH_M, add = true, addIds = null, blocked = null, maxAgeMonths = null, nowMonths = null } = {}) {
  const used = new Set();
  const signs = [];
  let matched = 0;
  let tick = 0;
  for (const p of planned) {
    if (++tick % SLICE_ITEMS === 0) yield;
    let best = null;
    for (const { it } of index.near(p.x, p.y, r)) {
      if (used.has(it) || !sameKind(it.id, p.id)) continue;
      if (maxAgeMonths !== null && nowMonths !== null && nowMonths - it.last > maxAgeMonths) continue;
      best = it; break;
    }
    if (best) {
      used.add(best); matched++;
      signs.push({ ...p, x: best.x, y: best.y, a: best.a !== null && best.a !== undefined ? best.a : p.a, id: p.id, real: true });
    } else signs.push(p);
  }
  let added = 0;
  if (add) {
    // render-stall: `planned.some(...)` per echt bord was kwadratisch (2 tot 3 s in een beeld op de echte kaart); een raster van r m houdt het bij de buren
    const cs = Math.max(r, 1), pk = (cx, cy) => cx * 100003 + cy, pg = new Map();
    for (const p of planned) { if (++tick % (SLICE_ITEMS * 4) === 0) yield; const k = pk(Math.floor(p.x / cs), Math.floor(p.y / cs)); const g = pg.get(k); if (g) g.push(p); else pg.set(k, [p]); }
    const plannedNear = (it) => {
      const cx = Math.floor(it.x / cs), cy = Math.floor(it.y / cs);
      for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) {
        const g = pg.get(pk(cx + dx, cy + dy));
        if (g) for (const p of g) if (sameKind(p.id, it.id) && Math.hypot(p.x - it.x, p.y - it.y) <= r) return true;
      }
      return false;
    };
    for (const it of index.items) {
      if (++tick % SLICE_ITEMS === 0) yield;
      if (used.has(it)) continue;
      if (addIds && !addIds.has(it.id)) continue;
      if (plannedNear(it)) continue;
      if (blocked && blocked(it.x, it.y)) continue;
      signs.push({ id: it.id, x: it.x, y: it.y, a: it.a === null ? 0 : it.a, clear: 2.2, real: true, extra: true });
      added++;
    }
  }
  return { signs, matched, added, stats: { planned: planned.length, matched, added } };
}

// de audit: welk deel van de beoogde borden heeft binnen r m een echt bord van dezelfde soort, en omgekeerd
export function auditSigns(planned, index, r = MATCH_M) {
  let pm = 0;
  for (const p of planned) if (index.near(p.x, p.y, r).some(({ it }) => sameKind(it.id, p.id))) pm++;
  const grid = new Map();
  const k = (x, y) => Math.floor(x / CELL) * 100003 + Math.floor(y / CELL);
  for (const p of planned) { const g = grid.get(k(p.x, p.y)); if (g) g.push(p); else grid.set(k(p.x, p.y), [p]); }
  let rm = 0;
  for (const it of index.items) {
    let hit = false;
    for (let dx = -1; dx <= 1 && !hit; dx++) for (let dy = -1; dy <= 1 && !hit; dy++) {
      const g = grid.get(k(it.x + dx * CELL, it.y + dy * CELL));
      if (g) for (const p of g) if (sameKind(p.id, it.id) && Math.hypot(p.x - it.x, p.y - it.y) <= r) { hit = true; break; }
    }
    if (hit) rm++;
  }
  const pct = (a, b) => (b ? Math.round((1000 * a) / b) / 10 : null);
  return { planned: planned.length, real: index.n, plannedMatched: pm, realMatched: rm, pctPlanned: pct(pm, planned.length), pctReal: pct(rm, index.n) };
}

// straatmeubilair: een echt stuk dat binnen r m van een bestaand stuk van dezelfde soort ligt, is dubbel (de gemeentedata wint);
// de rest is een aanvulling. kindMap: Mapillary-klasse -> soort in streetfurniture.js (bijv. 'bank'). existing: [{ k, x, y }].
export function mergeFurniture(existing, index, kindMap, { r = 4, blocked = null } = {}) {
  const have = new Map();
  for (const e of existing) { const c = Math.floor(e.x / CELL) * 100003 + Math.floor(e.y / CELL); (have.get(c) || have.set(c, []).get(c)).push(e); }
  const added = [];
  for (const it of index.items) {
    const k = kindMap[it.id];
    if (!k) continue;
    let dup = false;
    for (let dx = -1; dx <= 1 && !dup; dx++) for (let dy = -1; dy <= 1 && !dup; dy++) {
      const g = have.get(Math.floor((it.x + dx * CELL) / CELL) * 100003 + Math.floor((it.y + dy * CELL) / CELL));
      if (g) for (const e of g) if (e.k === k && Math.hypot(e.x - it.x, e.y - it.y) <= r) { dup = true; break; }
    }
    if (dup || (blocked && blocked(it.x, it.y))) continue;
    added.push({ k, x: it.x, y: it.y, a: it.a === null ? 0 : it.a, real: true });
  }
  return { items: existing.concat(added), added: added.length };
}

// laden (browser en Node): game/data/mapillary_<borden|meubilair>.json.gz; ontbreekt het bestand, dan is er gewoon geen echte data
export async function loadMapillary(base, which = 'borden') {
  try {
    const res = await fetch(new URL(`data/mapillary_${which}.json.gz`, base || (typeof location !== 'undefined' ? location.href : 'file:///')).href);
    if (!res.ok || typeof DecompressionStream === 'undefined') return null;
    return buildIndex(JSON.parse(await new Response(res.body.pipeThrough(new DecompressionStream('gzip'))).text()));
  } catch { return null; }
}
