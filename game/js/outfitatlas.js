// Kleding met meer detail (#1151): de patroonatlas. Puur, zonder three of DOM, zodat scripts/kleding_detail_test.mjs alles in gewone node natrekt.
//
// De atlas is één plaat van 8 x 8 vakken van 32 x 16 texels (256 x 128). Elk vak is een patroon met kleurkanalen in plaats van vaste kleuren:
//   '.'  doorzichtig (er komt niets op het kledingstuk)
//   a b c d  kanaal 0 tot 3: de kleuren van het stuk (kleur van het stuk zelf, de tweede kleur, een accent, een tweede accent)
//   r    reflecterend: de band die licht terugkaatst (altijd dezelfde lichte tint, ook op afstand te zien)
// Zo hoort bij het patroon "verticale strepen" één vak, dat voor het supportershirt groen-wit is en voor een bandshirt zwart-wit.
// Het spel tekent de vakken niet als textuur: models3d_outfitdetail.js bakt een vak in vertexkleuren op een paar dunne vlakken die de romp volgen
// (een materiaal voor alle kleding, geen extra materiaal per outfit). Deze atlas is de gedeelde bron, ook voor de test en de galerij.
// Alles is verzonnen en zonder echte merken of logo's: het wapen is dat van de verzonnen club De Stadjers, het embleem is een algemene ster.

export const ATLAS = Object.freeze({ cellW: 32, cellH: 16, cols: 8, rows: 8, width: 256, height: 128 });
export const CHANNELS = Object.freeze({ a: 0, b: 1, c: 2, d: 3, r: 4 });

const W = ATLAS.cellW, H = ATLAS.cellH;

// een embleem van 16 breed (hoogstens 16 hoog) midden in het vak
function emblem(rows) {
  const top = Math.floor((H - rows.length) / 2);
  return (x, y) => {
    const ey = y - top, ex = x - (W - 16) / 2;
    if (ey < 0 || ey >= rows.length || ex < 0 || ex >= 16) return '.';
    return rows[ey][ex];
  };
}
const mirrorRows = (rows) => [...rows, ...[...rows].reverse()];

// De clubwapens en emblemen. Elke rij is precies 16 tekens (de test keurt het).
const WAPEN_STAD = [
  '..cccccccccccc..', '.cccccccccccccc.', '.caaaaaabbbbbbc.', '.caaaaaabbbbbbc.', '.caaaaccccbbbbc.', '.caaaaccccbbbbc.',
  '.caaaaaabbbbbbc.', '.caaaaaabbbbbbc.', '.caaaaaabbbbbbc.', '.caaaaaabbbbbbc.', '..caaaaabbbbbc..', '..caaaaabbbbbc..',
  '...caaaabbbbc...', '....caaabbbc....', '.....ccccccc....', '......ccc.......',
];
const EMBLEEM_STER = mirrorRows([
  '....aaaaaaaa....', '..aaaaaaaaaaaa..', '.aaaaaaccaaaaaa.', '.aaaaaaccaaaaaa.', 'aaaaaccccccaaaaa', 'aaaaaaccccaaaaaa', 'aaaaaaccccaaaaaa', 'aaaaaccaaccaaaaa',
]);
const KRUIS = [
  ...Array(6).fill('......aaaa......'), ...Array(4).fill('aaaaaaaaaaaaaaaa'), ...Array(6).fill('......aaaa......'),
];
const LANYARD = ['a..............a', '.a............a.', '..a..........a..', '...a........a...', '....a......a....', '.....a....a.....', '......a..a......', '.......aa.......'];
const PRINT_BLIK = [
  '......aaaaaa....', '.....aaaaaa.....', '....aaaaaa......', '...aaaaaaaaaa...', '......aaaaa.....', '.....aaaa.......', '....aaaa........', '...aaa..........',
];
const PRINT_GOLF = ['...aaa....aaa...', '..aaaaa..aaaaa..', '.aa...aaaa...aa.', 'aa.....aa.....aa'];
const PRINT_BERG = ['.......aa.......', '......aaaa......', '.....aaaaaa.....', '....aaaaaaaa....', '...aaaaaaaaaa...', '..aaaaaaaaaaaa..', '.aaaaaaaaaaaaaa.', 'aaaaaaaaaaaaaaaa'];
const PRINT_RING = [
  '.....aaaaaa.....', '...aaaaaaaaaa...', '..aaaa....aaaa..', '.aaa........aaa.', '.aa....bb....aa.', '.aa....bb....aa.', '.aaa........aaa.', '..aaaa....aaaa..', '...aaaaaaaaaa...', '.....aaaaaa.....',
];

// een blokletter van 3 x 5 (alleen de letters van het algemene woord POLITIE)
const FONT = {
  P: ['###', '#.#', '###', '#..', '#..'], O: ['###', '#.#', '#.#', '#.#', '###'], L: ['#..', '#..', '#..', '#..', '###'],
  I: ['###', '.#.', '.#.', '.#.', '###'], T: ['###', '.#.', '.#.', '.#.', '.#.'], E: ['###', '#..', '###', '#..', '###'],
};
function wordCell(word, ch = 'b') {
  const w = word.length * 4 - 1, x0 = Math.floor((W - w) / 2), y0 = 5;
  return (x, y) => {
    const i = Math.floor((x - x0) / 4), dx = (x - x0) % 4, dy = y - y0;
    if (x < x0 || i < 0 || i >= word.length || dx > 2 || dy < 0 || dy > 4) return '.';
    return FONT[word[i]][dy][dx] === '#' ? ch : '.';
  };
}

