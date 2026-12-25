// Het bord tijdens het meerijden als passagier (stationtravel.js, "Als passagier meegaan"): welke halte komt, hoe lang nog tot je
// bestemming en hoe je uitstapt. Eerder was dit één regel platte tekst met een letterlijke {SPACE} erin die nooit een toets
// werd, in één rij zonder afbreken (op een telefoon liep hij het scherm uit). Nu twee regels: de status (pictogram, halte,
// resterende tijd) en de actie (toets IN de regel). Het HTML-deel is puur (test: scripts/trainrideboard_test.mjs); mountRideBoard
// zet het in de pagina.
import { icoon } from './icons.js';
import { keyTextHtml, plainKeyText } from './keycap.js';
import { escapeHtml as esc } from './htmlescape.js';

// next: naam van de volgende halte, dest: korte naam van de bestemming, left: minuten tot aankomst (heel getal, minstens 1),
// stopped: de trein staat nu stil op een halte.
export function rideBoardModel({ next = '', dest = '', left = 1, stopped = false } = {}) {
  const min = Math.max(1, Math.round(Number(left) || 1));
  const eerste = next && next !== dest;
  return {
    label: stopped ? 'Nu op de halte' : (eerste ? 'Volgende halte' : 'Laatste halte'),
    next: next || dest,
    eta: `${dest} over ${min} min`,
    action: `{SPACE} ingedrukt houden: uitstappen bij ${dest}`,
    aria: plainKeyText(`${stopped ? 'Nu op de halte' : (eerste ? 'Volgende halte' : 'Laatste halte')} ${next || dest}. Aankomst in ${dest} over ${min} minuten. Houd {SPACE} ingedrukt om bij ${dest} uit te stappen.`),
  };
}

export function rideBoardHtml(m) {
  return `<div class="trb-status"><span class="trb-ic">${icoon('trein', { maat: 'l' })}</span>`
    + `<span class="trb-tekst"><small class="trb-label">${esc(m.label)}</small><b class="trb-halte">${esc(m.next)}</b></span>`
    + `<span class="trb-eta">${esc(m.eta)}</span></div>`
    + `<div class="trb-actie">${keyTextHtml(esc(m.action))}</div>`;
}

export const RIDE_BOARD_CSS = `
#train-ride-board { position: fixed; left: 50%; bottom: 13%; transform: translateX(-50%); z-index: 15; pointer-events: none; box-sizing: border-box;
  width: max-content; max-width: min(560px, calc(100vw - 24px)); padding: 8px 16px 8px 12px; background: var(--ds-c-ink-papier); color: var(--ds-c-ink-inkt);
  border: var(--ds-lijn-zeef) solid var(--ds-c-ink-inkt); border-radius: 8px; box-shadow: var(--ds-schaduw-hard); font-family: var(--ds-font-zeef-kop); }
#train-ride-board .trb-status { display: grid; grid-template-columns: auto minmax(0, 1fr) auto; align-items: center; column-gap: 12px; row-gap: 2px; }
#train-ride-board .trb-ic { display: inline-flex; color: var(--ds-c-ink-bord); }
#train-ride-board .trb-ic svg { width: 28px; height: 28px; }
#train-ride-board .trb-tekst { display: flex; flex-direction: column; min-width: 0; line-height: 1.05; }
#train-ride-board .trb-label { font-weight: 800; font-size: max(13px, calc(13px / var(--ui, 1))); letter-spacing: 2px; text-transform: uppercase; color: var(--ds-c-inkt-zacht); }
#train-ride-board .trb-halte { font-weight: 800; font-size: 22px; letter-spacing: 1px; overflow-wrap: anywhere; }
#train-ride-board .trb-eta { font-weight: 800; font-size: 18px; letter-spacing: 1px; text-align: right; color: var(--ds-c-ink-bord); font-variant-numeric: tabular-nums; }
#train-ride-board .trb-actie { margin-top: 6px; padding-top: 5px; border-top: var(--ds-lijn) dashed var(--ds-c-inkt-zacht); font-family: var(--ds-font-zeef-tekst); font-weight: 700; font-size: max(15px, calc(15px / var(--ui, 1))); color: var(--ds-c-ink-inkt); }
@media (max-width: 520px) { #train-ride-board .trb-status { grid-template-columns: auto minmax(0, 1fr); } #train-ride-board .trb-eta { grid-column: 2; text-align: left; } }
`;

let cssDone = false;
// Zet het bord in de pagina (eenmalig) en geeft { el, set(args | null) }. null of een lege halte verbergt het.
export function mountRideBoard(parent, args = null, doc = (typeof document !== 'undefined' ? document : null)) {
  if (!doc) return null;
  if (!cssDone) {
    const st = doc.createElement('style');
    st.textContent = RIDE_BOARD_CSS;
    (doc.head || parent).appendChild(st);
    cssDone = true;
  }
  const el = doc.createElement('div');
  el.id = 'train-ride-board';
  el.setAttribute('role', 'status');
  parent.appendChild(el);
  let last = '';
  const api = {
    el,
    set(a) {
      if (!a || !a.dest) { el.style.display = 'none'; last = ''; return; }
      const m = rideBoardModel(a);
      const sig = JSON.stringify(m);
      el.style.display = '';
      if (sig === last) return;
      last = sig;
      el.setAttribute('aria-label', m.aria);
      el.innerHTML = rideBoardHtml(m);
    },
  };
  api.set(args);
  return api;
}
