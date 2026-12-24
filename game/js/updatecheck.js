// Nieuwe versie melden (besluit eigenaar 01-12, ADR 0058, constitution 4): het spel haalt één klein JSON-bestand van GitHub op
// (update/latest.json op main: versie, datum en de downloadlinks van de laatste release) en zegt het als er een nieuwere versie is,
// met een knop die de downloadpagina in de browser van de speler opent. Alleen een gewone leesopvraag (GET, zonder cookies, account of
// gegevens van de speler, ook de eigen versie gaat niet mee), één keer per start, met een uitzetter in Instellingen (updateControle).
// Alles faalt zacht: zonder netwerk, bij een fout of een onleesbaar bestand gebeurt er niets en ziet de speler niets.
// Niet in de webversie (die is altijd de nieuwste), niet in de testruns en niet in een ontwikkelbouw (versie 'dev').
// Pure delen draaien ook in Node: scripts/updatecheck_test.mjs.

export const UPDATE_URL = 'https://raw.githubusercontent.com/NatusPella/GDE-Groningen/main/update/latest.json';
// Een link uit het bestand mag alleen naar de releases van dit project wijzen; alles anders wordt genegeerd.
export const RELEASE_PREFIX = 'https://github.com/NatusPella/GDE-Groningen/releases/';
const UPDATE_TIMEOUT = 8000;       // ms
export const UPDATE_MAX_BYTES = 16 * 1024; // het bestand is klein; groter is niet van ons
// 'windows' is de installer (ook voor oude versies, die alleen deze sleutel kennen); de zip en de portable hebben een eigen sleutel (ADR 0061).
const PLATFORMEN = ['windows', 'windows-zip', 'windows-portable', 'mac', 'linux', 'android'];
// Welk Windows-bestand bij welke bouw hoort (desktop/windistro.cjs geeft 'setup', 'zip' of 'portable').
const WINDOWS_SLEUTEL = { setup: 'windows', zip: 'windows-zip', portable: 'windows-portable' };

export const UPDATE_TEKST = {
  kop: 'Nieuwe versie',
  knop: 'Download de nieuwe versie',
  uitleg: 'Opent de downloadpagina in je browser',
  mislukt: 'De downloadpagina openen lukte niet.',
};

// "0.69.0", "v0.69.0" of "0.69.0-beta": [0, 69, 0]; alles anders null (ook 'dev').
export function parseVersie(s) {
  const m = /^v?(\d{1,4})\.(\d{1,4})\.(\d{1,4})(?:[-+][0-9A-Za-z.-]*)?$/.exec(String(s == null ? '' : s).trim());
  return m ? [Number(m[1]), Number(m[2]), Number(m[3])] : null;
}

// true als a nieuwer is dan b; onleesbaar telt nooit als nieuwer.
export function isNieuwer(a, b) {
  const x = parseVersie(a), y = parseVersie(b);
  if (!x || !y) return false;
  for (let i = 0; i < 3; i++) if (x[i] !== y[i]) return x[i] > y[i];
  return false;
}

