# Downloadpagina en vindbaarheid van de webversie (29-11)

Aanleiding (lezer van een krantenartikel, via de eigenaar): "Misschien een pagina waar je hem ook kan downloaden? Nu krijg je per definitie de webversie" en "bij Google vind je de rest niet". De GitHub Pages-site start direct het spel; een bezoeker wist niet dat er ook een installeerbare versie is.

## Wat er is

- **`web/download/index.html`**: een statische Nederlandse pagina (huisstijl via `ds-tokens.css` en `fonts.css` van het spel, geen externe fonts, scripts of trackers). Werkt zonder JavaScript; een klein inline script (`navigator.userAgent`) markeert alleen het platform van de bezoeker en zet die knop bovenaan. Na de bouw staat ze op `/GDE-Groningen/download/`.
- Inhoud: Speel in je browser (direct, geen installatie, dezelfde game; trager laden en browsergeheugen; zonder Opus-ondersteuning geen geluid) tegenover Download de volledige versie (sneller laden, offline, meer prestaties, eigen opslag, Samen spelen); een grote knop per platform (Windows, macOS, Linux, Android) en Alle versies en wijzigingen; de eerlijke notitie dat elke versie een pre-release is en dat de builds niet ondertekend zijn (Windows en macOS kunnen een waarschuwing tonen; zie `docs/RELEASEN.md`); een korte Systeemeisen (alleen wat vaststaat: 64-bit, Android 7.0 uit `minSdkVersion 24`, een videokaart die 3D aankan, veel geheugen; er is geen vaste minimumlijst); links naar Speel nu en de issues.
- **Links zijn vast en statisch**: de platformknoppen wijzen naar `https://github.com/NatusPella/GDE-Groningen/releases/latest` en de releasepagina. Er is **geen** fetch naar de GitHub-API (geen releaseinformatie opgehaald); de bestandsnamen staan er als tekst bij (`…-windows-portable.exe`, `…-mac.dmg`, `…-linux.AppImage` en `.tar.gz`, `…-android-debug.apk`).
- **`web/seo.mjs`**: pure functies voor de head-tags (title, description, canonical, Open Graph, Twitter-kaart), `sitemap.xml` en `robots.txt`. `web/og-image.jpg` (1200x630, ca. 77 kB, de Grote Markt met kermis) is de kaartafbeelding; de bouw weigert hem boven 150 kB.
- **`web/build.mjs`** (stap 2b) vult de tags in `web-dist/index.html` en in de downloadpagina, kopieert de pagina en de afbeelding, en schrijft `sitemap.xml` en `robots.txt` (met `GDE_SITE_URL` te overschrijven voor een fork). `scripts/pages_site_check.mjs` keurt een site zonder deze bestanden af.
- **Service worker**: `download/` wordt niet door de worker afgehandeld (niet in de precache, niet in de spelcache).
- **In het spel (alleen webbouw)**, `game/js/downloadlink.js`: een rij **Downloaden** in het hoofdmenu (onder Instellingen, bereikbaar met pijlen, cijfer, Enter en controller), een blok Downloaden onder Over, en een kleine wegklikbare uitnodiging "Ook als app" in het hoofdmenu, één keer per apparaat (vlag `gde-download-uitnodiging`). Alles opent `download/` in een nieuw tabblad met `noopener`. Niet in Electron, niet op Android, niet tijdens een film of missie.

## Constitution 4

Het zijn gewone links die de speler zelf aanklikt; het spel en de pagina halen niets op en sturen niets (geen spelergegevens in het adres). Geen uitzondering of ADR nodig; `rules_audit` blijft groen zonder nieuwe regel in `NETWERK_GOEDGEKEURD`, omdat de spelcode alleen naar het eigen `download/` wijst.

## Vindbaarheid, eerlijk

Een `robots.txt` en `sitemap.xml` onder `/GDE-Groningen/` worden door crawlers niet als domeinbestand gelezen (dat moet in de root van `natuspella.github.io`); de sitemap werkt via Search Console of de `<link rel="canonical">` en de links vanuit de README. Het opnemen in zoekresultaten is niet te sturen of te meten vanuit de repo.

## Samen spelen

Niet van toepassing: een pagina en een link per apparaat; geen spelstaat, geen beloning, geen netwerk.

## Test

`node scripts/download_page_test.mjs` (pagina, links, geen externe bronnen, SEO, sitemap, menu alleen in de webbouw, uitnodiging) en, na `node web/build.mjs`, dezelfde test op het bouwresultaat in `web-dist/`.
