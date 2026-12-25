// Pauzemenu › Cheats: the cheats as rows in the menu's own style (switches,
// quiet buttons, ??? for the locked ones, folded away). The one in focus is
// explained beside the list. State and effects live in cheats.js.
import { icoon } from './icons.js';
import { keyTextHtml } from './keycap.js';
import { CHEATS } from './cheatlist.js';
import { ACHIEVEMENTS } from './achievements.js';
import { STEPS, STEP_ALIAS } from './storyarc.js';
import {
  isAvailable, isCheatOn, setCheat, achievementsBlocked, cheatsBusy, blockedReason,
  spawnChoices, spawnVehicleHere,
} from './cheats.js';
import { grid } from './dsvisual.js';
import { cheatsUit, CHEATS_UIT_TEKST } from './coopgroep.js';
import { impact, summaryLine, pressToggle, onSelect } from './cheatsuilogic.js';
import { escapeHtml as esc } from './htmlescape.js';

const KIND = { car: 'Auto', bike: 'Fiets', scooter: 'E-step', boat: 'Boot', heli: 'Heli' };

// A sign per cheat; a cheat without one gets the dice.
const ICONS = { teleport: 'plek', voertuig: 'auto', zwaartekracht: 'parachute', grotekoppen: 'speler', gronings: 'tekst', zomeravond: 'zon', nachtstad: 'maan', geenverkeer: 'bank', fietsenstad: 'fiets', stilleweg: 'wind', brommerstad: 'scooter', avondspits: 'route', oranjekoorts: 'ster', regenboogverkeer: 'spuit', minimobielen: 'mand', alleentrekkers: 'tractor', reuzenwagens: 'vrachtwagen', kliko: 'bak', trekkerlimo: 'kroon', spiegelstad: 'omdraaien', disco: 'idee', kleinemensjes: 'samen', reuzenduif: 'duif', altijdgroen: 'vinkje', slowmo: 'zandloper', duivenstorm: 'duif', storm: 'regen', geenpolitie: 'schild', eeuwig: 'ei' };
const iconOf = (c) => icoon(ICONS[c.id] || 'dobbelsteen');

let picker = false;
let msg = '';
let sel = null;
let lastW = null;
let st = { pending: null }; // cheat waiting for its confirming press (#161)
const TROPHY = icoon('prestaties');
const TROPHY_OFF = TROPHY.replace('</svg>', '<path d="M40 40L216 216" stroke="currentColor" stroke-width="16" stroke-linecap="round"/></svg>');

function hintOf(c) {
  if (c.hint) return c.hint;
  const st = c.step && STEPS.find((x) => x.id === (STEP_ALIAS[c.step] || c.step));
  if (st) return `Speel het verhaal tot en met "${st.title}"`;
  if (c.ach) {
    const a = ACHIEVEMENTS.find((x) => x.id === c.ach);
    return a ? `Haal de prestatie "${a.title}"` : 'Haal een prestatie';
  }
  return '';
}

const noteOf = (c) => (c.safe || c.id === 'teleport' || c.id === 'voertuig' ? 'Prestaties blijven aan, ook tijdens missies.' : 'Niet tijdens missies en filmpjes. Prestaties staan uit zolang hij aan staat.');

// A tile per cheat (ADR 0096): a sign and its name; what it does stands beside the grid for the one in focus (and in the tile for a screen reader).
const descOf = (c) => (c.desc ? `<span class="pm-sr">${esc(c.desc)}</span>` : '');
const tegel = (c, cls, attrs, extra = '') => `<button type="button" class="ds-z-tegel ds-z-tegel--laag ch-tegel${cls}" data-cheat-row="${c.id}" ${attrs}>${iconOf(c)}<span class="ds-z-tegel__naam">${esc(c.name)}</span>${extra}</button>`;

