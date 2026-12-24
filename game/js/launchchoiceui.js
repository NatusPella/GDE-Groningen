// De startkeuze op het scherm (launchchoice.js is de regel en de tekst): de kaart "Hoe wil je spelen?" met twee grote
// knoppen, en de toestemmingskaart voor Samen spelen. Dezelfde overlay (#online-start, .os-overlay) als de naamkaart,
// dus de bootwachter en de laadschermlaag kennen hem al. Geen netwerk: de kaarten leggen alleen een antwoord vast.
// Toetsen: pijlen en WASD, 1 en 2, Enter of spatie, Escape of Backspace (Alleen). Een controller geeft dezelfde toetsen (input.js).
import { icoon } from './icons.js';
import { keyLabelHtml, keyTextHtml } from './keycap.js';
import { KEUZES, LAUNCH_TEXT, TOESTEMMING_TEKST, toetsActie, rolVoorkeur } from './launchchoice.js';
import { geefToestemming, moetNaamVragen, moetToestemmingVragen } from './onlineconsent.js';
import { openOnlineStart, meerInfoHtml, wieZietWatHtml, bindWieUitklap } from './onlineconsentui.js';
import { getSettings } from './settings.js';
import { trapTabInCard, bewaarFocus } from './listnav.js';
import { knopToets } from './dsbutton.js';
import { menuItems, startFocus, menuToets, uitkomstVan, nieuwSpelPlan, ladenPlan, heldRegels, samenKeuzePlan, samenGekozen, updateRij } from './hoofdmenu.js';
import { isAndroidApp } from './platformnaam.js';
import { updateStand, openUpdate, UPDATE_TEKST } from './updatecheck.js'; // menu-meta 0.70: nieuwe versie ook in het hoofdmenu
import { isPauseMenuOpen } from './pausestate.js';
import { escapeHtml as esc } from './htmlescape.js';
import { devWarn } from './devwarn.js';
import { menuMelding } from './menumelding.js';
import { CONSENT_TEXT } from './lobby.js';
import { savegameHint } from './serverbrowser.js';
import { openMelding } from './reportlink.js';
import { wenkVoorMenu, wenkGezien } from './beginschermwenk.js';
import { DOWNLOAD_TEKST, hasDownloadPage, openDownload, uitnodigingMag, uitnodigingGezien } from './downloadlink.js';


// De keuzekaart. `index` is de knop die de voorselectie heeft (alleen voor data-voorkeur; de focus zet mountStartKeuze).
export function launchChoiceHtml({ index = 0 } = {}) {
  const knoppen = KEUZES.map((c, i) => `<button type="button" class="sk-keuze" data-keuze="${c.id}" data-i="${i}"${i === index ? ' data-voorkeur' : ''} aria-describedby="sk-u-${c.id}" aria-keyshortcuts="${c.toets}">
      <span class="sk-ic">${icoon(c.icoon, { cls: 'sk-icoon' })}</span>
      <span class="sk-label">${esc(c.label)}</span>
      <span class="sk-toets">${keyLabelHtml(c.toets)}</span>
      <span class="sk-uitleg" id="sk-u-${c.id}">${esc(c.uitleg)}</span>
    </button>`).join('');
  return `<section class="os-kaart sk-kaart" role="dialog" aria-modal="true" aria-labelledby="sk-titel">
    <p class="os-eb">${esc(LAUNCH_TEXT.eyebrow)}</p>
    <h2 id="sk-titel">${esc(LAUNCH_TEXT.titel)}</h2>
    <div class="sk-knoppen" role="group" aria-label="${esc(LAUNCH_TEXT.aria)}">${knoppen}</div>
    <p class="sk-hulp">${LAUNCH_TEXT.hulp.map((h) => `<span>${keyTextHtml(esc(h))}</span>`).join('')}</p>
  </section>`;
}

export function toestemmingHtml() {
  const T = TOESTEMMING_TEKST;
  return `<section class="os-kaart sk-kaart" role="dialog" aria-modal="true" aria-labelledby="st-titel">
    <p class="os-eb">${esc(T.eyebrow)}</p>
    <h2 id="st-titel">${esc(T.titel)}</h2>
    <label class="os-consent"><input type="checkbox" class="m-sw os-consent-vink"> <span>${esc(T.consent)}</span></label>
    <p class="os-gerust">${esc(T.gerust)}</p>
    ${wieZietWatHtml({ ingeklapt: true, inleiding: T.info })}
    <p class="os-fout" role="alert" hidden>Vink eerst het akkoord aan om verder te gaan.</p>
    <div class="os-knoppen">
      <button type="button" class="os-knop os-doorgaan" data-geef aria-keyshortcuts="Enter">${esc(T.geef)} <span class="sk-toets-in">${keyTextHtml('{ENTER}')}</span></button>
      <button type="button" class="os-knop os-alleen" data-terug aria-keyshortcuts="Escape">${esc(T.terug)} <span class="sk-toets-in">${keyTextHtml('{ESC}')}</span></button>
    </div>
  </section>`;
}

