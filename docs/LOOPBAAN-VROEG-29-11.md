# Vroege loopbaanstart: boeren en voetballen vanaf het Loket (29-11, #1393)

Wens van de eigenaar: "Ik wil trouwens ook wel eerder kunnen boeren of voetballen als ik dat wil. Kan ik dat nog ergens eerder spelen?" Dit document beantwoordt de vraag (wat kon er tot nu toe, wat blokkeerde) en beschrijft de nieuwe vrije keuze. De code staat in `game/js/career_early.js`, de test in `scripts/career_early_test.mjs`.

## 1. Waar kon je tot nu toe beginnen? (stand van de code, niet in het spel gespeeld)

De ontgrendelpoort (`unlockgate.js`, besluit 21-11: het verhaal opent werelden per akte) bepaalt alles. Zowel de loopbaan Landbouw, de wereld `farm` (Bezit, tak Land) als de wereld `voetbal` (carrière) hebben akte 2 (`romp`) als poort. Akte 2 begint bij stap **T1, "De trein naar Warffum"**. De speeltijd tot daar is volgens het speelduurmodel (`scripts/lib/playtime_table.json`, hoofdlijn zonder ketenstappen) **ca. 4,3 uur** (9,0 uur als je ook alle ketenstappen speelt); het Loket (M03) is na ca. 1,2 uur.

| Loopbaan | Eerste speelbare moment nu | Verhaalstap en trigger | Wat blokkeert ervoor |
|---|---|---|---|
| Boeren (landbouw: perceel, gewassen, bietenoogst, melkrit) | T1 (akte 2, ca. 4,3 uur): de bijbanen en Bezit-tak Land gaan open. Het verhaal zelf leidt je in bij N5 (de boerderij in Warffum, ca. 5,1 uur; hoeve Zeldenrust na de schenking), de ketenstappen h4y-eieren en h4y-melk (ca. 5,3 uur) en M10 (de wierde, ca. 6,1 uur, keuzekaart Landbouw) | De poort `landbouw` en `farm` (akte 2); voor de wereld `farm` ook de tak Land van Bezit (`bezitgate.js`) | Poort (akte). Geld: de startakker Akker De Zonnehoek bij Hoogkerk is al van jou, extra percelen kosten geld (mediaan 11.850 euro). Trekker: de bijbanen zetten zelf een trekker klaar (`spawnJobVehicle`); alleen de vrije klussen (cultiveren, spuiten) vragen een eigen trekker |
| Voetballen (training, wedstrijd, club, transfer) | T1 (akte 2, ca. 4,3 uur): `voetbal` gaat open en de uitnodiging van de partner (beat B1, hooguit drie keer, een per speldag) komt vanzelf. Het verhaal speelt de eerste training en het oefenduel in h6x-training en h6x-oefenduel (hoofdstuk 6, ca. 7,4 uur) | De poort `voetbal` (akte 2, `voetbalpoort.js`; het commentaar in dat bestand noemt nog akte 4, de code zegt akte 2) | Poort (akte). Eerste club: de sportparken op de kaart; de amateurvergoeding is klein (25, 30 of 10 euro per wedstrijd). Een toegangsprijs voor het starten is niet gevonden in de code |

Wat er dus niet stond: voor T1 is er geen enkele route; de keuzekaart (`career_choice_*`) komt pas bij M10 (landbouw) en kent geen voetbalmoment; de ketenstappen (h4y, h5y, h6x) komen pas aan de beurt als de speler 'dieper' koos. Daarnaast bleek de ketenvlag niet te zetten: de trigger gaf het vak (`landbouw`) door waar de keten `boer` heet, waardoor 'Dieper de loopbaan in' stil niets deed voor landbouw, taxi, bus, trein en vracht. Dat is nu hersteld (`story.js startCareerChain`, `career_hub.js`: het Overzicht start de keten ook).

## 2. De nieuwe route: vrije keuze vanaf het Loket

Zodra het Loket (M03) achter de rug is (ca. 1,2 uur) en het kalm is, meldt de partner (de ander dan de speler: Tammo of Tessa) eenmalig, stil, dat boeren en voetballen al kunnen. In **Overzicht > Loopbanen** staat dan een lijst **Nu al beginnen** met per loopbaan een uitleg en een knop ("Nu al boeren", "Nu al voetballen"). Na een klik:

1. staat de vlag `vroeg:boer` of `vroeg:voetbal` in de verhaalvlaggen (savegame); de poort leest hem via `begun`, dus alles wat de poort vraagt gaat open: de loopbaan en bijbanen van Landbouw, Bezit-tak Land, de voetbalcarrière met de uitnodiging van de partner;
2. staat de keten 'dieper' aan voor die loopbaan (`career_chains.js`), zodat de ketenstappen (h4y-melk, h5y-wieden, h6x-folders, ...) op hun eigen plek in het verhaal aan de beurt komen. Een vroege start is dus gewoon 'dieper' in dezelfde keten, vanaf een eerder moment; de stappen en hun volgorde zijn niet gewijzigd;
3. meldt de partner in een regel wat er open is; de **kaartmarkers** van de bijbanen (bietenoogst, boerderij, melkrit) lichten vanzelf op: de kaart tekent een bijbaan die het verhaal nog dichthoudt gedimd en volledig zodra de poort open is (`mapview.js` ongewijzigd). De sportparken staan als laag Voetbal op de kaart (niet aan de poort gekoppeld gezien).

