// Het acties-wiel op het scherm (22-11): tekent de stand van actionradial.js. Alleen DOM; de regels staan in actionradial.js en controls.js (getest).
// De onderdelen staan op een cirkel, bovenaan begint de eerste, zoals de stick ze kiest. De gekozen heeft de DS3-focusring; een klik
// met de muis kiest ook. Onderin staan de toetsen in de knop-stijl (glyphHtml): A kiest, B sluit, LB en RB bladeren. Niet in beeld bekeken.
import { glyphHtml } from './keycap.js';
import { onRadialChange, radialPick, radialIsOpen, radialStep, radialChoose, closeRadial, radialAim, radialModel } from './actionradial.js';
import { wheelHtml, wheelCenterHtml } from './radiowielview.js';
import { MOUSE_DEAD, wheelPointerStep } from './radiowiel.js';
import { icoon } from './icons.js';
import { escapeHtml as esc } from './htmlescape.js';
import { openModal } from './modaldialog.js';


const CSS = `
#pad-wiel { position: fixed; left: 50%; bottom: 96px; transform: translateX(-50%); z-index: 730; box-sizing: border-box; width: min(440px, 94vw); padding: var(--ds-s-4); background: var(--ds-zeef-bg); color: var(--ds-zeef-tx); border: var(--ds-lijn-zeef) solid var(--ds-c-ink-inkt); border-radius: var(--ds-r); box-shadow: var(--ds-schaduw-hard); font-family: var(--ds-font-zeef-tekst); font-size: var(--ds-t-body); pointer-events: auto; }
#pad-wiel h3 { margin: 0 0 var(--ds-s-2); font-family: var(--ds-font-zeef-kop); font-weight: 800; font-size: var(--ds-t-subkop); letter-spacing: var(--ds-ls-label); text-align: center; }
#pad-wiel .pw-ring { position: relative; width: min(360px, 80vw); height: min(300px, 62vw); margin: 0 auto; }
#pad-wiel .pw-knop { position: absolute; transform: translate(-50%, -50%); min-width: 7.5em; min-height: var(--ds-doel-aanraken); padding: 0 var(--ds-s-3); border: var(--ds-lijn) solid var(--ds-c-ink-inkt); border-radius: var(--ds-r); background: transparent; color: inherit; font: inherit; cursor: pointer; }
#pad-wiel .pw-knop:hover, #pad-wiel .pw-knop.pw-sel { background: var(--ds-c-sel-vlak); border-color: var(--ds-c-ink-bord); }
#pad-wiel .pw-knop.pw-sel { outline: var(--ds-focus-dikte) solid var(--ds-zeef-tx); outline-offset: var(--ds-focus-afstand); }
#pad-wiel .pw-midden { position: absolute; left: 50%; top: 50%; transform: translate(-50%, -50%); font-size: var(--ds-t-hulp); text-align: center; max-width: 8em; }
#pad-wiel .pw-voet { margin-top: var(--ds-s-3); padding-top: var(--ds-s-2); border-top: var(--ds-lijn-dik) dashed var(--ds-c-ink-inkt); font-size: var(--ds-t-hulp); display: flex; flex-wrap: wrap; gap: var(--ds-s-3); justify-content: center; align-items: center; }
#pad-wiel .pw-lijst { display: flex; flex-direction: column; gap: var(--ds-s-1); margin: 0 auto; max-height: min(320px, 56vh); overflow-y: auto; }
#pad-wiel .pw-rij { display: flex; align-items: center; gap: var(--ds-s-3); min-height: var(--ds-doel-aanraken); padding: 0 var(--ds-s-3); border: var(--ds-lijn) solid var(--ds-c-ink-inkt); border-radius: var(--ds-r); background: transparent; color: inherit; font: inherit; text-align: left; cursor: pointer; }
#pad-wiel .pw-rij:hover, #pad-wiel .pw-rij.pw-sel { background: var(--ds-c-sel-vlak); border-color: var(--ds-c-ink-bord); }
#pad-wiel .pw-rij.pw-sel { outline: var(--ds-focus-dikte) solid var(--ds-zeef-tx); outline-offset: var(--ds-focus-afstand); }
#pad-wiel .pw-rij.pw-actief { font-weight: 800; }
#pad-wiel .pw-rij.pw-uit { opacity: 0.55; cursor: default; }
#pad-wiel .pw-rij .pw-naam { flex: 1; }
#pad-wiel .pw-rij .pw-sub { font-size: var(--ds-t-hulp); }
/* het radiowiel (30-11): een cirkel over het spel, het spel loopt door. Vakken zijn SVG-groepen, het midden een div.
   Kwaliteitsronde 0.70 (F3q): de wereld erachter dimt (een vlak inktfilter, geen glas: DS3) en vertraagt (radio.js, radiocard.js wheelSlowStep), het wiel stempelt open,
   elk vak draagt het beeldmerk van zijn zender en het gekozen vak schuift naar buiten. Beweging beperken: de --ds-m-tijden zijn 0. */
#radio-wiel { position: fixed; inset: 0; z-index: 730; display: grid; place-items: center; color: var(--ds-zeef-tx); font-family: var(--ds-font-zeef-tekst); pointer-events: auto; user-select: none; -webkit-user-select: none; touch-action: none;
  background: color-mix(in srgb, var(--ds-c-ink-inkt) 45%, transparent);
  opacity: 0; transition: opacity var(--ds-m-lang) var(--ds-m-uit); }
#radio-wiel.rw-open { opacity: 1; }
/* F4o: het wiel dat wegvervaagt vangt geen tik meer (het lag nog ~0,3 s over het scherm en at de volgende tik op Meer of een knop) */
#radio-wiel:not(.rw-open) { pointer-events: none; }
/* F4o: op een aanraakscherm zegt de regel onder het wiel wat de vinger doet, niet welke toets */
#radio-wiel .rw-tik { display: none; }
html.touch-device #radio-wiel .rw-toets { display: none; }
html.touch-device #radio-wiel .rw-tik { display: inline; }
#radio-wiel .rw-col { display: flex; flex-direction: column; align-items: center; gap: var(--ds-s-3); }
#radio-wiel .rw-wrap { position: relative; width: min(600px, 86vh, 94vw); aspect-ratio: 1; transform: scale(0.88) rotate(-8deg); transition: transform var(--ds-m-lang) var(--ds-m-stempel); }
#radio-wiel.rw-open .rw-wrap { transform: none; }
#radio-wiel .rw-svg { width: 100%; height: 100%; display: block; overflow: visible; }
#radio-wiel .rw-vak { cursor: pointer; color: var(--ds-zeef-tx); transition: transform var(--ds-m-midden) var(--ds-m-uit); }
#radio-wiel .rw-vak > path { fill: var(--ds-zeef-bg); stroke: var(--ds-c-ink-inkt); stroke-width: 3; transition: fill var(--ds-m-midden) var(--ds-m-uit); }
#radio-wiel .rw-vak.rw-actief > path { fill: var(--ds-c-ink-papier); stroke-width: 5; }
#radio-wiel .rw-vak.rw-sel { transform: translate(var(--dx, 0px), var(--dy, 0px)); color: var(--ds-c-ink-inkt); }
#radio-wiel .rw-vak.rw-sel > path { fill: var(--ds-c-ink-geel); stroke-width: 5; }
#radio-wiel .rw-vak:hover > path { fill: var(--ds-c-sel-vlak); }
#radio-wiel .rw-vak.rw-sel:hover > path { fill: var(--ds-c-ink-geel); }
#radio-wiel .rw-naam { fill: currentColor; font-family: var(--ds-font-zeef-kop); font-weight: 800; pointer-events: none; }
#radio-wiel .rw-freq { fill: currentColor; font-size: 13px; opacity: 0.8; pointer-events: none; }
#radio-wiel .rw-ic { pointer-events: none; transform-box: fill-box; transform-origin: center; transition: transform var(--ds-m-midden) var(--ds-m-stempel); }
#radio-wiel .rw-vak.rw-sel .rw-ic { transform: scale(1.16); }
#radio-wiel .rw-vak.rw-uit:not(.rw-sel) .rw-ic { opacity: 0.75; }
#radio-wiel .rw-speelt rect { fill: var(--ds-c-ink-bord); transform-box: fill-box; transform-origin: bottom; animation: rw-eq calc(var(--ds-m-max) * 2) var(--ds-m-inuit) infinite alternate; } /* ds3-lus: het speelt-nu-teken is een live-stip (beweging beperken: --ds-m-max is 0) */
#radio-wiel .rw-speelt rect:nth-child(2) { animation-delay: calc(var(--ds-m-max) * -1.2); }
#radio-wiel .rw-speelt rect:nth-child(3) { animation-delay: calc(var(--ds-m-max) * -0.5); }
@keyframes rw-eq { from { transform: scaleY(0.3); } to { transform: scaleY(1); } }
html.reduce-motion #radio-wiel .rw-speelt rect { animation: none; }
#radio-wiel .rw-midden { position: absolute; left: 50%; top: 50%; width: 38%; aspect-ratio: 1; transform: translate(-50%, -50%); border-radius: 50%; box-sizing: border-box; padding: 4%; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 3px; text-align: center; background: var(--ds-zeef-bg); border: var(--ds-lijn-zeef) solid var(--ds-c-ink-inkt); box-shadow: var(--ds-schaduw-hard), inset 0 0 0 7px var(--rw-kleur, var(--ds-zeef-bg)), inset 0 0 0 9px var(--ds-c-ink-inkt); pointer-events: none; overflow: hidden; }
#radio-wiel .rw-mbeeld { display: grid; place-items: center; width: clamp(40px, 8vmin, 64px); height: clamp(40px, 8vmin, 64px); }
#radio-wiel .rw-mbeeld svg { width: 100%; height: 100%; }
#radio-wiel .rw-titel { font-family: var(--ds-font-zeef-kop); font-size: clamp(16px, 3.4vmin, 26px); line-height: 1.1; }
#radio-wiel .rw-l1 { font-size: clamp(13px, 2.2vmin, 15px); opacity: 0.85; }
#radio-wiel .rw-l2 { font-size: clamp(13px, 2.4vmin, 16px); font-weight: 700; display: -webkit-box; -webkit-line-clamp: 3; -webkit-box-orient: vertical; overflow: hidden; }
#radio-wiel .rw-voet { padding: var(--ds-s-2) var(--ds-s-4); background: var(--ds-zeef-bg); color: var(--ds-zeef-tx); border: var(--ds-lijn) solid var(--ds-c-ink-inkt); border-radius: var(--ds-r); font-size: var(--ds-t-hulp); display: flex; flex-wrap: wrap; gap: var(--ds-s-3); justify-content: center; align-items: center; }
`;

