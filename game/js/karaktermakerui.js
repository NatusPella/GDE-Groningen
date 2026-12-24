// Karaktermaker (19-12, opnieuw opgemaakt 21-12): het beginscherm van een nieuw spel. Een kaart die altijd in beeld past: links een groot
// voorbeeld van voren (de echte figuurbouwer, createSharedPreview; slepen draait) met de wissel Tammo/Tessa, rechts de keuzes in twee
// groepen (uiterlijk en kleding) en onderaan een vaste knoppenbalk. Muis, toetsenbord en controller: pijl omhoog en omlaag kiest, links en
// rechts wisselt (de controller stuurt dezelfde toetsen), Enter bevestigt een knop, Escape slaat over (standaard).
// De regels staan in karaktermaker.js (puur, getest); dit bestand tekent alleen. Een testrun slaat de kaart over (startscreen.js).
// Samen spelen: de keuze is lokaal; wat anderen zien gaat later als korte code mee (coopnet.js). Niets hiervan gaat over het net tijdens het kiezen.
import { escapeHtml as esc } from './htmlescape.js';
import { trapTabInCard } from './listnav.js';
import { icoon } from './icons.js';
import { keyTextHtml } from './keycap.js';
import { openMaker, rijenVoor, stapRij, willekeurig, standaard, voorbeeld, zetWachtend, wisselPersonage, DRAAI_STAPPEN } from './karaktermaker.js';
import { CHAR_NAAM } from './uiterlijk.js';
import { devWarn } from './devwarn.js';

const MAKER_TEKST = {
  eyebrow: 'Voor je begint', titel: 'Hoe zien Tammo en Tessa eruit?',
  uitleg: 'Niets kiezen mag ook. Later wissel je thuis in de kast of in de winkel.',
  uiterlijk: 'Uiterlijk', kleding: 'Kleding', wie: 'Wie pas je aan',
  willekeurig: 'Willekeurig', standaard: 'Standaard', overslaan: 'Overslaan', terug: 'Terug', klaar: 'Klaar',
  hulp: ['{ARROWS} kiezen en wijzigen', '{ESC} terug'],
};
const STIJL_ID = 'km-stijl';
const CSS = `#online-start.km-overlay{padding:12px}
.km-overlay .km-kaart{box-sizing:border-box;width:min(1240px,100%);height:min(760px,calc(100vh - 24px));max-height:none;padding:16px 20px;display:flex;flex-direction:column;gap:10px;overflow:hidden}
.km-kop{display:flex;flex-wrap:wrap;align-items:baseline;gap:4px 18px}.km-kop .os-eb{width:100%;margin:0;font-size:14px}.km-kop h2{margin:0;font-size:30px;line-height:1.05}.km-kop .os-uitleg{margin:0;font-size:16px}
.km-binnen{flex:1;min-height:0;display:grid;grid-template-columns:minmax(220px,340px) minmax(0,1fr);gap:18px}
.km-links{display:flex;flex-direction:column;gap:8px;min-height:0}
.km-wie{display:grid;grid-template-columns:1fr 1fr;gap:8px}
.km-fig{flex:1;min-height:0;position:relative;border:var(--ds-lijn-zeef,3px) solid var(--ds-c-ink-inkt);border-radius:var(--ds-r);background:var(--ds-c-papier-2);background-image:radial-gradient(ellipse 36% 6% at 50% 93%,color-mix(in srgb,var(--ds-c-ink-inkt) 30%,transparent),transparent 100%)} /* ds3-effect: schaduwvlak onder het poppetje */
.km-fig canvas{position:absolute;inset:0;width:100%;height:100%;display:block;cursor:grab;touch-action:none}
.km-rechts{min-height:0;overflow-y:auto;padding:2px 6px 4px 3px}
.km-kolommen{display:grid;grid-template-columns:minmax(0,2fr) minmax(0,3fr);gap:6px 18px;align-items:start}
.km-groep{display:flex;flex-direction:column;gap:6px;min-width:0}.km-groep>h3{margin:0;font-size:14px;font-weight:800;letter-spacing:.1em;text-transform:uppercase;color:var(--ds-tx-zacht)}
.km-paar{display:grid;grid-template-columns:minmax(0,1fr) 92px;gap:6px}
.km-kaart .dk-rij{gap:8px;padding:6px 10px;min-height:40px;min-width:0}.km-kaart .dk-rij-naam{font-size:15px;flex:none}.km-kaart .dk-rij-waarde{font-size:15px;gap:4px;min-width:0;justify-content:flex-end}
.km-kaart .dk-rij output{overflow:hidden;text-overflow:ellipsis;min-width:0}.km-kaart .dk-chev{flex:none;width:18px;height:18px}
.km-kaart .km-kleur{justify-content:center}.km-kaart .dk-rij[aria-disabled="true"]{opacity:.55}
.km-stip{display:inline-block;flex:none;width:18px;height:18px;border-radius:50%;border:2px solid var(--ds-c-ink-inkt)}.km-stip[data-leeg]{background:transparent;border-style:dashed}
.km-kaart .os-knop{font-size:20px;padding:6px 16px}.km-kaart .km-wie .os-knop[aria-pressed="true"]{background:var(--ds-c-ink-inkt);color:var(--ds-c-papier)}
.km-voet .dk-klaar{margin-top:0}.km-voet{display:flex;flex-wrap:wrap;gap:8px 10px;align-items:center}.km-voet .sk-hulp{margin:0 auto 0 0;font-size:14px;order:-1}
@media (max-width:1060px){.km-kolommen{grid-template-columns:minmax(0,1fr)}}
@media (max-width:700px){.km-binnen{grid-template-columns:minmax(0,1fr);grid-template-rows:minmax(180px,34vh) minmax(0,1fr)}.km-kaart .km-voet .sk-hulp{display:none}}
@media (max-height:640px){.km-kop .os-eb,.km-kop .os-uitleg{display:none}}`;

