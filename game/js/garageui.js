// Garage section of the pause menu (and the styles of the phone's
// "Voertuigen" app): every vehicle as a card with a picture of the real model
// (three-quarter view from the front, in its own paint), the selected one
// turning in the viewer. A card also turns on a turntable while the mouse is
// on it, or it has keyboard or controller focus, or (touch) it was tapped.
// Stills, turntable and viewer all come from vehiclepreview.js's one shared
// renderer, so the garage never opens a WebGL context of its own.
import { blocks, choices } from './dsvisual.js';
import { icoon } from './icons.js';
import { glyphHtml, plainKeyText } from './keycap.js';
import { getGarageCatalog, whereText, actieBevestiging } from './ownedvehicles.js';
import { statusToon, vraagSoort, chipHtml, TOESTAND_ICOON } from './garagetoestand.js';
import { createSharedPreview, renderSnapshot, cancelSnapshots } from './vehiclepreview.js';
import { reducedMotion } from './motion.js';
import { visibleList, knownCount } from './garageknown.js'; // alleen wat je kent (22-11)
import { getShopsForRender, SHOP_TYPES, getOwnedEntries } from './shops.js';
import { setUserWaypoint } from './routing.js';
import { hoofdspeler } from './players.js'; // de speler van dit apparaat (#500)
import { escapeHtml as esc } from './htmlescape.js';
import {
  GARAGE_3Q_ANGLE, GARAGE_PIC_W, GARAGE_PIC_H, garagePicZoom, TURN_SPEED, TURN_FPS,
  garagePreviewSpec as previewSpec, garageCardLook, garageSaleShop, turntableTarget, stageSilhouetteStyle,
} from './garagepics.js';
import {
  garageGroup as groupOf, garagePrice as priceOf,
  garageShown, garageTabCounts, garageCategory, keepSelection,
} from './menumodels.js';


const GLYPHS = {
  car: '<path d="M6 30l4-11a5 5 0 0 1 4.7-3.3h18.6A5 5 0 0 1 38 19l4 11h1.5a2.5 2.5 0 0 1 2.5 2.5V40h-5v3a3 3 0 0 1-6 0v-3H13v3a3 3 0 0 1-6 0v-3H2v-7.5A2.5 2.5 0 0 1 4.5 30zm6-1h24l-2.8-8.2a1.5 1.5 0 0 0-1.4-1h-15.6a1.5 1.5 0 0 0-1.4 1z"/><circle cx="10" cy="35" r="2.6" style="fill:var(--ds-c-ink-inkt)"/><circle cx="38" cy="35" r="2.6" style="fill:var(--ds-c-ink-inkt)"/>',
  bike: '<g fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="32" r="8"/><circle cx="37" cy="32" r="8"/><path d="M11 32l8-14h12l6 14M11 32h11l9-14M16 13h6M31 18l-2-6h5"/></g>',
  bus: '<path d="M4 12a4 4 0 0 1 4-4h32a4 4 0 0 1 4 4v22a2 2 0 0 1-2 2h-2v3a3 3 0 0 1-6 0v-3H14v3a3 3 0 0 1-6 0v-3H6a2 2 0 0 1-2-2zm4 2v8h8v-8zm11 0v8h8v-8zm11 0v8h9v-8z"/>',
  truck: '<path d="M2 12h26v22H2zM30 18h8l6 8v8h-14z"/><circle cx="10" cy="36" r="4"/><circle cx="36" cy="36" r="4"/><rect x="32" y="20" width="6" height="5" style="fill:var(--ds-c-ink-inkt)"/>',
  boat: '<path d="M4 28h40l-6 10H10zM14 18h14v8H14zM30 14h3v12h-3z"/><path d="M6 42c3 0 3-2 6-2s3 2 6 2 3-2 6-2 3 2 6 2 3-2 6-2 3 2 6 2" fill="none" stroke="currentColor" stroke-width="2"/>',
  scooter: '<g fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="34" r="6"/><circle cx="38" cy="34" r="6"/><path d="M17 34h14l5-18h5M31 34l-3-9H15"/></g><path d="M14 22h13v5H12z"/>',
  heli: '<g fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round"><path d="M4 9h34M21 9v6M10 41h20M14 35v6M26 35v6M30 25h12M41 19v10"/></g><path d="M8 27a12 10 0 0 1 24 0v6H8z"/>',
};

