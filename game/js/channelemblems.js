// The emblem of every radio channel (kwaliteitsronde 0.70, F3q): one flat badge per channel in the screen-print style of the design
// system (DESIGN_SYSTEM.md: a dark ink outline, a hard shadow, a thin cream misprint ring, two or three ink colours). Drawn as inline
// SVG from data, so no download and no image file: the zenderkaart (radiocardui.js), the radio wheel (radiowielview.js), the HUD
// notice and the chip by the speedometer (hud_panel.js) all use the same badge. Pure and node-safe (strings in, string out);
// scripts/radiocard_test.mjs checks every channel. All names and pictures are made up: no real station, brand or logo.
import { CHANNELS } from './radiochannels.js';

const INK = '#1d1b17';
// shape: the outline of the badge; glyph: the picture inside; mono: letters in the heading font; colours from the design tokens
// (DESIGN_SYSTEM.md palette and ds-tokens.css, checked by scripts/release/design_rules.mjs).
export const EMBLEMS = Object.freeze({
  gmusic: { shape: 'tegel', bg: '#0e6b3c', fg: '#f3ead3', accent: '#f9c80e', glyph: 'golf', mono: 'G' },
  nachtstreek: { shape: 'rond', bg: '#1f2a3a', fg: '#f3ead3', accent: '#f9c80e', glyph: 'maan' },
  nachtjazz: { shape: 'zeshoek', bg: '#1b1d22', fg: '#c9a0e0', accent: '#f9c80e', glyph: 'sterren', mono: 'NJ' },
  wierde: { shape: 'tegel', bg: '#5a8445', fg: '#f3ead3', accent: '#c9a876', glyph: 'terp' },
  tokkie: { shape: 'ster', bg: '#ff5fb4', fg: INK, accent: '#f9c80e', glyph: 'bliksem', mono: 'TB' },
  ruis: { shape: 'rond', bg: '#55524c', fg: '#d8d4c8', accent: '#3fc97a', glyph: 'ruis' },
  noordkust: { shape: 'rond', bg: '#2c7790', fg: '#f3ead3', accent: '#f9c80e', glyph: 'kust' },
  stadion: { shape: 'rond', bg: '#f9c80e', fg: '#f3ead3', accent: '#0e6b3c', glyph: 'bal' },
  veenvuur: { shape: 'schild', bg: INK, fg: '#f9c80e', accent: '#ff5a3c', glyph: 'vlam' },
  __uit: { shape: 'rond', bg: '#4d483c', fg: '#d8d4c8', accent: '#e8505b', glyph: 'uit' },
});
export const OFF_EMBLEM = '__uit';
export const SHAPES = ['tegel', 'rond', 'zeshoek', 'ster', 'schild'];

const r1 = (v) => Math.round(v * 10) / 10;
const poly = (pts) => pts.map(([x, y]) => `${r1(x)} ${r1(y)}`).join(' L');
function ringPoints(n, rOut, rIn, rot = -Math.PI / 2) {
  const pts = [];
  for (let i = 0; i < n * (rIn ? 2 : 1); i++) {
    const r = rIn && i % 2 ? rIn : rOut;
    const a = rot + (Math.PI * 2 * i) / (n * (rIn ? 2 : 1));
    pts.push([32 + r * Math.cos(a), 32 + r * Math.sin(a)]);
  }
  return pts;
}
// The outline as one path in a 64 x 64 box; `s` shrinks it around the centre (the misprint ring).
export function shapePath(shape, s = 1) {
  const k = (v) => r1(32 + (v - 32) * s);
  switch (shape) {
    case 'tegel': { const a = k(5), b = k(59), r = r1(13 * s); return `M${r1(a + r)} ${a}H${r1(b - r)}Q${b} ${a} ${b} ${r1(a + r)}V${r1(b - r)}Q${b} ${b} ${r1(b - r)} ${b}H${r1(a + r)}Q${a} ${b} ${a} ${r1(b - r)}V${r1(a + r)}Q${a} ${a} ${r1(a + r)} ${a}Z`; }
    case 'zeshoek': return 'M' + poly(ringPoints(6, 28 * s, 0)) + 'Z';
    case 'ster': return 'M' + poly(ringPoints(12, 29 * s, 24 * s)) + 'Z';
    case 'schild': return `M32 ${k(4)}L${k(57)} ${k(12)}V${k(30)}C${k(57)} ${k(45)} ${k(46)} ${k(55)} 32 ${k(60)}C${k(18)} ${k(55)} ${k(7)} ${k(45)} ${k(7)} ${k(30)}V${k(12)}Z`;
    default: { const r = r1(27 * s); return `M32 ${r1(32 - r)}A${r} ${r} 0 1 1 32 ${r1(32 + r)}A${r} ${r} 0 1 1 32 ${r1(32 - r)}Z`; }
  }
}

