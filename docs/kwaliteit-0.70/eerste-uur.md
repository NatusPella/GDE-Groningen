# Scorekaart 0.70: eerste uur en onboarding (09-12)

Kwaliteitsronde #1460, fase 1 (meten en bewijzen). Systeem: start, hoofdmenu, nieuw spel, de opening, M01 tot en met M05, de uitleg bij de eerste keer, telefoon, kaart, de eerste auto en het eerste geld: de flow van de eerste 60 minuten. Branch `kw-eerste-uur-09-12` (vanaf origin/main 5caaeda3f).

## Hoe gemeten

- **Bouw:** eigen JS van deze branch, gestaged met de wereld van een andere worktree (`GDE_PREBUILT_WORLD`, wereld van 22-11 en 01-12). Electron met wegwerpprofiel in `.scr/`, slot uit `gde-locks`, `--in-process-gpu`, 1280x720, `--stil` (geen geluid te horen).
- **Run 1, de echte start** (`.scr/kw_start.page.js`, zonder `--autoplay`, met `--url-flags=warm,gfxadvies`, dus met voorwarmen en de eerste-start-beeldmeting zoals een speler): de opening helemaal uitkijken (een beeld per 6 s), 40 s stilstaan na de opening, lopen met echte toetsen, kaart, pauzemenu. Frametijden met `requestAnimationFrame`.
- **Run 2, de spelbot met het menselijke profiel** (`scripts/bot/run.mjs --mens --watch=40 --zonder-startplek`, geen cheats): nieuw spel tot de bot opgaf. 20:23 speeltijd, 657 haperingen van 100 ms of meer gelogd, 25 beelden.
- **Run 3, hoofdmenu en #1433** (`.scr/kw_menu.page.js`, `GDE_STARTKEUZE=vraag`, `GDE_MOEILIJKHEID=vraag`): hoofdmenu, Instellingen vanuit het hoofdmenu, tien instellingen via de echte schakelaars en schuiven wijzigen, Nieuw spel, moeilijkheidskaart, starten en daarna nalezen.
- **Node-tests** die dit systeem dekken, allemaal groen: akte1_aaa 78, akte1_ervaring 50, akte1_regie 34, akte1_sets 1130, akte1_stapdoelen 243, eerstekeer 24, eerste_rit 14, eerste_uren_gast 32, instellingen_eerste_start 20, kaartuitleg 41, launchchoice 34, m05_winkelpad 34, onboarding_help 19, onboarding 7, opening_tempo 4, openingfilm, openingstart 77, openingtempo 10, story_pace 5, storymigratie_eerste_uur 35, uitleg 604, verfijn_onboarding 175, difficultycard 93, softlock_net 5158, softlock_coop 19, radiowiel 92. `akte1_doelen` sloeg over (geen `data/cache/province`).
- **Speelduurmodel** (`scripts/lib/playtime_live.mjs`): typische cumulatieve tijd per stap.

**Belangrijk voorbehoud:** de machine was zwaar belast (CPU 91%, 0,4 GB van 16 GB vrij, drie Electron-runs van andere agents tegelijk). De fps- en laadcijfers zijn daardoor slechter dan op een rustige pc. Ze zeggen wel iets over de vorm (waar het hapert), niet over het absolute niveau.

## Cijfers

