// node scripts/download_page_test.mjs: de downloadpagina van de webversie (web/download/index.html), de vindbaarheid (web/seo.mjs, sitemap, robots),
// de bouwstap en de menu-items die er alleen in de webbouw naartoe wijzen (game/js/downloadlink.js).
// Met web-dist/ (na `node web/build.mjs`) controleert hij ook het echte bouwresultaat.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { SITE_URL, RELEASES_LATEST, RELEASES_ALL, OG_IMAGE, OG_IMAGE_MAX_BYTES, GAME_PAGE, DOWNLOAD_PAGE, headTags, applyToGamePage, sitemapXml, robotsTxt } from '../web/seo.mjs';
import { DOWNLOAD_PAD, DOWNLOAD_RIJ, isWebBuild, downloadUrl, downloadMag, openDownload, uitnodigingMag, uitnodigingGezien } from '../game/js/downloadlink.js';
import { menuItems, menuToets } from '../game/js/hoofdmenu.js';
import { hoofdmenuHtml } from '../game/js/launchchoiceui.js';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (p) => fs.readFileSync(path.join(ROOT, p), 'utf8');
let fail = 0;
const ok = (n, c, x = '') => { if (!c) fail++; console.log(`${c ? 'ok  ' : 'FAIL'} ${n}${c ? '' : ' ' + x}`); };