// De vraag bij een uitnodigingslink (?kamer= of gde://): zonder ja wordt er niet verbonden.
const UITNODIGING_TEKST = Object.freeze({ eyebrow: 'Samen spelen', titel: 'Je bent uitgenodigd', ja: 'Meedoen', nee: 'Niet nu', verder: 'Verder' });
export function uitnodigingHtml(invite) {
  const T = UITNODIGING_TEKST;
  const ok = !!(invite && invite.ok);
  const tekst = ok ? `Meedoen met kamer ${invite.code}? Doe dit alleen als je weet van wie de link komt. ${CONSENT_TEXT}` : String((invite && invite.reason) || '');
  return `<section class="os-kaart sk-kaart" role="dialog" aria-modal="true" aria-labelledby="su-titel" aria-describedby="su-tekst">
    <p class="os-eb">${esc(T.eyebrow)}</p>
    <h2 id="su-titel">${esc(T.titel)}</h2>
    <p class="os-gerust" id="su-tekst">${esc(tekst)}</p>
    <div class="os-knoppen">
      ${ok ? `<button type="button" class="os-knop os-doorgaan" data-ja>${esc(T.ja)}</button>` : ''}
      <button type="button" class="os-knop os-alleen" data-nee aria-keyshortcuts="Escape">${esc(ok ? T.nee : T.verder)} <span class="sk-toets-in">${keyTextHtml('{ESC}')}</span></button>
    </div>
  </section>`;
}

// Een uitnodiging die binnenkomt terwijl het spel al draait verbindt nooit; de speler krijgt alleen de code te zien (12 s).
export function meldUitnodiging(code) {
  if (typeof document === 'undefined' || !document.body) return;
  const d = document.createElement('div');
  d.className = 'uitnodiging-melding';
  d.setAttribute('role', 'status');
  d.style.cssText = 'position:fixed;left:50%;top:24px;transform:translateX(-50%);z-index:var(--ds-laag-menumelding);max-width:min(720px,90vw);padding:10px 18px;border-radius:var(--ds-r,8px);background:var(--ds-zeef-bg,#f3ead2);color:var(--ds-zeef-tx,#1d1b17);border:var(--ds-lijn-zeef,3px) solid var(--ds-c-ink-inkt,#1d1b17);font:800 var(--ds-t-hulp,18px) var(--ds-font-zeef-kop,"Arial Narrow"),Arial,sans-serif;pointer-events:none';
  d.textContent = `Uitnodiging ontvangen. Wil je meedoen? Open Samen spelen, kies meedoen met een code en vul ${code} in.`;
  document.body.appendChild(d);
  const t = setTimeout(() => d.remove(), 12000);
  if (t.unref) t.unref();
}

let open = null; // één kaart tegelijk
export const isLaunchChoiceOpen = () => !!open;
export const isToestemmingOpen = () => !!(open && open.kind === 'toestemming');
function backdrop() {
  const el = document.createElement('div');
  el.id = 'online-start';
  el.className = 'os-overlay';
  document.body.appendChild(el);
  return el;
}

