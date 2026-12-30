// Audit of the churches and the important buildings (epic Interieurs, #1150; wish of the owner 28-11 "Ook alle kerken en belangrijke gebouwen, zoals het Forum"):
// from the real map data, which houses of prayer and which named places are enterable, and why not for the rest. Uses the same facade builder and planInterior as the
// game, over the city tiles (index.json) and the province tiles (index-provincie.json), every building once (the city first). Without game/world: SKIP (exit 0).
//   node scripts/interieur_landmarks_audit.mjs [--world=<map>] [--json] [--out=<file>]
// The pure parts (candidateOf, summarize, render) are tested by scripts/interieur_landmarks_test.mjs.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { PRAYER_TYPES, PLACES, placeOf, isMill } from '../game/js/interiorplaces.js';
import { gameFile } from './lib/gamedata.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

// What a building is in this audit: 'kerk' (a house of prayer by type or by name), 'plek' (a named place of PLACES), 'molen', or null (not a candidate).
// `legacy`: the hand-made plans of interieurplan.js and museumplan.js (b.rooms / b.interior in the game) keep their own rooms; the caller says so.
// 'gang': a big public building (school, university, hospital, office, town hall) that can have a corridor with rooms (interiorlayout.js corridorWing)
export const GANG_TYPES = new Set(['school', 'university', 'college', 'kindergarten', 'hospital', 'office', 'commercial', 'civic', 'government', 'public']);
export function candidateOf(b) {
  if (!b) return null;
  if (PRAYER_TYPES.has(b.type || 'yes')) return 'kerk';
  const p = placeOf(b);
  if (!p) return GANG_TYPES.has(b.type || 'yes') ? 'gang' : null;
  if (p.kind === 'kerk') return 'kerk';
  if (p.kind === 'garage' && p.sub === 'molen') return 'molen';
  return 'plek';
}

// records: { cand, name, type, ok, why, kind, sub, legacy, gid }
export function summarize(records) {
  const out = {};
  for (const r of records) {
    const g = out[r.cand] || (out[r.cand] = { n: 0, legacy: 0, open: 0, shut: 0, gang: 0, why: {}, kinds: {} });
    if (r.gang) g.gang++;
    g.n++;
    if (r.legacy) { g.legacy++; continue; }
    if (r.ok) { g.open++; const k = r.kind + (r.sub ? '/' + r.sub : ''); g.kinds[k] = (g.kinds[k] || 0) + 1; } else { g.shut++; g.why[r.why] = (g.why[r.why] || 0) + 1; }
  }
  for (const g of Object.values(out)) g.enterable = g.open + g.legacy;
  return out;
}

const lst = (o) => Object.entries(o).map(([k, v]) => k + ' ' + v).join(', ') || '-';
export function render(sum, records) {
  const out = [];
  for (const [cand, g] of Object.entries(sum)) out.push(cand.padEnd(8) + ' ' + String(g.n).padStart(4) + ' gebouwen, betreedbaar ' + String(g.enterable).padStart(4) + ' (' + g.legacy + ' met een eigen handgemaakt plan, ' + g.open + ' uit de recepten); dicht ' + g.shut + ' (' + lst(g.why) + '); soorten: ' + lst(g.kinds) + (g.gang ? '; met een gang: ' + g.gang : ''));
  out.push('');
  out.push('de benoemde plekken (PLACES) in de data:');
  for (const name of Object.keys(PLACES)) {
    const rs = records.filter((r) => r.name === name);
    out.push('  ' + name.padEnd(40) + (rs.length ? rs.map((r) => (r.legacy ? 'eigen plan' : r.ok ? r.kind + '/' + r.sub : 'dicht: ' + r.why)).join(', ') : 'niet in de kaartdata'));
  }
  const shut = records.filter((r) => !r.ok && !r.legacy);
  if (shut.length) { out.push(''); out.push('dicht gebleven (' + shut.length + '):'); for (const r of shut.slice(0, 60)) out.push('  ' + (r.name || '(zonder naam)').padEnd(44) + r.type.padEnd(14) + r.why + (r.hall ? ' ' + r.hall : '')); }
  return out.join('\n');
}

