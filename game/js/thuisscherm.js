// Het thuiskeuzescherm (#1372): Pauzemenu, Spel, Thuis. Toont de vier thuisstanden uit het verhaal (flat, opgeknapt, hoeve, museum) met hun
// voorwaarde en laat de speler kiezen welk huis "Thuis" is. De regels staan in thuiskeuze.js en homegrowth.js, de keuze in thuisstand.js.
// thuisSchermModel en thuisSchermHtml zijn puur (scripts/thuisscherm_test.mjs); renderThuisPanel en thuisKlik raken alleen het meegegeven element.
// Bediening: gewone knoppen, dus muis, pijltjes, Enter en de controller lopen via het pauzemenu.
// Samen spelen: ieder kiest zijn eigen thuis op zijn eigen scherm, met zijn eigen opslag. Geen stemming, geen hostrecht en niets over het net.
import { homeGrowth } from './homegrowth.js';
import { thuisKeuzes, HOEVE_THUIS, MUSEUM_THUIS } from './thuiskeuze.js';
import { huidigThuisNu, kiesThuisNu } from './thuisstand.js';
import { growthSnapNow } from './homegrowthlive.js';

const TEKST = {
  paddepoel: { open: 'Je eerste eigen plek. Je kunt er altijd terecht.' },
  opgeknapt: { open: 'De muur is geverfd en er staat een kast voor de papieren.', dicht: 'Gaat open na je eerste echte werk in het verhaal.' },
  [HOEVE_THUIS]: { open: 'Een tweede huis met een woonkeuken. Verhuizen hoeft niet.', dicht: 'Gaat open zodra het verhaal je de hoeve Zeldenrust geeft.' },
  [MUSEUM_THUIS]: { open: 'De muren tonen wat je deze zomer deed.', dicht: 'Gaat open aan het eind van het verhaal.' },
};

// Vier rijen in vaste volgorde: { id, naam, open, actief, kiesbaar, tekst }. 'opgeknapt' is een stand van de flat en dus niet te kiezen.
export function thuisSchermModel(snap, actiefId = 'paddepoel') {
  const g = homeGrowth(snap || {});
  const keuzes = thuisKeuzes(snap, null);
  const knap = g.stand !== 'kaal';
  const rij = (id, naam, open, kiesbaar) => ({ id, naam, open, kiesbaar: kiesbaar && open, actief: kiesbaar && actiefId === id, tekst: (open ? TEKST[id].open : TEKST[id].dicht) });
  const van = (id) => keuzes.find((k) => k.id === id);
  return [
    rij('paddepoel', van('paddepoel').naam, true, true),
    rij('opgeknapt', 'De flat opgeknapt', knap, false),
    rij(HOEVE_THUIS, van(HOEVE_THUIS).naam, van(HOEVE_THUIS).open, true),
    rij(MUSEUM_THUIS, van(MUSEUM_THUIS).naam, van(MUSEUM_THUIS).open, true),
  ];
}

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

function knop(r) {
  if (r.id === 'opgeknapt') return `<span class="mut">${r.open ? 'Zo ziet je flat er nu uit' : 'Nog op slot'}</span>`;
  if (r.actief) return `<button type="button" class="m-bp" data-thuis="${r.id}" aria-pressed="true">Dit is je thuis</button>`;
  if (!r.kiesbaar) return `<button type="button" class="m-bg" data-thuis="${r.id}" aria-disabled="true">Nog op slot</button>`;
  return `<button type="button" class="m-bg" data-thuis="${r.id}" aria-pressed="false">Maak dit je thuis</button>`;
}

export function thuisSchermHtml(model, melding = '') {
  return `<div class="m-list pm-slist">${model.map((r) => `<div class="m-li pm-row" data-thuis-rij="${r.id}"><span class="nm">${esc(r.naam)}<span class="mut">${esc(r.tekst)}</span></span>${knop(r)}</div>`).join('')}</div>`
    + `<p class="pm-status" role="status">${esc(melding)}</p>`
    + '<p class="pm-status">Je keuze bepaalt waar Thuis op de kaart, bij haltes en bij taxi’s naartoe wijst. De flat blijft altijd open. Bij Samen spelen kiest iedereen voor zichzelf.</p>';
}

export function renderThuisPanel(el, melding = '', snap = growthSnapNow()) {
  if (el) el.innerHTML = thuisSchermHtml(thuisSchermModel(snap, huidigThuisNu().id), melding);
}

// Een klik in het paneel: true als het een thuisknop was. Een huis op slot verandert niets.
export function thuisKlik(e, el, snap = growthSnapNow()) {
  const b = e && e.target && e.target.closest ? e.target.closest('[data-thuis]') : null;
  if (!b || !el) return false;
  const id = b.dataset.thuis;
  const rij = thuisSchermModel(snap, huidigThuisNu().id).find((r) => r.id === id);
  if (!rij) return false;
  let melding = 'Dit huis is nog op slot.';
  if (rij.kiesbaar) melding = kiesThuisNu(id, snap).ok ? `${rij.naam} is nu je thuis.` : melding;
  renderThuisPanel(el, melding, snap);
  const nieuw = el.querySelector(`[data-thuis="${id}"]`);
  if (nieuw && nieuw.focus) nieuw.focus();
  return true;
}
