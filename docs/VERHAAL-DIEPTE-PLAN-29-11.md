# Verhaaldiepte: gaten tot het streven en de aanbevolen speelbare inhoud (29-11)

Voor agents die de verhaallijn dieper uitwerken. Opdracht van de eigenaar (29-11): "De verhaallijn moet veel dieper uitgewerkt worden." Dit plan zegt per hoofdstuk hoeveel uur de hoofdlijn nu heeft, hoeveel er ontbreekt en welke speelbare inhoud het gat vult. De cijfers komen uit het geijkte speelduurmodel ([SPEELDUUR-IJKING-29-11.md](SPEELDUUR-IJKING-29-11.md), `node scripts/playtime_ijking.mjs`); de inhoud komt uit de bijbel [docs/verhaal/bijbel-28-11/](verhaal/bijbel-28-11/) (01 verhaal en personages, 02 loopbanen, 03 wereld) en uit de scripts [docs/verhaal/nieuw/09-script-*.md](verhaal/nieuw/) en `game/storydata/script.json`.

**Afstemming:** de agent `verhaal-gaten-29-11` schrijft een audit van wat uit het nieuwe verhaal ontbreekt (`docs/VERHAAL-GATEN-29-11.md`). Dat bestand was bij het schrijven van dit plan nog niet op origin/main. Dit plan dupliceert die audit niet: het telt uren en stapsoorten, de audit telt scènes en regels. Lees de audit zodra hij er is en leg per hoofdstuk beide naast elkaar voor je bouwt.

**Beperkingen voor wie bouwt (uit AGENTS.md en de kwaliteitsbrief):** saves breken nooit (stapvolgorde, `ADDED_STEPS`, `moot*`-regels, migratietests blijven groen); bestaande ingesproken regels niet wijzigen, nieuwe regels alleen in `docs/verhaal/nieuw/09-script-*.md` en met `node scripts/build_story_data.mjs`, plus een regel in `docs/verhaal/TTS-NIEUW-29-11-<onderwerp>.md`; elke nieuwe missie, bijbaan of functie krijgt een Samen-spelen-regel (wie ziet het, wie krijgt de beloning per speler, wat bij wegvallen of later aansluiten); nieuwe stappen krijgen een rol in `game/js/career_chains_data.js` (hoofdlijn of keten), anders is `playtime_table_test` rood. Dit document voegt zelf geen stappen toe.

## Doel en eenheden

- **Streef 1 (verplicht):** hoofdlijn alleen minstens 30 uur typisch (nu 22,4: gat 7,6 uur). Per hoofdstuk 1,9 uur.
- **Streef 2 (bijbel, uitbreiding):** 2,5 uur per hoofdstuk, 40 uur hoofdlijn (gat 17,9 uur, per hoofdstuk opgeteld waar het onder 2,5 ligt).
- **Het criterium blijft:** alles samen minstens 40 uur typisch (nu 45,0: groen). Elke stap die u hier toevoegt als 'keten' telt alleen mee voor alles samen, niet voor de hoofdlijn.
- **Eenheden (typisch, uit het model):** missie 15 minuten (6 tot 46); bijbaan- of dienstronde 5,5 minuten, dus een stap met drie rondes ca. 15 tot 22 minuten inclusief rit; gaan-naar-stap met scene ca. 9 minuten; verkennen (herkenningspunten) 2 minuten per punt plus rit. Zonder opname leest een speler 15 tekens per seconde.
- **Regel (bijbel 4, 6.2):** nieuwe uren moeten speelbare uitdaging zijn, geen extra scene-ritten. Nu zijn 94 van de stappen een rit met een scene; nieuwe stappen spelen in een plek (binnen, kleine wijk, minigame) of versterken een bestaande stap met een tweede en derde fase.

## Samenvatting per hoofdstuk (typisch, uren)