// Resolvet met 'alleen' of 'samen'. Geen time-out: de kaart wacht op de speler (de bootwachter staat stil zolang #online-start bestaat).
export function openLaunchChoice({ index = 0 } = {}) {
  if (open) return open.promise;
  if (typeof document === 'undefined' || !document.body) return Promise.resolve('alleen');
  const el = backdrop();
  el.innerHTML = launchChoiceHtml({ index });
  const knoppen = [...el.querySelectorAll('.sk-keuze')];
  let nu = Math.min(Math.max(index, 0), knoppen.length - 1);
  let klaar = () => {};
  const promise = new Promise((r) => { klaar = r; });
  const zet = (i) => { nu = i; knoppen[i].focus(); };
  const sluit = (modus) => {
    window.removeEventListener('keydown', onKey, true);
    open = null;
    try { el.remove(); } catch (e) { /* al weg */ }
    klaar(modus);
  };
  function onKey(e) {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    if (e.key === 'Tab') { // aria-modal: Tab blijft op de kaart
      const v = trapTabInCard(knoppen, document.activeElement, e.shiftKey);
      if (v) { e.preventDefault(); e.stopPropagation(); v.focus(); nu = knoppen.indexOf(v); }
      return;
    }
    const i = knoppen.indexOf(document.activeElement);
    const a = toetsActie(e.key, i < 0 ? nu : i);
    if (!a) return; // de rest blijft gewoon werken
    e.preventDefault();
    e.stopPropagation();
    if (e.repeat) return;
    if (a.focus != null) zet(a.focus); else if (a.kies) sluit(a.kies);
  }
  window.addEventListener('keydown', onKey, true);
  el.addEventListener('click', (e) => {
    const b = e.target && e.target.closest ? e.target.closest('.sk-keuze') : null;
    if (b) sluit(b.dataset.keuze);
  });
  knoppen.forEach((b, i) => b.addEventListener('mouseenter', () => zet(i))); // de muis volgt de focus: de knop onder de muis is de gekozen knop
  open = { promise, el, kind: 'keuze' };
  zet(nu);
  return promise;
}

// Het hoofdmenu (ontwerp Spel-UI 24-11, hoofdmenu.js is de regel): Doorgaan met het laatste spel als held, Nieuw spel, Opgeslagen spellen, Samen
// spelen, Instellingen en Afsluiten. Resolvet met 'alleen' of 'samen', net als de keuzekaart die hij vervangt; Nieuw spel en Opgeslagen spellen
// leggen eerst de plek vast voor de boot (startNewSlot, markStay) en geven dan 'alleen'. Een bestaande save wordt hier nooit gewijzigd of gewist.
const DESKTOP_HM = typeof window !== 'undefined' && window.gdeDesktop && window.gdeDesktop.isDesktop ? window.gdeDesktop : null;

const kleinRijHtml = (x, i) => `<button type="button" class="sp-meld" data-hm="${x.id}" data-i="${i}" title="${esc(x.uitleg)}">${icoon(x.icoon, { cls: 'sp-ic sp-ic--klein' })}<span>${esc(x.label)}</span></button>`;

export function hoofdmenuHtml({ items, summary, thumb, melding = '', versie = '', uitnodiging = false, wenk = null } = {}) {
  const regels = heldRegels(summary);
  const ic = (n, cls = 'sp-ic') => icoon(n, { cls });
  const held = items.find((x) => x.held);
  const heldHtml = held.id === 'doorgaan' && regels
    ? `<button type="button" class="sp-doorgaan" data-hm="doorgaan" data-i="0"><div class="sp-thumb${thumb ? '' : ' sp-thumb--leeg'}"${thumb ? ` style="background-image:url('${thumb}')"` : ''}></div><span class="sp-doorgaan__body"><span class="sp-doorgaan__kop"><span>Doorgaan</span>${knopToets('ENTER')}</span><span class="sp-doorgaan__regel"><b>${esc(regels.naam)}</b> · ${esc(regels.wie)}</span>${regels.stap ? `<span class="sp-doorgaan__regel">${esc(regels.stap)}</span>` : ''}<span class="sp-doorgaan__regel">${esc(regels.meta)}</span></span></button>`
    : `<button type="button" class="sp-doorgaan sp-doorgaan--groot" data-hm="nieuw" data-i="0"><span class="sp-doorgaan__body"><span class="sp-doorgaan__kop"><span>Nieuw spel</span>${knopToets('ENTER')}</span><span class="sp-doorgaan__regel">${esc(held.uitleg)}</span></span></button>`;
  const rij = (x, i) => `<button type="button" class="sp-keuze" data-hm="${x.id}" data-i="${i}"${x.uit ? ' aria-disabled="true"' : ''}>${ic(x.icoon)}<span><b>${esc(x.label)}</b><span>${esc(x.uitleg)}</span></span>${x.meta ? `<span class="sp-hulp">${esc(x.meta)}</span>` : `<span class="sp-keuze__toets" aria-hidden="true">${keyLabelHtml(String(i + 1))}</span>`}</button>`;
  const rest = items.map((x, i) => [x, i]).filter(([x]) => !x.held && !x.klein);
  const klein = items.map((x, i) => [x, i]).filter(([x]) => x.klein).map(([x, i]) => kleinRijHtml(x, i)).join('');
  return `<div class="gm gm-zeef sp-hm-wrap"><div class="gm-stage ds-zeef"><aside class="sp-menu" role="dialog" aria-modal="true" aria-label="Hoofdmenu">` +
    `<div class="sp-logo"><span class="sp-logo__mark">GDE</span><div><span class="sp-logo__sign">Groningen</span><small>Zomer vol misdaad</small></div></div>${heldHtml}` +
    `<div class="sp-keuzes" role="menu">${rest.map(([x, i]) => rij(x, i)).join('')}</div><p class="sp-hulp sp-hm-melding" role="status" data-hm-melding>${esc(melding)}</p>` +
    (uitnodiging ? `<p class="sp-dl-uitnodiging" data-hm-uitnodiging role="note"><button type="button" class="sp-dl-link" data-dl-uitnodiging>${esc(DOWNLOAD_TEKST.uitnodiging)}</button><button type="button" class="sp-dl-sluit" data-dl-sluit aria-label="${esc(DOWNLOAD_TEKST.sluit)}" title="${esc(DOWNLOAD_TEKST.sluit)}">×</button></p>` : '') +
    (wenk ? `<p class="sp-dl-uitnodiging" data-hm-wenk role="note"><span>${esc(wenk.tekst)}</span><button type="button" class="sp-dl-sluit" data-wenk-sluit aria-label="${esc(DOWNLOAD_TEKST.sluit)}" title="${esc(DOWNLOAD_TEKST.sluit)}">×</button></p>` : '') +
    (klein ? `<div class="sp-meldrij">${klein}</div>` : '') +
    `<div class="sp-menu__hints"><div class="hints"><span>${keyTextHtml('{ARROWS} kiezen')}</span><span>${keyTextHtml('{ENTER} doen')}</span></div></div>` +
    `<div class="sp-menu__voet"><span class="sp-pegi" aria-label="Vanaf 18 jaar">18</span><span>${esc(versie)}</span></div></aside></div></div>`;
}

