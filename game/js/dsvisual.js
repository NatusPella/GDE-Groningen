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