| H | Titel | Hoofdlijn nu | Gat tot 30 uur (1,9 per H) | Gat tot bijbel (2,5 per H) | Missies in de hoofdlijn | Gaan-naar-stappen (alleen scene) | Voorstel: erbij (uur) |
|---|---|---|---|---|---|---|---|
| 1 | Verhuisdag | 0,8 | 1,1 | 1,7 | 1 | 3 | +1,1 |
| 2 | De straat | 0,6 | 1,3 | 1,9 | 2 | 3 | +1,4 |
| 3 | De stad is een derde hoofdpersoon | 3,0 | 0 | 0 | 1 | 12 | 0 (kwaliteit, niet uren) |
| 4 | Het eerste Noorden | 1,1 | 0,8 | 1,4 | 1 | 7 | +0,8 |
| 5 | Het erf | 1,5 | 0,4 | 1,0 | 1 | 5 | +0,5 |
| 6 | Het veld | 1,1 | 0,8 | 1,4 | 0 | 4 | +0,9 |
| 7 | De dienst | 1,1 | 0,8 | 1,4 | 0 | 7 | +0,5 |
| 8 | Het water | 1,0 | 0,8 | 1,5 | 0 | 5 | +0,9 |
| 9 | De lucht | 2,3 | 0 | 0,2 | 2 | 12 | 0 |
| 10 | De stad reageert | 1,3 | 0,6 | 1,0 | 0 | 6 | +0,7 |
| 11 | Het recept | 1,1 | 0,8 | 1,5 | 2 | 5 | +0,9 |
| 12 | De bal | 0,9 | 1,0 | 1,6 | 2 | 4 | +1,1 |
| 13 | De provincie rond | 2,0 | 0 | 0,5 | 4 | 5 | 0 |
| 14 | Zuidwaarts | 2,0 | 0 | 0,5 | 5 | 5 | 0 |
| 15 | De wagen | 0,8 | 1,0 | 1,6 | 1 | 4 | +1,1 |
| 16 | Het Ontzet | 1,8 | 0,1 | 0,7 | 4 | 3 | +0,2 |
| | **Totaal** | **22,4** | **9,5** (netto 7,6) | **17,9** | 26 | 94 | **+10,1** |

De voorgestelde +10,1 uur is ruim genoeg voor de 30 uur (netto +7,6) met 2,5 uur marge, omdat het model een uitbreiding nooit helemaal in de hoofdlijn laat landen. Voor de bijbel (40 uur hoofdlijn) is nog eens ca. +8 uur nodig (zie "Stap twee").

## Per hoofdstuk: het gat en de aanbevolen inhoud

Schrijfwijze: **[M]** missie met speelbare stappen (rit, klok, minigame), **[D]** dienst of bijbaan met rondes (zie `DIENST_EENHEID`), **[V]** verkennen of minigame, **[S]** scene met een kleine speelbare handeling. Tussen haakjes de typische tijd. Bronnen: B1 = bijbel deel 1 (verhaal), B2 = loopbanen, B3 = wereld.

**H1 Verhuisdag (0,8; gat 1,1).** Nu: opening, vismarkt (scene), M01, N1 en N3 als scene, W1. Zwak: de eerste bijbaan (N1, Sjabbe) en de eerste verkenning buiten de stad (N3) zijn alleen scenes, terwijl B1 4.2 ze beide als speelbare eerste kennismaking beschrijft (een kopieermachine de trap op; een vrije verkenning van polder en Westerkwartier). Erbij: [D] N1 als echte klus, drie rondes met de kopieermachine (12 min); [V] N3 met een vrije verkenning van vier herkenningspunten rond Beppe (12 min); [S] de flat inrichten (een kale flat, B1 H1: eerste keuze voor een lamp of een bank; 6 min); [M] een korte tweede missie voor Berend, "de tweede ronde van het bakkie", als tegenhanger van M01 zonder klok (10 min). Totaal +40 min; plus de gewone dagen uit [GEWONE-DAGEN-29-11.md](GEWONE-DAGEN-29-11.md) als ze in H1 spelen. Motieven om hier te planten: de pot mosterd, het kaartje van de Kiezelweek aan de koelkast (komt in het script pas in H3 en H12 voor; de bijbel zet hem in H1, H10 en H16).