function vehicleGlyph(kind, color) {
  return `<svg viewBox="0 0 48 48" aria-hidden="true" style="color:${esc(color)}"><g fill="currentColor">${GLYPHS[kind] || GLYPHS.car}</g></svg>`;
}


// De opmaak van de garage staat in ds-bezit.css (blad met tegels links en het gekozen voertuig rechts, ADR 0096). phone.js roept dit nog aan.
export function initGarageStyles() {}


// het teken van elke soort voertuig, op de keuzeknop
const CAT_ICOON = { autos: 'auto', bussen: 'bus', fietsen: 'fiets', scooters: 'scooter', boten: 'boot', luchtvaart: 'helikopter', speciaal: 'ster', all: 'rooster' };
// De standaardtab is Alles (in het begin heb je weinig voertuigen); kiest de speler zelf een tab (eigen), dan blijft die staan zolang het spel draait.
const view = { cat: 'all', eigen: false, filter: 'all', sort: 'naam' };

let viewer = null;
let viewerCanvas = null;
let selected = null;
let lastList = [];
let lastVerborgen = 0; // hoeveel voertuigen nog niet ontdekt zijn (blijven verborgen, zonder naam)
// the viewer's own stills (a separate group, so a card that is still drawing is not dropped)
const VIEWER_GROUP = 'garage-viewer';
// how far one arrow press turns the model (rad); the drag follows the pointer
const TURN_STEP = 0.4;

import { euro } from './geldtekst.js'; // #1654: één eurofunctie
const shownList = (list) => garageShown(list, view);

// De regel onder de naam van een tegel: een teken en één woord of een prijs. Waar hij staat, kost of hoe je hem vrijspeelt, staat in het detail.
function endHtml(e) {
  if (e.locked) return `${icoon('slot')}<span class="t">Op slot</span>`;
  if (!e.owned && e.spec && e.spec.unlock) return `${icoon('vinkje')}<span class="t">Vrij</span>`;
  if (!e.owned) return `${icoon('geld')}<span class="v">${euro(priceOf(e))}</span>`;
  if (e.status === 'lost') return `${icoon('waarschuwing')}<span class="t">Afgeschreven</span>`;
  if (e.status === 'driving') return `${icoon('stuur')}<span class="t">Je zit erin</span>`;
  return `${icoon('vinkje')}<span class="t">${e.status === 'garage' ? 'Thuis' : 'Van jou'}</span>`;
}

// a card of the grid: its picture (filled in by fillPics), name, status. The
// silhouette stands in from the first paint, so a card is never a blank block
// while its snapshot is still being drawn (#610). Locked: a dashed card (ds-z-tegel--dicht).
function row(e) {
  return `<button type="button" class="gar-card ds-z-tegel${e.locked ? ' ds-z-tegel--dicht off' : ''}${e.id === selected ? ' sel' : ''}" data-garage-select="${esc(e.id)}" data-group="${groupOf(e)}"${e.id === selected ? ' aria-current="true"' : ''}>` +
    `<span class="gar-ph" data-look="${garageCardLook(e)}" aria-hidden="true">${vehicleGlyph(e.kind, e.locked ? 'var(--ds-c-inkt-zacht)' : e.color)}</span>` +
    `<span class="nm"><span class="one ds-z-tegel__naam">${esc(e.model)}</span><span class="gar-st">${endHtml(e)}</span></span></button>`;
}