// De zware modules (opslag, opgeslagen spellen, versie) komen pas als het menu opent: dit bestand blijft lichtgewicht voor de tests (launchchoice_test).
// moeilijkheid (taak 5b, #1484): het plan van de kaart "Hoe pittig moet het zijn?" (difficultycard.js difficultyPlan); Nieuw spel vraagt hem dan
// hier, boven de levende stad, in plaats van later boven het laadscherm. Zonder plan (oude aanroepers, tests) blijft de vraag bij de boot.
export async function openHoofdmenu({ index = 0, moeilijkheid = null, loadPauseMenu = null } = {}) {
  if (open) return open.promise;
  if (typeof document === 'undefined' || !document.body) return 'alleen';
  const [SG, S, UI, MM, VV] = await Promise.all([import('./savegame.js'), import('./saveslots.js'), import('./saveslotsui.js'), import('./menumodels.js'), import('./version.js')]);
  const { hasSave, getSaveSummary, startNewSlot } = SG;
  const { listSlots, freeSlot, readThumb, markStay } = S;
  const openSaveSlots = UI.openSaveSlots;
  if (open) return open.promise;
  // dezelfde keuze als de boot straks maakt (laatst bewaarde plek, een verse plek of een gekozen plek), zodat de held het spel toont dat Doorgaan opent
  try { SG.ensureLatestSlot(); } catch (e) { /* geen opslag: het menu toont dan Nieuw spel */ }
  const heeftSave = (() => { try { return hasSave(); } catch (e) { return false; } })();
  const summary = heeftSave ? (() => { try { return getSaveSummary(); } catch (e) { return null; } })() : null;
  const aantal = (() => { try { return listSlots(null).length; } catch (e) { return 0; } })();
  const metSave = heeftSave && !!summary;
  const web = !DESKTOP_HM && hasDownloadPage();
  const uitnodiging = web && uitnodigingMag();
  const wenk = !DESKTOP_HM ? wenkVoorMenu() : null; // #1610: telefoon in de browser: zet het spel op het beginscherm (schermvullend, de opslag blijft langer)
  const items = menuItems({ heeftSave: metSave, desktop: !!DESKTOP_HM, aantal, web, update: updateStand(), android: isAndroidApp(typeof window !== 'undefined' ? window : null) });
  const thumb = summary ? readThumb(null, summary.slot) : '';
  const el = backdrop();
  el.classList.add('sp-hm');
  el.innerHTML = hoofdmenuHtml({ items, summary, thumb, versie: MM.versionLabel(VV.VERSION, VV.BUILD_DEV), uitnodiging, wenk });
  const knoppen = [...el.querySelectorAll('[data-hm]')].sort((a, b) => Number(a.dataset.i) - Number(b.dataset.i));
  const melding = el.querySelector('[data-hm-melding]');
  let nu = startFocus(items, getSettings().startKeuze);
  let klaar = () => {};
  const promise = new Promise((r) => { klaar = r; });
  const zet = (i) => { nu = i; knoppen.forEach((b, k) => b.setAttribute('aria-current', String(k === i))); knoppen[i].focus({ preventScroll: true }); };
  const zegt = (t, { busy = false } = {}) => {
    melding.textContent = t || '';
    if (busy && t) melding.setAttribute('data-busy', '');
    else melding.removeAttribute('data-busy');
  };
  // 29-11: de uitnodiging (alleen webbouw, één keer per apparaat): de link opent de downloadpagina, het kruisje sluit; allebei onthouden het
  const uitn = el.querySelector('[data-hm-uitnodiging]');
  const uitnWeg = () => { uitnodigingGezien(); if (uitn) uitn.remove(); zet(nu); };
  if (uitn) {
    uitn.querySelector('[data-dl-uitnodiging]').addEventListener('click', () => { if (!openDownload()) zegt('Downloaden openen lukte niet.'); uitnWeg(); });
    uitn.querySelector('[data-dl-sluit]').addEventListener('click', uitnWeg);
  }
  const wenkEl = el.querySelector('[data-hm-wenk]');
  if (wenkEl) wenkEl.querySelector('[data-wenk-sluit]').addEventListener('click', () => { wenkGezien(); wenkEl.remove(); zet(nu); });
  const sluit = (modus) => {
    window.removeEventListener('keydown', onKey, true);
    open = null;
    try { el.remove(); } catch (e) { /* al weg */ }
    klaar(modus);
  };
  // taak 5b: de moeilijkheidskaart boven het menu; zolang hij open is doet het menu zelf niets (toetsen en klikken).
  // Geeft false als de speler met Escape of B terugging: dan blijft het menu staan en begint er niets (fase 3, #1484).
  let kiestNiveau = false;
  let opentInstellingen = false;
  const loadSettingsModule = loadPauseMenu || (() => import('./pausemenu.js'));
  const openSettings = async () => {
    opentInstellingen = true;
    const settingsBtn = el.querySelector('[data-hm="instellingen"]');
    if (settingsBtn) {
      settingsBtn.setAttribute('aria-busy', 'true');
      settingsBtn.setAttribute('aria-disabled', 'true');
    }
    zegt('Instellingen laden…', { busy: true });
    let mod = null;
    let failed = false;
    try {
      mod = await loadSettingsModule();
    } catch (e) {
      failed = true;
      console.warn('instellingen vanuit het hoofdmenu', e);
    } finally {
      opentInstellingen = false;
      if (settingsBtn) {
        settingsBtn.removeAttribute('aria-busy');
        settingsBtn.removeAttribute('aria-disabled');
      }
      if (melding.hasAttribute('data-busy')) zegt('');
    }
    const stillOpen = () => !!(open && open.el === el && el.isConnected !== false);
    if (failed) {
      if (stillOpen()) {
        zegt('Instellingen openen lukte niet.');
        zet(nu);
      }
      return;
    }
    if (!stillOpen()) return;
    try {
      mod.openPauseMenu('settings', { prestart: true, onClose: () => { if (stillOpen()) zet(nu); } });
    } catch (e) {
      console.warn('instellingen vanuit het hoofdmenu', e);
      zegt('Instellingen openen lukte niet.');
      zet(nu);
    }
  };
  const kiesNiveau = async () => {
    kiestNiveau = true;
    try {
      if (moeilijkheid) {
        try { const D = await import('./difficultyui.js'); if ((await D.askDifficultyInMenu({ plan: moeilijkheid })) === false) return false; } catch (e) { console.warn('moeilijkheid in het hoofdmenu', e); }
      }
      // #1409: na het niveau de startwoning (alleen bij een nieuw spel; Escape gaat terug naar het menu, een fout slaat de kaart over)
      try { const K = await import('./startwoningui.js'); return (await K.openStartwoningKaart({ overMenu: true })) !== null; } catch (e) { console.warn('startwoning in het hoofdmenu', e); return true; }
    } finally { kiestNiveau = false; }
  };
  const doe = (id) => {
    if (kiestNiveau || opentInstellingen) return;
    if (id === 'doorgaan') { sluit(uitkomstVan(id)); return; }
    const dicht = items.find((x) => x.id === id && x.uit);
    if (dicht) { zegt(dicht.uit); return; } // #1610: grijze rij: alleen de reden
    if (id === 'samen') { sluit('samen'); return; } // de Serverbrowser volgt in askLaunchChoice (launchchoice.js); het savegame pas daarna (kiesSamenSpel)
    if (id === 'nieuw') {
      const plan = nieuwSpelPlan({ heeftSave: metSave || (aantal > 0 && !SG.isFreshStart()), vrijePlek: !!freeSlot(null) });
      if (plan.actie === 'vol') { zegt(plan.tekst); return; }
      kiesNiveau().then((verder) => {
        if (!verder) { zet(nu); return; }
        if (plan.actie === 'nieuwe-plek' && !startNewSlot()) { zegt('Er kon geen nieuwe plek worden gemaakt; je spellen zijn niet veranderd.'); zet(nu); return; }
        sluit('alleen');
      });
      return;
    }
    if (id === 'laden') {
      openSaveSlots({
        mode: 'start', solo: true, eyebrow: 'Hoofdmenu', titel: 'Opgeslagen spellen',
        onLoad: (n) => { const p = ladenPlan(n); if (p.actie === 'stay') markStay(null, p.n); sluit('alleen'); },
        onNew: () => kiesNiveau().then((verder) => { if (!verder) { zet(nu); return; } if ((metSave || (aantal > 0 && !SG.isFreshStart())) && !startNewSlot()) { zegt('Er kon geen nieuwe plek worden gemaakt; je spellen zijn niet veranderd.'); zet(nu); return; } sluit('alleen'); }),
        onClose: () => zet(nu),
      });
      return;
    }
    if (id === 'instellingen') {
      openSettings();
      return;
    }
    if (id === 'downloaden') { if (!openDownload()) zegt('Downloaden openen lukte niet.'); return; }
    if (id === 'melden') { if (!openMelding()) zegt('Melden openen lukte niet.'); return; }
    if (id === 'update') { if (!openUpdate()) zegt(UPDATE_TEKST.mislukt); return; }
    if (id === 'afsluiten' && DESKTOP_HM && DESKTOP_HM.quit) DESKTOP_HM.quit();
  };
  function onKey(e) {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    if (opentInstellingen) return; // Instellingen laadt nog
    if (kiestNiveau || isPauseMenuOpen() || document.getElementById('saveslots')) return; // de moeilijkheidskaart, Instellingen en Opgeslagen spellen hebben hun eigen toetsen
    if (e.key === 'Tab') {
      e.preventDefault();
      e.stopPropagation();
      const nxt = trapTabInCard([...knoppen, ...el.querySelectorAll('[data-dl-uitnodiging], [data-dl-sluit]')], document.activeElement, e.shiftKey);
      if (nxt) { if (knoppen.includes(nxt)) zet(knoppen.indexOf(nxt)); else nxt.focus(); }
      return;
    }
    if (e.target && e.target.closest && e.target.closest('[data-dl-uitnodiging], [data-dl-sluit]')) return; // de uitnodiging is een gewone knop: Enter en spatie doen de knop zelf
    const a = menuToets(e.key, nu, items);
    if (!a) { if (e.key === 'Escape' || e.key === 'Backspace') { e.preventDefault(); e.stopPropagation(); } return; }
    e.preventDefault();
    e.stopPropagation();
    if (e.repeat) return;
    if (a.focus != null) zet(a.focus); else if (a.kies) doe(a.kies);
  }
  window.addEventListener('keydown', onKey, true);
  el.addEventListener('click', (e) => { if (kiestNiveau || opentInstellingen) return; const b = e.target && e.target.closest ? e.target.closest('[data-hm]') : null; if (b) { zet(Number(b.dataset.i)); doe(b.dataset.hm); } });
  knoppen.forEach((b, i) => b.addEventListener('mouseenter', () => { if (!isPauseMenuOpen() && !kiestNiveau && !opentInstellingen) zet(i); }));
  // menu-meta 0.70: de versieopvraag (main.js) is pas ca. 6 s na de start klaar; komt er dan een nieuwe versie, dan komt de rij er achteraan bij
  // (geen nieuwe opbouw, de focus en de nummers van de andere rijen blijven). Een halve minuut kijken is genoeg: daarna is de opvraag klaar of mislukt.
  let updateTik = 0;
  const updatePoll = items.some((x) => x.id === 'update') ? 0 : setInterval(() => {
    const u = !open || open.el !== el ? null : updateRij(updateStand());
    if (u) {
      const rij = el.querySelector('.sp-meldrij');
      if (rij) {
        rij.insertAdjacentHTML('beforeend', kleinRijHtml(u, items.length));
        items.push(u);
        const b = rij.lastElementChild;
        knoppen.push(b);
        b.addEventListener('mouseenter', () => { if (!isPauseMenuOpen() && !kiestNiveau && !opentInstellingen) zet(knoppen.indexOf(b)); });
      }
    }
    if (u || !open || open.el !== el || ++updateTik >= 30) clearInterval(updatePoll);
  }, 1000);
  open = { promise, el };
  zet(Math.min(Math.max(nu, 0), knoppen.length - 1));
  return promise;
}

