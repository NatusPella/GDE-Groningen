# Keuzepagina op de Pages-root, spel onder /play/ (29-11)

Aanleiding (lezer van een krantenartikel, via de eigenaar): "Misschien een pagina waar je hem ook kan downloaden? Nu krijg je per definitie de webversie" en "bij Google vind je de rest niet". Besluit van de eigenaar (29-11, "Downloadpagina eerst"): de root van de Pages-site is een keuzepagina; het spel staat onder `/play/`.

## Indeling van de site

| Adres | Wat |
| --- | --- |
| `https://natuspella.github.io/GDE-Groningen/` | de keuzepagina (`web/start/index.html`): Speel nu in je browser, Verder spelen (alleen met een opgeslagen spel), Download de volledige versie en alles eromheen |
| `…/GDE-Groningen/play/` | het spel (web/build.mjs met `GDE_PLAY_PATH=play`), met zijn eigen service worker (scope `/play/`) |
| `…/sitemap.xml`, `…/robots.txt`, `…/og-image.jpg`, `…/sw.js` | root: sitemap met de root en `play/`, robots, kaartafbeelding en de opruim-worker (zie onder) |

Wat er eerder gold: ADR 0048 had "marketing in de root, spel onder /play/", op 24-11 kwam het spel op de root en verwees `/play/` door; sinds 29-11 is het weer "keuzepagina op de root, spel onder /play/", nu met een echte spelmap onder `/play/` (geen doorverwijzing meer). Zie de aantekening in ADR 0048.

## De keuzepagina

- Statisch, Nederlands, huisstijl via `play/js/ds-tokens.css` en `play/fonts/fonts.css` (geen externe fonts, scripts of trackers). Eén klein inline script: het zet het platform van de bezoeker bovenaan (`navigator.userAgent`) en toont **Verder spelen** als er op dit apparaat een opgeslagen spel is. Dat laatste leest alleen of de sleutel bestaat (`localStorage.getItem` op `gde-save-v1-nieuw`, `gde-save-v1` en de plekken 2 tot 8); er wordt niets opgeslagen of verstuurd. localStorage is per origin, niet per pad: saves van de oude root-URL staan ook voor `/play/`.
- Inhoud: Speel in je browser tegenover de volledige versie, een knop per platform (Windows, macOS, Linux, Android) en Alle versies en wijzigingen, de eerlijke notitie over pre-releases en niet-ondertekende builds (Windows en macOS kunnen een waarschuwing tonen; zie `docs/RELEASEN.md`), systeemeisen (alleen wat vaststaat, geen vaste minimumlijst), links naar het spel en de issues.
- **Links zijn vast en statisch**: de platformknoppen wijzen naar `https://github.com/NatusPella/GDE-Groningen/releases/latest` en de releasepagina. Geen fetch naar de GitHub-API.
- De paginatelling (ADR 0055) zit alleen in het spel (`play/`), niet op de keuzepagina.

## Bouw en workflow

- `web/build.mjs`: zonder `GDE_PLAY_PATH` blijft web-dist één spel op de root (itch.io, Android, lokaal; geen keuzepagina, geen Downloaden-items). Met `GDE_PLAY_PATH=play` (de Pages-workflow zet dat) verhuist de bouw aan het eind met renames (geen kopie) naar `web-dist/play/` en komen op de root de keuzepagina, `og-image.jpg`, `sitemap.xml`, `robots.txt` en `sw.js` (opruim-worker). Ook de head-tags van het spel (canonical `…/play/`, Open Graph, Twitter-kaart) en `window.__gteWeb.home = '../'` in `web.js` komen dan.
- `web/seo.mjs`: pure functies voor de tags, de sitemap en robots. `web/og-image.jpg` is 77 kB (grens 150 kB, de bouw weigert groter).
- `pages-deploy.yml`: `GDE_PLAY_PATH: play`, de doorverwijzing van `/play/` is weg, `pages_site_check` en `web_shell_test` lezen de indeling.
- `scripts/pages_site_check.mjs` herkent de indeling (`play/index.html` aanwezig) en eist: keuzepagina met link naar de nieuwste release en naar `play/`, sitemap met beide pagina's, robots, afbeelding, een canonical op het spel en een root-worker zonder fetch-handler.
- **Oude service worker:** tot 29-11 registreerde het spel `sw.js` met scope `/GDE-Groningen/`. Een bezoeker van toen haalt bij de volgende keer `/GDE-Groningen/sw.js` op en krijgt nu `web/retire-sw.js`: die schrijft niets in een cache, meldt zichzelf af en laat alles naar het netwerk. De nieuwe spelworker onder `/play/` ruimt bij het activeren alle andere `gde-*`-caches op (dat deed hij al). Oude links naar de root tonen de keuzepagina.

## In het spel (alleen webbouw met keuzepagina)

`game/js/downloadlink.js`: een rij **Downloaden** in het hoofdmenu (onder Instellingen; pijlen, cijfer, Enter en controller werken), een blok Downloaden onder Over, en één keer per apparaat een kleine wegklikbare uitnodiging "Ook als app" in het hoofdmenu (vlag `gde-download-uitnodiging`). Alles opent de keuzepagina (`../` ten opzichte van `/play/`) in een nieuw tabblad met `noopener`. Niet in Electron, niet op Android, niet zonder keuzepagina (itch.io), niet tijdens een film of missie.

## Constitution 4

Gewone links die de speler zelf aanklikt; het spel en de pagina halen niets op en sturen niets, de pagina leest alleen lokaal of er een save is. Geen uitzondering of ADR nodig.

## Vindbaarheid, eerlijk

Een `robots.txt` en `sitemap.xml` onder `/GDE-Groningen/` worden door crawlers niet als domeinbestand gelezen (dat moet in de root van `natuspella.github.io`); de sitemap werkt via Search Console, de canonical en de links vanuit de README. Opname in zoekresultaten is niet te sturen of te meten vanuit de repo.

## Samen spelen

Niet van toepassing: een pagina en een link per apparaat; geen spelstaat, geen beloning, geen netwerk.

## Test

`node scripts/download_page_test.mjs` (pagina, links, geen externe bronnen, Verder spelen met nep-opslag, SEO, sitemap, de indeling die de bouw maakt op een nepbouw, de opruim-worker, menu en uitnodiging alleen in de webbouw) en `node scripts/pages_deploy_test.mjs` (workflow en samengestelde site). Na `GDE_PLAY_PATH=play node web/build.mjs` controleert dezelfde test ook `web-dist/`. De volledige bouw met wereld en audio is op deze machine niet gedraaid (schijf vol); de indeling is op een kleine nepbouw bewezen.
