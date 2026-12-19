// Schrijft game/js/roadsigns/signfont.js: de tekenbreedtes van het bordenletter (Barlow Condensed SemiBold, OFL, al in
// game/fonts) uit de TTF zelf (cmap + hmtx), zodat de pure laag de breedte van een bordtekst exact kan meten zonder canvas.
//   node scripts/roadsigns_font.mjs            schrijft het bestand
//   node scripts/roadsigns_font.mjs --check    faalt als het niet bij het lettertype past
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const TTF = path.join(ROOT, 'game', 'fonts', 'BarlowCondensed-SemiBold.ttf');
const OUT = path.join(ROOT, 'game', 'js', 'roadsigns', 'signfont.js');

function widths(buf) {
  const dv = new DataView(buf.buffer, buf.byteOffset, buf.byteLength);
  const tables = {};
  const n = dv.getUint16(4);
  for (let i = 0; i < n; i++) {
    const o = 12 + i * 16;
    tables[String.fromCharCode(buf[o], buf[o + 1], buf[o + 2], buf[o + 3])] = dv.getUint32(o + 8);
  }
  const upm = dv.getUint16(tables.head + 18);
  const nh = dv.getUint16(tables.hhea + 34);
  const adv = (g) => dv.getUint16(tables.hmtx + 4 * Math.min(g, nh - 1));
  // cmap: subtabel formaat 4 van platform 3 (Windows, Unicode BMP)
  const cm = tables.cmap, ns = dv.getUint16(cm + 2);
  let sub = -1;
  for (let i = 0; i < ns; i++) { const p = dv.getUint16(cm + 4 + i * 8), e = dv.getUint16(cm + 6 + i * 8); if (p === 3 && e === 1) sub = cm + dv.getUint32(cm + 8 + i * 8); }
  const segX2 = dv.getUint16(sub + 6), seg = segX2 / 2;
  const ends = sub + 14, starts = ends + segX2 + 2, deltas = starts + segX2, ranges = deltas + segX2;
  const glyphOf = (c) => {
    for (let i = 0; i < seg; i++) {
      const end = dv.getUint16(ends + i * 2);
      if (c > end) continue;
      const start = dv.getUint16(starts + i * 2);
      if (c < start) return 0;
      const delta = dv.getInt16(deltas + i * 2), ro = dv.getUint16(ranges + i * 2);
      if (!ro) return (c + delta) & 0xffff;
      const g = dv.getUint16(ranges + i * 2 + ro + (c - start) * 2);
      return g ? (g + delta) & 0xffff : 0;
    }
    return 0;
  };
  const out = {};
  for (let c = 32; c < 256; c++) { const g = glyphOf(c); if (g) out[c] = adv(g); }
  return { upm, out };
}

export function fontModule() {
  const { upm, out } = widths(new Uint8Array(fs.readFileSync(TTF)));
  const codes = Object.keys(out).map(Number);
  const lo = codes[0], hi = codes[codes.length - 1];
  const arr = [];
  for (let c = lo; c <= hi; c++) arr.push(out[c] || 0);
  return `// Gegenereerd door node scripts/roadsigns_font.mjs uit game/fonts/BarlowCondensed-SemiBold.ttf (SIL OFL 1.1, game/fonts/LICENSE.md).
// De voorloopbreedte van elk teken (${lo} t/m ${hi}) in eenheden van de em (${upm}): de pure laag meet er een bordtekst mee.
export const SIGN_FONT_FAMILY = 'Barlow Condensed';
export const SIGN_FONT_WEIGHT = 600;
const UPM = ${upm}, LO = ${lo};
const ADV = [${arr.join(',')}];
// de breedte van een tekst in de eenheden van de lettergrootte size
export function signTextWidth(text, size) {
  let w = 0;
  for (const ch of String(text)) { const c = ch.charCodeAt(0) - LO; w += (c >= 0 && c < ADV.length && ADV[c]) || ADV[48 - LO]; }
  return w * size / UPM;
}
`;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  const src = fontModule();
  if (process.argv.includes('--check')) {
    if (!fs.existsSync(OUT) || fs.readFileSync(OUT, 'utf8') !== src) { console.log('FOUT: signfont.js past niet bij het lettertype'); process.exit(1); }
    console.log('ok: signfont.js klopt');
  } else { fs.writeFileSync(OUT, src); console.log('geschreven: game/js/roadsigns/signfont.js'); }
}