// Resolvet met true (akkoord, bewaard in gde-settings) of false (Terug naar de keuzekaart). Alleen na Samen zonder bewaarde toestemming.
export function openToestemming({ zet = undefined } = {}) {
  if (open) return open.promise;
  if (typeof document === 'undefined' || !document.body) return Promise.resolve(false);
  const terugFocus = bewaarFocus(); // de knop die de kaart opende krijgt de focus terug
  const el = backdrop();
  el.innerHTML = toestemmingHtml();
  bindWieUitklap(el);
  let klaar = () => {};
  const promise = new Promise((r) => { klaar = r; });
  const sluit = (ok) => {
    window.removeEventListener('keydown', onKey, true);
    open = null;
    try { el.remove(); } catch (e) { /* al weg */ }
    terugFocus();
    klaar(ok);
  };
  const vink = el.querySelector('.os-consent-vink');
  const fout = el.querySelector('.os-fout');
  const geef = () => {
    if (!vink.checked) { fout.hidden = false; vink.focus(); return; }
    geefToestemming(zet ? { zet } : {});
    sluit(true);
  };
  function onKey(e) {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    if (e.key === 'Tab') { // aria-modal: Tab blijft op de kaart
      const v = trapTabInCard([...el.querySelectorAll('.os-consent-vink, .os-info summary, .os-wie-uit summary, [data-geef], [data-terug]')], document.activeElement, e.shiftKey);
      if (v) { e.preventDefault(); e.stopPropagation(); v.focus(); }
      return;
    }
    if (e.key === 'Escape' || e.key === 'Backspace') {
      if (e.target && e.target.closest && e.target.closest('input[type="text"]')) return;
      e.preventDefault(); e.stopPropagation(); sluit(false);
      return;
    }
    // #1225 (hertest 24-11): Enter staat als toets in de knop Akkoord, dus Enter doet dat ook vanaf de schakelaar (een knop of Meer info doet zelf)
    if (e.key === 'Enter' && !e.repeat) {
      if (e.target && e.target.closest && e.target.closest('button, summary')) return;
      e.preventDefault(); e.stopPropagation(); geef();
    }
  }
  window.addEventListener('keydown', onKey, true);
  el.addEventListener('click', (e) => {
    const t = e.target && e.target.closest ? e.target.closest('[data-geef], [data-terug]') : null;
    if (!t) return;
    if (t.hasAttribute('data-terug')) sluit(false); else geef();
  });
  open = { promise, el, kind: 'toestemming' };
  vink.focus();
  return promise;
}