// The stage with the turning model. The silhouette and a still from the
// shared renderer stand behind the live canvas, so the pane is never empty:
// the first frame of the live preview (or the still) covers them (#435).
// The canvas takes focus so the model turns on the arrow keys or the D-pad
// too; the keycaps follow the last used device (#610).
function stageHtml(e) {
  const model = esc(e.model);
  // #892: het model en de hint staan onder elkaar in plaats van over elkaar: de auto zakte
  // over "Sleep of draai met ← →" heen, waardoor de hint onleesbaar werd.
  return `<div class="gar-stage">${vehicleGlyph(e.kind, e.locked ? 'var(--ds-c-inkt-zacht)' : e.color)}` +
    '<img class="gar-still" alt="" draggable="false" hidden>' +
    `<canvas tabindex="0" role="img" aria-label="3D-model van ${model}: ${plainKeyText('sleep of gebruik {ARROWS} om te draaien')}${e.meme ? '. ' + esc(e.meme) : ''}"></canvas>` +
    '<span class="gar-hint">' + glyphHtml('ARROWLEFT') + glyphHtml('ARROWRIGHT') + '</span></div>';
}

// Everything beside the stage (ADR 0096): de naam, hoe het ervoor staat in blokjes, waar hij is of wat hij kost, en de knoppen. De ene gele
// knop is wat je waarschijnlijk wilt (brengen, kopen); verkopen is rood en nooit geel.
const heel = (v) => Math.max(0, Math.min(100, Math.round(Number(v)))); // gezondheid van een voertuig, 0 tot 100

// Snelheid, optrekken en besturing als blokjes, met alleen de snelheid ook als getal. Schade staat als chip naast de naam (alleen als er is).
function statsHtml(e) {
  const zelfde = lastList.filter((x) => garageCategory(x) === garageCategory(e));
  const rel = (get) => { const m = Math.max(1, ...zelfde.map(get).map(Number).filter(Number.isFinite)); return (Number(get(e)) || 0) / m; };
  const draai = (x) => (x.spec && x.spec.model && x.spec.model.turnRate) || 0;
  const rijen = [
    ['tempo', 'Snelheid', rel((x) => x.topSpeed), `<b class="ga-getal">${e.topSpeed}</b> km/u`],
    ['raket', 'Optrekken', (Number(e.accelScore) || 0) / 10, ''],
    ['stuur', 'Besturing', rel(draai), ''],
  ];
  return '<div class="ga-stats">' + rijen.map(([ic, naam, f, extra]) => `${icoon(ic, { label: naam })}${blocks(f, { label: naam })}<span class="ga-extra">${extra}</span>`).join('') + '</div>';
}

// De korte status naast de naam: thuis, in de buurt, te koop, op slot. De tegel toont dezelfde woorden, zodat lijst en paneel hetzelfde zeggen.
function statusText(e) {
  if (e.locked) return 'Op slot';
  if (!e.owned) return e.spec && e.spec.unlock ? 'Vrijgespeeld' : 'Te koop';
  if (e.status === 'lost') return 'Afgeschreven';
  if (e.status === 'garage') return 'Thuis';
  return e.statusLabel || 'Van jou';
}

// Waar hij tuned wordt: auto's bij Knal & Kolder, fietsen en scooters bij Spaak & Band (de route naar die winkel komt op de kaart).
// het teken bij Laten brengen volgt het voertuig
const KIND_ICOON = { bike: 'fiets', scooter: 'scooter', boat: 'boot', heli: 'helikopter', bus: 'bus', truck: 'vrachtwagen' };
const tuneWinkel = (e) => (e.kind === 'boat' || e.kind === 'heli' ? '' : e.kind === 'bike' || e.kind === 'scooter' ? 'fietsenmaker' : 'tuning');

