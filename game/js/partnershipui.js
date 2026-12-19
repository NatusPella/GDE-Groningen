// Het blok "Samen boeren" in het tabblad Erf en opslag van de boerderij (Farming: maatschap en samen werken aan één veld): een maatschap oprichten, medespelers uitnodigen,
// inleggen en opnemen, voorstellen doen (een perceel kopen, de verdeling) en zien wie waar werkt. Alleen het scherm: de regels staan in partnership.js, het net in farmmultiplayer.js.
// Stemmen doe je in het spel zelf met J of N (een vraag in beeld). Zonder sessie met medespelers toont het blok alleen een korte uitleg. Niemand heeft hostrechten.
import { holdingButton } from './holdingcards.js';
import { escapeHtml as esc } from './htmlescape.js';
import { euro } from './geldtekst.js';
import { PERCELEN } from './percelen.js';
import * as FM from './farmmultiplayer.js';
import { summaryLines } from './fieldmaplayer.js';

const btn = (act, text, extra = '', off = false) => holdingButton('data-ms', act, text, extra, off, false);
export const DEPOSIT_STEPS = [100, 500, 2000];

export function partnershipHtml(w) {
  const v = FM.farmView(w);
  if (!v) return '';
  const mates = FM.peers(w);
  if (!v.maatschap) {
    if (!mates.length) return '<h3 class="m-h3">Samen boeren</h3><p class="mut">Met medespelers kun je een maatschap vormen: gezamenlijke percelen, machines en een kas, met een eerlijke verdeling van de winst.</p>';
    return `<h3 class="m-h3">Samen boeren</h3><p class="mut">Vorm een maatschap met je medespelers: gezamenlijke percelen en machines, beslissingen per stemming en de winst verdeeld zoals jullie afspreken.</p><p>${btn('maak', 'Maatschap oprichten')}</p>`;
  }
  const m = v.maatschap;
  const lines = summaryLines(w).slice(1).map((r) => `<div class="bd-rij"><span class="bd-naam">${esc(r)}</span></div>`).join('');
  const lid = new Set(m.leden.map((l) => l.lid));
  const uitnodigen = mates.filter((p) => !lid.has(p.lid)).map((p) => btn('nodig', `${esc(p.name)} uitnodigen`, ` data-lid="${esc(p.lid)}"`)).join(' ');
  const leggen = DEPOSIT_STEPS.map((n) => btn('inleg', `Inleggen ${euro(n)}`, ` data-n="${n}"`, w.money < n)).join(' ');
  const opnemen = btn('opname', `Opnemen ${euro(DEPOSIT_STEPS[0])}`, ` data-n="${DEPOSIT_STEPS[0]}"`, m.kas < DEPOSIT_STEPS[0]);
  const verdeling = ['gelijk', 'werk'].filter((x) => x !== m.modus).map((x) => btn('verdeling', x === 'gelijk' ? 'Winst gelijk verdelen' : 'Winst naar werk verdelen', ` data-modus="${x}"`)).join(' ');
  const kopen = PERCELEN.filter((p) => p.koop > 0 && !m.percelen.includes(p.id)).slice(0, 6).map((p) => btn('koop', `${esc(p.naam)} kopen (${euro(p.koop)})`, ` data-perceel="${esc(p.id)}" data-prijs="${p.koop}"`, m.kas < p.koop)).join(' ');
  const open = m.open.length ? `<p class="mut">Open stemmingen: ${m.open.length}. Je antwoordt met J of N als de vraag in beeld staat.</p>` : '';
  return `<h3 class="m-h3">Samen boeren: ${esc(m.naam)}</h3>${lines}${open}<p>${leggen} ${opnemen}</p>${uitnodigen ? `<p>${uitnodigen}</p>` : ''}<p>${verdeling}</p>${kopen ? `<details class="bz-uitklap"><summary class="ds-z-link">Een perceel voorstellen</summary><p>${kopen}</p></details>` : ''}<p>${btn('verlaat', 'Maatschap verlaten')}</p>`;
}

// Een klik op een knop van het blok (dataset van de knop). Geeft { ok, text }.
export function partnershipClick(w, d) {
  const label = (w.coopSelfName ? `Maatschap ${w.coopSelfName}` : 'Maatschap');
  switch (d.ms) {
    case 'maak': return FM.createPartnership(w, label);
    case 'nodig': return FM.nodigUit(w, d.lid);
    case 'inleg': return FM.inleg(w, Number(d.n));
    case 'opname': return FM.opname(w, Number(d.n));
    case 'verdeling': return FM.stelVoor(w, 'verdeling', { modus: d.modus });
    case 'koop': return FM.stelVoor(w, 'koop-perceel', { perceel: d.perceel, prijs: Number(d.prijs) });
    case 'verlaat': return FM.verlaat(w);
    default: return { ok: false, text: '' };
  }
}
