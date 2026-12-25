// Rows into tiles (ADR 0096): a run of list rows becomes a grid of tiles with a picture and a name on the left and one row, the chosen one, on the
// right. The rows themselves move into the detail, so every button, data attribute and delegated handler keeps working; only the form changes.
// The first button you can press in a row is the one yellow action. Choosing a tile only shows another row: nothing is drawn again.
// Styles: .tb-* in farm.css. Without a real DOM (node tests) there are no rows to find and nothing happens. Samen spelen: per player, own screen.
import { icoon } from './icons.js';

const chosen = new Map(); // key -> the name of the chosen row, so a redraw keeps the same one
const roots = new WeakSet();
const text = (el) => (el ? el.textContent.replace(/\s+/g, ' ').trim() : '');
const defaultName = (row) =>
  text(row.querySelector('.bz-kaart-titel, .bd-naam > b, .bz-rij__tekst > b, b, h3, h4')) || text(row).slice(0, 28);

function choose(split, index) {
  const tiles = split.querySelectorAll(':scope > .tb-tiles > [data-tb]'),
    rows = split.querySelectorAll(':scope > .tb-detail > *');
  tiles.forEach((t, i) => {
    t.classList.toggle('ds-z-tegel--op', i === index);
    t.setAttribute('aria-pressed', String(i === index));
  });
  rows.forEach((r, i) => {
    r.hidden = i !== index;
  });
  if (tiles[index]) chosen.set(split.dataset.key, tiles[index].dataset.name);
}

function bind(root) {
  if (roots.has(root)) return;
  roots.add(root);
  const pick = (e) => {
    const t = e.target.closest && e.target.closest('[data-tb]');
    if (t) choose(t.closest('.tb-split'), Number(t.dataset.tb));
  };
  // Enter or A on a tile (a click without a mouse) goes on to the yellow button on the right
  root.addEventListener('click', (e) => {
    pick(e);
    const t = e.detail === 0 && e.target.closest && e.target.closest('[data-tb]');
    const main = t && t.closest('.tb-split').querySelector(':scope > .tb-detail > :not([hidden]) .tb-main');
    if (main && document.activeElement === t) main.focus({ preventScroll: true });
  });
  root.addEventListener('focusin', pick);
}

// Runs of rows that are neighbours under one parent; each run becomes one split.
function runsOf(rows) {
  const runs = [];
  for (const row of rows) {
    const run = runs[runs.length - 1];
    if (run && run[run.length - 1].nextElementSibling === row) run.push(row);
    else runs.push([row]);
  }
  return runs;
}

// opts: { rows: selector, key: string, name(row), sub(row), sign: icon name when a row has no picture, pick(rows): index of the first choice }
export function splitTiles(root, opts) {
  if (!root || !root.querySelectorAll || typeof document === 'undefined') return 0;
  const rows = [...root.querySelectorAll(opts.rows)].filter((r) => !r.closest('.tb-split, details'));
  if (!rows.length) return 0;
  bind(root);
  // gather: cards that are not neighbours still belong to one list
  if (opts.gather)
    rows.slice(1).forEach((row, i) => {
      rows[i].after(row);
    });
  runsOf(rows).forEach((run, n) => {
    const split = document.createElement('div');
    split.className = 'tb-split';
    split.dataset.key = `${opts.key}:${n}`;
    const tiles = document.createElement('div'),
      detail = document.createElement('div');
    tiles.className = 'tb-tiles';
    detail.className = 'tb-detail';
    run[0].before(split);
    split.append(tiles, detail);
    run.forEach((row, i) => {
      const name = (opts.name || defaultName)(row);
      const tile = document.createElement('button');
      tile.type = 'button';
      tile.className = 'ds-z-tegel tb-tile';
      tile.dataset.tb = String(i);
      tile.dataset.name = name;
      const picture = row.querySelector('.bd-fp, .bz-kaart-ic');
      if (picture) tile.append(picture.cloneNode(true));
      else tile.insertAdjacentHTML('beforeend', icoon((opts.signOf && opts.signOf(row)) || opts.sign || 'gebouw'));
      const label = document.createElement('span');
      label.className = 'ds-z-tegel__naam';
      label.textContent = name;
      tile.append(label);
      const sub = opts.sub && opts.sub(row);
      if (sub) {
        const s = document.createElement('small');
        s.textContent = sub;
        tile.append(s);
      }
      tiles.append(tile);
      // every button looks like a button; the first one that works is the one yellow action
      // selling or handing back is never the yellow action: Enter on a tile would land on it
      const main =
        row.querySelector('button.bz-hoofd:not([disabled])') ||
        row.querySelector(
          'button:not([disabled]):not([aria-disabled="true"]):not(.ds-z-link):not([data-mc="verkoop"]):not([data-mc="terug"]):not([data-pc="verkoop"])',
        );
      for (const b of row.querySelectorAll('button:not(.ds-z-link)'))
        b.classList.add('ds-z-knop', 'ds-z-knop--secundair');
      if (main) {
        main.classList.add('tb-main');
        main.classList.remove('ds-z-knop--secundair');
      }
      row.classList.add('tb-row');
      detail.append(row);
    });
    const focused = run.findIndex((r) => r.contains(document.activeElement));
    const kept = [...tiles.children].findIndex((t) => t.dataset.name === chosen.get(split.dataset.key));
    choose(split, focused >= 0 ? focused : kept >= 0 ? kept : Math.max(0, opts.pick ? opts.pick(run) : 0));
  });
  return rows.length;
}
