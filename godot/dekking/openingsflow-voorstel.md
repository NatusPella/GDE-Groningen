# Voorstel openingsflow: de eerste 15 minuten van een nieuw verhaal

Basis: `godot/integratie-21`. Status: voorstel, nog niet goedgekeurd en niet gebouwd.
De tijden zijn streeftijden. Niets hiervan is in deze vorm gespeeld of gemeten.

## Wat nu misgaat

- Je kiest en kleedt Tammo en Tessa voordat je een van beiden hebt gezien.
- Daarna kijk je ongeveer 162 seconden film (45, 75 en 41) voordat je iets mag doen.
- "Ga naar de flat" is direct klaar: je begint al binnen de straal.
- De tocht naar de Vismarkt is hemelsbreed ongeveer 1,7 tot 1,9 km, zonder opdracht onderweg.
- Het doel (150 euro, stunts, het bakkie, geen krassen) wordt ongeveer zes keer uitgelegd.
- De film zegt dat de Escapade een lekke band heeft, maar hij staat rijklaar in de garage.
- Een meedoende speler krijgt nooit een creator.

## Keuze uit de twee ontwerpen

Er lagen twee uitgewerkte ontwerpen. Beide zetten Tammo eerst en geven ieder personage een eigen creator.

| Oordeel | Ontwerp A (verhuisdag blijft vooraan) | Ontwerp B (proloog, dan M01, dan pas thuis) |
|---|---|---|
| Speler | Snel aan het sturen, maar de eerste stunt pas rond minuut 12 en veel heen en weer rijden | Beste spanningsboog en weinig looptijd; thuiskomen is een beloning |
| Producent | Stap-volgorde blijft, saves veilig | Stappen herordend: hoger risico voor saves, tests en latere teksten |
| Samen spelen | Zelfde oplossing | Zelfde oplossing, maar de proloog met eigen startplek is per speler zwaarder |

**Gekozen: de stap-volgorde van A (M00, h1x-flat, h1-vismarkt, M01), met drie vondsten uit B.**

1. Tessa is de reden voor de eerste rit ("De bank heeft gebeld. Kom je?").
2. De lekke band gebeurt bij aankomst op de Vismarkt, als speelmoment. De clips blijven heel, de Escapade is eerst je rijles en daarna is duidelijk waarom je Berends bakkie leent.
3. "Wie speel je?" komt direct na Tessa's creator.

Niet overgenomen: thuiskomen pas na M01 (kan later alsnog, na een speeltest) en een dubbele verhuisrit van Tessa naar Paddepoel (kost 3 tot 4 minuten; een korte reisfilm uit de bestaande opening doet dat).

## Minuut voor minuut

| Tijd | Wat je ziet | Wat je doet | Doel en beloning |
|---|---|---|---|
| 0:00 | Moeilijkheid (bestaand scherm) | kiezen | |
| 0:10 | Stad en radio (C00.1), ingekort tot ongeveer 20 s | kijken | titel |
| 0:30 | Tammo in zijn straat, naamkaart | **creator, alleen Tammo** | |
| 1:15 | Appje van Tessa | lopen en kijken, 15 m naar de Escapade, instappen | "Ga naar Tessa" |
| 1:45 | motor, radio stil | sturen en remmen, 300 m | aan de deur |
| 2:45 | Keuken (C00.2), ongeveer 45 s, naamkaart bij Tessa's eerste beeld | **creator, alleen Tessa** | "Samen." |
| 4:15 | Twee portretten | "Wie speel je?" (standaard Tammo) | |
| 4:30 | Korte reisfilm naar het portiek | | |
| 4:50 | Dozen bij het portiek (h1x-flat) | drie dozen dragen, lift, kaartje op de koelkast | de flat is van jullie |
| 6:30 | C00.3, regels 0 t/m 3, als gesprek in de flat | rondlopen mag | 150 euro, vandaag |
| 7:00 | Radio: Rikus over de Fries (C00.2 regel 13) | rit naar de Vismarkt met routelijn, les kaart | |
| 10:00 | Bord "Vrije standplaats" (h1-vismarkt), korte film terwijl je stilstaat | parkeren | de droom |
| 10:20 | Lekke band; C00.3 regels 4 en 5 | te voet, ongeveer 300 m | "Dus we lenen een bakkie" |
| 10:45 | Berend, M01-intro ingekort tot ongeveer 30 s | missie start | bakkie |
| 11:15 | M01.3, daarna een losse reactie per gebeurtenis | stunts op de Grote Markt | 1.500 punten |
| 13:45 | M01.5 onderweg | voorzichtig naar het Boterdiep | afleveren |
| 14:45 | M01.6 | | geld en medaille |
| na 15:00 | O1 een keer, daarna N1; J1, N2, W1 en h2-scooters elk met spel ertussen | eerste vrije keuze | |

