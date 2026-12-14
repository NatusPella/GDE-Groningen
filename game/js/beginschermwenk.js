// Web op de telefoon (#1610, audit2-platforms 8): zonder wenk speelt de webversie in een gewone browserbalk, zonder volledig scherm, en een browser
// op iOS mag de opslag van een site na een week zonder bezoek wissen (audit2-platforms 9). Op het beginscherm gezet draait het spel schermvullend en
// bewaart de browser de opslag langer. Dit is de pure beslissing: toon de wenk één keer na een paar bezoeken, nooit in de app, nooit op een computer.
// Puur (win is window of een nep): scripts/beginschermwenk_test.mjs. De kaart zelf (tonen en onthouden dat hij gezien is) staat in de aanroeper.

import { KEYS } from './storagekeys.js';

export const WENK_MIN_BEZOEKEN = 2;

const TEKST = {
  ios: 'Tik op het deelicoon en kies Zet op beginscherm. Dan speel je schermvullend en bewaart je telefoon je spel langer.',
  android: 'Open het browsermenu en kies Toevoegen aan startscherm. Dan speel je schermvullend.',
};

function soort(win) {
  const ua = String((win.navigator && win.navigator.userAgent) || '');
  if (/iPhone|iPad|iPod/i.test(ua) || (Number(win.navigator && win.navigator.maxTouchPoints) > 1 && /Macintosh/.test(ua))) return 'ios';
  if (/Android/i.test(ua)) return 'android';
  return null;
}

// Is dit al een beginschermspel (schermvullend)? iOS zet navigator.standalone, de rest display-mode.
export function isBeginschermSpel(win) {
  if (!win) return false;
  if (win.navigator && win.navigator.standalone === true) return true;
  try { return !!(win.matchMedia && win.matchMedia('(display-mode: standalone)').matches); } catch (e) { return false; }
}

// { soort, tekst } of null. bezoeken: hoe vaak dit spel in deze browser is geopend (de aanroeper telt); gezien: de speler sloot de wenk al.
export function beginschermWenk(win, { bezoeken = 0, gezien = false } = {}) {
  if (!win || gezien) return null;
  if (win.gdeDesktop && win.gdeDesktop.isDesktop) return null;
  if (win.gdeAndroid || win.Capacitor) return null;
  if (isBeginschermSpel(win)) return null;
  if (!(Number(bezoeken) >= WENK_MIN_BEZOEKEN)) return null;
  const s = soort(win);
  return s ? { soort: s, tekst: TEKST[s] } : null;
}

// De opslag eromheen (alleen op dit apparaat, geen speler- of sessiegegevens). De eerste aanroep van wenkVoorMenu per start telt één bezoek. Kapotte of geblokkeerde opslag geeft geen wenk en geen fout.
const geteldIn = new WeakSet(); // een bezoek is een start van het spel, niet elke keer dat het hoofdmenu opengaat
export function wenkVoorMenu({ win = (typeof window !== 'undefined' ? window : null), storage } = {}) {
  let st = storage;
  try { if (!st && win) st = win.localStorage; } catch (e) { st = null; }
  if (!win || !st) return null;
  let bezoeken = 0, gezien = false;
  try {
    bezoeken = Number(st.getItem(KEYS.beginschermBezoeken)) || 0;
    if (!geteldIn.has(st)) { geteldIn.add(st); bezoeken = Math.min(bezoeken + 1, 999); st.setItem(KEYS.beginschermBezoeken, String(bezoeken)); }
    gezien = !!st.getItem(KEYS.beginschermGezien);
  } catch (e) { return null; }
  return beginschermWenk(win, { bezoeken, gezien });
}
export function wenkGezien({ storage, win = (typeof window !== 'undefined' ? window : null) } = {}) {
  try { (storage || win.localStorage).setItem(KEYS.beginschermGezien, '1'); return true; } catch (e) { return false; }
}
