// The small pause sheet (ADR 0096): during a shift, ride or match Esc first shows Verder, one button that fits this game,
// Besturing, Stoppen (held) and the whole menu one step further. Under Stoppen it says what stopping really does.
// Pure markup plus the hold on Stoppen. pausemenu.js opens and closes it. Co-op: the world goes on.
import { icoon } from './icons.js';
import { escapeHtml as esc } from './htmlescape.js';

const HOLD_MS = 600;

export function sheetHtml(s, { icon = (n) => icoon(n), coop = false, controls = '', showControls = false } = {}) {
  return (
    `<main class="pm-kort__blad ds-z-kaart ds-z-kaart--recht" aria-label="Pauze">` +
    `<p class="pm-kort__eb ds-z-kopband__eb">${icon(s.icon)}<span>${esc(s.label)}</span></p><h2 class="pm-kort__titel">${esc(s.title)}</h2>` +
    `<div class="pm-kort__knoppen"><button type="button" class="ds-z-knop" data-kort="verder">${icon('resume')}<span>Verder</span></button>` +
    `<button type="button" class="ds-z-knop ds-z-knop--secundair" data-kort="extra">${icon(s.extra.icon)}<span>${esc(s.extra.label)}</span></button>` +
    `<button type="button" class="ds-z-knop ds-z-knop--secundair" data-kort="besturing" aria-expanded="${showControls}">${icon('controls')}<span>Besturing</span></button>` +
    `<button type="button" class="ds-z-knop ds-z-knop--gevaar pm-kort__stop" data-kort="stop" data-hold${s.canStop ? '' : ' aria-disabled="true"'}>${icon('abort')}<span>Stoppen</span><small>Houd vast</small></button>` +
    `<p class="pm-kort__slot" data-kort-slot>${esc(s.canStop ? s.note : s.why)}</p></div></main>` +
    `<section class="pm-kort__toetsen ds-z-kaart ds-z-kaart--recht" data-kort-toetsen aria-label="Besturing"${showControls ? '' : ' hidden'}><h2 class="pm-kort__titel">Besturing</h2><div class="pm-kort__lijst">${controls}</div></section>` +
    (coop
      ? `<p class="pm-kort__groep ds-z-kaart ds-z-kaart--recht">${icon('samen')}<span>De groep speelt door</span></p>`
      : '') +
    `<button type="button" class="ds-z-knop ds-z-knop--secundair pm-kort__heel" data-kort="heel">${icon('menu')}<span>Hele menu</span></button>`
  );
}

/** Hold to confirm: start(btn) begins, stop() cancels; done() runs after HOLD_MS. */
export function createHold(
  done,
  {
    ms = HOLD_MS,
    now = () => performance.now(),
    raf = (fn) => requestAnimationFrame(fn),
    cancel = (id) => cancelAnimationFrame(id),
  } = {},
) {
  let cur = null;
  const stop = () => {
    if (!cur) return;
    cancel(cur.id);
    if (cur.btn.style) cur.btn.style.setProperty('--vul', '0%');
    cur = null;
  };
  const start = (btn) => {
    if (cur || !btn || btn.getAttribute('aria-disabled') === 'true') return;
    cur = { btn, t0: now(), id: 0 };
    const tick = () => {
      if (!cur) return;
      const k = Math.min(1, (now() - cur.t0) / ms);
      if (cur.btn.style) cur.btn.style.setProperty('--vul', `${Math.round(k * 100)}%`);
      if (k >= 1) {
        cur = null;
        done(btn);
        return;
      }
      cur.id = raf(tick);
    };
    cur.id = raf(tick);
  };
  return { start, stop, busy: () => !!cur };
}