const hex = (n) => '#' + (n >>> 0).toString(16).padStart(6, '0');
const chev = (kant) => `<span class="dk-chev" data-stap="${kant === 'terug' ? -1 : 1}">${icoon(kant)}</span>`;
const stipHtml = (r) => (r.stip === undefined ? '' : r.stip === null ? '<i class="km-stip" data-leeg></i>' : `<i class="km-stip" style="background:${hex(r.stip)}"></i>`);

// 'Naturel' heeft geen eigen kleur in de catalogus: de stip toont dan het haar van het personage.
function rijHtml(r, eigenHaar) {
  if (r.id === 'haarkleur' && r.stip === null && eigenHaar != null) r = { ...r, stip: eigenHaar };
  const uit = r.opties.length ? '' : ' aria-disabled="true"';
  if (r.type === 'kleur') return `<button type="button" class="dk-rij km-kleur" data-k="${esc(r.id)}" data-rij="${esc(r.id)}" aria-label="${esc(r.label)}: ${esc(r.tekst)}" title="${esc(r.tekst)}"${uit}><span class="dk-rij-waarde">${chev('terug')}${stipHtml(r)}${chev('volgende')}</span></button>`;
  return `<button type="button" class="dk-rij" data-k="${esc(r.id)}" data-rij="${esc(r.id)}"${uit}><span class="dk-rij-naam">${esc(r.label)}</span><span class="dk-rij-waarde">${chev('terug')}${stipHtml(r)}<output>${esc(String(r.tekst))}</output>${chev('volgende')}</span></button>`;
}
const knopHtml = (id, tekst, extra = '', attr = '') => `<button type="button" class="os-knop ${extra}" data-k="${id}" data-knop="${id}"${attr}>${esc(tekst)}</button>`;
function kaartHtml(st, rijen, eigenHaar, { overMenu = false } = {}) {
  const van = (g) => rijen.filter((r) => r.groep === g);
  const kleding = van('kleding');
  const paren = [];
  for (let i = 0; i < kleding.length; i++) {
    if (kleding[i].type === 'stuk' && kleding[i + 1] && kleding[i + 1].type === 'kleur') { paren.push(`<div class="km-paar">${rijHtml(kleding[i])}${rijHtml(kleding[i + 1])}</div>`); i++; }
    else paren.push(rijHtml(kleding[i]));
  }
  const wie = st.chars.length > 1 ? `<div class="km-wie" role="group" aria-label="${esc(MAKER_TEKST.wie)}">${st.chars.map((c) => knopHtml('wie-' + c, CHAR_NAAM[c], 'km-wieknop', ` aria-pressed="${c === st.ch}"`)).join('')}</div>` : '';
  return `<section class="os-kaart sk-kaart dk-kaart km-kaart" role="dialog" aria-modal="true" aria-labelledby="km-titel" aria-describedby="km-intro">
    <header class="km-kop"><p class="os-eb">${esc(MAKER_TEKST.eyebrow)}</p><h2 id="km-titel">${esc(MAKER_TEKST.titel)}</h2><p class="os-uitleg" id="km-intro">${esc(MAKER_TEKST.uitleg)}</p></header>
    <div class="km-binnen">
      <div class="km-links">${wie}<div class="km-fig" aria-hidden="true"></div>${van('beeld').map(rijHtml).join('')}</div>
      <div class="km-rechts"><div class="km-kolommen">
        <div class="km-groep" role="group" aria-label="${MAKER_TEKST.uiterlijk}"><h3>${MAKER_TEKST.uiterlijk}</h3>${van('uiterlijk').map((r) => rijHtml(r, eigenHaar)).join('')}</div>
        <div class="km-groep" role="group" aria-label="${MAKER_TEKST.kleding}"><h3>${MAKER_TEKST.kleding}</h3>${paren.join('')}</div>
      </div></div>
    </div>
    <div class="km-voet">${knopHtml('willekeurig', MAKER_TEKST.willekeurig)}${knopHtml('standaard', MAKER_TEKST.standaard)}${knopHtml('overslaan', overMenu ? MAKER_TEKST.terug : MAKER_TEKST.overslaan)}${knopHtml('klaar', MAKER_TEKST.klaar, 'os-doorgaan dk-klaar')}
      <p class="sk-hulp">${MAKER_TEKST.hulp.map((h) => `<span>${keyTextHtml(esc(h))}</span>`).join('')}</p></div>
  </section>`;
}

