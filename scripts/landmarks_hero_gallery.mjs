// Hero-landmarks: de galerij (docs/landmarks-galerij.html): per landmark de data (driehoeken per niveau, maten, coordinaten) en drie vlakken
// als statische SVG-silhouetten (voor, zij, boven) van het heroniveau, voor beeldcontrole zonder spel. Alles komt uit de modellen zelf
// (herotest_lib.mjs), er is geen browser nodig.
//   node scripts/landmarks_hero_gallery.mjs            schrijft docs/landmarks-galerij.html
//   node scripts/landmarks_hero_gallery.mjs --check    exit 1 als het bestand niet meer klopt met de modellen
import fs from 'node:fs';
import { K, R, F, buildModel, instances } from './lib/herotest_lib.mjs';

const UIT = new URL('../docs/landmarks-galerij.html', import.meta.url);
const CELLS = 150;

// Rasteriseer de driehoeken van een model in een vlak (axes: welke twee coordinaten, v omhoog) naar rijen runs
function silhouette(B, ax, ay, flipX = false) {
  const tris = [];
  let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
  for (const g of B.groups) for (let i = 0; i < g.p.length; i += 9) {
    const t = [0, 1, 2].map((k) => [g.p[i + k * 3 + ax] * (flipX ? -1 : 1), g.p[i + k * 3 + ay]]);
    tris.push(t);
    for (const [x, y] of t) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  }
  const cell = Math.max(x1 - x0, y1 - y0) / CELLS;
  const W = Math.ceil((x1 - x0) / cell) + 1, H = Math.ceil((y1 - y0) / cell) + 1;
  const grid = new Uint8Array(W * H);
  for (const t of tris) {
    const [a, b, c] = t;
    const minx = Math.max(0, Math.floor((Math.min(a[0], b[0], c[0]) - x0) / cell)), maxx = Math.min(W - 1, Math.floor((Math.max(a[0], b[0], c[0]) - x0) / cell));
    const miny = Math.max(0, Math.floor((Math.min(a[1], b[1], c[1]) - y0) / cell)), maxy = Math.min(H - 1, Math.floor((Math.max(a[1], b[1], c[1]) - y0) / cell));
    const d = (b[1] - c[1]) * (a[0] - c[0]) + (c[0] - b[0]) * (a[1] - c[1]);
    if (Math.abs(d) < 1e-12) { for (let gy = miny; gy <= maxy; gy++) for (let gx = minx; gx <= maxx; gx++) grid[gy * W + gx] = 1; continue; }
    for (let gy = miny; gy <= maxy; gy++) for (let gx = minx; gx <= maxx; gx++) {
      const px = x0 + (gx + 0.5) * cell, py = y0 + (gy + 0.5) * cell;
      const l1 = ((b[1] - c[1]) * (px - c[0]) + (c[0] - b[0]) * (py - c[1])) / d, l2 = ((c[1] - a[1]) * (px - c[0]) + (a[0] - c[0]) * (py - c[1])) / d, l3 = 1 - l1 - l2;
      const e = cell / Math.max(1e-9, Math.hypot(a[0] - b[0], a[1] - b[1])) * 0; void e;
      if ((l1 >= -0.05 && l2 >= -0.05 && l3 >= -0.05) || (gx >= minx && gx <= maxx && (maxx - minx) <= 1 && (maxy - miny) <= 1)) grid[gy * W + gx] = 1;
    }
  }
  let path = '';
  for (let gy = 0; gy < H; gy++) {
    let run = -1;
    for (let gx = 0; gx <= W; gx++) {
      const on = gx < W && grid[gy * W + gx];
      if (on && run < 0) run = gx;
      if (!on && run >= 0) { path += `M${run} ${H - 1 - gy}h${gx - run}v1h${run - gx}z`; run = -1; }
    }
  }
  return { path, W, H, w: x1 - x0, h: y1 - y0 };
}

