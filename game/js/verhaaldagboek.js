// Verhaal > Dagboek (S7, #1479; koppelnotitie in docs/STORYRECAP.md punt 2): bovenaan "Tot nu toe" (buildRecap: waar staan we,
// laatst gedaan, nu, wie is wie), daaronder het dagboek (diaryEntries): per gespeelde stap één alinea in de woorden van Tammo of
// Tessa, de nieuwste eerst, zonder datum. Alles volgt uit de verhaalstand van deze speler; storyrecap.js houdt het spoilervrij
// (alleen wie je al ontmoet hebt, geen doelregel die een nog onbekend personage noemt).
//
// Samen spelen: elke speler ziet zijn eigen dagboek (de eigen gedane stappen uit getStorySteps, per speler #429). Niets wordt
// verstuurd of bewaard: het dagboek wordt elke keer opnieuw afgeleid, dus het kan de voortgang nooit tegenspreken.
import { buildRecap, diaryEntries } from './storyrecap.js';
import { escapeHtml as esc } from './htmlescape.js';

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

// Pure: de HTML van het tabblad. `data` = { steps, stand, dossiers, parts, why }.
export function dagboekHtml(data) {
  const { steps = [], stand = [], dossiers = [], parts = {}, why = {} } = data || {};
  const { done, gespeeld, current } = dagboekInvoer(steps, stand);
  let recap = null;
  try { recap = buildRecap({ steps, done, dossiers, parts, why, current: current || undefined }); } catch (e) { recap = null; }
  const items = diaryEntries({ steps, done: gespeeld }).reverse();
  const rows = recap ? recap.rows : [];
  const tot = rows.length
    ? `<section class="db-recap ds-zeef ds-z-kaart" aria-labelledby="db-recap-kop"><h2 class="db-kop" id="db-recap-kop">Tot nu toe</h2><dl class="db-rows">${rows.map(([k, v]) => `<dt>${esc(k)}</dt><dd>${esc(v)}</dd>`).join('')}</dl></section>`
    : '';
  const lijst = items.length
    ? `<ol class="db-lijst" aria-label="Dagboek, nieuwste eerst">${items.map((e) => `<li class="db-item" tabindex="0"><span class="db-titel">${esc(e.titel)}</span>${e.door ? `<span class="db-door">${esc(e.door)}</span>` : ''}<p class="db-tekst">${esc(e.tekst)}</p></li>`).join('')}</ol>`
    : '<p class="db-leeg mut">Nog niets in het dagboek. Na je eerste verhaalstap schrijven Tammo en Tessa hier op wat er gebeurde.</p>';
  return `<div class="db-wrap">${tot}<section class="db-boek" aria-labelledby="db-boek-kop"><h2 class="db-kop" id="db-boek-kop">Dagboek</h2>${lijst}</section></div>`;
}

export const DAGBOEK_CSS = `
#pause-menu .db-wrap { display: grid; grid-template-columns: minmax(0, 2fr) minmax(0, 3fr); gap: var(--ds-s-6); padding-top: 16px; min-height: 0; height: 100%; }
#pause-menu .db-recap { align-self: start; }
#pause-menu .db-kop { margin: 0 0 var(--ds-s-3); font-family: var(--ds-font-zeef-kop); font-weight: 800; font-size: var(--ds-t-subkop); letter-spacing: var(--ds-ls-label); color: var(--ds-c-ink-inkt); }
#pause-menu .db-rows { display: grid; grid-template-columns: max-content minmax(0, 1fr); gap: var(--ds-s-2) var(--ds-s-4); margin: 0; }
#pause-menu .db-rows dt { font-family: var(--ds-font-zeef-kop); font-weight: 800; color: var(--ds-c-ink-bord); }
#pause-menu .db-rows dd { margin: 0; color: var(--ds-zeef-tx); }
#pause-menu .db-boek { min-height: 0; overflow-y: auto; padding-right: var(--ds-s-3); }
#pause-menu .db-lijst { list-style: none; margin: 0; padding: 0; display: grid; grid-template-columns: repeat(auto-fill, minmax(240px, 1fr)); gap: var(--ds-s-4); }
#pause-menu .db-item { padding: var(--ds-s-3) var(--ds-s-4); border: var(--ds-lijn-zeef) solid var(--ds-c-ink-inkt); border-radius: var(--ds-r); box-shadow: var(--ds-schaduw-hard-klein); background: var(--ds-zeef-bg); color: var(--ds-zeef-tx); }
#pause-menu .db-item:focus-visible, html.pad-active #pause-menu .db-item:focus { outline: 3px solid var(--ds-c-ink-bord); outline-offset: 2px; }
#pause-menu .db-titel { font-family: var(--ds-font-zeef-kop); font-weight: 800; }
#pause-menu .db-door { margin-left: var(--ds-s-3); font-size: var(--ds-t-hulp); color: var(--ds-c-inkt-zacht); }
#pause-menu .db-tekst { margin: var(--ds-s-1) 0 0; max-width: 64ch; }
@media (max-width: 1100px) { #pause-menu .db-wrap { grid-template-columns: minmax(0, 1fr); height: auto; } #pause-menu .db-boek { overflow: visible; } }
`;
