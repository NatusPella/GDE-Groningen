// bridge_fixes.json van gid naar een id uit de plek (#1184, #1712): de gid's van een wereldbouw verschuiven bij een herbouw, de
// plek niet. Leest de wegrijen van een wereld waarop de gid's kloppen (alleen lezen) en zet bij elke regel het id van de plek
// (bridgefixes.js bridgeFixId: het midden tussen de twee einden, positieid.js) naast de oude gid; de gid blijft als terugval.
//   node scripts/world/bridge_fixes_migrate.mjs --world=<game/world> [--write]
// Zonder --write alleen de uitslag. Een regel waarvan de weg niet (meer) gevonden wordt of een ander aantal punten heeft,
// houdt alleen zijn gid en staat in de uitslag.
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';
import * as G from '../../game/js/gdt.js';
import { bridgeFixId } from '../../game/js/bridgefixes.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const args = Object.fromEntries(process.argv.slice(2).map((a) => { const m = /^--([^=]+)(?:=(.*))?$/.exec(a); return m ? [m[1], m[2] === undefined ? true : m[2]] : [a, true]; }));
const WORLD = args.world || process.env.GAME_WORLD || path.join(ROOT, 'game', 'world');
const FILE = path.join(ROOT, 'game', 'bridge_fixes.json');

export function migrateFixes(json, rowOf) {
  const report = [];
  for (const f of json.fixes || []) {
    if (f.id) { report.push({ gid: f.gid, id: f.id, al: true }); continue; }
    const r = rowOf(f.gid);
    if (!r) { report.push({ gid: f.gid, fout: 'weg niet gevonden' }); continue; }
    if (Number.isFinite(f.n) && f.n !== r.pts.length) { report.push({ gid: f.gid, fout: `${r.pts.length} punten, regel zegt ${f.n}` }); continue; }
    f.id = bridgeFixId(r);
    report.push({ gid: f.gid, id: f.id, naam: r.name || null });
  }
  return report;
}

function rowsOf(world, gids) {
  const out = new Map();
  for (const file of ['index.json', 'index-provincie.json']) {
    const p = path.join(world, file);
    if (!fs.existsSync(p)) continue;
    const index = JSON.parse(fs.readFileSync(p, 'utf8'));
    for (const t of Object.values(index.tiles)) {
      const pack = index.packs[t.pack];
      if (!pack || !Number.isFinite(t.len)) continue;
      const fd = fs.openSync(path.join(world, pack.file), 'r');
      const buf = Buffer.alloc(t.len);
      fs.readSync(fd, buf, 0, t.len, t.off);
      fs.closeSync(fd);
      for (const s of G.decodeBlob(new Uint8Array(zlib.inflateRawSync(buf))).sections) if (s.type === G.SECTION.ROADS) for (const r of s.rows) if (gids.has(r.gid) && !out.has(r.gid)) out.set(r.gid, r);
    }
    if (out.size === gids.size) break;
  }
  return out;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const json = JSON.parse(fs.readFileSync(FILE, 'utf8'));
  const rows = rowsOf(WORLD, new Set(json.fixes.filter((f) => !f.id).map((f) => f.gid)));
  const report = migrateFixes(json, (gid) => rows.get(gid));
  for (const r of report) console.log(r.fout ? `  ${r.gid}: ${r.fout}` : `  ${r.gid} -> ${r.id}${r.naam ? ' (' + r.naam + ')' : ''}`);
  if (args.write) { fs.writeFileSync(FILE, JSON.stringify(json, null, 1) + '\n'); console.log('geschreven: ' + path.relative(ROOT, FILE)); }
}
