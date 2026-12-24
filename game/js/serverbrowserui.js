// Samen spelen: het scherm Serverbrowser (docs/COOP-LOBBY-FLOW.md, regels in serverbrowser.js). Eén scherm vanuit het hoofdmenu: links de lijst
// met openbare sessies (ververst vanzelf, met Vernieuwen), rechts Hosten (standaard privé) en Aansluiten met een code. Resolvet met een keuze
// { soort: 'host' | 'code' | 'lijst', ... } of null (Terug). Daarna volgt pas Kies savegame. Toetsenbord, muis en controller (de pijlen en A/B komen
// als toetsen binnen, zoals bij de rest van het menu). Ontwerpsysteem: ds-z-knop en de .sb-regels in samenspelen.css; de vorm van versie 2
// (blad onderin, Hosten en Code als tegels met een teken, de lijst rechts) staat in startscreen.css.
import { createBrowser, reduceBrowser, lijstOverzicht, browserToets, TEKST } from './serverbrowser.js';
import { INVOER_MAX } from './lobby.js';
import { startLijstBron } from './serverbrowserbron.js';
import { escapeHtml as esc } from './htmlescape.js';
import { icoon } from './icons.js';
import { leeftijdTekst, wereldTekst } from './net/serverlijst.js';
import { MIN_MAX, ABS_MAX } from './coopplayers.js';
import { VERSION } from './version.js';
import { devWarn } from './devwarn.js';
import { isOskOpen } from './onscreenkeyboard.js';

let rootEl = null;
// #1709: een melding die de Serverbrowser bij het volgende openen toont (de host viel weg of stopte tijdens het laden: je komt hier terug)
let wachtMelding = '';
export const zetServerbrowserMelding = (tekst) => { wachtMelding = String(tekst || '').slice(0, 200); };
export const isServerbrowserOpen = () => !!rootEl;

