# QA-beeldmachine van het eerste halfuur (29-11)

Issues #1301 (automatische beeldregressie op vaste camerapunten) en #1302 (video-QA van de eerste 30 minuten met frame-analyse).
Doel: visuele fouten in het eerste halfuur en in de belangrijkste scènes opsporen zonder dat een mens elk beeld bekijkt.
De machine komt **naast** de bestaande [KWALITEITSMACHINE.md](KWALITEITSMACHINE.md) (elf vaste punten van `scripts/kwaliteit/beeldregressie.mjs`, `scripts/videoqa/run.mjs`) en
bouwt op `scripts/qa/eerste_uur_beeld.mjs`, `scripts/qa/cutscene_wereld_audit.mjs`, `scripts/lib/pngcheck.mjs` en `scripts/ai/screenshot_scan.mjs`.

## Wat hij doet

| Onderdeel | Bestand | Wat |
|---|---|---|
| Vaste camerapunten (licht) | `scripts/qa/visual_qa.mjs --modus=licht` + `visual_qa.page.js` | Elke cutscene van de eerste 30 minuten staat op zijn eigen plek in de echte wereld (klok 14:00, helder weer, harde sneden, speler vast): één still per shot (het midden), met `--volledig` drie (begin, midden, einde). Per still gaat metadata mee: spreker, hoofdpositie van elke acteur op het scherm, zweefhoogte, camera, HUD. |
| Route in echte tijd (vol) | `scripts/qa/visual_qa.mjs --modus=vol` (start `eerste_uur_beeld.mjs`) | M00, Vismarkt, M01, N1, N3, W1, N2, scooters, J1, bon, M02, N4, M03 en het begin van H3 in echte tijd: drie stills per film (begin, midden, einde), een beeld bij elke ondertitelregel, met HUD- en tekstcontrole uit de DOM. |
| Beeldanalyse | `scripts/qa/visual_qa_lib.mjs` (test: `visual_qa_test.mjs`) | Zuivere functies; zie de tabel hieronder. |
| Regressie | `scripts/qa/visual_qa_gold.json` + `visual_qa_gold/` | Per camerapunt een vingerafdruk (32x18-helderheid plus 64-bits verschilhash) en een miniatuur van 64x36. Geen grote beelden in git. |
| Rapport | `<uit>/index.html`, `<uit>/bevindingen.json` | Miniaturen per scène met de bevindingen eronder; de beelden zelf (alleen de verdachte) staan in dezelfde map, onder `.scr/` en dus niet in git. |

### Wat de analyse keurt

| Soort | Ernst | Hoe |
|---|---|---|
| `zwart-beeld`, `leeg-beeld`, `ongeldig-beeld` | fout | `analyseImage` van `scripts/lib/pngcheck.mjs` (98% zwart, één vlak, magenta of doorzichtig) |
| `overbelicht` | fout (>40% wit) of let-op | aandeel pixels met helderheid 245 of meer, of gemiddeld boven 215 |
| `te-donker` | fout (<12) of let-op (<25) | gemiddelde helderheid |
| `camera-in-object` | let-op | meer dan 62% van het beeld in één kleurbak: de lens zit in of voor een voorwerp (de echte botstest is `cutscene_wereld_audit.mjs`) |
| `winterlook` | fout | onderste kwart en bovenste vijfde bijna kleurloos wit (altijd zomer, constitution 3) |
| `hud-in-film` | fout | HUD, minimap of doelbalk is zichtbaar terwijl een film speelt (DOM) |
| `tekst-afgekapt`, `tekst-overlap` | fout | ondertitel- en grote-tekstvakken buiten het scherm, afgekapt in hun vak of over elkaar (DOM, alleen in de vol-modus) |
| `spreker-niet-in-beeld` | let-op | het hoofd van de spreker valt buiten het scherm |
| `personage-zweeft` | let-op | een acteur 0,6 m of meer boven de grond zonder zithoogte |
| `gezicht-te-donker` / `gezicht-te-licht` | let-op | luminantie van het gezicht van Tammo en Tessa buiten 0,30 tot 0,70 (hoofd in beeld en groot genoeg) |
| `pop-in` | let-op | begin en einde van één shot verschillen sterk terwijl de camera stilstaat |
| `regressie` | regressie | wijkt af van het gouden beeld: handtekening meer dan 8,5% of meer dan 16 van de 64 hashbits |

"Fout" en "regressie" breken `--strict` af; "let-op" komt in de lijst voor een mens of voor de Haiku-scan. Een machine kijkt naar pixels: het rapport is een lijst om te bekijken, geen oordeel.
Personages zonder hoofd of met een vervormd lichaam, kapotte texturen en taalfouten in beeld vangt alleen de Haiku-scan (stap 3).

## Draaien

Voorwaarde: een gestagede game. In een worktree zonder eigen wereldbouw:

```
GDE_PREBUILT_WORLD=<map met index.json> node desktop/build.mjs        # naar desktop/build/game (20 s)
```

`GDE_GAME_DIR` en `ELECTRON_EXE` mogen ook; de runner zoekt Electron zelf in de hoofdmap. Er draait één Electron-instantie met een slot in `~/gde-locks`.

