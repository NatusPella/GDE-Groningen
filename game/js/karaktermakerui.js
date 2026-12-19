// Karaktermaker (19-12): het beginscherm van een nieuw spel. Een rustige kaart in de stijl van de moeilijkheidskaart (DS3: .os-kaart, .dk-rij,
// toets en controller kiezen, geen muis nodig): links Tammo en Tessa naast elkaar in 3D (de echte figuurbouwer, createSharedPreview), rechts de keuzes.
// Pijl omhoog en omlaag kiezen een rij, links en rechts wisselen de waarde (ook met de controller), Enter bevestigt een knop, Escape slaat over (standaard).
// De regels staan in karaktermaker.js (puur, getest); dit bestand tekent alleen. Een testrun slaat de kaart over (startscreen.js).
// Samen spelen: de keuze is lokaal; wat anderen zien gaat later als korte code mee (coopnet.js). Niets hiervan gaat over het net tijdens het kiezen.
import { escapeHtml as esc } from './htmlescape.js';
import { trapTabInCard } from './listnav.js';
import { icoon } from './icons.js';
import { openMaker, rijenVoor, stapRij, willekeurig, standaard, voorbeeld, zetWachtend, DRAAI_STAPPEN } from './karaktermaker.js';
import { defaultUiterlijk, CHAR_NAAM } from './uiterlijk.js';

export const MAKER_TEKST = {
  eyebrow: 'Voor je begint', titel: 'Hoe zien Tammo en Tessa eruit?',
  uitleg: 'Kies hun uiterlijk. Je kunt ook niets kiezen: dan blijven ze zoals ze zijn. Kleding en haar wissel je later thuis in de kast of in de winkel.',
  willekeurig: 'Willekeurig', standaard: 'Standaard', overslaan: 'Overslaan', klaar: 'Klaar',
  hulp: ['Omhoog en omlaag: kiezen', 'Links en rechts: veranderen', 'Enter: bevestigen', 'Escape: overslaan'],
};
const STIJL_ID = 'km-stijl';
const CSS = `.km-kaart{width:min(1040px,100%)}.km-binnen{display:grid;grid-template-columns:minmax(260px,1fr) minmax(320px,1.2fr);gap:18px;align-items:start}
.km-figuren{display:grid;grid-template-columns:1fr 1fr;gap:8px}.km-fig{border:var(--ds-lijn-zeef,3px) solid var(--ds-c-ink-inkt);border-radius:var(--ds-r);background:var(--ds-c-papier-2);padding:4px;text-align:center}
.km-fig[data-actief]{background:var(--ds-c-sel-vlak)}.km-fig canvas{width:100%;height:min(46vh,380px);display:block}.km-fig span{display:block;font-weight:800;font-size:18px}
.km-rijen{display:flex;flex-direction:column;gap:6px;max-height:min(56vh,480px);overflow-y:auto;padding:2px 4px 6px 2px}.km-knoppen{display:flex;flex-wrap:wrap;gap:8px;margin-top:10px}
@media (max-width:760px){.km-binnen{grid-template-columns:1fr}.km-fig canvas{height:30vh}}`;

