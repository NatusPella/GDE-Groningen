// Since 29-11 (owner: "Downloadpagina eerst") the Pages root is a choice page (web/start/index.html) and the game lives under play/.
// Findability of the Pages build (owner feedback 29-11: "bij Google vind je de rest niet"): static head tags for the
// game page, the sitemap and robots.txt. Pure: no files, no network; web/build.mjs writes the results and
// scripts/download_page_test.mjs checks them. Only static meta: nothing is fetched, the image is a file in the repo.
export const SITE_URL = 'https://natuspella.github.io/GDE-Groningen/';
export const RELEASES_LATEST = 'https://github.com/NatusPella/GDE-Groningen/releases/latest';
export const RELEASES_ALL = 'https://github.com/NatusPella/GDE-Groningen/releases';
export const ISSUES_URL = 'https://github.com/NatusPella/GDE-Groningen/issues/new/choose';
export const OG_IMAGE = 'og-image.jpg';
export const OG_IMAGE_MAX_BYTES = 150 * 1024;

export const GAME_PAGE = {
  title: 'GDE Groningen – Zomer vol misdaad',
  description: 'GDE Groningen: Zomer vol misdaad. Een gratis open-wereld-komedie in een low-poly Groningen. Speel direct in je browser of download de volledige versie voor Windows, macOS, Linux en Android.',
};
export const START_PAGE = {
  title: 'GDE Groningen – Zomer vol misdaad: download het spel',
  description: 'Download GDE Groningen: Zomer vol misdaad, een gratis open-wereld-komedie in een low-poly Groningen, voor Windows, macOS, Linux en Android. Met Samen spelen, 18+ en zonder account.',
};

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
const abs = (site, p) => site + p;

// The block of tags for one page. path = '' (the choice page on the root) or 'play/' (the game). The title tag itself stays where it is.
export function headTags({ site = SITE_URL, path = '', title, description, withTitle = false } = {}) {
  const url = abs(site, path);
  const lines = [];
  if (withTitle) lines.push(`<title>${esc(title)}</title>`);
  lines.push(
    `<meta name="description" content="${esc(description)}">`,
    `<link rel="canonical" href="${esc(url)}">`,
    '<meta property="og:type" content="website">',
    '<meta property="og:site_name" content="GDE Groningen">',
    '<meta property="og:locale" content="nl_NL">',
    `<meta property="og:title" content="${esc(title)}">`,
    `<meta property="og:description" content="${esc(description)}">`,
    `<meta property="og:url" content="${esc(url)}">`,
    `<meta property="og:image" content="${esc(abs(site, OG_IMAGE))}">`,
    '<meta property="og:image:width" content="1200">',
    '<meta property="og:image:height" content="630">',
    '<meta property="og:image:alt" content="De Grote Markt in Groningen met kermis, in low-poly beeld">',
    '<meta name="twitter:card" content="summary_large_image">',
    `<meta name="twitter:title" content="${esc(title)}">`,
    `<meta name="twitter:description" content="${esc(description)}">`,
    `<meta name="twitter:image" content="${esc(abs(site, OG_IMAGE))}">`,
  );
  return lines.join('\n');
}

// Replaces the existing description meta of the game page by the full block (title and viewport stay).
export function applyToGamePage(html, { site = SITE_URL } = {}) {
  const tags = headTags({ site, path: 'play/', ...GAME_PAGE });
  const re = /<meta name="description"[^>]*>/;
  if (!re.test(html)) throw new Error('index.html: description meta not found');
  return html.replace(re, tags).replace(/<title>[^<]*<\/title>/, `<title>${esc(GAME_PAGE.title)}</title>`);
}

