// Maakt docs/hero-vergelijk.html (zelfstandig, zonder foto's: afwijkingen voor en na, BAG-omtrek tegen modelomtrek in SVG, gevelschema, feedbackknoppen)
// en docs/HERO-VERGELIJK-19-12.md uit scripts/hero/vergelijk_data.mjs, de modellen zelf en (als aanwezig) de scores van de goedkope pijplijn.
//   node scripts/hero/vergelijk_rapport.mjs
import fs from 'node:fs';
import path from 'node:path';
import '../node3d.mjs';
import { heroBuildings } from '../lib/gebouw_bronnen.mjs';
import { HERO_VERGELIJK } from './vergelijk_data.mjs';
import { steekproef } from './kerken_steekproef.mjs';
const CP = await import('../../game/js/churchplan.js');
const LK = await import('../../game/js/landmarkkit.js');
const root = process.cwd();
const bag = JSON.parse(fs.readFileSync(path.join(root, 'scripts/lib/hero_bag_footprints.json'), 'utf8')).footprints;
let scores = {};
try { scores = JSON.parse(fs.readFileSync(path.join(root, 'data/cache/gebouwvergelijk/score.json'), 'utf8')); } catch { /* geen pijplijnscores */ }
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

const inTri = (x, y, a, b, c) => { const d = (b[1] - c[1]) * (a[0] - c[0]) + (c[0] - b[0]) * (a[1] - c[1]); if (Math.abs(d) < 1e-9) return false; const l1 = ((b[1] - c[1]) * (x - c[0]) + (c[0] - b[0]) * (y - c[1])) / d, l2 = ((c[1] - a[1]) * (x - c[0]) + (a[0] - c[0]) * (y - c[1])) / d; return l1 >= 0 && l2 >= 0 && l1 + l2 <= 1; };
const inPoly = (P, x, y) => { let c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const a = P[i], b = P[j]; if ((a[1] > y) !== (b[1] > y) && x < ((b[0] - a[0]) * (y - a[1])) / (b[1] - a[1]) + a[0]) c = !c; } return c; };
// plan van het model (alle driehoeken boven 0,5 m op het grondvlak geprojecteerd) als raster van 1 m: Set van 'ix,iz'
function planMask(groups, cell = 1) {
  const S = new Set();
  for (const g of groups) for (let i = 0; i < g.p.length; i += 9) {
    const a = [g.p[i], g.p[i + 2]], b = [g.p[i + 3], g.p[i + 5]], c = [g.p[i + 6], g.p[i + 8]];
    if (Math.min(g.p[i + 1], g.p[i + 4], g.p[i + 7]) > 60) continue;
    const x0 = Math.floor(Math.min(a[0], b[0], c[0]) / cell), x1 = Math.ceil(Math.max(a[0], b[0], c[0]) / cell), z0 = Math.floor(Math.min(a[1], b[1], c[1]) / cell), z1 = Math.ceil(Math.max(a[1], b[1], c[1]) / cell);
    for (let ix = x0; ix < x1; ix++) for (let iz = z0; iz < z1; iz++) if (inTri((ix + 0.5) * cell, (iz + 0.5) * cell, a, b, c)) S.add(ix + ',' + iz);
  }
  return S;
}
function contourSvg(poly, mask, cell = 1, w = 260) {
  const pts = poly.flat(), xs = [...pts.filter((_, i) => i % 2 === 0)], zs = [...pts.filter((_, i) => i % 2)];
  for (const k of mask) { const [x, z] = k.split(',').map(Number); xs.push(x * cell, (x + 1) * cell); zs.push(z * cell, (z + 1) * cell); }
  const x0 = Math.min(...xs), x1 = Math.max(...xs), z0 = Math.min(...zs), z1 = Math.max(...zs), sc = w / Math.max(x1 - x0, z1 - z0, 1), h = (z1 - z0) * sc + 4;
  // lopen van aaneengesloten cellen per rij tot een rechthoek samenvoegen (klein bestand)
  const rowsZ = new Map();
  for (const k of mask) { const [x, z] = k.split(',').map(Number); if (!rowsZ.has(z)) rowsZ.set(z, []); rowsZ.get(z).push(x); }
  let rects = '';
  for (const [z, xsRow] of rowsZ) { xsRow.sort((a, b) => a - b); let a = xsRow[0], b = a; for (let i = 1; i <= xsRow.length; i++) { if (i < xsRow.length && xsRow[i] === b + 1) { b = xsRow[i]; continue; } rects += `<rect x="${((a * cell - x0) * sc + 2).toFixed(1)}" y="${((z * cell - z0) * sc + 2).toFixed(1)}" width="${((b - a + 1) * cell * sc + 0.4).toFixed(1)}" height="${(cell * sc + 0.4).toFixed(1)}"/>`; a = xsRow[i]; b = a; } }
  const d = poly.map((p, i) => `${i ? 'L' : 'M'}${((p[0] - x0) * sc + 2).toFixed(1)},${((p[1] - z0) * sc + 2).toFixed(1)}`).join('') + 'Z';
  return `<svg viewBox="0 0 ${w + 4} ${h.toFixed(0)}" width="${w + 4}" class="c"><g fill="#c2410c" fill-opacity="0.45">${rects}</g><path d="${d}" fill="none" stroke="#2a6fbb" stroke-width="1.6"/></svg>`;
}
function jacc(poly, mask, cell = 1) {
  let I = 0, U = 0;
  const seen = new Set();
  const pts = poly.flat(), xs = pts.filter((_, i) => i % 2 === 0), zs = pts.filter((_, i) => i % 2);
  for (let ix = Math.floor(Math.min(...xs) / cell) - 1; ix <= Math.ceil(Math.max(...xs) / cell) + 1; ix++) for (let iz = Math.floor(Math.min(...zs) / cell) - 1; iz <= Math.ceil(Math.max(...zs) / cell) + 1; iz++) {
    const k = ix + ',' + iz, a = inPoly(poly, (ix + 0.5) * cell, (iz + 0.5) * cell), b = mask.has(k); seen.add(k);
    if (a && b) I++; if (a || b) U++;
  }
  for (const k of mask) if (!seen.has(k)) U++;
  return U ? I / U : 0;
}
const schema = (s, label, col) => { if (!s) return ''; const w = 18, h = 12, gap = 3; let o = `<svg viewBox="0 0 ${s.bays * (w + gap) + 4} ${s.floors * (h + gap) + 14}" width="${Math.min(200, s.bays * 14 + 10)}" class="s"><text x="2" y="9" font-size="8" fill="#666">${esc(label)}</text>`; for (let f = 0; f < s.floors; f++) for (let b = 0; b < s.bays; b++) o += `<rect x="${2 + b * (w + gap)}" y="${12 + (s.floors - 1 - f) * (h + gap)}" width="${w}" height="${h}" fill="${col}" fill-opacity="0.5"/>`; return o + '</svg>'; };

