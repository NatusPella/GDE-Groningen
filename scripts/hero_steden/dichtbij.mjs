// Gebouwen uit de inventaris-dump dichtbij een WGS84-punt (hulp bij het kiezen). node scripts/hero_steden/dichtbij.mjs <dump.json> <lat> <lon> [straal]
import './../node3d.mjs';
import fs from 'node:fs';
const { wgsToWorld } = await import('../../game/js/rdnew.js');
const [f, la, lo, r] = process.argv.slice(2);
const [x, y] = wgsToWorld(+la, +lo);
for (const b of JSON.parse(fs.readFileSync(f, 'utf8')).filter((b) => Math.hypot(b.x - x, b.y - y) < (+r || 80) && b.len * b.wid > 60).sort((a, b) => b.len * b.wid - a.len * a.wid).slice(0, 40)) console.log(b.id, b.name || '-', b.b, b.tags.slice(0, 50), b.len + 'x' + b.wid, 'h' + b.h, '@' + Math.round(b.x) + ',' + Math.round(b.y));
