# Webversie: eerste start gemeten en verkleind (#1428, #1427)

Meetopzet: Pages-bouw van main (`GDE_WEB_OPUS_ONLY=1 node web/build.mjs`, wereld uit een eerdere stage), geserveerd met `node web/serve.mjs <poort> --dir=<bouw> --prefix=/GDE-Groningen/ --gzip` (tekst gzip zoals Pages, binaire bestanden niet), headless Chrome met wegwerpprofiel en CDP-drosseling (1,6 Mbit/s, 80 ms vertraging), poorten 9150 en hoger. Drie metingen liepen tegelijk op één machine (swiftshader), dus de seconden zijn indicatief; bytes en verzoeken niet.

## Wat de eerste start kost (voor)

| Onderdeel | Bytes (gzip) | Verzoeken |
|---|---|---|
| JavaScript (1.682 modules in de preloadgolf, 22,5 MB ruw) | 8,48 MB | ca. 1.690 |
| Kaartdelen van de stad (`.gdp`) | 7,55 MB | ca. 100 (range-aanvragen op 82 pakketten) |
| Lettertypen, css | 0,5 MB | ca. 25 |
| Totaal tot het menu | 16,2 MB | 1.860 |

Tijd tot het menu op 1,6 Mbit/s: 118 s (herhaling 125 s). Het laadscherm staat 58 s op "Grunn wordt wakker": 8,5 MB JavaScript is bij 1,6 Mbit/s al 42 s, de rest is wachten op de golf. Daarna 42 s kaartdelen en 17 s opbouwen.

## Wat er veranderd is

1. **Modules zonder commentaar en inspringing** (`web/strip.mjs`, stap 0 van `web/build.mjs`): een kleine lexer (tekenreeksen, sjablonen met `${}`, regex) haalt commentaar, inspringing en lege regels weg; verder verandert er niets (geen hernoemen, regels blijven). Elk bestand wordt bij het bouwen op identieke tokens gecontroleerd; `scripts/web_strip_test.mjs` doet dat ook voor alle 1.729 modules in `game/js` en laat V8 ze ontleden. 22,5 naar 16,4 MB ruw, 8,0 naar 5,5 MB gzip (-31%). `--no-strip` of `GDE_WEB_NO_STRIP=1` zet het uit. Nadeel: regelnummers in de foutlog van de webbouw wijzen naar het gestripte bestand.
2. **`web/serve.mjs`**: `--gzip` en `--brotli` (tekst comprimeren zoals een host), `--dir`, ETag met 304. Voor metingen.
3. **Cache opwarmen**: de modules van het eerste bezoek komen binnen voordat de service worker de pagina bestuurt, dus ze kwamen nooit in de cache (gemeten: na het eerste bezoek stonden er 163 vermeldingen in de cache en geen enkele module). `web/web.js` vraagt 15 s na de start, met de worker actief, elke module nog eens (twee tegelijk); de worker cachet hem (hervalidatie: 304 uit de browsercache). Na 45 s waren er 680 vermeldingen.
4. **#1427, geluid zonder Opus**: web.js meldt bij een Opus-only bouw en een browser die Opus-in-WebM niet als "probably" meldt eenmalig en wegklikbaar: "Geluid werkt niet in deze browser. Werk je browser bij (Safari 18.4 of nieuwer) of probeer Chrome, Firefox of Edge." Het spel speelt stil door. De bouw stempelt `__GDE_SILENT__`. Test: `scripts/web_opus_notice_test.mjs`. Een mp3-terugval is geen optie op Pages (ca. 300 MB extra, zie ADR 0048); wie hem wil, bouwt met `opus_only=false`.

## Na

Eerste bezoek, 1,6 Mbit/s: 13,8 MB (was 16,2; JavaScript 6,07 MB, was 8,48), 1.846 verzoeken (was 1.852), tijd tot het menu 110 s tegen 125 s in dezelfde tweedeling (en 119 s tegen 118 s in de losse run, onder belasting van drie Chromes). Op een rustige machine volgt de winst de bytes: 2,4 MB is ca. 12 s op 1,6 Mbit/s.

## Wat niet kan of niet gedaan is

