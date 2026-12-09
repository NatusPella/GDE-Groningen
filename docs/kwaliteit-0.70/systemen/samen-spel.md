# Kwaliteitsronde 0.70: Samen spelen (samen-spel)

Auditor-pakket van #1460, 09-12. Blik: game designer en speler. Het doel van de eigenaar: "met vrienden een boerderij en een bedrijf runnen": samen een bedrijf runnen, samen rijden en voertuigen gebruiken, samen missies en bijbanen doen en vrij samen rondlopen.
De sessie-kern en de live sessies doet de scorekaart-agent (branch `kw-samen-spelen-09-12`). Dit stuk gaat over de gast, de wedstrijden, PvP en het register.

**Hoe bekeken.** Alleen code en tests. Er draaiden al drie Electron-instanties op de machine, dus er was geen slot vrij en er is niets in beeld bekeken. Groen op `origin/main` 5caaeda3f: coopstatus, coopgast, coopgastlokaal (3/3), samenplan (13/13), coopwedstrijd (299), coopwedstrijd_padel (546), coopwedstrijd_voetbal (42), multiplayermatch_pannenkoek, samenposten (13), cooppvp (27/27), pvparena (15/15), pvpvertraging, coop_scenarios, coopgaten, samen_sweep, boerderijwereld (11/11), boerderijgast (5/5), multiplayer_missionposts (9/9) en coopbestuur (27). `coopmissie_audit.mjs` zegt: 29 van de 30 verhaalmissies werken volledig samen, 1 is bewust solo.

## Cijfers

