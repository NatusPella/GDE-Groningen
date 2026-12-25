// Album > Buurten (ADR 0096): the neighbourhoods close to you as pins on a small map and on the right the chosen one with at most five ticks
// and one button. All areas, the titles, the houses and the policy shop are one step further (veroverdpanel.js). Pure strings, no DOM.
// Samen spelen: every player sees their own areas and progress; nothing goes over the network.
import { icoon } from './icons.js';
import { escapeHtml as esc } from './htmlescape.js';
import { pinMapHtml } from './pinmap.js';
import * as G from './gebieden.js';
import { zichtbareGebieden, toestandVan } from './gebiedtoestand.js';

const PINS = 8;
const SMALL = ['buurt', 'wijk', 'woonplaats'];
const STATE = {
  veroverd: ['vlag', 'Veroverd'],
  bezig: ['kompas', 'Bezig'],
  zichtbaar: ['oog', 'Gezien'],
  onzichtbaar: ['vraag', 'Onbekend'],
};
const KIND_SIGN = { missie: 'vlag', baan: 'tas', spel: 'spel', vondst: 'zoek', geheim: 'vraag', plek: 'plek' };

/** The areas closest to the player, with their state. o: getOverzicht(); at: {x, y} or null. */
export function nearAreas(o, at, max = PINS) {
  if (!o) return [];
  const visible = zichtbareGebieden(o.ind, o.profiel.bezocht);
  const rows = o.overzicht.flatMap((n) => n.gebieden).filter((r) => SMALL.includes(r.gebied.niveau));
  const far = (r) => (at ? Math.hypot(r.gebied.x - at.x, r.gebied.y - at.y) : 0);
  return rows
    .map((r) => ({ ...r, state: toestandVan(r, visible), far: far(r) }))
    .sort((a, b) => a.far - b.far)
    .slice(0, max);
}

export function areaDetailHtml(o, row) {
  if (!row) return '';
  const [sign, word] = STATE[row.state] || STATE.zichtbaar;
  const have = G.voortgang(o.profiel, o.ind, row.gebied.id).perSoort;
  const lines = G.SOORTEN.filter((s) => have[s.id])
    .slice(0, 5)
    .map((s) => {
      const done = have[s.id].klaar >= have[s.id].totaal;
      return `<li class="al-vink${done ? ' al-vink--klaar' : ''}">${icoon(KIND_SIGN[s.id] || 'vlag')}<span>${esc(s.naam)}</span><i role="img" aria-label="${done ? 'gedaan' : 'nog niet'}">${done ? icoon('vinkje') : ''}</i></li>`;
    })
    .join('');
  const name = row.state === 'onzichtbaar' ? 'Onbekend' : row.gebied.naam;
  return (
    `<h3>${esc(name)}</h3><p class="al-staat">${icoon(sign)}<span>${word}</span></p><ul class="al-vinken">${lines}</ul>` +
    `<button type="button" class="ds-z-knop" data-area-map="${esc(row.gebied.id)}" data-goto="map">${icoon('kaart')}<span>Op de kaart</span></button>`
  );
}

function areaPins(areas, chosen) {
  return pinMapHtml(
    areas.map((r) => ({
      id: r.gebied.id,
      x: r.gebied.x,
      y: r.gebied.y,
      icon: (STATE[r.state] || STATE.zichtbaar)[0],
      own: r.state === 'veroverd',
      label: `${r.state === 'onzichtbaar' ? 'Onbekend' : r.gebied.naam}, ${(STATE[r.state] || STATE.zichtbaar)[1].toLowerCase()}`,
    })),
    chosen,
    { attr: 'data-area', label: 'Buurten bij jou' },
  );
}

export function areasHtml(o, areas, chosen) {
  const full =
    `<div class="al-voet"><button type="button" class="ds-z-knop ds-z-knop--secundair" data-area-full="gebieden">${icoon('lijst')}<span>Alle gebieden</span></button>` +
    `<button type="button" class="ds-z-knop ds-z-knop--secundair" data-area-full="beleid">${icoon('winkel')}<span>Beleidswinkel</span></button></div>`;
  if (!areas.length) {
    return (
      `<div class="al-buurten al-buurten--leeg"><div class="ds-z-leeg"><span class="ds-z-leeg__beeld">${icoon('kaart')}</span><h3 class="ds-z-leeg__kop">Nog geen buurten</h3>` +
      '<p class="ds-z-leeg__tekst">Zodra de gebieden geladen zijn, staat hier je buurt.</p><button type="button" class="ds-z-knop" data-goto="map">Naar de kaart</button></div>' +
      full +
      '</div>'
    );
  }
  const row = areas.find((r) => r.gebied.id === chosen) || areas[0];
  return `<div class="al-buurten"><div class="al-buurten__kaart">${areaPins(areas, row.gebied.id)}${full}</div><aside class="al-buurt" data-area-detail aria-label="Gekozen buurt">${areaDetailHtml(o, row)}</aside></div>`;
}
