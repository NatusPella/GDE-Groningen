// Download link of the web version (owner feedback 29-11: "een pagina waar je hem ook kan downloaden"): the browser build shows
// a "Downloaden" row in the main menu, a button in Over and, once per device, a small dismissible invitation in the main menu.
// All three open the static choice page with the downloads (web/start/index.html), in a new tab. On Pages the game lives under play/ and the
// choice page on the root: web/web.js stamps window.__gteWeb.home ('../'); a web build without a choice page (home '') has no Downloaden items.
// The address is that relative path against the game page. A plain link the player clicks himself (constitution 4): no fetch, no release lookup, no player data in the address.
// Only in the web build: not in Electron, not on Android (there the app is already installed). Pure parts run in Node:
// scripts/download_page_test.mjs.
import { KEYS } from './storagekeys.js';

export const DOWNLOAD_TEKST = {
  regel: 'Downloaden',
  uitleg: 'Ook als app: Windows, macOS, Linux, Android',
  knop: 'Download de volledige versie',
  over: 'Sneller laden, offline spelen en Samen spelen: download het spel voor Windows, macOS, Linux of Android.',
  uitnodiging: 'Ook als app: download voor Windows, macOS, Linux of Android',
  link: 'Download de volledige versie',
  sluit: 'Sluiten',
};

// The main-menu row (a normal row, below Instellingen; the keys 1 to 9, arrows, Enter and the controller reach it like any other row).
export const DOWNLOAD_RIJ = { id: 'downloaden', label: DOWNLOAD_TEKST.regel, uitleg: DOWNLOAD_TEKST.uitleg, icoon: 'download' };

// Is this the browser build? web/web.js sets window.__gteWeb; Electron (gdeDesktop, Electron user agent) and Android (Capacitor, gdeAndroid) are not.
export function isWebBuild(win = (typeof window !== 'undefined' ? window : null)) {
  if (!win || !win.__gteWeb) return false;
  if (win.gdeDesktop || win.Capacitor || win.gdeAndroid) return false;
  const ua = String((win.navigator && win.navigator.userAgent) || '');
  return !/Electron/i.test(ua);
}

// Is there a choice page to point to? Only the Pages build has one (web.js stamps home).
export function hasDownloadPage(win = (typeof window !== 'undefined' ? window : null)) {
  return isWebBuild(win) && typeof win.__gteWeb.home === 'string' && win.__gteWeb.home !== '';
}

// The fixed address: the choice page on the root of the site. No query, no hash, nothing of the player.
export function downloadUrl(base = (typeof document !== 'undefined' ? document.baseURI : 'file:///'), home = '../') {
  return new URL(home, base).href;
}

// Not during a film or a running mission (the player stays in the game), as with the report link.
export function downloadMag({ film = false, missie = false } = {}) { return !film && !missie; }

export function openDownload({ win = (typeof window !== 'undefined' ? window : null), film = false, missie = false } = {}) {
  if (!win || typeof win.open !== 'function' || !hasDownloadPage(win) || !downloadMag({ film, missie })) return false;
  try { win.open(downloadUrl(win.document ? win.document.baseURI : undefined, win.__gteWeb.home), '_blank', 'noopener,noreferrer'); return true; } catch (e) { return false; }
}

// The invitation: once per device (a flag in localStorage, no id), only in the web build, only in the main menu.
export function uitnodigingMag({ win = (typeof window !== 'undefined' ? window : null), storage } = {}) {
  if (!hasDownloadPage(win)) return false;
  try { return !(storage || win.localStorage).getItem(KEYS.downloadUitnodiging); } catch (e) { return false; }
}
export function uitnodigingGezien({ win = (typeof window !== 'undefined' ? window : null), storage } = {}) {
  try { (storage || win.localStorage).setItem(KEYS.downloadUitnodiging, '1'); return true; } catch (e) { return false; }
}
