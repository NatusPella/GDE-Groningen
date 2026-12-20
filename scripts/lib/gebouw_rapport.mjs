// Rapport van de beeldvergelijking: een zelfstandige HTML zonder foto's (tabellen, kleurblokjes en SVG-profielen, met feedbackknoppen)
// en een kleine JSON-samenvatting. Bronnen: Mapillary-bijdragers (CC BY-SA 4.0) en Wikimedia Commons (vrije licenties, alleen de handle).
import fs from 'node:fs';
import path from 'node:path';
import { labToHex } from './beeld_metrics.mjs';

const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const pct = (v) => (v == null || Number.isNaN(v) ? '-' : Math.round(v * 100));

function polyline(vals, w, h, color, flip = false) {
  if (!vals || !vals.length) return '';
  const mn = Math.min(...vals), mx = Math.max(...vals), span = mx - mn || 1;
  const pts = vals.map((v, i) => `${(i / (vals.length - 1)) * w},${(flip ? (v - mn) / span : 1 - (v - mn) / span) * (h - 4) + 2}`).join(' ');
  return `<polyline points="${pts}" fill="none" stroke="${color}" stroke-width="1.5"/>`;
}
const svg = (a, b, flip) => `<svg viewBox="0 0 128 40" width="128" height="40" class="sv"><rect width="128" height="40" fill="#f4f1ea"/>${polyline(a, 128, 40, '#2a6fbb', flip)}${polyline(b, 128, 40, '#c2410c', flip)}</svg>`;
const swatches = (p) => (p || []).map((c) => `<span class="sw" style="background:${labToHex(c.lab)};width:${Math.max(8, Math.round(c.w * 60))}px" title="${Math.round(c.w * 100)}%"></span>`).join('');

export function writeReport(store, { out }) {
  const slugs = Object.keys(store).sort();
  const rows = slugs.map((s) => {
    const v = store[s];
    const cls = v.status === 'ok' ? 'ok' : v.status === 'verdacht' ? 'bad' : 'none';
    const beelden = (v.beelden || []).map((b, i) => `<tr><td>${esc(b.bron)}${b.ref && b.ref.id ? ' ' + esc(b.ref.id) : ''}${b.ref && b.ref.handle ? ' (' + esc(b.ref.licentie) + ', ' + esc(b.ref.handle) + ')' : ''}</td>
      <td>${pct(b.score)}</td><td>${pct(b.scores.palet)}</td><td>${pct(b.scores.ritme)}</td><td>${pct(b.scores.rand)}</td><td>${pct(b.scores.dak)}</td>
      <td class="pal">${swatches(b.palet && b.palet.foto)}<br>${swatches(b.palet && b.palet.model)}</td>
      <td>${b.ritme && b.ritme.profM ? svg(b.ritme.profM, b.ritme.profP, true) : ''}</td>
      <td>${b.rand && b.rand.model ? svg(b.rand.model, b.rand.foto, false) : ''}</td><td>${esc((b.suspects || []).join('; '))}</td></tr>`).join('');
    return `<section class="g ${cls}" data-slug="${esc(s)}"><h2>${esc(v.name)} <small>${esc(s)}</small> <span class="st">${esc(v.status)}${v.score != null ? ' ' + pct(v.score) : ''}</span></h2>
    <p>${v.n} beelden. ${esc((v.suspects || []).join('; '))}</p>
    ${beelden ? `<table><tr><th>bron</th><th>totaal</th><th>palet</th><th>ritme</th><th>rand</th><th>dak</th><th>palet (boven foto, onder model)</th><th>ritme (blauw model, oranje foto)</th><th>bovenrand</th><th>verdacht</th></tr>${beelden}</table>` : ''}
    <div class="fb"><label><input type="radio" name="f_${esc(s)}" value="Goed"> Goed</label> <label><input type="radio" name="f_${esc(s)}" value="Aanpassen"> Aanpassen</label> <label><input type="radio" name="f_${esc(s)}" value="Weg"> Weg</label> <input type="text" class="tx" placeholder="opmerking"></div></section>`;
  }).join('\n');
  const html = `<!doctype html><html lang="nl"><head><meta charset="utf-8"><title>Gebouwen: beeldvergelijking</title><style>
body{font:14px system-ui,sans-serif;max-width:1100px;margin:1rem auto;padding:0 1rem;color:#222;background:#fbfaf7}
.g{border:1px solid #d8d2c4;border-left:6px solid #999;margin:.8rem 0;padding:.4rem .8rem;background:#fff}.g.ok{border-left-color:#3a8f3a}.g.bad{border-left-color:#c2410c}.g.none{border-left-color:#999}
h2{font-size:1.05rem;margin:.2rem 0}h2 small{color:#888;font-weight:400}.st{float:right}table{border-collapse:collapse;font-size:12px;width:100%}td,th{border:1px solid #e6e0d2;padding:2px 5px;text-align:left}
.sw{display:inline-block;height:12px}.pal{line-height:14px}.tx{width:60%}button{padding:.4rem .8rem}.sv{display:block}</style></head><body>
<h1>Gebouwen: beeldvergelijking met straatbeelden en vrije foto's</h1>
<p>Zonder foto's: alleen scores (0 tot 100, hoog = lijkt op de referentie), kleurpaletten en profielen. Bronnen: Mapillary-bijdragers (CC BY-SA 4.0) en Wikimedia Commons (CC0, CC BY, CC BY-SA; alleen de uploader-handle). Een lage score is een reden om het gebouw zelf te bekijken, geen oordeel. Run: <code>node scripts/world/gebouw_beeldvergelijk.mjs --gebouw=alle --alleen-nieuw</code>.</p>
${rows}
<p><button id="kopieer">Kopieer mijn feedback</button> <span id="mel"></span></p>
<script>document.getElementById('kopieer').onclick=function(){var t=[];document.querySelectorAll('.g').forEach(function(g){var r=g.querySelector('input[type=radio]:checked'),x=g.querySelector('.tx').value;if(r||x)t.push(g.dataset.slug+': '+(r?r.value:'-')+(x?' - '+x:''))});var s=t.join('\\n')||'(geen feedback)';(navigator.clipboard?navigator.clipboard.writeText(s):Promise.reject()).then(function(){document.getElementById('mel').textContent='gekopieerd'},function(){var a=document.createElement('textarea');a.value=s;document.body.appendChild(a);a.select();document.execCommand('copy');a.remove();document.getElementById('mel').textContent='gekopieerd'})};</script>
</body></html>`;
  fs.writeFileSync(path.join(out, 'gebouw-beeldvergelijk.html'), html);
  const summ = {};
  for (const s of slugs) { const v = store[s]; summ[s] = { naam: v.name, status: v.status, score: v.score == null ? null : +v.score.toFixed(2), verdacht: v.suspects, beelden: v.n, bronnen: [...new Set((v.beelden || []).map((b) => b.bron))], datum: v.datum }; }
  fs.writeFileSync(path.join(out, 'gebouw-beeldvergelijk-samenvatting.json'), JSON.stringify(summ, null, 1));
}
