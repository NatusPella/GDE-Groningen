// The pause menu's Verhaal section: Personages (everyone you have spoken
// to, from characters.js, with a turning model in the viewer; the others are
// one quiet line with a silhouette). The Aanwijzingen tab is gone (21-11: hints and
// clues added nothing; the story is told in scenes). pausemenu.js owns the shell, keys and focus. The portraits and the
// viewer draw through vehiclepreview.js's shared renderer, like the garage.
import { icoon } from './icons.js';
import { CHARACTERS, CHARACTER_BY_ID, relationNow, hasMet, isFresh, metCount, knownCharacters, unknownLine, markCharacterSeen } from './characters.js';
import { createSharedPreview, renderSnapshot, PORTRAIT_ANGLE } from './vehiclepreview.js';
import { TAMMO_APPEARANCE, ANITA_APPEARANCE } from './models3d_people.js';
import { NPC } from './missionstory.js';
import { getStorySteps, replayOpening } from './story.js';
import { speakerColor } from './speakers.js';
import { cardFacts } from './characterdossiers.js';
import { partNumber, partName, PARTS } from './storyarc.js';
// "Samen in": Akte 1 tot 5 met hun nummer; een deel dat na de akten komt (Nazomer, PARTS.*.after) met zijn naam, niet als "Deel 4" na Akte 5 (#1460)
const samenInNaam = (part) => (PARTS[part] && PARTS[part].after ? partName(part) : partNumber(part));
import { dossierHtml as dossierMarkup, unknownHtml, otherHtml, otherCardHtml, actGroups } from './personagedossier.js';
import { dutchFor } from './subtitles.js';
import { fillBars, pop } from './motion.js';
import { renderCharacterPhone, phoneUnreadFor, unreadInbox, OVERIG } from './phone.js';
import { escapeHtml as esc } from './htmlescape.js';
import { keepFocus } from './focusbehoud.js';

const PIC = 120;
const bars = new Map();
let selected = 'tammo';
let worldRef = null;
// Esc op een bericht (pausemenu.js): het personage waar het bij hoort staat open
export function selectVerhaalCharacter(id) { selected = id; }
let viewer = null;

// De opmaak van Personages. Kleuren gaan via de tokens van .gm en de
// statusrollen via --mk-* (#479, #608); de chroom-achtergrond #17301f -> #0c140e staat
// als achtergrondbasis in DESIGN_SYSTEM.md. Geen eigen rood of amber meer, zodat de
// kleurenblindmodi meedoen; het woord (" · verloren", " · geblokkeerd") is de tweede cue.

let styled = false;
function ensureStyle() {
  if (styled) return;
  styled = true;
  }

// The look buildPersonMesh takes for a character, or null (no model).
function lookOf(c) {
  if (!c.model) return null;
  if (c.model === 'tammo') return { ...TAMMO_APPEARANCE };
  if (c.model === 'anita') return { ...ANITA_APPEARANCE };
  return NPC[c.model] ? { ...NPC[c.model] } : null;
}

const initial = (name) => esc(String(name).replace(/^(Oma|Ome|Dokter|Kapitein|Schipper|Boer|Duivenmelker|Bommen) /, '')[0] || '?');

// De berichten leven bij het personage zelf (de gesprekskolom onder de kaart). Een tweede
// lijst bovenaan met dezelfde regels las dubbel en duwde de personages naar beneden, dus die
// is weg; wat overblijft is de ongelezen-teller in de hero en het stippje op de tegel.

// Alleen personages die je al kent krijgen een tegel (#608): geen grid van vraagtekens.
// Wie je nog niet ontmoette staat als één rustige regel onder het grid.
function charCard(c) {
  const look = lookOf(c);
  return `<button type="button" class="vh-card${c.id === selected ? ' sel' : ''}" data-char="${c.id}" style="--spk:${speakerColor(c.speakers[0])}"${isFresh(c.id) || (worldRef && phoneUnreadFor(worldRef, c.id)) ? ' data-new' : ''}>` +
    `<span class="vh-pic"${look ? ` data-pic="${c.id}"` : ''}>${look ? '' : `<b>${initial(c.name)}</b>`}</span>` +
    `<span class="vh-name"><b>${esc(c.name)}</b><small>${esc(c.role)}</small></span></button>`;
}