function detailsHtml(e, msg) {
  const status = statusText(e);
  const vraag = vraagSoort(msg, { verkoop: actieBevestiging(e, 'verkoop'), aflever: actieBevestiging(e, 'aflever') });
  const entry = getOwnedEntries().find((o) => o.key === e.key);
  const knop = (label, ic, attrs, klasse = '') => `<button type="button" class="ds-z-knop${klasse}" ${attrs}>${ic ? icoon(ic) : ''}<span>${label}</span></button>`;
  const feit = (ic, tekst) => (tekst ? `<span class="ds-z-feit">${icoon(ic)}<span>${esc(tekst)}</span></span>` : '');
  // waar hij staat (van jou), wat hij kost en waar je hem koopt (te koop), of hoe je hem vrijspeelt (op slot, één eerlijke zin)
  let feiten = '';
  if (e.owned) feiten = e.status !== 'lost' ? feit('plek', whereText(e)) : '';
  else if (e.locked) feiten = `<p class="ga-slot">${esc(e.unlockText || 'Via het verhaal of een prestatie')}</p>`;
  else if (e.spec && e.spec.unlock) feiten = feit('vinkje', e.statusLabel || '');
  else feiten = feit('geld', euro(priceOf(e))) + feit('winkel', e.shop || '');
  // te koop: "Kopen" zet een routepunt naar de winkel waar hij staat (#435)
  const koop = garageSaleShop(e);
  const pimp = e.owned && e.status !== 'lost' ? tuneWinkel(e) : '';
  const acts = koop ? knop('Kopen', 'plek', `data-garage-koop="${esc(koop)}"`)
    : !e.owned ? ''
      : (e.status !== 'driving' ? knop(`Laten brengen${e.fee ? ` · ${esc(e.feeLabel)}` : ''}`, KIND_ICOON[e.kind] || 'auto', `data-garage-deliver="${esc(e.id)}"`, `${vraag === 'aflever' ? ' ds-z-knop--gevaar' : ''} gar-go`) : '') +
        (e.status === 'near' || e.status === 'far' ? knop('Waar staat hij?', 'plek', `data-garage-find="${esc(e.id)}"`, ' ds-z-knop--secundair') : '') +
        (pimp ? knop('Pimpen', 'gereedschap', `data-garage-koop="${pimp}"`, ' ds-z-knop--secundair') : '') +
        (e.canSell ? knop(esc(e.sellLabel), 'geldhand', `data-garage-sell="${esc(e.id)}"`, ` ds-z-knop--gevaar${vraag === 'verkoop' ? ' ga-vraagt' : ''}`) : '');
  const vraagHtml = vraag
    ? `<div class="gar-msg gar-vraag ds-z-kaart ds-z-kaart--probleem ds-z-kaart--recht" role="status"><div class="ds-z-kaart__tekst gar-vraag-kop">${TOESTAND_ICOON.warn}<b>Even checken</b></div><div class="ds-z-kaart__tekst">${esc(msg)}</div></div>`
    : `<div class="gar-msg" role="status">${esc(msg || '')}</div>`;
  const bron = e.v || entry || {};
  const h = Number.isFinite(bron.health) ? heel(bron.health) : 100;
  const zorg = e.owned && e.status !== 'lost' ? (h < 60 ? chipHtml('no', 'Zware schade') : h < 90 ? chipHtml('warn', 'Schade') : '') + (bron.flat === true ? chipHtml('no', 'Lekke band') : '') : '';
  return `<div class="ga-detail">` +
    `<div class="ga-kop"><h3 class="gar-naam">${esc(e.model)}</h3>${chipHtml(statusToon(e), status, ' gar-state')}${zorg}</div>` +
    statsHtml(e) + (feiten ? `<div class="ga-feiten">${feiten}</div>` : '') +
    (acts ? `<div class="ga-acts gar-acts">${acts}</div>` : '') + vraagHtml + '</div>';
}

function viewerHtml(e, msg) {
  return stageHtml(e) + detailsHtml(e, msg);
}