const fmt = (v, d = 1) => Number(v).toFixed(d);
function render() {
  const rows = [];
  let cards = '';
  for (const { entry, fp } of instances()) {
    const m0 = buildModel(entry, fp, 0), m1 = buildModel(entry, fp, 1);
    const far = new K.HeroBuilder(1); for (const _ of entry.far(far, { len: fp.len, wid: fp.wid, h: entry.realH })) void _;
    const name = entry.keys[0] + (fp.n ? ` (tribune ${fp.n})` : '');
    const views = [['voor (x-y)', 0, 1], ['zij (z-y)', 2, 1], ['boven (x-z)', 0, 2]].map(([t, ax, ay]) => ({ t, s: silhouette(m0.B, ax, ay) }));
    const b = m0.bbox;
    rows.push(`<tr><td>${name}</td><td>${m0.tris}</td><td>${m1.tris}</td><td>~800 (oude vorm)</td><td>${far.triangleCount}</td><td>${fmt(fp.len)} x ${fmt(fp.wid)}</td><td>${fmt(b.y1)} / ${entry.realH}</td><td>${fmt(fp.x, 2)}, ${fmt(fp.y, 2)}</td></tr>`);
    cards += `<section class="kaart"><h2>${name}</h2><p class="m">hero ${m0.tris} / massa ${m1.tris} / ver ${far.triangleCount} driehoeken &middot; voetafdruk ${fmt(fp.len)} x ${fmt(fp.wid)} m, hoek ${fmt(fp.angle * 180 / Math.PI)}&deg; &middot; kaartpunt (${fmt(fp.x, 2)}, ${fmt(fp.y, 2)}) &middot; hoogte ${fmt(b.y1)} m (echt ${entry.realH} m) &middot; ${m0.solids} massieven</p><div class="v">` +
      views.map(({ t, s }) => { const sc = 180 / Math.max(s.W, s.H); return `<figure><svg viewBox="0 0 ${s.W} ${s.H}" width="${Math.round(s.W * sc)}" height="${Math.round(s.H * sc)}" role="img" aria-label="silhouet ${name} ${t}"><path d="${s.path}" fill="#7a4a3a"/></svg><figcaption>${t}</figcaption></figure>`; }).join('') + '</div></section>\n';
  }
  return `<!doctype html>
<html lang="nl"><head><meta charset="utf-8"><title>Hero-landmarks: galerij</title>
<style>body{font:14px/1.5 system-ui,sans-serif;margin:2rem auto;max-width:1100px;padding:0 1rem;background:#f6f1e7;color:#2b2926}h1{font-size:1.5rem}table{border-collapse:collapse;width:100%;margin:1rem 0}th,td{border:1px solid #cdb58a;padding:.3rem .5rem;text-align:left}th{background:#e6dfcf}.kaart{background:#fff;border:1px solid #cdb58a;border-radius:6px;margin:1rem 0;padding:.5rem 1rem}.kaart h2{font-size:1.1rem;margin:.2rem 0}.m{color:#555;font-size:.85rem;margin:.2rem 0}.v{display:flex;gap:1.5rem;flex-wrap:wrap;align-items:flex-end}figure{margin:.5rem 0}figcaption{font-size:.75rem;color:#666}</style></head><body>
<h1>Hero-landmarks: galerij</h1>
<p>Gegenereerd door <code>scripts/landmarks_hero_gallery.mjs</code> uit de modellen zelf (game/js/landmarks/), voor beeldcontrole zonder spel. De silhouetten zijn het heroniveau, geprojecteerd op drie vlakken. Ontwerp: <a href="LANDMARKS-HERO.md">LANDMARKS-HERO.md</a>.</p>
<table><thead><tr><th>Landmark</th><th>Niveau 0 (hero)</th><th>Niveau 1 (massa)</th><th>Niveau 2</th><th>Niveau 3 (ver)</th><th>Voetafdruk (m)</th><th>Hoogte gebouwd / echt (m)</th><th>Kaartpunt (x, y)</th></tr></thead><tbody>
${rows.join('\n')}
</tbody></table>
${cards}</body></html>
`;
}

const html = render();
if (process.argv.includes('--check')) {
  const huidig = fs.existsSync(UIT) ? fs.readFileSync(UIT, 'utf8') : '';
  if (huidig.replace(/\r\n/g, '\n') !== html) { console.log('docs/landmarks-galerij.html klopt niet meer met de modellen: draai node scripts/landmarks_hero_gallery.mjs'); process.exit(1); }
  console.log('galerij klopt'); process.exit(0);
}
fs.writeFileSync(UIT, html);
console.log(`docs/landmarks-galerij.html geschreven: ${F.HERO_FOOTPRINTS.length} gebouwen, ${(html.length / 1024).toFixed(0)} KB`);
void R;
