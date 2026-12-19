// Schrijft docs/verkeersborden-galerij.html: alle borden uit de catalogus (game/js/roadsigns/catalog.js) naast elkaar, per
// serie, met code, naam, vorm en maat, plus voorbeelden van elk type bewegwijzering (draw.js layoutBoard), voor de beeldcontrole
// door de coördinator. Geen netwerk, geen wereld nodig.
//   node scripts/roadsigns_gallery.mjs            schrijft de galerij
//   node scripts/roadsigns_gallery.mjs --check    faalt als de galerij niet bij de catalogus past
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { SIGNS, SERIES } from '../game/js/roadsigns/catalog.js';
import { signSvg, boardSvg } from '../game/js/roadsigns/draw.js';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = path.join(ROOT, 'docs', 'verkeersborden-galerij.html');

const TITLES = {
  A: 'A: snelheid', B: 'B: voorrang', C: 'C: gesloten verklaring', D: 'D: rijrichting', E: 'E: parkeren en stilstaan',
  F: 'F: overige geboden en verboden', G: 'G: verkeersregels', H: 'H: bebouwde kom', J: 'J: waarschuwing', K: 'K: bewegwijzering (vorm)',
  L: 'L: informatie', OB: 'Onderborden', SPOOR: 'Spoorwegtekens', NUM: 'Wegnummers, hectometer en fietsknooppunt', MSI: 'Matrixsignalering en tekstborden',
};
const SAMPLE = { H1: { lines: ['Haren', 'gemeente Groningen'] }, H2: { lines: ['Haren'] }, H3: { lines: ['Noordlaren'] } };

// voorbeelden van bewegwijzering (de echte borden rekent wayfinding.js uit het wegennet)
const BOARDS = [
  ['K7: handwijzers op een kruispunt', { kind: 'K7', panels: [{ deg: -90, lines: [{ n: 'Zuidhorn', km: 9 }] }, { deg: 0, lines: [{ n: 'Groningen', km: 14 }, { n: 'Assen', km: 31 }] }, { deg: 60, lines: [{ n: 'Leek', km: 6.5 }] }] }],
  ['K7-bevestiging: na het kruispunt', { kind: 'K7-bevestiging', panels: [{ deg: 0, lines: [{ n: 'Hoogezand', km: 4.2 }, { n: 'Winschoten', km: 21 }, { n: 'Groningen', km: 18 }] }] }],
  ['K6: voorwegwijzer met de echte hoeken', { kind: 'K6', panels: [{ deg: -75, lines: [{ n: 'Bedum' }] }, { deg: 0, lines: [{ n: 'Delfzijl' }, { n: 'Appingedam' }] }, { deg: 40, lines: [{ n: 'Winsum' }] }] }],
  ['K-plattegrond: rotonde', { kind: 'K-plattegrond', panels: [{ deg: -90, lines: [{ n: 'Zuidlaren' }] }, { deg: 10, lines: [{ n: 'Groningen' }] }, { deg: 100, lines: [{ n: 'Haren' }] }] }],
  ['K-fiets: fietswegwijzer', { kind: 'K-fiets', panels: [{ deg: -90, lines: [{ n: 'Ten Boer', km: 7.4 }] }, { deg: 0, lines: [{ n: 'Garmerwolde', km: 3.1 }] }] }],
];

const esc = (t) => String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;');
export function galleryHtml() {
  const parts = [];
  parts.push('<!DOCTYPE html><html lang="nl"><head><meta charset="utf-8"><title>Verkeersborden: galerij van de catalogus</title>',
    '<style>@font-face{font-family:\'Barlow Condensed\';font-weight:600;src:url(../game/fonts/BarlowCondensed-SemiBold.ttf)}body{font:14px system-ui,sans-serif;background:#e9ece6;color:#1d1d1b;margin:24px}h1{font-size:22px}h2{margin-top:28px;font-size:17px;border-bottom:1px solid #bbb}',
    '.grid{display:flex;flex-wrap:wrap;gap:14px}.c{width:150px;background:#fff;border-radius:6px;padding:8px;text-align:center;box-shadow:0 1px 2px #0002}',
    '.c svg{max-width:130px;max-height:150px}.id{font-weight:700;margin-top:4px}.n{font-size:11px;color:#444}.m{font-size:10px;color:#777}.wide{width:280px}.wide svg{max-width:260px;max-height:260px}</style></head><body>',
    `<h1>Verkeersborden volgens het RVV 1990 (${SIGNS.length} borden)</h1>`,
    '<p>Gegenereerd door <code>node scripts/roadsigns_gallery.mjs</code> uit <code>game/js/roadsigns/catalog.js</code>. Vorm, kleuren, pictogram en maat per bord; de bewegwijzering onderaan zijn voorbeelden van de bordtypen.</p>');
  for (const ser of SERIES) {
    const list = SIGNS.filter((s) => s.series === ser);
    if (!list.length) continue;
    parts.push(`<h2>${esc(TITLES[ser] || ser)} (${list.length})</h2><div class="grid">`);
    for (const s of list) parts.push(`<div class="c">${signSvg(s, SAMPLE[s.id] || null, 120)}<div class="id">${esc(s.id)}</div><div class="n">${esc(s.name)}</div><div class="m">${s.shape}, ${s.w} x ${s.h} mm</div></div>`);
    parts.push('</div>');
  }
  parts.push('<h2>Bewegwijzering: voorbeelden per type</h2><div class="grid">');
  for (const [t, b] of BOARDS) parts.push(`<div class="c wide">${boardSvg(b, 240)}<div class="n">${esc(t)}</div></div>`);
  parts.push('</div></body></html>');
  return parts.join('\n') + '\n';
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  const html = galleryHtml();
  if (process.argv.includes('--check')) {
    const cur = fs.existsSync(OUT) ? fs.readFileSync(OUT, 'utf8') : '';
    if (cur !== html) { console.log('FOUT: docs/verkeersborden-galerij.html past niet bij de catalogus (draai node scripts/roadsigns_gallery.mjs)'); process.exit(1); }
    console.log('ok: galerij klopt');
  } else {
    fs.writeFileSync(OUT, html);
    console.log(`galerij geschreven: ${SIGNS.length} borden, ${BOARDS.length} wegwijzers -> docs/verkeersborden-galerij.html`);
  }
}
