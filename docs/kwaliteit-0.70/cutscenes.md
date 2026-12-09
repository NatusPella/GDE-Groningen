# Scorekaart 0.70: cutscenes en regie

Kwaliteitsronde 0.70 (#1460), fase 1: meten en bewijzen. Systeem: alle cutscenes van het verhaal, camera en kadrering,
sprekers in beeld, ondertitels, lipsync en stem, overgangen van en naar het spel, overslaan en het intro-filmpje.
Branch `kw-cutscenes-09-12` (vanaf `origin/main` 5caaeda3f), 09-12.

**Build:** eigen stage van main (`desktop/build` van deze worktree) met de wereld van `ux-d-01-12` (`GDE_PREBUILT_WORLD`,
gebouwd 01-12). Electron 1600x900, wegwerpprofiel, `--stil`. **Machine:** in de eerste run zwaar belast (tien scorekaart-agents,
drie Electron-slots steeds vol, ruim twee uur wachten op een slot; tegel-timeout van 30 s in het log); de latere runs liepen vlot.

## Wat is gemeten

| Bron | Wat | Uitkomst |
|---|---|---|
| `node scripts/cutscene_lint.mjs` | regie-bijbel over 440 cutscenes (282 geregisseerd) | 97/100, 0 blokkerend, **174 belangrijk** in 116 scènes, 105 nit, 23 uitgezonderd |
| 69 statische tests (`scripts/cut*_test`, `cine*_test`, `regie*_test`, `coopcut_test`, `cutgast_test`, `cutscene_sprekers_test`, ...) | regie, sprekers, gasten, geluid, audits | **69/69 groen** |
| `node scripts/voice_coverage.mjs` | stem bij elke regel | 5557/5557 (62 regels bewust alleen tekst) |
| `scripts/qa/cutscene_echt.mjs` (echte sessie, nieuw spel, real time) | echt1: skip na 8 s, belaste machine; echt2: zonder skip; echt3: skip na 8 s, rustige machine | oude opening (zie "tooling") |
| kopie zonder `--autoplay` (`scripts/qa/_kw_film.mjs`, niet gecommit) | film1: het **openingsfilm zoals een speler het krijgt**, 280 s | 41 beelden, film 188 s, dan "Welkom in Grunn" en gameplay |
| `scripts/qa/cutscene_shots.mjs` | M01.intro op het Martinikerkhof (223,-31), h1-vismarkt op de Vismarkt, M14.intro, M06.0, F4, M18.intro (Grote Markt) | een beeld per shot |

### Lint per regel (belangrijk + nit)

| regel | aantal | scènes | betekenis |
|---|---|---|---|
| CS-T04 | 68 | 68 | meer dan 3 sprekers |
| CS-C13 | 54 | 36 | spreker van achteren |
| CS-C14 | 44 | 38 | shot korter dan ~1,2 s |
| CS-C06 | 34 | 26 | springende as (180-gradenregel) |
| CS-C07 | 27 | 21 | jump cut |
| CS-C12 | 14 | 6 | voertuig of wagen vult 60-100% van het kader (F4, verhuisdag, M22.4, h14-perron, M21.intro, M26.4) |
| CS-R04 | 8 | 8 | ondertitel bedekt 25-27% van de spreker |
| CS-T08 | 6 | 4 | nieuw personage zonder introductie |
| CS-V04 / CS-C15 / CS-R03 | 6 / 5 / 4 | | gebaar past niet, focus niet op de spreker, spreker niet in beeld (F4, M18.intro, M26.outro, carriere-bezit-start) |

Slechtste: F4 (28), M26.4#7-14 (59), story-opening-verhuisdag (65), M19.outro (66), F2, M19.intro, N5 (67).

**Startissues volgens lint en beeld:** #1145 (CS-V01) staat niet meer in de lint. #1144: de genoemde zeven vondsten zijn weg; CS-R03
zit nu in vier andere scènes (hierboven). #1426: op het Martinikerkhof zelf (desktop, `cutscene_shots --spot=223,-31`) geen grijs vlak
en geen slagboom, Berend met hoofd in beeld (beeld 07); alleen de webbouw is nog niet bekeken. #1331: in ~130 beelden geen
halfdoorzichtige figurant gezien. #1338: zie probleem 1 en 6.

## Cijfers (1-5)

| punt | cijfer | bewijs in het kort |
|---|---|---|
| (a) beeld | **2** | Het openingsfilm zelf ziet er goed uit (licht, schouder-tegenschouder in de keuken, beeld 02, titelkaarten), maar: eerste beeld van een nieuw spel is een half geladen wereld met HUD (beeld 00, #1470); leeg verloopbeeld zonder tekst midden in film en oude opening (beeld 01); oude verhuisdag: hoofd van Tessa afgekapt terwijl ze praat, hand door het klembord (beeld 06); veel achterhoofden (lint 54x, beeld 03 en 09); in M01.intro de straatnaam "Martinikerkhof" als witte tekst op de weg in beeld (beeld 07); in de echte sessie op een belaste machine 18 s een zwart vlak voor de lens in de Vismarktscène (beeld 04, in een still op de echte plek niet te reproduceren). Lint: 174 belangrijke vondsten. |
| (b) geluid | **3** | Elke regel heeft een stem; `cutscene_audio_test`, `cutmix_test` (239 controles), `cutscene_sfx_test`, `cutscene_voertuiggeluid_test` groen. Niet gehoord: alle sessies liepen met `--stil`. |
| (c) flow / softlock | **4** | Geen vastloper: film (188 s) en oude opening (195 s) eindigen netjes in gameplay; skip na 8 s eindigt de hele opening binnen 0,3 s (echt3). Wel: een tik in de eerste 0,5 s van een scène of op een trage frame ging verloren (echt1: de opening liep 160 s door); **gefixt** in deze branch. De skip-chip toont een vasthoudring die nooit vult. |
| (d) Samen spelen | **3** | `coopcut_test` en `cutgast_test` groen: scènes met een scènebeschrijving (`playScript`) spelen bij de gast lokaal na, skip van de host stopt ze bij iedereen. Maar alle `playCinematic`-films (openingsfilm, missie-intro's/-outro's, treinreis, finale) zijn host-only: de gast ziet kaart en hoogstens tien regels tekst, geen beeld (docs/COOP-GAST.md). Pakket krap: M16.outro 33,7 van 35,2 kB (`CUT_MAX_CHUNKS`). Niet in een echte sessie bekeken. |
| (e) prestaties / laden | **3** | Op een rustige machine liep de filmklok 1:1 (echt2: scènetijd en muurklok gelijk); de film wacht bij sprongen onder zwart (`cutscenewarm.js`), wat het lege verloopbeeld geeft. Onder zware belasting bleef het beeld tot 20 s stilstaan. Geen fps-meting (exclusief slot). |
| (f) diepte en plezier tegenover de referentie | **2** | Schaal en ambitie zijn groot (440 scènes, alles ingesproken, eigen regie-engine, licht per shot, lipsync op de stem, naamkaarten). Ontbreekt voor het niveau van de referentie: een camera die de wereld kent (geen wereldobject, straatnaam of paal tussen lens en gezicht), gezichten in plaats van achterhoofden, minder ping-pong (14 shots met dezelfde twee hoeken in de keuken), gezichtsanimatie verder dan een kaak, mensen die bewegen tijdens het praten in plaats van stil staan, en overgangen zonder onaf of leeg beeld. |

## Top-10 problemen (spelerimpact)

1. **Eerste beeld van een nieuw spel: half geladen wereld met HUD.** Witte grond zonder straten, radiokaart en wijkkaart over het
   beeld, terwijl de film al loopt. Waar: begin `playOpeningFilm` (`intromontage.js`), HUD-toasts. Bewijs: beeld 00, `.scr/film1`.
   **S.** Issue: **nieuw, #1470**.
2. **Onze echte-sessietests zien het openingsfilm niet.** `cutscene_echt.mjs`, spelbot en storytest draaien met `--autoplay`/`storytest`
   en `devflags.js` zet dan het film uit: ze testen de oude opening (keuken- en verhuisdag-acts), die spelers alleen als terugval krijgen.
   Bewijs: echt2 (oude acts) tegenover film1 (film). **S** (een vlag `--openingfilm` in de tools). Nieuw (in #1470 genoemd).
3. **Achterhoofden en ping-pong.** Lint 54x spreker van achteren, 34x springende as; in beeld: Tessa praat met haar achterhoofd en een
   plantblad door haar gezicht (beeld 03, oude keuken), F4 met een rug midden in beeld (beeld 09), M01.intro met Berend vaak van achteren.
   Het film is beter (beeld 02) maar wisselt 14 keer tussen dezelfde twee hoeken. **M** (regieronde, data). Bestaand: #1325, #1144.
4. **Leeg beeld tijdens sprongen.** Egaal verloop zonder kaart of tekst (beeld 01; film1 ~150 s, echt2 39-45 s): de wachtpoort onder
   zwart (`cutscenewarm.js`, #1016/#1171) of een kaart zonder tekst. **S**. Bestaand: #1338.
5. **Wereld in de lens.** De lens-controle kent alleen daken (`roofAt`) en de raycast in `cutscene_shots` (1,3 m): straatnaam op de weg
   (beeld 07), lantaarnpaal en verkeersbord door de kantoorset van M18 (beeld 08, testplek Grote Markt, op de echte plek niet bekeken),
   zwart vlak in de Vismarktscène onder belasting (beeld 04). De lint toetst alleen de pure scène. **M**. Bestaand: #1426, #1324.
6. **Oude opening, verhuisdag: hoofd afgekapt, hand door klembord** (beeld 06); lint 65 voor deze scène. Alleen relevant als terugval
   en in tests, maar dan wel het eerste wat testers zien. **S**. Bestaand: #1338.
7. **Voertuig of wagen vult het kader (CS-C12, 14x).** **S** per scène. Bestaand: #1324/#1325.
8. **Te snelle snedes en jump cuts (44x en 27x).** **S-M**. Bestaand: #1324.
9. **Samen spelen: films zijn host-only.** Openingsfilm, missie-intro's en -outro's tonen bij de gast alleen kaart en tekst. **L**.
   Bestaand: docs/COOP-GAST.md, geen eigen issue gevonden.
10. **Ondertitel over het gezicht (CS-R04, 8x) en sprekers buiten beeld (CS-R03, 4x).** **S**. Bestaand: #1144 (bijwerken met de nieuwe lijst).

## Gefixt in deze ronde

- `game/js/cinematics.js` (commit bb58a55ef, changelog 91ac51a85): een verse Spatie-druk in de eerste 0,5 s van een scène, of een korte tik
  waarvan keydown en keyup tussen twee frames vielen, ging verloren. De druk blijft nu staan voor zijn eigen scène en slaat over zodra
  die 0,5 s loopt; een andere scène laat hem vallen. Tests: `openingfilm_test`, `cinematics_hold_test`, `cine_pause_test`,
  `cinematics_gates_test`, `storyskip_test`, `endcard_skip_beeld_test` groen. **Niet in Electron herhaald** na de fix.

## Nog niet bekeken

- Geluid: alles liep met `--stil` (mix, stem tegen muziek, klikjes bij overgangen).
- Samen spelen in beeld (host en gast); alleen de pure tests.
- Fps (exclusief slot).
- De webbouw (#1426 kwam uit de webcheck).
- Akte 2 tot en met 6 in de echte wereld: alleen lint, pure tests en vier scènes op de testplek Grote Markt (niet op hun eigen plek).
- M14.outro, M19.intro, M26.outro in beeld (niet aan de beurt gekomen).
- Controller-skip, andere schermverhoudingen, Engelse taal.
- De fix voor overslaan in een echte sessie.

## Voorgestelde polish-volgorde

1. **#1470**: eerste beeld zwart tot het film begint, geen HUD-kaarten vóór de opening (S, hoogste zichtbaarheid).
2. **Tooling**: `--openingfilm` in `cutscene_echt`/spelbot, zodat de film die spelers zien elke release getest wordt (S).
3. **Leeg beeld bij sprongen** (#1338): titelkaart of plaatsnaam in plaats van egaal verloop (S).
4. **Regieronde gezichten** (#1325): CS-C13 en CS-C06 eerst, dan het ping-pong in de filmkeuken (meer hoeken, een tweeshot) (M).
5. **Lens vrij in de echte wereld** (#1426, #1324): per shot een straal van camera naar het gezicht tegen wereldmeshes, wat binnen ~2 m
   zit verbergen of naar de reservehoek; straatnamen en navigatie-tekst uit in scènes (M).
6. **CS-C12, CS-R03, CS-R04, CS-C14** per scène wegwerken (#1324) (S-M).
7. **Samen spelen**: missie-intro's/-outro's en het film als scènebeschrijving, zodat de gast beeld ziet (L).

## Beelden

`docs/kwaliteit-0.70/beeld/cutscenes/`:

- `00-film-start-onaf-wereld-met-hud.jpg`: eerste beeld van een nieuw spel (#1470).
- `01-opening-leeg-beeld-6s.jpg`: leeg verloopbeeld tijdens de opening.
- `02-film-keuken-schouder-goed.jpg`: het openingsfilm op zijn best (licht, kadrering, ondertitel).
- `03-keuken-spreker-achterhoofd-plant-door-gezicht.jpg`: oude keuken-act: spreker van achteren, plant door het gezicht.
- `04-vismarkt-zwart-vlak-voor-lens.jpg`: Vismarktscène in de belaste sessie: zwart vlak voor de lens.
- `05-vismarkt-kadrering-bord-paal.jpg`: paal door het bord, Tessa half buiten beeld.
- `06-verhuisdag-hoofd-afgekapt-hand-door-klembord.jpg`: oude verhuisdag-act.
- `07-berend-martinikerkhof-straatnaam-op-weg.jpg`: M01.intro op de echte plek: Berend goed in beeld, straatnaam op de weg.
- `08-m18-kantoorset-paal-door-kamer.jpg`: M18.intro op de testplek: wereldpaal en bord in de kantoorset.
- `09-f4-spreker-van-achteren.jpg`: F4, een rug midden in beeld.
