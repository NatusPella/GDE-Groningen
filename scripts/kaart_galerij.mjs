// Schrijft docs/kaart-galerij.html (playtest 19-12, docs/KAART-ONTWERP.md): de vormen en kleuren per activiteitssoort (uit
// game/js/activitytypes.js en activityshapes.js, ook in een kleurenblind-simulatie), de tabel van de vijf zoomniveaus, per niveau
// voor en na als schema van de dozen die tekst en pictogrammen innemen (scripts/lib/kaartmodel.mjs, dezelfde meting als
// maptiers_test) en een voorbeeld van de mist. Statisch: geen script in de pagina, niets van buiten.
//   node scripts/kaart_galerij.mjs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { ACTIVITY_TYPES, FAMILY_LABEL, familyColor, accentColor, DONE_ALPHA } from '../game/js/activitytypes.js';
import { shapePath } from '../game/js/activityshapes.js';
import { TIERS, INK_MAX, FADE_MS, CLUSTER_MIN } from '../game/js/maptiers.js';
import { createFogMask, revealCircle, isRevealed } from '../game/js/fogmask.js';
import { screenModel, measure, PLEKKEN, ZOOMS, SCREEN } from './lib/kaartmodel.mjs';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = path.join(ROOT, 'docs', 'kaart-galerij.html');
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

// Machado-matrices (ernst 1,0), op lineaire RGB
const CVD = {
  protanopie: [[0.152286, 1.052583, -0.204868], [0.114503, 0.786281, 0.099216], [-0.003882, -0.048116, 1.051998]],
  deuteranopie: [[0.367322, 0.860646, -0.227968], [0.280085, 0.672501, 0.047413], [-0.011820, 0.042940, 0.968881]],
  tritanopie: [[1.255528, -0.076749, -0.178779], [-0.078411, 0.930809, 0.147602], [0.004733, 0.691367, 0.303900]],
};
const lin = (c) => { c /= 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; };
const gam = (c) => Math.round(255 * Math.max(0, Math.min(1, c <= 0.0031308 ? c * 12.92 : 1.055 * c ** (1 / 2.4) - 0.055)));
function simulate(hex, m) {
  const h = hex.replace('#', '');
  const v = [0, 2, 4].map((k) => lin(parseInt(h.slice(k, k + 2), 16)));
  return '#' + m.map((r) => gam(r[0] * v[0] + r[1] * v[1] + r[2] * v[2]).toString(16).padStart(2, '0')).join('');
}

const icon = (t, kleur, { size = 44, alpha = 1 } = {}) => {
  const open = t.shape === 'ruit-open';
  const d = shapePath(t.shape, 15, 22, 22);
  return `<svg width="${size}" height="${size}" viewBox="0 0 44 44" role="img" aria-label="${esc(t.id)}"><path d="${d}" fill="${open ? 'none' : kleur}" fill-opacity="${alpha}" stroke="${open ? kleur : '#14161a'}" stroke-width="${open ? 3.5 : 1.8}" stroke-linejoin="round"/></svg>`;
};

// 1. soorten
const soorten = ACTIVITY_TYPES.map((t) => {
  const kleur = t.fam ? familyColor(t.fam) : '#e8e6de';
  const cvd = Object.values(CVD).map((m) => icon(t, simulate(kleur, m), { size: 30 })).join('');
  return `<tr><td>${icon(t, kleur)}</td><td>${icon(t, kleur, { alpha: DONE_ALPHA })}</td><td><b>${esc(t.label || t.id)}</b><br><small>${esc(t.shape)} · symbool ${esc(t.glyph)}</small></td><td>${esc(FAMILY_LABEL[t.fam] || '')}</td><td>${esc(TIERS[t.minTier] ? TIERS[t.minTier].naam : '')}</td><td>${t.belangrijk ? 'ja' : 'nee'}</td><td class="cvd">${cvd}</td></tr>`;
}).join('\n');
const accent = icon(ACTIVITY_TYPES[0], accentColor(), { size: 52 });

