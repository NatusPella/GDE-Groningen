// A small text panel at the top centre for the text jobs (casework.js): a
// kicker, the case, up to three numbered answers and one line of key hints.
// The same family as the minigame board (minigamekit.js): one at a time, body
// class `mg-on` takes the speedo and the phone cards out of the way, and
// `world.minigameUntil` (set by the job while it is up) keeps the number keys
// and Space from switching weapons.
import { icoon } from './icons.js';
import { escapeHtml as esc } from './htmlescape.js';

let cssDone = false;
export const keycap = (t) => `<span class="ds-z-toets">${esc(t)}</span>`;

export function createChoicePanel(accent = 'var(--mk-mission, #e8c93a)') {
  if (!cssDone && typeof document !== 'undefined') {
        cssDone = true;
  }
  const root = document.createElement('div');
  root.className = 'cw-panel';
  root.style.setProperty('--cw-acc', accent);
  root.hidden = true;
  root.innerHTML = '<small></small><div class="cw-text"></div><div class="cw-rule" hidden></div><div class="cw-opts"></div><div class="cw-meter" hidden><b></b><i></i></div><div class="cw-flash"></div><div class="cw-help"></div>';
  (document.getElementById('hud') || document.body).appendChild(root);
  const q = (s) => root.querySelector(s);
  const el = { kicker: q('small'), text: q('.cw-text'), rule: q('.cw-rule'), opts: q('.cw-opts'), meter: q('.cw-meter'), zone: q('.cw-meter b'), mark: q('.cw-meter i'), flash: q('.cw-flash'), help: q('.cw-help') };
  let last = '';
  return {
    root,
    get open() { return !root.hidden; },
    show() { root.hidden = false; document.body.classList.add('mg-on'); last = ''; },
    hide() {
      root.hidden = true;
      if (typeof document !== 'undefined' && !document.body.classList.contains('mg-board') && !document.querySelector('#hud .cw-panel:not([hidden])')) {
        document.body.classList.remove('mg-on');
      }
    },
    // { kicker, text, rule, options: [{ key, label, cls }], meter: { v, from, to }, flash, bad, help, nr }
    set(s) {
      const sig = JSON.stringify([s.kicker, s.text, s.rule, s.options, s.meter && [Math.round(s.meter.v * 100), s.meter.from, s.meter.to], s.flash, !!s.bad, s.help, s.nr]);
      if (sig === last) return;
      last = sig;
      // de ronde van een timing (#525): de gast leest hem via de DOM en stuurt hem met zijn druk mee
      if (s.nr > 0) root.dataset.rond = String(s.nr);
      else delete root.dataset.rond;
      el.kicker.textContent = s.kicker || '';
      el.text.textContent = s.text || '';
      el.rule.hidden = !s.rule;
      el.rule.textContent = s.rule || '';
      el.opts.innerHTML = (s.options || []).map((o) => `<div class="cw-opt ${o.cls || ''}" data-key="${esc(o.key)}">${o.icon ? `<span class="cw-ic">${icoon(o.icon, { maat: 'm' })}</span>` : keycap(o.key)}${o.note ? `<span class="cw-body"><span class="cw-label">${esc(o.label)}</span><span class="cw-note">${esc(o.note)}</span></span>` : `<span class="cw-label">${esc(o.label)}</span>`}${o.badge ? `<span class="cw-badge">${esc(o.badge)}</span>` : ''}</div>`).join('');
      if (s.meter) {
        el.meter.hidden = false;
        el.mark.style.left = `${Math.round(Math.max(0, Math.min(1, s.meter.v)) * 100)}%`;
        el.zone.style.left = `${Math.round((s.meter.from ?? 0) * 100)}%`;
        el.zone.style.width = `${Math.round(((s.meter.to ?? 0) - (s.meter.from ?? 0)) * 100)}%`;
        el.zone.style.display = s.meter.to == null ? 'none' : '';
      } else el.meter.hidden = true;
      el.flash.textContent = s.flash || '';
      el.flash.classList.toggle('bad', !!s.bad);
      el.help.innerHTML = s.help || '';
    },
  };
}