// The picture inside: SVG markup in the 64 x 64 box.
function glyphSvg(e) {
  const { fg, accent } = e;
  switch (e.glyph) {
    case 'golf': return `<path d="M15 46h34" stroke="${accent}" stroke-width="4" stroke-linecap="round" fill="none"/>`;
    case 'maan': return `<path d="M36 13a18 18 0 1 0 14 30a14.5 14.5 0 1 1 -14 -30z" fill="${accent}" stroke="${INK}" stroke-width="2"/><circle cx="19" cy="21" r="2.2" fill="${fg}"/><circle cx="25" cy="13" r="1.5" fill="${fg}"/><path d="M12 51h40" stroke="${fg}" stroke-width="3" stroke-linecap="round" stroke-dasharray="6 5"/>`;
    case 'sterren': return `<path d="M44 12l1.6 3.6 3.6 1.6-3.6 1.6L44 22.4l-1.6-3.6-3.6-1.6 3.6-1.6z" fill="${accent}"/><circle cx="20" cy="17" r="1.8" fill="${fg}"/><path d="M16 49h32" stroke="${fg}" stroke-width="2.5" stroke-linecap="round"/>`;
    case 'terp': return `<path d="M7 50Q32 26 57 50Z" fill="${accent}" stroke="${INK}" stroke-width="2"/><path d="M29 38V24h6v14z" fill="${fg}" stroke="${INK}" stroke-width="2"/><path d="M27 24l5-9 5 9z" fill="${fg}" stroke="${INK}" stroke-width="2"/><circle cx="47" cy="18" r="5" fill="#f9c80e" stroke="${INK}" stroke-width="2"/>`;
    case 'bliksem': return `<path d="M43 7l-7 10h5l-4 9" stroke="${accent}" stroke-width="3" fill="none" stroke-linejoin="round"/>`;
    case 'ruis': return `<path d="M11 33l5-8 5 14 5-18 5 20 5-15 5 11 5-7 5 3" stroke="${accent}" stroke-width="3.2" fill="none" stroke-linejoin="round" stroke-linecap="round"/><path d="M15 47h34M19 52h26" stroke="${fg}" stroke-width="2" stroke-linecap="round" stroke-dasharray="2 3"/>`;
    case 'kust': return `<circle cx="32" cy="29" r="10" fill="${accent}" stroke="${INK}" stroke-width="2"/><path d="M9 41q5.75-5 11.5 0t11.5 0 11.5 0 11.5 0" stroke="${fg}" stroke-width="3.2" fill="none" stroke-linecap="round"/><path d="M13 49q4.75-4 9.5 0t9.5 0 9.5 0 9.5 0" stroke="${fg}" stroke-width="2.6" fill="none" stroke-linecap="round"/>`;
    case 'vlam': return `<path d="M32 10C38 21 47 26 45 39C44 49 37 55 32 55C25 55 18 49 18 40C18 31 25 28 27 20C30 27 31 30 35 31C36 24 34 17 32 10Z" fill="${accent}" stroke="${INK}" stroke-width="2.2"/><path d="M32 30C35 37 40 40 39 46C38 51 35 53 32 53C28 53 25 50 25 46C25 41 29 40 30 35C31 38 32 39 33 39C34 36 33 33 32 30Z" fill="${fg}"/>`;
    case 'bal': return `<circle cx="32" cy="32" r="15" fill="${fg}" stroke="${INK}" stroke-width="2.2"/><path d="M32 24l7 5-2.7 8h-8.6L25 29z" fill="${INK}"/><path d="M32 24V17M39 29l6-3M37.3 37l4 6M28.7 37l-4 6M25 29l-6-3" stroke="${INK}" stroke-width="2" stroke-linecap="round"/><path d="M10 51h44" stroke="${accent}" stroke-width="3" stroke-linecap="round"/>`;
    case 'uit': return `<path d="M15 27h8l11-9v28l-11-9h-8z" fill="${fg}" stroke="${INK}" stroke-width="2" stroke-linejoin="round"/><path d="M41 25l11 14M52 25 41 39" stroke="${accent}" stroke-width="4" stroke-linecap="round"/>`;
    default: return '';
  }
}

