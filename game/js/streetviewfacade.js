// Gevelkleur per pand uit straatbeeld (Mapillary-bijdragers, CC BY-SA 4.0; docs/GEVELKLEUR-STRAATBEELD.md, docs/ECHTE-DATA-STRAATBEELD.md).
// Het spel haalt niets op: game/data/gevelkleuren_straatbeeld.json is bij de ontwikkeling afgeleid (scripts/data/mapillary_gevel.mjs) en bevat
// per pand alleen de middelpositie (RD), een kleur, het aantal gebruikte beelden en de spreiding. Puur en deterministisch (Samen spelen).
//
//   buildGevelIndex(data) -> { near(x, y, r), n }   data: { x:[dm delta], y:[dm delta], c:[0xRRGGBB], n:[beelden], s:[spreiding * 10] }  (wereldmeters via rdnew.js)
//   streetViewWall(index, cx, cy, minN = 2) -> { hex, rgb, n, spread } | null   het pand dat het dichtst bij het midden (cx, cy) ligt, binnen 6 m
//   applyStreetViewWall(profile, rec, nearestWall) -> profiel   voorrang: handmatige override (landmarks, wallSrc 'landmark') > straatbeeld > schatting
import { rdToWorld } from './rdnew.js';

const MIN_CONFIDENCE = 2;
const MATCH_M = 6;

export function packGevel(rows) {
  const s = rows.slice().sort((a, b) => a.rx - b.rx || a.ry - b.ry);
  const t = { v: 1, n: s.length, x: [], y: [], c: [], k: [], s: [] };
  let px = 0, py = 0;
  for (const r of s) {
    const x = Math.round(r.rx * 10), y = Math.round(r.ry * 10);
    t.x.push(x - px); t.y.push(y - py); px = x; py = y;
    t.c.push(r.hex); t.k.push(r.n); t.s.push(Math.round(r.spread * 10));
  }
  return t;
}
export function buildGevelIndex(d) {
  const items = [], CELL = 30, grid = new Map(), key = (a, b) => a * 100003 + b;
  let x = 0, y = 0;
  for (let i = 0; i < d.n; i++) {
    x += d.x[i]; y += d.y[i];
    const [wx, wy] = rdToWorld(x / 10, y / 10);
    const it = { x: wx, y: wy, hex: d.c[i], n: d.k[i], spread: d.s[i] / 10 };
    items.push(it);
    const k = key(Math.floor(wx / CELL), Math.floor(wy / CELL));
    (grid.get(k) || grid.set(k, []).get(k)).push(it);
  }
  const near = (px, py, r = MATCH_M) => {
    let best = null, bd = r;
    for (let a = Math.floor((px - r) / CELL); a <= Math.floor((px + r) / CELL); a++) for (let b = Math.floor((py - r) / CELL); b <= Math.floor((py + r) / CELL); b++) {
      for (const it of grid.get(key(a, b)) || []) { const dd = Math.hypot(it.x - px, it.y - py); if (dd <= bd) { bd = dd; best = it; } }
    }
    return best;
  };
  return { near, n: items.length, items };
}

export function streetViewWall(index, cx, cy, minN = MIN_CONFIDENCE) {
  if (!index) return null;
  const it = index.near(cx, cy);
  if (!it || it.n < minN) return null;
  return { hex: it.hex, rgb: [(it.hex >> 16) & 255, (it.hex >> 8) & 255, it.hex & 255], n: it.n, spread: it.spread };
}

// nearestWall: de functie van buildingprofile.js (rgb -> { k, hex }); zo blijft de gevelklasse (baksteen, pleister...) kloppen met de kleur
export function applyStreetViewWall(profile, rec, nearestWall) {
  if (!rec || !profile || profile.wallSrc === 'landmark') return profile;
  const n = nearestWall ? nearestWall(rec.rgb) : null;
  return { ...profile, wall: n ? n.k : profile.wall, wallHex: rec.hex, wallSrc: 'straatbeeld', brick: n ? /^baksteen/.test(n.k) : profile.brick, wallConfidence: rec.n };
}

export async function loadGevelkleuren(base) {
  if (typeof fetch !== 'function' || (typeof location === 'undefined' && !base)) return null;
  try {
    const res = await fetch(new URL('data/gevelkleuren_straatbeeld.json.gz', base || location.href.replace(/\/js\/(?:[^/]+\/)*[^/]+\.m?js(?:[?#].*)?$/, '/')).href);
    if (!res.ok || typeof DecompressionStream === 'undefined') return null;
    return buildGevelIndex(JSON.parse(await new Response(res.body.pipeThrough(new DecompressionStream('gzip'))).text()));
  } catch { return null; }
}
