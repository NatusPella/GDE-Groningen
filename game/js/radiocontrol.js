// De radio bedienen zonder menu (22-11, #988, #495): de pure regels, node-veilig (geen DOM, geen opslag, geen audio).
// radio.js (de glue) leest hier de N-toets (kort = volgende zender, vasthouden = het zenderwiel, Shift+N = aan of uit, Alt+N = vorige; sinds
// kwaliteitsronde 0.70, F3q: "switchen met N" zoals in de grote open-wereldspellen; daarvoor was kort aan of uit) en bouwt het
// zenderwiel; actionradial.js tekent het (hetzelfde wiel als het acties-wiel van de controller: Overzicht vasthouden) en gamepad.js stuurt de
// stick en de knoppen erheen. Op de controller bestaat er geen aparte radioknop: in een voertuig is geen knop vrij (#495), dus staat de radio
// in het acties-wiel (controls.js WHEEL_ITEMS: radio, zender, vorige zender, zenders) en te voet is de D-pad omhoog de N-toets zelf.
// scripts/radiocontrol_test.mjs loopt alles in node. Alle namen zijn verzonnen (radiochannels.js).
import { PAD_MAPS, PAD_COOP, PAD_BUTTONS, WHEEL_HOLD_MS, wheelItemsFor } from './controls.js';
import { OFF_ID, wheelPages, startSegment, segmentResult } from './radiowiel.js';

// Het zenderwiel is sinds 30-11 een echt wiel (radiowiel.js): een cirkel met een vak per te kiezen zender en een vak Uit.
// list: channelList() uit radio.js; alleen een zender met status 'open' komt erin (geen Binnenkort, geen geheime die niet gevonden is).
export const RADIO_OFF = OFF_ID;
export const radioDialPages = (list, opts = {}) => wheelPages(list, opts);
// Het vak waar het wiel op opent: de huidige zender (of Uit), anders het eerste.
export const radioDialRow = (pages) => startSegment((pages && pages[0] && pages[0].items) || []);
// Wat een gekozen vak doet: { type: 'uit' } | { type: 'zender', channel } | null.
export const radioDialResult = (it) => segmentResult(it);

// --- N: kort, vasthouden, met Shift of Alt -------------------------------------------------------------------------------------------
// Eén stap per beeld. pressed: de toets ging dit beeld omlaag; down: hij is ingedrukt; shift, alt: de wijzigers; dt in seconden;
// blocked: een menu of filmpje houdt de toets tegen. Geeft 'next' (kort: bij het loslaten, zodat vasthouden niet ook een zender verder
// gaat), 'wheel' (na de houdtijd, één keer), 'toggle' (Shift+N: aan of uit, meteen), 'prev' (Alt+N, meteen) of null. De houdtijd is die
// van het acties-wiel. Wat 'next' doet als de radio uit staat (aan, met de zender die hij had) staat in radiocard.js tapAction.
export function createNKey({ holdS = WHEEL_HOLD_MS / 1000 } = {}) {
  let mode = '', held = 0;
  return {
    step({ pressed = false, down = false, shift = false, alt = false, dt = 0, blocked = false } = {}) {
      if (blocked) { mode = ''; held = 0; return null; }
      if (pressed) {
        held = 0;
        if (shift) { mode = 'klaar'; return 'toggle'; }
        if (alt) { mode = 'klaar'; return 'prev'; }
        mode = 'wacht';
      }
      if (mode === 'wacht') {
        if (!down) { mode = ''; return 'next'; }
        held += dt;
        if (held >= holdS) { mode = 'klaar'; return 'wheel'; }
        return null;
      }
      if (mode === 'klaar' && !down) mode = '';
      return null;
    },
    state: () => mode,
  };
}

// --- Samen spelen ------------------------------------------------------------------------------------------------------------------------
// De bestuurder kiest de zender van het voertuig; een passagier volgt hem en kan niet wisselen (radio aan of uit blijft zijn eigen keuze: de
// radio is lokaal). Passagier: in een echte sessie, in een voertuig, en niet achter het stuur. Gastheer: hij gaf het stuur aan een gast
// (coopWielSlot). Gast: hij zit in het voertuig van de host zonder bestuurder of het stuur van de bijrijder te zijn (coopBestuurder, coopWiel).
export function radioPassenger(w, inVehicle) {
  if (!w || !inVehicle || !w.coopNet || w.coopSolo) return false;
  if (w.coopRole === 'client') return !!w.coopInVoertuig && !w.coopBestuurder && !w.coopWiel;
  return w.coopWielSlot != null;
}
export const PASSENGER_TEXT = 'De bestuurder kiest de zender.';

// --- de routes per situatie (voor de docs en de tests) -------------------------------------------------------------------------
// Waar zit elke radioactie op het pad in een situatie van controls.js PAD_MAPS? Een eigen knop (D-pad omhoog is N te voet) of het acties-wiel.
// 'houd <knop>' is de eigen knop vasthouden: het zenderwiel, met het vak Uit.
// Geeft { toggle, next, prev, dial }: 'dpad-up' (een slot) of 'acties-wiel' of null; dial is een lijst (houd de N-knop, of het acties-wiel).
export function radioPaths(ctx, samen = false) {
  const map = PAD_MAPS[ctx];
  if (!map) return null;
  const co = (samen && PAD_COOP[ctx]) || {};
  const direct = PAD_BUTTONS.find((s) => (Object.hasOwn(co, s) ? co[s] : map[s]) === 'n') || null;
  const ids = new Set();
  for (const p of wheelItemsFor(ctx, { samen })) for (const it of p.items) ids.add(it.id);
  const via = (id) => (ids.has(id) ? 'acties-wiel' : null);
  const dial = [];
  if (direct) dial.push('houd ' + direct);
  if (ids.has('zenderwiel')) dial.push('acties-wiel');
  // F3q: de eigen knop (N) is kort de volgende zender en vasthouden het wiel (met Uit); aan of uit staat los in het acties-wiel
  return { toggle: via('radio') || (direct ? 'houd ' + direct : null), next: direct || via('zender'), prev: via('vorige-zender'), dial };
}
