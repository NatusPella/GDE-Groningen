// De kaart "Waar wonen jullie?" bij een nieuw spel (#1409): vier appartementen in Paddepoel (startwoning.js is de regel). Zelfde overlay als de
// moeilijkheidskaart (#online-start, .os-overlay, .sk-*): de bootwachter en de laadschermlaag kennen hem. Toetsen: 1 tot 4, pijlen, Enter of spatie;
// Escape of Backspace gaat terug (null: er begint niets). De keuze verandert alleen sfeer, verdieping en huur, nooit het verhaal.
// Samen spelen: de keuze is van de speler zelf (zijn eigen save); een gast kiest in zijn eigen spel.
import { keyLabelHtml } from './keycap.js';
import { trapTabInCard } from './listnav.js';
import { escapeHtml as esc } from './htmlescape.js';
import { keuzeKaarten, kiesStartwoningNu, resetStartwoning, getStartwoning, STANDAARD } from './startwoning.js';
import { devWarn } from './devwarn.js';

export const KAART_TEKST = { eyebrow: 'Nieuw spel', titel: 'Waar wonen jullie?', hulp: 'Het verhaal blijft hetzelfde: alleen je woning en je huur verschillen.' };

// De toets voor een kaart: 1 tot 4 kiest direct, pijlen verplaatsen de focus, Enter of spatie kiest de kaart met focus.
export function kaartToets(key, i, aantal) {
  if (/^[1-9]$/.test(key) && +key <= aantal) return { kies: +key - 1 };
  if (key === 'ArrowDown' || key === 'ArrowRight') return { focus: (i + 1) % aantal };
  if (key === 'ArrowUp' || key === 'ArrowLeft') return { focus: (i + aantal - 1) % aantal };
  if (key === 'Enter' || key === ' ') return { kies: i };
  if (key === 'Escape' || key === 'Backspace') return { annuleer: true };
  return null;
}

export function startwoningHtml(state) {
  const kaarten = keuzeKaarten(state);
  const knoppen = kaarten.map((k, i) => `<button type="button" class="sk-keuze sw-keuze" data-woning="${esc(k.id)}" data-i="${i}"${k.standaard ? ' data-voorkeur' : ''} aria-describedby="sw-u-${esc(k.id)}">
      <span class="sk-toets">${keyLabelHtml(String(i + 1))}</span>
      <span class="sk-label">${esc(k.naam)}</span>
      <span class="sk-uitleg" id="sw-u-${esc(k.id)}">${esc(k.regel)}. ${esc(k.sfeer)}</span>
    </button>`).join('');
  return `<section class="os-kaart sk-kaart sw-kaart" role="dialog" aria-modal="true" aria-labelledby="sw-titel">
    <p class="os-eb">${esc(KAART_TEKST.eyebrow)}</p>
    <h2 id="sw-titel">${esc(KAART_TEKST.titel)}</h2>
    <div class="sk-knoppen sw-knoppen" role="group" aria-label="${esc(KAART_TEKST.titel)}">${knoppen}</div>
    <p class="os-uitleg">${esc(KAART_TEKST.hulp)}</p>
  </section>`;
}

let open = null;
// Resolvet met het gekozen id, of null als de speler terugging. De keuze wordt in de stand van deze speler gezet (startwoning.js).
export function openStartwoningKaart({ overMenu = false } = {}) {
  if (open) return open;
  if (typeof document === 'undefined' || !document.body) return Promise.resolve(STANDAARD);
  const vooraf = getStartwoning();
  const el = document.createElement('div');
  el.id = 'online-start'; el.className = overMenu ? 'os-overlay dk-over-menu' : 'os-overlay';
  document.body.appendChild(el);
  el.innerHTML = startwoningHtml(vooraf);
  let klaar = () => {};
  open = new Promise((r) => { klaar = r; });
  const items = () => [...el.querySelectorAll('[data-i]')];
  const zet = (i) => { const b = items()[i]; if (b) b.focus(); };
  const huidig = () => Math.max(0, items().indexOf(document.activeElement));
  const sluit = (id) => { window.removeEventListener('keydown', onKey, true); open = null; try { el.remove(); } catch (e) { devWarn('startwoningui', e); /* al weg */ } klaar(id); };
  const kies = (i) => {
    const b = items()[i];
    if (!b) return;
    if (overMenu) resetStartwoning(); // vóór de start mag de speler opnieuw kiezen
    const r = kiesStartwoningNu(b.dataset.woning);
    sluit(r.ok ? b.dataset.woning : STANDAARD);
  };
  function onKey(e) {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    if (e.key === 'Tab') { const v = trapTabInCard(items(), document.activeElement, e.shiftKey); if (v) { e.preventDefault(); e.stopPropagation(); v.focus(); } return; }
    const a = kaartToets(e.key, huidig(), items().length);
    if (!a) return;
    e.preventDefault(); e.stopPropagation();
    if (e.repeat && a.focus == null) return;
    if (a.focus != null) zet(a.focus); else if (a.kies != null) kies(a.kies); else if (a.annuleer) sluit(null);
  }
  window.addEventListener('keydown', onKey, true);
  el.addEventListener('click', (e) => { const t = e.target && e.target.closest ? e.target.closest('[data-i]') : null; if (t) kies(+t.dataset.i); });
  const startIdx = vooraf.gekozen ? Math.max(0, items().findIndex((b) => b.dataset.woning === vooraf.id)) : 0;
  zet(startIdx);
  return open;
}