const helpHtml = (l) => `<p class="sk-hulp">${l.map((h) => `<span>${esc(h)}</span>`).join('')}</p>`;
export function kaartHtml(st, rijen) {
  const rij = (r, i) => `<button type="button" class="dk-rij" data-i="${i}" data-rij="${esc(String(r.id))}">
      <span class="dk-rij-naam">${esc(r.label)}</span>
      <span class="dk-rij-waarde"><span class="dk-chev">${icoon('terug')}</span><output>${esc(String(r.tekst != null ? r.tekst : (r.opties.find((o) => o.id === r.waarde) || {}).label || ''))}</output><span class="dk-chev">${icoon('volgende')}</span></span>
    </button>`;
  const n = rijen.length;
  const knop = (id, tekst, i, extra = '') => `<button type="button" class="os-knop ${extra}" data-i="${i}" data-knop="${id}">${esc(tekst)}</button>`;
  return `<section class="os-kaart sk-kaart dk-kaart km-kaart" role="dialog" aria-modal="true" aria-labelledby="km-titel" aria-describedby="km-intro">
    <p class="os-eb">${esc(MAKER_TEKST.eyebrow)}</p><h2 id="km-titel">${esc(MAKER_TEKST.titel)}</h2><p class="os-uitleg" id="km-intro">${esc(MAKER_TEKST.uitleg)}</p>
    <div class="km-binnen"><div class="km-figuren" aria-hidden="true"></div>
    <div><div class="km-rijen" role="group" aria-label="${esc(MAKER_TEKST.titel)}">${rijen.map(rij).join('')}</div>
    <div class="km-knoppen">${knop('willekeurig', MAKER_TEKST.willekeurig, n)}${knop('standaard', MAKER_TEKST.standaard, n + 1)}${knop('overslaan', MAKER_TEKST.overslaan, n + 2)}${knop('klaar', MAKER_TEKST.klaar, n + 3, 'os-doorgaan dk-klaar')}</div></div></div>
    ${helpHtml(MAKER_TEKST.hulp)}</section>`;
}

// De figuur van één personage voor het voorbeeld: de echte figuurbouwer met het gekozen uiterlijk en de beginkleding.
async function figuurSpec(st, ch, M) {
  const { TAMMO_APPEARANCE, ANITA_APPEARANCE } = M.people, { outfitToLook } = M.clothing;
  const app = ch === 'anita' ? ANITA_APPEARANCE : TAMMO_APPEARANCE;
  const v = voorbeeld(st, ch);
  const worn = { ...v.kledingNu };
  const o = outfitToLook(worn, app);
  return { kind: 'person', look: { ...app, ...o, skin: v.appearance.skin, look: { ...(o.look || {}), heightScale: v.look.heightScale, eyeColor: v.look.eyeColor }, walk: st.anim === 'lopen' ? 1.3 : 0 } };
}

