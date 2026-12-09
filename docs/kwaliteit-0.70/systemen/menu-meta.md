# Systeemaudit 0.70: menu's en meta (menu-meta)

Kwaliteitsronde #1460. Branch `au-menu-meta-09-12`, vanaf `origin/main` (5caaeda3f) op 09-12. Gekeken als game designer: doel, lus, feedback en samenhang per systeem. De visuele kant (toetsplaatjes, tabstijlen, touch-overlap, kaartpanelen) staat in `kw-ui-09-12` en `kw-eerste-uur-09-12` en is hier niet overgedaan.

**Hoe gemeten.** Vooral code en pure tests (alle tests hieronder groen na de fixes). Eén Electron-run (slot electron-1, wegwerpprofiel, eigen JS gestaged met de prebuilt wereld van `doorspeel-28-11`, `scripts/qa/menufoto.mjs` met een eigen page-script) voor de telefoon, de meldingenrij, Opslaan en stoppen, Moeilijkheid en Overzicht in een nieuw spel. Beelden in `beeld/menu-meta/`.
Tests: `todo_ui`, `todo_begin`, `todo_tijd`, `todofilter`, `evenement_todo`, `uitkijk_todo`, `activityhub`, `telefoon_berichten`, `hudmeldingen`, `kiekdoarregels`, `nieuwsticker`, `onboarding`, `verfijn_onboarding`, `onboarding_help`, `softlock_net` (5158), `softlock_coop`, `vastlopen`, `difficulty` (+ integration, profile, lobby, activiteiten 1-3, card), `updatecheck`, `streekuitdaging`, `streekaudit`, `pauzemenu_slot`, `pausesearch`, `menumelding`, `text_audit`.

Cijfers 1-5: doel, lus, feedback, beloning, samenhang, samen spelen. "–" = niet van toepassing.

| Systeem | Doel | Lus | Feedback | Beloning | Samenhang | Samen | Oordeel |
|---|---|---|---|---|---|---|---|
| Pauzemenu | 5 | 4 | 4 | – | 4 | 3 | **POLISH** |
| Te doen en activiteitencatalogus | 5 | 3 | 4 | 3 | 5 | 3 | **POLISH** |
| Telefoon en apps | 3 | 3 | 4 | 2 | 3 | 1 | **HALF** |
| Kiekdoar en nieuwsticker | 3 | 3 | 3 | 1 | 2 | 1 | **HALF** |
| Opslaan en laden | 5 | 4 | 4 | – | 4 | 4 | **POLISH** |
| Moeilijkheid | 4 | 4 | 3 | 4 | 3 | 5 | **POLISH** |
| Cheats | 4 | 4 | 5 | 4 | 4 | 4 | **AF** |
| Instellingen en toegankelijkheid | 4 | 4 | 4 | – | 4 | 4 | **AF** |
| Besturing (pad, touch, schermtoetsenbord) | 5 | 4 | 4 | – | 4 | 4 | **POLISH** |
| Uitleg en onboarding | 5 | 4 | 4 | – | 4 | 4 | **POLISH** |
| Hoofdmenu en updates | 5 | 5 | 3 | – | 4 | 4 | **POLISH** |
| Vastgelopen (safety, vastlopen, softlock) | 5 | 2 | 3 | – | 3 | 3 | **HALF** |

Telling: AF 2, POLISH 7, HALF 3, KAPOT 0.

**Difficulty.js "nog niet aangesloten"?** Nee, dat was verouderd (kop bijgewerkt). Het systeem is volledig aangesloten: per save bewaard (`savegame.js`), te kiezen bij een nieuw spel (`startscreen.js`) en in Instellingen › Moeilijkheid, met politie, verkeer, voertuigschade, schade, race-AI, inkomen, boetes, QTE, rijhulp, hints, voetbal, verhaalmodus en tijd- en medaillefactoren in ca. 30 activiteiten. Dood: het veld `DIFFICULTY.*.damage` (vervangen door `damageTaken`) en `combinedTimeFactor`.

