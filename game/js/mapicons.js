// How map icons are sized and thinned: shared by the full map and the minimap
// (node-safe, no DOM). Every icon has a category with a priority; zoomed out
// only the important categories show, zoomed in more, and where two icons
// would overlap the one with the higher priority wins.
import { INK, inkA, ICON_RIM, ICON_FILL, ICON_GLYPH_LIGHT, iconMinZoom, iconVisibleAtZoom } from './mapstyle.js';

// pri: who wins a collision; keep: never dropped by a collision. Alleen de speler, zijn
// maat en het doel zijn nooit weg te drukken; alle andere categorieën wijken voor een
// hogere prioriteit, zodat de kaart in het centrum niet dichtslibt. De zoom waarop een
// categorie verschijnt staat in mapstyle.js (ICON_MIN_ZOOM), met de andere laagregels.
const CATS = {
  player: { pri: 1000, keep: true },
  partner: { pri: 950, keep: true }, // medespelers (samen spelen, #95)
  goal: { pri: 900, keep: true },
  mission: { pri: 800 },
  police: { pri: 700 },
  gevaar: { pri: 650 },
  rival: { pri: 640 },
  halte: { pri: 620 },
  subdoel: { pri: 590 },
  home: { pri: 600 },
  own: { pri: 560 },
  station: { pri: 520 },
  ovhalte: { pri: 150 }, // de bushalte: klein papieren speldje, alleen dichtbij (keuring 23-12)
  zorg: { pri: 500 },
  politiebureau: { pri: 490 },
  garage: { pri: 450 },
  job: { pri: 400 },
  fun: { pri: 300 },
  shop: { pri: 250 },
  ommeland: { pri: 240 },
  companion: { pri: 230 },
  tip: { pri: 120 },
  horeca: { pri: 110 },
  flitspaal: { pri: 100 },
  other: { pri: 200 },
};

export function mapCategory(kind) {
  if (kind === 'player') return 'player';
  if (kind === 'partner') return 'partner';
  if (kind === 'userWaypoint' || kind === 'sj-target' || kind === 'missionActive' || kind.startsWith('ma-')) return 'goal';
  // mission layers (missionmap.js)
  if (kind === 'mm-gevaar') return 'gevaar';
  if (kind === 'mm-rival') return 'rival';
  if (kind === 'mm-halte' || kind === 'mm-ring' || kind === 'mm-pad' || kind === 'mm-brug' || kind === 'mm-brug-open') return 'halte';
  if (kind === 'mm-subdoel' || kind === 'mm-hulp') return 'subdoel';
  if (kind === 'waypoint' || kind === 'sj-dot') return 'mission';
  if (kind === 'missionIdle' || kind.startsWith('mi-')) return 'mission';
  if (kind === 'cash' || kind.startsWith('police')) return 'police';
  if (kind.startsWith('home')) return 'home';
  if (kind === 'own') return 'own';
  if (kind === 'station') return 'station';
  if (kind === 'ov-halte') return 'ovhalte'; // het OV-filter (ovmissie.js) houdt hem, maar hij is geen station: hij verschijnt pas dichtbij
  if (kind === 'hospital') return 'zorg';
  if (kind === 'politiebureau') return 'politiebureau';
  if (kind === 'garage') return 'garage';
  if (kind.startsWith('sj-')) return 'job';
  if (kind.startsWith('shop-')) return 'shop';
  if (kind.startsWith('perceel-eigen') || kind === 'perceel-machine' || kind === 'perceel-afnemer') return 'home'; // je eigen velden en machines blijven ook ver uitgezoomd staan (20-11)
  if (kind.startsWith('perceel-')) return 'ommeland';
  if (kind === 'beppe') return 'ommeland'; // het eerbetoonbankje (#832): altijd zichtbaar op de kaart
  if (kind === 'dorp' || kind === 'dorpKlaar' || kind === 'wereldeinde') return 'ommeland';
  if (kind === 'companion') return 'companion';
  if (kind === 'eierbalTip') return 'tip';
  if (kind === 'horeca') return 'horeca';
  if (kind === 'flitspaal') return 'flitspaal';
  if (kind === 'uitkijkpunt') return 'ommeland'; // #807 A15: per streek, onderweg zichtbaar
  if (kind === 'monument') return 'ommeland'; // een monumentgebied (heritagearea.js): altijd zichtbaar
  if (kind === 'onderdeel' || kind === 'wrakduik' || kind === 'streekuitdaging') return 'fun';
  if (kind === 'pigeon' || kind === 'heli' || kind === 'ballon' || kind === 'padel' || kind.startsWith('act-') || kind.startsWith('pg-')) return 'fun';
  return 'other';
}

