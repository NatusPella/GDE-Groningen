// node scripts/download_page_test.mjs: de keuzepagina op de root van de Pages-site (web/start/index.html: Speel nu, Verder spelen, downloads), het spel onder /play/,
// de vindbaarheid (web/seo.mjs, sitemap, robots), de indeling die web/build.mjs maakt, de opruim-worker voor de oude root en de menu-items die er alleen in de
// webbouw naartoe wijzen (game/js/downloadlink.js). Met web-dist/ (na `GDE_PLAY_PATH=play node web/build.mjs`) controleert hij ook het echte bouwresultaat.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import { SITE_URL, RELEASES_LATEST, RELEASES_ALL, OG_IMAGE, OG_IMAGE_MAX_BYTES, GAME_PAGE, START_PAGE, headTags, applyToGamePage, sitemapXml, robotsTxt, directeKnoppen } from '../web/seo.mjs';
import { DOWNLOAD_RIJ, isWebBuild, hasDownloadPage, downloadUrl, downloadMag, openDownload, uitnodigingMag, uitnodigingGezien } from '../game/js/downloadlink.js';
import { menuItems, menuToets } from '../game/js/hoofdmenu.js';
import { hoofdmenuHtml } from '../game/js/launchchoiceui.js';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (p) => fs.readFileSync(path.join(ROOT, p), 'utf8');
let fail = 0;
const ok = (n, c, x = '') => { if (!c) fail++; console.log(`${c ? 'ok  ' : 'FAIL'} ${n}${c ? '' : ' ' + x}`); };

