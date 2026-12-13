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
2. **Meten (vóór elke bundel):** `scripts/perf/loadcheck.sh` of `fpslaad.mjs` (`__loadMarks`) op een stille machine, een stage met en een
   zonder stap 1, en een met een bundel als dat een proef is. Alleen als de parse- en compileertijd of het aantal verzoeken in die meting
   aantoonbaar de rem is, volgt fase 3.
3. **Bundelen van het statische deel (alleen na fase 2):** `esbuild.build` met `splitting` en `format: 'esm'` vanaf de statische
   importgrafiek van `main.js` (de modules die `reachableFromMain` al kent), in een paar chunks. De ingang van elke lazy-geladen groep
   (interieurs, streaming, werkers, `import()`-doelen) blijft een eigen bestand. Modules met `import.meta.url` of een `new URL(..., import.meta.url)`
   blijven buiten de bundel tot ze een expliciet pad krijgen. `modulepreload` wijst dan naar de chunks.

## Afgewezen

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
