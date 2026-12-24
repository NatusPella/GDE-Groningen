// Belettering op voertuigen (#1723): een blokletter van 5 pixels hoog als platte dozen op de flank, in de geometrie van het voertuig zelf
// (geen textuur, geen extra draw call, Node-safe). Alleen verzonnen namen (docs/MERKENREGISTER.md) en gewone woorden. Samen spelen: de
// tekst volgt uit het model en de vorm, die al in de snapshot gaan; iedereen ziet dezelfde letters.
// Elke letter: vijf rijen van boven naar beneden, een bit per pixel (breedte 3, M, N en W breder).
const G = {
  A: ['010', '101', '111', '101', '101'], B: ['110', '101', '110', '101', '110'], C: ['011', '100', '100', '100', '011'], D: ['110', '101', '101', '101', '110'],
  E: ['111', '100', '110', '100', '111'], F: ['111', '100', '110', '100', '100'], G: ['011', '100', '101', '101', '011'], H: ['101', '101', '111', '101', '101'],
  I: ['111', '010', '010', '010', '111'], J: ['001', '001', '001', '101', '010'], K: ['101', '101', '110', '101', '101'], L: ['100', '100', '100', '100', '111'],
  M: ['10001', '11011', '10101', '10001', '10001'], N: ['1001', '1101', '1011', '1001', '1001'], O: ['010', '101', '101', '101', '010'],
  P: ['110', '101', '110', '100', '100'], R: ['110', '101', '110', '101', '101'], S: ['011', '100', '010', '001', '110'], T: ['111', '010', '010', '010', '010'],
  U: ['101', '101', '101', '101', '111'], V: ['101', '101', '101', '101', '010'], W: ['10001', '10001', '10101', '11011', '10001'],
  Y: ['101', '101', '010', '010', '010'], Z: ['111', '001', '010', '100', '111'], ' ': ['00', '00', '00', '00', '00'],
};
export const LETTERS = Object.keys(G);
const glyphsOf = (text) => [...String(text).toUpperCase()].map((c) => G[c] || G[' ']);
// De breedte van een tekst in meters bij een letterhoogte h (een pixel is h / 5; tussen twee letters een pixel)
export function textWidth(text, h) {
  const g = glyphsOf(text);
  return g.length ? (g.reduce((n, r) => n + r[0].length, 0) + g.length - 1) * h / 5 : 0;
}
// Zet `text` op de flank z (kant s = +1 rechts, -1 links) met het midden op (cx, cy); van buiten leest hij van links naar rechts.
// maxW: past hij niet, dan worden de letters kleiner. -> het aantal dozen
export function letterSide(B, text, { cx, cy, z, s, h, color, maxW = Infinity, depth = 0.012 }) {
  const wide = textWidth(text, h);
  if (wide > maxW) h *= maxW / wide;
  const px = h / 5;
  let at = -textWidth(text, h) / 2, n = 0;
  for (const rows of glyphsOf(text)) {
    for (let r = 0; r < 5; r++) {
      // aaneengesloten pixels in een rij zijn een doos
      for (let i = 0; i < rows[r].length; i++) {
        if (rows[r][i] !== '1') continue;
        let j = i;
        while (rows[r][j + 1] === '1') j++;
        const w = (j - i + 1) * px;
        B.box(cx + s * (at + i * px + w / 2), cy + (2 - r) * px, z + s * depth / 2, w, px, depth, color);
        n++; i = j;
      }
    }
    at += (rows[0].length + 1) * px;
  }
  return n;
}
