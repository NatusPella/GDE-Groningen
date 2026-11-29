// HTML-pagina met grafieken van de geluidsmeting van het eerste halfuur (29-11): leest .scr/polish-geluid/meting.json en cutmix.json
// (scripts/audio_halfuur_meting.mjs en audio_halfuur_cutmix.mjs) en schrijft .scr/polish-geluid/index.html. Gemeten, niet beluisterd.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const D = path.join(ROOT, '.scr', 'polish-geluid');
const meting = JSON.parse(fs.readFileSync(path.join(D, 'meting.json'), 'utf8')).filter((x) => x.m);
const cut = JSON.parse(fs.readFileSync(path.join(D, 'cutmix.json'), 'utf8'));
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');
const scenes = [...new Set(meting.map((x) => x.scene))];
const med = (a) => { a = [...a].sort((x, y) => x - y); return a[a.length >> 1]; };

// 1. luidheid per clip (LUFS) per scène, nieuw en oud
const W = 1100, H = 260, L = 50, B = 30;
const sx = (i) => L + (i + 0.5) * (W - L - 10) / scenes.length;
const sy = (v, lo, hi, h = H) => 10 + (hi - v) * (h - B - 10) / (hi - lo);
let svg1 = `<svg viewBox="0 0 ${W} ${H}" width="100%">`;
for (let v = -26; v <= -14; v += 2) svg1 += `<line x1="${L}" x2="${W - 10}" y1="${sy(v, -26, -14)}" y2="${sy(v, -26, -14)}" stroke="#ddd"/><text x="4" y="${sy(v, -26, -14) + 4}" font-size="10">${v}</text>`;
svg1 += `<rect x="${L}" y="${sy(-15.3, -26, -14)}" width="${W - L - 10}" height="${sy(-21.3, -26, -14) - sy(-15.3, -26, -14)}" fill="#2a7" opacity=".12"/>`;
scenes.forEach((id, i) => { svg1 += `<text x="${sx(i)}" y="${H - 8}" font-size="8" text-anchor="middle" transform="rotate(-50 ${sx(i)} ${H - 8})">${esc(id)}</text>`; });
for (const x of meting) {
  const i = scenes.indexOf(x.scene), v = Math.max(-26, Math.max(x.m.dur < 0.7 ? x.m.mean : x.m.lufs, -26));
  svg1 += `<circle cx="${sx(i) + (x.i % 7 - 3) * 3}" cy="${sy(v, -26, -14)}" r="3" fill="${x.nieuw ? '#d33' : '#36c'}" opacity=".7"><title>${esc(x.scene + '#' + x.i + ' ' + (x.voice || x.speaker) + ' ' + v.toFixed(1))}</title></circle>`;
}
svg1 += '</svg>';

// 2. verdeling LUFS nieuw tegenover oud
const bins = {}; for (const x of meting) { const v = Math.round((x.m.dur < 0.7 ? x.m.mean : x.m.lufs) * 2) / 2; (bins[v] ??= { n: 0, o: 0 })[x.nieuw ? 'n' : 'o']++; }
const bk = Object.keys(bins).map(Number).sort((a, b) => a - b), mx = Math.max(...bk.map((k) => bins[k].n + bins[k].o));
let svg2 = `<svg viewBox="0 0 700 200" width="700">`;
bk.forEach((k, i) => { const bw = 640 / bk.length, x0 = 40 + i * bw, ho = bins[k].o / mx * 150, hn = bins[k].n / mx * 150; svg2 += `<rect x="${x0}" y="${170 - ho}" width="${bw - 2}" height="${ho}" fill="#36c"/><rect x="${x0}" y="${170 - ho - hn}" width="${bw - 2}" height="${hn}" fill="#d33"/><text x="${x0}" y="188" font-size="9">${k}</text>`; });
svg2 += '</svg>';

// 3. spraakdekking en stand van de cutscenemix per scène
let svg3 = `<svg viewBox="0 0 ${W} 200" width="100%">`;
cut.forEach((r, i) => { const x = L + i * (W - L - 10) / cut.length, bw = (W - L - 10) / cut.length - 3; svg3 += `<rect x="${x}" y="${170 - r.coverage * 150}" width="${bw}" height="${r.coverage * 150}" fill="#888"><title>${esc(r.id)} stem ${Math.round(r.coverage * 100)}% stand ${r.mode} max in regel ${r.inLineMax} dB</title></rect><text x="${x + bw / 2}" y="190" font-size="8" text-anchor="middle" transform="rotate(-50 ${x + bw / 2} 190)">${esc(r.id)}</text>`; });
svg3 += '</svg>';

// 4. pauzes tussen regels (venster) per scène + tabel van bevindingen
const rows = meting.filter((x) => Math.abs((x.m.dur < 0.7 ? x.m.mean : x.m.lufs) + 18.3) > 2 || Math.abs(x.m.dur - x.ent.dur) > 0.15 || x.m.endEdge > -28 || x.m.clip > 0 || x.m.tp > -0.5);
const tr = rows.map((x) => `<tr><td>${esc(x.scene)}#${x.i}</td><td>${esc(x.voice || x.speaker)}${x.nieuw ? ' (nieuw)' : ''}</td><td>${x.m.lufs.toFixed(1)} / ${x.m.mean.toFixed(1)}</td><td>${x.m.tp}</td><td>${x.m.dur.toFixed(2)} / ${x.ent.dur}</td><td>${x.m.endEdge}</td><td>${esc(x.text.slice(0, 70))}</td></tr>`).join('');
const nw = meting.filter((x) => x.nieuw), od = meting.filter((x) => !x.nieuw);
const stat = (a) => `${a.length} clips, mediaan ${med(a.map((x) => x.m.lufs)).toFixed(1)} LUFS, gemiddeld niveau ${med(a.map((x) => x.m.mean)).toFixed(1)} dB, piek ${med(a.map((x) => x.m.max)).toFixed(1)} dB`;
fs.writeFileSync(path.join(D, 'index.html'), `<!doctype html><meta charset="utf-8"><title>Geluid eerste halfuur 29-11</title>
<style>body{font:14px system-ui;max-width:1150px;margin:20px auto}td,th{border:1px solid #ccc;padding:2px 6px;font-size:12px}table{border-collapse:collapse}</style>
<h1>Geluid van het eerste halfuur (gemeten, niet beluisterd)</h1>
<p>${meting.length} gesproken regels van C00.1 tot en met h3-bert. Nieuw (stemronde 28-11, Gemini): ${stat(nw)}. Oud: ${stat(od)}.</p>
<h2>1. Luidheid per clip per scène (LUFS; voor clips korter dan 0,7 s het gemiddelde niveau). Rood = nieuw, blauw = oud, groen vlak = -21,3 tot -15,3 (3 dB rond de mediaan)</h2>${svg1}
<h2>2. Verdeling van de luidheid (rood nieuw, blauw oud)</h2>${svg2}
<h2>3. Deel van elke scène waarin een stem klinkt (grijs); alle ${cut.length} scènes staan op muziek uit (geen melodie onder een gesprek)</h2>${svg3}
<h2>4. Clips met een afwijking (luidheid, duur in manifest, hard einde, clipping)</h2>
<table><tr><th>regel</th><th>stem</th><th>LUFS / gem. dB</th><th>true peak</th><th>duur echt / manifest</th><th>eindrand dB</th><th>tekst</th></tr>${tr}</table>`);
console.log('geschreven: .scr/polish-geluid/index.html,', rows.length, 'rijen in de tabel');
