// Maakt docs/top5000-galerij.html: per type tot 60 lijstpanden (hoogste score eerst) met de voetafdruk uit de tegels en een gevelschema
// van wat de generator tekent (top5000.js, top5000types.js): wand, goot en nok, ritme, plint, kroon, banden, speklagen, risaliet, entree,
// kroning, kozijnkleur. Met knoppen Goed, Aanpassen en Weg, een tekstveld per pand en 'Kopieer mijn feedback'. Zelfstandig (geen CDN,
// geen beelden). Alleen lezen uit een gebouwde wereld.
//   node scripts/world/top5000_galerij.mjs [--world=<map met tegels>] [--per=60]
import '../node3d.mjs';
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const arg = (k, d) => { const a = process.argv.find((x) => x.startsWith(`--${k}=`)); return a ? a.slice(k.length + 3) : d; };
const T = await import('../../game/js/top5000.js');
const TY = await import('../../game/js/top5000types.js');
const M = await import('../../game/js/models3d_buildings.js');
const FC = await import('../../game/js/facadecolour.js');
const { heeftTegels, leesTegelRijen } = await import('../lib/tegelrijen.mjs');

const WORLD = arg('world', process.env.GAME_WORLD || path.resolve(ROOT, '..', '..', '..', 'game', 'world'));
const PER = Number(arg('per', '60'));
if (!heeftTegels(WORLD)) { console.log(`geen gebouwde wereld in ${WORLD}`); process.exit(1); }
const list = JSON.parse(zlib.gunzipSync(fs.readFileSync(path.join(ROOT, 'game', 'data', 'top5000.json.gz'))));
T.setTop5000(list);
T.setTop5000Street(JSON.parse(fs.readFileSync(path.join(ROOT, 'game', 'data', 'top5000_straatbeeld.json'), 'utf8')));
const gk = path.join(ROOT, 'game', 'data', 'gevelkleuren_landmarks.json');
if (fs.existsSync(gk)) FC.setFacadeColours(JSON.parse(fs.readFileSync(gk, 'utf8')));
const { buildings } = await leesTegelRijen(WORLD);

const C = Object.fromEntries(list.cols.map((k, i) => [k, i]));
const rank = new Map(list.rows.map((r, i) => [r[C.id], i]));
const hex = (v) => '#' + (v >>> 0).toString(16).padStart(6, '0').slice(-6);
const found = new Map();
for (const b of buildings) {
  if (!b.pts || b.pts.length < 3) continue;
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const p of b.pts) { x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); y0 = Math.min(y0, p[1]); y1 = Math.max(y1, p[1]); }
  b.bounds = [x0, y0, x1, y1];
  const t = T.top5000For(b, (x0 + x1) / 2, (y0 + y1) / 2);
  if (!t || found.has(t.id)) continue;
  const key = M.buildingLookKey(b);
  if (!key) continue;
  const [wall, roof] = key.split('|').map(Number);
  // de langste zijde van de voetafdruk is de gevel van het schema
  let L = 0;
  for (let i = 0; i < b.pts.length; i++) { const a = b.pts[i], c = b.pts[(i + 1) % b.pts.length]; L = Math.max(L, Math.hypot(c[0] - a[0], c[1] - a[1])); }
  const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
  found.set(t.id, {
    id: String(t.id), r: rank.get(t.id), type: t.type, v: t.spec.key, s: t.s, jaar: t.year || 0, lv: t.lv || 0, goot: +t.goot.toFixed(1), nok: +t.nok.toFixed(1), hmax: t.hmax || 0,
    gevel: +L.toFixed(1), wand: hex(wall), dak: hex(roof), kozijn: t.frameHex !== null ? hex(t.frameHex) : null, spek: t.speklagen ? 1 : 0, kleur: t.kleur ? 1 : 0,
    pts: b.pts.map((p) => [Math.round((p[0] - cx) * 10) / 10, Math.round((p[1] - cy) * 10) / 10]),
  });
}
const byType = {};
for (const e of [...found.values()].sort((a, b) => a.r - b.r)) { const a = byType[e.type] || (byType[e.type] = []); if (a.length < PER) a.push(e); }
const specs = {};
for (const t of TY.TYPES) for (const v of TY.VARIANTS[t]) specs[v.key] = { ...v, tones: undefined };
const data = { types: TY.TYPES, names: TY.TYPE_NAMES, specs, items: byType, total: found.size };
const html = fs.readFileSync(path.join(ROOT, 'scripts', 'world', 'top5000_galerij.template.html'), 'utf8').replace('/*DATA*/null', JSON.stringify(data));
const out = path.join(ROOT, 'docs', 'top5000-galerij.html');
fs.writeFileSync(out, html);
console.log(`${out}: ${Object.values(byType).reduce((n, a) => n + a.length, 0)} panden in ${Object.keys(byType).length} typen (${(html.length / 1024).toFixed(0)} kB), ${found.size} van de 5000 gevonden in de tegels`);