export function openUitnodiging(invite) {
  if (open || typeof document === 'undefined' || !document.body) return Promise.resolve(false);
  const el = backdrop();
  el.innerHTML = uitnodigingHtml(invite);
  const knoppen = [...el.querySelectorAll('[data-ja], [data-nee]')];
  let klaar = () => {};
  const promise = new Promise((r) => { klaar = r; });
  const sluit = (ja) => {
    window.removeEventListener('keydown', onKey, true);
    open = null;
    try { el.remove(); } catch (e) { /* al weg */ }
    klaar(ja);
  };
  function onKey(e) {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    if (e.key === 'Tab') { // aria-modal: Tab blijft op de kaart
      const v = trapTabInCard(knoppen, document.activeElement, e.shiftKey);
      if (v) { e.preventDefault(); e.stopPropagation(); v.focus(); }
    } else if (e.key === 'Escape' || e.key === 'Backspace') { e.preventDefault(); e.stopPropagation(); sluit(false); }
  }
  window.addEventListener('keydown', onKey, true);
  el.addEventListener('click', (e) => {
    const b = e.target && e.target.closest ? e.target.closest('[data-ja], [data-nee]') : null;
    if (b) sluit(b.hasAttribute('data-ja'));
  });
  open = { promise, el, kind: 'uitnodiging' };
  knoppen[knoppen.length - 1].focus(); // de focus staat op nee: een Enter die nog onderweg was verbindt niet
  return promise;
}

