# G3 (kleine spelfouten): plannen voor de grote punten

Hoort bij #1460. Branch `fase4-spelklein`. Hier staan de punten uit "Open punten 10-12", sectie 1, die G3 bewust niet heeft gebouwd: L-punten, twee besluitvragen voor de coördinator, en de resten van S/M-punten die ontwerp of Electron vragen.
Grootte: S < 1 dag, M 1-3 dagen, L meer dan 3 dagen of over meerdere systemen.

## A. Besluitvragen voor de coördinator

### A1. Passief plafond (`compressPassive`, #1475/#1476)
**Probleem.** `bezitprijs.js` zet `PASSIVE_CAP_DAY = ACTIVE_PER_DAY * 3`, dat is € 1.320 per speldag of ongeveer € 3.300 per uur. Bij 100 percelen levert passief bezit ~€ 2.840 per echt uur op. De S1-norm zegt: passief hoogstens de helft van actief. Bij € 1.500-2.500 per uur actief is dat € 750-1.250 per uur. Het plafond geldt voor de boerderij én het snackimperium (`bezitlive.js`, `snackvan.js`). Wie veel bezit, hoeft dus niet meer te spelen.
**Opties.**
- (a) De cap verlagen naar 1 tot 1,5 keer `ACTIVE_PER_DAY`: € 440-660 per dag, ~€ 1.100-1.650 per uur. Klein (S), maar met een vast getal dat niet meeloopt met de norm.
- (b) De cap afleiden uit de norm van de economiesimulatie: `passiefDeel` 0,5 × € 2.000 per uur × 0,4 uur per speldag ≈ € 400 per dag. Er blijft één bron voor de geldnorm. S-M, met herijking van `economie_sim` en `endgame_economie`.
- (c) Onderhoud per perceel of vestiging dat met de schaal oploopt. Dat is meer spel, maar M-L en lastig uit te leggen.
**Aanbeveling: (b).** Daarna `scripts/economie_sim`- en `endgame_economie`-tests bijstellen en controleren dat het eerste perceel binnen 8 uur terug is (`eerste_perceel_test`; nu 3,5-7,0 uur, dus er is ruimte).

### A2. Het middenstuk: de gaten M10-M12 en M12/M15-M07 (#1357, #1359, #1360)
**Probleem** (verhaal-kern.md, tabel pacing). Tussen uur 4 en 17,6 zitten alleen M09 en M10. Van M10 naar M12 zijn het 43 verplichte stappen in 6,9 uur (27 reis, 6 dienst, 5 bijbaan, 3 herkenningspunten, 2 winkel); met ketens zijn het 59 stappen in 12,8 uur. Van M15 naar M07 is het 4,1 uur (21 reisstappen). De referentie is een missie per 30 tot 60 minuten, met bijzaken als vrije keuze. De missies zitten nu bijna allemaal in de laatste 35%.
**Opties.**
- (a) Reis- en klusstappen optioneel maken. Ongeveer de helft van de reis- en bijbaanstappen tussen M10 en M12 en tussen M15 en M07 wordt een "kan"-stap op de kaart (Te doen), niet meer verplicht in `storyarc_nieuw.js` STEPS. Het verhaal gaat door zodra de verplichte stappen klaar zijn. M (data plus story_chain/softlock-tests), geen nieuwe inhoud.
- (b) Missies naar voren schuiven. M12 en M15 schuiven naar het gat (na M10), en de reisstappen gaan naar daarna. Dat raakt de verhaallogica: wie wat weet, recaps en appjes. M-L.
- (c) Nieuwe missies in het gat. Twee nieuwe missies (een per gat) met bestaande sets. L, plus spraak.
**Aanbeveling: (a)**, eventueel later aangevuld met (c). Het is snel, het risico is klein (de story_chain- en softlock_net-tests bewaken de keten) en de speeltijd blijft binnen 40-80 uur, omdat de stappen niet verdwijnen maar vrij worden. Als nulmeting: `story_chain_test` 851/851 en `softlock_net_test` 5170/5170 (stand G3).

## B. L-punten (opdracht: niet bouwen, wel plannen)

