// Bouwt de kledinggalerijen (#1151): docs/kleding-galerij.html (alle herkenbare outfits als platte patroonkaarten: voor, rug, op afstand, met de onderdelenlijst, het
// kleurhistogram en de begroting, plus de hele patroonatlas) en docs/kleding-3d.html (de 3D-galerij met draaibare figuren, de stukken met driehoekenaantallen en
// feedbackknoppen, zie scripts/lib/kleding_galerij3d.mjs). Deterministisch.
//   node scripts/kleding_galerij.mjs          schrijft beide bestanden
//   node scripts/kleding_galerij.mjs --check  controleert dat ze bij de code passen (exit 1 zo niet)
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { OUTFIT_DEFS, outfitCard, cardRegion, histogram, detailFor, detailBudget, surfaceOf, DEFAULT_BODY, DETAIL_BUDGET, DETAIL_VERSION, checkHerkenning, onderdelenLijst, REFLECT } from '../game/js/outfitdetail.js';
import { ATLAS, CELL_IDS, cellRect, texel, CHANNELS } from '../game/js/outfitatlas.js';
import { pieceLabel, piecePrice } from '../game/js/clothingdata.js';
import './node3d.mjs';   // de 3D-galerij bouwt de echte figuren (modulaire mens, kledingvolume.js) in node
export const { galerij3dHtml } = await import('./lib/kleding_galerij3d.mjs');

const FILE = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'docs', 'kleding-galerij.html');
const FILE3D = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'docs', 'kleding-3d.html');
const css = (hex) => '#' + (hex >>> 0).toString(16).padStart(6, '0');
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

