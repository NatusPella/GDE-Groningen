// De schermen van de voetbalstart (29-11): de wedstrijdkaart, de lijst Aanpassen, de keuzeschermen en de uitleg van de besturing, plus het grote aftellen.
// De HTML komt uit pure functies (scripts/football_kickoff_test.mjs); wat een druk doet staat in footballkickoffflow.js. Alleen ds-tokens en .ds-z-componenten
// (footballkickoff.css). Toetsplaatjes zijn {TOKEN}s: keycap.js maakt er een toets van en glyphs.js zet er op een controller zijn knop voor in (data-pad-ctx
// zegt in welke situatie: de hulpbalk hoort bij het keuzescherm ('minigame'), de uitleg bij de wedstrijd ('voetbal')).
import { keyTextHtml } from './keycap.js';
import { uitlegModel, uitlegHtml } from './uitleg.js';
import { escapeHtml as esc } from './htmlescape.js';
import { stap, nieuweFlow, kaartModel, aanpasModel, keuzeModel, uitlegKaartModel, pasKeuzeToe, cursorLijst, cursorStart, toetsNaarActie, actieVan, TOETSEN } from './footballkickoffflow.js';

const STARTSITUATIE = 'minigame';   // de besturing van het pad zolang het keuzescherm open staat (w.minigameUntil)

// De hulpbalk onderin: de drie dingen die altijd werken, in woorden en met de toets van dit moment.
export function hulpbalkHtml(stapNaam) {
  const regels = stapNaam === 'kaart' ? '{SPATIE} Aftrap · {E} Uitleg · {BACKSPACE} Terug'
    : stapNaam === 'uitleg' ? '{SPATIE} Verder · {BACKSPACE} Terug'
      : '{SPATIE} Kiezen · {BACKSPACE} Terug';
  return `<p class="vbs-hulp" data-pad-ctx="${STARTSITUATIE}">${keyTextHtml(regels)}</p>`;
}

const cur = (id, cursorId) => (id === cursorId ? ' aria-current="true" data-cursor="1"' : '');
const knop = (k, cursorId) => `<button type="button" class="ds-z-knop${k.primair ? '' : ' ds-z-knop--secundair'} vbs-knop${k.id === 'uitleg' ? ' vbs-knop--uitleg' : ''}" data-id="${esc(k.id)}"${cur(k.id, cursorId)}>${esc(k.label)}</button>`;
const knoppen = (lijst, cursorId) => `<div class="vbs-knoppen">${lijst.map((k) => knop(k, cursorId)).join('')}</div>`;
const kop = (m) => `<header class="vbs-kop"><span class="vbs-eyebrow">${esc(m.eyebrow || '')}</span><h2 class="vbs-titel" id="vbs-titel">${esc(m.titel)}</h2></header>`;

// Een teamnaam met zijn kleur als blokje (de kleur is nooit het enige: de naam staat erbij).
const team = (t) => `<span class="vbs-team"><i class="vbs-kleur" style="background:${esc(t.kleur || 'transparent')}" aria-hidden="true"></i><b>${esc(t.naam)}</b></span>`;