### B1. Passieve missiestappen (~67% goto/hold/scene/board) — L
**Wat.** M09 en M17 hebben 100% passieve stappen, M11 91%, en M22 en M27-M29 zijn vooral "loop naar de cirkel" (#955, #963).
**Hoe.**
1. Een telscript (`scripts/story/stagetypes.mjs`) dat per missie het aandeel goto/hold/scene/board meet, met de huidige stand als nulmeting (na S5/S16 is er niet opnieuw geteld).
2. Per missie twee of drie passieve stappen vervangen door actieve stagetypes die er al zijn: achtervolgen, ontwijken, verzamelen, tijdrit, kiezen (`stageKinds` in `missions.js`). Begin met M09, M17 en M11.
3. Een test die eist dat elke missie hoogstens 60% passieve stappen heeft.
**Grootte.** L: ongeveer 8 missies van elk S-M. In beeld gezien hoeft niet per stap, wel één run per missie.

### B2. M24, M25 en M29 zijn verhaalknoppen (24 s, 4 s, 25 s) — M-L
**Wat.** De drie missies zijn een beat met een knop. M24 kreeg geen klok, omdat `def.window` alleen één venster (`after`/`until`) kent (`missions.js` `inWindow`, ~r. 2473 en 3540).
**Hoe.**
1. Engine: `def.window` wordt ook een lijst (`def.windows`), en `inWindow` geeft het actieve venster terug. `windowT` gaat per venster opnieuw (S-M, met een pure test op `inWindow`).
2. M24: een klok over de tweede helft.
3. M25: twee actieve stappen (bijvoorbeeld een korte achtervolging of een keuze) zonder nieuwe spraak; de bestaande `say`-regels blijven.
4. M29: een tijdrit of een ontwijkstap vóór de beat.
**Grootte.** M voor de engine plus M24, M voor M25/M29. Daarna een Electron-run per missie.

### B3. Veroveren in het Ommeland (71 van de 980 gebieden; Pekela en Stadskanaal 0) — L
**Wat.** Veroveren kan alleen waar een missie of bijbaan ligt. Eierballen, het album en de uitkijkpunten tellen niet. Een buurt of wijk geeft € 80/€ 150. Er is geen mijlpaal "gemeente gezien", en de speelduurraming kent Veroverd niet (#1482).
**Hoe.**
1. Elk gebied krijgt een verovering uit wat er al ligt: een eierbal, een albumpunt, een uitkijkpunt, een paspoortvondst of een dorpsuitje in dat gebied telt. Een audit eist dat elk gebied minstens één bron heeft.
2. Een mijlpaal per gemeente, met een kledingstuk of voertuiglak als beloning in plaats van geld (zie S12).
3. `playtime_extra.mjs` krijgt een regel "veroveren".
4. Gemeenten zonder bron (Pekela, Stadskanaal) krijgen een dorpsuitje of een uitkijkpunt.
**Grootte.** L (data plus audit plus een beloningsladder).

### B4. Eigen Maaksel — M
**Wat.** Het voertuig is een Mug in een andere kleur, staat niet bij de eigen voertuigen en heeft geen samen-versie. Het commentaar zegt nog "wervelwind".
**Hoe.**
1. Een eigen model uit de bouwdelen van het centrale assetregister (geen kleurwissel).
2. Registratie in `ownedvehicles.js`, zodat het in de garage en bij de eigen voertuigen staat.
3. Samen spelen: het voertuig is van de speler die het bouwde. Een gast ziet het via de voertuigsnapshot; geen gedeeld bezit.
4. Het commentaar rechtzetten.
**Grootte.** M, met beeldcontrole in Electron.

### B5. Twee boerderijmodellen (de akker met trekkerbijbaan tegenover de Bezit-percelen, #1101/#1243) — L
**Wat.** "Eigen boerderij" en eigen machines staan naast de akker van de trekkerbijbaan, met twee geldstromen en twee menu's.
**Hoe.**
1. Eén model: de akker is perceel 0 van Bezit (gepacht, van de boer), en de trekkerbijbaan werkt op het perceel van een buur via hetzelfde perceelobject.
2. Machines uit Bezit tellen ook voor de bijbaan.
3. Migratie van saves (`gde-*`, saves nooit stuk) met een savegame-test.
4. Samen spelen: de percelen blijven van de wereld (host), werk telt per speler.
**Grootte.** L (model, migratie, UI, coop-snapshot).

### B6. Loopbaanniveaus (15 van de 19 vakniveaus ontgrendelen niets; eindniveau in 1,4-4,8 u) — L
**Wat.** De groepsvoordelen zijn mager, en vrij hengelen is de snelste weg naar niveau 6 (werk-kader.md#Loopbanen).
**Hoe.**
1. Elk niveau ontgrendelt één ding: een voertuig, kleding, een baanvariant of een loonstap. Zie bijvoorbeeld De Drie Zusters op Water 4; G3 haalde die belofte uit de tekst omdat er niets achter zat.
2. De punten per vak zo verdelen dat het eindniveau 8-12 uur kost.
3. Hengelen telt voor de helft bij het vak.
4. Een test die eist dat elk niveau een ontgrendeling heeft, plus `loopbaan_balans` met de nieuwe uren.
**Grootte.** L.

## C. Resten van S/M-punten (gebouwd voor zover het zonder ontwerp of Electron kon)

| Punt | Rest | Plan | Grootte |
|---|---|---|---|
| Lijndienst/machinist | geen prestaties | `sj_lijn` en `machinist` in `achievements.js` plus `steam/make-steam-files.mjs`, met de tellers in de Steam-docs | S |
| Personages | "iedereen ontmoet" kan niet: drie personages staan niet in script.json | Eerst die drie in script.json, dan de prestatie | S |
| #1139 panden-plakje | niet gedaan | Eigen ontwerp: welke panden, wat ze doen | M |
| Gast-verhaal | gewone dagen en flashbacks lokaal gebouwd | Testbankstap: geeft `currentStep()` bij een gast zijn eigen stap, en overschrijft het opslaan via de host zijn `dagen` niet? | S, E ja |
| Kleding als beloning | niet gedaan | Een kledingstuk per gebiedsmijlpaal, paspoort en eierbalset; geheimpjes geven een ding | M |
| Machines | pk en werkbreedte geven geen extra hectare; `werktuigen.nieuwWerk` zet een `snelheid` boven 1,25 terug op 1 (mogelijke bug) | Eerst de clamp onderzoeken, dan het werktempo met pk en breedte laten schalen | S-M |
| Balenpers | uit de verkoop gehaald, met de reden erbij | Terug als er een stro-/balenstap is | M |
| Oogstfeest (#1379) | ontbreekt | Een evenement na de eerste oogst op de Hoeve | M |
| Veldwerkcontracten buren | ontbreken | Een contract per buurboer via de bijbaankaart | M |
| Snackwagen | `setOwnSign` dood; Fjord-koppeling (#1378); Us Mem (#1139) | Naamkeuze-UI met een verboden-woordenlijst (constitution 10); de Fjord als wagen in de vloot | S-M / M |
| Reputatie | vier meters voor hetzelfde | Samenvoegen tot één meter met één bron | M |
| Tuning en boetes | te goedkoop, tuning heeft geen doel | Prijzen naar de S1-norm, en tuning als eis bij ringrace en drift | M |
| Hengelen | geen drilfase | Een drilfase met spanning op de lijn | L |
| Carbid | stap s-carbid staat uit | Keuze voor het verhaal (coördinator) | S |
| Dorpsuitjes/evenementen | specials niet herhaalbaar; "gezien" staat in localStorage | Herhaalbaar met een cooldown; "gezien" in de save (#1471) | M |
| Vliegschool | het brevet ontgrendelt niets | Het brevet als sleutel voor het eigen vliegtuig of de vluchtdienst | S-M |
| Menu | records hebben geen markering "aangepast" | Bij `recordKey` de moeilijkheid en de hulp opslaan | M |
| Reizen | de heli heet "Wieken Wubbo" (ingesproken); het vliegtuig heeft E voor roer én uitstappen | De naam is aan de eigenaar; voor het vliegtuig een andere roertoets (ontwerp V3) | S |
| Sport | discgolf online altijd negen banen; waterski nog op `createBoard` | Banen per seed van de host; waterski naar `simhud` | M / M |
| Taxi #1299 | alleen het opnieuw kiezen bij een geladen tegel is gedaan | De rest van het issue nalopen | S |
| Bijbaanloon | de opbouw staat op de bon, er is geen begrenzing | Begrenzen als de economiesim het vraagt (zie A1) | S |