let el = null, styled = false, padModal = null, wheelModal = null;

function ensureStyle() {
  if (styled) return;
  styled = true;
  const s = document.createElement('style'); s.id = 'style-padwiel'; s.textContent = CSS; document.head.appendChild(s);
}

// de regel onder het wiel: loslaten of Enter kiest, Esc sluit (op een controller zijn dit A en B)
const wheelFooter = () => `<div class="rw-voet"><span class="rw-toets">${glyphHtml('N')} loslaten of ${glyphHtml('ENTER')} kiest</span><span class="rw-toets">${glyphHtml('ESC')} sluit</span><span class="rw-tik">Tik op een zender of Uit; tik ernaast om te sluiten</span></div>`;

const rowHtml = (it, i, sel) => {
  const cls = `pw-rij${sel === i ? ' pw-sel' : ''}${it.active ? ' pw-actief' : ''}${it.disabled ? ' pw-uit' : ''}`;
  const ic = it.icon ? icoon(it.icon, { maat: 'm' }) : '';
  const check = it.active ? ' <span aria-hidden="true">●</span>' : '';
  return `<button type="button" class="${cls}" data-pw="${i}"${it.disabled ? ' aria-disabled="true"' : ''}${it.active ? ' aria-current="true"' : ''}>${ic}<span class="pw-naam">${esc(it.label)}${check}</span>${it.sub ? `<span class="pw-sub">${esc(it.sub)}</span>` : ''}</button>`;
};