// 1. de keuzepagina zelf
const page = read('web/start/index.html');
ok('Nederlandse pagina', /<html lang="nl">/.test(page));
for (const [naam, bestand] of [['Windows', 'windows-setup.exe'], ['macOS', 'mac.dmg'], ['Linux', 'x86_64.AppImage'], ['Android', 'android-debug.apk']]) {
  const knop = new RegExp(`<a class="dl-knop" href="([^"]+)"[^>]*>${naam}</a>`).exec(page);
  ok(`knop ${naam} wijst standaard naar alle releases (geen /releases/latest voor pre-releases)`, !!knop && knop[1] === RELEASES_ALL);
  ok(`bestandsnaam ${bestand} staat erbij`, page.includes(bestand));
}
ok('geen /releases/latest in de keuzepagina (GitHub slaat pre-releases daar over)', !page.includes(RELEASES_LATEST));
ok('Windows: ook de zip zonder installatie (ADR 0061)', page.includes('windows.zip') && !page.includes('windows-portable.exe'));
ok('Alle versies en wijzigingen wijst naar de releasepagina', new RegExp(`href="${RELEASES_ALL}"[^>]*>Alle versies en wijzigingen`).test(page));
ok('twee grote knoppen: Speel nu in je browser (play/) en Download de volledige versie', /<a class="dl-knop" href="play\/">Speel nu in je browser<\/a>/.test(page) && /<a class="dl-knop" href="#kies">Kies je apparaat<\/a>/.test(page) && /<h2 id="h-app">Download de volledige versie/.test(page));
ok('geen verwijzing naar de bovenliggende map (de pagina staat zelf op de root)', !/(?:src|href)="\.\.\//.test(page));
ok('ontwerp en fonts uit play/, afbeelding van de root', page.includes('href="play/js/ds-tokens.css"') && page.includes('href="play/fonts/fonts.css"') && page.includes('src="og-image.jpg"'));
ok('link naar de issues-pagina', page.includes('GDE-Groningen/issues/new/choose'));
ok('browser versus volledige versie, eerlijk uitgelegd', /Speel in je browser/.test(page) && /Download de volledige versie/.test(page) && /werkt offline/i.test(page) && /Samen spelen/.test(page) && /Opus/.test(page));
ok('pre-release en niet ondertekend, met de waarschuwing van Windows en macOS', /pre-release/.test(page) && /niet ondertekend/.test(page) && /Windows en macOS/.test(page));
ok('inline installatiehulp voor niet-ondertekende builds (Windows, macOS, Linux, Android)', /<details\b[^>]*>[\s\S]*?<summary>[\s\S]*?Meer info[\s\S]*?Toch uitvoeren[\s\S]*?Open toch[\s\S]*?chmod \+x[\s\S]*?onbekende bronnen[\s\S]*?<\/details>/.test(page));
ok('systeemeisen', /Systeemeisen/.test(page));
ok('geen winter in tekst of beeld', !/winter|sneeuw|kerst/i.test(page));
const stripComments = (s) => { let prev; do { prev = s; s = s.replace(/<!--[\s\S]*?--!?>/g, ''); } while (s !== prev); return s; };
const zonderLinks = page.replace(/<a\b[^>]*>/g, '');
ok('geen extern webadres buiten <a href>', !/https?:\/\//i.test(stripComments(zonderLinks)), (zonderLinks.match(/https?:\/\/[^\s"')]+/) || [''])[0]);
ok('geen @import of url() naar buiten', !/@import|url\(\s*['"]?(https?:)?\/\//.test(page));
ok('geen <script src>, geen iframe, geen form, geen tracker', !/<script[^>]+src=/i.test(page) && !/<iframe|<form|<img[^>]+src="https?:/i.test(page));
const scripts = [...page.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script[^>]*>/gi)];
const code = scripts.length ? scripts[0][1] : '';
ok('precies één klein inline script (platform en Verder spelen)', scripts.length === 1 && /navigator\.userAgent/.test(code) && code.length < 2200);
ok('het script verstuurt niets en bewaart niets: alleen localStorage.getItem', !/fetch\s*\(|XMLHttpRequest|sendBeacon|document\.cookie|setItem|removeItem|\.open\(|Image\(/.test(code) && /localStorage\.getItem/.test(code));
ok('alle externe links hebben noopener', [...page.matchAll(/<a\b[^>]*href="https?:[^>]*>/g)].every((m) => /noopener/.test(m[0])));
ok('geen vaste merknamen buiten de platformen', !/steam|google|apple|microsoft|play store|app store/i.test(page));
const hosts = new Set([...page.matchAll(/href="https?:\/\/([^/"]+)/g)].map((m) => m[1]));
ok('alle externe links wijzen naar github.com', [...hosts].every((h) => h === 'github.com'), [...hosts].join(','));

// 1b. Verder spelen: alleen zichtbaar als er een opgeslagen spel is; de sleutels zijn die van het spel
ok('Verder spelen staat standaard verborgen en wijst naar play/', /<p id="verder" hidden><a class="dl-knop" href="play\/">Verder spelen<\/a>/.test(page));
const bron = read('game/js/storagekeys.js');
ok('de gelezen sleutels bestaan echt: gde-save-v1(-nieuw) en de plekken 2 tot 8', /save: 'gde-save-v1'/.test(bron) && /ARC_KEYS = \[[^\]]*'save'/.test(bron) && /gde-save-slot-\$\{n\}\$\{ARC_SUFFIX\}/.test(bron) && code.includes("'gde-save-v1-nieuw'") && code.includes("'gde-save-v1'") && code.includes("'gde-save-slot-' + i + '-nieuw'"));
function draai(opslag, ua = 'Mozilla/5.0 (Windows NT 10.0) Chrome/130') {
  const verder = { hidden: true }, root = { attrs: {}, setAttribute(k, v) { this.attrs[k] = v; } };
  const reads = [];
  const ls = { getItem: (k) => { reads.push(k); if (opslag === 'kapot') throw new Error('geblokkeerd'); return Object.prototype.hasOwnProperty.call(opslag, k) ? opslag[k] : null; } };
  vm.runInNewContext(code, { navigator: { userAgent: ua, maxTouchPoints: 0 }, localStorage: ls, document: { documentElement: root, getElementById: (id) => (id === 'verder' ? verder : null) } });
  return { zichtbaar: !verder.hidden, platform: root.attrs['data-platform'], reads };
}
ok('zonder opgeslagen spel blijft de knop verborgen', draai({}).zichtbaar === false);
ok('met gde-save-v1-nieuw komt de knop', draai({ 'gde-save-v1-nieuw': '{}' }).zichtbaar === true);
ok('met de oude sleutel gde-save-v1 ook', draai({ 'gde-save-v1': '{}' }).zichtbaar === true);
ok('met alleen een tweede plek ook', draai({ 'gde-save-slot-2-nieuw': '{}' }).zichtbaar === true);
ok('geblokkeerde opslag: geen knop en geen fout', draai('kapot').zichtbaar === false);
ok('het script leest alleen sleutels van het spel (gde-save)', draai({}).reads.every((k) => /^gde-save/.test(k)));
ok('platform: Windows, macOS, Android, Linux', draai({}).platform === 'windows' && draai({}, 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15)').platform === 'macos' && draai({}, 'Mozilla/5.0 (Linux; Android 14)').platform === 'android' && draai({}, 'Mozilla/5.0 (X11; Linux x86_64)').platform === 'linux');
ok('toegankelijkheid: skip-link voor header naar main#inhoud, footer buiten main, geen CSS order:-1 en contrastrijke kopfocus',
  /<body>\s*<a class="dl-skip" href="#inhoud">Direct naar de inhoud<\/a>\s*<header class="dl-kop">/.test(page) &&
  /<main id="inhoud" tabindex="-1">/.test(page) &&
  /<\/main>\s*<footer class="dl-voet">/.test(page) &&
  !/order\s*:\s*-1/.test(page) &&
  /\.dl-kop a:focus-visible\s*\{[^}]*outline-color:\s*var\(--ds-c-(wit|geel)/.test(page));
{
  const draaiDom = (ua) => {
    const order = ['pf-windows', 'pf-macos', 'pf-linux', 'pf-android'];
    const list = {
      querySelector: (sel) => { const cls = sel.replace(/^\./, ''); return order.includes(cls) ? cls : null; },
      prepend: (cls) => { const idx = order.indexOf(cls); if (idx >= 0) { order.splice(idx, 1); order.unshift(cls); } },
    };
    const root = { setAttribute() {} };
    const ls = { getItem: () => null };
    vm.runInNewContext(code, {
      navigator: { userAgent: ua, maxTouchPoints: 0 },
      localStorage: ls,
      document: { documentElement: root, getElementById: () => ({ hidden: true }), querySelector: (sel) => (sel === '.dl-platforms' ? list : null) },
    });
    return order[0];
  };
  ok('platformkaart wordt in de DOM vooraan gezet via prepend',
    draaiDom('Mozilla/5.0 (Windows NT 10.0) Chrome/130') === 'pf-windows' &&
    draaiDom('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15)') === 'pf-macos' &&
    draaiDom('Mozilla/5.0 (X11; Linux x86_64)') === 'pf-linux' &&
    draaiDom('Mozilla/5.0 (Linux; Android 14)') === 'pf-android');
}

// 2. vindbaarheid
const g = headTags({ path: 'play/', ...GAME_PAGE });
const d = headTags({ path: '', ...START_PAGE });
for (const [naam, t, url] of [['spel (play/)', g, SITE_URL + 'play/'], ['keuzepagina (root)', d, SITE_URL]]) {
  ok(`${naam}: description, canonical, Open Graph en Twitter-kaart`, /name="description"/.test(t) && t.includes(`<link rel="canonical" href="${url}">`) && t.includes(`og:url" content="${url}"`) && /og:title/.test(t) && /og:image"/.test(t) && /twitter:card" content="summary_large_image"/.test(t) && /twitter:image/.test(t));
  ok(`${naam}: de afbeelding is een eigen bestand uit de site`, t.includes(`content="${SITE_URL}${OG_IMAGE}"`));
}
ok('afbeelding in de repo, <= 150 kB', fs.statSync(path.join(ROOT, 'web', OG_IMAGE)).size <= OG_IMAGE_MAX_BYTES);
ok('titels en beschrijvingen zijn Nederlands en niet leeg', /Zomer vol misdaad/.test(GAME_PAGE.title) && /Zomer vol misdaad/.test(START_PAGE.title) && /download/i.test(START_PAGE.title) && GAME_PAGE.description.length > 80 && START_PAGE.description.length > 80 && START_PAGE.description.length < 300);
const gameHtml = applyToGamePage(read('game/index.html'));
ok('spelpagina: één title, één description, de canonical wijst naar play/', (gameHtml.match(/<title>/g) || []).length === 1 && (gameHtml.match(/name="description"/g) || []).length === 1 && gameHtml.includes(`rel="canonical" href="${SITE_URL}play/"`));
const sm = sitemapXml({});
ok('sitemap bevat de keuzepagina en het spel', sm.includes(`<loc>${SITE_URL}</loc>`) && sm.includes(`<loc>${SITE_URL}play/</loc>`) && !/download\//.test(sm));
ok('robots.txt laat alles toe en wijst naar de sitemap', /Allow: \//.test(robotsTxt()) && robotsTxt().includes(`Sitemap: ${SITE_URL}sitemap.xml`) && !/Disallow: \//.test(robotsTxt()));

// 3. de bouwstap, de indeling en de service workers
const build = read('web/build.mjs');
ok('web/build.mjs kent GDE_PLAY_PATH en weigert --zip ermee', /GDE_PLAY_PATH/.test(build) && /cannot be combined with --zip/.test(build));
ok('de tags van het spel worden alleen met GDE_PLAY_PATH ingevuld; zonder blijft het één spel (itch.io, Android)', /if \(PLAY\) \{\s*\n\s*const gamePage/.test(build));
ok('home wordt in web.js gestempeld: ../ met play, anders leeg', /__GDE_HOME__'\)\.join\(JSON\.stringify\(PLAY \? '\.\.\/' : ''\)\)/.test(build) && /home: __GDE_HOME__/.test(read('web/web.js')));
ok('de indeling komt na de bouw en vóór de zip, en vóór niets dat de cachenaam raakt', build.indexOf('// 5. the Pages layout') > build.indexOf('const cacheName') && build.indexOf('// 5. the Pages layout') < build.indexOf('if (ZIP) {'));
// de indeling echt uitvoeren op een kleine nepbouw
{
  const a = build.indexOf('  if (PLAY) {\n    const game = path.join(OUT, PLAY);');
  const b = build.indexOf('  if (ZIP) {');
  ok('indelingsblok gevonden', a > 0 && b > a);
  const OUT = fs.mkdtempSync(path.join(os.tmpdir(), 'gde-layout-'));
  try {
    for (const [f, t] of [['index.html', '<script src="web.js"></script>'], ['sw.js', 'game-sw'], ['web.js', 'x'], ['js/main.js', 'x'], ['world/index.json', '{}']]) { fs.mkdirSync(path.dirname(path.join(OUT, f)), { recursive: true }); fs.writeFileSync(path.join(OUT, f), t); }
    const AsyncFunction = Object.getPrototypeOf(async function () {}).constructor; // het blok importeert desktop/csp.cjs (await)
    const fn = new AsyncFunction('fs', 'path', 'OUT', 'HERE', 'PLAY', 'site', 'OG_IMAGE', 'OG_IMAGE_MAX_BYTES', 'headTags', 'START_PAGE', 'sitemapXml', 'robotsTxt', 'directeKnoppen', 'console', 'walk', build.slice(a, b).split('import.meta.url').join(JSON.stringify(new URL('../web/build.mjs', import.meta.url).href)));
    await fn(fs, path, OUT, path.join(ROOT, 'web'), 'play', SITE_URL, OG_IMAGE, OG_IMAGE_MAX_BYTES, headTags, START_PAGE, sitemapXml, robotsTxt, directeKnoppen, { log() {} }, (dir) => fs.readdirSync(dir, { recursive: true }).map((f) => path.join(dir, f)));
    const root = fs.readdirSync(OUT).sort();
    ok('na de indeling: de root heeft alleen de keuzepagina, afbeelding, sitemap, robots, de headers (CSP), de opruim-worker en play/', JSON.stringify(root) === JSON.stringify(['_headers', 'index.html', 'og-image.jpg', 'play', 'robots.txt', 'sitemap.xml', 'sw.js']), root.join(','));
    ok('het spel staat onder play/ (index, loader, worker, wereld, modules)', ['index.html', 'web.js', 'sw.js', 'js/main.js', 'world/index.json'].every((f) => fs.existsSync(path.join(OUT, 'play', f))) && fs.readFileSync(path.join(OUT, 'play', 'sw.js'), 'utf8') === 'game-sw');
    const idx = fs.readFileSync(path.join(OUT, 'index.html'), 'utf8');
    // geen /releases/latest (slaat pre-releases over); elke knop heeft een directe downloadlink, een tag-releasepagina of RELEASES_ALL
    ok('root/index.html is de keuzepagina met SEO-tags, Speel nu naar play/ en geen loader', idx.includes('rel="canonical"') && !idx.includes('GDE_SEO') && idx.includes('href="play/"') && !idx.includes('web.js') && !idx.includes(RELEASES_LATEST) && (idx.includes('https://github.com/NatusPella/GDE-Groningen/releases/download/') || idx.includes(RELEASES_ALL)));
    ok('root/sw.js is de opruim-worker: geen fetch-handler, schrijft niets in een cache', !/addEventListener\(\s*['"]fetch['"]/.test(fs.readFileSync(path.join(OUT, 'sw.js'), 'utf8')) && /unregister\(\)/.test(fs.readFileSync(path.join(OUT, 'sw.js'), 'utf8')) && !/caches\./.test(fs.readFileSync(path.join(OUT, 'sw.js'), 'utf8').replace(/^\/\/.*$/gm, '')));
    ok('root/sitemap.xml bevat beide pagina\'s', fs.readFileSync(path.join(OUT, 'sitemap.xml'), 'utf8').includes(`${SITE_URL}play/`));
  } finally { fs.rmSync(OUT, { recursive: true, force: true }); }
}
const sw = read('web/sw.js');
ok('de spelworker doet zijn werk binnen zijn eigen scope (registration.scope, geen vaste root)', /const SCOPE = self\.registration\.scope/.test(sw) && !/download\//.test(sw));
ok('de spelworker ruimt de caches van de oude root-worker op (alle andere gde-caches)', /startsWith\('gde-'\)[^\n]*k !== CACHE/.test(sw));
ok('web.js registreert sw.js relatief (dus onder play/, scope /play/)', /\.register\('sw\.js'\)/.test(read('web/web.js')));
ok('de keuzepagina staat niet in de precache (alleen schil en fonts)', await (async () => { const { shellFiles } = await import('../web/precache.mjs'); return !shellFiles(['index.html', 'og-image.jpg', 'js/main.js']).some((f) => /og-image/.test(f)); })());

// 4. het menu: alleen in de webbouw mét keuzepagina
const nep = (extra = {}) => ({ __gteWeb: { cache: 'x', home: '../' }, navigator: { userAgent: 'Mozilla/5.0 Chrome/130' }, document: { baseURI: 'https://natuspella.github.io/GDE-Groningen/play/' }, ...extra });
ok('webbouw: ja; Electron, Android, loader ontbreekt: nee', isWebBuild(nep()) && !isWebBuild(nep({ gdeDesktop: { isDesktop: true } })) && !isWebBuild(nep({ Capacitor: {} })) && !isWebBuild(nep({ gdeAndroid: {} })) && !isWebBuild(nep({ navigator: { userAgent: 'Electron/30' } })) && !isWebBuild({ navigator: { userAgent: 'x' } }) && !isWebBuild(null));
ok('keuzepagina bekend (home ../): ja; webbouw zonder keuzepagina (itch.io): nee', hasDownloadPage(nep()) && !hasDownloadPage(nep({ __gteWeb: { cache: 'x', home: '' } })) && !hasDownloadPage(nep({ gdeDesktop: {} })) && !hasDownloadPage(nep({ gdeAndroid: {} })));
const via = menuItems({ heeftSave: true, aantal: 1, web: true });
const zonder = menuItems({ heeftSave: true, aantal: 1, desktop: true });
ok('hoofdmenu webbouw: Downloaden staat onder Instellingen, vóór de meldrij', via.findIndex((x) => x.id === 'downloaden') === via.findIndex((x) => x.id === 'instellingen') + 1 && via[via.length - 1].id === 'melden');
ok('hoofdmenu app: geen Downloaden', !zonder.some((x) => x.id === 'downloaden') && !menuItems({}).some((x) => x.id === 'downloaden'));
const i = via.findIndex((x) => x.id === 'downloaden');
ok('toetsenbord: cijfer en Enter bereiken de rij, pijlen lopen er doorheen', menuToets(String(i + 1), 0, via).kies === 'downloaden' && menuToets('Enter', i, via).kies === 'downloaden' && menuToets('ArrowDown', i - 1, via).focus === i);
ok('rij heeft tekst en een bestaand icoon', DOWNLOAD_RIJ.label === 'Downloaden' && !!DOWNLOAD_RIJ.uitleg && DOWNLOAD_RIJ.icoon === 'download' && /download:\s*'download-simple'/.test(read('game/js/iconmap.js')));
ok('de keuzekaart en het pauzemenu kennen de rij alleen via hasDownloadPage', /hasDownloadPage\(\)/.test(read('game/js/launchchoiceui.js')) && /function downloadHtml\(\) \{\n  if \(!hasDownloadPage\(\)\) return '';/.test(read('game/js/pausemenu.js')));

// 5. de link is vast en zonder spelergegevens; geen opvraag
const u = new URL(downloadUrl('https://natuspella.github.io/GDE-Groningen/play/', '../'));
ok('adres: de root /GDE-Groningen/ (de keuzepagina), geen query, geen hash', u.pathname === '/GDE-Groningen/' && !u.search && !u.hash);
const bronJs = read('game/js/downloadlink.js').replace(/^\s*\/\/.*$/gm, '');
ok('downloadlink.js: geen fetch, geen webadres, geen versie of instelling in het adres', !/\bfetch\s*\(|XMLHttpRequest|https?:\/\//.test(bronJs) && !/version|settings|getSettings/i.test(bronJs.replace(/localStorage/g, '')));
const calls = [];
const win = nep({ open: (...a) => calls.push(a) });
ok('openDownload opent precies de keuzepagina in een nieuw tabblad met noopener', openDownload({ win }) && calls.length === 1 && calls[0][0] === 'https://natuspella.github.io/GDE-Groningen/' && calls[0][1] === '_blank' && /noopener/.test(calls[0][2]));
ok('niet in de app, zonder keuzepagina, tijdens een film of missie', !openDownload({ win: nep({ open: (...a) => calls.push(a), gdeDesktop: {} }) }) && !openDownload({ win: nep({ open: (...a) => calls.push(a), __gteWeb: { cache: 'x', home: '' } }) }) && !openDownload({ win, film: true }) && !openDownload({ win, missie: true }) && calls.length === 1 && downloadMag());
ok('kapot venster geen fout', openDownload({ win: nep({ open() { throw new Error('x'); } }) }) === false);

// 6. de uitnodiging: één keer per apparaat, alleen webbouw met keuzepagina
const opslag = () => { const m = new Map(); return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), m }; };
const st = opslag();
ok('uitnodiging: eerst ja, na weggeklikt nooit meer, onder een gde-sleutel', uitnodigingMag({ win: nep(), storage: st }) && uitnodigingGezien({ win: nep(), storage: st }) && !uitnodigingMag({ win: nep(), storage: st }) && [...st.m.keys()].every((k) => /^gde-/.test(k)) && st.m.size === 1);
ok('uitnodiging: nooit in de app, op Android of zonder keuzepagina', !uitnodigingMag({ win: nep({ gdeDesktop: {} }), storage: opslag() }) && !uitnodigingMag({ win: nep({ gdeAndroid: {} }), storage: opslag() }) && !uitnodigingMag({ win: nep({ __gteWeb: { cache: 'x', home: '' } }), storage: opslag() }));
ok('uitnodiging: kapotte opslag geeft geen uitnodiging en geen fout', !uitnodigingMag({ win: nep(), storage: { getItem() { throw new Error('x'); } } }) && uitnodigingGezien({ win: nep(), storage: { setItem() { throw new Error('x'); } } }) === false);
const html1 = hoofdmenuHtml({ items: via, summary: null, thumb: '', versie: 'v', uitnodiging: true });
const html0 = hoofdmenuHtml({ items: zonder, summary: null, thumb: '', versie: 'v', uitnodiging: false });
ok('menu met uitnodiging: tekst, link en kruisje; zonder niets', /Ook als app: download voor Windows, macOS, Linux of Android/.test(html1) && /data-dl-uitnodiging/.test(html1) && /data-dl-sluit/.test(html1) && !/sp-dl-uitnodiging|data-hm="downloaden"/.test(html0) && /data-hm="downloaden"/.test(html1));
ok('de uitnodiging staat alleen in het hoofdmenu, niet in de pauze', !/uitnodigingMag|uitnodigingGezien/.test(read('game/js/pausemenu.js')) && /uitnodigingMag/.test(read('game/js/launchchoiceui.js')));
ok('sleutel staat in storagekeys', /downloadUitnodiging: 'gde-download-uitnodiging'/.test(bron));

// 7. het echte bouwresultaat, als web-dist/ er is in de Pages-indeling
const dist = path.join(ROOT, 'web-dist');
if (fs.existsSync(path.join(dist, 'play', 'index.html'))) {
  const dl = fs.readFileSync(path.join(dist, 'index.html'), 'utf8');
  ok('web-dist: de root is de keuzepagina met SEO-tags en zonder plaatshouder', !dl.includes('GDE_SEO') && dl.includes('rel="canonical"') && dl.includes('og:image') && dl.includes('href="play/"') && !dl.includes('web.js'));
  ok('web-dist: sitemap, robots, afbeelding en opruim-worker op de root', fs.readFileSync(path.join(dist, 'sitemap.xml'), 'utf8').includes('/play/') && fs.existsSync(path.join(dist, 'robots.txt')) && fs.statSync(path.join(dist, OG_IMAGE)).size <= OG_IMAGE_MAX_BYTES && !/fetch/.test(fs.readFileSync(path.join(dist, 'sw.js'), 'utf8')));
  ok('web-dist: het spel onder play/ heeft de kaart en de loader', /twitter:card/.test(fs.readFileSync(path.join(dist, 'play', 'index.html'), 'utf8')) && fs.readFileSync(path.join(dist, 'play', 'index.html'), 'utf8').includes('web.js'));
  ok('web-dist: ds-tokens.css, fonts.css en favicon waar de keuzepagina naar wijst bestaan', fs.existsSync(path.join(dist, 'play', 'js', 'ds-tokens.css')) && fs.existsSync(path.join(dist, 'play', 'fonts', 'fonts.css')) && fs.existsSync(path.join(dist, 'play', 'img', 'icons', 'favicon.ico')));
  ok('web-dist: de spelworker en loader zijn gestempeld, home is ../', !/__GDE_/.test(fs.readFileSync(path.join(dist, 'play', 'sw.js'), 'utf8')) && /home: "\.\.\/"/.test(fs.readFileSync(path.join(dist, 'play', 'web.js'), 'utf8')));
} else console.log('(web-dist in de Pages-indeling ontbreekt: de controles op het bouwresultaat zijn overgeslagen)');

console.log(fail ? `${fail} FOUT(EN)` : 'download_page_test: alles groen');
process.exit(fail ? 1 : 0);