| Punt | Cijfer | Bewijs |
|---|---|---|
| (a) Beeld | **3** | Herkenbare plekken (Martinitoren, Grote Markt, Paddepoel), een rijke en leesbare HUD bij M01 (beeld 08), een net hoofdmenu met de levende stad (06). Maar: de opening heeft in de eerste 40 s drie zwarte of bijna zwarte beelden en een keukengesprek van ruim twee minuten in steeds hetzelfde over-de-schouderbeeld met een groot bruin haarvlak (01, 02); Tessa's haar leest van achteren als een zwarte plaat (04); de scooterrijder rijdt met gestrekte armen (09); de eerste seconde na de opening heeft vijf HUD-elementen tegelijk (03). |
| (b) Geluid | **3 (niet beluisterd)** | Alle runs met `--stil`. Alleen bekend uit metingen: 319 regels van het eerste halfuur allemaal ingesproken, luidheid gelijk (docs/GELUID-EERSTE-HALFUUR-29-11.md). Geen eigen bewijs; het cijfer is een plaatshouder. |
| (c) Flow, softlock-vrij | **3** | Bot zonder cheats: opening, Langs de Vismarkt (4:50), M01 (5:33, eerste poging gehaald), h1x-bakkie (1:44). Daarna gaf hij op bij h1x-bakkierit: 8 minuten op 0 tot 7 m van het doel en de bijbaan startte niet (bot op een scooter, zie probleem 6). Vangnet: softlock_net 5158/5158 en de live-steekproef van 01-12 (107 van 109). De flatstap wordt binnen de opening afgerond, waarna het gesprek "dan nemen we die mee naar boven" loopt terwijl het doel "Rij naar de Vismarkt" zegt (probleem 5). |
| (d) Samen spelen | **2 (niet live bekeken)** | Alleen pure tests: eerste_uren_gast 32/32, softlock_coop 19/19. Geen sessie met twee spelers gedraaid (de sloten waren vol). Geen eigen bewijs voor gast, weggaan of aansluiten in het eerste uur. |
| (e) Prestaties en laden | **2** | Boot tot spelstart 47,5 s (met beeldmeting en voorwarmen); na de moeilijkheidskeuze nog 18,6 s laden. Opening: gemiddeld 31 fps, p95 50 ms, 33 beelden boven 100 ms, max 400 ms. Eerste 40 s na de opening: 21 fps, p50 50 ms. Eerste rit (Paddepoel naar de Vismarkt): 439 haperingen van 100 ms of meer, waarvan 12 boven 500 ms en vijf van 2,1 tot 2,8 s. Dat is het beeld van #1052 en #1046. JS-heap na 5 minuten 2,4 GB. Zie het voorbehoud hierboven. |
| (f) Diepte en plezier tegenover de referentie | **2** | 3:44 film voor de eerste toets (run 1); daarna een autorit van ruim 2 km naar de eerste missie. M01 (de stunt op de Grote Markt) is het eerste echte spelmoment, ongeveer 10 minuten na de start. Daarna volgen klusjes (verhuizen, kopieerrondes, soep bij Beppe). Volgens het model is M01 na ongeveer 30 minuten af en komt de eerste misdaad (M02, pinautomaat) pas na ongeveer 2,8 uur. Voor een spel met de ondertitel "Zomer vol misdaad" is het eerste uur een rustige verhuisweek. |

## Top 10 problemen (gerangschikt op spelerimpact)