export function sitemapXml({ site = SITE_URL, lastmod } = {}) {
  const u = (p, prio) => `  <url><loc>${abs(site, p)}</loc>${lastmod ? `<lastmod>${lastmod}</lastmod>` : ''}<priority>${prio}</priority></url>`;
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${u('', '1.0')}\n${u('play/', '0.9')}\n</urlset>\n`;
}

// Note: crawlers only read robots.txt at the root of a domain; on a project page (/GDE-Groningen/) it is a
// courtesy and the sitemap is also found through Search Console. Nothing is blocked.
export function robotsTxt({ site = SITE_URL } = {}) {
  return `User-agent: *\nAllow: /\n\nSitemap: ${abs(site, 'sitemap.xml')}\n`;
}

// #1614 (audit2-platforms 1): de downloadknoppen op de keuzepagina gaan direct naar het bestand van het platform als update/latest.json er een heeft
// (alleen links naar de eigen releases); ontbreekt een platform in downloads, dan valt de knop terug op de releasepagina (m.pagina, bijv. /releases/tag/v0.71.2)
// in plaats van /releases/latest (GitHub slaat pre-releases daar over). Zonder geldig manifest blijven de knoppen op RELEASES_ALL staan.
// Gebouwd uit het bestand in de repo: geen netwerk bij het bouwen.
const KNOP_BLOKKEN = { 'pf-windows': 'windows', 'pf-macos': 'mac', 'pf-linux': 'linux', 'pf-android': 'android' };
const EIGEN_RELEASES = 'https://github.com/NatusPella/GDE-Groningen/releases/';
const isGeldigeReleaseUrl = (u) => typeof u === 'string' && u.startsWith(EIGEN_RELEASES) && !u.endsWith('/latest') && u.length <= 400 && !/[\s"'<>]/.test(u);
const WINDOWS_TEKST_PORTABLE = '<span class="dl-jouw">Voor jouw apparaat</span>Download <code>…-windows-portable.exe</code>: één bestand zonder installatie (pakt bij het starten uit).<small>Windows 64-bit.</small>';
const WINDOWS_TEKST_ZIP = '<span class="dl-jouw">Voor jouw apparaat</span>Download <code>…-windows.zip</code>: pak het bestand uit en start <code>GDE Groningen.exe</code>.<small>Windows 64-bit.</small>';
// The download page (web/start/downloads.html, GDE_PAGES_DOWNLOADPAGINA): every link with data-dl gets the file of the newest
// release from update/latest.json. The launcher comes first (ADR 0127), the APK for Android; the game files are the loose
// files below it. Never the portable exe (owner, 28-12). A missing
// file points to the release page, a broken manifest leaves the page as it is.
export function noemtGodotRelease(manifestTekst) {
  let m; try { m = JSON.parse(String(manifestTekst)); } catch (e) { return false; }
  // godot-v* are the port's own pre-releases; from 0.75.0 a plain version tag is the Godot game (ADR 0114)
  const tag = String((m && m.tag) || '');
  const v = /^v(\d+)\.(\d+)\./.exec(tag);
  return tag.startsWith('godot-v') || (!!v && (Number(v[1]) > 0 || Number(v[2]) >= 75));
}

export function downloadKnoppen(html, manifestTekst) {
  let m; try { m = JSON.parse(String(manifestTekst)); } catch (e) { return html; }
  const pagina = m && isGeldigeReleaseUrl(m.pagina) ? m.pagina : null;
  const downloads = (m && m.downloads) || {};
  const launcher = (m && m.launcher) || {};
  // before ADR 0127 the launcher of Windows was a zip and the installer was the one of the game
  const oudeZip = /-windows\.zip$/.test(launcher.windows);
  const setup = [oudeZip ? null : launcher.windows, downloads.windows].find((u) => /-windows-setup\.exe$/.test(u));
  const bestand = {
    windows: setup,
    'windows-zip': downloads['windows-zip'],
    // downloads.mac is the launcher since ADR 0134; the game has its own field
    macos: (m && m.dmg) || (/-Launcher-/.test(downloads.mac) ? null : downloads.mac),
    linux: downloads.linux,
    // the launcher for Android (ADR 0131); a release without it: the game's APK
    android: launcher.android || (m && m.apk),
    'android-spel': m && m.apk,
    'launcher-windows-zip': launcher['windows-zip'] || (oudeZip ? launcher.windows : null),
    'launcher-macos': launcher.mac,
    'launcher-linux': launcher.linux,
  };
  return String(html).replace(/(data-dl="([a-z-]+)" href=")([^"]*)"/g, (_, voor, sleutel, oud) => {
    const url = isGeldigeReleaseUrl(bestand[sleutel]) ? bestand[sleutel] : pagina || oud;
    return voor + url + '"';
  });
}

export function directeKnoppen(html, manifestTekst) {
  let m; try { m = JSON.parse(String(manifestTekst)); } catch (e) { return html; }
  if (!m || typeof m !== 'object') return html;
  const downloads = m.downloads && typeof m.downloads === 'object' ? m.downloads : null;
  const fallbackPagina = isGeldigeReleaseUrl(m.pagina) ? m.pagina : null;
  if (!downloads && !fallbackPagina) return html;
  let uit = String(html);
  for (const [blok, sleutel] of Object.entries(KNOP_BLOKKEN)) {
    const direct = downloads ? downloads[sleutel] : null;
    const u = isGeldigeReleaseUrl(direct) ? direct : fallbackPagina;
    if (!u) continue;
    const re = new RegExp(`(<div class="dl-pf ${blok}">[^<]*<a class="dl-knop" href=")[^"]*(")`);
    uit = uit.replace(re, (_, a, b) => a + u + b);
  }
  const winUrl = downloads && isGeldigeReleaseUrl(downloads.windows) ? downloads.windows : null;
  if (winUrl && /-windows-portable\.exe$/.test(winUrl)) {
    uit = uit.replace(/(<div class="dl-pf pf-windows">[\s\S]*?<p>)[\s\S]*?(<\/p>)/, (_, a, b) => a + WINDOWS_TEKST_PORTABLE + b);
  } else if (winUrl && /-windows\.zip$/.test(winUrl)) {
    uit = uit.replace(/(<div class="dl-pf pf-windows">[\s\S]*?<p>)[\s\S]*?(<\/p>)/, (_, a, b) => a + WINDOWS_TEKST_ZIP + b);
  }
  return uit;
}
