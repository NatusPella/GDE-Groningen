// The Nu tab (ADR 0096): a large picture of what you are doing, one yellow button, what you did last and four small tiles.
// The buttons carry the attributes the menu already handles (data-action, data-goto, data-ov-verder, data-todo-view,
// data-ov-recap), so no new rules: pausemenu.js handles the clicks. nuModel is pure and tested in scripts/menutabs_test.mjs.
import { icoon } from './icons.js';
import { escapeHtml as esc } from './htmlescape.js';

const PICTURE = {
  bijbaan: 'vismarkt',
  trein: 'luchtfoto',
  vlucht: 'luchtfoto',
  padel: 'vismarkt',
  voetbal: 'luchtfoto',
  activiteit: 'kermis',
};

/**
 * in: { session, stop: { title, herstart }, story: { end, title, ending }, step: { title, lead, key }, recap, guest, thumb }
 * out: { chip: {label, icon, goto}, title, line, picture, main: {label, attrs}, second: [{label, attrs}], stopBox }
 */
export function nuModel({
  session = null,
  stop = null,
  story = null,
  step = null,
  recap = false,
  guest = '',
  thumb = '',
} = {}) {
  const picture = thumb || `img/laad/${(session && PICTURE[session.kind]) || 'vismarkt'}.jpg`;
  const story_ = { label: 'Verhaal', icon: 'verhaal', goto: 'verhaal' };
  if (session) {
    return {
      chip: { label: session.extra.label, icon: session.extra.icon, goto: session.extra.section },
      title: session.title,
      line: `${session.label} bezig.`,
      picture,
      main: { label: 'Verder', attrs: 'data-action="resume"' },
      second: [{ label: 'Stoppen', attrs: 'data-action="open-kort"' }],
      stopBox: false,
    };
  }
  const running = !!(stop && !stop.herstart);
  if (stop && stop.herstart) {
    return {
      chip: story_,
      title: stop.title,
      line: 'Mislukt.',
      picture,
      main: { label: 'Opnieuw beginnen', attrs: 'data-action="mission-retry"' },
      second: [],
      stopBox: false,
    };
  }
  if (running) {
    return {
      chip: story_,
      title: stop.title,
      line: 'Je bent bezig.',
      picture,
      main: { label: 'Verder met de missie', attrs: `data-ov-verder="${esc((step && step.key) || '')}"` },
      second: [{ label: 'Missie stoppen', attrs: 'data-action="mission-stop"' }],
      stopBox: true,
    };
  }
  if (story && story.end) {
    return {
      chip: story_,
      title: story.title,
      line: 'Het verhaal is uit.',
      picture,
      main: { label: 'Alles te doen', attrs: 'data-todo-view="alles"' },
      second: story.ending && story.ending.credits ? [{ label: 'Aftiteling', attrs: 'data-story-credits' }] : [],
      stopBox: false,
    };
  }
  if (guest) {
    return {
      chip: story_,
      title: (step && step.title) || (story && story.title) || 'Grunn',
      line: `Verhaal van ${guest}. Jij speelt mee.`,
      picture,
      main: { label: 'Verder spelen', attrs: 'data-ov-verder=""' },
      second: [{ label: 'Kaart', attrs: 'data-goto="map"' }],
      stopBox: false,
    };
  }
  return {
    chip: story_,
    title: (step && step.title) || (story && story.title) || 'Grunn',
    line: (step && step.lead) || '',
    picture,
    main: {
      label: step && step.key ? 'Volg de route' : 'Verder spelen',
      attrs: `data-ov-verder="${esc((step && step.key) || '')}"`,
    },
    second: [
      { label: 'Kaart', attrs: 'data-goto="map"' },
      ...(recap ? [{ label: 'Waar waren we?', attrs: 'data-ov-recap' }] : []),
    ],
    stopBox: false,
  };
}

const STOP_BOX =
  '<div class="pm-confirm pm-nu-stop" data-stop-confirm hidden><p>Missie stoppen?</p><p class="m-note">Geen straf. Wat je in deze poging deed, telt niet mee.</p>' +
  '<div class="m-acts"><button type="button" class="ds-z-knop" data-action="mission-stop-go">Ja, stoppen</button><button type="button" class="ds-z-knop ds-z-knop--secundair" data-action="mission-stop-no">Nee, doorgaan</button></div></div>';

// Eén ingang voor vastzitten: is er meer dan één uitweg (vrij zetten, naar het doel, stap overslaan), dan vraagt de tegel Zit vast welke.
const VAST_LABEL = {
  unstuck: 'Zet me vrij',
  'bring-goal': 'Breng me bij het doel',
  'skip-story': 'Sla deze stap over',
};
const stuckBox = (choices) =>
  '<div class="pm-confirm pm-nu-vast" data-vast-box hidden><p>Vastgelopen?</p><div class="m-acts">' +
  choices
    .map(
      ([a, l]) =>
        `<button type="button" class="ds-z-knop ds-z-knop--secundair" data-action="${a}">${esc(VAST_LABEL[a] && !/missie/.test(l) ? VAST_LABEL[a] : l.replace(/^Vastgelopen\? /, ''))}</button>`,
    )
    .join('') +
  '<button type="button" class="ds-z-knop ds-z-knop--ghost" data-action="vast-dicht">Terug</button></div></div>';