Wat de vroege start niet doet: panden (Bezit), de snackwagen en de overige loopbanen blijven dicht (test), en het verhaal wordt niet gewijzigd of gespoild: de partner noemt alleen wat de speler al kent (de akker bij Hoogkerk die van hem is, de club in de buurt). Er komen geen nieuwe personages bij; de aanloop naar Warffum (de hoeve, Oom Hindrik) en De Hoekers blijft in het verhaal zelf. De stadsclub heet in het spel De Noorderlichters; de vroege start noemt hem niet.

### Regels

| Regel | Waar |
|---|---|
| Beschikbaar vanaf M03 gedaan, niet ervoor (ook als M03 is overgeslagen maar het verhaal verder staat) | `earlyStatus`, `earlyReached` |
| Geen dubbele start: een tweede klik, een keten die al aan staat, een al begonnen loopbaan of een poort die al open is (oude save, akte 2) laat geen vroege start toe | `earlyStatus` (gestart, bezig, regulier) |
| De keuzekaart van het verhaal (M10, A1) verschijnt niet meer voor een loopbaan die vroeg begon | `career_choice.js shouldShowCareerChoice` (veld `vroeg`) |
| Saves: alleen toevoegen. De vlag zit in de verhaalvlaggen (filteren op tekst, oude saves kennen hem niet); `vroeg` in het keuzeprofiel is een nieuw optioneel veld; de stapvolgorde, ADDED_STEPS en de moot-regels zijn niet aangeraakt | `career_choice_save.js`, test 6 |
| Eerste landbouwstappen zijn nooit afhankelijk van een gekochte of gehuurde trekker: elke ketenbijbaan zet zelf een voertuig klaar | test 11 (zie raakvlak garage-kopen) |

### Economie

De vroege start geeft geen nieuwe geldbron: het zijn dezelfde bijbanen, hetzelfde vak en dezelfde carrière als vanaf T1, alleen eerder te bereiken. Het model rekent de uurinkomsten (SPEELDUUR-29-11, "Geld") al met 1.334 euro per uur vrij inkomen; om de geldcurve niet te laten verschuiven betaalt een vroeg gestarte loopbaan tot het verhaal de wereld zelf opent (akte 1) **75 procent loon** (`EARLY_PAY_FACTOR`, `loopbaanLoon` in `loopbaanlive.js`). Vanaf akte 2 is het volle loon terug. De voetbalvergoeding (amateur: een paar tientjes) en de percelen (11.850 euro mediaan) maken een vroege geldexplosie onmogelijk.

### Speelduur

De hoofdlijn, de ketens en de uren veranderen niet (geen stap toegevoegd of verplaatst): `node scripts/playtime_report.mjs` geeft nog steeds 23,7 uur hoofdlijn, 22,7 uur verdieping en 46,4 uur alles samen (voor en na gelijk); `scripts/playtime_table_test.mjs` blijft groen. Een speler die vroeg begint speelt dezelfde stappen eerder in zijn eigen volgorde; het model rekent de ketenstappen bij 'dieper' al mee.

## 3. Samen spelen (regel, #429)

Van wie is het? Van de speler zelf: de vlag staat in het eigen verhaal van de speler en het keuzeprofiel is lokaal (`gde-loopbaan-keuze-v1`), niets gaat over het net. Een gast kan zelf een vroege loopbaan starten, ook een andere dan de host (test 10); wat hij ziet is zijn eigen Overzicht, zijn eigen melding van zijn partner en zijn eigen kaartmarkers (de bijbanen van de host blijven voor een gast ongemoeid: een bijbaan opent voor wie hem start). De beloning (loon, punten, carrière) is per speler. Valt iemand weg dan is er niets te herstellen (de vlag staat pas na het starten); sluit een gast later aan dan begint hij op zijn eigen moment. Dekking: `scripts/career_early_test.mjs` (pure test), regel in `scripts/coop_coverage.json` (module `career_early` bij Loopbanen).

## 4. Wat niet is gezien of gespeeld

- De vroege start is niet in het spel gespeeld (geen Electron-run, geen beeld): `story.js` laadt niet in node (CDN-imports), dus de aansluiting (offer na M03, `storyGateProgress`, `startEarlyCareer`) is alleen gecontroleerd met `node --check` en de pure delen. De poort, de keten, de keuzekaart, het Overzicht en het loon zijn wel getest.
- De kaartmarkers zijn niet bekeken; ze volgen de bestaande poortlogica (gedimd tot open).
- Of de eerste voetbalcarrière na een vroege start soepel loopt (club kiezen, geld) is niet gespeeld.
- De trekker: zie de eigenaarsopmerking "je kon geen trekker kopen of huren". De ketenbijbanen zetten een eigen trekker klaar; kopen en huren van een eigen trekker bouwt `garage-kopen-29-11`. Zodra daar een API is, kan de boer-uitleg ernaar verwijzen; deze module is er bewust los van.

## 5. Raakvlakken met andere agents

- `story.js`, `todoui.js`, `career_hub.js`, `loopbaanlive.js`, `storyquery.js` zijn klein gewijzigd; `percelen-29-11`, `boerderij-scroll` en `balie-waypoint` raken deze bestanden naar verwachting niet. `mapview.js` is niet aangeraakt (percelen/minimap-randen).
- `garage-kopen-29-11`: trekker kopen en huren; deze vroege start is er niet van afhankelijk (test 11 controleert dat), maar de uitleg van het boeraanbod kan later verwijzen naar de dealer.
- De speelduur- en keuze-agents (loopbaan-keuze): `career_choice_data.js` is ongewijzigd.