**H2 De straat (0,6; gat 1,3).** Nu: duif, scooters, post, parkeerbon, M02, N4, M03. Zes van zeven stappen zijn scene of korte rit. Erbij: [M] de parkeerbon als missie met Hoofdagent Hilda Wolthuis: de Escapade vrijkopen of terugvinden door de straat te lopen met een stempel (14 min); [S] de scooters van Sander op de stoep: de speler ruimt of slalomt (6 min); [D] eerste taxirondes voor N4 (de proefrit, drie rondes, 15 min); [V] Paddepoel verkennen met de duif van Veldkamp (3 punten, 10 min); Jelle bij het Loket wordt een scène met een kleine keuze (stempel zetten, tijdsdruk; 8 min). Totaal +1,4 uur. Sander en Veldkamp hebben nu 19 regels elk en geen boog.

**H3 (3,0; geen gat).** De dikste: 12 scene-ritten en 5 bijbaanstappen. Geen uren erbij. Wel kwaliteit: dit is één lange kennismaking met veel gaan-naar-stappen; knip ritten samen waar twee stappen op dezelfde plek spelen (B1 H3: "de stad is een derde hoofdpersoon"). Beppe's eerste hint en de flashback naar de Kiezelweek staan hier; maak de flashback speelbaar (nu `h3-kiezelweek`, 2,9 min: een scene).

**H4 Het eerste Noorden (1,1; gat 0,8).** Nu: T1, M09 (16 min), K1, T2, N6, N5 (12 min), twee beheerscènes. Zwak: Oom Hindrik heeft 7 regels in het hele spel en geen scene waarin je iets doet; B1 H4 geeft hem twee scènes, de melk, de sloot en de koeienbel (de bel staat niet in het script, zie motieven). Erbij: [S] Tessa melkt, Tammo valt in de sloot (speelbaar: melken, een koe aaien, 8 min); [S] Oom Hindrik toont de dijk: "Doar achter is niks meer" (6 min); [M] M09 krijgt een tweede fase op de wierde (bijbel noemt al een tussenstop; 8 min); [V] Geesje's eieren ophalen en de dorpen Warffum en Usquert verkennen (4 punten, 10 min). Totaal +0,5 uur plus de bel en het afscheid van de hoeve (+0,3).

