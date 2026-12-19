// Audit van de bewegwijzering (docs/BEWEGWIJZERING.md, roadsigns/wayfinding.js) op een gebouwde wereld (alleen-lezen):
//   node scripts/world/bewegwijzering_audit.mjs [--world=<map>] [--sample=200] [--write]
// Per bord: geen plaats twee keer, hooguit vier regels, per tak van nabij naar ver, binnen het bereik; de pijlhoek wijkt hooguit
// 10 graden af van de tak (gemeten op 15 en 30 m, los van de 25 m van de bouwstap); in de steekproef per regel een eigen zoektocht
// (in meters, niet in reistijd) die de plaats via die tak bereikt zonder terug door de kruising te gaan. --write schrijft de
// steekproef naar docs/bewegwijzering_steekproef.md.
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';
import { decodeRoadNet } from '../../game/js/roadgraph.js';
import { buildWayfinding, turnDeg, WAYFIND } from '../../game/js/roadsigns/wayfinding.js';
import { worldDirUrl } from '../lib/worldlocator.mjs';

const arg = (k, d = null) => { const a = process.argv.find((x) => x.startsWith('--' + k + '=')); return a ? a.slice(k.length + 3) : d; };
const world = arg('world') || fileURLToPath(worldDirUrl());
const SAMPLE = Number(arg('sample', 200));
const rows = decodeRoadNet(JSON.parse(zlib.gunzipSync(fs.readFileSync(path.join(world, 'provincie-roads.json.gz'))).toString()));
const places = JSON.parse(fs.readFileSync(path.join(world, 'index-provincie.json'), 'utf8')).global.places;
const res = buildWayfinding(rows, places);
const { graph: G, points: P, boards } = res;
const fails = {};
const bad = (k, msg) => { (fails[k] = fails[k] || []).push(msg); };

// de richting van een tak op s m (eigen meting, langs de knopen van de tak)
function dirAt(pts, x0, y0, s) {
  let acc = 0;
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1], b = pts[i], L = Math.hypot(G.xs[b] - G.xs[a], G.ys[b] - G.ys[a]);
    if (acc + L >= s) { const t = (s - acc) / (L || 1), x = G.xs[a] + (G.xs[b] - G.xs[a]) * t, y = G.ys[a] + (G.ys[b] - G.ys[a]) * t, l = Math.hypot(x - x0, y - y0) || 1; return [(x - x0) / l, (y - y0) / l]; }
    acc += L;
  }
  const e = pts[pts.length - 1], l = Math.hypot(G.xs[e] - x0, G.ys[e] - y0) || 1;
  return [(G.xs[e] - x0) / l, (G.ys[e] - y0) / l];
}

// een zoektocht in meters vanaf de eerste knoop van een tak naar de knoop van een plaats, zonder de kruising (of de ring)
function reaches(start, target, skip, maxM) {
  const dist = new Map([[start, 0]]), heap = [[0, start]];
  const pop = () => { let bi = 0; for (let i = 1; i < heap.length; i++) if (heap[i][0] < heap[bi][0]) bi = i; return heap.splice(bi, 1)[0]; };
  let steps = 0;
  while (heap.length && steps++ < 400000) {
    if (heap.length > 4000) heap.sort((a, b) => a[0] - b[0]).splice(2000);
    const [d, u] = pop();
    if (u === target) return d;
    if (d > maxM || d > dist.get(u)) continue;
    for (let k = G.start[u]; k < G.start[u + 1]; k++) {
      if (!G.nout[k]) continue;
      const v = G.nb[k];
      if (skip.has(v)) continue;
      const nd = d + G.el[G.ne[k]];
      if (nd < (dist.get(v) ?? Infinity)) { dist.set(v, nd); heap.push([nd, v]); }
    }
  }
  return -1;
}

