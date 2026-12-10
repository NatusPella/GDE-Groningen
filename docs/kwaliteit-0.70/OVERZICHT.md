# Overzicht kwaliteitsronde 0.70 (#1460)

Stand 09-12. Bron: 33 rapporten in `docs/kwaliteit-0.70/` op branch `integratie-0.67`: 11 scorekaarten en 22 systeemaudits.
Code alleen gelezen waar twee rapporten elkaar tegenspraken (zie 1.3).

## 1. Telling

### 1.1 Systeemaudits (AF / POLISH / HALF / KAPOT, stand na de fixes in de ronde)

| Pakket | AF | POLISH | HALF | KAPOT | Kern |
|---|---:|---:|---:|---:|---|
| Bezit | 0 | 7 | 5 | 1 | Breed en getest, maar een spreadsheet: panden zonder knoppen, vier losse snackwagens. Huisdieren: je betaalt voor niets (KAPOT). |
| Bijbanen rijden | 1 | 8 | 6 | 0 | Vracht is af. De zes generieke ritten (fietssoep tot melkrit) zijn tekst zonder beeld en zonder Samen spelen. |
| Bijbanen stad | 0 | 9 | 7 | 0 | Paneelbanen betalen €40.000-110.000 per uur (#1468). Meerkeuze zonder spanning, geen moment in beeld. |
| Bijbanen water en lucht | 0 | 4 | 3 | 0 | Drie banen waren onhaalbaar of een geldkraan (gefixt). Vlucht- en vaardienst betalen bijna niets. |
| Landbouw | 1 | 6 | 3 | 0 | Akkerlus compleet en speelbaar. 5 ha voelt als 1,2 ha; vee en hofwinkel zijn menuknoppen. |
| Menu en meta | 2 | 7 | 3 | 0 | Degelijk. Vangnet teleporteert zonder vraag (#1450); gast mist telefoon en Kiekdoar (#1473). |
| Minigames race | 0 | 9 | 1 | 0 | Karten sterk. Revanches betalen €500-1.500 per herhaling, ook bij verlies (#1469). |
| Minigames sport | 1 | 7 | 2 | 0 | Pitch & putt af. Waterski en wandeling waren kapot (gefixt). Fietsronde en wrakduiken zijn geen spel. |
| Reizen | 1 | 8 | 2 | 0 | Techniek goed. Gratis shift-klik-teleport ondermijnt kaartjes en taxi; E aan een jachthaven start de rondvaart. |
| Rijden auto | 0 | 6 | 2 | 0 | Rijden en stelen diep. Tuning, garage en boetes te goedkoop om iets te betekenen. |
| Rijden overig | 0 | 5 | 1 | 0 | Bus en radio goed. Oplegger koppelen is altijd rechtdoor achteruit. |
| Samen kern | 3 | 9 | 1 | 0 | Na #1465 en "beloning alleen voor wie meedoet" solide. Hostwissel verliest meedoen-stand en landwerk. |
| Samen spel | 0 | 5 | 2 | 0 | 34 van 52 bijbanen werken niet samen. Samen boeren loopt dood op laden, lossen en twee percelen. |
| Te voet | 2 | 7 | 0 | 0 | Voelt goed. Dood is gratis en wist sterren; een gast kan niet neergaan. |
| Vechten en misdaad | 2 | 8 | 1 | 0 | Politie op referentieniveau. Vechten levert niets op; geldwagen is een kraan zonder registratie. |
| Verhaal kern | 3 | 4 | 4 | 0 | Missies achterin gepropt. Recap spoilert (#1472). Mijlpalen en storyrecap gebouwd, niet aangesloten. |
| Verhaal mensen | 1 | 5 | 0 | 0 | Personages leven. Drie bronnen voor wie iemand is, Beppe zonder stem, toets K heelt de verkeerde. |
| Verhaal types | 0 | 8 | 2 | 0 | De motor kan veel actieve stappen; missies gebruiken ze nauwelijks. M13 en zijmissies half. |
| Voortgang | 2 | 7 | 3 | 0 | Twaalf lagen voortgang, maar beloningen zijn na uur 1 onvoelbaar geld. 7% van de gebieden is te veroveren. |
| Vrije tijd | 0 | 9 | 2 | 0 | Vier stilzit-kranen gefixt. Carbid €4.500-6.000 per uur. Evenementen en dorpsuitjes zonder spel. |
| Wereld en leven | 10 | 9 | 1 | 0 | Dag, weer, verkeer en achtergrond af. Voetgangers lopen alleen rechtdoor (levende stad HALF). |
| Werk-kader | 0 | 7 | 2 | 0 | Geldlus klopt voor 40-80 uur. Loopbaan "af" na 1,4-4,8 uur; een niet-boer heeft na 40 uur niets te wensen. |
| **Totaal (237 systemen)** | **29** | **154** | **53** | **1** | 12% af, 65% polish, 22% half. Vóór de fixes stonden er ongeveer tien op KAPOT. |

### 1.2 Scorekaarten (1-5; a beeld, b geluid, c flow, d Samen spelen, e prestaties en laden, f diepte tegen de referentie)

| Scorekaart | a | b | c | d | e | f | gem. | Kern |
|---|---|---|---|---|---|---|---|---|
| Personages | 3 | – | 4 | 3 | 3 | 2 | 3,0 | Gezichten en kleding goed. Stad leeg: 75-100% van de lopers doet alleen `wander`. |
| Audio | 3 | 3 | 4 | 3 | 3 | 2 | 3,0 | Keten technisch schoon, niets beluisterd. 68 nummers voor 7 zenders; barks herhalen. |
| UI | 3 | – | 3 | 3 | 3 | 3 | 3,0 | Pauzemenu sterk. Touch overlapt, toetsplaatjes onleesbaar, drie tabstijlen. |
| Voertuigen | 3 | 2 | 3 | 3 | 2 | 2 | 2,5 | Rijden vlot. Instappen met Y faalt, camera in boomkruinen, pop-in geparkeerde auto's. |
| Eerste uur | 3 | 3 | 3 | 2 | 2 | 2 | 2,5 | 3:44 film zonder invoer, haperende eerste rit, eerste misdaad pas na 2,8 uur. |
| Samen spelen | 2 | 2 | 3 | 3 | 2 | 2 | 2,3 | Gast zonder HUD (gefixt), host als kloon, werktuigen onzichtbaar, samen boeren dun. |
| Bijsystemen | 3 | – | 3 | 3 | – | 2 | 2,8 | Uitbreiden loont niet: perceel 40 uur terug, akker een derde van een bijbaan. |
| Wereld en prestaties | 2,5 | – | 3 | – | 2 | 2 | 2,4 | Exe start 3-6 minuten; laadscherm laat je binnen terwijl de buurt nog bouwt. |
| Voetbal | 3 | 3 | 4 | 2 | 2 | 2 | 2,7 | Tv-laag sterk. Maatjes winnen niets, vormingen zijn valkuilen, 42 schoten per wedstrijd. |
| Cutscenes | 2 | 3 | 4 | 3 | 3 | 2 | 2,8 | Film goed belicht. Eerste beeld half geladen, achterhoofden, lens vol wereld. |
| Verhaal M06-M30 | 2 | – | 3 | 3 | 2 | 2 | 2,4 | 67% van de stappen passief; M13 in 20 s klaar; meldingen stapelen tot "en 613 meer". |

Lijn door alle kaarten: diepte (f) is 2 op 10 van 11; prestaties (e) 2 op 6. Geluid heeft niemand gehoord. Samen spelen is buiten één testbanksuite nergens live bekeken.

### 1.3 Tegenstrijdigheden (code nagekeken)

- **Gast in heli of vliegtuig.** Samen-spel zette het register op WERKT; samen-spelen en reizen zeggen dat een gast niet kan vliegen. Code: `vehicleregister.js` zet heli en plane op `bestuur: 'gast'`; `coopbestuur.js` weigert alleen bij `'nee'` en bij een ballon, maar heeft nog een verouderd commentaar en een melding "kan alleen in je eigen spel". `coopstatus.js` zegt heli WERKT, de minigameregel heli NEE. Of de vluchtfysica bij een gast draait, is niet in beeld bewezen. Naar S3 (live sessie, daarna commentaar, melding en register gelijk).
- **Busregister.** Rijden-overig zette `lijn` op WERKT, bijbanen-rijden op DEELS. Gemerged staat `bus: DEELS, lijn: DEELS` met toelichting. Naar S4 (eerst de lijnregel echt laten werken).
- **Beloning voor niet-deelnemers.** Vrije-tijd meldt dat carbid, botsauto's en oogst iedereen betalen. Achterhaald: `deelMetGasten` betaalt sinds samen-kern niets zonder groep, `slots` of lopende meedoen-stand. Restwerk: banen zonder `BIJBAAN_REGELS` delen nog binnen een groep (S3, S4).
- **Geldnorm.** Bijsystemen rekent ~€1.100 per uur actief, werk-kader en voortgang ~€1.330 per uur vrij spel, water-lucht en bijbanen-stad €3.150 per uur bijbaantjes (`economiesim.mjs`). Drie normen. S1 kiest er één.
- **#1465.** Samen-spelen vermoedde `game-started`; samen-kern vond `opening-wacht` (gast draait `updateStory` niet) en fixte. Afgerond.

## 2. Al gefixt in de ronde (gebundeld)

1. **Softlocks en onhaalbare stappen:** speler bleef in de treincabine na M19; ballon met lege tank; melkrit vanaf niveau 2; zeeschip, binnenvaart en rondvaartgids op hoge niveaus; wandeling Winsum bevroor; waterski-besturing omgekeerd; discgolf-Spatie kostte een slag.
2. **Gastervaring:** #1465 gast zonder HUD; richtende medespeler houdt de loop waterpas; streekbus instapvenster; trein na een dienst weer instapbaar; bezorger telde de gast als eigen helper; diesel per machine.
3. **Beloning alleen voor wie meedoet:** `deelMetGasten` betaalt zonder groep of `slots` niemand; landwerk betaalt alleen de bestuurder, niet elke gast.
4. **Geldkranen dicht:** veerdienst (€300.000-650.000/u), dorpsquiz (€6.000-10.000/u), driftpremie (±€4.800/u), lege hengelwedstrijd en pannenkoek zonder gast (€380-600/u), kermis, brugwachter.
5. **Register Samen spelen:** pvparena, heli, trekker, streekbus en lijn 3 gelijkgetrokken met de code.
6. **Teksten die logen:** driftmedailles, regattatitel, Kardinge naar Ulrum, voetbal "Missie mislukt" en namen, Activiteiten-detail, "benchmark hiernaast", autosavetekst, menupaden, "€0 per kg", "1 velden", lijn 3-deuren, pomp, safehuispaden, heli "op een dak", vliegtuigmelding.
7. **Constitution en canon:** "Uzi" heet machinepistool; skiën werd waterskiën; "moeder" werd "Mem"; geen "actKey" meer in beeld.
8. **Records per moeilijkheid:** Te doen, ringrace, regatta, carbid en botsauto's.
9. **Bezit:** 16 fixes (terugbetaling, nieuwssleutels, inhalen 120 dagen, winkelverzadiging, dierenarts, sponsorpand, Kroketkoning-kassa's, hint).
10. **Loopbaan en kasboek:** keuzekaarten verschenen nooit (was KAPOT); inkomsten per vak, Bezit en Verkoop in het kasboek.
11. **Landbouw:** laden bij elk eigen erf, eerlijke "kan nu niet"-tekst, HUD bij een lege aanhanger.
12. **Levende stad en missies:** wandelaars bellen en praten onderweg, groepjes praten; `enterStage` watch-route.
13. **Klein:** Kiekdoar slikte gebeurtenissen; Muurkroket; bon na neergaan; dief slaan is zelfverdediging; flitspaalbeleid; lekke band; zeilboot zonder motorgeluid; ATC-hoogte; radiowielhint over de kaart; voertuignaam onder het stuntbord; skip-tik in de eerste 0,5 s; beiaard.
14. **Testtooling:** `tester_voertuigen`, `tester_reizen`, `taxirit_beeld`, `audio_eerste_uren`, spelbot houdt E vast, coverage-audit Samen spelen.
15. **Niet gecommit:** `story-skip-busy.patch` en `recap-bijna-kus.patch` van verhaal-kern liggen klaar. S6 neemt ze over.
16. **Nieuwe issues:** #1461 pet, #1462 touch Kopen, #1463 huisdieren, #1464 gast verkent niets, #1466 akker verdwijnt, #1467 treinhoorn, #1468 paneelbanen, #1469 revanches, #1470 eerste filmbeeld, #1471 paspoort, #1472 recap, #1473 gast telefoon.

## 3. Werklijst fase 2

### 3.0 Spelregels voor alle squads

- Elke squad: eigen worktree en branch, één issue onder #1460, kleine commits met `Closes #n`, eindstand als comment.
- Bestanden zijn verdeeld per squad (lijst per squad). Raakt een taak een bestand van een andere squad, dan staat hij bij die squad.
- Gedeelde registers wijzigt geen squad: `coopstatus.js`, `docs/COOP-GAST.md` en `.specs-fire/standards/*`. Elke squad zet zijn statusregel en specregel in zijn issuecomment; de coördinator voert ze bij het mergen in één commit door (daarna `spec_check --write`).
- `CHANGELOG.md`: alleen regels toevoegen onder `[Unreleased]`; de coördinator lost conflicten op.
- Elke wijziging krijgt de Samen-spelen-regel uit AGENTS.md.
- Fps- en laadmetingen alleen exclusief op een stille machine.
- **Besluiten van de coördinator die vastliggen:** beloning alleen voor wie meedoet (gebouwd in `au-samen-kern`, afmaken); dood met sterren kost dezelfde boete als arrest, zonder sterren gratis, PvP gratis; de rondvaart start alleen vanuit de rondvaartboot met een eigen toets, E is altijd in- en uitstappen.
- **Gekozen richtingen (balans, UX, techniek)** staan bij de squads: één geldnorm, Meedoen 20 s, shift-klik-teleport standaard uit, zip en installer naast de portable, schade x2 op Standaard.

### 3.1 Eerst: wat een speler blokkeert of in de war brengt

| # | Probleem | Bron | Squad |
|---|---|---|---|
| 1 | Instappen met Y faalt 10 van 15 keer | voertuigen | S11 |
| 2 | E aan een jachthaven start de rondvaart; de eerste E stapt niet uit | reizen | S11 |
| 3 | Kapotte heli op een dak: niet opstijgen, niet uitstappen | reizen | S11 |
| 4 | Ballon op het water met lege tank: alleen de noodknop | reizen | S11 |
| 5 | h1x-bakkierit start niet en zegt niets; tekst zegt "bakkie", er staat een busje | eerste uur | S4 (melding), S8 (tekst) |
| 6 | Vangnet zet een stilstaande speler na 240 s zonder vraag verder, ook in Samen spelen (#1450) | verhaal, menu-meta | S6 |
| 7 | Binnenvaart voor anker stopt na 60 s terwijl de melding "wacht op je" zegt | water-lucht | S4 |
| 8 | In de trein en toch "De trein staat nu niet klaar" | bijbanen-rijden | S4 |
| 9 | Speld in een groot gebouw geeft nooit "Doel bereikt"; doel zonder route zonder melding | reizen | S7 |
| 10 | Host verschijnt bij de gast als kloon van de gast | samen-spelen, samen-kern | S3 |
| 11 | Werktuigen en aanhangers onzichtbaar voor medespelers | samen-spelen | S2 |
| 12 | Gast kan niet laden of lossen; twee machines op twee percelen blokkeren elkaar | samen-spel, landbouw | S2 |
| 13 | Gast mist telefoon, Kiekdoar en ticker (#1473); gast verkent niets (#1464) | menu-meta, voortgang | S3 |
| 14 | Gast kan niet neergaan en blijft op 1 gezondheid | te-voet | S3 |
| 15 | Hostwissel verliest meedoen-stand (#452) en landwerk | samen-kern, samen-spelen | S3 (+ strookloon S2) |
| 16 | Groepswarp trekt gasten uit hun bijbaan | samen-kern | S3 |
| 17 | "Meedoen?" 10 s: wie even wegkijkt mist de beloning | samen-kern | S3 |
| 18 | Gast kan de geldzak van een geldwagen nooit oprapen (#1296) | bijsystemen, vechten | S1 |
| 19 | Getoonde missiebeloning is het Standaard-bedrag, uitbetaling geschaald | menu-meta | S7 |
| 20 | Startkaarten verzwijgen premies of beloven niet-bestaande medailles | sport, vrije-tijd | S1 |
| 21 | Recap spoilert M06 en zegt "een kus" (#1472) | verhaal-kern | S6 |
| 22 | Loopbaankeuzekaart (VOORBEELDSET) belooft stappen die niet bestaan | verhaal-kern | S6 |
| 23 | Nieuws belooft korting en veiling die niet bestaan; "kosten lopen door" klopt niet | bezit | S12 |
| 24 | Huisdieren: betalen voor een dier dat nergens verschijnt (#1463) | bezit (KAPOT) | S1 na V10 |
| 25 | Bijbaan-einde toont "Missie mislukt" | bijsystemen | S6 |
| 26 | M01: "reeks x3" tegen "x1"; navigatiekaart in de arena | eerste uur | S8 |
| 27 | Politie-statustekst omgekeerd | vechten | S6 |
| 28 | Rangteksten beloven ontgrendelingen die niet bestaan | werk-kader, landbouw | S1, S2 |
| 29 | Eigen akker verdwijnt uit Velden na de eerste aankoop (#1466) | bijsystemen | S2 |
| 30 | Meldingen van eerdere missies tot "en 613 meer" | verhaal | S6 |
| 31 | Treinhoorn-storm, 5.276 events (#1467) | voetbal | S10 |
| 32 | Pauzemenu zegt "Pauze" terwijl de wereld in Samen spelen doorloopt | menu-meta | S7 |

### 3.2 Squads

Volgorde: golf 1 start meteen (S3, S1, S2, S6, S11: daar zit het meeste van 3.1). Golf 2: S4, S7, S8. Golf 3: S9 en S10 (exclusieve metingen), S5, S12.

---

#### S1. Economie in één keer gelijktrekken (L)

**Doel.** Elke geldbron binnen één norm, geen geld voor niets of voor eindeloos herhalen, en tonen wat je echt verdient.

**Gekozen norm.** Actief werk €1.500-2.500 per uur. Plafond per herhaalbare bron €3.000 per uur. Ondergrens voor de bijbaanlijst €800 per uur. Passief hoogstens de helft van actief. Vastleggen in `economiesim.mjs` en `playtime_money.mjs`.

| Bron | Nu | Doel | Rapport |
|---|---|---|---|
| Kantoorklussen (#1468) | ~€70.000/u | ~€2.000/u; nieuwe plek per ronde ≥150 m | bijbanen-stad |
| Snackbaroverlast (#1468) | ~€110.000/u | ~€2.000/u | bijbanen-stad |
| Cabaret, BOA (#1468) | €40.000 en €16.000/u | ~€2.000/u | bijbanen-stad |
| Revanches (#1469) | €500-1.500 per herhaling, ook bij verlies | eenmalig per medailletrede; verlies €0 | race |
| Fjord-bonus | €450 per 90 s | één keer per speldag per plek | bezit |
| Carbid goud | €4.500-6.000/u | eerste goud per speldag vol, daarna €15 | vrije-tijd |
| Geldwagen | €600-1.100, geen plafond, buiten de sim | €150 + €100 per ster, max 3 per speldag, `noteMoney('Misdaad')`, buit voor wie hem pakt | vechten |
| Pandjeszaak | €450-500 per auto, geen limiet | 3 per speldag | rijden-auto |
| Hogelandrit | altijd €200 | alleen bij medaille €100/150/200 | race |
| Skate, waterski | premie bij stilzitten | premie pas bij brons | sport |
| Kroketkoning "E" | koopt meteen voor €1.200 | bevestiging (uitvoering S12) | bezit |
| Beppe's tuinbankje | gratis wapenwinkel | wapens één keer per speldag | verhaal-mensen |
| Overspuiten | €60 wist 5 sterren, ook met politie erbij | niet als de politie kijkt; €60 + €40 per ster | rijden-auto |
| Dood met sterren (besluit) | gratis, wist sterren | `bustFine` zoals arrest; zonder sterren en PvP gratis | te-voet |
| Bankje | heelt tot 100 | tot 50; huisbank tot 100 | te-voet |
| Eten | geen plafond | 5 per soort | te-voet |

**Te lage beloningen:** vluchtdienst €250-450/u naar ~€1.500/u; flitspaal €10-25 naar €45; kart €30 naar €80/50/30; regatta x3; werkplaatsprijzen gelijk. Doelen voor andere squads: taxi en nachttaxi (S4), akker en percelen (S2), vaardienst €100-150 per dienst (S11), voetbal zelf spelen ≥1,5x uitrekenen (S5).

**Tonen wat je verdient:** startkaarten eerlijk (premies, prijs in plaats van beloning, geen niet-bestaande medailles); premie in de uitslagbanner; `noteMoney` waar nu "Overig" boekt; rangteksten eerlijk (vervoer rang 3 en 5, water niveau 4).

**Nieuwe test:** `scripts/economie_bronnen_test.mjs`: elke bron onder €3.000/u bij goed spel, geen bron betaalt bij nul invoer, de sim kent carbid, Kroketkoning, Fjord, geldwagen, revanches en de heler.

**Bestanden:** `scripts/lib/economiesim.mjs`, `scripts/lib/playtime_money.mjs`, `loopbaan.js`, `vervoer.js`, `sidejob_keuze.js`, `sidejob_snackbar.js`, `casework.js`, `postgame.js`, `pg_*.js`, `streekuitdaginglive.js`, `carbid.js`, `kermis.js`, `cashvan.js`, `shops.js`, `economy.js`, `garages.js`, `luchtverkeer.js`, `snacklive.js`, `beppe_garden.js`, `skatepark.js`, `waterski.js`, `discgolf.js`, `pannenkoek.js`, `startkaart.js`, `world.js` (respawn), `spelstatus.js`, `cinematics.js` (alleen playDeath), `police.js`, `sitspots.js`, `eten.js`, kart- en regattaregels.

**Testen:** nieuwe bronnentest, `economie_sim`, `story_money`, `endgame_economie`, `loopbaan_balans`, `drift_test`, `spelstatus_test`, `coopdeel_test` (geldwagen per speler), `startkaart`. Beeld: één run met dood met twee sterren. Geen live Samen-sessie; buit voor een gast in een pure coöptest.

---

#### S2. Samen boeren (L)

**Doel.** Het Farming-Simulator-met-vrienden-doel: de een ploegt perceel A, de ander oogst perceel B en rijdt naar de afnemer.

**Taken:**
1. Werktuigen en aanhanger in de snapshot (pose, hef, lading) via `coopextra.js`. M.
2. Gast laden en lossen: `gastMachineGebruik` exporteren uit `boerderijwereld.js`; S3 zet de aanroep in `coopnet.js`. M.
3. `S.werk` per perceel (`Map`, `metVeld()` in `boerderij.js`). M.
4. Landwerk per strook uitbetalen; groepsbonus ook op loonwerk en oogst (alleen deelnemers). S-M.
5. Rig-stand en dezelfde HUD-strook voor de gast via EXTRA. S-M.
6. Medeboer: voeren en melken met een E-prompt, xp naar de gast. M.
7. Akkerrijen schalen met de hectares; schuur loopt over naar de opslag. M.
8. Balans (S1-norm): akkercyclus ~€1.200/u (nu €300-450), eerste perceel in 5-8 uur terug (nu ~40), passief plafond bij 100+ percelen (nu €3.200/u), pacht omlaag (0,9% per dag), contractbonus x2, hofwinkel 500 kg.
9. #1466 akker blijft in Velden; Te doen kent de akker; afnemer met losplek; tweede afnemer buiten Hoogkerk; laadmachine krijgt een taak; balenpers uit de rangtekst tot hij bestaat; personagewissel één keer per sessie. S per stuk.
10. Testbank: fase "boeren" (host en gast op twee percelen, hostwissel midden in een veld).

**Bestanden:** `boerderijwereld.js`, `boerderij.js`, `boerderijlive.js`, `werkgang.js`, `werktuigen*.js`, `farmhud.js`, `coopextra.js`, `herdchores.js`, `herdview*.js`, `farmshop.js`, `boerderijcontracten.js`, `gewasmarkt.js`, `boerderijui.js`, `holdingsmodel.js`, `bezitprijs.js`, `percelen.js`, `machines.js`, `boerrang.js`, `bietenrules.js`, `scripts/coop/testbank.mjs`.

**Testen:** `boerderijwereld_test` (twee rigs, gast laadt en lost), `boerderij_test`, `bezit_sim`, `economie_sim`. **Samen-sessie nodig** met beeld van beide vensters.

---

#### S3. Hostwissel en gastervaring (L)

**Doel.** Een gast is gelijkwaardig: eigen lichaam, HUD en telefoon, kan neergaan, verliest niets bij een hostwissel.

**Taken:**
1. Avatar van de gast; plek 0 krijgt geen verhaalpersonage als kloon; naamlabels bij het hoofd. S-M.
2. #1473 telefoon, Kiekdoar en ticker via `coopgastlokaal.js`. M.
3. #1464 verkennen voor de gast; `GAST_VELDEN` met ontdekkingen. S-M.
4. Gast kan neergaan, met respawn en dezelfde boeteregel als S1. M.
5. Hostwissel: meedoen-stand mee (#452), boerderij en werktuig mee, `hervat` verzet de keten niet, PvP-arena eindigt met een melding. M-L.
6. `warpGasten` neemt alleen deelnemers mee. M.
7. Meedoen en stemmen 20 s plus een tweede kans bij de volgende stap; `krijgtDeel` en meespelers gelijk. S-M.
8. Doel delen zonder opt-in-valkuil. S.
9. Heli en vliegtuig voor een gast: in een sessie nagaan, daarna commentaar en melding in `coopbestuur.js` gelijk (zie 1.3). S-M.
10. Neergeslagen medespeler valt niet als een plank (#1350). M.
11. Lobby-toast over de knoppen (#1001), `samensignaal`-tekst, Pauze-titel via S7. S.
12. Aanroep `gastMachineGebruik` uit S2; aaien voor de gast; PvP-bloed volgens de instelling (al toegestaan, aansluiten). S-M.

**Bestanden:** `coopnet.js`, `coopgastlokaal.js`, `coopmeedoen.js`, `coopgroep.js`, `difficultyvote.js`, `groepwarp.js`, `coophostwissel*.js`, `coopfigures.js`, `coopfigures3d.js`, `partnerhud.js`, `samensignaal.js`, `lobby.js`, `multiplayergoal.js`, `coopsave.js`, `coopbestuur.js`, `vehicleregister.js`, `pvparena.js`.

**Testen:** `coop_licht_test`, `scripts/coop/*_test`, `hostwissel_test`, `coopdeel_test`. **Samen-sessie nodig:** testbank `samenqa,langweg,gastacties` met 1 gast en beeld, daarna één run met 2 gasten.

---

#### S4. Bijbanen samen en in beeld (L)

**Doel.** Samen klussen is samen werken, geen fooiknop. 34 van 52 bijbanen hebben nu geen samenregel.

**Taken:**
1. Gedeelde `helperActie` voor de zes generieke ritten in `sidejob_bijbaan.js`. M.
2. Regels in `BIJBAAN_REGELS`: balenrit, melkrit, trekkerbaan, suikerbieten. S per baan.
3. Verhuizing met tweede sjouwer. M. Lijndienst en lijn 3 samen (geen dubbel loon). S-M.
4. Vismarktkoerier, schoolrit, nachttaxi, museumbus, kantoorklussen op bestaande patronen; zeeschip bootsman en uitkijk. S per baan.
5. Test: baan zonder regel betaalt geen afwezige gast.
6. In beeld uit het assetregister: balen op de wagen, melkhalte, wrak bij berging. M per baan.
7. Loon volgens S1: taxi, lijndienst, `taxinacht` (nu €22), studentenfeest en vismarktkoerier (#1468, `sidejob_pack.js`).
8. Blokkers: binnenvaart voor anker, "trein staat niet klaar", bakkierit-melding.

**Bestanden:** `coopbijbaan.js`, `bijbaanhulp.js`, `sidejob_bijbaan.js`, `bijbaanregels.js`, `sidejobs.js`, `sidejob_verhuizing.js`, `sidejob_pack.js`, `sidejob_stad.js`, `sidejob_bus.js`, `sidejob_lijn.js`, `buscoop.js`, `sidejob_taxi.js`, `sidejob_bezorger.js`, `sidejob_zeeschip.js`, `sidejob_binnenvaart.js`, `sidejob_boerderij.js`, `treincoop.js`, `treindienststart.js`, `machinist.js`.

**Testen:** `bijbaanregels_test`, `bijbaan_loonschatting_test`, `coop/bijbaan*_test`, `cooptrein_test`, botronde met beeld. **Samen-sessie nodig:** testbankstap bijbaan (balenrit, verhuizing).

---

#### S5. Missievariatie en wedstrijdbalans (M-L)

**Doel.** Passieve stappen worden bestaande actieve stage-soorten; voetbal laat je winnen als je goed speelt.

**Missies (zonder canonvraag):**
1. M13: groter veld, kraan als `timing`, papieren als `fuse`, `def.window` ~90 s (nu in 20 s af). M.
2. M20 en M30: holds met `fireworks` en `limit`. S.
3. M24 `def.window`; zijmissie met `choice` en `timing`. S.
4. Na V3: M06, M21, M22, M27-M29, nieuwe zijmissies.
Doel: passief van 67% naar ~59% zonder canonvragen, ~56% met. Prestatietekst "acht missies" rechtzetten.

**Voetbal:**
5. Maatjes sterker dan de tegenstander (nu 21-18-21). S.
6. Vormingen gelijkwaardig (nu 49-16). M.
7. 10-16 schoten per wedstrijd (nu 42). M.
8. Zelf spelen ≥1,5x uitrekenen (nu €421 tegen €875/u). S.
9. Klok stil onder "Stoppen?"; verhaalknop niet over het eindverslag. S.

**Bestanden:** `missions_nieuw.js`, `containerplan.js`, `missions_akte4.js` t/m `missions_akte6.js`, `missionsdata_zij.js`, `achievements`-tekst via S12, `voetbal*.js`.

**Testen:** `missie_haalbaarheid_test`, `akte*_test`, `mission_prop_audit`, spelbot `--only=M13,M20,M30` met beeld, `voetbal_botsim`, nieuwe `voetbal_balans_test`. Samen: `coopmissie_test`, geen live sessie.

---

#### S6. Meldingen, HUD-rommel, vangnet en recap (M-L)

**Doel.** Eén ding tegelijk in beeld, niets dat over iets anders ligt, een vangnet dat vraagt.

**Taken:**
1. `notifyqueue.js`: `folded` begrenzen, oude missiemeldingen weg bij missiewissel, vrijspelingen samenvatten. S-M.
2. Vangnet (#1450): alleen tellen bij invoer zonder voortgang; op 240 s de vraag "Zit je vast?"; in Samen spelen nooit zonder vraag. M.
3. Patches `story-skip-busy` en `recap-bijna-kus` toepassen; overslaan na 300 s telt geen speeltijd. S.
4. Recap #1472 met test op de verwijzingen; `storyrecap.js` en `story_pace.js` aansluiten. M.
5. Loopbaankeuzekaart met de echte ketens. S.
6. Flashbacks als één kaart of korte scène, niet als toasts. M.
7. Doel boven de filmbalk (M12, M26); faalbanner niet over het laadscherm; bijbaan-einde zonder "Missie mislukt" (`bigmoment.js`). S.
8. Radiowielhint in een HUD-zone, niet over ondertitel, menu of laadscherm. S.
9. Voertuig-HUD rustiger; eerste minuut: één uitleg tegelijk. M.
10. Touch-HUD in zones in plaats van vaste px (#1442, #1198). L.
11. Politie-statustekst omdraaien; Kiekdoar-ticker. S.

**Bestanden:** `notifyqueue.js`, `story.js`, `softlock.js`, `storyremind.js`, `storyrecap.js`, `story_pace.js`, `career_choice_data.js`, `bigmoment.js`, `radiowielhint.js`, `hintkit.js`, `hud_layout.js`, `hud_panel.*`, `onboarding.js`, `wantedstate.js`, `kiekdoarregels.js`.

**Testen:** `scripts/qa/overlap.mjs`, `hud_layout`, `softlock_net`, `softlock_coop`, `storyskip`, nieuwe recaptest. Beeld: HUD-scènes incl. touch, spelbot met sprong naar M11-M26. Samen: vangnet via `softlock_coop`.

---

#### S7. Menu's, kaart, Te doen en controller (M-L)

**Doel.** Eén visuele taal, leesbare toetsen, een kaart die het doel toont.

**Taken:**
1. Keycaps 28 px (#1075). M.
2. Eén tabstijl en één kopstijl (#1064, #997); "Nu ✓" als echte knop. M.
3. Kaart: Lagen standaard dicht; doel in beeld; "€ 8" wordt "€8" (`kaartactie.js`, `kaartactieui.js`, `mapview.js`, `ovopties.js`). S-M.
4. Touch winkel: Kopen altijd zichtbaar (#1462). M.
5. Controller: 149 voetknoppen bereikbaar; pijl op een tab opent geen kaart. M.
6. Te doen: beloning met `scaleIncome`; rijen voor regatta en akker. S-M.
7. Pauzemenu in Samen spelen: geen "Pauze", klok loopt. S.
8. Snelreizen: shift-klik-teleport standaard uit (`settings.js:53`), optie onder Toegankelijkheid. S.
9. Doel zonder route geeft melding; speld in een gebouw telt bij de gevel. S.
10. Spullen zonder lege tegels. S.

**Bestanden:** menu-css en tokens, `pausemenu.js`, `mapview.js`, `kaartactie*.js`, `ovopties.js`, `todo*.js`, `phone.js`, `shopui.js`, `spullen*.js`, `hoofdmenu.js`, `settings.js`, `goal.js`, `routing.js`.

**Testen:** `ui_shots` (desktop en touch), `controller_dom_audit`, `key_tokens`, `todo_ui`. Beeld ja. Samen: menufoto-set samen, geen live sessie.

---

#### S8. Eerste uur, openingsfilm en cutscene-tooling (M)

**Doel.** Wat een nieuwe speler het eerst ziet is af, en de tests zien de film die spelers krijgen.

**Taken:**
1. #1470: zwart tot de film begint, geen HUD ervoor. S.
2. Tooling: vlag `--openingfilm` in `devflags.js`, `cutscene_echt`, spelbot en storytest (nu zetten `--autoplay` en `devflags.js` de film uit). S.
3. Leeg verloopbeeld bij sprongen wordt een plaatsnaamkaart (#1338). S.
4. Flatstap past bij het doel (`first_days_data.js`); bakkierit-tekst klopt met het busje. S.
5. Overgang menu naar spel; M01-HUD met één reekswaarde, geen navigatie in de arena. S.
6. Lens vrij van wereld (#1426, #1324). M.
7. Regieronde: CS-C13 (54x), CS-C06 (34x), CS-C14 (44x); ping-pong en achterhoofden (#1325, #1144). M.
8. `tester_bugs --check=audio` voorbij het hoofdmenu. S.
9. Na V2: de keuken inkorten.

**Bestanden:** `intromontage.js`, `cutscenes.js` (M00), `cutscenewarm.js`, `devflags.js`, `first_days_data.js`, `difficultycard.js`, `startscreen.js`, regiedata, `scripts/qa/cutscene_echt.mjs`, `scripts/bot/*`, `tester_audio`.

**Testen:** `cutscene_lint` (174 belangrijke vondsten naar onder 100), `openingfilm_test`, `cutscene_echt --openingfilm` met beeld, spelbot tot M05. Samen: `coopcut_test`.

---

#### S9. Laden, pop-in en Windows-start (L)

**Doel.** Snel starten, nooit in een wereld die nog bouwt, geen gaten bij hard rijden.

**Taken:**
1. #1459: zip en NSIS-installer naast de portable (nu 186-356 s start tegen 19-38 s uitgepakt). S-M.
2. Laadpoort telt `rc.data` en `rc.colliders` mee (`main.js` r541); weg pas als grond, wegen en gebouwen binnen ~150 m staan. S-M.
3. Missiestart wacht op tegels en props (M06, M13, M14). M.
4. Wegen eerst in dorpen (Delfzijl 106, Uithuizen 192 open na 30 s; #1354). M.
5. LOD vooruit in de rijrichting (band 60-140 m 31% goed; #1016). L.
6. Eerste rit voorverwarmen (#1052, #1046). M.
7. Geparkeerde auto's niet binnen 60 m laten verschijnen (#1410, #1423). M.
8. Contextherstel dekkend (#1032). S.
9. Volgcamera met boomwacht (`treeBlocksPoint` in `scene3d.js`); camerasprongen motor en heli; camera niet in de metgezel. S-M.
10. Grijs blok Uithuizen, naad in het gras. S-M.
11. Geheugen (#1040) na 2-7.

**Bestanden:** `desktop/package.json`, `main.js`, `loadlogic.js`, `scene3d.js`, `roadsurface.js`, `tileworld*.js`, `parkedcars.js`, `parked3d.js`, `gpuherstel.js`, `missions.js` (alleen de startpoort).

**Testen:** `popin.mjs`, startmeting exe en zip, contextverlies, `leak_soak`, spelbot M13 en M14 met beeld. **Exclusieve fps-meting** voor en na. Samen: aansluiten tijdens laden.

---

#### S10. Levende stad, personages en geluid (M-L)

**Doel.** De stad voelt bewoond; personages zijn heel; de goedkope geluidswinst is binnen.

**Taken:**
1. Onderweg stilstaan (#1314); 30% van de wandelaars een bestemming dichterbij (`DEST_MIN` 150 omlaag); groepjes overdag; tas tekenen of weg. M.
2. Drukte op pleinen binnen het fps-budget (Grote Markt 33 binnen 70 m). M.
3. Straatgebeurtenissen met een kleine handeling. M.
4. Figuranten in films (#1331). M.
5. Pet van Tammo (#1461), tasband, richthouding 14°, klembord (#1403), Tessa door Tammo heen, scooterarmen, haar van Tessa. S-M.
6. #1467 treinhoorn: tussenpoos per halte (`railway.js stapRooster`). S.
7. Geluid: 8 klaarliggende muziekcues koppelen (C05, C17, C24, C38, C40, C53 en meer); 64 bestanden masteren naar -1 dBTP; scènegaten (#1327); meer barks binnen het TTS-budget. S-M.

**Bestanden:** `pedestrians.js`, `pedroutes.js`, `dailyrhythm.js`, `straatpraat.js`, `streetevents.js`, `cinehide.js`, `modularpeople.js`, `models3d_people.js`, `companion.js`, `railway.js`, `cutscenesfx.js`, `audio.js` (barks), `game/audio/*`.

**Testen:** `levendestad_wereld_test`, `dailyrhythm_test`, `modularpeople_test`, beeld op de Grote Markt, exclusieve fps-meting, `muziekdekking_test`, true-peak-meting. Samen: één keer met een tweede client kijken.

---

#### S11. Voertuigen en reizen (M)

**Doel.** In- en uitstappen werkt altijd, geen voertuig sluit je op, elke reisvorm telt.

**Taken:**
1. Instappen met Y repareren. S-M.
2. Rondvaart (besluit): E is in- en uitstappen; dienst start alleen in de rondvaartboot met een eigen toets (`activities.js:374`); vaardienst €100-150 per dienst, vindbaar, eigen naam. S.
3. Heli op een dak: uitstappen of omlaag. S.
4. Vliegtuig botst (`roofAt`), kaartrand. S-M.
5. Ballon vindbaar en uitstappen naar de oever. S.
6. Trein: automaat op het 3D-ritsysteem (#926); reis via de kaart telt mee. M.
7. Schade x2 op Standaard (nu 3,8% bij 105 km/u, `CRASH_DAMAGE_SCALE`). S.
8. AI-verkeer schaaft gevels (#1049); taxi-clipping (#1020). M.
9. Eerste persoon in de sedan; witte achterlampen bij remmen; speedboot in de ligplaats. S.
10. Oplegger koppelen op een echte laadplek. M.
11. Toets K heelt de speler. S.
12. Veerdienst-naam past bij de Diepenring. S.
13. ADR: geen brandstof voor auto's. S.

**Bestanden:** `player.js`, `vehicle/enter.js`, `activities.js`, `vehicle*.js`, `heliflight.js`, `arcadeplane.js`, `balloonride.js`, `stationtravel.js`, `reisrit*.js`, `vehicle/traffic.js`, `semitrailer.js`, `sidejob_rondvaart*.js`, `sidejob_veer.js`, `sidejob_vracht.js`.

**Testen:** `tester_bugs --check=voertuigen` en `--check=reizen` met beeld, `taxirit_beeld`, `taxirit_clipping_test`, `junction_sim_test`, `vehicledamage_test`. Geen live sessie.

---

#### S12. Voortgang en bezit: dingen in plaats van geld (M-L)

**Doel.** Na uur 1 levert een verzameling of bezit iets op dat je ziet.

**Taken:**
1. Kleding als beloning (titels, paspoort, verzamelingen). M.
2. Prestaties met een mijlpaal per categorie. M.
3. Veroveren in het Ommeland (nu 71 van 980 gebieden; Pekela 0 taken). L.
4. Album-mijlpalen; uitkijkpunt met een korte pan; Eigen Maaksel. S-M.
5. Spaardoel breder (na 40 uur niets te sparen, duurste €5.500). M.
6. #1471 paspoort voltooibaar. M.
7. Bezit eerlijk: nieuwsbeloften, "kosten lopen door", Kroketkoning-bevestiging, safehuis-garage vraagt een vergoeding, `setExclusionContext` aanroepen, rendementsschatting gelijk aan de echte opbrengst, knoppen in Beheer (#1102). S-M.
8. Snackwagen bij de verhaalstap (`schenkMobiel`). S.
9. Personagekaart uit één bron. S-M.
10. Meter: verhaal en de rest als twee balken. S.

**Bestanden:** `achievements*.js`, `gebieden*.js`, `clothingdata.js`, `herkenningsalbum.js`, `geheimen.js`, `progress.js`, `explorationlive.js`, `spaardoel.js`, `ommelandpaspoort.js`, `bezit*.js`, `holdingreport.js`, `housing.js`, `safehuizen.js`, `snackketen.js`, `snackui.js`, `reputation.js`, `characters.js`, `characterdossiers*.js`.

**Testen:** gebieden-, prestatie-, bezit- en spaardoeltests, `ommelandpaspoort_test`. Beeld: Veroverd, Prestaties en Bezit na een speldag. Samen: verkennen per speler met S3.

---

### 3.3 Bewust niet in fase 2 (backlog na 0.70)

Eigen boerderij van een gast (#1380, L); gast als machinist of chauffeur; films voor de gast; herladen; kantoorklussen met eigen mechaniek; wrakduiken als echte duik; padel-moeilijkheid; radio verbreden (68 nummers, 7 zenders); motorgeluid als opname (na V8); dorpsuitjes herhaalbaar; score-wedstrijden samen (S per stuk als er tijd is).

## 4. Vragen voor de eigenaar

Alleen canon, constitution en smaak. Elke vraag met een aanbeveling.

**V1. Tempo van het verhaal.** M02 (eerste misdaad) komt na ~2,8 uur; 20 van de 30 missies zitten in de laatste 9 uur.
a) Zo laten. b) Reis- en klusstappen in het middenstuk optioneel maken via kaart en Te doen. c) Latere missies naar voren halen.
Aanbeveling: b; c alleen als het middenstuk daarna leeg voelt.

**V2. Openingsfilm.** 3:44 zonder invoer, waarvan ~2 minuten keuken in twee shots.
a) Zo laten. b) Keuken naar ~1 minuut, de rest als gesprek in de eerste rit. c) Meteen lopen, keuken als korte scène later.
Aanbeveling: b.

**V3. Spel in missies binnen de canon.**
- 3a) M06: vol tikspel op Normaal, "Houd E" op Makkelijk? Aanbeveling: ja.
- 3b) M21: de Escapade inhalen als stap, of staat de speler al op de wagon? Aanbeveling: inhalen.
- 3c) Deel 4: licht spel of bewust stil? Aanbeveling: M27 en M28 licht spel, M29 stil. Besluit eigenaar 10-12: M29 krijgt de tafelkeuze zonder gevolg, M25 meer bakspel (G8).
- 3d) M22: achtervolger a) Durk en Douwe, b) politie, c) niemand. Aanbeveling: a.
- 3e) Keuzes: a) zo laten, b) keuzes later laten terugkomen zonder vertakking, c) aanpakkeuze met dezelfde uitkomst. Aanbeveling: b; de romantiekkeuzes blijven. Besluit eigenaar 10-12: geen keuzes; de romantiekkeuzes zijn eruit, alleen de M29-tafel (G8).
- 3f) Zijmissies in de freeze: a) alleen afmaken, b) 2-3 nieuwe data-only. Aanbeveling: b.

**V4. Akte-indeling en recaps.** Delen lopen door elkaar; "Deel 4" staat na "Akte 5".
a) Delen en kaarten weg. b) Aan de hoofdstuklijn hangen. c) Hoofdstukkaarten per mijlpaal van `story_pace.js`.
Aanbeveling: c.

**V5. Canon personages.**
- a) Dossiers noemen nog de frietwagen als vroege droom: gelijktrekken met de canon (snackwagen pas laat)? Aanbeveling: ja.
- b) Relatie op de personagekaart laten meegroeien? Aanbeveling: ja.
- c) Huis van Beppe: over de grens in Friesland of binnen de provincie? Aanbeveling: binnen de provincie.
- d) "Us Mem" en "Durk en Douwe" (code) of "Usmem" en "Douwe en Dirk" (notitie)? Aanbeveling: code houden. Besluit eigenaar 10-12: Us Mem Snacks en Durk (G8 zette de docs recht).
- e) Waar is Tammo sterker in? a) rijden en sleutelen, b) handel, c) niets. Aanbeveling: a.
- f) Vrij wisselen tussen Tammo en Tessa buiten missies? Aanbeveling: ja, niet in Samen spelen.
- g) Terugkeerscène fase 3 begint bij M23, terwijl ze pas na M26 een stel zijn. Aanbeveling: na M26.
- h) Spec zegt dat Beppe na M06 sterft; de code laat haar leven. Aanbeveling: code is canon, spec aanpassen.

**V6. Constitution 2: "EIKEA".** Ligt dicht bij een echt merk.
a) Laten. b) Hernoemen naar een verzonnen naam zonder klankgelijkenis.
Aanbeveling: b. Zelfde toets voor "Kroketkoning": laten, want het is een verzonnen naam zonder echte keten erachter.

**V7. Geluid en stemmen (smaak).**
a) Luistersessie van 30 minuten met de lijst uit het audiorapport (ruis #1084/#1021, motor, radio). Aanbeveling: ja, vóór 0.70.
b) Beppe een stem (#1397). Aanbeveling: ja.
c) Motorgeluid: synthese houden of CC0-opnames eronder. Aanbeveling: pas na a.

**V8. Gronings in de duif-minigame en bij dronken tekst.** Het besluit van 29-11 zegt geen Gronings.
a) Ook hier weg. b) Alleen als losse kleur in één regel laten.
Aanbeveling: a.

**V9. Ondertekenen van de Windows-exe (#1459).**
a) Niet ondertekenen (SmartScreen-waarschuwing blijft). b) Certificaat aanschaffen.
Aanbeveling: a voor 0.70, opnieuw bij Steam.

**V10. Huisdieren (KAPOT, #1463).**
a) Uit de winkel tot het dier bestaat. b) Eén huisdier echt maken (L). c) Koe en schaap aan de kudde in Bezit koppelen, kat en hond eruit.
Aanbeveling: c.