export function radialHtml(m) {
  if (m.layout === 'wiel') return wheelHtml(m, { footer: wheelFooter() });
  const n = m.items.length;
  if (m.layout === 'lijst') {
    const pagina = m.pages > 1 ? `<span>${glyphHtml('Q')}${glyphHtml('E')} pagina ${m.page + 1} van ${m.pages}</span>` : '';
    return `<h3>${esc(m.title)}</h3><div class="pw-lijst" role="list">${m.items.map((it, i) => rowHtml(it, i, m.sel)).join('')}</div>` +
      `<div class="pw-voet"><span>${glyphHtml('ENTER')} kiest</span><span>${glyphHtml('ESC')} sluit</span>${pagina}</div>`;
  }
  const knoppen = m.items.map((it, i) => {
    const a = (Math.PI * 2 / n) * i;
    const x = 50 + Math.sin(a) * 38, y = 50 - Math.cos(a) * 40;
    return `<button type="button" class="pw-knop${m.sel === i ? ' pw-sel' : ''}" data-pw="${i}" style="left:${x.toFixed(1)}%;top:${y.toFixed(1)}%">${esc(it.label)}</button>`;
  }).join('');
  const pagina = m.pages > 1 ? `<span>${glyphHtml('Q')}${glyphHtml('E')} pagina ${m.page + 1} van ${m.pages}</span>` : '';
  return `<h3>${esc(m.title)}</h3><div class="pw-ring">${knoppen}<div class="pw-midden">${m.sel < 0 ? 'Kies met de stick' : ''}</div></div>` +
    `<div class="pw-voet"><span>${glyphHtml('ENTER')} kiest</span><span>${glyphHtml('ESC')} sluit</span>${pagina}</div>`;
}