// De figuur van het gekozen personage voor het voorbeeld: de echte figuurbouwer met het gekozen uiterlijk en de kleding.
function figuurSpec(st, M) {
  const { TAMMO_APPEARANCE, ANITA_APPEARANCE } = M.people, { outfitToLook } = M.clothing;
  const app = st.ch === 'anita' ? ANITA_APPEARANCE : TAMMO_APPEARANCE;
  const v = voorbeeld(st, st.ch);
  const o = outfitToLook({ ...v.kledingNu }, app);
  return { kind: 'person', frame: 'vol', look: { ...app, ...o, skin: v.appearance.skin, look: { ...(o.look || {}), heightScale: v.look.heightScale, eyeColor: v.look.eyeColor }, walk: st.anim === 'lopen' ? 1.3 : 0 } };
}

let open = null;
// Resolvet met { geannuleerd }, { overgeslagen } of { gekozen }; de keuze wacht in karaktermaker.js (zetWachtend) tot het nieuwe spel er is.
export function openCharacterMaker({ overMenu = false } = {}) {
  if (open) return open.promise;
  if (typeof document === 'undefined' || !document.body) return Promise.resolve(overMenu ? { geannuleerd: true } : { overgeslagen: true });
  let st = openMaker('begin');
  const el = document.createElement('div');
  el.id = 'online-start'; el.className = overMenu ? 'os-overlay km-overlay dk-over-menu' : 'os-overlay km-overlay';
  if (!document.getElementById(STIJL_ID)) { const s = document.createElement('style'); s.id = STIJL_ID; s.textContent = CSS; document.head.appendChild(s); }
  document.body.appendChild(el);
  let klaar = () => {};
  const promise = new Promise((r) => { klaar = r; });
  let preview = null, canvas = null, M = null;
  const items = () => [...el.querySelectorAll('[data-k]')];
  const huidig = () => Math.max(0, items().indexOf(document.activeElement));
  const zet = (k) => { const l = items(); const b = typeof k === 'number' ? l[k] : l.find((x) => x.dataset.k === k); if (b) b.focus(); };
  function teken3d() {
    const box = el.querySelector('.km-fig');
    if (!M || !box) return;
    if (!preview) {
      canvas = document.createElement('canvas');
      box.appendChild(canvas);
      preview = M.vp.createSharedPreview(canvas, { interactive: true, angle: M.vp.PORTRAIT_ANGLE, speed: 0 });
    } else if (canvas.parentNode !== box) box.appendChild(canvas);
    try { preview.show(figuurSpec(st, M)); } catch (e) { devWarn('karaktermakerui: 3D-voorbeeld', e); }
  }
  const toon = (focus) => {
    const scroll = el.querySelector('.km-rechts');
    const top = scroll ? scroll.scrollTop : 0;
    const app = M && (st.ch === 'anita' ? M.people.ANITA_APPEARANCE : M.people.TAMMO_APPEARANCE);
    el.innerHTML = kaartHtml(st, rijenVoor(st), app ? app.hair : null, { overMenu });
    el.querySelector('.km-rechts').scrollTop = top;
    if (focus != null) zet(focus);
    teken3d();
  };
  const sluit = (res) => {
    window.removeEventListener('keydown', onKey, true);
    open = null;
    if (preview) { try { preview.dispose(); } catch (e) { devWarn('karaktermakerui: dispose', e); } }
    try { el.remove(); } catch (e) { devWarn('karaktermakerui: remove', e); }
    klaar(res);
  };
  const doeKnop = (id) => {
    if (id.startsWith('wie-')) { st = wisselPersonage(st, id.slice(4)); toon(id); }
    else if (id === 'willekeurig') { st = willekeurig(st); toon(id); }
    else if (id === 'standaard') { st = standaard(st); toon(id); }
    else if (id === 'overslaan') sluit(overMenu ? { geannuleerd: true } : { overgeslagen: true });
    else if (id === 'klaar') { zetWachtend(st); sluit({ gekozen: true }); }
  };
  const stap = (id, d) => {
    const rij = rijenVoor(st).find((r) => r.id === id);
    if (!rij) return;
    st = stapRij(st, rij, d);
    if (rij.type === 'draai' && preview) preview.turn(d * Math.PI * 2 / DRAAI_STAPPEN);
    toon(id);
  };
  function onKey(e) {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    if (e.key === 'Tab') { const v = trapTabInCard(items(), document.activeElement, e.shiftKey); if (v) { e.preventDefault(); e.stopPropagation(); v.focus(); } return; }
    const i = huidig(), lijst = items(), n = lijst.length, b = lijst[i];
    const opzij = (d) => {
      if (b.dataset.rij) stap(b.dataset.rij, d);
      else { const buur = lijst[i + d]; if (buur && buur.dataset.knop) { if (b.dataset.knop.startsWith('wie-') && buur.dataset.knop.startsWith('wie-')) doeKnop(buur.dataset.knop); else if (!b.dataset.knop.startsWith('wie-')) buur.focus(); } }
    };
    let handled = true;
    if (e.key === 'ArrowDown') zet(Math.min(n - 1, i + 1));
    else if (e.key === 'ArrowUp') zet(Math.max(0, i - 1));
    else if (e.key === 'ArrowLeft') opzij(-1);
    else if (e.key === 'ArrowRight') opzij(1);
    else if (e.key === 'Enter' || e.key === ' ') { if (b.dataset.knop) doeKnop(b.dataset.knop); else stap(b.dataset.rij, 1); }
    else if (e.key === 'Escape' || e.key === 'Backspace') sluit(overMenu ? { geannuleerd: true } : { overgeslagen: true });
    else handled = false;
    if (handled) { e.preventDefault(); e.stopPropagation(); }
  }
  window.addEventListener('keydown', onKey, true);
  el.addEventListener('click', (e) => {
    const t = e.target && e.target.closest ? e.target.closest('[data-k]') : null;
    if (!t) return;
    const pijl = e.target.closest('[data-stap]');
    if (t.dataset.knop) doeKnop(t.dataset.knop); else stap(t.dataset.rij, pijl ? Number(pijl.dataset.stap) : 1);
  });
  el.addEventListener('mouseover', (e) => { const t = e.target && e.target.closest ? e.target.closest('[data-k]') : null; if (t && document.activeElement !== t) t.focus({ preventScroll: true }); });
  open = { promise, el };
  toon(null);
  const eerste = rijenVoor(st).find((r) => r.groep === 'uiterlijk');
  if (eerste) zet(eerste.id);
  Promise.all([import('./vehiclepreview.js'), import('./models3d_people.js'), import('./clothing.js')]).then(([vp, people, clothing]) => { M = { vp, people, clothing }; if (open) toon(document.activeElement && document.activeElement.dataset.k); }).catch(() => { /* zonder 3D: alleen de keuzes */ });
  return promise;
}

// De vraag voor een nieuw spel: slaat zichzelf over in een testrun. Geeft true als er gekozen is.
export async function askNewGameLook({ testmodus = false } = {}) {
  if (testmodus) return false;
  try { const r = await openCharacterMaker(); return !!(r && r.gekozen); } catch (e) { console.warn('karaktermaker', e); return false; }
}