- **Kaartdelen van de stad (7,2 tot 7,5 MB) zijn al gecomprimeerd** (gzip van `.gdp`: 98%): kleiner kan alleen met minder tegels voor het menu, en het menu heeft de stad nodig (de eerste opbouw eist de hele set, `tileworld.js`). Menu eerst, wereld daarna is een wijziging in de boot van het spel (kosten L), niet gedaan.
- **Geen bundelaar, dus nog 1.846 verzoeken.** Modules in pakketten stoppen breekt `import.meta.url` en de workers (zie `web/preload.mjs`). Op Pages (HTTP/2) maakt het aantal minder uit dan op onze HTTP/1.1-testserver; dat is niet gemeten.
- Pages comprimeert tekst automatisch, maar geen binaire bestanden en (voor zover bekend) geen brotli; brotli is alleen met `serve.mjs --brotli` te simuleren, niet op Pages.
- Tegels (range-aanvragen) worden door de service worker niet gecachet: ook een tweede bezoek haalt 7 MB kaartdelen op. Voorstel: de worker laat `.gdp`-ranges als 200-vermelding met eigen sleutel opslaan (een 206 kan niet in de Cache API).
- Het tweede bezoek na het opwarmen is niet netjes gemeten (alleen het aantal vermeldingen); een echte telefoon, Safari en Pages zelf ook niet.
- Audio laadt al per clip bij gebruik (geen filmmuziek voor het menu): niets aan veranderd.

## Vervolg 11-12 (G27): tweede bezoek en de keuze bundelen (#1428, #1072)

**Kaartdelen in de cache.** `web/sw.js` bewaart nu elke range van een `.gdp` als 200 van precies die lengte onder een eigen
sleutel (`?gde-range=a-b`); `tilestore.js` neemt een 200 van de gevraagde lengte als het stuk. Een tweede bezoek haalt de
7,2 tot 7,5 MB kaartdelen van de stad dan uit de cache in plaats van van het net. Een nieuwe bouw heeft een nieuwe cache, dus
een treffer is altijd van dezelfde bouw. Test: `scripts/web_sw_range_test.mjs` (de echte `sw.js` in een vm). Niet bekeken in
een echte browser (er is geen web-dist gebouwd: de Opus-cache van deze worktree was leeg, 7.000 clips opnieuw coderen).

**Bundelen: niet voor 0.70.** De rem op een eerste bezoek is het aantal bytes, niet het aantal verzoeken:
- 13,8 MB tot het menu is op 1,6 Mbit/s al ca. 69 s pure overdracht; de gemeten 110 s zit daar met de opbouw (17 s) en de
  HTTP/1.1-latentie van onze testserver bovenop.
- GitHub Pages praat HTTP/2: alle ca. 1.850 verzoeken van de preloadgolf gaan tegelijk over één verbinding. Wat een verzoek
  dan nog kost, is zijn kop (HPACK, ca. 150 B heen en terug): ca. 0,3 MB, 1 tot 2 s op 1,6 Mbit/s, plus twee rondes voor de
  golf zelf (elke module heeft een `modulepreload`-hint, #657, #757). Bundelen wint op Pages dus naar schatting 2 tot 4 s
  van de ca. 110 s.
- Lokaal is dat niet te meten: de drosseling van Chrome (CDP) telt de vertraging per verzoek, ook op HTTP/2, en zou bundelen
  dus te gunstig laten lijken. Een echte meting vraagt Pages zelf of een TCP-shaper.
- Bundelen breekt `import.meta.url` (26 modules), 4 workers en 72 dynamische `import()`-aanroepen, en raakt het
  streaming-pad dat Electron en web delen (AGENTS.md). Dat is duur terug te draaien.

**Wat wel helpt, op volgorde van winst:** (1) menu eerst, de rest van de stad na de klik (de boot, kosten L, ca. 7 MB minder
voor het menu); (2) namen inkorten bij het bouwen (een minifier per bestand, zonder bundelen: `import.meta.url` blijft heel;
schatting 6,1 naar ca. 4 MB gzip) — vraagt een bouwafhankelijkheid (esbuild of terser), dus een keuze voor de tech-stack;
(3) het tweede bezoek (hierboven, gedaan). Het voorstel voor een ADR staat in #1428.