| Systeem | Doel | Lus | Feedback | Beloning | Samenhang | Samen | Oordeel |
|---|---|---|---|---|---|---|---|
| Eigen plan voor een gast (`coopgast.js`, `coopgastlokaal.js`, `samenplan.js`) | 3 | 3 | 3 | 3 | 2 | 2 | HALF |
| Wedstrijden tegen elkaar (`multiplayerwedstrijd.js`, `coopwedstrijdbaan.js`) | 4 | 4 | 3 | 4 | 4 | 4 | POLISH |
| Samenposten (`samenposten.js`, `missionposts.js`) | 4 | 4 | 3 | 3 | 2 | 4 | POLISH |
| Passieve stand en PvP (`cooppvp.js`, `multiplayerpvpwereld.js`) | 3 | 4 | 3 | 3 | 3 | 4 | POLISH |
| PvP-arena (`pvparena.js`, #454) | 3 | 4 | 3 | 3 | 2 | 4 | POLISH |
| Register "wat kan samen" (`coopstatus.js`) | 3 | 3 | 3 | - | 4 | 3 | POLISH (gefixt: drie oude regels) |
| Samen boeren (`boerderijwereld.js`, `boerderijgast.js`) | 4 | 2 | 3 | 2 | 3 | 2 | HALF |

Telling: AF 0, POLISH 5, HALF 2, KAPOT 0.

## Gefixt in deze branch

- `coopstatus.js`: drie regels in het register klopten niet meer met de code (commit 419bce3b1):
  - **PvP-arena** `deels` → `werkt`. De gastenkant is er al (eigen bord uit de meldingen, eigen respawn, zelf starten met E, beloning per team; `multiplayerpvpwereld.js` `gastBord`). `docs/COOP-GAST.md` zei zelf al: "staat nog op deels; de gastenkant ... is er nu". De keuze in `DEELS_KEUZE` en de verkeerd geplaatste comment bij wrakduik zijn weg.
  - **Heli (voertuig)** `nee` → `werkt`. Een gast bestuurt sinds #525 een vrije heli of een vliegtuig (`vehicleregister.js` `bestuur: 'gast'`, `coopbestuur_test`).
  - **Trekker (voertuig)** `nee` → `deels`, met de toelichting "Op de akker van de ander rijden mag; laden, lossen en je eigen hoeve niet." Een gast bestuurt al sinds #415 stap 3 de machines van de opener op diens akker. Koppelen, hef en aftakas gaan vanzelf (`autoBediening`) en hij krijgt het loonwerkdeel (`boerderijwereld_test`, "samen spelen: een gast bestuurt de tweede trekker").
- `coopgast.js` `GAST_REGELS` (geen speler-UI, wel de bron van de doc), `docs/COOP-GAST.md` en `.specs-fire/standards/multiplayer.md` zeggen nu hetzelfde: een gast mag een heli besturen, de machines van de boerderij ook, en het open punt "gastenkant arena" is weg.
- Test: `coopstatus_test` pint de drie nieuwe statussen en de toelichting.

## Beoordeling van elke N en deels in het register

Legenda: **terecht** = past bij de visie of is bewust per speler; **gat** = moet samen kunnen om "met vrienden" te spelen; **oud** = de code kan al meer dan het register zegt.

### Voertuigen
| Onderdeel | Status | Oordeel |
|---|---|---|
| trekker | was nee, nu deels | **oud** (gefixt). Het restant is een **gat**: laden, lossen en twee machines tegelijk (zie Samen boeren). |
| heli | was nee, nu werkt | **oud** (gefixt). |
| trein | deels | Terecht voor 0.70. Meerijden als conducteur of passagier werkt (`cooptrein.js`), zelf rijden niet. Een gast als machinist is een wens na 0.70. |

### Bijbanen: 34 van de 52 werken niet samen
Expliciet `nee`: boerderij, vismarktkoerier, boa, fietsdepot, lijn, verhuizing. Daarnaast vallen 28 banen zonder regel stil terug op `nee` (`samenStatus`): studiestaat, vigilantia, promotie, kamerkoning, wolkenhal, helix, niemeyer, bernard, energielabel, fietssoep, taxinacht, balenrit, berging, schoolrit, melkrit, zeeschipwad, zeeschipeems, strandpost, kermisdraai, brugdienst, museumbus, suikerbieten, herstelploeg, oogtv, telefoonrave, vandermeden, schouwburg en bernardrit.
- **Gat, hoog voor het boerendoel:** `boerderij` (de trekkerbaan van de boer), `balenrit`, `melkrit` en `suikerbieten`. Het zijn landbouwritten met een voertuig, precies het patroon van `vracht` (bijrijder die met E helpt laden en lossen), dat al in `BIJBAAN_REGELS` staat.
- **Gat, midden:** `verhuizing` (twee mensen sjouwen: de mooiste samenklus die er is), `lijn`, `museumbus` en `schoolrit` (het buspatroon bestaat al in `buscoop.js`), `taxinacht` (het taxipatroon bestaat al), `vismarktkoerier` (het bezorgerpatroon bestaat al), `berging` en `herstelploeg`.
- **Terecht of laag:** de keuze- en paneelbanen in de stad (studiestaat, promotie, kamerkoning en dergelijke). Dat zijn dialoogbanen van één persoon. Een meekijkrol met gedeeld loon is genoeg en hoeft niet voor 0.70. Zeeschepen (#438): terecht voor 0.70.

### Activiteiten
| Onderdeel | Status | Oordeel |
|---|---|---|
| pvparena | was deels, nu werkt | **oud** (gefixt). |
| vluchtdienst | deels | Terecht: passagier mag, en een gast mag nu ook zelf vliegen. Wel even de toelichting nalopen: "besturen niet" geldt alleen voor het toestel van de opener. |
| safehuis | deels | Terecht: een eigen huis per speler, deuren worden bezorgd (#449). |
| geheimen | deels | **Gat (S-M):** een vondst die alleen voor de opener telt, voelt voor een gast als stelen. Laat de vondst per speler tellen. |
| wandeling | deels | Terecht voor 0.70. Lokaal per speler zou mooi zijn. |
| snackketen | deels | Terecht: eigen bedrijf, eigen opslag (#1378). |
| evenementen | deels | **Gat (M) voor "vrij samen rondlopen":** een evenement in de wereld moet iedereen meemaken, met de beloning per speler. |
| voetbaltraining | deels | Terecht (#1109). |
| zwembad, waterski, vliegschool | nee | Vliegschool terecht (lessen per speler). Zwembad en waterski: een **gat (M)**, met de score-wedstrijdlaag (`coopwedstrijdscore.js`) als route. |
| kermis, carbid, drift, hoogvlieger | nee | **Gat (S per stuk):** alle vier zijn een score of tijd per beurt. `coopwedstrijdpunt.js` en `coopwedstrijdscore.js` zijn er al voor gemaakt (zie penalty en klimtoren). |
| wrakduik, hogelandrit | nee | Nog niet beoordeeld; de bestanden zijn niet gelezen. |

### Minigames en stappen
- `pg_fierljep`, `pg_koe` en `pg_skutsje` op `nee`: een **gat (S per stuk)**, via de score-wedstrijd.
- `racers` op `nee`: terecht, want de ringrace (`ringrace`) is de samenversie.
- `heli` (de minigame) en `duif` op `nee`: terecht. Meevliegen werkt.
- `pg_foodtruck` op deels: terecht (#675).
- Stap `train` op nee, `blast` op deels en de missiesoorten `stunt` (deels) en `boat` (nee): er hangt geen verhaalmissie meer van af (de audit geeft 29 van de 30 volledig samen), dus laag.

## Taken per systeem

### Samen boeren: HALF
De basis is beter dan het register zei. Een gast rijdt een trekker van de opener over diens akker, het werktuig gaat vanzelf, de velden ziet hij via EXTRA (#985) en hij krijgt loon. Tegen het doel "samen een boerderij runnen" lopen drie dingen dood:
1. **Laden en lossen kan een gast niet** (M, nieuw issue): `interactBoerderijWereld` stopt meteen bij `coopRole === 'client'` en de E van een gast in een machine gaat via `gastGebruik` naar `bestuurGebruik`, dus naar uitstappen. Een gast kan oogsten en de aanhanger rijden, maar niet laden bij het erf en niet lossen bij de afnemer. Route: een E van een gast in een machine van de boerderij eerst aan `bepaalPrompt` voor zijn voertuig voorleggen, en het geld als loonwerk of als deel van de verkoop uitbetalen.
2. **Twee machines op twee percelen blokkeren elkaar** (M, nieuw issue; gevonden in de code, niet nagespeeld): `S.werk` en `getBedrijf().actief` bestaan maar één keer (`boerderijwereld.js` `werkStapWereld`). Werkt de host op perceel A en de gast op perceel B, dan zet elke machine elk beeld het actieve perceel terug, met de melding "De boerderij werkt nu op ...", en komt geen van beiden verder. Op hetzelfde perceel met dezelfde taak delen ze `S.werk`, en dat gaat waarschijnlijk goed. Route: werk per voertuig in plaats van per bedrijf.
3. **Dieren, hofwinkel en contracten van de hoeve** (M): de dierklus (`herdchores.js`) en de hofwinkel zijn alleen van de opener. Een gast die "medeboer" is, moet kunnen voeren en melken. Volgens `mechanica.md` regel 118 "wacht medeboer op akkoord van de eigenaar". De wens van 09-12 is dat akkoord in feite. Graag laten bevestigen en onder #1380 zetten.
4. **De eigen boerderij van een gast** (L, na 0.70): `boerderijgast.js` is een balk met Spatie terwijl je met een hark stilstaat. Dat werkt, maar het is geen boeren. Om zijn eigen trekkers en zijn hoeve in de wereld van de ander te zetten, moet het bezorgpatroon van #449 uitgebreid worden.
5. **Het loon van een gast** (S): hij krijgt `loonwerkKosten` per klus, terwijl de oogst van de opener is. Voor een gedeeld bedrijf is dat verdedigbaar (zoals in de referentie), maar zet het dan in de klusmelding ("Je kreeg €x loonwerk").

### Eigen plan voor een gast: HALF
De kaarten doen wat ze beloven: "Wat kan samen" komt één keer, "Doe intussen je eigen ding" ook één keer, en de toetsen worden ingevuld door `keycaps`. Maar het systeem is een pleister op de gaten hierboven: bij 34 bijbanen en ongeveer 10 activiteiten staat een gast nog aan de kant.
- **Tekst** (S): `SAMEN_TEKST.nee` zegt "samen kan hengelen en boeren", maar dat doet een gast lokaal en alleen. Beter is "met de anderen kan: de wedstrijden, taxi en de krantenwijk". `coopstatus_test` pint de tekst nu woordelijk.
- **De regel "missies" in `GAST_REGELS`** (S): "Missies en het verhaal speelt wie het spel opende; jij loopt mee" botst met principe 1 en 11 van de visie en met #452 (een gast start zijn eigen opdracht). Herschrijven.
- **Beloning** (S): de lokale minigames van een gast (pannenkoek, beiaard) zijn klein naast een wedstrijd van €100 per plek. Dat is prima zolang de wedstrijden de hoofdroute zijn.

### Wedstrijden tegen elkaar: POLISH
Vijftien wedstrijden staan via `registreerWedstrijd` in het spel. Ze lopen allemaal op dezelfde manier: J/N, geen late instap, AI vult de race op, een toeschouwersbord en beloning per plek (€120/80/50/25 voor de race, €100/70/45/25 voor de baan, €100/60/40/20 voor score) met de groepsbonus. Bij ongeveer €1.300 per vrij uur (`playtime_money.mjs`) is een race van een paar minuten in balans.
- Niets met twee spelers in beeld bekeken. Dat zegt `docs/COOP-GAST.md` ook voor de bruggenrace, de regatta, de ringrace en de dijkrace (M, #1061).
- Voetbal koppelen aan `registreerWedstrijd` voor de carrière (#1157, bestaand).
- Kermis, carbid, drift, hoogvlieger, fierljeppen, koe en skûtsje als score-wedstrijd (zie boven, S per stuk). De lagen zijn er al.

### Samenposten: POLISH
De regels zijn netjes: elke speler de dichtstbijzijnde vrije post, alleen is het precies de oude volgorde, en `minimaleTijd` schaalt mee. Maar het systeem wordt maar op één plek gebruikt (M30, de bolwerken van Bourtange).
- Hergebruik in één of twee andere stappen met meer plekken, bijvoorbeeld een heist of het evenement (S per stap, ontwerpkeuze voor de verhaalagent).
- Feedback: "Jij neemt het eerste bolwerk" staat alleen in tekst. Een eigen kaartpijl per post is nog niet bekeken (alleen code/test).

### Passieve stand en PvP: POLISH
De regels zijn goed: iedereen begint passief, 10 s afkoelen, 6 s bescherming, dood door een medespeler kost niets, en een passieve speler hoort één keer per 5 s dat iemand hem probeerde te raken.
- **Bloed in PvP** (M): constitutie 6 en het besluit van 29-11 ("gore aan") staan het toe, `gore3d.js` bestaat, maar `multiplayerpvpwereld.js` tekent bewust niets. Dat staat al als open punt in de spec. Aansluiten op de gore-instelling.
- **Vindbaarheid** (S): omschakelen kan alleen met de knop in het spelersoverzicht (`coopspelersui.js`). Een regel in het wapenwiel of het pauzemenu helpt.

### PvP-arena: POLISH
- Niet in beeld bekeken. Het veld in het Stadspark is ook niet op leegte gecontroleerd (S, testbank).
- De beloning is €40 per team, plus €15 voor de winnaar, voor 2,5 minuut: aan de lage kant, maar bewust ("satire, geen leed"). Kan zo blijven.
- Samenhang (S): geen prestatie, geen loopbaanvak en geen plek in Te doen. Eén prestatie "Eerste arena gewonnen" maakt hem vindbaar.

### Register "wat kan samen": POLISH
- De drie verouderde regels zijn gefixt (zie boven).
- **Spreiding** (S): `vehicleregister.js` (bestuur), `coopstatus.js` (status), `GAST_REGELS` en `docs/COOP-GAST.md` zeggen elk iets over voertuigen. Een test die de voertuigstatus afleidt uit `coopVoertuig` voorkomt dat het opnieuw uit elkaar loopt.
- `docs/COOP-GAST.md` regel 66 ("Sturen ... geen helikopter of vliegtuig") gaat over het doorgeven van het stuur. Die klopt nog, maar is wel verwarrend naast regel 67.

## Gatenlijst voor 0.70: welke N moet J worden (geprioriteerd)

| # | Wat | Van → naar | Grootte | Issue |
|---|---|---|---|---|
| 1 | Samen boeren: laden, lossen en afleveren door een gast in een machine | trekker deels → werkt | M | nieuw, onder #1380 |
| 2 | Samen boeren: werk per machine (twee percelen tegelijk) | trekker deels → werkt | M | nieuw, onder #1380 |
| 3 | Bijbanen `boerderij`, `balenrit`, `melkrit` en `suikerbieten` als bijrijder- of tweede-trekkerrol in `BIJBAAN_REGELS` | nee → werkt | M (S per baan, het vrachtpatroon bestaat al) | #1380 |
| 4 | Medeboer op de hoeve: dieren voeren en melken, hofwinkel | nee → deels | M | #1380 (akkoord eigenaar bevestigen) |
| 5 | `verhuizing` samen (twee sjouwers) | nee → werkt | M | nieuw |
| 6 | Bus- en taxibanen `lijn`, `museumbus`, `schoolrit` en `taxinacht` op de bestaande patronen | nee → werkt | S per baan | nieuw (één issue) |
| 7 | Kermis, carbid, drift, hoogvlieger, fierljeppen, koe en skûtsje als score-wedstrijd | nee → werkt | S per stuk | nieuw (één issue) |
| 8 | Evenementen: iedereen in de wereld maakt ze mee, beloning per speler | deels → werkt | M | #1181 |
| 9 | Geheimen per speler laten tellen | deels → werkt | S-M | nieuw |
| 10 | `vismarktkoerier` op het bezorgerpatroon | nee → werkt | S | nieuw |
| 11 | Bloed in PvP volgens de gore-instelling | (regel) | M | spec, open punt 2 |
| 12 | Zwembad en waterski als wedstrijd | nee → werkt | M | na 0.70 |
| 13 | Eigen hoeve en trekkers van een gast in de wereld van de ander | - | L | na 0.70 (#1380) |

De regels 1 tot en met 4 zijn samen "met vrienden een boerderij runnen" in 0.70. De regels 5 tot en met 10 geven "samen bijbanen en vrij rondlopen" genoeg inhoud dat de "eigen plan"-kaart zelden nodig is.

## Niet bekeken
- Niets in beeld of in Electron: alle Electron-slots waren bezet. Alles hierboven is "nog niet bekeken (alleen code/test)".
- De twee-percelen-blokkade (taak 2) komt uit de code en is niet nagespeeld met een test.
- `wrakduik` en `hogelandrit`: de bestanden niet gelezen.
- De verhaalmissies alleen via `coopmissie_audit.mjs`, niet per missie nagelopen.