/** rows: [{ label, sub, icon, attrs, locked }]; extras: [[action, label]]; tiles: [{ label, icon, attrs }]; stuck: [[action, label]] */
export function nuHtml(
  m,
  {
    rows = [],
    extras = [],
    tiles = [],
    rowsTitle = 'Laatst gespeeld',
    rowsIcon = 'afspelen',
    stuck = [],
    icon = (n) => icoon(n),
  } = {},
) {
  const body = (r) =>
    `${icon(r.locked ? 'vraag' : r.icon)}<span class="pm-nu-rij__t"><b>${esc(r.label)}</b>${r.sub ? `<small>${esc(r.sub)}</small>` : ''}</span>`;
  const row = (r) =>
    `<button type="button" class="pm-nu-rij${r.locked ? ' pm-nu-rij--dicht' : ''}" ${r.attrs}>${body(r)}${r.locked ? '' : icon('next')}</button>`;
  return (
    `<div class="pm-nu"><section class="ds-z-foto pm-nu-foto" aria-label="Waar je mee bezig bent" style="background-image:url('${m.picture}')">` +
    `<button type="button" class="ds-z-knop ds-z-knop--secundair pm-nu-chip" data-goto="${m.chip.goto}">${icon(m.chip.icon)}<span>${esc(m.chip.label)}</span>${icon('next')}</button>` +
    `<div class="pm-nu-band"><h2 class="pm-nu-titel">${esc(m.title)}</h2>${m.line ? `<p class="pm-nu-zin">${esc(m.line)}</p>` : ''}` +
    `<div class="pm-nu-acties"><button type="button" class="ds-z-knop" ${m.main.attrs}>${icon('resume')}<span>${esc(m.main.label)}</span></button>` +
    m.second
      .map((b) => `<button type="button" class="ds-z-knop ds-z-knop--secundair" ${b.attrs}>${esc(b.label)}</button>`)
      .join('') +
    '</div>' +
    (m.stopBox ? STOP_BOX : '') +
    '</div></section>' +
    `<div class="pm-nu-zij">${rows.length ? `<h3 class="ds-z-tussenkop">${icon(rowsIcon)}<span>${esc(rowsTitle)}</span></h3>` : ''}<div class="pm-nu-rijen">${rows.map(row).join('')}</div>` +
    (extras.length
      ? `<div class="pm-nu-extra">${extras.map(([a, l]) => `<button type="button" class="ds-z-link" data-action="${a}">${esc(l)}</button>`).join('')}</div>`
      : '') +
    (stuck.length > 1 ? stuckBox(stuck) : '') +
    '<p class="pm-status pm-nu-status" data-nu-status role="status"></p>' +
    `<div class="pm-nu-tegels">${tiles.map((t) => `<button type="button" class="ds-z-tegel ds-z-tegel--laag" ${t.attrs}>${icon(t.icon)}<span class="ds-z-tegel__naam">${esc(t.label)}</span></button>`).join('')}</div></div></div>`
  );
}

/**
 * The rows on the right. order: ids from recentplay.js; entries: spelenEntries() (playui.js).
 * A new player has nothing played: what can be done nearby, then where something is still to be found (never a name).
 * in: { order, entries, story: title, chipGoto, unread, today, nearby: [{ key, title, meta }] }
 */
export function nuRows({
  order = [],
  entries = [],
  story = '',
  chipGoto = '',
  unread = 0,
  today = '',
  nearby = [],
} = {}) {
  const byId = new Map(entries.map((e) => [e.id, e]));
  const played = [];
  for (const id of order) {
    if (played.length >= 3) break;
    if (id === 'verhaal') {
      if (story) played.push({ label: 'Verhaal', sub: story, icon: 'verhaal', attrs: 'data-goto="verhaal"' });
      continue;
    }
    const e = byId.get(id);
    if (!e || !e.known) continue;
    played.push({ label: e.name, sub: e.note || e.where || '', icon: e.sign, attrs: `data-nu-play="${esc(e.id)}"` });
  }
  const extra = [];
  if (unread)
    extra.push({
      label: 'Berichten',
      sub: `${unread} nieuw`,
      icon: 'telefoon',
      attrs: 'data-goto-sub="verhaal:personages"',
    });
  if (today) extra.push({ label: 'Vandaag', sub: today, icon: 'todo', attrs: 'data-goto="todo"' });
  if (played.some((r) => !(r.label === 'Verhaal' && chipGoto === 'verhaal')))
    return { title: 'Laatst gespeeld', icon: 'afspelen', rows: [...played, ...extra] };
  const near = nearby
    .slice(0, 1)
    .map((n) => ({ label: n.title, sub: n.meta || '', icon: 'plek', attrs: 'data-goto="todo"' }));
  const hidden = entries
    .filter((e) => !e.known && e.where)
    .slice(0, 3 - near.length)
    .map((e) => ({
      label: 'Onbekend',
      sub: e.where,
      locked: true,
      attrs: `data-nu-play="${esc(e.id)}" aria-label="Onbekend, ga kijken: ${esc(e.where)}"`,
    }));
  return { title: 'Dichtbij', icon: 'plek', rows: [...near, ...hidden, ...extra] };
}
