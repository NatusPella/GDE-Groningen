// The first page of Systeem > Besturing (ADR 0096): eight tiles with a sign, a word and the key you use now. Pure string builders, no DOM:
// pausemenu.js hands in the key binds and, with a controller, how a button looks. The full list with search and rebinding is behind "Alle toetsen".
import { icoon } from './icons.js';
import { choices, grid } from './dsvisual.js';
import { keyName, physicalKey, physicalButton, PAD_MAPS } from './controls.js';
import { escapeHtml as esc } from './htmlescape.js';

/** [id, icon, word, controller situation]. */
const TILE_GROUPS = [
  ['voet', 'lopen', 'Te voet', 'foot'],
  ['rijden', 'stuur', 'Rijden', 'vehicle'],
  ['vliegen', 'vliegtuig', 'Vliegen', 'heli'],
  ['duif', 'duif', 'Duif', 'pigeon'],
];
// per group: [icon, word, keys (canonical), fixed key instead of a bind]
const TILES = {
  voet: [
    ['lopen', 'Lopen', ['w', 'a', 's', 'd']],
    ['rennen', 'Rennen', ['shift']],
    ['pijl_omhoog', 'Springen', [' ']],
    ['hand', 'Gebruiken', ['e']],
    ['doel', 'Slaan', ['1']],
    ['pijl_omlaag', 'Bukken', ['control']],
    ['kaart', 'Kaart', ['m']],
    ['camera', 'Foto', [], 'F8'],
  ],
  rijden: [
    ['tempo', 'Gas', ['w']],
    ['pauze', 'Remmen', ['s']],
    ['stuur', 'Sturen', ['a', 'd']],
    ['hand', 'Handrem', [' ']],
    ['auto', 'Uitstappen', ['e']],
    ['bel', 'Toeteren', ['h']],
    ['muziek', 'Radio', ['n']],
    ['oog', 'Achterom', ['q']],
  ],
  vliegen: [
    ['pijl_omhoog', 'Vooruit', ['w']],
    ['omdraaien', 'Draaien', ['a', 'd']],
    ['vliegtuig', 'Omhoog', [' ']],
    ['parachute', 'Omlaag', ['control']],
    ['energie', 'Sneller', ['shift']],
    ['hand', 'Uitstappen', ['e']],
    ['muziek', 'Radio', ['n']],
    ['kaart', 'Kaart', ['m']],
  ],
  duif: [
    ['duif', 'Vliegen', [' ']],
    ['lopen', 'Lopen', ['w', 'a', 's', 'd']],
    ['pijl_omlaag', 'Landen', ['control']],
    ['water', 'Poepen', ['f']],
    ['ei', 'Pikken', ['e']],
    ['muziek', 'Koeren', ['c']],
    ['speler', 'Mens', ['x']],
    ['kaart', 'Kaart', ['m']],
  ],
};

const MOVE = new Set(['w', 'a', 's', 'd']);

/** The key of one tile as text: "WASD" or "A D" or "Spatie", with the player's own binds. */
function tileKeyText(keys, binds, fixed = '') {
  if (fixed) return fixed;
  const names = keys.map((k) => keyName(physicalKey(binds, k)));
  return names.every((n) => n.length === 1) ? names.join(names.length > 2 ? '' : ' ') : names.join(' ');
}

/** The controller button of one tile: the stick for moving, else the button of this situation, else nothing. */
function tilePadSlot(keys, ctx) {
  if (keys.length && keys.every((k) => MOVE.has(k))) return 'stick';
  const map = PAD_MAPS[ctx] || {};
  const gas = { w: '@gas', s: '@brake' };
  const want = keys[0];
  return (
    Object.keys(map).find(
      (slot) => slot !== 'stick' && (map[slot] === want || (ctx === 'vehicle' && map[slot] === gas[want])),
    ) || ''
  );
}

/** The page: choices, eight tiles and the doors behind them. pad: (slot) => ready-made glyph HTML, or null for the keyboard. */
export function tilesHtml(group, { binds = {}, padBinds = {}, pad = null } = {}) {
  const g = TILE_GROUPS.find(([id]) => id === group) || TILE_GROUPS[0];
  const cap = (keys, fixed) => {
    if (!pad) return `<kbd class="pm-tegeltoets" data-g-raw>${esc(tileKeyText(keys, binds, fixed))}</kbd>`;
    const slot = fixed ? '' : tilePadSlot(keys, g[3]);
    return `<kbd class="pm-tegeltoets" data-g-raw>${slot === 'stick' ? 'Stick' : slot ? pad(physicalButton(padBinds, slot)) : '–'}</kbd>`;
  };
  const tiles = TILES[g[0]].map(
    ([ic, word, keys, fixed]) =>
      `<button type="button" class="ds-z-tegel" ${keys.length ? `data-tile-key="${esc(keys[0])}"` : 'data-tile-fixed'}>${icoon(ic)}<span class="ds-z-tegel__naam">${esc(word)}</span>${cap(keys, fixed)}</button>`,
  );
  const door = (icon, word, attrs) =>
    `<button type="button" class="ds-z-knop ds-z-knop--secundair" ${attrs}>${icoon(icon)}<span>${word}</span></button>`;
  return (
    `<div class="ds-z-blad pm-toetsblad"><header class="ds-z-blad__kop">${choices(
      TILE_GROUPS.map(([id, icon, label]) => ({ id, icon, label })),
      g[0],
      { attr: 'data-tile-group', label: 'Waarbij' },
    )}</header>` +
    `<div class="ds-z-blad__hoofd">${grid(tiles, 4)}</div><footer class="ds-z-blad__voet">` +
    door('besturing', 'Controller', 'data-goto-sub="controls:knoppen"') +
    door('hand', 'Aanraken', 'data-goto-sub="controls:aanraken"') +
    door('hulp', 'Oefenen', 'data-practice-start') +
    door('lijst', 'Alle toetsen', 'data-goto-sub="controls:toetsen"') +
    door('instellingen', 'Afstellen', 'data-goto-sub="settings:besturing"') +
    '</footer></div>'
  );
}