// wordt nooit weggedrukt: de speler, zijn maat, het doel en je eigen velden
export function isKeptKind(kind) {
  return !!CATS[mapCategory(kind)].keep || kind.startsWith('perceel-eigen');
}

export function mapPriority(kind) {
  return CATS[mapCategory(kind)].pri;
}

// whether this kind shows at this zoom
export function mapKindVisible(kind, zoom) {
  return iconVisibleAtZoom(mapCategory(kind), zoom);
}

// icon scale for the full map: 2.1 zoomed out, up to 3.2 right on the street.
// The base icon is about 10 units wide, so that is 21 to 32 px.
export function mapIconScale(zoom) {
  return Math.max(2.1, Math.min(3.2, 2.1 + Math.log2(Math.max(1, zoom)) * 0.4));
}

// Icon size floors (#114). The base icon is ICON_UNITS wide; a floor is in
// HUD px, so it grows with the HUD scale (uiscale.js zoom) by itself. The
// minimap is small and read at a glance: its icons are bigger in proportion.
export const ICON_UNITS = 10;
export const MIN_ICON_PX = 21; // full map and minimap, at any zoom
const MINI_ICON_FRAC = 0.095; // minimap icon / minimap size
const MINI_YOU_FACTOR = 1.15; // goals and routes a little bigger than places
export function miniIconScale(mapPx, you = false) {
  const px = Math.max(MIN_ICON_PX, (mapPx || 0) * MINI_ICON_FRAC) * (you ? MINI_YOU_FACTOR : 1);
  return Math.round(px / ICON_UNITS * 100) / 100;
}
// Two icons never closer than this (centre to centre, px) for a scale: a
// little more than one icon width, so rims never touch.
const ICON_GAP_FACTOR = 1.45;
export const iconGapPx = (scale) => Math.round(ICON_UNITS * scale * ICON_GAP_FACTOR);

// The rim colour of an icon's disc per category, so the kinds read apart at a glance
// (the colours are in mapstyle.js, ICON_RIM)
export function mapRimColor(kind) {
  return ICON_RIM[mapCategory(kind)] || inkA('cream', 0.92);
}

// Reusable scratch buffers for placeIcons to avoid per-frame allocations.
const _placePool = [];
const _placeOrder = [];
const _placeGrid = new Map();
const _placeBucketPool = [];
const _placeUsedKeys = [];
const cmpPlaceOrder = (a, b) => b.pri - a.pri || a.i - b.i;