## Gefixt in deze branch

- `41196e822` **Te doen las records op de kale sleutel.** Minigames bewaren hun record per stand (`difficultyRecordKey`); op Ontspannen of Uitdagend toonde Te doen "Nog niet gespeeld" of het Standaard-record. Nu leest Te doen per stand voor carbid, botsauto's, alle `mg()`-rijen, de varianten en de vliegschool (padel, ballonjacht, postgame en de Hogelandrit bewaren zonder stand en lezen dus kaal). **De Hogelandrit** toonde nooit record of medaille, nu wel. Drie vaste teksten "druk E" werden `{E}` (volgt herbinding en controller). Test: `todo_ui_test` (bron).
- `220c4c4a2` **Kiekdoar slikte gebeurtenissen in**: stond de eerste soort (bijv. wanted) nog in zijn wachttijd, dan ging een overval of race in hetzelfde moment verloren (`return null` werd `continue`). Test in `kiekdoarregels_test`. **Telefoon**: bij meer dan zes wachtende berichten ging de afzender verloren en kwam het bericht onder Kiekdoar terecht.
- `1217ea139` Menupaden: de uitlegkaart Samen spelen, de skip-melding van het vangnet en de hint na twee mislukte pogingen noemen nu "Spel › Overzicht" (het tabblad Spel ontbrak). **Medaille-eisen** op de startkaart volgen op Standaard nu de eigen instelling Medailles (het spel rekende al met die factor, de kaart toonde de standaardeisen); test in `difficulty_activiteiten2_test`. Kop van `difficulty.js` bijgewerkt. De updatemelding komt niet meer tijdens een film (`main.js` `tikUpdateMelding`).
- `7247b2f21` Opslaan en stoppen zei "bewaart vanzelf elke paar minuten"; de autosave bewaart een paar tellen na elke verandering. Tekst rechtgezet. `mechanica.md` telde vijf uitlegkaarten, het zijn er zes.

## Taken per systeem

### Pauzemenu (POLISH)
- Verhaal openen tijdens het rijden telt als "mobiel in de hand" en kan een boete geven, ook op Opdrachten: `pausestate.js:20` `isPhoneOpen` geldt voor de hele tab, `phone.js:376`. Alleen Personages laten tellen. S, nieuw (ontwerpkeuze: satire mag, maar niet op de opdrachtenlijst).
- In Samen spelen loopt de wereld door, maar de titel blijft "Pauze" en de klok in de rail staat stil (`pausemenu.js:1081`, `refreshInfo` ca. r. 2988). Een regel "De wereld loopt door" en de klok per seconde verversen. S, nieuw.
- Spelregels heeft bovenaan "Moeilijkheid › Aanpassen" én er is een eigen tab Moeilijkheid: twee ingangen naast elkaar. S, nieuw.

### Te doen en activiteitencatalogus (POLISH)
- Getoonde beloning wijkt af van de uitbetaling op een andere stand: `missions.js` schaalt de betaling met `scaleIncome` (r. 1236, 1328), maar `pay`/`reward` in `getMissionList` (r. 549-550) niet; Te doen (`todo.js` ca. r. 156-163) en Berend aan de telefoon (`phone.js:97`) tonen het Standaard-bedrag. S, nieuw.
- Doodlopende rijen: het spaardoel ("bij de boerderij onder Land en bedrijf", `todo.js` ca. r. 640) heeft geen knop of doel; de loopbaanrij zegt "Kies een loopbaan in het pauzemenu" terwijl je daar al bent (ca. r. 345). Een knop `data-goto` naar het juiste scherm. S, nieuw.
- Vaste aantallen in de tekst (`buurtenTotaal: 66`, "negentien") uit de bron halen. S, nieuw.
- Regatta en driftzones (races-audit) en de kartbaannaam (al gefixt in `au-minigames-race-09-12`): bij het samenvoegen letten op `todo.js` r. 227.
- Te doen staat niet in `coopstatus.js`; de gast ziet terecht "Alleen kijken" bij verhaalmissies (`todoui.js:251-291`). Regel toevoegen. S.