// Waypoint naar de dichtstbijzijnde winkel van dit soort (autodealer, fietsenwinkel, ...); geeft de melding terug.
export function garageNaarWinkel(world, type) {
  let best = null, bd = Infinity;
  const p = hoofdspeler(world); // afstand tot de speler van dit apparaat (#500)
  for (const s of getShopsForRender()) {
    if (s.type !== type) continue;
    const d = Math.hypot(s.x - p.x, s.y - p.y);
    if (d < bd) { bd = d; best = s; }
  }
  if (!best) return { ok: false, text: 'Deze winkel staat nog niet op de kaart.' };
  setUserWaypoint(best.x, best.y, best.name || (SHOP_TYPES[type] || {}).chain || 'Winkel');
  return { ok: true, text: `Route naar ${best.name || (SHOP_TYPES[type] || {}).chain || 'de winkel'} staat op de kaart.`, x: best.x, y: best.y };
}

// Shows vehicle `id` in the viewer (pausemenu.js: a click or Enter on a
// row). The stage and its preview stay: switching rows only swaps the model,
// so the garage never builds a second renderer or a second canvas (#435).
export function selectGarageVehicle(el, id, msg = '') {
  const e = lastList.find((x) => x.id === id);
  const box = el.querySelector('.gar-viewer');
  if (!e || !box) return;
  selected = id;
  for (const c of el.querySelectorAll('.gar-card')) { const on = c.dataset.garageSelect === id; c.classList.toggle('sel', on); c.toggleAttribute('aria-current', on); }
  const stage = box.querySelector('.gar-stage');
  if (stage) {
    // only the text beside the stage changes; the canvas keeps its preview
    for (const ch of [...box.children]) if (ch !== stage) ch.remove();
    const tmp = document.createElement('div');
    tmp.innerHTML = detailsHtml(e, msg);
    for (const ch of [...tmp.children]) box.appendChild(ch);
    const cv = stage.querySelector('canvas');
    if (cv) cv.setAttribute('aria-label', `3D-model van ${e.model}`);
  } else {
    box.innerHTML = viewerHtml(e, msg);
  }
  // de bevestigingsvraag staat onderaan het paneel: breng hem in beeld, anders zie je alleen dat er niets gebeurt
  const vraagEl = box.querySelector('.gar-msg.gar-vraag');
  if (vraagEl && vraagEl.scrollIntoView) vraagEl.scrollIntoView({ block: 'nearest' });
  const c = box.querySelector('canvas');
  if (!c) return;
  if (!viewer || viewerCanvas !== c) {
    if (viewer) viewer.dispose();
    viewerCanvas = c;
    viewer = createSharedPreview(c, {
      interactive: true, angle: GARAGE_3Q_ANGLE,
      active: () => c.isConnected && c.offsetParent !== null,
      // het echte model tekent: de stilleggevallen achtergrond mag weg
      onFirstFrame: () => { box.dataset.drawn = '1'; showStageFallback(box, false); },
    });
  }
  box.dataset.drawn = '';
  showStageFallback(box, true);
  viewer.show(previewSpec(e));
  showStill(box, previewSpec(e));
  // a tap selects the card: on touch that is the one to turn
  if (aim.touch) syncTurn(el);
}

// Draaien met de pijltjes of de D-pad (#610): de hint bij het model volgt via
// data-gk vanzelf het laatst gebruikte apparaat. pausemenu.js stuurt de
// richting hierheen als de focus op de draaitafel staat.
export function turnGarageViewer(dir) {
  if (!viewer || !dir) return false;
  viewer.turn(dir * TURN_STEP);
  return true;
}

// The silhouette and the still behind the live canvas: on while the preview
// has not drawn yet, off as soon as it has.
// Het silhouet is een SVG en die kent geen `hidden` (zie stageSilhouetteStyle,
// #463): het werd nooit verborgen en scheen in de lakkleur door het model en het
// glas heen. Een stijl op het element zelf werkt wel; de <img> eronder is HTML
// en gebruikt gewoon `hidden`.
function showStageFallback(box, on) {
  const glyph = box.querySelector('.gar-stage > svg');
  if (glyph) glyph.style.display = stageSilhouetteStyle(on);
  const still = box.querySelector('.gar-still');
  if (still && !on) still.hidden = true;
}