// 2. niveaus
const niveaus = TIERS.map((t) => `<tr><td><b>${esc(t.naam)}</b></td><td>${t.minZoom}</td><td>${t.budget}</td><td>${t.pins}</td><td>${Object.entries(t.labels).filter(([, v]) => v).map(([k]) => k).join(', ')}</td><td>${t.px.join(' / ')} px</td><td>${(INK_MAX[t.id] * 100).toFixed(0)}%</td></tr>`).join('\n');

// 3. voor en na: dozen op schaal (480 bij 270)
const W = 480, S = W / SCREEN.w, H = Math.round(SCREEN.h * S);
// een raster van 3 px per laag, rij voor rij als runs (een paar kB per schema in plaats van een rechthoek per doos)
const C = 3, GW = Math.ceil(W / C), GH = Math.ceil(H / C);
const runs = (grid, kleur, alpha) => {
  let out = '';
  for (let j = 0; j < GH; j++) for (let i = 0; i < GW; i++) {
    if (!grid[j * GW + i]) continue;
    let k = i; while (k + 1 < GW && grid[j * GW + k + 1]) k++;
    out += `<rect x="${i * C}" y="${j * C}" width="${(k - i + 1) * C}" height="${C}"/>`;
    i = k;
  }
  return `<g fill="${kleur}" fill-opacity="${alpha}">${out}</g>`;
};
const schema = (sel) => {
  const lagen = { lijn: new Uint8Array(GW * GH), pin: new Uint8Array(GW * GH), label: new Uint8Array(GW * GH), speler: new Uint8Array(GW * GH) };
  for (const c of sel) {
    const g = c.id === 'speler' ? lagen.speler : c.lijn ? lagen.lijn : c.soort === 'pin' ? lagen.pin : lagen.label;
    const [x0, y0, x1, y1] = c.box.map((v) => v * S / C);
    for (let j = Math.max(0, Math.floor(y0)); j <= Math.min(GH - 1, Math.floor(y1)); j++) for (let i = Math.max(0, Math.floor(x0)); i <= Math.min(GW - 1, Math.floor(x1)); i++) g[j * GW + i] = 1;
  }
  return `<svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}"><rect width="${W}" height="${H}" fill="#1f2a24"/>${runs(lagen.lijn, '#6e7f73', 0.6)}${runs(lagen.label, '#e8e6de', 0.85)}${runs(lagen.pin, '#8fb3c9', 0.9)}${runs(lagen.speler, '#e8c34a', 1)}</svg>`;
};
const plek = PLEKKEN[0];
const voorNa = TIERS.map((t) => {
  const oud = screenModel(plek, ZOOMS[t.id], 'oud'), nieuw = screenModel(plek, ZOOMS[t.id], 'nieuw');
  const mo = measure(oud), mn = measure(nieuw);
  return `<h3>${esc(t.naam)} <small>(zoom ${ZOOMS[t.id]})</small></h3><div class="pair"><figure>${schema(oud)}<figcaption>Voor: ${mo.n} elementen, inkt ${(mo.ink * 100).toFixed(1)}%</figcaption></figure><figure>${schema(nieuw)}<figcaption>Na: ${mn.n} elementen, inkt ${(mn.ink * 100).toFixed(1)}%</figcaption></figure></div>`;
}).join('\n');

// 4. mist: een rit door het centrum en een uitkijkpunt, op een raster van 100 m (40 bij 24 km)
const mask = createFogMask();
for (let k = 0; k <= 40; k++) revealCircle(mask, -6000 + k * 300, 800 * Math.sin(k / 6), 240);
revealCircle(mask, 7000, -2500, 2200);
const FW = 480, FH = 288, X0 = -12000, Y0 = -7200;
const fg = new Uint8Array((FW / 4) * (FH / 4));
for (let j = 0; j < FH / 4; j++) for (let i = 0; i < FW / 4; i++) fg[j * (FW / 4) + i] = isRevealed(mask, X0 + i * 400 + 200, Y0 + j * 400 + 200) ? 0 : 1;
let cellen = '';
for (let j = 0; j < FH / 4; j++) for (let i = 0; i < FW / 4; i++) {
  if (!fg[j * (FW / 4) + i]) continue;
  let k = i; while (k + 1 < FW / 4 && fg[j * (FW / 4) + k + 1]) k++;
  cellen += `<rect x="${i * 4}" y="${j * 4}" width="${(k - i + 1) * 4}" height="4"/>`;
  i = k;
}
const land = `<rect width="${FW}" height="${FH}" fill="#3d5a45"/><path d="M0 ${FH * 0.62} C120 ${FH * 0.55} 260 ${FH * 0.72} ${FW} ${FH * 0.6} L${FW} ${FH * 0.68} C260 ${FH * 0.8} 120 ${FH * 0.62} 0 ${FH * 0.7}Z" fill="#4f7d93"/><path d="M0 ${FH / 2} L${FW} ${FH / 2 - 30} M${FW * 0.3} 0 L${FW * 0.35} ${FH}" stroke="#c9c2b0" stroke-width="3" fill="none"/>`;
const mist = (zacht) => `<svg width="${FW}" height="${FH}" viewBox="0 0 ${FW} ${FH}"><defs><filter id="z${zacht}"><feGaussianBlur stdDeviation="${zacht}"/></filter></defs>${land}<g fill="#14161a" fill-opacity="0.86" filter="url(#z${zacht})">${cellen}</g></svg>`;

