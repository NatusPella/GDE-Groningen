// Corrections of the vertical profile of single bridges (game/bridge_fixes.json, one entry per OSM way id with the reason and the
// source), the way game/vaarnet_fixes.json corrects the water. The profiles of the world are baked into its tiles (the HEIGHTS
// section); where one is wrong the world is not rebuilt: tileworld.js applies the entry when the road comes in with its tile.
//   { gid, profiel: 'straat' }   the way lies at street level (no profile: like every movable bridge of the province, and a foot or
//                                cycle deck that rides on the span of a lift bridge, movablebridges.js ridesOnSpan)
//   { gid, z: [...] }            an explicit profile, one height per vertex (metres above street level)
// An entry only applies to the way it was written for: n is the number of vertices it was measured on; a way that has changed
// since (another vertex count) is left as it is. Saves keep no heights, so nothing here touches a save.
// Which way (#1184, #1712): `id`, a stable id from the place (positieid.js positieId('brug', ...) of the middle between the way's
// two ends), so an entry keeps finding its way when a rebuild hands out other gids. An old entry with only a `gid` still works
// by gid (scripts/world/bridge_fixes_migrate.mjs adds the id from a world on which the gids are right).
import { segmentStructures, gradeOrder } from './roadprofile.js';
import { positieId, positieVanId } from './positieid.js';

let table = new Map();
let byPlace = new Map(); // 4 m cell -> [{ f, x, y }]
const CELL = 4;
const cellKey = (x, y) => Math.floor(x / CELL) * 100003 + Math.floor(y / CELL);

// The place key of a way: the middle between its two ends (the same whichever way round the way is drawn)
function bridgeFixPlace(r) {
  if (!r || !r.pts || r.pts.length < 2) return null;
  const a = r.pts[0], b = r.pts[r.pts.length - 1];
  return { x: (a[0] + b[0]) / 2, y: (a[1] + b[1]) / 2 };
}
export const bridgeFixId = (r) => { const p = bridgeFixPlace(r); return p ? positieId('brug', p.x, p.y) : null; };

// fixes: the parsed JSON ({ versie, fixes: [...] }) or null
export function setBridgeFixes(fixes) {
  table = new Map();
  byPlace = new Map();
  for (const f of (fixes && fixes.fixes) || []) {
    if (!f) continue;
    const p = f.id ? positieVanId(f.id) : null;
    if (p) { const k = cellKey(p.x, p.y); (byPlace.get(k) || byPlace.set(k, []).get(k)).push({ f, x: p.x, y: p.y }); }
    else if (Number.isFinite(f.gid)) table.set(f.gid, f);
  }
}
export const bridgeFixCount = () => table.size;
export const bridgeFixPlaceCount = () => byPlace.size;
export const bridgeFixGids = () => [...table.keys()];
export const bridgeFixFor = (gid) => table.get(gid) || null;
// the entry for this way by its place (within 0,75 m, the same vertex count), or null
export function bridgeFixAt(r) {
  if (!byPlace.size) return null;
  const p = bridgeFixPlace(r);
  if (!p) return null;
  let best = null, bd = 0.75;
  for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const e of byPlace.get(cellKey(p.x + i * CELL, p.y + j * CELL)) || []) {
    const d = Math.hypot(e.x - p.x, e.y - p.y);
    if (d <= bd && (!Number.isFinite(e.f.n) || e.f.n === r.pts.length)) { bd = d; best = e.f; }
  }
  return best;
}

// Loads game/bridge_fixes.json from the app root (web, worker and Electron); a build or a test without it runs on the baked profiles.
export async function loadBridgeFixes(base) {
  if (typeof fetch !== 'function' || (typeof location === 'undefined' && !base)) return false;
  try {
    const r = await fetch(new URL('bridge_fixes.json', base || location.href.replace(/\/js\/(?:[^/]+\/)*[^/]+\.m?js(?:[?#].*)?$/, '/')).href);
    if (!r.ok) return false;
    setBridgeFixes(await r.json());
    return true;
  } catch (e) { return false; }
}

// Applies the entry of road r (if any) to r.z, r.st and r.ly; true when the road was changed. Idempotent.
// gid: the way's id; the objects of the game carry none (tileworld.js keeps it aside), the rows of the audits do (r.gid).
export function applyBridgeFix(r, gid = r && r.gid) {
  const f = r && (table.get(gid) || bridgeFixAt(r));
  if (!f || !r.pts) return false;
  if (Number.isFinite(f.n) && f.n !== r.pts.length) return false;
  if (r.bridgeFixed) return false;
  if (f.profiel === 'straat') {
    r.z = undefined; r.st = undefined; r.ly = undefined;
  } else if (Array.isArray(f.z) && f.z.length === r.pts.length) {
    r.z = f.z.slice();
    r.st = segmentStructures(r);
    const o = gradeOrder(r);
    r.ly = r.st.map(() => o);
  } else return false;
  r.bridgeFixed = true;
  return true;
}