export function schermHtml(m, cursorId = null) {
  if (!m) return '';
  let body = '';
  if (m.stap === 'kaart') {
    body = `<div class="vbs-duel" role="group" aria-label="${esc(m.thuis.naam)} tegen ${esc(m.uit.naam)}">${team(m.thuis)}<span class="vbs-tegen">tegen</span>${team(m.uit)}</div>` +
      `<p class="vbs-wat">${esc(m.wat)}</p><p class="vbs-samen">${esc(m.samenvatting)}</p>` +
      `<dl class="vbs-regels">${m.regels.map((r) => `<div><dt>${esc(r.label)}</dt><dd>${esc(r.waarde)}</dd></div>`).join('')}</dl>` +
      (m.notitie ? `<p class="vbs-notitie">${esc(m.notitie)}</p>` : '') + knoppen(m.knoppen, cursorId);
  } else if (m.stap === 'aanpassen') {
    body = `<p class="vbs-vraag">${esc(m.vraag)}</p><ul class="vbs-lijst">${m.rijen.map((r) => { const id = 'rij:' + r.stap; return `<li><button type="button" class="ds-z-knop ds-z-knop--secundair vbs-rij" data-id="${esc(id)}"${cur(id, cursorId)}><span class="vbs-rij__l">${esc(r.label)}</span><span class="vbs-rij__w">${esc(r.waarde)}</span></button></li>`; }).join('')}</ul>` + knoppen(m.knoppen, cursorId);
  } else if (m.stap === 'uitleg') {
    const um = uitlegModel(m.regels, { controller: 'voetbal', id: 'voetbal' });
    body = `<p class="vbs-vraag">${esc(m.vraag)}</p><div class="vbs-uitleg" data-pad-ctx="voetbal">${uitlegHtml(um, { titel: false })}</div>` + knoppen(m.knoppen, cursorId);
  } else if (m.opties) {
    body = `<p class="vbs-vraag">${esc(m.vraag)}</p><ul class="vbs-lijst" role="radiogroup" aria-label="${esc(m.titel)}">${m.opties.map((o, i) => { const id = 'optie:' + i; return `<li><button type="button" role="radio" aria-checked="${o.actief ? 'true' : 'false'}" class="ds-z-knop ds-z-knop--secundair vbs-optie${o.actief ? ' vbs-optie--nu' : ''}" data-id="${id}"${cur(id, cursorId)}><span class="vbs-optie__l">${esc(o.label)}${o.actief ? '<small class="vbs-nu">nu</small>' : ''}</span>${o.uitleg ? `<span class="vbs-optie__u">${esc(o.uitleg)}</span>` : ''}</button></li>`; }).join('')}</ul>` + knoppen(m.knoppen, cursorId);
  }
  return `<div class="vbs-kaart ds-z-kaart ds-z-kaart--recht" data-stap="${esc(m.stap)}">${kop(m)}<div class="vbs-body">${body}</div>${hulpbalkHtml(m.stap)}</div>`;
}

// Het grote aftellen: 3, 2, 1 en "Aftrap!". Een eigen laagje boven de wereld; zonder document (node) doet het niets.
export function aftelHtml(stand) {
  if (!stand || !stand.soort || stand.soort === 'opstelling') return '';
  if (stand.soort === 'aftrap') return '<span class="vbs-tel vbs-tel--aftrap" role="status">Aftrap!</span>';
  return `<span class="vbs-tel" role="status" aria-label="Nog ${stand.getal} seconde${stand.getal === 1 ? '' : 'n'} tot de aftrap">${stand.getal}</span>`;
}
export function makeCountdown() {
  if (typeof document === 'undefined') return { zet() {}, weg() {} };
  const root = document.createElement('div');
  root.className = 'vbs-aftellen';
  root.setAttribute('aria-live', 'assertive');
  (document.getElementById('hud') || document.body).appendChild(root);
  let laatst = null;
  return {
    zet(stand) { const h = aftelHtml(stand); if (h === laatst) return; laatst = h; root.innerHTML = h; },
    weg() { root.remove(); },
  };
}

