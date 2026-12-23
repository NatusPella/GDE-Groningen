// The visual half of the design system (version 2, ADR 0096): a sign with one word instead of a sentence, dots and blocks instead of a percentage.
// Pure string builders, no DOM; the look lives in ds-components.css (.ds-z-tegel, .ds-z-stip, .ds-z-blok, .ds-z-foto, .ds-z-zij, .ds-z-toptab).
// Every builder gives its value a Dutch aria-label, so the picture is never the only cue.
import { icoon } from './icons.js';
import { escapeHtml as esc } from './htmlescape.js';

const clampInt = (n, max) => Math.max(0, Math.min(max, Math.round(Number(n) || 0)));
const marks = (count, total, next) => Array.from({ length: total }, (_, i) => `<i${i < count ? ' class="is-vol"' : i < count + next ? ' class="is-nu"' : ''}></i>`).join('');

/** Steps or a level as dots: 3 of 6. next: how many dots after that are being worked on now (yellow). Never use it for more than 12 steps. */
export function dots(count, total, { next = 0, label = '' } = {}) {
  const t = clampInt(total, 12), n = clampInt(count, t);
  return `<span class="ds-z-stip" role="img" aria-label="${esc(label ? label + ': ' : '')}${n} van ${t}">${marks(n, t, clampInt(next, t))}</span>`;
}

/** Health, stock or condition as blocks. fraction is 0 to 1; anything above zero shows at least one block, so "almost gone" never looks like "gone". */
export function blocks(fraction, { total = 5, label = '' } = {}) {
  const f = Math.max(0, Math.min(1, Number(fraction) || 0)), n = f > 0 ? Math.max(1, Math.round(f * total)) : 0;
  return `<span class="ds-z-blok${n <= 1 ? ' ds-z-blok--laag' : ''}" role="img" aria-label="${esc(label ? label + ': ' : '')}${n} van ${total}">${marks(n, total, 0)}</span>`;
}

/** The pink dot: something waits here. A number only when the number is something you act on. */
export const waitDot = (n = 0) => `<span class="ds-z-punt" role="img" aria-label="${n ? n + ' wacht' : 'Er wacht iets'}">${n ? esc(n) : ''}</span>`;

/**
 * A tile: a sign, one or two words, and at most one extra (dots, blocks or a price).
 * { icon, label, extra: ready-made HTML, wait: true or a number, selected, locked: a short Dutch reason, cls, attrs: ready-made escaped attributes }
 */
export function tile({ icon, label, extra = '', wait = 0, selected = false, locked = '', cls = '', attrs = '' }) {
  const c = ['ds-z-tegel', selected ? 'ds-z-tegel--op' : '', locked ? 'ds-z-tegel--dicht' : '', cls].filter(Boolean).join(' ');
  return `<button type="button" class="${c}"${attrs ? ' ' + attrs : ''}${selected ? ' aria-pressed="true"' : ''}${locked ? ' aria-disabled="true"' : ''}>${icoon(icon)}<span class="ds-z-tegel__naam">${esc(label)}</span>${locked ? `<small>${esc(locked)}</small>` : extra}${wait ? waitDot(wait === true ? 0 : wait) : ''}</button>`;
}

/** Progress per kind as a ring around a sign (fraction 0 to 1), for example the achievements per kind. */
export function ring(icon, fraction, label = '') {
  const f = Math.max(0, Math.min(1, Number(fraction) || 0));
  return `<span class="ds-z-ring" role="img" aria-label="${esc(label ? label + ': ' : '')}${f >= 1 ? 'vol' : f > 0 ? 'bezig' : 'nog leeg'}"><svg class="ds-z-ring__baan" viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="44"/><circle cx="50" cy="50" r="44" pathLength="100" stroke-dasharray="${Math.round(f * 100)} 100" transform="rotate(-90 50 50)"/></svg>${icoon(icon)}</span>`;
}

/** The choices of a sheet as buttons with a sign and a word. items: [{ id, icon, label, wait }]; attr: the data attribute your own handler reads. */
export function choices(items, chosen, { attr = 'data-keus', label = '', cls = '' } = {}) {
  return `<div class="ds-z-keuzes${cls ? ' ' + cls : ''}" role="group"${label ? ` aria-label="${esc(label)}"` : ''}>${items.map((it) =>
    `<button type="button" class="ds-z-keuze" ${attr}="${esc(it.id)}" aria-pressed="${it.id === chosen}">${it.icon ? icoon(it.icon) : ''}<span>${esc(it.label)}</span>${it.wait ? waitDot(it.wait === true ? 0 : it.wait) : ''}</button>`).join('')}</div>`;
}

/**
 * The fixed shape of a sheet: a large title with the choices next to it, the content below, and on the right what you chose.
 * { title, tabs: ready-made HTML (choices()), body, detail, foot, cls }. The body fills the sheet, so tiles in a .ds-z-raster grow with the room.
 */
export function sheet({ title = '', tabs = '', body = '', detail = '', foot = '', cls = '' }) {
  return `<div class="ds-z-blad${detail ? ' ds-z-blad--twee' : ''}${cls ? ' ' + cls : ''}">${title || tabs ? `<header class="ds-z-blad__kop">${title ? `<h2 class="ds-z-blad__titel">${esc(title)}</h2>` : ''}${tabs}</header>` : ''}` +
    `<div class="ds-z-blad__hoofd">${body}</div>${detail ? `<aside class="ds-z-blad__naast">${detail}</aside>` : ''}${foot ? `<footer class="ds-z-blad__voet">${foot}</footer>` : ''}</div>`;
}

/** Tiles in a grid that fills the sheet. cols: columns at full width. */
export const grid = (tiles, cols = 4, cls = '') => `<div class="ds-z-raster${cls ? ' ' + cls : ''}" style="--ds-kol:${cols}">${tiles.join('')}</div>`;

/** One fact next to a sign: distance, price, place. Never a sentence. */
export const fact = (icon, text) => `<span class="ds-z-feit">${icoon(icon)}<span>${esc(text)}</span></span>`;

/** The big picture of a sheet with a title, one line and the buttons on it. */
export function hero({ picture, title, line = '', actions = '', badge = '', cls = '' }) {
  return `<section class="ds-z-foto ds-z-held${cls ? ' ' + cls : ''}" style="background-image:url('${esc(picture)}')">${badge ? `<span class="ds-z-held__label">${badge}</span>` : ''}<div class="ds-z-held__band"><h3>${esc(title)}</h3>${line ? `<p>${esc(line)}</p>` : ''}${actions ? `<div class="ds-z-held__knoppen">${actions}</div>` : ''}</div></section>`;
}