function monoSvg(e) {
  if (!e.mono) return '';
  const two = e.mono.length > 1;
  const size = two ? 22 : 36;
  const y = e.glyph === 'golf' ? 40 : e.glyph === 'bliksem' ? 44 : two ? 41 : 44;
  const tilt = e.shape === 'ster' ? ' transform="rotate(-8 32 34)"' : '';
  return `<text x="32" y="${y}" text-anchor="middle" font-size="${size}" font-weight="800" fill="${e.fg}" style="font-family:var(--ds-font-zeef-kop, sans-serif)"${tilt}>${e.mono}</text>`;
}

// A channel that has no emblem of its own (a new one in radiochannels.js) gets a plain green disc with its first letter.
export function emblemFor(id) {
  if (EMBLEMS[id]) return EMBLEMS[id];
  const c = CHANNELS.find((z) => z.id === id);
  const letter = c && c.name ? c.name.trim().charAt(0).toUpperCase() : 'R';
  return { shape: 'rond', bg: '#0e6b3c', fg: '#f3ead3', accent: '#f9c80e', glyph: '', mono: letter.replace(/[^A-Z0-9]/g, '') || 'R' };
}

// The channel's own colour, for the accent line of the card and the wheel.
export const emblemColor = (id) => emblemFor(id).bg;

// The badge as inline SVG. size in px; cls: an extra class; the badge is decoration (aria-hidden), the name sits beside it as text.
// x, y: the place inside a parent SVG (the radio wheel); left out for a badge in HTML.
export function emblemSvg(id, { size = 64, cls = '', x = null, y = null } = {}) {
  const e = emblemFor(id);
  const sz = Math.max(8, Math.round(Number(size) || 64));
  const pos = Number.isFinite(x) && Number.isFinite(y) ? ` x="${r1(x)}" y="${r1(y)}"` : '';
  return `<svg class="zb${cls ? ' ' + cls : ''}" data-zb="${String(id).replace(/[^a-z0-9_]/gi, '')}"${pos} width="${sz}" height="${sz}" viewBox="-2 -2 70 70" style="fill:none;stroke:none;overflow:visible" aria-hidden="true" focusable="false">` + // ds3-uitzondering: het beeldmerk is een tekening uit data (vorm, kleuren, letter per zender), geen icoon dat Phosphor kent; eigen kleuren: geen fill of stroke van de omliggende stijl erven
    `<path d="${shapePath(e.shape)}" transform="translate(3 3)" fill="${INK}"/>` + // ds3-uitzondering: de harde schaduw van het beeldmerk is deel van de tekening
    `<path d="${shapePath(e.shape)}" fill="${e.bg}" stroke="${INK}" stroke-width="2.6" stroke-linejoin="round"/>` +
    `<path d="${shapePath(e.shape, 0.84)}" fill="none" stroke="${e.fg}" stroke-opacity="0.5" stroke-width="1.4" stroke-linejoin="round"/>` +
    glyphSvg(e) + monoSvg(e) + '</svg>';
}