// Het dossier: de feiten die deze speler nu mag zien (leeftijd, woonplaats, werk, wat ze voor het duo zijn; characterdossiers.js: elk feit heeft een
// "bekend vanaf", dus de kaart verklapt niets), en de missies per akte (alleen je eigen lokale voortgang). De opmaak zelf is puur: personagedossier.js.
let meerOpen = false; // de uitklapper "Meer" staat per personage dicht tot je hem opent
function viewerHtml(c) {
  const met = hasMet(c.id);
  const look = lookOf(c);
  const stageInner = (look ? '<canvas aria-hidden="true"></canvas>' : `<span class="vh-mono">${met ? initial(c.name) : '?'}</span>`) +
    (look && met ? '<span class="vh-hint">Sleep om te draaien</span>' : '');
  const spk = speakerColor(c.speakers[0]);
  // Eén mededeling, niet drie keer hetzelfde (#608): het luik zegt alleen nog dat je deze persoon later ontmoet.
  if (!met) return unknownHtml(stageInner, spk);
  const steps = getStorySteps();
  const done = new Set(steps.filter((x) => x.done).map((x) => x.id));
  // de regel "Voor Tammo/Tessa" groeit mee met het verhaal (characters.js relationGrows)
  return dossierMarkup({ ...c, relation: relationNow(c, done) }, {
    feiten: cardFacts(c.id, { met, done }), groups: actGroups(steps, c.missions, samenInNaam, Object.keys(PARTS)), stage: stageInner, spk,
    nieuw: isFresh(c.id), quoteNl: dutchFor(c.quote) || '', meerOpen,
  });
}

function loadPics(el) {
  for (const p of el.querySelectorAll('[data-pic]')) {
    const c = CHARACTER_BY_ID.get(p.dataset.pic);
    const look = lookOf(c);
    renderSnapshot({ kind: 'person', look, frame: 'head' }, PIC, PIC, (url) => {
      if (!p.isConnected || p.querySelector('img, b')) return;
      // lukt het portret niet (geen WebGL, een foute spec: vehiclepreview geeft dan ''), dan de beginletter zoals bij wie geen uiterlijk
      // heeft, geen lege cirkel voorgoed (G22)
      if (!url) { p.innerHTML = `<b>${initial(c ? c.name : '?')}</b>`; return; }
      const img = new Image();
      img.alt = '';
      img.src = url;
      p.appendChild(img);
      requestAnimationFrame(() => img.classList.add('on'));
    }, { angle: PORTRAIT_ANGLE });
  }
}

// Na het lezen van een bericht telt de rail meteen mee: de hero-teller en de badge worden
// opnieuw gezet zodra een personage opengaat (de berichten zelf staan bij het personage).
function refreshInbox(panel, id) {
  document.dispatchEvent(new Event('nieuwgezien'));
}

function selectCharacter(panel, id) {
  const c = CHARACTER_BY_ID.get(id);
  const box = panel.querySelector('.vh-viewer');
  if (!box || (!c && id !== OVERIG)) return;
  if (selected !== id) meerOpen = false;
  selected = id;
  for (const b of panel.querySelectorAll('[data-char]')) { b.classList.toggle('sel', b.dataset.char === id); if (b.dataset.char === id) { b.removeAttribute('data-msg'); if (markCharacterSeen(id)) { b.removeAttribute('data-new'); document.dispatchEvent(new Event('nieuwgezien')); } } }
  disposeVerhaalViewer();
  if (id === OVERIG) {
    box.innerHTML = otherHtml();
    renderCharacterPhone(box.querySelector('[data-vh-phone]'), worldRef, OVERIG);
    verbergLegeKlets(box);
    refreshInbox(panel, id);
    return;
  }
  box.innerHTML = viewerHtml(c);
  const met = hasMet(id);
  if (met) { renderCharacterPhone(box.querySelector('[data-vh-phone]'), worldRef, id); verbergLegeKlets(box); refreshInbox(panel, id); }
  const canvas = box.querySelector('canvas');
  if (!canvas) return;
  viewer = createSharedPreview(canvas, { interactive: met, active: () => canvas.isConnected && canvas.offsetParent !== null, angle: PORTRAIT_ANGLE });
  viewer.show({ kind: 'person', look: lookOf(c) });
}

// De kaart "Kletsmaar" is er alleen als er iets in staat: een knop om te praten of een bericht. Een kaart met alleen een kop was een lege doos.
function verbergLegeKlets(box) {
  const kl = box.querySelector('.vh-klets');
  if (kl) kl.hidden = !kl.querySelector('.pt-acts, .pt-draad');
}

export function disposeVerhaalViewer() {
  if (viewer) { viewer.dispose(); viewer = null; }
}

function overigCard() {
  const n = worldRef ? phoneUnreadFor(worldRef, OVERIG) : 0;
  return otherCardHtml({ selected: selected === OVERIG, nieuw: !!n, id: OVERIG });
}

// Een silhouet voor de regel met de mensen die je nog kunt tegenkomen (#608).
const SIL = icoon('speler'); // F6: Phosphor via icons.js