// env: { maakSignaler(), verborgen, rtc, direct, naam } (testnaad en de echte brokers uit main.js); opts: { voorkeur: laatst gebruikte keuze }
export function openServerbrowser(env = {}) {
  if (rootEl) return Promise.resolve(null);
  return new Promise((klaar) => {
    let s = createBrowser({ rtc: env.rtc, direct: env.direct, naam: env.naam });
    const lastFocus = document.activeElement;
    rootEl = document.createElement('div');
    rootEl.id = 'serverbrowser';
    rootEl.className = 'gm gm-zeef sb-wrap';
    rootEl.setAttribute('role', 'dialog');
    rootEl.setAttribute('aria-modal', 'true');
    rootEl.setAttribute('aria-labelledby', 'sb-titel');
    const opties = [];
    for (let n = MIN_MAX; n <= ABS_MAX; n++) opties.push(n);
    rootEl.innerHTML = `<section class="sb-vel">` +
      `<header class="sb-kop"><span class="sb-eyebrow">${esc(TEKST.eyebrow)}</span><h1 id="sb-titel">${esc(TEKST.titel)}</h1><p>${esc(TEKST.uitleg)}</p></header>` +
      `<div class="sb-kolommen">` +
      `<div class="sb-rechts">` +
      `<section class="sb-kaart" aria-label="${esc(TEKST.hostenKop)}"><span class="sb-teken">${icoon('slot_open')}</span><h2>${esc(TEKST.hostenKop)}</h2>` +
      `<label class="sb-label">${esc(TEKST.naamLabel)}<input type="text" class="sb-veld" data-veld="host-naam" data-osk="naam" maxlength="24" autocomplete="off" value="${esc(s.host.naam)}"></label>` +
      `<label class="sb-vink"><input type="checkbox" data-veld="host-openbaar"> <span>${esc(TEKST.openbaarLabel)}</span></label><p class="sb-hulp">${esc(TEKST.openbaarHulp)}</p>` +
      `<label class="sb-label">${esc(TEKST.limietLabel)}<select class="sb-veld" data-veld="host-max">${opties.map((n) => `<option value="${n}"${n === s.host.max ? ' selected' : ''}>${n}</option>`).join('')}</select></label>` +
      `<p class="sb-melding" role="alert" data-sb-hostfout></p><button type="button" class="ds-z-knop" data-act="host">${esc(TEKST.hostenKnop)}</button></section>` +
      `<section class="sb-kaart" aria-label="${esc(TEKST.codeKop)}"><span class="sb-teken">${icoon('sleutel')}</span><h2>${esc(TEKST.codeKop)}</h2>` +
      `<label class="sb-label">${esc(TEKST.codeLabel)}<input type="text" class="sb-veld" data-veld="code" data-osk="tekst" placeholder="${esc(TEKST.codePlaats)}" autocomplete="off" spellcheck="false" maxlength="${INVOER_MAX}"></label>` +
      `<p class="sb-melding" role="alert" data-sb-codefout></p><button type="button" class="ds-z-knop ds-z-knop--secundair" data-act="code">${esc(TEKST.codeKnop)}</button></section>` +
      `</div>` +
      `<section class="sb-lijst" aria-label="${esc(TEKST.lijstKop)}"><div class="sb-lijstkop"><h2>${esc(TEKST.lijstKop)}</h2>` +
      `<button type="button" class="ds-z-knop ds-z-knop--secundair sb-klein" data-act="ververs">${esc(TEKST.vernieuw)}</button></div>` +
      `<input type="search" class="sb-veld" data-veld="zoek" data-osk="zoek" aria-label="${esc(TEKST.zoekLabel)}" placeholder="${esc(TEKST.zoekLabel)}" autocomplete="off" maxlength="40">` +
      `<p class="sb-telling" data-sb-telling hidden></p>` +
      `<div class="sb-waarschuwing" role="status" data-sb-waarschuwing hidden></div>` +
      `<p class="sb-status" role="status" data-sb-status></p>` +
      `<div class="sb-leeg" role="status" data-sb-leeg hidden></div>` +
      `<ul class="sb-rijen" data-sb-rijen></ul><p class="sb-melding" role="alert" data-sb-fout></p></section>` +
      `</div>` +
      `<footer class="sb-voet"><button type="button" class="ds-z-knop ds-z-knop--ghost" data-act="terug">${esc(TEKST.terug)}</button><span class="sb-vernieuwd" data-sb-vernieuwd></span></footer></section>`;
    document.body.appendChild(rootEl);
    const q = (sel) => rootEl.querySelector(sel);
    if (wachtMelding) { q('[data-sb-fout]').textContent = wachtMelding; wachtMelding = ''; }
    let vorigeLeeg = '', vorigeWaarschuwing = '';
    const teken = () => {
      const ov = lijstOverzicht(s);
      const lijst = ov.rijen;
      const telling = q('[data-sb-telling]');
      if (ov.filterActief && ov.totaal > 0) {
        telling.textContent = TEKST.aantalTreffers(ov.aantal, ov.totaal);
        telling.hidden = false;
      } else {
        telling.textContent = '';
        telling.hidden = true;
      }
      const waarschuwing = q('[data-sb-waarschuwing]');
      const wKey = ov.verouderd ? 'verouderd' : (ov.totaal > 0 && ov.herverbinden ? 'herverbinden' : '');
      if (wKey !== vorigeWaarschuwing) {
        vorigeWaarschuwing = wKey;
        if (wKey === 'verouderd') {
          waarschuwing.innerHTML = `<p class="sb-waarschuwing__tekst">${esc(TEKST.verouderd)}</p>` +
            `<button type="button" class="ds-z-knop ds-z-knop--secundair sb-klein" data-act="opnieuw">${esc(TEKST.opnieuw)}</button>`;
        } else if (wKey === 'herverbinden') {
          waarschuwing.innerHTML = `<p class="sb-waarschuwing__tekst">${esc(TEKST.verouderdHerverbinden)}</p>`;
        } else {
          waarschuwing.innerHTML = '';
        }
      }
      waarschuwing.hidden = !wKey;
      const status = q('[data-sb-status]');
      status.textContent = ov.status === 'laden' ? TEKST.laden : ov.status === 'herverbinden' ? TEKST.herverbinden : ov.status === 'leeg' ? TEKST.leeg : '';
      status.dataset.staat = ov.status || '';
      status.hidden = !status.textContent;
      const leeg = q('[data-sb-leeg]');
      const lKey = ov.status === 'geen-treffers' ? `geen-treffers:${ov.totaal}` : ov.status === 'offline' ? 'offline' : '';
      if (lKey !== vorigeLeeg) {
        vorigeLeeg = lKey;
        if (ov.status === 'geen-treffers') {
          leeg.innerHTML = `<span class="sb-leeg__ic">${icoon('zoek', { maat: 'xl' })}</span>` +
            `<h3 class="sb-leeg__kop">${esc(TEKST.geenTreffersKop)}</h3>` +
            `<p class="sb-leeg__tekst">${esc(TEKST.geenTreffers(ov.totaal))}</p>` +
            `<button type="button" class="ds-z-knop ds-z-knop--secundair sb-leeg__knop" data-act="zoek-wis">${esc(TEKST.filterWissen)}</button>`;
        } else if (ov.status === 'offline') {
          leeg.innerHTML = `<span class="sb-leeg__ic">${icoon('wifi_uit', { maat: 'xl' })}</span>` +
            `<h3 class="sb-leeg__kop">${esc(TEKST.offlineKop)}</h3>` +
            `<p class="sb-leeg__tekst">${esc(TEKST.offline)}</p>` +
            `<button type="button" class="ds-z-knop ds-z-knop--secundair sb-leeg__knop" data-act="opnieuw">${esc(TEKST.opnieuw)}</button>`;
        } else {
          leeg.innerHTML = '';
        }
      }
      leeg.hidden = !lKey;
      const ul = q('[data-sb-rijen]'), heeftFocus = ul.contains(document.activeElement) ? document.activeElement.dataset.id : null;
      ul.hidden = lijst.length === 0;
      ul.innerHTML = lijst.map((r) => {
        const wereld = wereldTekst(r.niveau);
        const dim = !r.kan, tag = r.vol ? TEKST.vol : r.anders ? TEKST.anders : TEKST.sluitAan;
        return `<li><button type="button" class="ds-z-knop ds-z-knop--secundair sb-rij${dim ? ' sb-rij--uit' : ''}" data-act="rij" data-id="${esc(r.id)}"${dim ? ' aria-disabled="true"' : ''}>` +
          `<span class="sb-rij__naam">${esc(r.naam)}</span><span class="sb-rij__meta"><span class="sm-plekken" role="img" aria-label="${r.spelers} van ${r.max} spelers">${Array.from({ length: Math.min(r.max, 12) }, (_, i) => `<i${i < r.spelers ? ' class="is-vol"' : ''}></i>`).join('')}</span> v${esc(r.versie)}${wereld ? ' · ' + esc(wereld) : ''} · ${esc(leeftijdTekst(r.ouderdom))}</span><span class="sb-rij__act">${esc(tag)}</span></button></li>`;
      }).join('');
      if (heeftFocus) { const b = ul.querySelector(`[data-id="${CSS.escape(heeftFocus)}"]`); if (b) b.focus({ preventScroll: true }); }
      q('[data-sb-fout]').textContent = s.fout;
      q('[data-sb-hostfout]').textContent = s.hostFout;
      q('[data-sb-codefout]').textContent = s.codeFout;
      q('[data-sb-vernieuwd]').textContent = s.vernieuwdOp ? TEKST.vernieuwd(Math.max(0, Math.round((Date.now() - s.vernieuwdOp) / 1000))) : '';
    };
    const bron = env.maakSignaler ? startLijstBron({ maakSignaler: env.maakSignaler, versie: VERSION, verborgen: env.verborgen || [] }, (stand) => { s = reduceBrowser(s, { t: 'lijst', ...stand }); teken(); }) : null;
    const sluit = (uitkomst) => {
      window.removeEventListener('keydown', onKey, true);
      if (bron) bron.stop();
      rootEl.remove(); rootEl = null;
      try { if (lastFocus && lastFocus.focus) lastFocus.focus(); } catch (e) { devWarn('serverbrowserui', e); }
      klaar(uitkomst);
    };
    const doe = (ev) => { s = reduceBrowser(s, ev); teken(); if (s.keuze) sluit(s.keuze); else if (s.terug) sluit(null); };
    const act = (a, el) => {
      if (a === 'ververs' || a === 'opnieuw') { if (bron) bron.ververs(); }
      else if (a === 'zoek-wis') { const z = q('[data-veld="zoek"]'); if (z) z.value = ''; doe({ t: 'zoek-wis' }); if (z) z.focus(); }
      else if (a === 'host') doe({ t: 'host-ga' });
      else if (a === 'code') doe({ t: 'code-ga' });
      else if (a === 'terug') doe({ t: 'terug' });
      else if (a === 'rij') doe({ t: 'rij-kies', id: el.dataset.id });
    };
    rootEl.addEventListener('click', (e) => { const b = e.target.closest && e.target.closest('[data-act]'); if (b) act(b.dataset.act, b); });
    rootEl.addEventListener('input', (e) => {
      const v = e.target && e.target.dataset && e.target.dataset.veld; if (!v) return;
      if (v === 'zoek') doe({ t: 'zoek', tekst: e.target.value });
      else if (v === 'code') { s = reduceBrowser(s, { t: 'code-typ', tekst: e.target.value }); q('[data-sb-codefout]').textContent = ''; }
      else if (v === 'host-naam') { s = reduceBrowser(s, { t: 'host-naam', tekst: e.target.value }); q('[data-sb-hostfout]').textContent = ''; }
    });
    rootEl.addEventListener('change', (e) => {
      const v = e.target && e.target.dataset && e.target.dataset.veld;
      if (v === 'host-openbaar') s = reduceBrowser(s, { t: 'host-openbaar', aan: !!e.target.checked });
      else if (v === 'host-max') s = reduceBrowser(s, { t: 'host-max', n: Number(e.target.value) });
    });
    const ring = () => [...rootEl.querySelectorAll('[data-veld="zoek"], [data-act="ververs"], [data-act="opnieuw"], [data-act="zoek-wis"], .sb-rij, [data-veld="host-naam"], [data-veld="host-openbaar"], [data-veld="host-max"], [data-act="host"], [data-veld="code"], [data-act="code"], [data-act="terug"]')].filter((el) => !el.closest('[hidden]'));
    function onKey(e) {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.__gde && isOskOpen()) return; // B erases a letter on the on-screen keyboard and must not close the list under it
      const veld = e.target && e.target.tagName && /^(INPUT|SELECT|TEXTAREA)$/.test(e.target.tagName) && e.target.type !== 'checkbox';
      const t = browserToets(e.key, { inVeld: !!veld });
      if (t && t.terug) { e.preventDefault(); e.stopPropagation(); doe({ t: 'terug' }); return; }
      if (t && t.ververs) { e.preventDefault(); e.stopPropagation(); act('ververs'); return; }
      const alle = ring(), i = alle.indexOf(document.activeElement);
      const stap = e.key === 'Tab' ? (e.shiftKey ? -1 : 1) : e.key === 'ArrowDown' ? 1 : e.key === 'ArrowUp' ? -1 : 0;
      if (stap && !(e.target && e.target.tagName === 'SELECT' && e.key !== 'Tab')) {
        e.preventDefault(); e.stopPropagation();
        if (alle.length) alle[i < 0 ? 0 : (i + stap + alle.length) % alle.length].focus();
        return;
      }
      if (e.key === 'Enter' && veld) { // Enter in een veld doet de knop van zijn kaart
        const v = e.target.dataset.veld;
        if (v === 'code') { e.preventDefault(); e.stopPropagation(); act('code'); } else if (v === 'host-naam') { e.preventDefault(); e.stopPropagation(); act('host'); }
        return;
      }
      e.stopPropagation(); // Enter en spatie klikken de knop zelf; houd de toetsen weg van het menu eronder
    }
    window.addEventListener('keydown', onKey, true);
    teken();
    // not the search field: on a controller that would open the on-screen keyboard over the page at once
    (q('.sb-rij') || q('[data-act="ververs"]')).focus();
  });
}