// A still of the selected model through the same shared renderer, so the pane
// shows the vehicle even while the live preview is still starting (or when
// this machine has no WebGL: then the silhouette stays).
let stillKey = '';
function showStill(box, spec) {
  const img = box.querySelector('.gar-still');
  if (!img || !spec) return;
  const key = JSON.stringify(spec);
  stillKey = key;
  img.hidden = true;
  img.removeAttribute('src');
  renderSnapshot(spec, GARAGE_PIC_W * 2, GARAGE_PIC_H * 2, (url) => {
    if (!url || !img.isConnected || stillKey !== key || box.dataset.drawn) return;
    img.src = url;
    img.hidden = false;
  }, { angle: GARAGE_3Q_ANGLE, zoom: garagePicZoom(spec), group: VIEWER_GROUP });
}

// Drops the viewer's model, the turntable and the pictures still to come
// (tab switched or menu closed).
export function disposeGarageViewer() {
  if (viewer) { viewer.dispose(); viewer = null; }
  viewerCanvas = null;
  stillKey = '';
  stopTurn();
  if (turn) { turn.dispose(); turn = null; turnCanvas = null; }
  cancelSnapshots(VIEWER_GROUP);
  cancelSnapshots(PIC_GROUP);
}

// --- card pictures and the turntable ---------------------------------------

const PIC_GROUP = 'garage';
let turn = null;
let turnCanvas = null;
let turnId = null;
let turnTimer = 0;
const aim = { hover: null, touch: false, latest: 'hover', downAt: -1e9, byPointer: false };

// The pictures are drawn one by one in idle time, in list order; until a
// card's picture is there it shows a quiet placeholder, and without WebGL the
// old silhouette.
// #999: wat in beeld staat (met wat marge) komt eerst, in lijstvolgorde; de rest volgt. Zo blijft "Te koop" onderaan de lijst niet
// als silhouet staan terwijl de wachtrij nog bij de bovenste kaarten bezig is; bij het scrollen komt het nieuwe beeld vooraan.
const inBeeld = (lijst, card) => {
  const r = lijst.getBoundingClientRect(); const c = card.getBoundingClientRect();
  return c.bottom > r.top - 120 && c.top < r.bottom + 120;
};
function fillPics(el, alleenZichtbaar = false) {
  const lijst = el.querySelector('.gar-list');
  const kaarten = [...el.querySelectorAll('.gar-list .gar-card')].map((card) => ({ card, prio: !!lijst && inBeeld(lijst, card) }));
  // eerst de rest in volgorde (achteraan de wachtrij), dan het zichtbare in omgekeerde volgorde vooraan: samen blijft de lijstvolgorde
  const volgorde = [...kaarten.filter((k) => !k.prio), ...kaarten.filter((k) => k.prio).reverse()];
  for (const { card, prio } of volgorde) {
    const e = lastList.find((x) => x.id === card.dataset.garageSelect);
    const ph = card.querySelector('.gar-ph');
    const spec = e && previewSpec(e);
    if (!ph) continue;
    if (alleenZichtbaar && (!prio || ph.querySelector('img'))) continue; // bij het scrollen: geen kaart opnieuw tekenen die al een beeld heeft
    const put = (url) => {
      if (!ph.isConnected) return;
      ph.innerHTML = url ? `<img alt="" draggable="false" src="${url}">` : vehicleGlyph(e.kind, e.locked ? 'var(--ds-c-inkt-zacht)' : e.color);
    };
    if (!spec) { if (!alleenZichtbaar) put(''); continue; }
    renderSnapshot(spec, GARAGE_PIC_W, GARAGE_PIC_H, put, { angle: GARAGE_3Q_ANGLE, zoom: garagePicZoom(spec), group: PIC_GROUP, prio });
  }
}

function stopTurn() {
  clearTimeout(turnTimer);
  if (turn) turn.clear();
  if (turnCanvas && turnCanvas.parentNode) turnCanvas.parentNode.classList.remove('spin');
  if (turnCanvas) turnCanvas.remove();
  turnId = null;
}

