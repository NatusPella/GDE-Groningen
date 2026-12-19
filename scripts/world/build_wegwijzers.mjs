// Bouwstap van de bewegwijzering (docs/BEWEGWIJZERING.md): leest het provinciale wegennet (provincie-roads.json.gz) en de plaatsen
// (index-provincie.json global.places) van een gebouwde wereld en schrijft wegwijzers.json.gz ernaast (of naar --out).
//   node scripts/world/build_wegwijzers.mjs [--world=<map>] [--out=<map>]
// De wereld is standaard die van scripts/lib/worldlocator.mjs (GAME_WORLD, GDE_GAME_DIR, game/world ...). Duur: ~1 minuut.
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';
import { decodeRoadNet } from '../../game/js/roadgraph.js';
import { buildWayfinding, encodeWayfinding } from '../../game/js/roadsigns/wayfinding.js';
import { worldDirUrl } from '../lib/worldlocator.mjs';

const arg = (k) => { const a = process.argv.find((x) => x.startsWith('--' + k + '=')); return a ? a.slice(k.length + 3) : null; };
const world = arg('world') || fileURLToPath(worldDirUrl());
const out = arg('out') || world;
const rows = decodeRoadNet(JSON.parse(zlib.gunzipSync(fs.readFileSync(path.join(world, 'provincie-roads.json.gz'))).toString()));
const places = JSON.parse(fs.readFileSync(path.join(world, 'index-provincie.json'), 'utf8')).global.places;
const res = buildWayfinding(rows, places);
const enc = encodeWayfinding(res);
const buf = zlib.gzipSync(JSON.stringify(enc), { level: 9 });
fs.mkdirSync(out, { recursive: true });
fs.writeFileSync(path.join(out, 'wegwijzers.json.gz'), buf);
const c = {};
for (const b of res.boards) c[b.kind] = (c[b.kind] || 0) + 1;
console.log(`wegwijzers: ${res.stats.boards} borden (${Object.entries(c).map(([k, v]) => k + ' ' + v).join(', ')}), ${res.stats.points} beslispunten, ${res.stats.rings} rotondes, ${res.stats.dests} bestemmingen, ${enc.names.length} namen, ${(buf.length / 1024).toFixed(0)} KB, ${(res.stats.ms / 1000).toFixed(1)} s -> ${path.join(out, 'wegwijzers.json.gz')}`);