**H5 Het erf (1,5; gat 0,4).** Nu: soep, J3, Ypie, weerboer, M10 (19 min), bietenoogst, loonwerker, bietenkoningin. Het hoofdstuk heeft de minste scene-dichtheid van de hoeve-hoofdstukken (111 regels, 10 scenes). Erbij: [S] de notaris en de schenking als scene met een keuze (Tessa's "koeien begrijpen"; 8 min); [D] een eerste echte werkdag op het erf met drie vrijwillige taken (melken, wieden, hooi: 3 rondes, 15 min); [S] de sleutel van de Escapade aan Tessa (vertrouwenstaak 1 van B1 5.2, 4 min). Totaal +0,5 uur.

**H6 Het veld (1,1; gat 0,8): geen enkele missie.** Nu: schoenen, bord, scheids, training, oefenduel, café. B2 (voetbal, Omvang) wil een verhalende aanleiding en een boog met zeven bijfiguren. Erbij: [M] "De invaller" als echte missie: zondag bij De Hoekers, Tessa valt in (rit naar het veld, warming-up, de eerste helft als minigame van 6 minuten, een tweede helft; 15 min; `h6-invaller` is gepland maar nog niet gebouwd); [S] Femke en de handschoen (B1 H6: de handschoen in Tammo's jaszak; nu 14 regels van Femke in het hele spel, 1 keer 'handschoen'; 6 min); [D] twee extra trainingen met Eppo's suikerklontjes (tactiek als minigame; 10 min); [S] Hilbrand de verslaggever bij het eerste duel (6 min). Totaal +0,9 uur.

**H7 De dienst (1,1; gat 0,8): geen enkele missie.** Nu: bezorgronde, streekbus, D1 tot D3, wijziging, toren. B1 houdt vervoer bewust minimaal ("ongeveer één uur verhaal"), de diepte zit in de eindeloze modus (B2 3, Omvang S). Erbij zonder het verhaal te rekken: [M] "De laatste bus" met mevrouw Wassink als een korte missie met een route en een klok (12 min; Wassink heeft nu 5 regels in H7); [D] Dries' koffiekan terug naar zijn huis (de ronde als bijbaan, 12 min); [S] "Een goed koppel op de lijn": Tessa maakt zijn rooster, haar nummer als noodnummer (vertrouwenstaak 2, 6 min). Totaal +0,5 uur; de rest van de 0,9 komt uit de keten (vervoer, nu 4,2 uur).

**H8 Het water (1,0; gat 0,8): geen enkele missie.** Nu: kade, Wiebe, Drie Zusters, sluis, rubberboot. Wiebe heeft 13 regels en alleen in H8, terwijl B1 hem al in H3 hoorbaar wil hebben. Erbij: [M] "De eerste vaart met de Drie Zusters": een rit door sluis en kanaal met Lammert Veenstra als instructeur (14 min); [S] Wiebe's heup en de megafoon (struikelen als korte actie; 5 min); [S] het rood-blauwe touwtje om haar pols (B1 H8, voorwerp 2; nu niet in het script, 4 min); [V] Reitdiep verkennen (4 punten, 10 min). Totaal +0,9 uur.

**H9 De lucht (2,3; geen gat).** Twee missies, 12 gaan-naar-stappen met een scene. Geen uren erbij; het hoofdstuk heeft 1,5 uur aan scene-ritten, en `schipper_lammert` (1 id) en Dijkstra (12 regels) hebben weinig boog. Kwaliteit: maak de ballon (bijna 1) speelbaar.

**H10 De stad reageert (1,3; gat 0,6): geen enkele missie.** Nu: dubbele date, nacht op een dijk, lamp, koelkastlijst, Euroborg, bestelling. B1 H10: de stad reageert; de bijfiguren merken het stiekeme meer. Erbij: [M] "De Euroborg-avond": Tessa speelt de openingswedstrijd, Tammo regelt, een korte rit met een kerkklok-timing (14 min); [S] de koelkastlijst met de lege regel SAMEN (0 regels 'WIE KAN WAT' in het script; 4 min); [S] de dubbele date in Veendam met een kleine keuze (de dubbele friet, 8 min). Totaal +0,7 uur.

**H11 Het recept (1,1; gat 0,8).** Twee missies, `h11y-*` keten. Het recept is het hart van de snackwagen en Oma Trijntje legt het uit (71 regels in totaal). Erbij: [M] "Het recept ophalen" als een route langs de vijf ingrediënten, elk een kleine stop (16 min); [S] Oma Trijntje legt de lijn bloot, een lange scène met een keuze (8 min); [S] Mem's eerste appje en Tessa's geheim (nu 5 min scene, speelbaar als app-keuze; 5 min). Totaal +0,5 uur plus de ingrediëntenstappen (+0,4).

**H12 De bal (0,9; gat 1,0).** Twee missies (M04 6 min, M06 26 min). Erbij: [M] "De plattegrond": Tessa leest, Tammo houdt de ladder, een sluipstap met camerarondes (14 min); [S] Henk bouwt het plan bij Garage Knalpot als scene met een keuze (8 min); [S] Joost komt drie minuten te laat voor het alarm (komische timingstap; 5 min); [S] Mevrouw Hoving en de vitrine "Tige tank! – J." (6 min). Totaal +0,6 uur plus 0,5 uur in de bestaande M06 (een tweede fase).

**H13 (2,0), H14 (2,0): geen gat.** Zij zijn de dichtste bij het streven (4 en 5 missies). Voeg geen uren toe; versterk motieven (de botsauto-bijna, het perron, het kaartje van een koe in de stilte, "Waar ben je?").

**H15 De wagen (0,8; gat 1,0).** Eén missie (M22, 9 min) en veel verdieping in de keten (`h15y-*`, 2,2 uur). B1 H15: alles uit de loopbanen komt terug. Het hoofdstuk heeft de minste regels van het spel (99 regels, 6 sprekers). Erbij: [M] "De eerste bak": het bakken van de eerste wagenbak met alle ingrediënten, eindfase van de loopbanen (18 min); [S] de naam Tam & Tes (Henk: "Eén koekje."; 5 min); [S] het horloge pandt en koopt Tessa terug (B1 voorwerp 4; nu 3 regels, 6 min); [S] de brief aan "de heer en mevrouw Wierenga-Mulder" (nu 1 regel; 5 min); [D] een proefdag met de wagen (3 rondes, 12 min). Totaal +1,1 uur.

**H16 Het Ontzet (1,8; gat 0,1).** Vier missies; M23 duurt 46 minuten. Weinig uren erbij (+0,2): de stille scène F5 en Beppe's afscheid (E) zijn korter dan hun gewicht (4,5 en 3,2 min); geef ze meer ruimte zonder tekst (camera, geluid). Het slot is het enige hoofdstuk waar het model en de bijbel bijna gelijk zijn.

## Stap twee: van 30 naar 40 uur hoofdlijn (bijbel)

Na de +10,1 uur zit de hoofdlijn rond 32 uur. De bijbel eist 2,5 uur per hoofdstuk. De volgende +8 uur komt uit: (1) tweede en derde fases in bestaande missies (M09, M10, M11, M17, M22, M23; ca. +3 uur); (2) per loopbaan een eigen kernstap in de hoofdlijn: een echte missie in H6, H7 en H8 met een rangstap (+3 uur); (3) de gebieden (zie onder) met één mini-boog per gebied, die vooral H4, H8 en H10 vult (+2 uur). Elke uitbreiding blijft in saves moot-baar (`moot*`).

## Loopbanen en gebieden

| Loopbaan of rubriek | Ketenstappen | Typisch (uur) | Bijbel (B2) | Gat | Aanbeveling |
|---|---|---|---|---|---|
| Boer | 10 | 3,0 | "simulatorniveau", boog Veldhulp tot Bietenbaron | gewassen, vee, machines, markt zijn nauwelijks dienstenstap | rangen 2 tot 4 elk een kernstap (+1,5 uur), markt met veiling als minigame |
| Voetbal | 3 | 1,0 | seizoen, transfers, trainer, 7 bijfiguren | het dunste spoor in verhouding tot de bijbel (L-onderdelen) | een seizoensdoorloop met drie competitiedagen, spelersmarkt als scherm (+2,5 uur) |
| Snackwagen en horeca | 3 | 1,1 | het slotstuk, menu, voorraad, stad die reageert | de wagen heeft pas in H15 een stap | recepten en voorraad als dienstenketen vanaf H11 (+2 uur) |
| Vervoer | 13 | 4,2 | eigen vervoersbedrijf, lijnen, tarieven | gedeeld wagenpark komt pas in Samen spelen | lijnen als vrij tijdsdoel; niet in de hoofdlijn |
| Water | 9 | 3,3 | vracht, havens, vloot | Stadspoor en provinciepoor zijn gescheiden | twee sporen (rondvaart en binnenvaart) elk een eerste rang als missie (+1 uur) |
| Lucht | 0 | 0 | eigen verhaalstuk (heli, ballon) | lucht heeft geen enkele ketenstap | een keten voor de ballon, traumaheli en spandoek (+2 uur, keten) |
| Overig en Bedrijven en Bezig | 14 + 12 + 6 | 3,7 + 4,3 + 1,9 | bijbanen | die zijn al breed | geen uren; wel de verbinding met de hoofdlijn (relaties van bijfiguren) |

**Gebieden (B3 1.2).** Vier gebieden met één thuisbasis en een eigen sfeer; het speelduurmodel heeft er geen eigen metriek voor. Zoek per gebied minimaal: een eigen plek (haven, dorpsplein, werf) waarin de speler iets doet, twee terugkerende bijfiguren en één verandering in de wereld die aangekondigd en uitbetaald wordt (B1 7.2, "de stad verandert"). Waddenkust en Lauwersmeer hebben acht plekken in B3 1.2 en de meeste scenes; Westerkwartier en Gorecht hebben de minste (alleen H5, H15 en Beppe). Controleer dit met de audit van `verhaal-gaten-29-11`.

## Waar het verhaal dun is (data uit `script.json` en de bijbel)

**Korte hoofdstukken.** H5 en H15 hebben 111 en 99 regels en 10 scenes elk; H13, H14 en H16 hebben 304 tot 374 regels en tot 49 scenes. Het script is dus erg ongelijk verdeeld: de laatste vier hoofdstukken hebben 1.100 van de 2.970 regels.

**Scènes zonder speelbare uitdaging.** 94 stappen zijn 'gaan naar een plek' met een scene; H3 (12) en H9 (12) zijn de dikste. In H6, H7, H8 en H10 is de scene het enige hoofdlijnonderdeel.

**Personages met weinig boog (regels in het hele spel, bij de bijbel genoemde id's).** Oom Hindrik 7 regels (alleen H4; de bijbel wil hem blijvend bereikbaar), Wiebe 13 (alleen H8; de bijbel wil hem al in H3), Dijkstra 12 (H9, H13), Sjoerd 13 (alleen H3), Femke 14 (H6 en H10), de torenwachter 7 (H1, H16), Bert 17, Henk 25 (H12, H14, H15), Willemien 29 (alleen nazomer). Veldkamp (buurman) komt als speaker `veldkamp` met 19 regels voor en heeft in de bijbel een eigen bladzijde en de plaagregel "Zo." Mem heeft 40 regels maar niets in H1 tot en met H4.

**Relaties en motieven (aantal regels per hoofdstuk, uit het script).** Aanwezig: horloge (H15, H16), handschoen (H6, H16), "Kon minder" (H1, H15, H16, nazomer), "Houd elkaar vast" (alleen H16), "zes weken" (H2, H6, H7, H15, H16), het recept (H4, H5, H9, H11, H13 tot en met H16). Niet gevonden in het script: de koeienbel van Oom Hindrik (H4, H16), het rood-blauwe touwtje (H8) en de koelkastlijst WIE KAN WAT (H10); het kaartje van de Kiezelweek staat alleen in H3 en H12 (de bijbel zet hem in H1, H10 en H16). Ze kunnen in cutscene-code staan buiten `script.json`; controleer eerst `game/js/cutscenes*.js` en `romantiek*`.

**Wereld die nauwelijks reageert.** De bijbel (7.2) belooft aangekondigde stadsveranderingen (Stationsplein, de tribune bij de Euroborg, de kade aan de Noorderhaven) in H1, H3, H6, H8, H10, H16. [GEWONE-DAGEN-29-11.md](GEWONE-DAGEN-29-11.md) bouwt 13 stadsreacties en 26 gewone-dagfragmenten als data. Wat ontbreekt is de koppeling aan de hoofdstukken: een voorspelbare verandering per hoofdstuk (een bord, een nieuwe kraam, een leeg pand) en een zichtbaar effect van wat de speler deed (een loopbaanrang, een geleverde lading).

## Volgorde voor de bouw

1. Eerst H6, H7, H8 en H10: de enige hoofdstukken zonder missie en het grootste gat in verhouding (3,0 uur samen).
2. Dan H1 en H2: het eerste uur en de eerste vijf uur beslissen of de speler blijft (B1 4.2, vier eisen).
3. Dan H12, H15, H4 en H11.
4. Daarna motieven en personages (de lijst hierboven), parallel per hoofdstuk, zonder extra uren.
5. Na elke ronde: `node scripts/playtime_report.mjs` (totaal 40 uur groen, hoofdlijn 30 uur geel of groen), `node scripts/playtime_table_test.mjs` en de story-migratietests.