const buildings = heroBuildings();
const rows = [];
for (const v of HERO_VERGELIJK) {
  const slug = v.slug === 'euroborg' ? 'euroborg_1' : v.slug;
  const b = buildings.find((x) => x.slug === slug);
  let svg = '', j = null;
  if (b) {
    const f = bag.find((q) => q.entry === b.fp.entry && (q.key === b.fp.key || q.entry === 'euroborg' || q.entry === 'forum') && (q.n || 0) === (b.fp.n || 0)) || bag.find((q) => q.entry === b.fp.entry && q.key === b.fp.key);
    if (f) {
      const o = f.pts.flat(), poly = CP.toLocal(o, { x: b.fp.x, y: b.fp.y, angle: b.fp.angle });
      const mask = planMask(b.build(0));
      j = jacc(poly, mask);
      svg = contourSvg(poly, mask);
    }
  }
  rows.push({ ...v, svg, j, score: scores[slug] || null });
}
// kerken
const items = JSON.parse(fs.readFileSync(path.join(root, 'game/landmarkkits.json'), 'utf8')).items;
const kerken = steekproef().map((c) => {
  const it = items[c.i], p = LK.landmarkParams(it);
  let svg = '', j = null;
  if (p.rects) {
    const box = LK.outlineBox(it.o), cz = (p.y - box.y) * Math.cos(box.angle) - (p.x - box.x) * Math.sin(box.angle);
    const poly = CP.toLocal(it.o, box).map(([u, v]) => [u, v - cz]);
    const mask = new Set();
    for (const r of p.rects) for (let ix = Math.floor(r.x0); ix < Math.ceil(r.x1); ix++) for (let iz = Math.floor(r.z0); iz < Math.ceil(r.z1); iz++) mask.add(ix + ',' + iz);
    j = jacc(poly, mask); svg = contourSvg(poly, mask, 1, 180);
  }
  return { ...c, p, svg, j, score: scores['kit_' + c.i] || null };
});

