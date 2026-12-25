// The Spelen sheet (ADR 0096): everything you can play as tiles with a sign, one word and dots. 'alles' has the story on top, what you already do
// and what is still to be found (only where to be, never a name); 'vervoer', 'werk' and 'sport' show one group. The list comes from the real
// careers (loopbaan.js), the farm and football; a hidden world (featurereveal.js, the story gate) stays hidden. A tile opens the section that
// already existed: ctx = { world, open(sectionId, subId), close() }. Look: play.css.
// Samen spelen: everything is read per player (own career profile, own farm, own football); a guest sees and chooses only for itself.
import { tile, dots, grid } from './dsvisual.js';
import { icoon } from './icons.js';
import { escapeHtml as esc } from './htmlescape.js';
import * as L from './loopbaan.js';
import { getProfiel } from './loopbaanlive.js';
import { kiesVak } from './loopbaanui.js';
import { sectionVisible } from './featurereveal.js';
import { storyWorldOpen } from './storyquery.js';
import { getStorySteps, getStoryView } from './story.js';
import { PARTS } from './storyarc.js';
import { getTodoItems, chooseTodo } from './todo.js';
import { getCareer, getClub } from './voetbalcarrierelive.js';
import { cardInfo } from './voetbalcarriereui.js';
import { getBoerderij } from './boerderijlive.js';
import { boerderijBegonnen } from './boerderijui.js';

const PART_TITLES = { vervoer: 'Vervoer', werk: 'Werk', sport: 'Sport' };
const GROUP_PART = { vervoer: 'vervoer', werk: 'werk', spel: 'sport' };
const SIGNS = {
  trein: 'trein',
  bus: 'bus',
  taxi: 'taxi',
  bezorg: 'pakket',
  vracht: 'vrachtwagen',
  water: 'boot',
  lucht: 'helikopter',
  handhaving: 'schild',
  kantoor: 'koffer',
  podium: 'podium',
  horeca: 'kookpot',
  kermis: 'reuzenrad',
  landbouw: 'tractor',
  klus: 'hamer',
  padel: 'padel',
  golf: 'golf',
  hengelen: 'vis',
  race: 'kart',
  buiten: 'boom',
};
const NAMES = { trein: 'Trein', landbouw: 'Boerderij', vracht: 'Vracht' };
const SHOWN_ON_ALL = 4; // the sheet 'alles' stays within 60 words; the group pages hold the rest

const safe = (fn, fallback) => {
  try {
    return fn();
  } catch (e) {
    return fallback;
  }
};

// ---- the model (reads the game) ----
export function spelenEntries(profile = safe(getProfiel, { vakken: {} })) {
  const out = [];
  for (const v of L.VAKKEN) {
    const id = v.id;
    const xp = (profile.vakken && profile.vakken[id] && profile.vakken[id].xp) || 0;
    const farm =
      id === 'landbouw' && sectionVisible('boerderij') && safe(() => boerderijBegonnen(getBoerderij()), false);
    const known = farm || xp > 0 || safe(() => L.isGestart(profile, id) || L.eersteKlusGedaan(profile, id), false);
    if (!known && !safe(() => storyWorldOpen(id), true)) continue; // not revealed by the story yet
    if (id === 'hengelen' && !sectionVisible('visboek') && !known) continue;
    const start = L.startVan(id);
    out.push({
      id,
      part: GROUP_PART[v.groep],
      name: NAMES[id] || v.naam,
      sign: SIGNS[id] || 'spel',
      known,
      level: L.niveauVan(xp),
      xp,
      where: (start && start.plek) || '',
    });
  }
  if (sectionVisible('voetbal')) {
    const card = safe(() => cardInfo(getCareer(), getClub), { gestart: false });
    out.push({
      id: 'voetbal',
      part: 'sport',
      name: 'Voetbal',
      sign: 'voetbal',
      known: !!card.gestart,
      level: 0,
      xp: card.gestart ? Infinity : 0,
      where: 'Bij de club',
      note: card.gestart ? card.stand : '',
    });
  }
  return out;
}

function spelenStory() {
  const view = safe(getStoryView, null);
  if (!view) return null;
  const parts = Object.keys(PARTS);
  const step = view.end ? null : safe(() => getStorySteps().find((s) => s.current), null);
  return {
    title: view.title,
    act: Math.max(0, parts.indexOf(String(view.part))),
    acts: parts.length,
    route: !view.end && !!step,
  };
}

const spelenModel = () => ({ entries: spelenEntries(), story: spelenStory(), games: true, visible: sectionVisible });

// ---- HTML (pure) ----
const byWeight = (a, b) => b.xp - a.xp;

const knownTile = (e) =>
  tile({
    icon: e.sign,
    label: e.name,
    cls: 'sp-tile',
    extra: e.level ? dots(e.level, L.MAX_NIVEAU, { label: e.name }) : e.note ? `<small>${esc(e.note)}</small>` : '',
    attrs: `data-sp="play" data-sp-id="${esc(e.id)}"`,
  });