### Telefoon en apps (HALF)
- **Gast ziet geen telefoonmeldingen, Kiekdoar of nieuwsticker** (`main.js:1455` gastpad keert terug vóór `updatePhoneFeed`, `updateSikkomFeed`, `updateRegioLeven`). M, **nieuw: #1473**.
- De apps (Knipbank, Waarzit, Samenspul, `phoneapp.js:39-48`) zijn labels zonder eigen scherm; Mam heeft drie vaste zinnen (`phone.js:181`). Per app één echt scherm met spelstaat (Knipbank: geld en laatste betalingen; Waarzit: maat en doel op de kaart), of de labels weg. M, nieuw.
- Geen gespreksgeschiedenis per personage: alleen het laatste bericht (`phone.js:291-299`). Beeld 01: de Nieuws & meldingen-kaart toont alleen een kop. M, nieuw.
- Oude meldingen hopen zich op ("en 613 meer"): `notifyqueue.js` `folded` loopt tijdens de missie-hold onbeperkt op (r. 106, 162, 176) en hangt aan de volgende kaart. Begrenzen en op nul zetten als de rij leeg is. S, bestaand in de verhaal-scorekaart (`kw-verhaal-09-12`, punt 5). In de run hielden 40 meldingen en 12 berichten netjes de rij achter een verhaaltekst (beeld 02).

### Kiekdoar en nieuwsticker (HALF)
- 16 koppen voor 10 soorten; missie, kill, copkill en pedkill hebben er één, dus direct herhaling (`kiekdoarregels.js:59-72`). Alleen chaos en misdaad: verhaal, bezit, boerderij, voetbal, prestaties en goede daden komen niet voor. Minstens drie koppen per soort en vier positieve soorten. M, nieuw.
- "museum bevestigt inbraak" bij elke overval, ook als het geen museum was (`kiekdoarregels.js:40`). S, nieuw.
- De ticker staat vast op regio `'groningen'` (`regiolevenrt.js:39`), dus de regels voor Friesland en Drenthe komen nooit; en `tikNieuws` haalt de regel uit de rij ook als `playerBusy` het tonen blokkeert (r. 40), dus nieuws tijdens een missie gaat ongezien weg. S, nieuw.
- Geen beloning of gevolg: een kop zegt nooit iets over geld, reputatie of de krant als verzameling. Binnen de scope: de koppen bewaren als "Krant van vandaag" in Verhaal › Nieuws & meldingen. M, nieuw.