function lockedRow(c) {
  return `<div class="ds-z-tegel ds-z-tegel--laag ds-z-tegel--dicht ch-tegel" tabindex="0" data-cheat-row="${c.id}">${icoon('slot')}<span class="ds-z-tegel__naam">Nog dicht</span><span class="pm-sr">${esc(hintOf(c))}</span></div>`;
}

function actionRow(c, w) {
  const busy = blockedReason(w);
  const uit = busy && (c.id === 'teleport' || c.id === 'voertuig');
  const attrs = c.id === 'teleport' ? 'data-cheat-act="teleport"' : c.id === 'voertuig' ? `data-cheat-act="picker" aria-expanded="${picker}"` : 'aria-disabled="true"';
  return tegel(c, '', attrs + (uit ? ' disabled' : ''), descOf(c));
}

// The cars to choose from, under the grid once "Voertuig hier" is open
function pickerRow(w) {
  if (!picker || blockedReason(w) || !isAvailable('voertuig')) return '';
  return '<div class="st-pick ch-pick">' + spawnChoices(w).map((v) => `<button type="button" class="m-chip" data-cheat-spawn="${esc(v.id)}">${esc(v.label)} <span>${KIND[v.kind] || ''}${v.own ? '' : ' · showroom'}</span></button>`).join('') + '</div>';
}

function toggleRow(c) {
  const on = isCheatOn(c.id), hinder = impact(c) === 'hindert', ask = st.pending === c.id;
  const stand = ask ? '<b class="ch-zeker">Bevestig</b>' : '';
  return tegel(c, on ? ' ds-z-tegel--op' : '', `data-cheat-toggle="${c.id}" aria-pressed="${on}"`,
    `${stand}${on ? `<span class="ch-aan">${icoon('vinkje', { label: 'Aan' })}</span>` : ''}${descOf(c)}${hinder ? '<span class="pm-sr">Zet prestaties uit</span>' : ''}`);
}

// #895: de regel over prestaties staat één keer boven de lijst (en in het paneel), zodat je
// hem leest voordat je iets aanzet in plaats van erna.
function introOf(w) {
  const blocked = achievementsBlocked();
  if (cheatsUit(w)) return CHEATS_UIT_TEKST;
  if (blocked) return 'Prestaties staan uit zolang er een cheat aan staat (de uiterlijk-cheats en teleporteren tellen niet mee).';
  return 'Teleporteren, Voertuig hier en de uiterlijk-cheats laten je prestaties aan. Zet je een andere cheat aan, dan staan prestaties uit tot je hem weer uitzet.';
}

function paneHtml(w) {
  const c = CHEATS.find((x) => x.id === sel);
  const busy = cheatsBusy(w);
  // De prestatiesregel staat boven de lijst; het paneel herhaalt hem niet nog eens.
  // #1268: the hero already says Cheats and Een beetje vals spelen; the empty pane only says what to do
  if (!c) return `<h3>${TROPHY}</h3><p class="g st-msg" role="status">${esc(msg)}</p>`;
  const open = isAvailable(c.id);
  return `<h3 class="ch-naam">${open ? esc(c.name) : 'Nog dicht'}</h3>` +
    `<p>${open ? esc(c.desc) : esc(hintOf(c))}</p>` +
    (open ? `<p class="${impact(c) === 'veilig' ? 'g' : 'red'}">${impact(c) === 'veilig' ? 'Veilig voor prestaties. ' : 'Hindert prestaties. '}${noteOf(c)}</p>` : '') +
    (open && st.pending === c.id ? `<p class="red">Weet je het zeker? Prestaties gaan uit zolang hij aan staat. ${keyTextHtml('Druk nog eens {ENTER} (of {A}) om hem aan te zetten; een andere rij annuleert.')}</p>` : open && (!c.kind || c.kind === 'toggle') ? `<p class="mut">Bladeren verandert niets. ${keyTextHtml('Zet aan of uit met {ENTER} (of {A}) op de knop.')}</p>` : '') +
    '<span class="m-grow"></span>' +
    (busy ? '<p class="mut">Je bent nu bezig (missie, filmpje of uitdaging): alleen de uiterlijk-cheats doen nu mee.</p>' : '') +
    `<p class="g st-msg" role="status">${esc(msg)}</p>`;
}