function startTurn(el, id) {
  const card = [...el.querySelectorAll('.gar-list .gar-card')].find((c) => c.dataset.garageSelect === id);
  const ph = card && card.querySelector('.gar-ph');
  const e = lastList.find((x) => x.id === id);
  const spec = e && previewSpec(e);
  if (!ph || !spec || !ph.querySelector('img')) return;
  if (!turnCanvas) {
    turnCanvas = document.createElement('canvas');
    turnCanvas.className = 'gar-turn';
    turnCanvas.setAttribute('aria-hidden', 'true');
  }
  if (!turn) turn = createSharedPreview(turnCanvas, { angle: GARAGE_3Q_ANGLE, zoom: garagePicZoom(spec), speed: TURN_SPEED, fps: TURN_FPS, active: () => turnCanvas.isConnected });
  if (turnId === id) return;
  stopTurn();
  turnId = id;
  ph.appendChild(turnCanvas);
  turn.show(spec);
  // the still steps aside once the first turning frame is drawn
  requestAnimationFrame(() => { if (turnId === id) ph.classList.add('spin'); });
}

// One card turns: the pointer's or the focused one (the latest of the two; a
// focus that a click gave does not count: the pointer has moved on), else on
// touch the tapped one.
function syncTurn(el) {
  const focus = document.activeElement;
  const focused = !aim.byPointer && focus && focus.classList && focus.classList.contains('gar-card') && el.contains(focus) ? focus.dataset.garageSelect : null;
  const id = turntableTarget({ hover: aim.hover, focus: focused, selected, touch: aim.touch, reduced: reducedMotion(), latest: aim.latest });
  clearTimeout(turnTimer);
  if (id === null) { stopTurn(); return; }
  if (id === turnId) return;
  // a short wait, so sweeping the mouse over the grid builds no models
  turnTimer = setTimeout(() => startTurn(el, id), turnId === null ? 110 : 40);
}

function bindTurntable(el) {
  const cardOf = (t) => (t && t.closest ? t.closest('.gar-card') : null);
  el.addEventListener('pointerover', (ev) => {
    aim.touch = ev.pointerType === 'touch' || ev.pointerType === 'pen';
    const c = ev.pointerType === 'mouse' ? cardOf(ev.target) : null;
    const id = c ? c.dataset.garageSelect : null;
    if (id === aim.hover) return;
    aim.hover = id;
    if (id) aim.latest = 'hover';
    syncTurn(el);
  });
  el.addEventListener('pointerdown', (ev) => { aim.touch = ev.pointerType === 'touch' || ev.pointerType === 'pen'; aim.downAt = performance.now(); });
  el.addEventListener('pointerleave', () => { aim.hover = null; syncTurn(el); });
  el.addEventListener('focusin', () => {
    aim.byPointer = performance.now() - aim.downAt < 500;
    if (!aim.byPointer) aim.latest = 'focus';
    syncTurn(el);
  });
  el.addEventListener('focusout', () => setTimeout(() => syncTurn(el), 0));
}

// De keuze van de soort bovenaan: een teken met één woord per soort (Alles alleen bij meer dan één soort).
function tabsHtml(list) {
  return choices(garageTabCounts(list).map((t) => ({ id: t.id, icon: CAT_ICOON[t.id] || 'auto', label: t.label })), view.cat, { attr: 'data-garage-cat', label: 'Soort voertuig' });
}

// Onderaan het raster: hoeveel er nog te ontdekken zijn, zonder te verklappen welke (een stippeltegel, geen zin).
function meerHtml() {
  return lastVerborgen > 0 ? `<div class="ds-z-tegel ds-z-tegel--dicht ds-z-tegel--laag gar-meer">${icoon('vraag')}<span class="ds-z-tegel__naam">Nog ${lastVerborgen}</span><small>te ontdekken</small></div>` : '';
}

