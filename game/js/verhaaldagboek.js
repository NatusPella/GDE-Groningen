// Verhaal > Dagboek (S7, #1479; koppelnotitie in docs/STORYRECAP.md punt 2): per gespeelde stap (diaryEntries) een tegel met beeld,
// titel en hoofdstuk, de nieuwste eerst, zonder datum; de tekst in de woorden van Tammo of Tessa na kiezen. "Tot nu toe" (buildRecap:
// waar staan we, laatst gedaan, nu, wie is wie) is een knop eronder. Alles volgt uit de verhaalstand van deze speler; storyrecap.js houdt het spoilervrij
// (alleen wie je al ontmoet hebt, geen doelregel die een nog onbekend personage noemt).
//
// Samen spelen: elke speler ziet zijn eigen dagboek (de eigen gedane stappen uit getStorySteps, per speler #429). Niets wordt
// verstuurd of bewaard: het dagboek wordt elke keer opnieuw afgeleid, dus het kan de voortgang nooit tegenspreken.
import { buildRecap, diaryEntries } from './storyrecap.js';
import { escapeHtml as esc } from './htmlescape.js';
import { icoon } from './icons.js';
import { partName } from './storyarc.js';
import { storyPicture } from './storyline.js';

// Pure: de invoer voor storyrecap uit de stappen van het verhaal (STEPS, met lead) en de stand van deze speler
// (getStorySteps: done, skipped, current). Een overgeslagen stap telt als gedaan voor "waar staan we", niet voor het dagboek.
export function dagboekInvoer(steps, stand) {
  const done = new Set(), gespeeld = new Set();
  let current = null;
  for (const s of stand || []) {
    if (s.done) { done.add(s.id); if (!s.skipped) gespeeld.add(s.id); }
    if (s.current) current = s.id;
  }
  const cur = current ? (steps || []).find((s) => s.id === current) || null : null;
  return { done, gespeeld, current: cur };
}

const TILES = 6; // the newest (two rows of three, nothing cut off); older ones come with one button
const picture = (stepId) => storyPicture([...String(stepId)].reduce((n, c) => n + c.charCodeAt(0), 0));

// Pure: the HTML of the tab (ADR 0096): tiles with a picture, the title and the chapter; the text of one entry only after choosing it
// (bindDiary). `data` = { steps, stand, dossiers, parts, why }.
export function dagboekHtml(data) {
  const { steps = [], stand = [], dossiers = [], parts = {}, why = {} } = data || {};
  const { done, gespeeld, current } = dagboekInvoer(steps, stand);
  let recap = null;
  try { recap = buildRecap({ steps, done, dossiers, parts, why, current: current || undefined }); } catch (e) { recap = null; }
  const items = diaryEntries({ steps, done: gespeeld }).reverse();
  const rows = recap ? recap.rows : [];
  const soFar = rows.length
    ? `<button type="button" class="ds-z-knop ds-z-knop--secundair" data-db-recap>${icoon('verhaal')}<span>Tot nu toe</span></button>` +
      `<template data-db-recap-tekst><h3>Tot nu toe</h3><dl class="db-rows">${rows.map(([k, v]) => `<dt>${esc(k)}</dt><dd>${esc(v)}</dd>`).join('')}</dl></template>`
    : '';
  const older = items.length > TILES ? `<button type="button" class="ds-z-knop ds-z-knop--secundair" data-db-older>${icoon('tijd')}<span>Ouder</span></button>` : '';
  const list = items.length
    ? `<ol class="db-lijst" aria-label="Dagboek, nieuwste eerst">${items.map((e, i) => `<li${i >= TILES ? ' hidden' : ''}><button type="button" class="db-item" data-db="${esc(e.stepId)}">` +
      `<img src="${picture(e.stepId)}" alt="" loading="lazy" decoding="async"><span class="db-titel">${esc(e.titel)}</span><span class="db-door">${esc(partName(e.part))}</span>` +
      `<template><h3>${esc(e.titel)}</h3>${e.door ? `<p class="db-wie">${esc(e.door)}</p>` : ''}<p>${esc(e.tekst)}</p></template></button></li>`).join('')}</ol>`
    : `<div class="ds-z-leeg db-leeg"><span class="ds-z-leeg__beeld">${icoon('verhaal')}</span><p class="ds-z-leeg__kop">Nog niets in het dagboek</p>` +
      '<button type="button" class="ds-z-knop" data-goto-sub="verhaal:opdrachten">Naar het verhaal</button></div>';
  return `<div class="db-wrap"><div class="db-boek">${list}<div class="al-voet">${soFar}${older}</div></div><aside class="db-lees" aria-live="polite" hidden></aside></div>`;
}

/** Choosing a tile shows its text on the right; only that part changes. */
export function bindDiary(host) {
  if (!host || host.dataset.diaryBound) return;
  host.dataset.diaryBound = '1';
  host.addEventListener('click', (e) => {
    const t = e.target.closest && e.target.closest('[data-db], [data-db-recap], [data-db-older]');
    if (!t) return;
    if (t.matches('[data-db-older]')) {
      for (const li of host.querySelectorAll('.db-lijst > li[hidden]')) li.hidden = false;
      const next = host.querySelectorAll('[data-db]')[TILES];
      if (next) next.focus();
      t.remove();
      return;
    }
    const side = host.querySelector('.db-lees');
    const source = t.matches('[data-db-recap]') ? host.querySelector('[data-db-recap-tekst]') : t.querySelector('template');
    for (const b of host.querySelectorAll('[data-db]')) b.setAttribute('aria-pressed', String(b === t));
    side.replaceChildren(source.content.cloneNode(true));
    side.hidden = false;
  });
}