export const veiligeLink = (u) => typeof u === 'string' && u.length < 400 && u.startsWith(RELEASE_PREFIX) && !/[\s"'<>\\]/.test(u);

// Het bestand lezen en nakijken: { ok: true, manifest: { versie, datum, pagina, downloads } } of { ok: false, reden }.
export function leesManifest(tekst) {
  let o;
  try { o = JSON.parse(String(tekst)); } catch (e) { return { ok: false, reden: 'ongeldig' }; }
  if (!o || typeof o !== 'object' || o.schema !== 1) return { ok: false, reden: 'ongeldig' };
  if (!parseVersie(o.versie)) return { ok: false, reden: 'ongeldig' };
  if (!veiligeLink(o.pagina)) return { ok: false, reden: 'ongeldig' };
  const downloads = {};
  for (const p of PLATFORMEN) if (o.downloads && veiligeLink(o.downloads[p])) downloads[p] = o.downloads[p];
  const datum = typeof o.datum === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(o.datum) ? o.datum : null;
  return { ok: true, manifest: { versie: parseVersie(o.versie).join('.'), datum, pagina: o.pagina, downloads } };
}

// Welk platform draait dit? Alleen de apps hebben een eigen bestand; anders de releasepagina met alles.
export function platformVan(win = (typeof window !== 'undefined' ? window : null)) {
  if (!win) return null;
  if (win.gdeAndroid || win.Capacitor) return 'android';
  const ua = String((win.navigator && win.navigator.userAgent) || '');
  const pf = String((win.navigator && win.navigator.platform) || '');
  if (/Android/i.test(ua)) return 'android';
  if (/Win/i.test(pf) || /Windows/i.test(ua)) {
    let soort = null;
    try { soort = win.gdeDesktop && typeof win.gdeDesktop.windowsDistro === 'function' ? win.gdeDesktop.windowsDistro() : null; } catch (e) { soort = null; }
    return WINDOWS_SLEUTEL[soort] || 'windows';
  }
  if (/Mac/i.test(pf) || /Macintosh/i.test(ua)) return 'mac';
  if (/Linux|X11/i.test(pf + ua)) return 'linux';
  return null;
}

// De stand voor het menu en de melding: null als er niets te melden valt.
export function bepaalUpdate({ huidig, manifest, platform = null } = {}) {
  if (!manifest || !parseVersie(huidig) || !isNieuwer(manifest.versie, huidig)) return null;
  // een zip- of portable-speler zonder eigen bestand in de release krijgt de installer, anders de releasepagina
  const d = manifest.downloads || {};
  const link = (platform && d[platform]) || (platform && platform.startsWith('windows-') && d.windows) || manifest.pagina;
  return { versie: manifest.versie, datum: manifest.datum, link, tekst: `Nieuwe versie ${manifest.versie} is beschikbaar.` };
}

// Is dit een omgeving waar we mogen kijken? Niet in de web-, test- of ontwikkelbouw en niet met de instelling uit.
export function magControleren({ instelling = true, dev = false, trailer = false, web = false } = {}) {
  return instelling !== false && !dev && !trailer && !web;
}

// Eén opvraag. Geeft { ok: true, manifest } of { ok: false, reden }. Gooit nooit. fetchFn komt van buiten (in tests een nep).
export async function haalManifest({ fetchFn, url = UPDATE_URL, timeout = UPDATE_TIMEOUT, maxBytes = UPDATE_MAX_BYTES, setTimer = setTimeout, clearTimer = clearTimeout } = {}) {
  if (typeof fetchFn !== 'function') return { ok: false, reden: 'netwerk' };
  const ac = typeof AbortController === 'function' ? new AbortController() : null;
  let timer;
  const klok = new Promise((_, no) => { timer = setTimer(() => { if (ac) ac.abort(); no(new Error('time-out')); }, timeout); });
  try {
    const werk = (async () => {
      const res = await fetchFn(url, { method: 'GET', credentials: 'omit', cache: 'no-store', referrerPolicy: 'no-referrer', redirect: 'follow', ...(ac ? { signal: ac.signal } : {}) });
      if (!res || !res.ok) return { ok: false, reden: 'status' };
      const tekst = await res.text();
      if (typeof tekst !== 'string' || tekst.length > maxBytes) return { ok: false, reden: 'te-groot' };
      return leesManifest(tekst);
    })();
    werk.catch(() => {});
    return await Promise.race([werk, klok]);
  } catch (e) {
    return { ok: false, reden: e && e.message === 'time-out' ? 'time-out' : 'netwerk' };
  } finally {
    clearTimer(timer);
  }
}

// De opvraag in Electron doet het main-proces (een renderer op de eigen pagina mag zonder CORS-koppen niet lezen); elders direct.
export function kiesFetch(omgeving = globalThis) {
  const brug = omgeving && omgeving.gdeDesktop && omgeving.gdeDesktop.updateControle;
  if (typeof brug === 'function') {
    return async () => {
      const r = await brug();
      if (!r || !r.ok || typeof r.tekst !== 'string') return { ok: false, status: (r && r.status) || 0, text: async () => '' };
      return { ok: true, status: r.status || 200, text: async () => r.tekst };
    };
  }
  const f = omgeving && omgeving.fetch;
  return typeof f === 'function' ? (url, opties) => f.call(omgeving, url, opties) : null;
}

// De stand van deze sessie: één opvraag bij de start, het resultaat blijft staan voor het menu en de melding.
let stand = null;
let gevraagd = false; // deze sessie is er al een opvraag gedaan: nooit een tweede
export const updateStand = () => stand;
export function _zetStand(s) { stand = s; gevraagd = false; } // (tests: een schone sessie)

export async function startUpdateControle({ huidig, instelling, dev, trailer, web, omgeving = globalThis, platform = platformVan(omgeving), fetchFn = kiesFetch(omgeving) } = {}) {
  if (!magControleren({ instelling, dev, trailer, web }) || !parseVersie(huidig) || !fetchFn) return null;
  if (gevraagd) return stand;
  gevraagd = true;
  const r = await haalManifest({ fetchFn });
  stand = r.ok ? bepaalUpdate({ huidig, manifest: r.manifest, platform }) : null;
  return stand;
}

// De uitzetter tijdens het spelen (besluit eigenaar 11-12): uit wist de stand van deze sessie (geen rij in het menu, geen knop in Over, geen
// melding meer) en vraagt niets op. Weer aan na de start (opties gegeven: de start is al geweest) doet de ene opvraag alsnog, als die er
// deze sessie nog niet was. Vóór de start (opties null) wacht hij op de gewone opvraag van main.js, die de instelling dan zelf leest.
export function updateInstelling(aan, opties = null) {
  if (aan === false) { stand = null; return null; }
  if (gevraagd || !opties) return null;
  return startUpdateControle({ ...opties, instelling: true });
}

// De melding in de wereld: één keer per versie per apparaat (opslag van de eerste-keer-uitleg), nooit tijdens een film of lopende minigame.
export function updateMelding({ gezien = () => false, zetGezien = () => {} } = {}) {
  if (!stand) return null;
  const id = `update-${stand.versie}`;
  if (gezien(id)) return null;
  zetGezien(id);
  return `${stand.tekst} Download hem via Instellingen, Over.`;
}

// Het knopje in Over: puur de markup, zodat een test hem zonder DOM kan nakijken.
export function updateHtml(s = stand) {
  if (!s) return '';
  return `<div class="pm-update"><div class="m-gh"><span>${UPDATE_TEKST.kop}</span></div><p class="pm-note">${s.tekst}${s.datum ? ` (${s.datum})` : ''}</p>` +
    `<div class="m-acts"><button type="button" class="ds-z-knop" data-action="update" title="${UPDATE_TEKST.uitleg}">${UPDATE_TEKST.knop}</button></div></div>`;
}

// Opent de link van de stand (nooit een argument voor de url).
export function openUpdate({ win = (typeof window !== 'undefined' ? window : null), film = false } = {}) {
  if (!stand || film || !win || typeof win.open !== 'function' || !veiligeLink(stand.link)) return false;
  try { win.open(stand.link, '_blank', 'noopener,noreferrer'); return true; } catch (e) { return false; }
}