```
# 1. licht: alle cutscenes van de eerste 30 minuten, één still per shot, ca. 6 min
node scripts/qa/visual_qa.mjs --modus=licht --bewaar-alles

# 2. vol: de route in echte tijd (stappen kiezen kan met --only=N1,N3), ca. 25 min
node scripts/qa/visual_qa.mjs --modus=vol --bewaar-alles

# 3. Haiku als tweede paar ogen (kost een paar cent; ANTHROPIC_API_KEY nodig, zie scripts/ai/screenshot_scan.mjs)
node scripts/ai/screenshot_scan.mjs .scr/visuele-qa/<run> --dry
node scripts/ai/screenshot_scan.mjs .scr/visuele-qa/<run>
```

Uitvoer: `.scr/visuele-qa/<modus>-<tijd>/index.html` (openen in een browser), `bevindingen.json`, `run.log`, `electron.log`. Een run opnieuw analyseren zonder Electron: `--analyse=<map> --modus=licht|vol`.

### Gouden stills bijwerken

De eerste run maakt de gouden vingerafdrukken: `--goud-bijwerken` na een run die een mens heeft bekeken. Stills met een fout komen er nooit in.
Na een bewuste wijziging aan beeld (nieuwe belichting, een andere cutscene) draai je de licht-modus opnieuw met `--goud-bijwerken` en commit je `visual_qa_gold.json` en `visual_qa_gold/` (samen onder de 3 MB; de regel in `.gitignore` houdt de grote beelden buiten git).
De drempels staan in `DREMPELS` in `visual_qa_lib.mjs` en zijn gemeten op twee opeenvolgende runs (zie het kopje "Meting").

### Lichte variant voor de coördinator (voor een release)

```
node scripts/qa/visual_qa.mjs --modus=licht --strict
echo %ERRORLEVEL%
```

Exitcode 0 = geen fouten en geen regressies; 1 = fouten of regressies (de lijst staat in de uitvoer en in `bevindingen.json`); 2 = de run zelf mislukte of maakte geen enkele still; 3 = SKIP (geen gestagede game of Electron).
Zonder `--strict` is de exitcode altijd 0 behalve bij 2 en 3. Past in de releasegate als stap "beeldregressie van het eerste halfuur"; zie [RELEASEGATE.md](RELEASEGATE.md).
Het zware pad (vol plus Haiku) is voor de coördinator vóór een grote release.

## Stand van 29-11 (eerlijk)

- Gedraaid: één licht-run over de 15 scènes van de eerste 30 minuten (235 stills, 13,6 min, 1280x720). Die run had de HUD nog in beeld (de pagina zette `cine-hide-hud` toen nog niet; daarna aangepast) en kende de spreker-koppeling nog niet; de 235 `hud-in-film`-fouten van die run zijn dus een kenmerk van de proefopzet, geen spelfout. Na de aanpassing is de licht-run niet meer volledig gedraaid: de schijf liep vol (de coördinator ruimde de build op) en tijdens de tweede poging haperde het laden van de wereldtegels.
- **Er zijn nog geen gouden vingerafdrukken** (`visual_qa_gold.json` ontbreekt): de eerste schone licht-run met `--goud-bijwerken`, door een mens bekeken, maakt ze. Tot dan meldt de machine geen regressies en telt elke still als "zonder gouden beeld". De drempels (8,5% en 16 bits) zijn nog niet gemeten op twee opeenvolgende runs.
- De vol-modus (route in echte tijd, met HUD- en tekstcontrole) is niet gedraaid. De Haiku-scan kon niet draaien: de sleutel is er, maar de verbinding ontbrak ("fetch failed"); de scan zelf is wel in `--scan` ingebouwd (`--scan=droog` telt alleen).
- Bevinding van de proefrun: de binnenscènes van de opening (`story-opening-keuken`) staan in de licht-modus op een straatplek zonder binnenset; hun stills zijn niet bruikbaar (lege straat, hoofden buiten beeld). Een binnenscène moet op zijn eigen plek (de flat) draaien; dat is nog te doen en daarmee zijn dit de enige "fouten" van de run die iets zeggen over de machine, niet over het spel.
- Stagen zonder wereldkopie: laat `world` in `desktop/build/game` een junction zijn (`cmd /c mklink /J`) naar de prebuilt wereld, zoals de coördinator vraagt.

## Beperkingen

- De licht-modus toont de cutscene op een vaste plek met `hideHud`; HUD en tekstcontroles werken dus alleen in de vol-modus.
- Gezichtsluminantie meet het gemiddelde in een cirkel rond het hoofd: een hoofd achter een voorwerp of met een hoed geeft een vals alarm (let-op, geen fout).
- De opening (`story-opening-keuken`, `story-opening-verhuisdag`) zit niet in de cutscene-catalogus en staat in de lijst alleen voor het geval dat; de openingsfilm loopt in de vol-modus mee via `scripts/qa/opening_dubbel.mjs`.
- Scènes die niet in de catalogus staan, melden `niet in de catalogus` in de uitvoer en tellen niet als fout.

Samen spelen: dit is een ontwikkelhulpmiddel zonder spelerseffect; geen regel nodig.
