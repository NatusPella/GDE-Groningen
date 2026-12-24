// Invariant panel (?dev, desktop --dev; F7): checks the rules of invariantswatch.js twice a second on the running game and shows
// what is broken, so a NaN, two modes at once or a camera nobody owns is a line on screen at the moment it happens instead
// of a bug report a week later. Closed, a small badge appears as soon as a rule of kind 'fout' breaks. Also feeds the run
// summary (runsummary.js). Dev only: main.js loads this file only with DEV, a player never sees it.
// Samen spelen: local per device; a guest checks his own world (the host's world arrives over the net and is checked there
// too, as the guest sees it). Nothing is sent, no progress, no host right.
import { createInvariantWatch } from './invariantswatch.js';
import { createInvariantChecker } from './invariants.js'; // de betekenisregels op holds en state-machines (golf3-p30), naast de regels over tijd en getallen
import { initRunSummary, panelLines } from './runsummary.js';
import { playerBusy } from './busy.js';
import { isCinematicActive } from './cinematics.js';
import { isPauseMenuOpen, isMapOpen } from './pausestate.js';
import { getErrorLog } from './errorlog.js';
import { setVisibleInterval } from './visibletimer.js';
import { hoofdspeler } from './players.js'; // de speler van dit apparaat (#500)
import { VERSION } from './version.js';
import { AUTOPLAY, STORY_TEST, FLAGS } from './devflags.js';

const TICK_MS = 500;
// no badge in automated runs (bot, story test, trailer and clip shots): it would end up in their screenshots; the summary still runs
const BADGE = !(AUTOPLAY || STORY_TEST || FLAGS.trailer || FLAGS.stil);
let world = null, panel = null, badge = null, open = false, watch = null, meaning = null, summary = null, lastLoad = null, lastRole = null, current = [];

function draw() {
  const totals = watch.totals();
  const fout = totals.list.some((t) => t.ernst === 'fout');
  badge.style.display = BADGE && !open && totals.list.length ? 'block' : 'none';
  badge.textContent = fout ? `Invariant geschonden (${totals.list.length})` : `Let op (${totals.list.length})`;
  badge.style.background = fout ? 'var(--ds-c-rood-glas-vlak)' : 'var(--ds-c-amber-glas-vlak)';
  badge.style.color = fout ? 'var(--ds-c-rood-glas-tx)' : 'var(--ds-c-amber-glas-tx)';
  if (open) panel.textContent = panelLines(current, totals).join('\n');
}

function tick() {
  if (!world) return;
  try {
    // a load, a new game or joining a session: counters and progress may start lower
    const rol = world.coopRole || null;
    if (world.loadCount !== lastLoad || rol !== lastRole) { lastLoad = world.loadCount; lastRole = rol; watch.noteLoad(); }
    current = watch.check(world, { busy: playerBusy(world).busy, cinematic: isCinematicActive(), menuOpen: isPauseMenuOpen() || isMapOpen() }, TICK_MS / 1000);
    for (const b of meaning.check(world, { cinematic: isCinematicActive(), screens: typeof world.schermenOpen === 'function' ? world.schermenOpen() : { pauzemenu: isPauseMenuOpen(), kaart: isMapOpen() } })) if (!current.some((u) => u.id === b.id)) current.push({ id: b.id, ernst: 'fout', tekst: b.detail });
    draw();
    summary.tick();
  } catch (e) { return; }
}

function toon(aan) {
  open = aan === undefined ? !open : !!aan;
  panel.style.display = open ? 'block' : 'none';
  draw();
}

export function initInvariantPanel(w) {
  world = w;
  watch = createInvariantWatch();
  meaning = createInvariantChecker();
  const stijl = { position: 'fixed', left: '8px', bottom: '8px', zIndex: 'var(--ds-laag-top)', pointerEvents: 'none', font: '12px/1.45 var(--ds-font-zeef-tekst)', color: 'var(--ds-c-papier)', borderRadius: '6px', padding: '6px 10px', display: 'none' };
  panel = document.createElement('pre');
  Object.assign(panel.style, stijl, { background: 'var(--ds-c-inkt)', opacity: '0.92', maxWidth: '720px', maxHeight: '50vh', overflow: 'hidden', whiteSpace: 'pre-wrap', margin: '0' });
  badge = document.createElement('div');
  Object.assign(badge.style, stijl);
  document.body.append(panel, badge);
  window.addEventListener('keydown', (e) => { if (e.key === 'F7') { e.preventDefault(); toon(); } });
  summary = initRunSummary(w, {
    versie: VERSION, getErrors: getErrorLog, guard: { snapshot: () => (window.__frameGuard ? window.__frameGuard.snapshot() : { total: 0, by: [] }) }, watch,
    staat: () => { const p = hoofdspeler(w); return { x: Math.round(p.x), y: Math.round(p.y), voertuig: !!p.inVehicle, geld: w.money, gezocht: w.wanted, klok: w.clock, rol: w.coopRole || 'alleen' }; },
  });
  window.__invarianten = { toon, nu: () => current.slice(), totals: () => watch.totals(), tick };
  setVisibleInterval(tick, TICK_MS);
}