const html = `<!DOCTYPE html>
<html lang="nl"><head><meta charset="utf-8"><title>Kaartgalerij: mist, zoomniveaus en soorten (playtest 19-12)</title>
<style>
body { background: #14161a; color: #e8e6de; font: 15px/1.5 system-ui, sans-serif; margin: 24px auto; max-width: 1040px; padding: 0 16px; }
h1 { font-size: 24px; } h2 { font-size: 19px; margin-top: 36px; border-bottom: 1px solid #333; } h3 { font-size: 15px; margin: 18px 0 6px; }
table { border-collapse: collapse; width: 100%; } td, th { border-bottom: 1px solid #2a2d33; padding: 4px 8px; text-align: left; vertical-align: middle; }
small { color: #a8a59c; } .cvd svg { margin-right: 4px; } .pair { display: flex; gap: 16px; flex-wrap: wrap; } figure { margin: 0; } figcaption { font-size: 13px; color: #a8a59c; }
</style></head><body>
<h1>Kaartgalerij (playtest 19-12)</h1>
<p>Gegenereerd door <code>node scripts/kaart_galerij.mjs</code> uit de echte modules. Ontwerp en keuzes: <a href="KAART-ONTWERP.md">KAART-ONTWERP.md</a>. Principe: weinig elementen, veel betekenis per element, een rustige basis.</p>

<h2>Activiteitssoorten</h2>
<p>Vorm, kleur en symbool per soort. Tweede kolom: gedaan of slapend (dekking ${DONE_ALPHA}). Laatste kolom: protanopie, deuteranopie en tritanopie (Machado). De actieve missie krijgt als enige het accent: ${accent}</p>
<table><tr><th>Icoon</th><th>Gedimd</th><th>Soort</th><th>Familie</th><th>Vanaf niveau</th><th>Belangrijk</th><th>Kleurenblind</th></tr>
${soorten}
</table>

<h2>Vijf zoomniveaus</h2>
<p>Overgang ${FADE_MS} ms. Een telling alleen bij ${CLUSTER_MIN} of meer. Speler, medespelers en het actieve doel tellen niet mee.</p>
<table><tr><th>Niveau</th><th>Vanaf zoom</th><th>Budget</th><th>Pictogrammen</th><th>Namen</th><th>Letters</th><th>Inkt max.</th></tr>
${niveaus}
</table>

<h2>Voor en na: ${esc(plek.naam)}</h2>
<p>Schema van wat tekst (licht), pictogrammen (blauw), grenzen (groen) en de speler (geel) innemen op een scherm van 1920 bij 1080.</p>
${voorNa}

<h2>Mist</h2>
<p>Een rit door het centrum en een uitkijkpunt, op het raster van 100 m. Links zonder zachte rand, rechts zoals de kaart hem tekent.</p>
<div class="pair"><figure>${mist(0)}<figcaption>Harde cellen</figcaption></figure><figure>${mist(6)}<figcaption>Zachte rand</figcaption></figure></div>
</body></html>
`;
fs.writeFileSync(OUT, html);
console.log(`kaart_galerij: ${path.relative(ROOT, OUT)} geschreven (${Math.round(html.length / 1024)} kB)`);