Regels:

- Nooit langer dan ongeveer 45 s achter elkaar niets te doen.
- Een les per handeling, op het moment zelf, met toets of controllerknop. Politie, telefoon en menu pas na M01.
- Geen succesmelding, buurkaartje of weekbericht voor de eerste missie.
- Keuken: regels 4 en 5 (tweede helft van de wagengrap) vervallen; regel 2 blijft als verre droom. De snackwagen komt pas laat. Regel 13 gaat naar de rit.

## De korte creator

- Toont een paar kant-en-klare looks, "Verras me", "Verder" en "Aanpassen". Streeftijd 20 tot 45 s.
- Alleen voor het personage dat net verschijnt, met het bestaande `CreatorScreen`. Muis en controller werken al.
- "Overslaan" geeft het standaarduiterlijk voor dat personage en verandert nooit wie je speelt.
- Later aanpassen: gezicht, huid en postuur bij de kledingkast, haar bij de kapper.

## Stemmen en teksten

- Nieuwe stemopnames: geen. Alleen bestaande regels, verplaatst of weggelaten.
- Nieuwe geschreven tekst (zonder stem): het appje van Tessa, "Ga naar Tessa", "Draag de dozen naar boven", "Berend plakt de band", looknamen en ontbrekende lessen.
- Een gesproken zin bij de creator of bij de lekke band zou nieuw zijn en zit niet in dit voorstel.

## Saves

- Wie M00 af heeft, ziet niets opnieuw: geen creator, geen lekke band.
- Stap-id's blijven gelijk. Een save midden in een herindeelde stap komt op het begin van die stap uit; test met een oude save.
- "Creator gehad" geldt per speler en per personage (`Closet.Created`). Gekochte kleding wordt nooit overschreven.

## Overslaan en hervatten

- Een keer vasthouden slaat een filmstuk over tot de volgende creator of het volgende speelmoment, nooit de creator zelf. Daarna een doelkaart.
- Stoppen tijdens de opening: bij terugkomst begin je bij het onderdeel dat nog niet klaar was; een bevestigde creator komt niet terug.
- De opening blijft terug te kijken in het logboek.

## Samen spelen

- Films en creators draaien lokaal per speler. Niemand wacht, de host heeft geen extra rechten en de wereld loopt door.
- Alleen: het verhaal wacht zolang de creator open is. In een groep wacht alleen je eigen scherm.
- In een groep neem je het figuur uit de wachtkamer; "Wie speel je?" vervalt.
- Ritten: een rijdt, de rest rijdt mee. Dozen: ieder kan er een dragen, klaar bij drie boven. Valt de drager weg, dan komt de doos terug.
- Later aansluiten: eerst je eigen korte creator, dan het huidige doel. De films kun je in het logboek terugkijken.
- M01 start met de bestaande J/N. Geld, medaille en voortgang zijn per speler.
- Vastleggen in `docs/COOP-GAST.md`. Tests: de stap loopt niet door met een open creator (alleen), een tweede speler wordt niet opgehouden, en een LanTest-stap met een late gast.

## Bouwfasen na akkoord

| Fase | Inhoud | Omvang | Risico |
|---|---|---|---|
| 1 | Wat nu al kan (werkpakketten A en B hieronder) | S tot M | laag |
| 2 | M00 in onderdelen, creator per personage, "Wie speel je?" | L | saves en Samen spelen |
| 3 | Films opnieuw knippen (met de eigenaar van de films) | M | filmtests, PlayBot |
| 4 | Rit naar Tessa (startplek en adres nog kiezen), dozen dragen, lekke band | M tot L | wereld en interieur |

## Besluiten voor de eigenaar

1. De volgorde hierboven akkoord: eerst Tammo, een rit, dan Tessa?
2. Lekke band pas op de Vismarkt (voorkeur), of de zin uit de clip knippen?
3. C00.2 regels 4 en 5 weglaten en regel 13 naar de rit?
4. De woningkeuze bij "Nieuw spel" weghalen? Films zeggen elfde verdieping en twee kamers; de keuze biedt andere verdiepingen.
5. "Wie speel je?" pas na beide creators, en in een groep niet vragen?
6. M01 vanzelf laten starten als je bij Berend bent (alleen), in een groep met J/N?
7. Later thuiskomen (na M01, ontwerp B) nog als variant uitproberen?

## Werkpakketten die nu al kunnen

Geen ander verhaalverloop en geen nieuwe stem. Paden onder `godot/`. A en B delen geen bestand.

### A: creator, hints bij de eerste stappen, startmenu's