const destByName = new Map(res.dests.map((d) => [d.name, d]));
let checked = 0, lines = 0;
const sampleIdx = new Set();
const step = Math.max(1, Math.floor(boards.length / SAMPLE));
for (let i = 0; i < boards.length && sampleIdx.size < SAMPLE; i += step) sampleIdx.add(i);
const sampleRows = [];
let reachChecks = 0, reachFails = 0;
boards.forEach((b, bi) => {
  checked++;
  const names = b.panels.flatMap((p) => p.lines.map((l) => l.n));
  lines += names.length;
  if (new Set(names).size !== names.length) bad('dubbel', `bord ${bi} (${b.kind}): ${names.join(', ')}`);
  if (names.length > WAYFIND.maxLines && b.kind !== 'K7-bevestiging') bad('regels', `bord ${bi}: ${names.length} regels`);
  for (const p of b.panels) {
    for (let i = 1; i < p.lines.length; i++) if (p.lines[i].km < p.lines[i - 1].km) bad('volgorde', `bord ${bi}: ${p.lines.map((l) => l.n + ' ' + l.km).join(', ')}`);
    for (const l of p.lines) if (!(l.km > 0) || l.km > 150) bad('bereik', `bord ${bi}: ${l.n} ${l.km} km`);
    for (const l of p.lines) if (l.n === 'de Grunn' || /\bGrunn\b/.test(l.n)) bad('spelling', `bord ${bi}: ${l.n}`);
  }
  // de pijlhoek tegen de echte tak (niet bij een bevestigingsbord: dat wijst niet)
  if (b.kind !== 'K7-bevestiging') {
    const pt = P[b.point], ent = pt.arms[b.arm];
    const cx = pt.ring >= 0 ? pt.x : G.xs[pt.node], cy = pt.ring >= 0 ? pt.y : G.ys[pt.node];
    const [ex, ey] = dirAt(ent.pts, cx, cy, 20);
    for (const p of b.panels) {
      const a = pt.arms[p.arm];
      if (!a) continue;
      const ok = [15, 30].some((s) => { const [dx, dy] = dirAt(a.pts, cx, cy, s); return Math.abs(turnDeg(-ex, -ey, dx, dy) - p.deg) <= 10; });
      if (!ok) bad('pijlhoek', `bord ${bi} (${b.kind}) bij ${Math.round(pt.x)},${Math.round(pt.y)}: pijl ${p.deg} graden`);
    }
  }
  if (!sampleIdx.has(bi)) return;
  sampleRows.push(`| ${sampleRows.length + 1} | ${b.kind} | ${Math.round(b.x)}, ${Math.round(b.y)} | ${b.panels.map((p) => (b.kind === 'K7-bevestiging' ? '' : (p.deg > 0 ? '+' : '') + p.deg + '° ') + p.lines.map((l) => `${l.n} ${String(l.km).replace('.', ',')}`).join(' / ')).join(' · ')} |`);
  // bereikbaar via die tak: een eigen zoektocht in meters
  const pt = P[b.point];
  const skip = new Set(pt.ring >= 0 ? res.rings.rings[pt.ring].nodes : [pt.node]);
  for (const p of b.panels) {
    const a = pt.arms[b.kind === 'K7-bevestiging' ? b.arm : p.arm];
    if (!a) continue;
    for (const l of p.lines) {
      const d = destByName.get(l.n);
      if (!d) { bad('bereikbaar', `bord ${bi}: ${l.n} is geen bestemming`); continue; }
      reachChecks++;
      const m = reaches(G.nb[a.k], d.node, skip, l.km * 1000 * 1.6 + 2000);
      if (m < 0) { reachFails++; bad('bereikbaar', `bord ${bi} bij ${Math.round(pt.x)},${Math.round(pt.y)}: ${l.n} niet bereikt via de tak`); }
    }
  }
});

const total = Object.values(fails).reduce((s, l) => s + l.length, 0);
console.log(`bewegwijzering_audit: ${checked} borden, ${lines} regels, ${res.stats.points} beslispunten, ${res.stats.rings} rotondes; steekproef ${sampleRows.length} borden, ${reachChecks} routes nagelopen`);
for (const [k, l] of Object.entries(fails)) { console.log(`  ${k}: ${l.length}`); for (const m of l.slice(0, 5)) console.log('    ' + m); }
// norm: geen dubbele namen, geen te lange borden, volgorde en spelling foutloos; pijlhoek en bereikbaarheid hooguit 2 procent
const pct = (k, of) => (fails[k] ? fails[k].length : 0) / Math.max(1, of);
const hard = ['dubbel', 'regels', 'volgorde', 'spelling', 'bereik'].some((k) => fails[k]);
const soft = pct('pijlhoek', checked) > 0.02 || reachFails > reachChecks * 0.02;
if (process.argv.includes('--write')) {
  const md = `# Bewegwijzering: steekproef

Gemaakt door \`node scripts/world/bewegwijzering_audit.mjs --write\` op de gebouwde wereld (${res.stats.boards} borden, ${res.stats.points} beslispunten, ${res.stats.rings} rotondes). Elk ${step}e bord; de hoek is die van de pijl (0 = rechtdoor, + = rechtsaf), de km de afstand over de weg. Zie docs/BEWEGWIJZERING.md.

| # | soort | plek (x, y, m) | pijlen en bestemmingen |
|---|---|---|---|
${sampleRows.join('\n')}
`;
  fs.writeFileSync(new URL('../../docs/bewegwijzering_steekproef.md', import.meta.url), md);
  // voorbeelden voor de galerij (scripts/roadsigns_gallery.mjs): per soort een vaste reeks echte borden, rond de stad eerst
  const want = { K7: 16, K6: 10, 'K7-bevestiging': 10, 'K-plattegrond': 10 };
  const ex = [];
  const byD = [...boards.keys()].sort((i, j) => Math.hypot(boards[i].x, boards[i].y) - Math.hypot(boards[j].x, boards[j].y));
  for (const [k, n] of Object.entries(want)) {
    const of = byD.filter((i) => boards[i].kind === k);
    const st = Math.max(1, Math.floor(of.length / n));
    for (let i = 0; i < of.length && ex.filter((e) => e.kind === k).length < n; i += st) { const b = boards[of[i]]; ex.push({ kind: b.kind, x: Math.round(b.x), y: Math.round(b.y), panels: b.panels.map((p) => ({ deg: p.deg, lines: p.lines })) }); }
  }
  fs.writeFileSync(new URL('../../docs/bewegwijzering_voorbeelden.json', import.meta.url), JSON.stringify(ex, null, 0).replace(/\},\{"kind"/g, '},\n{"kind"') + '\n');
  console.log('  voorbeelden geschreven: docs/bewegwijzering_voorbeelden.json (' + ex.length + ')');
  console.log('  steekproef geschreven: docs/bewegwijzering_steekproef.md');
}
console.log(hard || soft ? `FOUT (${total} meldingen)` : 'ok');
process.exit(hard || soft ? 1 : 0);