let wheelEl = null, wheelTimer = 0, wheelSig = '', closeTimer = 0, pressedHere = false;
// F4o: een tik op een aanraakscherm (Zenders achter Meer, of de hint "Tik hier: radiowiel") geeft na het loslaten nog een klik op de plek
// van de vinger. Het wiel staat dan al open en die klik viel naast het wiel: hij sloot het meteen weer. Een klik telt daarom alleen als
// de vinger of de muis ook óp het wiel begon (pointerdown na het openen); een tijdgrens was te krap op een trage telefoon.
// F3q: het wiel blijft staan zolang dezelfde zenders erin staan; een andere keuze zet alleen de klassen en het midden om, zodat het
// gekozen vak vloeiend naar buiten schuift (een nieuwe innerHTML per stickbeweging brak elke overgang af)
const signature = (m) => (m.items || []).map((it) => it.id + (it.active ? '*' : '')).join('|') + '#' + m.page;
function drawWheel(m) {
  ensureStyle();
  if (closeTimer) { clearTimeout(closeTimer); closeTimer = 0; }
  if (!wheelEl) {
    wheelEl = document.createElement('div'); wheelEl.id = 'radio-wiel'; wheelEl.setAttribute('role', 'dialog'); wheelEl.setAttribute('aria-modal', 'true'); wheelEl.setAttribute('aria-label', 'Radiowiel');
    wheelEl.dataset.padCtx = 'menu';
    document.body.appendChild(wheelEl);
    wheelEl.addEventListener('pointerdown', () => { pressedHere = true; });
    wheelEl.addEventListener('click', (e) => {
      if (!radialIsOpen() || !pressedHere) return;
      pressedHere = false;
      const b = e.target.closest && e.target.closest('[data-pw]');
      if (b) radialPick(Number(b.getAttribute('data-pw')));
      else if (!(e.target.closest && e.target.closest('.rw-wrap, .rw-voet'))) closeRadial(); // een tik naast het wiel sluit het
    });
  }
  if (!wheelModal) {
    wheelModal = openModal(wheelEl, {
      role: 'dialog',
      dismissible: true,
      onDismiss: closeRadial,
      initialFocus: false,
    });
  }
  const open = wheelEl.style.display !== 'none' && wheelEl.classList.contains('rw-open');
  const sig = signature(m);
  if (open && sig === wheelSig && wheelEl.querySelector('.rw-svg')) {
    for (const g of wheelEl.querySelectorAll('.rw-vak[data-pw]')) g.classList.toggle('rw-sel', Number(g.getAttribute('data-pw')) === m.sel);
    const oud = wheelEl.querySelector('.rw-midden');
    const tmp = document.createElement('div'); tmp.innerHTML = wheelCenterHtml(m);
    const nieuw = tmp.firstElementChild;
    if (oud && nieuw && oud.outerHTML !== nieuw.outerHTML) oud.replaceWith(nieuw);
    return;
  }
  wheelSig = sig;
  wheelEl.style.display = '';
  wheelEl.innerHTML = '<div class="rw-col">' + radialHtml(m) + '</div>';
  if (!open) { pressedHere = false; wheelEl.classList.remove('rw-open'); void wheelEl.offsetWidth; wheelEl.classList.add('rw-open'); } // het wiel stempelt open
  // wat er draait verandert terwijl het wiel open staat: alleen het midden wordt ververst (de vakken blijven staan, zodat een klik niet verloren gaat)
  if (!wheelTimer && typeof setInterval === 'function') {
    wheelTimer = setInterval(() => {
      const cur = radialModel();
      if (!cur.open || cur.layout !== 'wiel' || !wheelEl) return;
      const tmp = document.createElement('div'); tmp.innerHTML = wheelCenterHtml(cur);
      const nieuw = tmp.querySelector('.rw-midden'), oud = wheelEl.querySelector('.rw-midden');
      if (nieuw && oud && oud.innerHTML !== nieuw.innerHTML) oud.innerHTML = nieuw.innerHTML;
    }, 500);
  }
}
function hideWheel() {
  if (wheelTimer) { clearInterval(wheelTimer); wheelTimer = 0; }
  if (wheelModal) { const m = wheelModal; wheelModal = null; m.close(); }
  if (!wheelEl || wheelEl.style.display === 'none' || closeTimer) return;
  // F3q: het wiel vervaagt kort weg (de --ds-m-lang van het design system; bij Beweging beperken meteen)
  wheelEl.classList.remove('rw-open');
  const ms = parseFloat(getComputedStyle(wheelEl).transitionDuration) * 1000 || 0;
  const done = () => { closeTimer = 0; if (wheelEl && !wheelEl.classList.contains('rw-open')) wheelEl.style.display = 'none'; };
  if (ms > 0) closeTimer = setTimeout(done, ms + 20); else done();
}