function peopleHtml() {
  const n = metCount();
  const unknown = CHARACTERS.length - n;
  const pct = CHARACTERS.length ? Math.round((n / CHARACTERS.length) * 100) : 0;
  const ongelezen = worldRef ? unreadInbox(worldRef).length : 0;
  return `<div class="vh-layout"><div class="vh-left"><section class="vh-hero" aria-label="Personages"><div class="vh-hero-top"><span class="m-eb">Personages</span><span class="vh-party"><b>${n}</b> van ${CHARACTERS.length} ontmoet${ongelezen ? ` · <b>${ongelezen}</b> ongelezen` : ''}</span></div>` +
    `<span class="m-bar on" aria-hidden="true"><i data-bar="people" data-w="${pct}"></i></span>` +
    '<p>Wie je spreekt, komt erbij. De rest van Grunn leer je onderweg kennen.</p>' +
    '<button type="button" class="ds-z-knop--secundair vh-opening" data-replay-opening>Opening opnieuw bekijken</button></section>' +
    `<div class="vh-grid">${knownCharacters().map(charCard).join('')}${overigCard()}</div>` +
    (unknown > 0 ? `<p class="vh-unknown">${SIL}<span>${esc(unknownLine(unknown))}</span></p>` : '') +
    '</div><aside class="vh-viewer m-pane" aria-live="polite" aria-label="Personage"></aside></div>';
}

// The sheet subtitle.
export function verhaalSummary() {
  return `${metCount()} van ${CHARACTERS.length} personages ontmoet`;
}

export function renderVerhaal(panel, view, w = null) {
  if (w) worldRef = w;
  ensureStyle();
  const el = panel.querySelector(`[data-of="verhaal"][data-sub="${view}"]`);
  if (!el) return;
  const restore = keepFocus(el);
  disposeVerhaalViewer();
  for (const sub of panel.querySelectorAll('[data-of="verhaal"][data-sub]')) if (sub !== el && !sub.hasAttribute('data-keep')) sub.innerHTML = '';
  el.innerHTML = peopleHtml();
  fillBars(el, bars);
  loadPics(el);
  if (!CHARACTER_BY_ID.has(selected) && selected !== OVERIG) selected = 'tammo';
  selectCharacter(el, selected);
  for (const n of el.querySelectorAll('.vh-card[data-new]')) pop(n); // elk personage blijft nieuw tot je hem opent (#435)
  restore();
}

// Ververst alleen het telefoonblok, de ongelezen-teller en de tegelstippen zonder de 3D-viewer of focus te slopen.
export function refreshVerhaalPhone(panel, w = null) {
  if (w) worldRef = w;
  const el = panel && panel.querySelector(`[data-of="verhaal"][data-sub="personages"]`);
  if (!el) return;
  const phoneBox = el.querySelector('[data-vh-phone]');
  const restore = keepFocus(phoneBox || el);
  if (phoneBox && (selected === OVERIG || hasMet(selected))) {
    renderCharacterPhone(phoneBox, worldRef, selected);
    verbergLegeKlets(el);
  }
  for (const b of el.querySelectorAll('.vh-card[data-char]')) {
    const id = b.dataset.char;
    const nieuw = id === OVERIG
      ? !!(worldRef && phoneUnreadFor(worldRef, OVERIG))
      : isFresh(id) || !!(worldRef && phoneUnreadFor(worldRef, id));
    if (nieuw) b.setAttribute('data-new', '');
    else b.removeAttribute('data-new');
  }
  const party = el.querySelector('.vh-party');
  if (party) {
    const ongelezen = worldRef ? unreadInbox(worldRef).length : 0;
    party.innerHTML = `<b>${metCount()}</b> van ${CHARACTERS.length} ontmoet${ongelezen ? ` · <b>${ongelezen}</b> ongelezen` : ''}`;
  }
  restore();
}

// Clicks inside the section; true when handled.
export function verhaalClick(e, panel, hooks = {}) {
  // de opening opnieuw bekijken (#986): het menu gaat dicht, de film speelt over het nieuwe thuis en geeft de speler zijn plek terug
  if (e.target.closest('[data-replay-opening]') && panel.contains(e.target)) {
    const reden = replayOpening(hooks.close); // het menu sluit alleen als de opening echt kan starten
    if (reden && worldRef) worldRef.addMessage(reden, 4);
    return true;
  }
  // "Meer" in het dossier: de rest van de tekst klapt open of dicht
  const meer = e.target.closest('[data-vh-meer]');
  if (meer && panel.contains(meer)) {
    meerOpen = meer.getAttribute('aria-expanded') !== 'true';
    meer.setAttribute('aria-expanded', String(meerOpen));
    const lab = meer.querySelector('.ds-z-knop__label');
    if (lab) lab.textContent = meerOpen ? 'Minder' : 'Meer';
    const blok = meer.parentElement && meer.parentElement.querySelector('.vh-meer');
    if (blok) blok.hidden = !meerOpen;
    return true;
  }
  const card = e.target.closest('[data-char]');
  if (!card || !panel.contains(card)) return false;
  selectCharacter(panel, card.dataset.char);
  return true;
}
