# 0066 - Bundelen gefaseerd: eerst meten, esbuild als optionele bouwstap

- **Status:** besloten
- **Datum:** 2026-12-13
- **Spec:** `.specs-fire/standards/publicatie.md` (webbouw), `scripts/lib/esbuildstep.mjs`

## Context

Het spel laadt ca. 1.900 losse modules (25,7 MB ongecomprimeerd, 9,2 MB gzip). Elke module heeft een `modulepreload`-hint (#657, #757,
dekkingstest `modulepreload_dekking_test`), zodat ze in één golf binnenkomen. De rem op de webversie is vooral het aantal bytes (#1428:
13,8 MB tot het menu), op Electron de parse- en compileertijd van de modules (#1072). Eerdere rondes (G27, #1490) kozen "niet bundelen
voor 0.70": bundelen breekt `import.meta.url` (26 modules), 4 workers en 72 dynamische `import()`-aanroepen en raakt het streaming-pad
dat Electron en web delen. Eigenaar (13-12): bundelen mag, gefaseerd: eerst meten, dan esbuild als optionele bouwstap in
`desktop/build.mjs` en `web/build.mjs` (de release-Actions doen het), lazy-geladen modules (interieurs, streaming) blijven eigen delen.

## Besluit

Drie fasen, elke fase is los terug te draaien:

1. **Verkleinen per bestand (nu):** `scripts/lib/esbuildstep.mjs` verkleint elke module met esbuild `transform`, zonder te bundelen.
   Importpaden, exportnamen, `import.meta.url`, workers en dynamische imports blijven gelijk. Stand `veilig` (standaard als esbuild er is:
   spaties, commentaar en syntax) en stand `namen` (ook lokale namen binnen een module; eerst via een Electron-rookproef bekijken).
   Gemeten op `game/js` (1.986 bestanden): ruw 25,7 MB; strip (`web/strip.mjs`) 18,4 MB en 6,22 MB gzip; `veilig` 15,6 MB en 5,87 MB
   gzip; `namen` 13,5 MB en 5,56 MB gzip. De stap is optioneel: zonder esbuild valt `web/build.mjs` terug op de strip, en `desktop/build.mjs`
   doet niets. esbuild is geen repo-afhankelijkheid; `pages-deploy.yml` installeert een vastgezette versie in `.tools/` (niet in git), met
   `continue-on-error`.
2. **Meten (vóór elke bundel; stand: loadcheck bundel/min/base klaar om te draaien, uitslag volgt):** `scripts/perf/loadcheck.sh` of `fpslaad.mjs` (`__loadMarks`) op een stille machine, een stage met en een
   zonder stap 1, en een met een bundel als dat een proef is. Alleen als de parse- en compileertijd of het aantal verzoeken in die meting
   aantoonbaar de rem is, volgt fase 3.
3. **Bundelen van het statische deel (gebouwd, optioneel, standaard uit):** scripts/lib/esbuildbundle.mjs, aangezet met `--bundle` of `GDE_BUNDLE=1` (naast de verkleinstand). `esbuild.build` met `splitting` vanaf `js/main.js`; de ingangen zijn verder alle bestanden die de browser los laadt (`new URL('./x.js', import.meta.url)`: de vijf workers en worklets), en elk `import()`-doel wordt vanzelf een eigen chunk (interieurs, streaming en de andere lazy delen blijven dus apart en laden pas als ze nodig zijn). `three` en `/vendor/*` blijven extern (importmap). `import.meta.url` werkt ook in een chunk: een plugin zet het in elke module om naar het oorspronkelijke pad, zodat `new URL('./hud_panel.css', import.meta.url)` op dezelfde plek uitkomt. In `desktop/build.mjs` loopt de stap na de audio- en offlinecontrole (stap 5d, die lezen de losse modules) en vóór de modulepreload-hints; `web/build.mjs` doet hem vóór de strip. Daarna controleert `verifyBundle` dat elk relatief pad bestaat; een bundel met een ontbrekend pad laat de bouw falen. De `modulepreload`-golf volgt de statische chunks (`reachableFromMain` begrijpt nu ook `from"./x.js"` zonder spaties). Gemeten op `game/js`: 2.028 bestanden worden 370 (176 chunks, 5 workers/worklets, de rest is ongebundelde hulpmodules die niet vanaf main.js bereikbaar zijn); 25,7 MB wordt 14,7 MB (`veilig`). Chunknamen zijn inhoudshashes: een ongewijzigde chunk blijft in de cache van de speler staan bij een nieuwe versie.

   **Wat de bundel niet kan:** harnassen en devtools die een module met een vast pad importeren (`import('/js/cinematics.js')` in `desktop/devtools.js`, `scripts/perf/geocheck.js`) werken niet op een gebundelde stage; die draaien op de ongebundelde stage. Alleen de release-Actions en de webbouw zetten `GDE_BUNDLE=1`.

   **Gemeten (fase 2, Actions-run 49114708724, `perf-laadmeting.yml`, ubuntu-latest, Xvfb, software-GL, vijf runs per variant, mediaan):** tot het titelscherm base 9,18 s, min 9,01 s, bundel 8,44 s (-8 % tegen base); de start van de pagina tot `boot` (modules laden en uitvoeren) 1,12 s tegen 1,08 s en 0,61 s (bijna de helft); het stuk daarna (kaart, wereld, systemen) is in alle drie gelijk (8,07, 7,93 en 7,80 s, binnen de spreiding). Heap bij het titelscherm: 1.141, 1.124 en 864 MB. Dus: per bestand verkleinen levert op de laadtijd nauwelijks iets (het scheelt bytes, geen parse-tijd), de bundel haalt de modulewaterval weg (-0,5 s) en bespaart heap. De winst is bescheiden (~0,75 s van 9) en software-GL op een runner zegt weinig over een echte GPU; de eerste run van base was een koude start (14,5 s) en telt zo mee in het maximum, niet in de mediaan.

   **Besluit:** de bundel blijft standaard uit tot de eigenaar hem goedkeurt (afweging: 0,5 tot 0,75 s sneller laden en 250 MB minder heap tegen foutmeldingen zonder sourcemap en harnassen die modules met een vast pad importeren). Een speelrun op de bundel (haperingen, interieurs) is nog niet gedaan; `perf-metingen.yml` kan dat op een gestagede bundel doen.

4. **Modulepak zonder bundelaar (#1490, optioneel, standaard uit):** `web/build.mjs --pack` (of `GDE_PACK=1`) zet de modules van de eerste golf (dezelfde lijst als de modulepreload-hints) byte voor byte in één bestand, `js/modules-<hash>.pack` (`scripts/lib/modulepack.mjs`, geen afhankelijkheden). De service worker haalt het pak bij de installatie op en zet elke module in de cache onder zijn gewone adres; `web.js` wacht daarvoor tot 40 s op de worker (zonder pak 8 s). De modulepreload-hints vervallen dan (ze zouden op het eerste bezoek alsnog 1.800 verzoeken doen). Omdat er niets herschreven wordt, blijven `import.meta.url`, workers, worklets, top-level await en dynamische imports gelijk; bij een kapot pak, een netfout of `?nosw` laden de losse modules zoals eerst. `scripts/modulepack_test.mjs` draait een modulegraaf met cirkel, top-level await en dynamische import eenmaal los en eenmaal uit het pak (Node-hooks) en eist hetzelfde logboek, doet hetzelfde met echte spelmodules en laat `web/sw.js` in een vm het pak uitpakken. Niet gemeten in een echte browser: de eerste meting is `perf-laadmeting.yml` met een gestagede pakbouw.

## Afgewezen

- **Eigen bundelaar die imports herschrijft (zonder esbuild):** vraagt een eigen parser voor live bindings, cirkels, top-level await en `import.meta.url` in 2.000 modules; het modulepak levert de lagere verzoekentelling zonder dat risico.

- **Alles in één bundel nu:** breekt `import.meta.url`, de werkers en de dynamische imports; één wijziging invalideert de hele cache van een
  speler; niet terug te draaien zonder meting. Pages praat HTTP/2, dus het aantal verzoeken is daar niet de bottleneck (geschat 2 tot 4 s van 110 s).
- **terser of rollup in plaats van esbuild:** trager of zwaarder, zelfde afhankelijkheidsvraag; esbuild is één binair bestand zonder keten.
- **esbuild in `desktop/package.json` zetten:** dwingt elke ontwikkelaar en elke Electron-bouw (macOS, Linux, Android) tot een nieuwe
  afhankelijkheid en een nieuwe lockfile; de stap is een bouwoptimalisatie, geen vereiste.
- **Eigen minifier uitbreiden (`web/strip.mjs`):** blijft veilig maar kan geen syntax of namen verkorten; ons eigen lexer onderhouden voor 3% meer is het niet waard.

## Gevolgen

- De webbouw is niet meer byte-voor-byte gelijk aan de bron zodra esbuild draait; foutmeldingen in de webversie wijzen naar verkleinde regels
  (er is geen sourcemap). De strip-controle op gelijke tokens geldt alleen voor de strip, niet voor esbuild; `esbuildstep_test` toetst de eigenschappen die ertoe doen.
- Stand `namen` wordt pas de standaard na een Electron-rookproef en een speelronde; tot dan blijft `veilig` de stand.
- Samen spelen: geen invloed op het protocol; host en gast draaien dezelfde bouw (versiecontrole blijft `VERSION`).