// Fills the section; returns the sheet subtitle.
export function renderCheatsPanel(el, w) {
  lastW = w;
  const actions = CHEATS.filter((c) => c.kind === 'action' || c.kind === 'perk');
  const toggles = CHEATS.filter((c) => !c.kind || c.kind === 'toggle');
  const acts = actions.filter((c) => isAvailable(c.id));
  const open = toggles.filter((c) => isAvailable(c.id));
  const shut = [...actions, ...toggles].filter((c) => !isAvailable(c.id));
  if (sel && !CHEATS.some((c) => c.id === sel)) sel = null;
  const lit = toggles.filter((c) => isCheatOn(c.id)).length;
  const sum = summaryLine(CHEATS, isCheatOn);
  const n = CHEATS.length - shut.length;
  const tegels = [...acts.map((c) => actionRow(c, w)), ...open.map(toggleRow), ...shut.map(lockedRow)];
  el.innerHTML = `<div class="ds-z-blad ds-z-blad--twee ch-blad"><div class="ds-z-blad__hoofd">${grid(tegels, 4, 'ch-raster')}${pickerRow(w)}</div>` +
    `<aside class="ds-z-blad__naast"><div class="cheat-pane" aria-live="polite">${paneHtml(w)}</div><p class="m-note cheat-rule">${esc(sum.tone === 'red' ? sum.text : introOf(w))}</p></aside></div>`;
  return `${n} van ${CHEATS.length} vrijgespeeld${lit ? ` · ${lit} aan` : ''}`;
}

// Focus on a row shows what it does.
export function cheatsFocus(panel, el) {
  const r = el && el.closest && el.closest('[data-cheat-row]');
  if (!r || !panel.contains(r) || r.dataset.cheatRow === sel) return;
  sel = r.dataset.cheatRow;
  st = onSelect(st, sel);
  const pane = panel.querySelector('.cheat-pane');
  if (pane && lastW) pane.innerHTML = paneHtml(lastW);
}

// api: { teleport(), close(), rerender(focus) }. True when handled.
export function cheatsClick(e, w, api) {
  const act = e.target.closest('[data-cheat-act]');
  if (act) {
    const a = act.dataset.cheatAct;
    if (a === 'teleport') { msg = ''; picker = false; api.teleport(); return true; }
    if (a === 'picker') { picker = !picker; msg = ''; api.rerender('[data-cheat-act="picker"]'); return true; }
  }
  const tg = e.target.closest('[data-cheat-toggle]');
  if (tg) {
    const c = CHEATS.find((x) => x.id === tg.dataset.cheatToggle);
    const r = pressToggle(st, c, isCheatOn(c.id));
    st = { pending: r.pending };
    const geweigerd = r.do === 'apply' && !setCheat(c.id, r.value) && r.value && cheatsUit(w);
    msg = geweigerd ? CHEATS_UIT_TEKST : ''; // met meer spelers geen cheats (#452)
    api.rerender(`[data-cheat-toggle="${c.id}"]`);
    return true;
  }
  const sp = e.target.closest('[data-cheat-spawn]');
  if (sp) {
    const res = spawnVehicleHere(sp.dataset.cheatSpawn, w);
    if (res.ok) { picker = false; msg = ''; w.addMessage(res.text, 3, { kind: 'tip' }); api.close(); return true; }
    msg = res.text;
    api.rerender(`[data-cheat-spawn="${sp.dataset.cheatSpawn}"]`);
    return true;
  }
  return false;
}

export function resetCheatsPanel() {
  picker = false;
  msg = '';
  sel = null;
  st = { pending: null };
}