const stat = (s) => (s === 'hersteld' ? 'ok' : s === 'open' ? 'bad' : 'none');
const html = `<!doctype html><html lang="nl"><head><meta charset="utf-8"><title>Herogebouwen en kerken: vergelijking met straatbeelden</title><style>
body{font:14px system-ui,sans-serif;max-width:1100px;margin:1rem auto;padding:0 1rem;color:#222;background:#fbfaf7}
.g{border:1px solid #d8d2c4;border-left:6px solid #999;margin:.8rem 0;padding:.4rem .8rem;background:#fff}.g h2{font-size:1.05rem;margin:.2rem 0}.g h2 small{color:#888;font-weight:400}
table{border-collapse:collapse;font-size:12px;width:100%}td,th{border:1px solid #e6e0d2;padding:2px 5px;text-align:left;vertical-align:top}
.hoog{color:#b91c1c;font-weight:600}.midden{color:#b45309}.laag{color:#555}.ok{color:#166534}.bad{color:#b45309}.none{color:#666}
.fl{display:flex;gap:1rem;flex-wrap:wrap}.c{background:#f4f1ea}.s{background:#f4f1ea}.tx{width:60%}button{padding:.4rem .8rem}h1{font-size:1.3rem}h3{margin-top:1.5rem}</style></head><body>
<h1>Herogebouwen en kerken: vergelijking met straatbeelden en vrije foto's (19-12)</h1>
<p>Zonder foto's. Bronnen: Mapillary-bijdragers (CC BY-SA 4.0) en Wikimedia Commons (CC0, CC BY, CC BY-SA; alleen uploader-handles in het logboek buiten git). Blauw = BAG-omtrek, oranje = plan van het model (1 m raster); Jaccard = overlap. Gevelschema: aantal traveeen en verdiepingen, model (blauw) tegen wat de beelden toonden (groen). Zekerheid: wat ik niet kon zien staat als "vermoed" of "niet te beoordelen".</p>
<h3>De herogebouwen</h3>
${rows.map((r) => `<section class="g" data-slug="${esc(r.slug)}"><h2>${esc(r.naam)} <small>${esc(r.slug)}</small></h2>
<p>Beelden bekeken: Mapillary ${r.beelden.mapillary}, Commons ${r.beelden.commons} (${esc(r.beelden.kanten)}).${r.j != null ? ` Plan tegen BAG-omtrek: Jaccard ${r.j.toFixed(2)}.` : ''}${r.score && r.score.score != null ? ` Pijplijnscore: ${Math.round(r.score.score * 100)} (${esc(r.score.status)}).` : ''}</p>
<div class="fl">${r.svg}${r.schema ? schema(r.schema.model, 'model (na)', '#2a6fbb') + schema(r.schema.beeld, 'beelden', '#166534') : ''}</div>
<table><tr><th>afwijking</th><th>ernst</th><th>zekerheid</th><th>status</th><th>na herstel</th></tr>${r.afwijkingen.map((a) => `<tr><td>${esc(a.tekst)}</td><td class="${a.ernst}">${a.ernst}</td><td>${a.zeker}</td><td class="${stat(a.status)}">${esc(a.status)}</td><td>${esc(a.na)}</td></tr>`).join('')}</table>
<p class="fb"><label><input type="radio" name="f_${esc(r.slug)}" value="Goed"> Goed</label> <label><input type="radio" name="f_${esc(r.slug)}" value="Aanpassen"> Aanpassen</label> <label><input type="radio" name="f_${esc(r.slug)}" value="Weg"> Weg</label> <input type="text" class="tx" placeholder="opmerking"></p></section>`).join('\n')}
<h3>De kerken van de steekproef (${kerken.length})</h3>
<p>Per kerk: type, plan uit de BAG-omtrek (blauw) tegen de rechthoeken van het model (oranje). De vergelijking per type staat in docs/KERKEN-VERGELIJK.md.</p>
${kerken.map((k) => `<section class="g" data-slug="kerk_${k.i}"><h2>${esc(k.name || 'kerk zonder naam')} <small>kerk_${k.i} - ${esc(k.ctype)} - ${k.len} x ${k.wid} m - toren ${esc(k.tower)}, koor ${esc(k.choir)}</small></h2>
<p>${k.j != null ? `Plan tegen BAG-omtrek: Jaccard ${k.j.toFixed(2)}. ` : 'Geen planrechthoeken (ruine of te weinig omtrek). '}${k.score && k.score.score != null ? `Pijplijnscore: ${Math.round(k.score.score * 100)} (${esc(k.score.status)}).` : ''}</p>
<div class="fl">${k.svg}</div>
<p class="fb"><label><input type="radio" name="f_kerk_${k.i}" value="Goed"> Goed</label> <label><input type="radio" name="f_kerk_${k.i}" value="Aanpassen"> Aanpassen</label> <label><input type="radio" name="f_kerk_${k.i}" value="Weg"> Weg</label> <input type="text" class="tx" placeholder="opmerking"></p></section>`).join('\n')}
<p><button id="kopieer">Kopieer mijn feedback</button> <span id="mel"></span></p>
<script>document.getElementById('kopieer').onclick=function(){var t=[];document.querySelectorAll('.g').forEach(function(g){var r=g.querySelector('input[type=radio]:checked'),x=g.querySelector('.tx').value;if(r||x)t.push(g.dataset.slug+': '+(r?r.value:'-')+(x?' - '+x:''))});var s=t.join('\\n')||'(geen feedback)';(navigator.clipboard?navigator.clipboard.writeText(s):Promise.reject()).then(function(){document.getElementById('mel').textContent='gekopieerd'},function(){var a=document.createElement('textarea');a.value=s;document.body.appendChild(a);a.select();document.execCommand('copy');a.remove();document.getElementById('mel').textContent='gekopieerd'})};</script>
</body></html>`;
fs.writeFileSync(path.join(root, 'docs/hero-vergelijk.html'), html);

