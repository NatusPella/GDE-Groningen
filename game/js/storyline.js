// Spelen > Verhaal (ADR 0096): the story as a line of stops inside the current chapter (what you did, now, what is still locked), dots for
// the act, a picture of the step and one yellow button. The whole list of steps with search is one step further (todoui.js). Pure HTML.
// Samen spelen: the line follows the story steps of this player (getStorySteps); a guest sees the story of who opened the game.
import { icoon } from './icons.js';
import { escapeHtml as esc } from './htmlescape.js';
import { dots, fact, hero } from './dsvisual.js';

const BEFORE = 2,
  AFTER = 3;

/** The stops around the current step of one chapter: [{ state: 'done'|'now'|'locked', title }]. list: the steps of the chapter in order. */
export function lineStops(list) {
  if (!list.length) return [];
  let now = list.findIndex((s) => s.current);
  if (now < 0) now = list.findIndex((s) => !s.done);
  if (now < 0) now = list.length; // the chapter is finished: the last stops, all ticked
  const from = Math.max(0, now - BEFORE);
  return list
    .slice(from, now + AFTER + 1)
    .map((s, i) => ({ state: from + i < now ? 'done' : from + i === now ? 'now' : 'locked', title: s.title }));
}

const PICTURES = ['vismarkt', 'luchtfoto', 'kermis', 'rondvaart', 'ringrace', 'achtervolging'];
/** A picture for a step or chapter: the same number gives the same picture. */
export const storyPicture = (n) => `img/laad/${PICTURES[Math.abs(n) % PICTURES.length]}.jpg`;

const SIGN = { done: 'vinkje', now: 'verhaal', locked: 'slot' };
const WORD = { done: 'gedaan', now: 'nu', locked: 'op slot' };

const button = (label, attrs, sign = '', second = false) =>
  `<button type="button" class="ds-z-knop${second ? ' ds-z-knop--secundair' : ''}" ${attrs}>${sign ? icoon(sign) : ''}<span>${esc(label)}</span></button>`;

/**
 * in: { chapter, act (0-based), acts, stops, title, line, facts: [[icon, text]], main: { label, attrs, icon } | null, second: [{ label, attrs, icon }], picture }
 */
export function storyLineHtml({
  chapter = 'Het verhaal',
  act = 0,
  acts = 1,
  stops = [],
  title = '',
  line = '',
  facts = [],
  main = null,
  second = [],
  picture = storyPicture(0),
} = {}) {
  const stopHtml = stops
    .map(
      (s) =>
        `<li class="al-halte al-halte--${s.state}"${s.state === 'now' ? ' aria-current="step"' : ''}>` +
        `<span role="img" aria-label="${esc(s.state === 'locked' ? 'Nog op slot' : `${s.title}, ${WORD[s.state]}`)}">${icoon(SIGN[s.state])}</span></li>`,
    )
    .join('');
  return (
    '<div class="al-verhaal">' +
    `<header class="al-kop"><h2 class="ds-z-blad__titel">${esc(chapter)}</h2>` +
    `<div class="al-kop__knoppen">${button('Mensen', 'data-of="verhaal" data-subtab="personages"', 'spelers', true)}${button('Alle stappen', 'data-verhaal-alle', 'lijst', true)}</div>` +
    `<span class="al-akte">${icoon('verhaal')}<b>Akte</b>${dots(act, Math.min(12, acts), { next: 1, label: 'Akte' })}</span></header>` +
    (stops.length ? `<ol class="al-lijn" aria-label="Stappen van dit hoofdstuk">${stopHtml}</ol>` : '') +
    `<div class="al-stap">${hero({ picture, title: '', cls: 'al-stap__foto' })}` +
    `<div class="al-stap__tekst"><h3>${esc(title)}</h3>${line ? `<p>${esc(line)}</p>` : ''}` +
    (facts.length ? `<div class="al-feiten">${facts.map(([sign, text]) => fact(sign, text)).join('')}</div>` : '') +
    `<div class="al-knoppen">${main ? button(main.label, main.attrs, main.icon) : ''}${second.map((b) => button(b.label, b.attrs, b.icon, true)).join('')}</div></div></div></div>`
  );
}

/** The first sentence of a step's lead without the name of who says it. */
export const firstSentence = (lead) =>
  String(lead || '')
    .replace(/^[^:]{1,20}: /, '')
    .split(/(?<=[.!?])\s+/)[0] || '';