// 1. de pagina zelf
const page = read('web/download/index.html');
ok('Nederlandse pagina', /<html lang="nl">/.test(page));
for (const [naam, bestand] of [['Windows', 'windows-portable.exe'], ['macOS', 'mac.dmg'], ['Linux', 'linux.AppImage'], ['Android', 'android-debug.apk']]) {
  const knop = new RegExp(`<a class="dl-knop" href="([^"]+)"[^>]*>${naam}</a>`).exec(page);
  ok(`knop ${naam} wijst naar de nieuwste release`, !!knop && knop[1] === RELEASES_LATEST);
  ok(`bestandsnaam ${bestand} staat erbij`, page.includes(bestand));
}
ok('Alle versies en wijzigingen wijst naar de releasepagina', new RegExp(`href="${RELEASES_ALL}"[^>]*>Alle versies en wijzigingen`).test(page));
ok('Speel nu wijst terug naar de webversie', /<a class="dl-knop" href="\.\.\/">Speel nu in je browser<\/a>/.test(page) && />Speel nu<\/a>/.test(page));
ok('link naar de issues-pagina', page.includes('GDE-Groningen/issues/new/choose'));
ok('browser versus volledige versie, eerlijk uitgelegd', /Speel in je browser/.test(page) && /Download de volledige versie/.test(page) && /werkt offline/i.test(page) && /Samen spelen/.test(page) && /Opus/.test(page));
ok('pre-release en niet ondertekend, met de waarschuwing van Windows en macOS', /pre-release/.test(page) && /niet ondertekend/.test(page) && /Windows en macOS/.test(page));
ok('systeemeisen', /Systeemeisen/.test(page));
ok('geen winter in tekst of beeld', !/winter|sneeuw|kerst/i.test(page));
// geen externe load-time-bronnen: alleen <a href> mag naar buiten wijzen
const zonderLinks = page.replace(/<a\b[^>]*>/g, '');
ok('geen extern webadres buiten <a href>', !/https?:\/\//i.test(zonderLinks.replace(/<!--[\s\S]*?-->/g, '')), (zonderLinks.match(/https?:\/\/[^\s"')]+/) || [''])[0]);
ok('geen @import of url() naar buiten', !/@import|url\(\s*['"]?(https?:)?\/\//.test(page));
ok('geen <script src>, geen iframe, geen form, geen tracker', !/<script[^>]+src=/i.test(page) && !/<iframe|<form|<img[^>]+src="https?:/i.test(page));
ok('geen fetch of XMLHttpRequest in het scriptje', !/fetch\s*\(|XMLHttpRequest|sendBeacon|localStorage|document\.cookie/.test(page));
const scripts = [...page.matchAll(/<script>([\s\S]*?)<\/script>/g)];
ok('precies één klein inline script, alleen voor het platform (navigator.userAgent)', scripts.length === 1 && /navigator\.userAgent/.test(scripts[0][1]) && scripts[0][1].length < 900);
ok('alle externe links hebben noopener', [...page.matchAll(/<a\b[^>]*href="https?:[^>]*>/g)].every((m) => /noopener/.test(m[0])));
ok('geen vaste merknamen buiten de platformen', !/steam(?!\s*deck)|google|apple(?!\s*silicon)|microsoft|play store|app store/i.test(page));
// de linkdoelen buiten github.com zijn er niet
const hosts = new Set([...page.matchAll(/href="https?:\/\/([^/"]+)/g)].map((m) => m[1]));
ok('alle externe links wijzen naar github.com', [...hosts].every((h) => h === 'github.com'), [...hosts].join(','));

// 2. vindbaarheid
const g = headTags({ path: '', ...GAME_PAGE });
const d = headTags({ path: 'download/', ...DOWNLOAD_PAGE });
for (const [naam, t, url] of [['hoofdpagina', g, SITE_URL], ['downloadpagina', d, SITE_URL + 'download/']]) {
  ok(`${naam}: description, canonical, Open Graph en Twitter-kaart`, /name="description"/.test(t) && t.includes(`<link rel="canonical" href="${url}">`) && t.includes(`og:url" content="${url}"`) && /og:title/.test(t) && /og:image"/.test(t) && /twitter:card" content="summary_large_image"/.test(t) && /twitter:image/.test(t));
  ok(`${naam}: de afbeelding is een eigen bestand uit de site`, t.includes(`content="${SITE_URL}${OG_IMAGE}"`));
}
ok('afbeelding in de repo, <= 150 kB', fs.statSync(path.join(ROOT, 'web', OG_IMAGE)).size <= OG_IMAGE_MAX_BYTES);
ok('titels en beschrijvingen zijn Nederlands en niet leeg', /Zomer vol misdaad/.test(GAME_PAGE.title) && /Download/.test(DOWNLOAD_PAGE.title) && GAME_PAGE.description.length > 80 && DOWNLOAD_PAGE.description.length > 80 && GAME_PAGE.description.length < 300);
const gameHtml = applyToGamePage(read('game/index.html'));
ok('hoofdpagina: één title, één description, een canonical', (gameHtml.match(/<title>/g) || []).length === 1 && (gameHtml.match(/name="description"/g) || []).length === 1 && gameHtml.includes('rel="canonical"'));
const sm = sitemapXml({});
ok('sitemap bevat de hoofdpagina en de downloadpagina', sm.includes(`<loc>${SITE_URL}</loc>`) && sm.includes(`<loc>${SITE_URL}download/</loc>`));
ok('robots.txt laat alles toe en wijst naar de sitemap', /Allow: \//.test(robotsTxt()) && robotsTxt().includes(`Sitemap: ${SITE_URL}sitemap.xml`) && !/Disallow: \//.test(robotsTxt()));

// 3. de bouwstap en de service worker
const build = read('web/build.mjs');
ok('web/build.mjs maakt download/index.html, sitemap, robots en de afbeelding', /'download', 'index\.html'/.test(build) && /sitemap\.xml/.test(build) && /robots\.txt/.test(build) && /OG_IMAGE/.test(build) && /applyToGamePage/.test(build));
ok('de pagina komt vóór de hash van de bouw (geen verouderde cache)', build.indexOf("'sitemap.xml'") < build.indexOf('const cacheName'));
const sw = read('web/sw.js');
ok('de service worker laat download/ met rust (niet in de spelcache)', /path\.startsWith\('download\/'\)\) return;/.test(sw) && sw.indexOf("startsWith('download/')") < sw.indexOf('e.respondWith(cacheFirst'));
const { shellFiles } = await import('../web/precache.mjs');
ok('de pagina staat niet in de precache (alleen schil en fonts)', !shellFiles(['index.html', 'download/index.html', 'og-image.jpg', 'js/main.js']).some((f) => /download|og-image/.test(f)));

// 4. het menu: alleen in de webbouw
const nep = (extra = {}) => ({ __gteWeb: { cache: 'x' }, navigator: { userAgent: 'Mozilla/5.0 Chrome/130' }, document: { baseURI: 'https://natuspella.github.io/GDE-Groningen/' }, ...extra });
ok('webbouw: ja; Electron, Android, loader ontbreekt: nee', isWebBuild(nep()) && !isWebBuild(nep({ gdeDesktop: { isDesktop: true } })) && !isWebBuild(nep({ Capacitor: {} })) && !isWebBuild(nep({ gdeAndroid: {} })) && !isWebBuild(nep({ navigator: { userAgent: 'Electron/30' } })) && !isWebBuild({ navigator: { userAgent: 'x' } }) && !isWebBuild(null));
const via = menuItems({ heeftSave: true, aantal: 1, web: true });
const zonder = menuItems({ heeftSave: true, aantal: 1, desktop: true });
ok('hoofdmenu webbouw: Downloaden staat onder Instellingen, vóór de meldrij', via.findIndex((x) => x.id === 'downloaden') === via.findIndex((x) => x.id === 'instellingen') + 1 && via[via.length - 1].id === 'melden');
ok('hoofdmenu app: geen Downloaden', !zonder.some((x) => x.id === 'downloaden') && !menuItems({}).some((x) => x.id === 'downloaden'));
const i = via.findIndex((x) => x.id === 'downloaden');
ok('toetsenbord: cijfer en Enter bereiken de rij, pijlen lopen er doorheen', menuToets(String(i + 1), 0, via).kies === 'downloaden' && menuToets('Enter', i, via).kies === 'downloaden' && menuToets('ArrowDown', i - 1, via).focus === i);
ok('rij heeft tekst en een bestaand icoon', DOWNLOAD_RIJ.label === 'Downloaden' && !!DOWNLOAD_RIJ.uitleg && DOWNLOAD_RIJ.icoon === 'download' && /download:\s*'download-simple'/.test(read('game/js/iconmap.js')));
ok('de keuzekaart (Hoe wil je spelen) en de pauzemenu-bron kennen de rij alleen via isWebBuild', /isWebBuild\(\)/.test(read('game/js/launchchoiceui.js')) && /function downloadHtml\(\) \{\n  if \(!isWebBuild\(\)\) return '';/.test(read('game/js/pausemenu.js')));

// 5. de link is vast en zonder spelergegevens; geen opvraag
const u = new URL(downloadUrl('https://natuspella.github.io/GDE-Groningen/'));
ok('adres: /GDE-Groningen/download/, geen query, geen hash', u.pathname === '/GDE-Groningen/download/' && !u.search && !u.hash && DOWNLOAD_PAD === 'download/');
const bron = read('game/js/downloadlink.js').replace(/^\s*\/\/.*$/gm, '');
ok('downloadlink.js: geen fetch, geen webadres, geen versie of instelling in het adres', !/\bfetch\s*\(|XMLHttpRequest|https?:\/\//.test(bron) && !/version|settings|getSettings/i.test(bron.replace(/localStorage/g, '')));
const calls = [];
const win = nep({ open: (...a) => calls.push(a) });
ok('openDownload opent precies de vaste URL in een nieuw tabblad met noopener', openDownload({ win }) && calls.length === 1 && calls[0][0] === 'https://natuspella.github.io/GDE-Groningen/download/' && calls[0][1] === '_blank' && /noopener/.test(calls[0][2]));
ok('niet in de app, niet tijdens een film of missie', !openDownload({ win: nep({ open: (...a) => calls.push(a), gdeDesktop: {} }) }) && !openDownload({ win, film: true }) && !openDownload({ win, missie: true }) && calls.length === 1 && downloadMag());
ok('kapot venster geen fout', openDownload({ win: nep({ open() { throw new Error('x'); } }) }) === false);

// 6. de uitnodiging: één keer per apparaat, alleen webbouw
const opslag = () => { const m = new Map(); return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), m }; };
const st = opslag();
ok('uitnodiging: eerst ja, na weggeklikt nooit meer, onder een gde-sleutel', uitnodigingMag({ win: nep(), storage: st }) && uitnodigingGezien({ win: nep(), storage: st }) && !uitnodigingMag({ win: nep(), storage: st }) && [...st.m.keys()].every((k) => /^gde-/.test(k)) && st.m.size === 1);
ok('uitnodiging: nooit in de app of op Android', !uitnodigingMag({ win: nep({ gdeDesktop: {} }), storage: opslag() }) && !uitnodigingMag({ win: nep({ gdeAndroid: {} }), storage: opslag() }));
ok('uitnodiging: kapotte opslag geeft geen uitnodiging en geen fout', !uitnodigingMag({ win: nep(), storage: { getItem() { throw new Error('x'); } } }) && uitnodigingGezien({ win: nep(), storage: { setItem() { throw new Error('x'); } } }) === false);
const html1 = hoofdmenuHtml({ items: via, summary: null, thumb: '', versie: 'v', uitnodiging: true });
const html0 = hoofdmenuHtml({ items: zonder, summary: null, thumb: '', versie: 'v', uitnodiging: false });
ok('menu met uitnodiging: tekst, link en kruisje; zonder niets', /Ook als app: download voor Windows, macOS, Linux of Android/.test(html1) && /data-dl-uitnodiging/.test(html1) && /data-dl-sluit/.test(html1) && !/sp-dl-uitnodiging|data-hm="downloaden"/.test(html0) && /data-hm="downloaden"/.test(html1));
ok('de uitnodiging staat alleen in het hoofdmenu, niet in de pauze', !/uitnodigingMag|uitnodigingGezien/.test(read('game/js/pausemenu.js')) && /uitnodigingMag/.test(read('game/js/launchchoiceui.js')));
ok('sleutel staat in storagekeys', /downloadUitnodiging: 'gde-download-uitnodiging'/.test(read('game/js/storagekeys.js')));

// 7. het echte bouwresultaat, als web-dist/ er is
const dist = path.join(ROOT, 'web-dist');
if (fs.existsSync(path.join(dist, 'download', 'index.html'))) {
  const dl = fs.readFileSync(path.join(dist, 'download', 'index.html'), 'utf8');
  ok('web-dist: de downloadpagina heeft de SEO-tags en geen plaatshouder', !dl.includes('GDE_SEO') && dl.includes('rel="canonical"') && dl.includes('og:image'));
  ok('web-dist: sitemap, robots en afbeelding', fs.readFileSync(path.join(dist, 'sitemap.xml'), 'utf8').includes('/download/') && fs.existsSync(path.join(dist, 'robots.txt')) && fs.statSync(path.join(dist, OG_IMAGE)).size <= OG_IMAGE_MAX_BYTES);
  ok('web-dist: de hoofdpagina heeft de kaart', fs.readFileSync(path.join(dist, 'index.html'), 'utf8').includes('twitter:card'));
  ok('web-dist: ds-tokens.css en fonts.css waar de pagina naar wijst bestaan', fs.existsSync(path.join(dist, 'js', 'ds-tokens.css')) && fs.existsSync(path.join(dist, 'fonts', 'fonts.css')) && fs.existsSync(path.join(dist, 'img', 'icons', 'favicon.ico')));
  ok('web-dist: de service worker bevat de uitzondering', /startsWith\('download\/'\)/.test(fs.readFileSync(path.join(dist, 'sw.js'), 'utf8')));
} else console.log('(web-dist ontbreekt: de controles op het bouwresultaat zijn overgeslagen)');

console.log(fail ? `${fail} FOUT(EN)` : 'download_page_test: alles groen');
process.exit(fail ? 1 : 0);
