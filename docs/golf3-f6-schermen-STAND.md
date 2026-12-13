# Stand golf3-f6-schermen (beeldreview van elk scherm en HUD-element)

Opdracht: elk scherm en HUD-element in beeld bekijken, beoordelen en naar AAA-niveau brengen. Branch `golf3-f6-schermen` vanaf `integratie-0.73`. Geen push, merge of tag door de agent.

## GEDAAN

| Wat | Bestand | Test | Commit |
|---|---|---|---|
| Inventaris: 266 schermen, 74 HUD-elementen, 249 zonder beeldscene | `docs/SCHERMEN-INVENTARIS-13-12.md` | uit de code, bronbestanden gecontroleerd op bestaan | 9ba89631a |
| 218 ui-scenes (126 op 1280x720 inclusief controller-varianten, 31 op 1920x1080, 17 op 3440x1440, 44 op 1280x800) | `scripts/beeld/ui_scenes.mjs` (bron), `scripts/beeld/scenes.json` (uitvoer), `scripts/beeld/scenes.page.js` (`na`-acties) | `node scripts/beeld_test.mjs` | 9ba89631a |
| B1 tabstreep onder de juiste tab bij elke menuzoom | `game/js/ds-micro.css` | `scripts/schermen_review_1312_test.mjs`, `scripts/dsmicro_tablijn_test.mjs` | 0d2163a35 |
| B2 sectiekaarten op Snackwagen niet meer geplet | `game/js/farm.css` | idem | 0d2163a35 |
| B3 Spullen: plaatjes binnen het blad | `game/js/ds-bezit.css` | idem | 0d2163a35 |
| B4 Over: datum los van de versie, zeefdrukletter | `game/js/pausemenu.css` | idem | 0d2163a35 |
| B5 telefoonkaart: afzender zonder misdruk | `game/js/phonefeed.css` | idem | 0d2163a35 |
| B6 winkel: geen minimap onder het blad, voetregel als kaart | `game/js/hud_panel.css`, `game/js/shopui.css` | idem | 0d2163a35 |
| B7 Voetbal: bladbrede bordkaart recht | `game/js/voetbalcarriereui.js` | idem, `scripts/voetbal_ui_test.mjs` | zie git log |
| B8 Cheats: rijen op de bladmarge | `game/js/pausemenu.css` | idem | zie git log |
| U2 opstartfout: knop Opnieuw laden in de laadkaart, zeefdruk (audit-uiux 2) | `game/js/main.js` | `schermen_review_1312_test.mjs` | zie git log |
| U3 laadscherm: statusregel niet gedimd (audit-uiux 18) | `game/index.html` | idem | zie git log |
| U4 controller-focusring volgt `--ds-focus` (audit-uiux 3, deels) | `game/js/a11y.css` | idem | zie git log |

Geen van de reparaties B1 tot B8 is na de reparatie opnieuw in beeld bekeken (nog niet bekeken). De fouten zelf zijn wel in beeld gezien.

## BEZIG

- (14-12, Sonnet-overname) De lokale beeldrun `.scr/b2/` stond na 10 minuten op 0/218 beelden (netwerkservice herstart) en is niet afgemaakt; er is niets nieuws in beeld bekeken. Oorspronkelijk: lokale beeldrun van alle ui-scenes: `.scr/b2/` (niet in git). Gestart 13-12 rond 17:24 (logtijd), vier Electron-groepen na elkaar. Kijk in `.scr/b2/run.log` en `.scr/b2/beelden/uitslag.json`. Is de run afgebroken, start hem opnieuw (zie "Zo draai je de beelden").
- Het oordeel per beeld staat in `docs/SCHERMEN-REVIEW-13-12.md`; dat bestand groeit per bekeken beeld.

## VOLGENDE STAPPEN

1. Bekijk de beelden in `.scr/b2/beelden/*.png` met de Read-tool en vul `docs/SCHERMEN-REVIEW-13-12.md` aan (per beeld: bevinding, ernst, bewijsbestand). Lees eerst `uitslag.json`: een scene met `fout` of `paginafout` toont het scherm mogelijk niet.
2. Repareer scenes die hun scherm niet tonen, in `scripts/beeld/ui_scenes.mjs`; daarna `node scripts/beeld/ui_scenes.mjs` en `node scripts/beeld_test.mjs` (moet `beeld_test: ok` geven). Bekend uit de proefrun: de telefoonkaart en de tipkaart kwamen een scene te laat in beeld (wachttijd is verhoogd, niet opnieuw gezien); het radiowiel opende niet met `byKey: true` (nu `false`, niet opnieuw gezien).
3. Los de open bevindingen uit de review op, zwaarste eerst, in CSS of JS volgens `DESIGN_SYSTEM.md`; per reparatie een controle in `scripts/schermen_review_1312_test.mjs` (moet `controles ok` geven) en `node --input-type=module --check < bestand.js` voor gewijzigde JS.
4. Stage opnieuw en draai alleen de geraakte scenes om B1 tot B7 en nieuwe reparaties in beeld te bevestigen: `menu-settings-a11y`, `menu-verhaal-personages`, `menu-boerderij-snack`, `menu-spullen`, `menu-over`, `hud-lopen`, `ui-winkel-wapens`, `menu-voetbal`.
5. Changelog: de Nederlandse regels staan onder `[Unreleased]`; vul aan bij elke nieuwe spelerzichtbare reparatie.
6. Vraag de coördinator om een beeldrun op Actions (`ci/beeld-ui`) voor alles wat lokaal niet in beeld kwam.

