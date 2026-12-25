// The frame of the pause menu (ADR 0096): seven tabs at the top, the parts of a tab on the left, health, money and time at
// the top right. Markup and syncing only; which part lives where is menutabs.js. Writes to the DOM only when something changed.
import { TABS, PARTS, ALBUM } from './menutabs.js';
import { blocks } from './dsvisual.js';
import { icoon } from './icons.js';
import { escapeHtml as esc } from './htmlescape.js';
import { euro } from './geldtekst.js';

const setHtml = (el, html) => {
  if (el && el._html !== html) {
    el._html = html;
    el.innerHTML = html;
  }
};

// the rail section a part button stands for (data-goto): only the first part of a section carries it
const firstOf = new Set();
const gotoOf = (p) =>
  p.section === 'spelen' || firstOf.has(p.section) ? '' : (firstOf.add(p.section), ` data-goto="${p.section}"`);

export function topHtml(icon, key) {
  return (
    `<div class="pm-top ds-z-toptabs"><span class="pm-top__toets" aria-hidden="true">${key('Q')}</span><div class="pm-top__tabs" role="tablist" aria-label="Menu">` +
    TABS.map(
      ([id, label, ic]) =>
        `<button type="button" class="ds-z-toptab" role="tab" data-tabblad="${id}" aria-selected="false">${icon(ic)}<span>${esc(label)}</span>${id === 'samen' ? '<span class="pm-tabn" data-n="samen-tab"></span>' : ''}</button>`,
    ).join('') +
    `</div><span class="pm-top__toets" aria-hidden="true">${key('E')}</span><div class="pm-top__stand" data-stand></div></div>`
  );
}

export function sideHtml(icon) {
  firstOf.clear();
  const order = ['spelen', 'bezit', 'systeem', 'bedrijven', 'samen', 'nu', 'kaart'];
  const goto = {};
  for (const tab of order)
    for (const p of PARTS[tab]) goto[`${tab}:${p.id}`] = tab === 'bedrijven' && p.id !== 'boerderij' ? '' : gotoOf(p);
  return (
    `<div class="pm-zij ds-z-zij">` +
    Object.entries(PARTS)
      .map(([tab, parts]) =>
        parts
          .map(
            (p) =>
              `<button type="button" class="ds-z-zij__rij ra" data-part="${tab}:${p.id}"${goto[`${tab}:${p.id}`]} aria-current="false" hidden>${icon(p.icon)}<span class="ra-t">${esc(p.label)}</span><span class="n" data-n="${p.section}"></span></button>`,
          )
          .join(''),
      )
      .join('') +
    '</div>'
  );
}

/** Show the tab row and the list that belong to the current place. parts: the visible parts of the tab. */
export function syncShell(root, { tabs, tab, part, parts }) {
  for (const b of root.querySelectorAll('[data-tabblad]')) {
    const id = b.dataset.tabblad;
    b.hidden = !tabs.includes(id);
    b.setAttribute('aria-selected', String(id === tab));
  }
  const ids = parts.map((p) => `${tab}:${p.id}`);
  for (const b of root.querySelectorAll('[data-part]')) {
    b.hidden = ids.length < 2 || !ids.includes(b.dataset.part);
    b.setAttribute('aria-current', b.dataset.part === `${tab}:${part}` ? 'page' : 'false');
  }
  root.classList.toggle('pm-zonder-zij', ids.length < 2);
}

/** Health as blocks, money and the clock. */
export function syncStand(root, icon, { health = 100, money = 0, clock = '', runs = '' } = {}) {
  const el = root.querySelector('[data-stand]');
  setHtml(
    el,
    `<span class="pm-stand__deel">${icon('hart')}${blocks(health / 100, { label: 'Leven' })}</span><span class="pm-stand__deel">${icon('geld')}<b>${esc(euro(money))}</b></span>` +
      (clock ? `<span class="pm-stand__deel">${icon('tijd')}<b class="pm-q-tijd">${esc(clock)}</b></span>` : '') +
      (runs ? `<span class="pm-q-loopt">${esc(runs)}</span>` : ''),
  );
}

const ALBUM_SIGNS = { prestaties: 'prestaties', veroverd: 'veroverd', verhaal: 'verhaal', fotos: 'fotos' };
export function albumHtml() {
  return `<div class="pm-album ds-z-keuzes" role="radiogroup" aria-label="Album" hidden>${ALBUM.map(([sec, label, sub]) => `<button type="button" class="ds-z-keuze" role="radio" data-album="${sec}"${sub ? ` data-album-sub="${sub}"` : ''} aria-checked="false">${icoon(ALBUM_SIGNS[sec])}<span>${esc(label)}</span></button>`).join('')}</div>`;
}

export function syncAlbum(root, part, section, sub) {
  const bar = root.querySelector('.pm-album');
  if (!bar) return;
  bar.hidden = part !== 'album';
  root.classList.toggle('pm-met-album', part === 'album');
  for (const b of bar.querySelectorAll('[data-album]'))
    b.setAttribute(
      'aria-checked',
      String(b.dataset.album === section && (!b.dataset.albumSub || b.dataset.albumSub === sub)),
    );
}