## 5. Wat niemand in beeld heeft gezien (input fase 3)

- **Geluid:** niets beluisterd; alle runs stil.
- **Fps:** nergens exclusief op een stille machine gemeten.
- **Samen spelen:** alleen `samenqa` met één gast. Niet: boeren, bijbanen samen, hostwissel, weggaan en terugkomen, 3-4 spelers, internet via brokers, PvP, voetbal samen (#1114), een verhaalmissie samen, heli of vliegtuig door een gast.
- **Eerste uur en verhaal:** M02-M05 (bot stopte bij de bakkierit); geen missie door een mens; akte 2-6 scènes op hun plek; recaps, keuzekaarten, terugkeerscène.
- **Cutscenes:** webbouw, controller-skip, andere beeldverhoudingen; de skip-fix niet in Electron.
- **UI:** echte controller, 4K, kleurenblindmodi, ui-schaal, kaartonthulling (#990) in een echte rit.
- **Voertuigen en reizen:** trein besturen, 3D-taxirit na #926, vliegtuig, zeilen, sluizen, heli, ballon, snelreizen.
- **Bijbanen:** stad, water en lucht nooit in beeld; rijbanen alleen met een bot.
- **Landbouw en bezit:** cultiveren, spuiten, trekker met aanhanger op de weg, personeel; niets van Bezit in beeld.
- **Minigames en vrije tijd:** race, sport en vrije tijd niet in het spel gezien; fixes van waterski en vliegschool niet bekeken.
- **Vechten en te voet:** verkeersruzie, geldwagenbuit, arrestatie, zwemmen.
- **Rijden auto en overig:** tuning, parkeergarages, oplegger, lijn 3.
- **Wereld:** de levende-stad-fix in beweging, straatgebeurtenissen, webversie, Android.
- **Voortgang:** Veroverd, Prestaties, kleding, paspoort, Eigen Maaksel.
- **Voetbal:** samen, controller, touch, een heel seizoen.

## 6. Besluiten van de coördinator op sectie 4 (09-12)

Deze vragen gaan NIET naar de eigenaar; de coördinator beslist (geen bottleneck, eigenaar doet zelf niets):
- **V6 EIKEA:** b, hernoemen naar een verzonnen naam zonder klankgelijkenis (constitution 2 is niet onderhandelbaar). Kroketkoning blijft. Squad S10 (tekst) voert uit.
- **V7a luistersessie:** vervalt; de eigenaar luistert niet. S10 doet het met de audiograaf (`--audio-graph`), opnames en spectrumchecks. V7c motor: CC0-opnames mogen (ADR 0039), S10 beslist na meting.
- **V8 Gronings:** a, weg (besluit eigenaar 29-11 geldt ook hier).
- **V10 huisdieren:** c plus echt: koe en schaap gaan in de kudde van Bezit; hond en kat worden echte dieren die je volgen (Quaternius CC0-modellen, staand akkoord). Niet uit de winkel halen ("alles eerst fixen en afmaken"). S12.
- **V5h Beppe:** de code is canon (Beppe leeft), spec aanpassen.
- **V5d namen:** code houden ("Us Mem Snacks", "Durk en Douwe").

Naar de eigenaar: V1, V2, V3 (a-f), V4, V5 (a-c, e-g), V7b, V9.
