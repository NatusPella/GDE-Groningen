// Schrijft docs/verkeersborden-galerij.html: alle borden uit de catalogus (game/js/roadsigns/catalog.js) naast elkaar, per
// serie, met code, naam, vorm en maat, plus voorbeelden van elk type bewegwijzering (draw.js layoutBoard), voor de beeldcontrole
// door de coördinator. Geen netwerk, geen wereld nodig.
//   node scripts/roadsigns_gallery.mjs            schrijft de galerij
//   node scripts/roadsigns_gallery.mjs --check    faalt als de galerij niet bij de catalogus past
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { SIGNS, SERIES, signById } from '../game/js/roadsigns/catalog.js';
import { signSvg, boardSvg, layoutBoard, SIGN_FONT } from '../game/js/roadsigns/draw.js';
import { signTextWidth } from '../game/js/roadsigns/signfont.js';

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
  parts.push('</div>');
  // matrixborden: portalen zoals roadsigns/msi.js ze toont, met en zonder de vier gele flitsers (boven 0,6 s, onder 0,6 s, 0,8 s uit)
  const lamp = (on) => (on ? '#ffb21a' : '#3a3220');
  const msi = (id, top = false, bottom = false) => signSvg(signById(id), null, 96).replace('</svg>', `<circle cx="5" cy="5" r="4" fill="${lamp(top)}"/><circle cx="95" cy="5" r="4" fill="${lamp(top)}"/><circle cx="5" cy="95" r="4" fill="${lamp(bottom)}"/><circle cx="95" cy="95" r="4" fill="${lamp(bottom)}"/></svg>`);
  const PORTALS = [
    ['Ring Zuid (N7 km 195,3 tot 201): altijd 80, zonder flitsers (vast regime)', ['MSI-80', 'MSI-80', 'MSI-80'], [false, false]],
    ['Regen: 80 als spelregel, zonder flitsers', ['MSI-80', 'MSI-80'], [false, false]],
    ['File binnen 2 km: 70, flitsers (fase boven aan)', ['MSI-70', 'MSI-70', 'MSI-70'], [true, false]],
    ['File binnen 700 m: 50, flitsers (fase onder aan)', ['MSI-50', 'MSI-50', 'MSI-50'], [false, true]],
    ['Ongeluk op strook 2: pijl, kruis, pijl', ['MSI-pijl-links', 'MSI-kruis', 'MSI-pijl-rechts'], [true, false]],
    ['Ongeluk op strook 1 (links): kruis, pijl, 50', ['MSI-kruis', 'MSI-pijl-rechts', 'MSI-50'], [false, true]],
    ['Flitsen beperken (Instellingen): de vier lampen constant aan', ['MSI-70', 'MSI-70'], [true, true]],
    ['Niets aan de hand: leeg', ['MSI-leeg', 'MSI-leeg', 'MSI-leeg'], [false, false]],
    ['Einde en strook open', ['MSI-einde', 'MSI-open', 'MSI-60'], [false, false]],
  ];
  parts.push('<h2>Matrixborden met en zonder flitsers (portalen, links strook 1)</h2><p>De flitsers zijn amber, boven en onder om de beurt (0,5 Hz per lamp, nooit boven 3 Hz); de lampen hier tonen een moment van de fase. Posities: game/data/msi_groningen.json (NDW, CC0).</p><div class="grid">');
  for (const [t, lanes, [tp, bt]] of PORTALS) {
    const flash = !/leeg|regime|Regen|Ring|Einde/.test(t);
    parts.push(`<div class="c" style="width:${lanes.length * 104 + 16}px"><div style="background:#8d9297;padding:6px;border-radius:3px;display:flex;gap:6px;justify-content:center">${lanes.map((id) => (flash && /MSI-(\d|kruis)/.test(id) ? msi(id, tp, bt) : msi(id))).join('')}</div><div class="n">${esc(t)}</div></div>`);
  }
  parts.push('</div>');
  // echte borden uit de bouwstap (docs/bewegwijzering_voorbeelden.json, geschreven door scripts/world/bewegwijzering_audit.mjs --write)
  const exFile = path.join(ROOT, 'docs', 'bewegwijzering_voorbeelden.json');
  const ex = fs.existsSync(exFile) ? JSON.parse(fs.readFileSync(exFile, 'utf8')) : [];
  if (ex.length) {
    parts.push(`<h2>Bewegwijzering uit de echte wereld (${ex.length} borden, gerouteerd over het wegennet)</h2><p>Per bord: type, maat, plek (x, y in m vanaf het midden van de stad), de pijlhoeken (0 = rechtdoor, + = rechtsaf, gemeten aan de echte tak op 25 m) en de afstanden over de weg.</p><div class="grid">`);
    for (const b of ex) {
      const L = layoutBoard(b);
      const w = b.kind === 'K7' || b.kind === 'K7-bevestiging' ? 1600 : 2200;
      const info = b.panels.map((p) => (b.kind === 'K7-bevestiging' ? '' : (p.deg > 0 ? '+' : '') + p.deg + '°: ') + p.lines.map((l) => l.n + (l.km !== undefined ? ' ' + String(l.km).replace('.', ',') : '')).join(', ')).join(' · ');
      parts.push(`<div class="c wide">${boardSvg(b, 240)}<div class="id">${esc(b.kind)}</div><div class="n">${esc(info)}</div><div class="m">${w} x ${Math.round(w * L.vh / 100)} mm, bij ${b.x}, ${b.y}</div></div>`);
    }
    parts.push('</div>');
  }
  // twaalf voorbeeldregels in de letterhoogtes van de bewegwijzering (hoofdletterhoogte in mm; de bordenletter: Barlow Condensed
  // SemiBold, docs/BEWEGWIJZERING.md); de breedte komt uit de TTF (signfont.js), dezelfde meting als de pure laag
  const LINES = ['Groningen', 'Hoogezand', 'Winschoten', 'Appingedam', 'Delfzijl', 'Zuidhorn', 'Ten Boer', 'Stadskanaal', "Oude Pekela", 'Leek', 'Haren', 'Zuidlaren'];
  const SIZES = [100, 125, 140, 175, 200, 250, 280, 315, 400];
  parts.push('<h2>Letterhoogtes: twaalf regels in alle groottes</h2><p>Hoofdletterhoogte in mm (1 px = 2 mm); de grijze balk is de breedte die signfont.js uit de TTF meet.</p><div style="background:#0b4f9c;color:#f6f6f1;padding:14px;border-radius:6px;overflow-x:auto">');
  for (const h of SIZES) {
    const px = h / 2 / 0.7; // hoofdletterhoogte ~0,7 em
    const line = LINES[SIZES.indexOf(h) % LINES.length];
    parts.push(`<div style="margin:6px 0;white-space:nowrap"><span style="display:inline-block;width:70px;font:12px system-ui;opacity:.8">${h} mm</span><span style="font:600 ${px.toFixed(1)}px ${SIGN_FONT.replace(/"/g, "'")}">${esc(line)}</span><span style="display:inline-block;height:3px;background:#f6f6f188;margin-left:-${signTextWidth(line, px).toFixed(1)}px;width:${signTextWidth(line, px).toFixed(1)}px;vertical-align:bottom"></span></div>`);
  }
  for (const line of LINES) parts.push(`<div style="margin:4px 0;white-space:nowrap"><span style="display:inline-block;width:70px;font:12px system-ui;opacity:.8">200 mm</span><span style="font:600 ${(100 / 0.7).toFixed(1)}px ${SIGN_FONT.replace(/"/g, "'")}">${esc(line)}</span></div>`);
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