const PATTERNS = {
  effen: () => 'a',
  streep_v: (x) => (x % 4 < 2 ? 'a' : 'b'),
  streep_smal: (x) => (x % 2 ? 'b' : 'a'),
  streep_h: (x, y) => (y % 4 < 2 ? 'a' : 'b'),
  ruit: (x, y) => (((x >> 2) + (y >> 2)) & 1 ? 'b' : 'a'),
  helften: (x) => (x < W / 2 ? 'a' : 'b'),
  kleurblok: (x, y) => (y < H / 2 ? 'a' : 'b'),
  reflect_band: (x, y) => (y >= 5 && y <= 10 ? 'r' : '.'),
  reflect_dubbel: (x, y) => ((y >= 2 && y <= 4) || (y >= 10 && y <= 12) ? 'r' : '.'),
  reflect_smal: (x, y) => (y >= 6 && y <= 8 ? 'r' : '.'),
  bretels: (x) => ((x >= 6 && x <= 9) || (x >= 22 && x <= 25) ? 'r' : '.'),
  bretel_plat: (x) => ((x >= 6 && x <= 9) || (x >= 22 && x <= 25) ? 'b' : '.'),
  naad: (x) => (x === 15 || x === 16 ? 'b' : '.'),
  rits: (x, y) => (x === 15 || x === 16 ? (y === 1 || y === 2 ? 'c' : 'b') : '.'),
  knopen: (x, y) => ((x === 15 || x === 16) && y % 4 === 1 ? 'b' : '.'),
  dubbelrij: (x, y) => (((x >= 9 && x <= 10) || (x >= 21 && x <= 22)) && y % 5 === 2 ? 'b' : '.'),
  zak: (x, y) => {
    if (x < 3 || x > 28 || y > 14) return '.';
    if (x === 3 || x === 28 || y === 14 || y <= 4) return 'b';
    return 'a';
  },
  kraag: (x, y) => { const d = Math.abs(x - 15.5); return y < 9 && d >= 1 + y * 0.9 && d <= 13 - y * 0.6 ? 'b' : '.'; },
  revers: (x, y) => { const d = Math.abs(x - 15.5); return Math.abs(d - (2 + y * 0.8)) < 1.6 ? 'b' : '.'; },
  manchet: (x, y) => (y < 4 ? 'b' : '.'),
  riem: (x, y) => (y >= 5 && y <= 9 ? (x >= 14 && x <= 17 ? 'c' : 'a') : '.'),
  schort: (x, y) => { const d = Math.abs(x - 15.5); if (y < 2 && d > 4) return '.'; if (d > 6 + y * 0.5) return '.'; return y >= 9 && y <= 13 && d >= 3 && d <= 9 ? 'b' : 'a'; },
  das: (x, y) => { const d = Math.abs(x - 15.5); if (y < 3) return d <= 2.5 ? 'b' : '.'; return d <= 1.5 + Math.min(2, (y - 3) / 4) ? 'a' : '.'; },
  diag: (x, y) => (Math.abs(y - x / 2) < 1.4 ? 'b' : '.'),
  streep_zij: (x) => ((x >= 10 && x <= 12) || (x >= 19 && x <= 21) ? 'b' : '.'),
  band_blokjes: (x, y) => (y < 8 ? (((x >> 2) + (y >> 2)) & 1 ? 'b' : 'a') : '.'),
  wapen_stad: emblem(WAPEN_STAD),
  embleem_ster: emblem(EMBLEEM_STER),
  kruis: emblem(KRUIS),
  lanyard: emblem(LANYARD),
  tekst_politie: wordCell('POLITIE'),
  print_blik: emblem(PRINT_BLIK),
  print_golf: emblem(PRINT_GOLF),
  print_berg: emblem(PRINT_BERG),
  print_ring: emblem(PRINT_RING),
};
export const CELL_IDS = Object.freeze(Object.keys(PATTERNS));
export const hasCell = (id) => Object.prototype.hasOwnProperty.call(PATTERNS, id);
// de rijen van de embleem-vakken, voor de test op de breedte
export const EMBLEM_ROWS = Object.freeze({ wapen_stad: WAPEN_STAD, embleem_ster: EMBLEEM_STER, kruis: KRUIS, lanyard: LANYARD, print_blik: PRINT_BLIK, print_golf: PRINT_GOLF, print_berg: PRINT_BERG, print_ring: PRINT_RING });

// Waar een vak in de atlas ligt (een vak per plek, in de volgorde van CELL_IDS).
export function cellRect(id) {
  const i = CELL_IDS.indexOf(id);
  if (i < 0 || i >= ATLAS.cols * ATLAS.rows) return null;
  return { x: (i % ATLAS.cols) * W, y: Math.floor(i / ATLAS.cols) * H, w: W, h: H, index: i };
}
// Het teken op texel (x, y) van een vak; buiten het vak is het doorzichtig.
export function texel(id, x, y) {
  const f = PATTERNS[id];
  if (!f || x < 0 || y < 0 || x >= W || y >= H) return '.';
  return f(x | 0, y | 0);
}
// Een bemonstering op (u, v) in 0..1: u loopt over de breedte, v van boven naar beneden.
export function sampleCell(id, u, v) {
  return texel(id, Math.min(W - 1, Math.floor(u * W)), Math.min(H - 1, Math.floor(v * H)));
}
// De hele atlas als bytes (0 doorzichtig, 1 tot 4 kanaal a tot d, 5 reflecterend): één plaat voor de galerij en de test.
export function rasterAtlas() {
  const out = new Uint8Array(ATLAS.width * ATLAS.height);
  for (const id of CELL_IDS) {
    const r = cellRect(id);
    if (!r) continue;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const c = texel(id, x, y);
      out[(r.y + y) * ATLAS.width + r.x + x] = c === '.' ? 0 : CHANNELS[c] + 1;
    }
  }
  return out;
}
