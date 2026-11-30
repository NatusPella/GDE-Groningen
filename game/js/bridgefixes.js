// Corrections of the vertical profile of single bridges (game/bridge_fixes.json, one entry per OSM way id with the reason and the
// source), the way game/vaarnet_fixes.json corrects the water. The profiles of the world are baked into its tiles (the HEIGHTS
// section); where one is wrong the world is not rebuilt: tileworld.js applies the entry when the road comes in with its tile.
//   { gid, profiel: 'straat' }   the way lies at street level (no profile: like every movable bridge of the province, and a foot or
//                                cycle deck that rides on the span of a lift bridge, movablebridges.js ridesOnSpan)
//   { gid, z: [...] }            an explicit profile, one height per vertex (metres above street level)
// An entry only applies to the way it was written for: n is the number of vertices it was measured on; a way that has changed
// since (another vertex count) is left as it is. Saves keep no heights, so nothing here touches a save.
import { segmentStructures, gradeOrder } from './roadprofile.js';

let table = new Map();

// fixes: the parsed JSON ({ versie, fixes: [...] }) or null
export function setBridgeFixes(fixes) {
  table = new Map();
  for (const f of (fixes && fixes.fixes) || []) if (f && Number.isFinite(f.gid)) table.set(f.gid, f);
}
export const bridgeFixCount = () => table.size;
export const bridgeFixGids = () => [...table.keys()];
export const bridgeFixFor = (gid) => table.get(gid) || null;

// Loads game/bridge_fixes.json next to the page (web and Electron); a build or a test without it runs on the baked profiles.
export async function loadBridgeFixes() {
  if (typeof fetch !== 'function' || typeof location === 'undefined') return false;
  try {
    const r = await fetch(new URL('bridge_fixes.json', location.href).href);
    if (!r.ok) return false;
    setBridgeFixes(await r.json());
    return true;
  } catch (e) { return false; }
}

// Applies the entry of road r (if any) to r.z, r.st and r.ly; true when the road was changed. Idempotent.
// gid: the way's id; the objects of the game carry none (tileworld.js keeps it aside), the rows of the audits do (r.gid).
export function applyBridgeFix(r, gid = r && r.gid) {
  const f = r && table.get(gid);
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
