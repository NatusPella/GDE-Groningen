// Het blok "Handel met medespelers" in het tabblad Erf en opslag van de boerderij (#1380): je opslag aanbieden aan een medespeler voor de eerlijke prijs, en zien wat er open staat.
// De regels en het net zitten in loopbaanhandelboer.js en loopbaanhandelnet.js; dit is alleen het scherm. De koper antwoordt met J of N in het spel zelf (een aanbod verloopt als nee).
// Alleen met een sessie en medespelers: zonder anderen toont het blok niets. Een gast handelt met zijn eigen erven, de host met de zijne (geen hostrecht).
import { holdingButton } from './holdingcards.js';
import { escapeHtml as esc } from './htmlescape.js';
import { keyTextHtml } from './keycap.js';
import { euro } from './geldtekst.js';
import * as HB from './loopbaanhandelboer.js';
import { startWedstrijd, startCompetitie, wedView } from './wedstrijdnet.js';

const btn = (act, text, extra = '', uit = false) => holdingButton('data-bh', act, text, extra, uit, false);

export function boerHandelHtml(w, bd) {
  const v = HB.boerHandelView(w, bd);
  if (!v.partners.length && !v.open.length && !wedView(w)) return '';
  const naamVan = (slot) => { const p = v.partners.find((x) => x.slot === slot); return p ? p.naam : 'een medespeler'; };
  const open = v.open.map((o) => `<div class="bd-rij" data-bh-open="${esc(o.id)}"><span class="bd-naam">${o.kg} kg ${esc(o.naam.toLowerCase())} voor ${euro(o.prijs)}, aangeboden aan ${esc(naamVan(o.naarSlot))}</span><span class="bd-acties">${btn('trek', 'Intrekken', ` data-id="${esc(o.id)}"`)}</span></div>`).join('');
  const rijen = v.voorraad.map((r) => `<div class="bd-rij" data-bh-goed="${esc(r.goed)}"><span class="bd-naam"><b>${esc(r.naam)}</b><span class="bd-feiten"><span>${r.kg} kg in je opslag</span><span>${euro(r.prijs)} per 10 kg</span></span></span><span class="bd-acties">${r.kg >= HB.STAP_KG ? v.partners.map((p) => btn('bied', `10 kg aan ${esc(p.naam)}`, ` data-goed="${esc(r.goed)}" data-to="${p.slot}"`)).join(' ') : ''}</span></div>`).join('');
  const wed = wedHtml(w, v.partners.length > 0);
  return `${wed}<h3 class="m-h3">Handel met medespelers</h3><p class="mut">Verkoop een partij uit je opslag aan een medespeler. ${keyTextHtml('De ander zegt {J} of {N}')}; zegt hij ja, dan betaalt hij en staat het in zijn opslag. Past het daar niet, dan gaat het niet door.</p>${rijen || '<p class="bd-melding">Je opslag is leeg.</p>'}${open}`;
}

// De oogstwedstrijd (wedstrijdnet.js): een knop om er een te beginnen, de stand terwijl hij loopt en de uitslag erna.
function wedHtml(w, kanStarten) {
  const d = wedView(w);
  if (d && d.soort === 'competitie') return '';   // die staat in het Club-scherm (clubui.js)
  const tijd = (sec) => `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`;
  if (!d || (d.fase === 'klaar' && !d.uitslag)) return kanStarten ? `<h3 class="m-h3">Oogstwedstrijd</h3><p class="mut">Wie in vijf minuten het meeste aflevert wint prijsgeld. Niemand legt in.</p><p>${btn('wedstart', 'Begin een oogstwedstrijd')}</p>` : '';
  const rijen = d.rijen.map((r) => `<div class="bd-rij" data-bh-wed="${r.slot}"><span class="bd-naam">${r.ik ? '<b>Jij</b>' : esc(r.naam)}</span><span>${r.kg} kg</span></div>`).join('');
  if (d.fase === 'bezig') return `<h3 class="m-h3">Oogstwedstrijd</h3><p class="mut">Nog ${tijd(d.rest)}. Lever af op je erf: elke kilo telt.</p>${rijen}`;
  const u = d.uitslag ? d.uitslag.uitslag.map((r) => `<div class="bd-rij"><span class="bd-naam">${r.plek}. ${r.naam === 'Jij' ? '<b>Jij</b>' : esc(r.naam)}</span><span>${r.kg} kg${r.prijs ? `, ${euro(r.prijs)}` : ''}</span></div>`).join('') : '';
  return `<h3 class="m-h3">Oogstwedstrijd afgelopen</h3>${u}${kanStarten ? `<p>${btn('wedstart', 'Nog een keer')}</p>` : ''}`;
}

// Een klik op een knop van het blok (dataset van de knop). Geeft { ok, text }.
export function boerHandelKlik(w, d, bd) {
  if (d.bh === 'bied') return HB.boerHandelBied(w, Number(d.to), d.goed, 1, bd);
  if (d.bh === 'wedstart') return startWedstrijd(w);
  if (d.bh === 'compstart') return startCompetitie(w);
  if (d.bh === 'trek') return HB.boerHandelTrekIn(w, d.id);
  return { ok: false, text: '' };
}