// Icons that have to be drawn, in any order: [{ kind, sx, sy }]. Returns the
// ones that fit: the highest priority first, an icon whose centre lies closer
// than `gap` px to one already placed is dropped (unless its category is kept).
export function placeIcons(items, gap, out = []) {
  const n = items.length;
  out.length = 0;
  if (!n) return out;
  _placeOrder.length = n;
  for (let i = 0; i < n; i++) {
    let slot = _placePool[i];
    if (!slot) { slot = { it: null, i: 0, pri: 0 }; _placePool[i] = slot; }
    const it = items[i];
    slot.it = it;
    slot.i = i;
    slot.pri = mapPriority(it.kind);
    _placeOrder[i] = slot;
  }
  _placeOrder.sort(cmpPlaceOrder);
  const cell = Math.max(1, gap);
  const gap2 = gap * gap;
  for (let idx = 0; idx < n; idx++) {
    const slot = _placeOrder[idx];
    const it = slot.it;
    const pri = slot.pri;
    const gx = Math.floor(it.sx / cell), gy = Math.floor(it.sy / cell);
    let clash = false;
    for (let dx = -1; dx <= 1 && !clash; dx++) {
      const base = (gx + dx) * 65537;
      for (let dy = -1; dy <= 1 && !clash; dy++) {
        const row = _placeGrid.get(base + gy + dy);
        if (!row) continue;
        for (let k = 0; k < row.length; k++) {
          const o = row[k];
          const ox = o.sx - it.sx, oy = o.sy - it.sy;
          if (ox * ox + oy * oy < gap2) { clash = true; break; }
        }
      }
    }
    if (clash && !CATS[mapCategory(it.kind)].keep && !it.kind.startsWith('perceel-eigen')) continue;   // je eigen velden worden nooit weggedrukt (20-11)
    const key = gx * 65537 + gy;
    let bucket = _placeGrid.get(key);
    if (!bucket) {
      bucket = _placeBucketPool.length ? _placeBucketPool.pop() : [];
      _placeGrid.set(key, bucket);
      _placeUsedKeys.push(key);
    }
    bucket.push(it);
    it.pri = pri;
    out.push(it);
  }
  for (let i = 0; i < _placeUsedKeys.length; i++) {
    const bucket = _placeGrid.get(_placeUsedKeys[i]);
    bucket.length = 0;
    _placeBucketPool.push(bucket);
  }
  _placeGrid.clear();
  _placeUsedKeys.length = 0;
  for (let i = 0; i < n; i++) _placeOrder[i].it = null;
  _placeOrder.length = 0;
  // drawn lowest first, so the important ones lie on top
  return out.reverse();
}