function listHtml(list) {
  const shown = shownList(list);
  if (!shown.length) {
    return '<div class="gar-leeg ds-z-leeg"><span class="ds-z-leeg__beeld">' + icoon('zoek', { cls: 'gar-ic' }) + '</span>' +
      '<h3 class="ds-z-leeg__kop">Niks hier</h3>' +
      '<button type="button" class="ds-z-knop ds-z-knop--secundair" data-garage-cat="all">Alle soorten</button></div>';
  }
  return `<div class="ds-z-raster ga-raster" style="--ds-kol:3">${shown.map(row).join('')}${meerHtml()}</div>`;
}

function pickShown(el) {
  const keepId = keepSelection(shownList(lastList), selected);
  if (keepId == null) { disposeGarageViewer(); const box = el.querySelector('.gar-viewer'); if (box) box.innerHTML = ''; return; }
  selectGarageVehicle(el, keepId);
}

function refreshList(el) {
  const tools = el.querySelector('.ga-keuze');
  if (!tools || !el.querySelector('.gar-list')) return;
  stopTurn();
  cancelSnapshots(PIC_GROUP);
  cancelSnapshots(VIEWER_GROUP);
  aim.hover = null;
  tools.innerHTML = tabsHtml(lastList);
  el.querySelector('.gar-list').innerHTML = listHtml(lastList);
  fillPics(el);
  pickShown(el);
}

function bindToolbar(el) {
  if (el.dataset.garBound) return;
  el.dataset.garBound = '1';
  bindTurntable(el);
  // #999: scrolt de lijst naar kaarten zonder beeld, dan komen die vooraan de wachtrij
  let scrolT = 0;
  el.addEventListener('scroll', (ev) => {
    if (!ev.target || !ev.target.classList || !ev.target.classList.contains('gar-list')) return;
    clearTimeout(scrolT);
    scrolT = setTimeout(() => fillPics(el, true), 120);
  }, true);
  el.addEventListener('click', (ev) => {
    const c = ev.target.closest('[data-garage-cat]');
    if (!c) return;
    view.cat = c.dataset.garageCat; view.eigen = true;
    refreshList(el);
    const again = el.querySelector(`[data-garage-cat="${view.cat}"]`);
    if (again) again.focus({ preventScroll: true });
  });
}

export function renderGaragePanel(el, world, msg = '') {
  initGarageStyles(); // het paneel kan zonder phone.js openen; de stijl hoort er dan ook te zijn
  bindToolbar(el);
  const alle = getGarageCatalog(world);
  const telling = knownCount(alle);
  const list = visibleList(alle);
  const tabsNu = garageTabCounts(list); // Alles bestaat pas bij meer dan één soort; anders is de enige tab de keuze
  if (tabsNu.length && (!view.eigen || !tabsNu.some((t) => t.id === view.cat))) view.cat = tabsNu.some((t) => t.id === 'all') && !view.eigen ? 'all' : tabsNu.some((t) => t.id === view.cat) ? view.cat : tabsNu[0].id;
  lastList = list;
  lastVerborgen = telling.verborgen;
  el.dataset.sub = ''; // geen aantallen in het menu (ADR 0096): de tegels zeggen wat je hebt
  if (el.querySelector('.ga-blad')) {
    // het blad staat er al (een melding na een actie, of het tabblad weer open): alleen de keuze, de lijst en het detail verversen
    refreshList(el);
  } else {
    el.innerHTML = '<div class="ds-z-blad ds-z-blad--twee ga-blad"><header class="ds-z-blad__kop ga-keuze">' + tabsHtml(list) + '</header>' +
      '<div class="ds-z-blad__hoofd gar-list"></div><aside class="ds-z-blad__naast gar-viewer" aria-live="polite" aria-label="Details"></aside></div>';
    aim.hover = null;
    disposeGarageViewer();
    el.querySelector('.gar-list').innerHTML = listHtml(list);
    fillPics(el);
    pickShown(el);
  }
  if (msg && selected) selectGarageVehicle(el, selected, msg);
}