// rechthoeken uit een raster: eerst per rij gelijke stukken samen, dan gelijke stukken in opeenvolgende rijen op elkaar gestapeld
function rectsOf(w, h, at, px, ox = 0, oy = 0) {
  const out = [];
  let open = new Map();
  for (let j = 0; j <= h; j++) {
    const next = new Map();
    let i = 0;
    while (j < h && i < w) {
      const c = at(i, j);
      if (c == null) { i++; continue; }
      let e = i + 1;
      while (e < w && at(e, j) === c) e++;
      const key = `${i}|${e}|${c}`, prev = open.get(key);
      if (prev) { prev.n++; next.set(key, prev); open.delete(key); } else next.set(key, { i, e, c, j, n: 1 });
      i = e;
    }
    for (const r of open.values()) out.push(`<rect x="${(ox + r.i) * px}" y="${(oy + r.j) * px}" width="${(r.e - r.i) * px}" height="${r.n * px}" fill="${css(r.c)}"/>`);
    open = next;
  }
  return out;
}
function svgCard(card, px = 5) {
  const rects = rectsOf(card.w, card.h, (i, j) => card.rows[j][i], px);
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${card.w * px}" height="${card.h * px}" viewBox="0 0 ${card.w * px} ${card.h * px}" shape-rendering="crispEdges">${rects.join('')}</svg>`;
}
const CH_COLORS = [0x1e9e56, 0xe8e6e0, 0xc9a24a, 0x26262a];
function svgAtlas(px = 3) {
  const rects = [];
  for (const id of CELL_IDS) {
    const r = cellRect(id);
    rects.push(...rectsOf(r.w, r.h, (x, y) => { const c = texel(id, x, y); return c === '.' ? null : c === 'r' ? REFLECT : CH_COLORS[CHANNELS[c]]; }, px, r.x, r.y));
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${ATLAS.width * px}" height="${ATLAS.height * px}" style="background:#4a4f57" shape-rendering="crispEdges">${rects.join('')}</svg>`;
}

export function galerijHtml() {
  const sf = surfaceOf(DEFAULT_BODY);
  const out = [];
  out.push(`<!doctype html><html lang="nl"><head><meta charset="utf-8"><title>Kleding met detail: galerij van herkenbare outfits</title>
<style>body{font:14px/1.4 system-ui,sans-serif;margin:24px;background:#22262c;color:#e8e6e0}h1{font-size:22px}h2{font-size:17px;margin:0 0 4px}section{background:#2c3138;border-radius:8px;padding:14px;margin:0 0 18px}
.k{display:flex;gap:14px;flex-wrap:wrap;align-items:flex-start}figure{margin:0}figcaption{font-size:12px;color:#aab}table{border-collapse:collapse;font-size:12px}td,th{border:1px solid #444;padding:2px 6px;text-align:left}.fout{color:#ff8a7a}.goed{color:#8fd49a}code{color:#c9a24a}</style></head><body>
<h1>Kleding met detail: herkenbare outfits</h1>
<p>Gegenereerd door <code>scripts/kleding_galerij.mjs</code> (detailversie ${DETAIL_VERSION}). Alle kaarten zijn platte patroonkaarten: wat je ziet is de kleurverdeling over hoofd, romp, benen en schoenen, niet de mesh. Afstand is wat blijft op 30 tot 50 m (alleen de grote kleurblokken); dichtbij toont ook kragen, zakken, riem, embleem en tekst. Alles is nog niet bekeken in het spel. De kleding met volume (jassen, broeken, schoenen, hoeden) staat in de 3D-galerij: <a href="kleding-3d.html">kleding-3d.html</a>.</p>
<p>Budget per figuur: hoogstens ${DETAIL_BUDGET.trisNear} driehoeken dichtbij, ${DETAIL_BUDGET.trisFar} op afstand, vier extra meshes in het eigen model en nul extra drawcalls in het modulaire model (het zit in de geometrie van het lijf), nul extra materialen.</p>`);
  for (const d of OUTFIT_DEFS) {
    const near = outfitCard(d.worn, { side: 'voor', level: 1 }), back = outfitCard(d.worn, { side: 'rug', level: 1 }), far = outfitCard(d.worn, { side: 'voor', level: 0 });
    const e = detailFor(d.worn);
    const b1 = detailBudget(e, sf, 1), b0 = detailBudget(e, sf, 0);
    const fails = checkHerkenning(d);
    const hist = histogram(cardRegion(far, 'romp'));
    const hrows = Object.entries(hist).sort((a, b) => b[1] - a[1]).slice(0, 5).map(([k, v]) => `${k} ${(v * 100).toFixed(0)}%`).join(', ');
    const stukken = Object.values(d.worn).map((p) => `<tr><td>${esc(pieceLabel(p))}</td><td><code>${esc(p)}</code></td><td>${piecePrice(p)}</td></tr>`).join('');
    const delen = onderdelenLijst(d.worn).map((o) => `${o.soort}${o.vak ? ' ' + o.vak : ''}${o.lod ? '' : ' (afstand)'}`);
    out.push(`<section id="${d.id}"><h2>${esc(d.label)} <small>(rol ${esc(d.rol)})</small></h2><div class="k">
<figure>${svgCard(near)}<figcaption>voor, dichtbij</figcaption></figure><figure>${svgCard(back)}<figcaption>rug, dichtbij</figcaption></figure><figure>${svgCard(far)}<figcaption>op afstand</figcaption></figure>
<div><table><tr><th>Stuk</th><th>Id</th><th>Prijs</th></tr>${stukken}</table>
<p>Romp op afstand: ${esc(hrows)}<br>Driehoeken: ${b1.tris} dichtbij (${b1.quads} vlakken), ${b0.tris} op afstand<br><span class="${fails.length ? 'fout' : 'goed'}">${fails.length ? esc(fails.join('; ')) : 'herkenbaar volgens de definitie'}</span></p>
<p>Onderdelen: ${esc(delen.join(', ') || 'geen extra detail')}</p></div></div></section>`);
  }
  out.push(`<section id="atlas"><h2>Patroonatlas (${ATLAS.cols} x ${ATLAS.rows} vakken van ${ATLAS.cellW} x ${ATLAS.cellH} texels)</h2><p>Kanaal a groen, b wit, c goud, d antraciet, reflecterend lichtgeel. Vakken in volgorde: ${esc(CELL_IDS.join(', '))}.</p>${svgAtlas()}</section></body></html>\n`);
  return out.join('\n');
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url))) {
  const files = [[FILE, galerijHtml(), 'docs/kleding-galerij.html'], [FILE3D, galerij3dHtml(), 'docs/kleding-3d.html']];
  if (process.argv.includes('--check')) {
    let bad = 0;
    for (const [file, html, naam] of files) {
      const cur = fs.existsSync(file) ? fs.readFileSync(file, 'utf8').replace(/\r\n/g, '\n') : '';
      if (cur !== html) { console.log(`${naam} klopt niet meer: draai node scripts/kleding_galerij.mjs`); bad++; }
    }
    if (bad) process.exit(1);
    console.log('kleding-galerij: actueel (platte kaarten en 3D)');
  } else for (const [file, html, naam] of files) { fs.writeFileSync(file, html); console.log(`geschreven: ${naam} (${html.length} tekens)`); }
}