// De kaarten die bij een nieuw spel horen (moeilijkheid, startwoning). Geeft false als de speler met Escape of B terugging.
// Dezelfde twee kaarten als bij Nieuw spel in het hoofdmenu: ook wie Samen een nieuw spel begint kiest zijn niveau (hertest 19-12).
async function nieuwSpelKaarten(moeilijkheid) {
  if (moeilijkheid) {
    try { const D = await import('./difficultyui.js'); if ((await D.askDifficultyInMenu({ plan: moeilijkheid })) === false) return false; } catch (e) { console.warn('moeilijkheid bij Samen spelen', e); }
  }
  try { const K = await import('./startwoningui.js'); return (await K.openStartwoningKaart({ overMenu: true })) !== null; } catch (e) { console.warn('startwoning bij Samen spelen', e); return true; }
}

// Samen spelen, stap 2 (docs/COOP-LOBBY-FLOW.md): Kies savegame, pas NA het kiezen van Hosten of Aansluiten in de Serverbrowser.
// Wie host kiest de wereld waarin de anderen meespelen; wie aansluit kiest zijn eigen spel (of begint een nieuw spel) voor zijn eigen geld en voortgang
// (#429). Nooit een overschrijving: Nieuw spel neemt een vrije plek. Resolvet true (de plek staat vast) of false (Terug: de Serverbrowser blijft).
export async function kiesSamenSpel(rol, keuze = null, { moeilijkheid = null } = {}) {
  if (typeof document === 'undefined' || !document.body) return true;
  const [SG, S, UI] = await Promise.all([import('./savegame.js'), import('./saveslots.js'), import('./saveslotsui.js')]);
  const { listSlots, freeSlot, markStay } = S;
  try { SG.ensureLatestSlot(); } catch (e) { devWarn('launchchoiceui', e); } // geen opslag: dan is er niets te kiezen
  const aantal = (() => { try { return listSlots(null).length; } catch (e) { return 0; } })();
  const plan = samenKeuzePlan({ aantal, rol });
  const hint = keuze ? savegameHint(keuze) : plan.hint;
  const gekozen = async (k) => {
    // staat er al een verse plek klaar (Nieuw spel gekozen, daarna Terug), dan komt er geen tweede bij
    const heeft = aantal > 0 && !SG.isFreshStart();
    const g = samenGekozen(k, { heeftSave: heeft, vrijePlek: !!freeSlot(null) });
    if (g.actie === 'vol') { menuMelding(g.tekst); return false; }
    if (g.soort === 'nieuw' && !(await nieuwSpelKaarten(moeilijkheid))) return false;
    if (g.actie === 'nieuwe-plek' && !SG.startNewSlot()) { menuMelding('Er kon geen nieuwe plek worden gemaakt; je spellen zijn niet veranderd.'); return false; }
    if (g.soort === 'plek') { S.clearFresh(null); markStay(null, g.n); } // een bestaand spel blijft de plek
    return g.soort !== 'geen';
  };
  if (plan.actie === 'nieuw') return gekozen('nieuw'); // zonder enig opgeslagen spel valt er niets te kiezen
  return new Promise((klaar) => {
    UI.openSaveSlots({
      mode: 'start', pick: true, nieuwEerst: true, eyebrow: plan.eyebrow, titel: plan.titel, hint, loadLabel: plan.loadLabel,
      onPick: (n) => { gekozen(n).then(klaar); },
      onNew: () => { gekozen('nieuw').then(klaar); },
      onClose: () => klaar(false),
    });
  });
}

// De poort voor alles wat met Samen spelen begint buiten de keuzekaart (het hoofdmenu, het paneel in het pauzemenu): is er nog
// geen naam, dan de kaart met naam en akkoord; is alleen het akkoord weg, dan alleen de toestemmingskaart. Resolvet true als de
// speler klaar is (of al klaar was), false bij Terug. Wie al een naam en akkoord heeft ziet niets.
export async function ensureSamenProfile() {
  const s = () => getSettings();
  if (moetNaamVragen(s())) { if (!(await openOnlineStart({ terug: true }))) return false; }
  if (moetToestemmingVragen(s())) { if (!(await openToestemming())) return false; }
  return !moetNaamVragen(s()) && !moetToestemmingVragen(s());
}