- Open uit audit-uiux.md, klein: 9 (Minder beweging / Beweging beperken: één naam kiezen, WOORDENLIJST), 10 (foutmeldingen met oorzaak: opslag, instellingen), 3 (`cp-overlay` zet `--ink` op crème op een papieren kaart; DESIGN-SCHULD rij 10 terug naar open), 4 (J/N-glyphs in Samen spelen; golf3-p28 raakt dit), 1 en 5 (controller: gamepad.js, groter, apart).
- U2 tot U4 zijn alleen als broncontrole getest, niet in beeld bekeken (nog niet bekeken).

## BESLUITEN EN VALKUILEN

- **Zo draai je de beelden lokaal.** Stage: `GDE_PREBUILT_WORLD=<worktree>/.scr/world node desktop/build.mjs` (de wereld is een kopie in `.scr/world`; `build.mjs` wist eerst `desktop/build`, dus wijs nooit naar de build van een andere worktree die net herbouwt). Draaien: `ELECTRON_EXE='C:\Users\abuis\GIT\GDE-Groningen\desktop\node_modules\electron\dist\electron.exe' node scripts/beeld/run_scenes.mjs --out=.scr/<map> "--scenes=ui-*" --limiet-min=100`. De runner neemt zelf een slot en wacht als er twee bezet zijn (de proefrun wachtte 20 minuten). Tien scenes kosten ongeveer zes minuten.
- **`GDE_STAGE_OUT` binnen de repo mag alleen `desktop/build` of `web-dist` zijn**; een map onder `.scr` wordt geweigerd.
- **Schrijven in een andere worktree** blokkeert het harnas; ga er met EnterWorktree (pad) in.
- **Backslashes in een Bash-heredoc verdwijnen**: schrijf regexen met de Write- of Edit-tool.
- **ui-scenes zijn gegenereerd.** Bewerk `scripts/beeld/ui_scenes.mjs`, nooit de ui-blokken in `scenes.json`. De schrijver laat alles vóór de eerste ui-scene letterlijk staan (scenes.json is geen schone `JSON.stringify`).
- **Startkaarten houden een module-toestand vast** (`open` in `launchchoiceui.js`). De scenes laden daarom een eigen module-exemplaar (`imp2`, met `?beeld=`) en sluiten met een klik of Escape. Het hoofdmenu vangt Escape en Enter en staat daarom achteraan in zijn groep; de opstartfout staat als allerlaatste.
- **De nagebootste sessie van Samen spelen** (zonder netwerk) gaf een foutkaart `s.setInput is not a function`; de stub heeft nu `setInput`. Een foutkaart in een samen-scene is een artefact van de stub, geen bevinding.
- **Niet gedaan, bewust:** de toetsglyph toont "SPACE" en "ENTER" (Engels) omdat het één teken uit de CC0-glyphfont is (DESIGN_SYSTEM.md, Input glyphs; ADR 0041). In de herbindlijst staat "SPATIE". Dat is een vraag voor de eigenaar (constitution 1), geen reparatie van deze branch.
- **Niet gedaan, bewust:** "Meld het op GitHub" op het hoofdmenu en in Instellingen noemt een echt merk (constitution 2). Het is een functionele verwijzing naar de plek waar je meldt; vraag voor de eigenaar.
- **Afstemming:** golf3-p28 raakt onder meer `startscreen.js`, `story.js`, de focusring, J/N-glyphs en de interface-schuif; golf3-f1-ux raakt `pausemenu.js`, `pausesearch.js`, `shopui.js`, `shopui.css` (twee regels), `todoui.js`, `garages.js`. Deze branch raakt `shopui.css` op een andere regel (voetregel); verder geen overlap op het moment van schrijven. Kijk opnieuw met `git diff --stat integratie-0.73...golf3-p28` voor je een bestand aanraakt.
- **Niet gemeten:** contrast is tot nu toe op het oog beoordeeld, niet nagerekend per kleurpaar; fps en geluid vallen buiten deze opdracht.
- **De CI-run 49117581351 had maar 19 scenes** (op die commit stonden er nog geen 313 in de lijst). Extra menubeelden kwamen uit run 49121211935 (ci/beeld-p14, 41 beelden) en 49118116989 (ci/beeld-p01); die staan in `.scr/ci/` (niet in git).

## RAPPORT

Volgt aan het eind; tot dan is dit bestand de stand.
