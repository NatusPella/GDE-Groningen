// Het acties-wiel op het scherm (22-11): tekent de stand van actionradial.js. Alleen DOM; de regels staan in actionradial.js en controls.js (getest).
// De onderdelen staan op een cirkel, bovenaan begint de eerste, zoals de stick ze kiest. De gekozen heeft de DS3-focusring; een klik
// met de muis kiest ook. Onderin staan de toetsen in de knop-stijl (glyphHtml): A kiest, B sluit, LB en RB bladeren. Niet in beeld bekeken.
import { glyphHtml } from './keycap.js';
import { onRadialChange, radialPick, radialIsOpen, radialStep, radialChoose, closeRadial, radialAim, radialModel } from './actionradial.js';
import { wheelHtml, wheelCenterHtml } from './radiowielview.js';
import { MOUSE_DEAD, wheelPointerStep } from './radiowiel.js';
import { icoon } from './icons.js';
import { escapeHtml as esc } from './htmlescape.js';



let el = null, styled = false;

function ensureStyle() {
  if (styled) return;
  styled = true;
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
    wheelEl = document.createElement('div'); wheelEl.id = 'radio-wiel'; wheelEl.setAttribute('role', 'dialog'); wheelEl.setAttribute('aria-label', 'Radiowiel');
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
  if (m.open && m.layout === 'wiel') { if (el) el.style.display = 'none'; drawWheel(m); return; }
  hideWheel();
  if (!m.open) { if (el) el.style.display = 'none'; return; }
  ensureStyle();
  if (!el) {
    el = document.createElement('div'); el.id = 'pad-wiel'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', 'Acties-wiel');
    // de voetknoppen lezen de menu-indeling: A is Enter, B is Esc, LB en RB zijn Q en E
    el.dataset.padCtx = 'menu';
    document.body.appendChild(el);
    el.addEventListener('click', (e) => { const b = e.target.closest && e.target.closest('[data-pw]'); if (b && radialIsOpen()) radialPick(Number(b.getAttribute('data-pw'))); });
  }
  el.style.display = '';
  el.innerHTML = radialHtml(m);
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