// --- contrast of the icon's halo (#114) ----------------------------------------
// An icon sits on whatever the map is: meadow, water, a building, the night
// palette. Three rings from the outside in guarantee it is outlined on any of
// them: a dark outline, a cream ring, then the category rim on the dark disc.
// The ground is either dark (the cream ring stands out) or light (the dark
// outline does), so one of the two outer rings reaches GRAPHIC_CONTRAST (WCAG
// 2.1 non-text, 3:1) on every palette; mapicons_test checks that on all of them.
export const HALO_DARK = INK.dark;
export const HALO_LIGHT = INK.cream;
export const GRAPHIC_CONTRAST = 3;
export const GLYPH_CONTRAST = 4.5; // the glyph on its badge is text-like (21-11)
const chan = (v) => { const c = v / 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; };
// relative luminance of '#rrggbb'
function hexLuminance(hex) {
  return 0.2126 * chan(parseInt(hex.slice(1, 3), 16)) + 0.7152 * chan(parseInt(hex.slice(3, 5), 16)) + 0.0722 * chan(parseInt(hex.slice(5, 7), 16));
}
export function hexContrast(a, b) {
  const [hi, lo] = [hexLuminance(a), hexLuminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}
// the rim of the category, unless it would vanish on the dark disc
export function haloRim(kind) {
  const rim = mapRimColor(kind);
  return rim[0] === '#' && hexContrast(rim, HALO_DARK) >= GRAPHIC_CONTRAST ? rim : HALO_LIGHT;
}
// the ring that outlines an icon on a given ground ('#rrggbb'): the better of cream and dark
export function haloOutline(ground) {
  return hexContrast(HALO_LIGHT, ground) >= hexContrast(HALO_DARK, ground) ? HALO_LIGHT : HALO_DARK;
}

// --- one icon, one colour (#114) -----------------------------------------------
// Like the maps of open-world crime games: every place is a flat silhouette in the
// colour of its category with a dark outline and its detail in dark ink. The
// colour is the category (red care, blue police, orange garage ...), so the
// colour alone says what kind of place it is. hud_panel.js draws it from the
// glyphs; the pairs below are checked by mapicons_test (fill/ink 3:1, and on
// every ground at least one of the two reaches 3:1).
export const FLAT_FILL = ICON_FILL;
// UI versie 2 (keuring 23-12): één stijl voor plekken, een licht papieren speldje met één inktrand en het teken in inkt. Kleur is er alleen voor
// een doel, gevaar en eigen bezit; die tekenen hun eigen kleurige teken (geen badge). De vorm per categorie (BADGE_SHAPE) en het teken dragen de betekenis.
export const PAPIER_SPELD = INK.paper;
// The badge: one shape per category next to its colour (so colour is never the only cue),
// a light glyph on a saturated fill, a darker rim, a soft shadow (hud_panel.js flatSprite).
export const BADGE_SHAPE = {
  zorg: 'circle', politiebureau: 'shield', garage: 'hex', station: 'pill', job: 'diamond',
  shop: 'tile', fun: 'circle', horeca: 'squircle', ovhalte: 'circle', ommeland: 'pin', flitspaal: 'octagon', tip: 'circle', other: 'circle',
};
// 22-11: station, ommeland en flitspaal kregen een eigen vorm: tegen de groene winkels, horeca en zorg liggen hun blauw en rood bij
// tritanopie en deuteranopie te dicht (kaart_ds3_test meet het per paar), dus daar moet de vorm het verschil dragen.
export const BADGE_UNITS = 11; // the badge's width in base units (the glyph is about 10)
// Het Phosphor-icoon in de badge, per vorm: de doos (deel van de badgebreedte; het icoon vult ongeveer 84 % van zijn doos) en een
// verschuiving omlaag (deel van de breedte), zodat het glyph optisch in het midden van het vlak staat (een schild is boven breed en
// onder smal, een pin heeft zijn middelpunt boven de punt). Gemeten in het icoonblad (scripts/kaart_ds3_beeld.mjs).
export const BADGE_GLYPH = {
  circle: { box: 0.66, dy: 0 }, tile: { box: 0.68, dy: 0 }, squircle: { box: 0.62, dy: 0 }, pill: { box: 0.6, dy: 0 }, hex: { box: 0.6, dy: 0 },
  diamond: { box: 0.52, dy: 0 }, shield: { box: 0.54, dy: 0.04 }, octagon: { box: 0.62, dy: 0 }, pin: { box: 0.52, dy: -0.07 },
};
// Onder deze badgemaat (px) is een glyph niet meer te herkennen: dan draagt de vorm (met de kleur) de betekenis. De minikaart en de
// grote kaart komen er nooit onder (MIN_ICON_PX), alleen een verre uitzoom van een andere laag.
export const MIN_GLYPH_PX = 16;
export const GLYPH_LIGHT = ICON_GLYPH_LIGHT;
export function badgeShape(kind) { return BADGE_SHAPE[mapCategory(kind)] || 'circle'; }
// the glyph colour on a fill: cream where it reaches 3:1 (blue, red, purple), else dark ink (yellow, lime)
export function badgeGlyphColor(fill) {
  return hexContrast(GLYPH_LIGHT, fill) >= GLYPH_CONTRAST ? GLYPH_LIGHT : HALO_DARK;
}
// '#rrggbb' mixed towards white (k > 0) or black (k < 0), k in -1..1
export function shadeHex(hex, k) {
  const t = k < 0 ? 0 : 255, a = Math.abs(k);
  const c = (i) => Math.round(parseInt(hex.slice(1 + i * 2, 3 + i * 2), 16) * (1 - a) + t * a);
  return '#' + [c(0), c(1), c(2)].map((v) => v.toString(16).padStart(2, '0')).join('');
}
// states of a place: 'aanwezig' (default), 'ontdekt' (seen before, not here now: softer),
// 'vergrendeld' (not open yet: grey, dimmed)
export function stateLook(state) {
  if (state === 'vergrendeld') return { gray: true, alpha: 0.62 };
  if (state === 'ontdekt') return { gray: false, alpha: 0.82 };
  return { gray: false, alpha: 1 };
}
// low-priority categories fade in just after the zoom they appear at, so the map does not pop
export function mapIconAlpha(kind, zoom) {
  const min = iconMinZoom(mapCategory(kind));
  if (!(min > 0.5)) return 1;
  return Math.max(0.8, Math.min(1, 0.8 + (zoom - min) / (min * 0.5) * 0.2));
}
export const FLAT_INK = HALO_DARK;
// the colour of the category, or null when this kind keeps its own look (you, goals, missions,
// police, mission-layer marks, your own vehicles and home; the uitkijkpunt keeps its round eye, #886)
export function mapFillColor(kind) {
  if (kind === 'uitkijkpunt') return null;
  return FLAT_FILL[mapCategory(kind)] || null;
}
