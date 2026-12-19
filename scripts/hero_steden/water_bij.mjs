// Water en straatnamen in de OSM-tegels rond een kaartpunt (hulp). node scripts/hero_steden/water_bij.mjs <x> <y> [straal]
import './../node3d.mjs';
import fs from 'node:fs'; import zlib from 'node:zlib'; import path from 'node:path';
const { wgsToWorld, worldToWgs } = await import('../../game/js/rdnew.js');
const SRC = process.env.GDE_PROVINCE_SRC || 'C:/Users/abuis/GIT/GDE-Groningen/.claude/worktrees/integratie-0.74/data/cache/province';
const [X, Y, R] = process.argv.slice(2).map(Number); const rr = R || 120;
const [la0, lo0] = worldToWgs(X, Y);
const seen = new Set();
for (const f of fs.readdirSync(SRC).filter((f) => /^c-?\d+_-?\d+\.json\.gz$/.test(f))) {
  const j = JSON.parse(zlib.gunzipSync(fs.readFileSync(path.join(SRC, f))));
  if (!j.elements.some((e) => e.g && e.g[0] && Math.abs(e.g[0][0] - la0) < 0.01 && Math.abs(e.g[0][1] - lo0) < 0.015)) continue;
  for (const e of j.elements) {
    if (e.type !== 'way' || !e.g || !e.tags || seen.has(e.id)) continue;
    const t = e.tags; if (!(t.waterway || t.natural === 'water' || t.highway)) continue;
    const near = e.g.some(([la, lo]) => { const [x, y] = wgsToWorld(la, lo); return Math.hypot(x - X, y - Y) < rr; });
    if (!near) continue; seen.add(e.id);
    const mid = wgsToWorld(...e.g[Math.floor(e.g.length / 2)]);
    console.log(e.id, t.waterway || t.natural || t.highway, t.name || '', Math.round(mid[0]), Math.round(mid[1]));
  }
}