// De flow in beeld. hooks: { lees(): { v, tv }, schrijf(v, tv), context(v): { thuis, uit, ronde, moeilijkheid, record, tessa }, uitleg: [..] (de regels van de uitleg),
//   uitlegGezien(): bool, zetUitlegGezien(), start(), kijk(), sluit() }. De aanroeper geeft de toetsen via tik(input); klikken en tikken lopen via de knoppen zelf.
export function maakStartUi(hooks) {
  let flow = nieuweFlow({ uitlegGezien: hooks.uitlegGezien() });
  let { v, tv } = hooks.lees();
  let cursor = 0, el = null, open = true, sinds = 0;
  const modelVan = () => {
    const s = flow.stap;
    if (s === 'kaart') return kaartModel(v, hooks.context(v));
    if (s === 'aanpassen') return aanpasModel(v, tv);
    if (s === 'uitleg') return uitlegKaartModel(hooks.uitleg, flow.uitlegAuto);
    return keuzeModel(s, v, tv);
  };
  const teken = (nieuw = false) => {
    const m = modelVan();
    if (nieuw) cursor = cursorStart(flow.stap, m);
    const lijst = cursorLijst(flow.stap, m);
    cursor = Math.max(0, Math.min(lijst.length - 1, cursor));
    if (typeof document !== 'undefined' && el) {
      el.innerHTML = schermHtml(m, lijst[cursor]);
      const t = el.querySelector('#vbs-titel');
      if (t) el.setAttribute('aria-label', t.textContent);
    }
  };
  const doe = (actie) => {
    const m = modelVan();
    if (actie.t === 'kies') {
      const o = m.opties && m.opties[actie.id];
      if (!o) return;
      const r = pasKeuzeToe(flow.stap, o.id, v, tv);
      v = r.v; tv = r.tv; hooks.schrijf(v, tv);
    }
    const voor = flow.stap;
    flow = stap(flow, actie);
    if (flow.uitlegGezien && !hooks.uitlegGezien()) hooks.zetUitlegGezien();
    if (flow.stap === 'uitleg' && voor !== 'uitleg') hooks.zetUitlegGezien();
    if (flow.uit === 'start') { sluitDom(); hooks.start(); return; }
    if (flow.uit === 'kijk') { sluitDom(); hooks.kijk(); return; }
    if (flow.uit === 'sluit') { sluitDom(); hooks.sluit(); return; }
    teken(true);
  };
  const sluitDom = () => { open = false; if (el) { el.remove(); el = null; } };
  if (typeof document !== 'undefined') {
    el = document.createElement('div');
    el.className = 'vbs';
    el.setAttribute('role', 'dialog');
    el.setAttribute('aria-modal', 'true');
    // een muisklik of tik op een knop; een klik uit een toets (detail 0) negeren we: die loopt via tik(), anders deed Spatie op een knop twee keer iets
    el.addEventListener('click', (e) => {
      const b = e.target.closest && e.target.closest('button[data-id]');
      if (!b || e.detail === 0 || !open) return;
      e.preventDefault();
      const actie = actieVan(b.dataset.id);
      if (actie) doe(actie);
    });
    el.addEventListener('pointerover', (e) => {
      const b = e.target.closest && e.target.closest('button[data-id]');
      if (!b || !open) return;
      const i = cursorLijst(flow.stap, modelVan()).indexOf(b.dataset.id);
      if (i >= 0 && i !== cursor) { cursor = i; el.querySelectorAll('[data-cursor]').forEach((x) => { x.removeAttribute('data-cursor'); x.removeAttribute('aria-current'); }); b.setAttribute('data-cursor', '1'); b.setAttribute('aria-current', 'true'); }
    });
    (document.getElementById('hud') || document.body).appendChild(el);
  }
  teken(true);
  return {
    get open() { return open; },
    get stap() { return flow.stap; },
    // één frame: de toetsen van de speler. De eerste 0,35 seconde telt niets (de E die de kaart opende).
    tik(input, dt = 0.016) {
      sinds += dt;
      if (!open || sinds < 0.35) return;
      for (const k of TOETSEN) {
        if (!input.wasPressed(k)) continue;
        input.consume(k);
        const r = toetsNaarActie(flow.stap, modelVan(), cursor, k);
        if (!r) continue;
        if (r.cursor != null) { cursor = r.cursor; teken(false); } else if (r.actie) doe(r.actie);
        return;
      }
    },
    weg() { sluitDom(); },
  };
}
