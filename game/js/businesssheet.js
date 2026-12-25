// Shared pieces of the sheets in the tab Bedrijven (ADR 0096): a tile with a picture, a card with one button, the header with choices and the step back.
// Pure string builders on top of dsvisual.js; the look is business.css. Samen spelen: menus belong to each player, nothing goes over the network.
import { choices } from './dsvisual.js';
import { icoon } from './icons.js';
import { escapeHtml as esc } from './htmlescape.js';

export const distanceText = (m) =>
  !Number.isFinite(m)
    ? ''
    : m < 1000
      ? `${Math.max(10, Math.round(m / 10) * 10)} m`
      : `${(m / 1000).toFixed(1).replace('.', ',')} km`;

/** A tile with a picture (ready-made HTML) or a sign, a name and at most one extra. */
export function picTile({
  picture = '',
  sign = '',
  label,
  extra = '',
  badge = '',
  selected = false,
  attrs = '',
  cls = '',
}) {
  return `<button type="button" class="ds-z-tegel biz-tile${selected ? ' ds-z-tegel--op' : ''}${cls ? ' ' + cls : ''}" ${attrs} aria-pressed="${selected}">${picture || icoon(sign)}<span class="ds-z-tegel__naam">${esc(label)}</span>${extra}${badge ? `<span class="biz-badge">${badge}</span>` : ''}</button>`;
}

/** A card: the tile picks it, the one button below does the next thing. */
export const card = (tileHtml, action = '') => `<div class="biz-card">${tileHtml}${action}</div>`;

/** The choices in the head of a sheet; back: attributes of the button that goes one step back (B and Escape press it too). */
export function headChoices(items, chosen, { attr, label, back = '' }) {
  const terug = back
    ? `<button type="button" class="ds-z-keuze biz-back" data-step-back="1" ${back}>${icoon('terug')}<span>Terug</span></button>`
    : '';
  return `<div class="biz-head">${terug}${choices(items, chosen, { attr, label })}</div>`;
}

export const button = (label, attrs, { primary = false, off = false } = {}) =>
  `<button type="button" class="ds-z-knop${primary ? '' : ' ds-z-knop--secundair'}" ${attrs}${off ? ' disabled' : ''}>${label}</button>`;