### Opslaan en laden (POLISH)
- Geen aparte autosaveplek of rollende kopie: de autosave overschrijft de actieve plek, dus een verkeerde keuze is niet terug te draaien behalve met "Laatste opslag terugzetten". M, nieuw.
- Chip "Opgeslagen" is gelijk voor autosave en handmatig (`savegame.js:794`); "Automatisch opgeslagen" bij de autosave. S, nieuw.
- Sterk: 8 plekken met miniatuur, plek, speeltijd en geld; overschrijven vraagt bevestiging met oud en nieuw naast elkaar; mislukte lading zet de oude stand terug (#1073); gast bewaart alleen zijn eigen voortgang.

### Moeilijkheid (POLISH)
- Records en medailles zijn per niveau, maar niet per eigen aanpassing: een record met Standaard plus "Heel veel tijd" (1,7) komt in de gewone Standaard-lijst (`difficultyRecordKey`, `difficulty.js:66`). Een markering "aangepast" bij het record. M, nieuw.
- `legacyDifficultyLevel` (`settings.js:354`) is het niveau van de laatst geladen save; een oude save zonder moeilijkheid erft dus dat van de vorige. S, nieuw.
- `qteStand: 'makkelijk'` is de standaard, terwijl Standaard "zoals bedoeld" zegt (`settings.js:88`, `difficulty.js:155`). Tekst of standaard gelijktrekken. S, nieuw.
- Dode velden `damage` en `combinedTimeFactor` weghalen. S.

### Besturing (POLISH)
- "Vrijzetten door vast te houden" in een voertuig werkt alleen met Backspace (`safety.js:293`, `vastlopen.js:11`); de padindelingen van voertuigen hebben die knop niet (`controls.js:215-219`). Een padknop (bijv. claxon 1,5 s vast) en de hint per apparaat. S, nieuw.
- Verouderd commentaar "geen schermtoetsenbord" in `saveslotsui.js:38`. S.

### Uitleg en onboarding (POLISH)
- Gefixt: kaart Samen spelen wees naar "{ESC} › Samen spelen"; het is "Spel › Samen spelen". Verder in orde: zes kaarten, één keer per apparaat, alleen in rust, teruglezen via Tekstlog en "Uitleg opnieuw tonen".

### Hoofdmenu en updates (POLISH)
- Het hoofdmenu toont geen nieuwe versie; die zie je alleen in Over en als melding in de wereld. Een regel "Nieuwe versie X" als `updateStand()` iets heeft (`hoofdmenu.js:12`). S, nieuw.
- De updateopvraag gaat 6 s na de start (`main.js:373`), vóór een nieuwe speler de uitzetter kan vinden. Voldoet aan de constitution (alleen lezen, uitzetter, ADR 0058); of de uitzetter bij de eerste start zichtbaar moet zijn, is een keuze voor de eigenaar. S.

### Vastgelopen (HALF)
- **#1450 bevestigd**: na 240 s binnen 12 m (`softlock.js:17-18`, r. 118-154) zet `bring` de speler zonder vraag bij het doel (`story.js` ca. r. 1698). De teller kijkt niet naar invoer: AFK zonder pauze, praten met een vriend in Samen spelen of rondkijken telt als vastzitten. Lang vissen (activiteit) wordt na 900 s zonder 12 m beweging afgebroken (`softlock.js:132`). Betere lus: alleen tellen bij invoer zonder voortgang, op 240 s een kaart "Zit je vast?" met [Breng me bij het doel] [Nee, ik kijk rond] die de teller terugzet. M, bestaand **#1450**.
- Gefixt: twee teksten noemden "menu, Overzicht" zonder Spel.
- Handmatige knoppen bestaan: Spel › Overzicht, regel "Vastgelopen?" met Naar huis, Zet me vrij en Breng me bij het doel (beeld 05, nieuw spel); Sla over komt erbij als een stap vastzit.

## De 5 belangrijkste taken
1. Vangnet vraagt eerst en telt alleen bij invoer (#1450, M).
2. Gast in Samen spelen krijgt telefoon, Kiekdoar en ticker (#1473, M).
3. Getoonde missiebeloning geschaald met `scaleIncome` (S).
4. Meldingenteller `folded` begrenzen (S, verhaal-scorekaart).
5. Telefoon-apps met echte inhoud en een gespreksgeschiedenis, Kiekdoar met meer en positieve koppen (M).

## Niet bekeken
- In beeld gezien: telefoon (Personages, Nieuws & meldingen), de meldingenrij met veel meldingen, Opslaan en stoppen, Moeilijkheid, Spelregels, Overzicht met de Vastgelopen-knoppen, in een nieuw spel. De Kiekdoar-kop kwam niet binnen 8 s (kans 50%, wachttijden): niet in beeld gezien.
- **Nog niet bekeken (alleen code/test):** Te doen op een andere stand (de skateparkrij bestaat nog niet in een nieuw spel), cheats (in een nieuw spel nog dicht), saveslots laden/overschrijven, hoofdmenu en updatemelding, controller en touch, onboardingkaarten, het vangnet in een echte stilstand, alles in Samen spelen met een echte gast, geluid (run met `--stil`).
