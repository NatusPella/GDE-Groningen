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
  A: ['.#.', '#.#', '###', '#.#', '#.#'], B: ['##.', '#.#', '##.', '#.#', '##.'], D: ['##.', '#.#', '#.#', '#.#', '##.'], F: ['###', '#..', '##.', '#..', '#..'], G: ['###', '#..', '#.#', '#.#', '###'],
  H: ['#.#', '#.#', '###', '#.#', '#.#'], K: ['#.#', '#.#', '##.', '#.#', '#.#'], N: ['##.', '#.#', '#.#', '#.#', '#.#'], R: ['##.', '#.#', '##.', '#.#', '#.#'], S: ['###', '#..', '###', '..#', '###'],
  U: ['#.#', '#.#', '#.#', '#.#', '###'], W: ['#.#', '#.#', '#.#', '###', '#.#'],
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


// parodiemerken (kledingcatalogus.js): eigen vormen, geen swoosh, geen drie gelijke strepen, geen klaverblad, zeemeeuw of berg
const LOGO_DOLLART = mirrorRows(['.......aa.......', '......aaaa......', '.....aaaaaa.....', '....aaabbaaa....', '...aaabbbbaaa...', '..aaaabbbbaaaa..', '.aaaaaabbaaaaaa.', 'aaaaaaaaaaaaaaaa']);
const LOGO_HUNEBED = ['.aaaaaaaaaaaaaa.', '.aaaaaaaaaaaaaa.', '..bbbbbbbbbbbb..', '.aaa........aaa.', '.aaa........aaa.', '.aaa........aaa.', '.aaa........aaa.', '.aaa........aaa.'];
const LOGO_WADLOOP = ['.....aaaaaa.....', '...aaaaaaaaaa...', '..aaaaaaaaaaaa..', '.aaabbaaaabbaaa.', '.aabbbbaabbbbaa.', '.aaaaabbbbaaaaa.', '..aaaaaaaaaaaa..', '...aaaaaaaaaa...', '.....aaaaaa.....'];
const LOGO_GRUNNLAB = ['aaaaaaaaaaaaaa..', 'aaaaaaaaaaaaaaa.', 'aaa..........aaa', 'aaa..bbbbbb..aaa', 'aaa..bb......aaa', 'aaa..bb.bbb..aaa', 'aaaaaaaaaaaaaaaa', 'aaaaaaaaaaaaaaaa'];
const LOGO_FIETSBEL = ['....aaaaaaaa....', '..aaaaaaaaaaaa..', '.aaa........aaa.', '.aa....bb....aa.', '.aa...bbbb...aa.', '.aa....bb....aa.', '.aaa........aaa.', '..aaaaaaaaaaaa..', '....aaaaaaaa....'];
const LOGO_PEKELA = ['aaaaaaaaaaaaaaaa', 'aaaaaaaaaaaaaaaa', 'aaaaaaaaaaaaaaaa', 'aaaaaaaaaaaaaaaa', '................', 'aaaaaa..........', '................', '............bbbb'];
const LOGO_BOERKOOL = ['.....bbbbbb.....', '...bbaaaaaabb...', '..baaaaaaaaaab..', '.baaabbbbbbaaab.', '.baabaaaaaabaab.', '.baabaabbaabaab.', '.baabaaaaaabaab.', '.baaabbbbbbaaab.', '..baaaaaaaaaab..', '...bbaaaaaabb...', '.....bbbbbb.....'];
const MERK_WOORDEN = { dollart: 'DOLLART', hunebed: 'HUNEBED', wadloop: 'WADLOOP', grunnlab: 'GRUNNLAB', fietsbel: 'FIETSBEL', pekela: 'PEKELA', boerkool: 'BOERKOOL' };
const h13 = (x, y) => (x * 7 + y * 13) % 11;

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
  // stofstructuren (kledingcatalogus.js stof): a = de kleur van het stuk, b = een tint daarnaast
  stof_rib: (x) => (x % 3 === 0 ? 'b' : 'a'), stof_glitter: (x, y) => (h13(x, y) === 0 ? 'c' : h13(x, y) === 5 ? 'b' : 'a'), stof_linnen: (x, y) => ((x + y * 3) % 5 === 0 || (y % 4 === 0 && x % 3 === 0) ? 'b' : 'a'),
  stof_teddy: (x, y) => ((x * 5 + y * 3) % 7 < 2 ? 'b' : 'a'), stof_leer: (x, y) => ((x * 3 + y) % 13 === 0 ? 'b' : 'a'), stof_quilt: (x, y) => ((x + y) % 8 === 0 || (x - y + 64) % 8 === 0 ? 'b' : 'a'),
  stof_denim: (x, y) => ((x + y) % 3 === 0 ? 'b' : 'a'), stof_gebreid: (x, y) => ((x + (y >> 2) * 2) % 6 < 2 ? 'b' : 'a'),
  print_bloem: (x, y) => { const dx = Math.abs((x % 8) - 3.5), dy = Math.abs((y % 8) - 3.5); return dx + dy < 1.2 ? 'c' : dx + dy <= 2.6 && (dx < 1 || dy < 1) ? 'b' : 'a'; },
  print_dier: (x, y) => ((x * 13 + y * 7) % 17 < 4 ? 'b' : 'a'),
  logo_dollart: emblem(LOGO_DOLLART), logo_hunebed: emblem(LOGO_HUNEBED), logo_wadloop: emblem(LOGO_WADLOOP), logo_grunnlab: emblem(LOGO_GRUNNLAB), logo_fietsbel: emblem(LOGO_FIETSBEL), logo_pekela: emblem(LOGO_PEKELA), logo_boerkool: emblem(LOGO_BOERKOOL),
  ...Object.fromEntries(Object.entries(MERK_WOORDEN).map(([k, w]) => ['tekst_' + k, wordCell(w)])),
};
export const CELL_IDS = Object.freeze(Object.keys(PATTERNS));
export const hasCell = (id) => Object.prototype.hasOwnProperty.call(PATTERNS, id);
// de rijen van de embleem-vakken, voor de test op de breedte
export const EMBLEM_ROWS = Object.freeze({ wapen_stad: WAPEN_STAD, embleem_ster: EMBLEEM_STER, kruis: KRUIS, lanyard: LANYARD, print_blik: PRINT_BLIK, print_golf: PRINT_GOLF, print_berg: PRINT_BERG, print_ring: PRINT_RING, logo_dollart: LOGO_DOLLART, logo_hunebed: LOGO_HUNEBED, logo_wadloop: LOGO_WADLOOP, logo_grunnlab: LOGO_GRUNNLAB, logo_fietsbel: LOGO_FIETSBEL, logo_pekela: LOGO_PEKELA, logo_boerkool: LOGO_BOERKOOL });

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

