# Bugtriage 30-11: regie boven de baseline (gate-regie-30-11)

Branch `gate-regie-30-11` (vanaf origin/main 884e736ea, niet gepusht). Doel: de lint-stap van de statische gate (`node scripts/cutscene_lint.mjs --meld`) groen. Alleen Node-tests; geen Electron gestart. Niets in beeld bekeken: de regie is met de linter en de camerageometrie gecontroleerd, niet met het oog. Alle scenes staan daarom nog op "nog niet bekeken". Geen tekst, spraakregel, volgorde van stappen of save geraakt.

De uitvoer van de linter toont maar 15 FAIL-regels; het werkelijke aantal boven de baseline was 36 cutscenes (50 vondsten). Daardoor kwamen er naast de genoemde ook h5d-hooi, h6d-hilbrand, h6d-invaller en .2, h6d-tactiek.2, h6x-bekerduel.2, h7x-dienstrooster, h7x-schoolrit.2, h8x-tour, h10x-boerderij.2, h7x-spoor, h8x-binnenvaart, h3-borrel, h3-plantsoen en d11x-lijn bij.

| Regel | Scenes | Oorzaak | Reparatie |
| --- | --- | --- | --- |
| CS-C13 slotbeeld | d8x-touwtje, h10x-boerderij.2, h10x-feest.2, h5d-hooi, h6d-hilbrand, h6d-invaller.2, h6d-tactiek.2, h6x-bekerduel.2, h7x-dienstrooster, h7x-schoolrit.2, h8x-tour, h12d-avond (regel 9) | Het slotbeeld is een wijde shot van achter het duo en kwam al 1,0 s na het begin van een korte slotregel van Tessa of Tammo: meer dan de helft van die regel zagen we hun achterhoofd. | `closeGap: 1.5` in de drie `spec`-helpers (depth_h5h6h12, u40_loopbanen, depth_service_ships): het slotbeeld komt later, de regel is dan voor minder dan de helft van achteren te zien. |
| CS-C13 opening | h5d-sleutel, h5d-melken.2, h12d-avond (regel 0) | Opent Tessa de scène, dan stond het openingsbeeld achter het duo. | Parameter `voren` in `spec` van cutscenes_depth_h5h6h12.js: openingsbeeld aan de voorkant van het duo (`[1.6, 3.4, 2.0]` naar `[1.1, 2.7, 1.8]`). |
| CS-C14 | h3-borrel, h3-plantsoen en de depth-scenes hierboven | Het beeld voor het slotbeeld duurde 1,0 s. | `closeGap: 1.25` (h3) of 1.5 (helpers). |
| CS-C06 | h5d-joost, J4 | Het wijdere beeld van een lange regel (`splitLongShots`) sprong over de as. | `shotFix` met hetzelfde schouderbeeld wijder (side 0,55, dist 2,5, fov 42). |
| CS-C06 | story-eikea | Slotshot van Veldkamp stond aan de andere kant. | `shotFix` voor L12 op de plek van L10 (cutscenes.js, variant eikea). |
| CS-C12 | h11y-proef, h4y-markt, h5-ypie | Terrastafel, marktkraam en koe stonden tussen camera en spreker of vlak achter hem. | Tafel (x 4,2 naar 7,2), kraam (x 4,6 naar 6,4) en koe1 (x 5,6 naar 6,4) verschoven; de scene-props staan daarmee 1 tot 3 m verder weg. |
| CS-V05 | d11x-lijn | Oma Trijntje draaide bij "En een lege pan" met haar rug naar de gasten naar de pan. | De beat wijst nu (`anim: 'point'`) in plaats van `face: 'prop:pan'`. |

Baseline: niet verhoogd of aangepast voor iets wat niet op te lossen was; alles is opgelost. Met `--baseline=schrijf` is hij met 2 telleruitkomsten verlaagd (153 vondsten). Resultaat: `cutscene_lint --meld` meldt 0 FAIL, exit 0.

Tests: cutscene_lint_test 80, cutscene_regieregels_test 20, cutscene_shots_test, cutscenes_akte1, h1h3, h5h14, h11h16, audit, kort, propclip en alle `regie_*_test` groen. `cutscenes_h4h6_test` meldt 589/625 (stappen zonder regie of reden, o.a. h4y-markt); dat is op origin/main hetzelfde (niet door deze wijziging).

Samen spelen: alleen cutscene-regie (camera, positie van scene-props); scenes zijn lokaal en niets gaat over het net. Raakvlakken: geen bestanden van andere clusters, behalve de regiebestanden `cutscenes_*.js`.
