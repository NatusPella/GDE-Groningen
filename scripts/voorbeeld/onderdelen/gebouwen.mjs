// Gebouwen: de kleurplaat per tijdperk (v077-g-realisme), dak- en gevelkleur per wijk tegenover de luchtfoto (cijfers uit docs/GEBOUWEN-REALISME.md)
// en de gevelkleurkaart van de herkenbare gebouwen (v077-x-gevelkleur).
import fs from 'node:fs';
import path from 'node:path';
import { wikkel, sectiesVanH2, esc } from '../schil.mjs';
import { git } from '../bron.mjs';

export const meta = {
  id: 'gebouwen', titel: 'Gebouwen: dak- en gevelkleur', ref: 'v077-g-realisme', ref2: 'v077-x-gevelkleur',
  wat: 'De kleuren die het nieuwe gebouwprofiel kiest per tijdperk en streek (gevel, dak, kozijn, deur), de dakkleur per wijk tegenover de luchtfoto, en de gemeten gevelkleur van de herkenbare gebouwen op een kaartje.',
  mist: 'Geen 3D-gebouwen met die kleuren (zie het echte spel), geen foto\'s (de luchtfoto en gevelfoto\'s staan niet in dit pakket), geen vergelijking per buurt voor de gevelkleur (daar is geen luchtfoto voor) en de wijktabel komt uit het rapport van 19-12 op de oude wereld.',
};

const hex = (n) => '#' + (n >>> 0).toString(16).padStart(6, '0');
const KL = ['#a5503a', '#4a4d52', '#b9b6aa'];

function wijkTabel(md) {
  const rijen = md.split('\n').filter((l) => /^\| .*\d+\/\d+\/\d+, \d+\/\d+\/\d+, \d+\/\d+\/\d+ \|$/.test(l));
  return rijen.map((l) => {
    const c = l.split('|').slice(1, -1).map((x) => x.trim());
    const g = c[6].split(', ').map((x) => x.split('/').map(Number));
    return { wijk: c[0], panden: c[1], gebruik: c[2], dak: c[5], foto: g[0], nu: g[1], na: g[2] };
  });
}
const balk = (v) => { let x = 0; return `<svg width="260" height="12" viewBox="0 0 100 12" preserveAspectRatio="none" role="img">${v.map((q, i) => { const r = `<rect x="${x}" y="0" width="${q}" height="12" fill="${KL[i]}"/>`; x += q; return r; }).join('')}</svg>`; };

export async function bouw(ctx) {
  const dirR = ctx.pak('v077-g-realisme');
  const dirG = ctx.pak('v077-x-gevelkleur');
  const kp = path.join(ctx.tmp, 'kleurplaat.html');
  ctx.draai(dirR, path.join(dirR, 'scripts', 'world', 'gebouwrealisme_kleurplaat.mjs'), [`--uit=${kp}`]);
  let h = fs.readFileSync(kp, 'utf8');
  const wijken = wijkTabel(git(['show', 'v077-g-realisme:docs/GEBOUWEN-REALISME.md']));
  const wijkHtml = `<h2>Dakkleur per wijk: luchtfoto tegenover het spel</h2><p>Per wijk drie balken: de gemeten luchtfoto, het spel op de oude wereld en het spel na de nieuwe wereldbouw. <span style="color:${KL[0]}">&#9632;</span> rood-bruin, <span style="color:${KL[1]}">&#9632;</span> donker-grijs, <span style="color:${KL[2]}">&#9632;</span> plat dak, in procent van de gemeten daken. De cijfers komen uit het rapport van 19-12 (docs/GEBOUWEN-REALISME.md).</p>
${wijken.map((w) => `<div class="vb-item" data-naam="Dakkleur ${esc(w.wijk)}"><b>${esc(w.wijk)}</b> <small>(${esc(w.panden)} panden; dakvorm nu / na: ${esc(w.dak)})</small><table style="border-collapse:collapse"><tr><td>luchtfoto</td><td>${balk(w.foto)}</td><td>${w.foto.join(' / ')}</td></tr><tr><td>spel nu</td><td>${balk(w.nu)}</td><td>${w.nu.join(' / ')}</td></tr><tr><td>na herbouw</td><td>${balk(w.na)}</td><td>${w.na.join(' / ')}</td></tr></table></div>`).join('\n')}`;
  // gevelkleurkaart
  const L = JSON.parse(fs.readFileSync(path.join(dirG, 'game', 'data', 'gevelkleuren_landmarks.json'), 'utf8'));
  const B = JSON.parse(fs.readFileSync(path.join(dirG, 'game', 'data', 'gevelkleuren_buurten.json'), 'utf8'));
  const xs = L.g.map((r) => r[1]), ys = L.g.map((r) => r[2]);
  const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
  const W = 960, sc = (W - 20) / (x1 - x0), Hh = Math.round((y1 - y0) * sc) + 20;
  const px = (x) => (10 + (x - x0) * sc).toFixed(1), py = (y) => (10 + (y - y0) * sc).toFixed(1);
  const cellen = B.b.map((r) => `<rect x="${px(r[0] * B.cel)}" y="${py(r[1] * B.cel)}" width="${Math.max(3, B.cel * sc).toFixed(1)}" height="${Math.max(3, B.cel * sc).toFixed(1)}" fill="${hex(r[2])}" fill-opacity=".55"/>`).join('');
  const dots = L.g.map((r) => `<circle cx="${px(r[1])}" cy="${py(r[2])}" r="3.2" fill="${hex(r[3])}" stroke="#1d1b17" stroke-width=".6"/>`).join('');
  const tel = {}; for (const r of L.g) tel[L.mat[r[5]]] = (tel[L.mat[r[5]]] || 0) + 1;
  const matTab = Object.entries(tel).sort((a, b) => b[1] - a[1]).map(([m, n]) => `<tr><td>${esc(m)}</td><td align="right">${n}</td></tr>`).join('');
  const gevelHtml = `<h2>Gevelkleur van de herkenbare gebouwen</h2><p>${L.g.length} gebouwen, elk een stip in de gemeten gevelkleur (uit openbare foto's, teksten en OSM, tijdens de ontwikkeling gemeten; het spel leest alleen de kleuren). De vierkantjes zijn de buurtprior (cellen van ${B.cel} m met minstens drie metingen). Geen kaartachtergrond: noord boven, in wereldmeters vanaf het stadscentrum.</p>
<svg viewBox="0 0 ${W} ${Hh}" style="width:100%;max-width:${W}px;background:#e9e4d4;border:1px solid #1d1b17;border-radius:8px" role="img" aria-label="Gevelkleuren op de kaart">${cellen}${dots}</svg>
<table style="border-collapse:collapse;margin-top:8px"><tr><th align="left">Materiaal</th><th>Aantal</th></tr>${matTab}</table>`;
  h = sectiesVanH2(h);
  const eigen = `<div>${wijkHtml}</div><div class="vb-item" data-naam="Gevelkleurkaart">${gevelHtml}</div>`;
  h = h.replace(/(<section class="vb-item" data-naam="rijtjeshuis">)/, eigen + '$1');
  const html = wikkel(h, { titel: 'Gebouwen: dak- en gevelkleur', pagina: 'gebouwen', item: 'section.vb-item, div.vb-item', naam: 'h2', bron: `branches ${meta.ref} (${ctx.sha(meta.ref)}) en ${meta.ref2} (${ctx.sha(meta.ref2)}), docs/GEBOUWEN-REALISME.md en docs/GEVELKLEUR-BRONNEN.md` });
  return { html };
}