// ------------------------------------------------------------------------------------------------ hoge resolutie (dichtbij)
// De vakken van 32 x 16 zijn grof voor logo's en woorden. Dichtbij bemonstert het detail een stuk fijner zonder dat het vak groter wordt:
//  - emblemen en logo's: gewogen stem van de vier dichtstbijzijnde texels (bilineair), de klasse met het meeste gewicht wint. Zo worden trappen bochten en diagonalen (kleine geometrie, geen textuur: geen moire);
//  - woorden: een eigen lettertype van 5 x 7 op een raster van 64 x 32 (het 3 x 5-lettertype van het vak blijft voor de politie-tekst en de verte).
export const HI = Object.freeze({ wordW: 64, wordH: 32 });
const FONT57 = {
  A: ['.###.', '#...#', '#...#', '#####', '#...#', '#...#', '#...#'], B: ['####.', '#...#', '#...#', '####.', '#...#', '#...#', '####.'], D: ['####.', '#...#', '#...#', '#...#', '#...#', '#...#', '####.'],
  E: ['#####', '#....', '#....', '####.', '#....', '#....', '#####'], F: ['#####', '#....', '#....', '####.', '#....', '#....', '#....'], G: ['.####', '#....', '#....', '#.###', '#...#', '#...#', '.###.'],
  H: ['#...#', '#...#', '#...#', '#####', '#...#', '#...#', '#...#'], I: ['#####', '..#..', '..#..', '..#..', '..#..', '..#..', '#####'], K: ['#...#', '#..#.', '#.#..', '##...', '#.#..', '#..#.', '#...#'],
  L: ['#....', '#....', '#....', '#....', '#....', '#....', '#####'], N: ['#...#', '##..#', '#.#.#', '#..##', '#...#', '#...#', '#...#'], O: ['.###.', '#...#', '#...#', '#...#', '#...#', '#...#', '.###.'],
  P: ['####.', '#...#', '#...#', '####.', '#....', '#....', '#....'], R: ['####.', '#...#', '#...#', '####.', '#.#..', '#..#.', '#...#'], S: ['.####', '#....', '#....', '.###.', '....#', '....#', '####.'],
  T: ['#####', '..#..', '..#..', '..#..', '..#..', '..#..', '..#..'], U: ['#...#', '#...#', '#...#', '#...#', '#...#', '#...#', '.###.'], W: ['#...#', '#...#', '#...#', '#.#.#', '#.#.#', '##.##', '#...#'],
};
const hiWords = {};
for (const [k, w] of Object.entries(MERK_WOORDEN)) {
  const tw = w.length * 6 - 1, x0 = Math.floor((HI.wordW - tw) / 2), y0 = 12, g = Array.from({ length: HI.wordH }, () => new Array(HI.wordW).fill('.'));
  [...w].forEach((ch, i) => FONT57[ch].forEach((row, dy) => [...row].forEach((c, dx) => { if (c === '#') g[y0 + dy][x0 + i * 6 + dx] = 'b'; })));
  hiWords['tekst_' + k] = g;
}
const SMOOTH = new Set(['wapen_stad', 'embleem_ster', 'kruis', 'lanyard', 'print_blik', 'print_golf', 'print_berg', 'print_ring', ...Object.keys(MERK_WOORDEN).map((k) => 'logo_' + k)]);
export function sampleCellHi(id, u, v) {
  const g = hiWords[id];
  if (g) return g[Math.min(HI.wordH - 1, Math.floor(v * HI.wordH))][Math.min(HI.wordW - 1, Math.floor(u * HI.wordW))];
  if (!SMOOTH.has(id)) return sampleCell(id, u, v);
  const fx = u * W - 0.5, fy = v * H - 0.5, i0 = Math.floor(fx), j0 = Math.floor(fy), tx = fx - i0, ty = fy - j0, votes = {};
  for (const [di, dj, wt] of [[0, 0, (1 - tx) * (1 - ty)], [1, 0, tx * (1 - ty)], [0, 1, (1 - tx) * ty], [1, 1, tx * ty]]) {
    const c = texel(id, Math.max(0, Math.min(W - 1, i0 + di)), Math.max(0, Math.min(H - 1, j0 + dj)));
    votes[c] = (votes[c] || 0) + wt;
  }
  let best = '.', bw = -1;
  for (const c of Object.keys(votes)) if (votes[c] > bw + 1e-9 || (Math.abs(votes[c] - bw) < 1e-9 && c !== '.')) { best = c; bw = votes[c]; }
  return best;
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