const cnt = (r, e) => r.afwijkingen.filter((a) => a.ernst === e && a.status !== 'geen afwijking').length;
const md = `# Herogebouwen en kerken vergeleken met straatbeelden (19-12)

Aanleiding (eigenaar, 19-12): "Vergelijk alle herogebouwen maar eens met streetviewdata. De kerken lijken ook nog niet goed." Google Street View is niet toegestaan; als straatbeeld is Mapillary gebruikt (CC BY-SA 4.0, bijdragers van Mapillary), aangevuld met vrije foto's van Wikimedia Commons (CC0, CC BY, CC BY-SA; alleen tijdens de ontwikkeling opgehaald, constitution 4). Er staan geen beelden in git, docs of galerij; gezichten en kentekens zijn door Mapillary vervaagd en komen nergens in de beschrijvingen. Image-id's staan in het logboek buiten git (\`data/cache/gebouwvergelijk/<gebouw>/mapillary/meta.json\`).

Rapport voor de eigenaar zonder foto's, met feedbackknoppen: [hero-vergelijk.html](hero-vergelijk.html). Kerken: [KERKEN-VERGELIJK.md](KERKEN-VERGELIJK.md). De herbruikbare pijplijn voor alle custom gebouwen: [GEBOUW-BEELDVERGELIJK-19-12.md](GEBOUW-BEELDVERGELIJK-19-12.md). Tests: \`node scripts/hero_vergelijk_test.mjs\`.

Prinsenhof, Provinciehuis en Academiegebouw worden door een andere agent herbouwd naar hun samengestelde BAG-contour; ze zijn alleen met de pijplijnscore meegenomen ("in uitvoering").

## Per gebouw

| Gebouw | Beelden bekeken (aantal, kanten) | Afwijkingen (hoog / midden / laag) | Hersteld | Onzeker of niet te beoordelen |
| --- | --- | --- | --- | --- |
${rows.map((r) => {
  const open = r.afwijkingen.filter((a) => a.status === 'open' || a.status === 'niet te beoordelen' || a.status === 'in uitvoering');
  const fixed = r.afwijkingen.filter((a) => a.status === 'hersteld');
  return `| ${r.naam} | Mapillary ${r.beelden.mapillary}, Commons ${r.beelden.commons}; ${r.beelden.kanten} | ${cnt(r, 'hoog')} / ${cnt(r, 'midden')} / ${cnt(r, 'laag')} | ${fixed.length ? 'ja: ' + fixed.map((a) => a.na || a.tekst).join('; ') : 'nee'} | ${open.map((a) => a.tekst + ' (' + a.status + ', ' + a.zeker + ')').join('; ') || '-'} |`;
}).join('\n')}

## Afwijkingen in detail

${rows.map((r) => `### ${r.naam}\n\n${r.afwijkingen.map((a) => `- [${a.ernst}, ${a.zeker}] ${a.tekst}: **${a.status}**${a.na ? ' (' + a.na + ')' : ''}`).join('\n')}\n`).join('\n')}
## Plan tegen de BAG-omtrek (Jaccard van het modelplan met de omtrek, 1 m raster)

${rows.filter((r) => r.j != null).map((r) => `- ${r.naam}: ${r.j.toFixed(2)}`).join('\n')}

## Wat in Electron beoordeeld moet worden

Alles hierboven is vastgesteld aan beelden van straatniveau en foto's en getoetst met maten en kleuren in node (software-renderer, vlakke belichting, geen textuur); niets is in het spel zelf gezien. In Electron: de kleur van baksteen, natuursteen, koper en leien bij daglicht en bij avond; de Martinitoren van 300 tot 1.500 m (de lantaarn en spits); het Stadhuis en de Korenbeurs aan de Grote Markt naast de Martinikerk (puntgevels); het middenpaviljoen van de Stadsschouwburg; de Peperbus tegen de skyline; of de trommel van het Museum zilver genoeg leest; en de driehoeken en bouwtijden (geen frame boven 33,3 ms).
`;
fs.writeFileSync(path.join(root, 'docs/HERO-VERGELIJK-19-12.md'), md);
console.log('geschreven: docs/hero-vergelijk.html, docs/HERO-VERGELIJK-19-12.md', rows.length, 'heroes', kerken.length, 'kerken');