| # | Wat | Waar | Bewijs | Grootte | Issue |
|---|---|---|---|---|---|
| 1 | **De opening duurt 3:44 zonder enige invoer** (de test rekent 173 s; op deze machine 224 s). Ongeveer twee minuten daarvan is één keukengesprek in twee bijna gelijke shots. In de eerste 40 s zijn drie beelden zwart of bijna zwart. De referentie geeft de speler binnen een minuut iets in handen. Binnen de scope: de keuken inkorten of opbreken (een deel als gesprek tijdens de eerste rit, waar het systeem voor praten onderweg al bestaat), en de zwarte stukken aan het begin weghalen. | `intromontage.js`, `cutscenes.js` (M00), `openingfilm` | beeld 01, 02; run 1 `openingEndS` 225 s | M | nieuw (raakt #1338) |
| 2 | **Haperingen bij de eerste rit en een lage fps vlak na de opening.** De eerste rit in de Escapade hapert honderden keren (5x 2 tot 3 s) terwijl de stad binnenstroomt; na de opening 21 fps. Dit is het eerste wat een speler zelf doet. | streaming, `tileworld`, startgrace | run 2 `events.jsonl` (hitch, stap h1-vismarkt), run 1 `stilFt` | L | #1052, #1046 |
| 3 | **Het eerste uur heeft weinig spanning.** Na M01 komen h1x-bakkie, h1x-bakkierit (verhuizen), N1, h1x-kopieer (drie bezorgrondes) en N3 (soep bij Beppe): volgens het model zo'n 45 minuten klusjes voordat er iets op het spel staat. Binnen de scope: de klusjes optioneel maken of later zetten (ze staan er als verdieping van 29-11), zodat M02 (de eerste misdaad) eerder komt. Ontwerpkeuze, dus voor de eigenaar. | `first_days_data.js`, `storyarc_nieuw.js`, `story_pace.js` | speelduurmodel (M01 klaar op ~30 min, M02 op ~2,8 u) | M | nieuw |
| 4 | **Te veel tegelijk in de eerste minuut na de opening:** doelkaart met toetsenrij, radiokaart, plaatskaart, ondertitel van Tessa en de minimap in de eerste seconde; binnen 40 s komen daar de uitlegkaart "Je eerste klus", de radiowielchip, een Kletsmaar-bericht met een kaartje en Kiezelweek in de agenda bij. De detector meldt overlap van de radiokaart met "om over te slaan" en afgekapte zendernamen. Voorstel: radiokaart en Kletsmaar pas na de eerste rit; één uitleg tegelijk. | `hud_panel.js`, `narrative.js`, radiokaart, `onboarding.js` | beeld 03, 04; run 2 detect (dom-overlap 13x "Tokkie Beats / om over te slaan") | S-M | nieuw |
| 5 | **De flatstap past niet bij het doel.** h1x-flat ("ga mee naar boven") wordt in hetzelfde frame afgerond als de opening eindigt (de opening eindigt bij de flat, straal 250 m). Het gesprek van die stap ("Dan nemen we die mee naar boven") loopt daarna terwijl het doel al "Rij naar de Vismarkt in je Escapade" zegt. Kort daarvoor staat even "Ga naar de flat in Paddepoel" in beeld. | `first_days_data.js` (h1x-flat), `storysteps.js` | run 1 `naOpening`, run 2 (M00 einde direct gevolgd door h1-vismarkt) | S | nieuw |
| 6 | **h1x-bakkierit start niet bij het doel en het verhaal klopt niet met de bijbaan.** De tekst zegt "met het bakkie" van Berend; de bijbaan zet een verhuisbusje van een verhuisbedrijf neer, met tekst over de KEI-week. De bot stond 8 minuten binnen 7 m van het doel (op een scooter) en er gebeurde niets: geen melding waarom niet (uitstappen? E?). Waarschijnlijk deels een bot-artefact, maar een speler die met een ander voertuig aankomt krijgt dezelfde stilte. Na een mens nakijken. | `sidejob_verhuizing.js`, `first_days_data.js` | beeld 09; run 2 report.md (OPGEGEVEN bij h1x-bakkierit) | M | nieuw (eerst bevestigen) |
| 7 | **Personages van dichtbij en van achteren:** Tessa's haar is van achteren een zwarte rechthoek boven haar schouders; in het keukenshot vult haar haar een derde van het beeld als bruin blok; Tammo's oog verdwijnt onder zijn pet; de scooterrijder rijdt met horizontaal gestrekte armen. | personagemodellen, rijhouding scooter | beeld 02, 04, 09 | M | nieuw (afstemmen met kw-personages) |
| 8 | **M01-HUD spreekt zichzelf tegen:** bovenin "reeks x3", in het stuntpaneel "reeks x1"; en midden in de stuntarena staat een navigatiekaart "Over 90 m scherp linksaf". | M01 stunt-HUD | beeld 08 | S | nieuw |
| 9 | **De radiowielchip bleef over de kaart staan** (de hint werd alleen in de spellus bijgewerkt, die met de kaart open stilstaat). | `radiowielhint.js`, `main.js` | beeld 05 (voor), 10 (na) | S | **gefixt** in deze branch |
| 10 | **De stap van hoofdmenu naar spel voelt los:** de moeilijkheidskaart staat op een vlakke achtergrond zonder de levende stad van het hoofdmenu; daarna laadscherm (18,6 s), zwart beeld en pas dan de opening. Bij een eerste start komt daar nog "Beeld instellen…" bij. | `launchchoiceui.js`, `difficultycard.js`, `startscreen.js` | beeld 06, 07; run 3 | S | nieuw |

Ook gezien, lager: lange zwarte kronkellijnen op het asfalt (remsporen?) die op kabels lijken (beeld 04, 09); de dag loopt snel door (08:44 bij de start, schemer bij de verhuisrit na ~15 minuten speeltijd); het pauzemenu toont "ontwikkelbouw" en Cheats (alleen in een ontwikkelbouw).

## Goed

- **#1433 hertest in het echte spel: geslaagd voor tien instellingen.** Via het hoofdmenu (Instellingen, de echte schakelaars en schuiven met een input-event zoals een klik) gewijzigd: autoResolution, zuinig, brightness, master-, muziek-, sfx-, stem- en voetbalvolume, footballMusic, showSubtitles. Na Escape, Nieuw spel, moeilijkheidskaart en de start golden alle tien nog en stonden ze zo in `gde-settings` (run 3 `result.json`: `GELIJK`). Niet getest: de beeldstand (preset) en de moeilijkheid (die hoort sinds #1169 bij de save en wordt door de kaart opnieuw gevraagd).
- Hoofdmenu (06) en moeilijkheidskaart (07) zijn rustig en duidelijk; het doel na de opening heeft een toetsenrij voor lopen, rennen en gebruiken (03); het pauzemenu toont "Stap 3 van 76", de afstand en een kompas.
- M01 is zonder cheat gehaald door de menselijke bot, met een HUD die punten, reeks, schade en waar je punten haalt laat zien (08).
- Geen consolefouten en geen NaN-waarschuwingen in 20 minuten spelen (run 2).

## Wat ik NIET heb kunnen bekijken

- **Geluid:** niets beluisterd (alle runs met `--stil`).
- **Samen spelen:** geen sessie met twee spelers; host, gast, weggaan en aansluiten in het eerste uur zijn nog niet bekeken.
- **M02, M03 en M05:** de bot kwam niet verder dan h1x-bakkierit. M02 (#1342, aanhanger), M03 (Loket), M05 (fietsrace) en de klusjes daartussen zijn in deze ronde nog niet bekeken.
- **De telefoon als eigen scherm:** de pagina's die ik opende kwamen allemaal op het Overzicht uit; de telefoon zelf is nog niet bekeken.
- **De eerste aankoop en de eerste-keer-melding in een winkel** (eerstekeer.js): alleen de test, nog niet in beeld.
- **Controller:** niet gebruikt.
- **fps op een rustige machine:** niet gemeten (machine vol); de cijfers hierboven zijn onder belasting.
- #1343 (thuis), #1338 (wereldfietsen in de montage): niet apart bekeken.

## Voorgestelde polish-volgorde

1. **Prestaties van de eerste rit** (#1052, #1046): de eerste zelfgespeelde minuten mogen niet haperen. Meten op een rustige machine, dan de stad rond Paddepoel en de route naar de Vismarkt vastpinnen tijdens de opening.
2. **De opening inkorten** (probleem 1): de keuken opbreken, de zwarte beelden aan het begin weg, eerder controle.
3. **De eerste minuut rustiger** (probleem 4) en de flatstap rechtzetten (probleem 5): kleine ingrepen, groot effect op de eerste indruk.
4. **h1x-bakkierit** (probleem 6) met een mens naspelen; bevestigd, dan een melding bij het doel en de tekst laten kloppen met het busje.
5. **M01-HUD** (probleem 8) en de overgang hoofdmenu, kaart, laden (probleem 10).
6. **Personages** (probleem 7) samen met de personagesronde.
7. **De klusjes tussen M01 en M02** (probleem 3): voorleggen aan de eigenaar (optioneel of later), want dat is een tempokeuze in het verhaal.
8. Daarna een run met twee spelers door het eerste uur en een luisterronde.

## Gefixt in deze branch

- `game/js/main.js`: met de kaart of een menu open wordt de radiowielhint toch bijgewerkt (hij is dan geblokkeerd en verdwijnt). Eén regel. `node --check` en `radiowiel_test` (92) groen. In Electron nagekeken (`.scr/kw_radiohint.page.js`, nieuwe stage): de chip staat er na 40 s, met de kaart open is hij weg en na het sluiten blijft hij weg (beeld 10 tegenover beeld 05). Het pauzemenu zelf heb ik in die run niet geopend.

## Samen spelen

De fix is lokaal per speler (een HUD-chip, geen netwerk). Een gast heeft dezelfde chip en dezelfde kaart; er verandert niets aan snapshots of voortgang.