1. "Overslaan" in de creator houdt het gekozen personage (nu wordt Tessa stil Tammo).
2. `CreatorScreen` krijgt een stand voor een personage (voorbereiding op fase 2, nog niet aangesloten op de volgorde).
3. Een meedoende speler zonder `Closet.Created` krijgt lokaal de creator, na de openingsfilm, over te slaan.
4. Geen "Missie geslaagd" en "Gelukt" voor M00; het wagenbericht na M00 wacht tot na M01.
5. Lessen: eerst lopen, rijden bij de eerste auto, kaart pas later; "Missie klaar en bewaard" pas na een echte missie; politie en telefoon niet voor M01 (politie wel zodra je echt gezocht wordt).
6. Flattekst gelijktrekken met de film ("3 kamers" wordt "2 kamers").

Bestanden: `src/Gde.Game/Ui/{Hud.cs, Hud.Aids.cs, NewGameScreen.cs}`, `src/Gde.Game/Ui/Logic/{Lessons.cs, HudModel.cs, Creator.cs}`, `src/Gde.Game/Wardrobe/{CreatorScreen.cs, Main.JoinerCreator.cs (nieuw)}`, `src/Gde.Game/Main.Lan.cs`, `src/Gde.Game/Feedback/Nudges.cs`, `data-src/ui/explain.json`, `text/{ui,hud,explain,wardrobeui}.nl.json`, `tests/Gde.Tests/{UiTests.cs, FeedbackTests.cs, OpeningMenuTests.cs (nieuw)}`, `../docs/COOP-GAST.md`.

Let op: `Hud.cs`, `Hud.Aids.cs` en `HudModel.cs` raken het HUD-herontwerp van een andere agent. Houd de wijzigingen klein en stem af.

### B: films, missieverloop, doelen, tempo, aankleding van de eerste route

1. M00 loopt in Samen spelen niet meer door terwijl de films nog spelen (nu na ongeveer 103 s van 162).
2. h1x-flat is pas klaar als je binnen bent geweest, niet bij het verschijnen (de straal kleiner maken helpt niet: de start is 2 m van de deur).
3. h1-vismarkt: de film start dicht bij het bord en als je stilstaat, niet rijdend op 200 m.
4. O1 een keer: de stap-cue in `act1.json` weg, `Bridges.cs` blijft.
5. M01: reacties uit M01.4 per echte gebeurtenis en per speler; de klok begint na de eerste treffer of na 10 s.
6. M01: de briefingkaarten niet herhalen wat de film net zei.
7. Na N1: J1, N2, W1 en h2-scooters niet meer direct achter elkaar (eerst even weg of een rustmoment).
8. Het buurkaartje over het bankje pas na M01.
9. Camera bij de overdracht op ooghoogte achter de speler, richting de deur.
10. Tessa loopt naast en iets achter je, met het hoofd omhoog.
11. De gele zuil vervaagt als je er vlakbij staat.
12. Dozen bij het portiek zolang h1x-flat loopt.

Bestanden: `src/Gde.Simulation/Story/{StorySystem.cs, StoryFacts.cs, StoryWorld.Stunt.cs, StoryData.cs}`, `data-src/story/{act1.json, dialogue.act1.json}`, `data-src/cutscenes/dialogue-only.json`, `data-src/talk/briefing.json`, `data-src/town/town.json`, `src/Gde.Game/{Main.Hud.cs, Main.Player.cs, Main.Title.cs}`, `src/Gde.Game/Story/{StoryStage.cs, StoryProps.cs}`, `text/{story,talk}.nl.json`, `tests/Gde.Tests/{StoryTests.cs, StoryMissionTests.cs, TalkTests.cs, CutsceneTests.cs, OpeningFlowTests.cs (nieuw)}`.

Let op: enkele databestanden komen uit exportscripts op de JavaScript-bron; ga dat na voor je met de hand wijzigt.

## Melden aan andere eigenaars

- Films (uiterlijk en props): films tonen niet het gekozen uiterlijk; Tessa's naamkaart staat bij een lege muur; los zwevend hoofd bij "Kom. Werk."; kale keuken; reuzenduif en bijna zwart straatshot. Zonder het eerste punt heeft een creator per opkomst geen zin.
- Licht: de ochtend in de binnenstad oogt als schemering.
- HUD: straatroepjes stapelen over elkaar, ook rond het starten van een missie.
- Interieur: lift en flat moeten dozen en het kaartje op de koelkast kunnen dragen.

## Nog niet bekeken

Geen nieuwe build of speelrun voor dit voorstel; het steunt op eerdere speelbevindingen en op code en data. Niet gecontroleerd: echte rijtijden, een plek voor Tessa's huis, controllerbediening, een echte gast die tijdens de opening aansluit, hoe de ingekorte keuken klinkt.
