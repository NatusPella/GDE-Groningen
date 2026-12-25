// Album > Prestaties (ADR 0096): a ring per kind and the sticker tiles of the chosen kind; "Nog niet" is rasterised. The full list with search,
// the figures, medals and records is one step further (achievementsui.js). Pure HTML. Samen spelen: every player sees their own achievements.
import { icoon } from './icons.js';
import { iconSvg } from './achievementicons.js';
import { ring, waitDot } from './dsvisual.js';
import { escapeHtml as esc } from './htmlescape.js';
import { dualHtml } from './subtitles.js';

const STICKERS = 10;
const SHORT = { spoor: 'Spoor', sociaal: 'Sociaal', duif: 'Duif', bijbaan: 'Bijbaan', nahetverhaal: 'Erna' }; // at most two words on a ring

/** Done first (the newest first), then what is nearest, then the rest. items: the achievements of one kind. */
function stickerOrder(items) {
  const near = (a) => (a.progress && !a.hidden ? a.progress.cur / a.progress.goal : -1);
  return [...items]
    .sort((a, b) => b.unlocked - a.unlocked || (a.unlocked ? (b.at || 0) - (a.at || 0) : near(b) - near(a)))
    .slice(0, STICKERS);
}

const ringsHtml = (cats, chosen) =>
  `<div class="al-ringen" role="group" aria-label="Soort">` +
  cats
    .map(
      (c) =>
        `<button type="button" class="al-ring" data-ach-ring="${esc(c.cat)}" aria-pressed="${c.cat === chosen}" aria-label="${esc(c.label)}, ${c.done} van ${c.items.length}">` +
        `${ring(RING_ICON[c.cat] || 'prestaties', c.items.length ? c.done / c.items.length : 0, c.label)}<span>${esc(SHORT[c.cat] || c.label)}</span></button>`,
    )
    .join('') +
  '</div>';

const RING_ICON = {
  missies: 'prestaties',
  rijden: 'garage',
  tevoet: 'spelers',
  politie: 'schild',
  verkennen: 'kaart',
  spoor: 'trein',
  sociaal: 'hart',
  verzamelen: 'spullen',
  duif: 'duif',
  bijbaan: 'tas',
  nahetverhaal: 'ster',
};

export function stickersHtml(items, fresh = new Set()) {
  return (
    `<div class="al-stickers">` +
    stickerOrder(items)
      .map((a) =>
        a.unlocked
          ? `<button type="button" class="ds-z-tegel al-sticker${fresh.has(a.id) ? ' al-sticker--nieuw' : ''}" data-ach-tile="${esc(a.id)}" aria-pressed="false">${iconSvg(a)}<span class="ds-z-tegel__naam">${dualHtml(a.title)}</span>${fresh.has(a.id) ? waitDot() : ''}</button>`
          : `<button type="button" class="ds-z-tegel ds-z-tegel--dicht al-sticker" data-ach-tile="${esc(a.id)}" aria-pressed="false">${icoon('slot')}<span class="ds-z-tegel__naam">Nog niet</span></button>`,
      )
      .join('') +
    '</div>'
  );
}

export function achOverviewHtml(view, chosen, fresh) {
  const cat = view.find((c) => c.cat === chosen) || view[0];
  return (
    `<div class="al-prestaties">${ringsHtml(view, cat && cat.cat)}<div data-ach-stickers>${cat ? stickersHtml(cat.items, fresh) : ''}</div>` +
    `<div class="al-voet"><p class="al-uitleg" data-ach-info role="status"></p><button type="button" class="ds-z-knop ds-z-knop--secundair" data-ach-full>${icoon('lijst')}<span>Alle prestaties</span></button></div></div>`
  );
}