async function runWorld(world) {
  await import('./node3d.mjs');
  const { loadTiles } = await import('./world/prop_conflict_audit.mjs');
  const { buildBuildingMesh } = await import('../game/js/models3d_buildings.js');
  const { makeSpotIndex, spotFor } = await import('../game/js/interiorspots.js');
  const Fac = await import('../game/js/facilities.js');
  const { setShopSpots, spotsFrom } = await import('../game/js/shopspots.js');
  const G = await import('../game/js/gdt.js');
  const { planInterior } = await import('../game/js/interiorrules.js');
  const { interiorFor } = await import('../game/js/interieurplan.js');
  const readJson = (f) => JSON.parse(fs.readFileSync(gameFile(f), 'utf8'));
  const idx = (f) => JSON.parse(fs.readFileSync(path.join(world, f), 'utf8'));
  const prov = idx('index-provincie.json');
  const meta = readJson('stad.json').meta;
  Fac.setExtraBuiltWorld((x, y) => { const [i, j] = G.tileIndexOf(x, y); const t = prov.tiles[G.tileKey(i, j)]; return !!t && !!(t.flags & 4); });
  const map = { meta };
  Fac.initFacilities(map, readJson('facilities.json'));
  Fac.initShopPlaces(map, readJson('shopplaces.json'));
  setShopSpots(spotsFrom(Fac.FAC.all));
  const spotIdx = makeSpotIndex(Fac.FAC.all);
  const seen = new Set(), records = [];
  for (const f of ['index.json', 'index-provincie.json']) {
    if (!fs.existsSync(path.join(world, f))) continue;
    const index = f === 'index-provincie.json' ? prov : idx(f);
    const keys = Object.keys(index.tiles);
    for (let i = 0; i < keys.length; i += 8) {
      for (const t of loadTiles(world, index, keys.slice(i, i + 8)).values()) {
        for (const b of t.buildings) {
          if (seen.has(b.gid)) continue;
          seen.add(b.gid);
          const cand = candidateOf(b);
          if (!cand || !b.pts || b.pts.length < 4) continue;
          try { buildBuildingMesh(b); } catch (e) { /* the facade builder may refuse an odd ring */ }
          const legacy = !!interiorFor(b);
          const spot = b.entrance ? spotFor(spotIdx, b.pts, b.entrance, 4) : null;
          const p = legacy ? { ok: true } : planInterior(b, { spot });
          records.push({ gid: b.gid, cand, name: b.name || '', type: b.type || 'yes', legacy, ok: !!p.ok, why: p.ok ? '' : p.why, kind: p.kind || null, sub: p.sub || null, hall: p.hall ? (p.hall.u1 - p.hall.u0).toFixed(1) + 'x' + (p.hall.v1 - p.hall.v0).toFixed(1) : '', gang: !!(p.ok && p.layout && p.layout.rooms.filter((r) => r.at).length >= 3) });
          b._geo3dParts = null;
        }
      }
    }
  }
  return records;
}

const arg = (k, d = null) => { const a = process.argv.find((x) => x.startsWith('--' + k + '=')); return a ? a.slice(k.length + 3) : d; };
async function main() {
  const world = path.resolve(arg('world', path.join(ROOT, 'game/world')));
  if (!fs.existsSync(path.join(world, 'index-provincie.json'))) { console.log('SKIP geen game/world met de provinciegegevens (--world=<map>)'); return; }
  const records = await runWorld(world);
  const sum = summarize(records);
  if (arg('out')) fs.writeFileSync(path.resolve(arg('out')), JSON.stringify({ sum, records }, null, 1));
  console.log(process.argv.includes('--json') ? JSON.stringify({ sum, records }, null, 1) : render(sum, records));
}
void isMill;
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await main();