let open = null;
// Resolvet met { overgeslagen } of { gekozen }; de keuze wacht in karaktermaker.js (zetWachtend) tot het nieuwe spel er is.
export function openCharacterMaker() {
  if (open) return open.promise;
  if (typeof document === 'undefined' || !document.body) return Promise.resolve({ overgeslagen: true });
  let st = openMaker('begin');
  const el = document.createElement('div');
  el.id = 'online-start'; el.className = 'os-overlay';
  if (!document.getElementById(STIJL_ID)) { const s = document.createElement('style'); s.id = STIJL_ID; s.textContent = CSS; document.head.appendChild(s); }
  document.body.appendChild(el);
  let klaar = () => {};
  const promise = new Promise((r) => { klaar = r; });
  let previews = null, M = null, draai = {};
  const items = () => [...el.querySelectorAll('[data-i]')];
  const huidig = () => Math.max(0, items().indexOf(document.activeElement));
  const zet = (i) => { const b = items()[i]; if (b) b.focus(); };
  async function teken3d() {
    if (!M) return;
    if (!previews) {
      const { createSharedPreview } = M.vp;
      const box = el.querySelector('.km-figuren');
      if (!box) return;
      previews = {};
      for (const ch of st.chars) {
        const f = document.createElement('div'); f.className = 'km-fig'; f.dataset.ch = ch;
        f.innerHTML = `<canvas></canvas><span>${esc(CHAR_NAAM[ch])}</span>`;
        box.appendChild(f);
        previews[ch] = createSharedPreview(f.querySelector('canvas'), { interactive: true, angle: 0.6, speed: 0 });
      }
    }
    for (const ch of st.chars) {
      const f = el.querySelector(`.km-fig[data-ch="${ch}"]`);
      if (f) { if (ch === st.ch) f.setAttribute('data-actief', ''); else f.removeAttribute('data-actief'); }
      try { previews[ch].show(await figuurSpec(st, ch, M)); } catch (e) { /* zonder 3D blijft de kaart bruikbaar */ }
    }
  }
  const toon = (focusAt) => {
    const rijen = rijenVoor(st);
    const box = el.querySelector('.km-figuren');
    const bewaar = box ? box : null; // de figuren blijven staan: alleen de rechterkant wordt opnieuw getekend
    el.innerHTML = kaartHtml(st, rijen);
    if (bewaar) el.querySelector('.km-figuren').replaceWith(bewaar);
    if (focusAt != null) zet(Math.min(focusAt, items().length - 1));
    teken3d();
  };
  const sluit = (res) => {
    window.removeEventListener('keydown', onKey, true);
    open = null;
    if (previews) for (const ch of Object.keys(previews)) { try { previews[ch].dispose(); } catch (e) { /* al weg */ } }
    try { el.remove(); } catch (e) { /* al weg */ }
    klaar(res);
  };
  const doeKnop = (id) => {
    if (id === 'willekeurig') { st = willekeurig(st); toon(huidig()); }
    else if (id === 'standaard') { st = standaard(st); toon(huidig()); }
    else if (id === 'overslaan') sluit({ overgeslagen: true });
    else if (id === 'klaar') { zetWachtend(st); sluit({ gekozen: true }); }
  };
  const stap = (i, d) => {
    const rijen = rijenVoor(st);
    if (i >= rijen.length) return;
    st = stapRij(st, rijen[i], d);
    if (rijen[i].type === 'draai' && previews) for (const ch of Object.keys(previews)) previews[ch].turn(d * Math.PI * 2 / DRAAI_STAPPEN);
    toon(i);
  };
  function onKey(e) {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    if (e.key === 'Tab') { const v = trapTabInCard(items(), document.activeElement, e.shiftKey); if (v) { e.preventDefault(); e.stopPropagation(); v.focus(); } return; }
    const i = huidig(), n = items().length;
    let handled = true;
    if (e.key === 'ArrowDown') zet(Math.min(n - 1, i + 1));
    else if (e.key === 'ArrowUp') zet(Math.max(0, i - 1));
    else if (e.key === 'ArrowLeft') stap(i, -1);
    else if (e.key === 'ArrowRight') stap(i, 1);
    else if (e.key === 'Enter' || e.key === ' ') { const b = items()[i]; if (b && b.dataset.knop) doeKnop(b.dataset.knop); else stap(i, 1); }
    else if (e.key === 'Escape') sluit({ overgeslagen: true });
    else handled = false;
    if (handled) { e.preventDefault(); e.stopPropagation(); }
  }
  window.addEventListener('keydown', onKey, true);
  el.addEventListener('click', (e) => {
    const t = e.target && e.target.closest ? e.target.closest('[data-i]') : null;
    if (!t) return;
    if (t.dataset.knop) doeKnop(t.dataset.knop); else stap(Number(t.dataset.i), 1);
  });
  el.addEventListener('mouseover', (e) => { const t = e.target && e.target.closest ? e.target.closest('[data-i]') : null; if (t && document.activeElement !== t) t.focus(); });
  open = { promise, el };
  toon(0);
  Promise.all([import('./vehiclepreview.js'), import('./models3d_people.js'), import('./clothing.js')]).then(([vp, people, clothing]) => { M = { vp, people, clothing }; if (open) teken3d(); }).catch(() => { /* zonder 3D: alleen de keuzes */ });
  return promise;
}

// De vraag voor een nieuw spel: slaat zichzelf over in een testrun. Geeft true als er gekozen is.
export async function askNewGameLook({ testmodus = false } = {}) {
  if (testmodus) return false;
  try { const r = await openCharacterMaker(); return !!(r && r.gekozen); } catch (e) { console.warn('karaktermaker', e); return false; }
}
export { defaultUiterlijk, DRAAI_STAPPEN };