// An unknown game: the place is the word (with a question mark), no 'Onbekend' text; it opens like a known one
const hiddenTile = (e) =>
  `<button type="button" class="ds-z-tegel ds-z-tegel--dicht sp-tile sp-tile--dicht" data-sp="play" data-sp-id="${esc(e.id)}" aria-label="Nog niet ontdekt, ga kijken: ${esc(e.where || 'onderweg')}">${icoon('vraag')}<span class="ds-z-tegel__naam">${esc(e.where || 'Onderweg')}?</span></button>`;
const STORY_PICTURE = 'img/laad/vismarkt.jpg';

function storyBand(s) {
  if (!s) return '';
  return (
    `<section class="ds-z-foto sp-story" aria-label="Verhaal" style="background-image:url('${STORY_PICTURE}')"><div class="ds-z-foto__band"><span class="sp-act">${icoon('verhaal')}Akte ${dots(s.act, Math.min(12, s.acts), { next: 1, label: 'Akte' })}</span><h2 class="sp-story__title">${esc(s.title)}</h2><span class="sp-story__acts">` +
    (s.route ? `<button type="button" class="ds-z-knop" data-sp="route">${icoon('route')}Volg de route</button>` : '') +
    `<button type="button" class="ds-z-knop${s.route ? ' ds-z-knop--secundair' : ''}" data-sp="story">${icoon('verhaal')}Missies</button></span></div></section>`
  );
}

const block = (sign, title, tiles) =>
  tiles.length ? `<h3 class="ds-z-tussenkop">${icoon(sign)}${esc(title)}</h3>${grid(tiles, 4, 'sp-grid')}` : '';
// A new game has no careers yet: what you can already do, so the sheet is never empty (no names of what the story still hides)
const FIRST_THINGS = [
  ['todo', 'vlag', 'Activiteiten'],
  ['map', 'kaart', 'Rondkijken'],
  ['veroverd', 'medaille', 'Veroveren'],
];
const firstTiles = (visible) =>
  FIRST_THINGS.filter(([id]) => visible(id)).map(([id, sign, label]) =>
    tile({ icon: sign, label, cls: 'sp-tile', attrs: `data-sp="open" data-sp-id="${id}"` }),
  );
const gamesTile = () => tile({ icon: 'dobbelsteen', label: 'Spelletjes', cls: 'sp-tile', attrs: 'data-sp="games"' });

export function spelenHtml(model, part = 'alles') {
  const all = model.entries;
  if (part === 'alles') {
    const known = all
      .filter((e) => e.known)
      .sort(byWeight)
      .slice(0, SHOWN_ON_ALL);
    const hidden = all.filter((e) => !e.known).slice(0, SHOWN_ON_ALL);
    return `<div class="sp-sheet">${storyBand(model.story)}${block('afspelen', 'Jouw spellen', known.map(knownTile))}${block('kompas', 'Nog te ontdekken', hidden.map(hiddenTile))}${all.length ? '' : block('afspelen', 'Dit kan nu al', firstTiles(model.visible || (() => true)))}</div>`;
  }
  const own = all.filter((e) => e.part === part);
  const tiles = [
    ...own
      .filter((e) => e.known)
      .sort(byWeight)
      .map(knownTile),
    ...(part === 'sport' && model.games ? [gamesTile()] : []),
    ...own.filter((e) => !e.known).map(hiddenTile),
  ];
  return `<div class="sp-sheet"><h2 class="sp-title">${esc(PART_TITLES[part] || '')}</h2>${tiles.length ? grid(tiles, 4, 'sp-grid') : `<div class="ds-z-leeg"><h3 class="ds-z-leeg__kop">Nog niets hier</h3><button type="button" class="ds-z-knop" data-sp="story">Verder in het verhaal</button></div>`}</div>`;
}

// ---- actions ----
export function openEntry(id, ctx) {
  if (id === 'voetbal') return ctx.open('voetbal');
  if (id === 'landbouw' && sectionVisible('boerderij')) return ctx.open('boerderij', 'boerderij');
  kiesVak(id);
  return ctx.open('loopbaan', id);
}

function followStory(ctx) {
  const items = getTodoItems(ctx.world);
  const item =
    items.find((it) => it.goal === 'story') || items.find((it) => it.group === 'missies' && it.status === 'nu');
  if (!item || !item.goal) return ctx.open('verhaal', 'opdrachten');
  return chooseTodo(ctx.world, item, () => ctx.close());
}

const bound = new WeakMap(); // host -> { ctx, part, html }

export function renderSpelen(host, part = 'alles', ctx = {}) {
  if (!host) return;
  let state = bound.get(host);
  if (!state) {
    state = { html: '' };
    bound.set(host, state);
    host.addEventListener('click', (e) => {
      const el = e.target.closest && e.target.closest('[data-sp]');
      if (!el) return;
      const c = state.ctx;
      if (el.dataset.sp === 'play') openEntry(el.dataset.spId, c);
      else if (el.dataset.sp === 'route') followStory(c);
      else if (el.dataset.sp === 'story') c.open('verhaal', 'opdrachten');
      else if (el.dataset.sp === 'games') c.open('todo');
      else if (el.dataset.sp === 'open') c.open(el.dataset.spId);
    });
  }
  state.ctx = ctx;
  const html = spelenHtml(spelenModel(), part);
  if (html === state.html && host.firstElementChild) return; // nothing changed: keep focus and scroll
  state.html = html;
  host.innerHTML = html;
}