// De muis: de richting vanaf het midden van het wiel kiest het vak; in het midden zelf blijft de keuze staan.
let lockVec = { x: 0, y: 0 };
function onMouseMove(e) {
  if (!radialIsOpen() || !wheelEl) return;
  // gevangen muis (tijdens het spelen): de cursor staat stil, dus de beweging zelf kiest het vak (#1518)
  if (typeof document !== 'undefined' && document.pointerLockElement) {
    lockVec = wheelPointerStep(lockVec, e.movementX, e.movementY);
    radialAim(lockVec.x, lockVec.y, MOUSE_DEAD, 0);
    return;
  }
  const svg = wheelEl.querySelector('.rw-svg');
  if (!svg) return;
  const r = svg.getBoundingClientRect();
  if (!r.width) return;
  radialAim((e.clientX - (r.left + r.width / 2)) / (r.width / 2), (e.clientY - (r.top + r.height / 2)) / (r.height / 2), MOUSE_DEAD, 0);
}

function draw(m) {
  if (typeof document === 'undefined' || typeof document.createElement !== 'function') return;
  if (m.open && m.layout === 'wiel') {
    if (padModal) { const pm = padModal; padModal = null; pm.close({ restoreFocus: false }); }
    if (el) el.style.display = 'none';
    drawWheel(m);
    return;
  }
  hideWheel();
  if (!m.open) {
    if (padModal) { const pm = padModal; padModal = null; pm.close(); }
    if (el) el.style.display = 'none';
    return;
  }
  ensureStyle();
  if (!el) {
    el = document.createElement('div'); el.id = 'pad-wiel'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-label', 'Acties-wiel');
    // de voetknoppen lezen de menu-indeling: A is Enter, B is Esc, LB en RB zijn Q en E
    el.dataset.padCtx = 'menu';
    document.body.appendChild(el);
    el.addEventListener('click', (e) => { const b = e.target.closest && e.target.closest('[data-pw]'); if (b && radialIsOpen()) radialPick(Number(b.getAttribute('data-pw'))); });
  }
  el.style.display = '';
  el.innerHTML = radialHtml(m);
  if (!padModal) {
    padModal = openModal(el, {
      role: 'dialog',
      dismissible: true,
      onDismiss: closeRadial,
      initialFocus: false,
    });
  }
}

// Het toetsenbord: pijlen kiezen, Enter bevestigt, Escape sluit (het zenderwiel na N vasthouden). Een toets van de controller (__gde 'pad') hoort
// bij gamepad.js en gaat hier niet langs. Het voertuig blijft bestuurbaar: alleen deze toetsen worden hier opgevangen.
function onKey(e) {
  if (!radialIsOpen() || e.__gde === 'pad') return;
  const k = String(e.key || '').toLowerCase();
  const dir = { arrowup: 'up', arrowdown: 'down', arrowleft: 'left', arrowright: 'right' }[k];
  if (!dir && k !== 'enter' && k !== 'escape') return;
  e.preventDefault(); e.stopImmediatePropagation();
  if (e.type !== 'keydown') return;
  if (dir) radialStep(dir); else if (k === 'enter') radialChoose(); else closeRadial();
}

let ready = false;
// Eenmalig: het wiel tekent zichzelf zodra actionradial.js opent, bladert of een keuze verandert. De keuze zelf (de toets sturen) doet gamepad.js.
export function initActionRadialUi() {
  if (ready) return;
  ready = true;
  onRadialChange(draw);
  onRadialChange((m) => { if (!m.open) lockVec = { x: 0, y: 0 }; });
  if (typeof window !== 'undefined' && window.addEventListener) { window.addEventListener('keydown', onKey, true); window.addEventListener('keyup', onKey, true); window.addEventListener('pointermove', (e) => { if (e.pointerType !== 'touch') onMouseMove(e); }); }
}
